'use strict';

// =============================================================================
// Flappy Kiro 會員與雲端同步（Supabase）
//
// * 遊戲本身完全不依賴此檔案：未設定、離線或載入失敗時都能以訪客模式遊玩。
// * 只有在玩家打開會員中心、或這台裝置上已經有登入狀態時，才會載入 Supabase SDK。
// * 存檔一律先寫入本機，再以節流方式批次同步到雲端（見 SYNC 設定）。
// * 多裝置同時修改時，以版本號偵測衝突並做三方合併，不會互相覆蓋。
// =============================================================================
(() => {
  const game = window.FlappyKiro;
  const screen = document.getElementById('account-screen');
  const chip = document.getElementById('account-chip');
  if (!game || !screen || !chip) return;

  // ---------------------------------------------------------------------------
  // 常數
  // ---------------------------------------------------------------------------
  const SDK_SRC = 'vendor/supabase-2.120.0.js';
  const AUTH_STORAGE_KEY = 'flappyKiro.auth';
  const K = {
    active: 'flappyKiro.cloud.active', // 目前占用遊戲存檔的帳號 id；訪客為 null
    guest: 'flappyKiro.cloud.guest', // 登入期間暫存的訪客存檔
    backup: 'flappyKiro.cloud.guestBackup', // 訪客進度轉移到帳號前的備份
    sync: (id) => `flappyKiro.cloud.sync.${id}`, // { base, rev, snapshot, lastSync }
    queue: (id) => `flappyKiro.cloud.queue.${id}`, // 尚未上傳的遊戲紀錄
    profile: (id) => `flappyKiro.cloud.profile.${id}`, // 個人資料快取
  };
  const PAGE_SIZE = 10;
  const HISTORY_TTL = 60 * 1000; // 遊戲紀錄分頁快取 60 秒
  const PROFILE_TTL = 5 * 60 * 1000;
  const RUN_QUEUE_MAX = 200;
  const RUNS_PER_SYNC = 50;
  const NAME_COOLDOWN = 10 * 1000;
  const EMAIL_COOLDOWN = 60 * 1000;
  const PULL_AFTER_HIDDEN = 5 * 60 * 1000;
  const MAX_BACKOFF = 5 * 60 * 1000;
  const COUNTERS = new Set(['gamesPlayed', 'totalCoins', 'totalPowerups', 'totalTime']);
  const MEMBER_VIEWS = new Set(['profile', 'choice', 'reset', 'loading']);

  const cfg = window.FLAPPY_KIRO_CLOUD || {};
  const syncCfg = (cfg && cfg.sync) || {};
  // 同步節流：變更後最多每 debounce 毫秒上傳一次，兩次自動上傳至少間隔 minGap 毫秒
  const SYNC = {
    debounce: Math.max(1000, Number(syncCfg.debounceMs) || 15000),
    minGap: Math.max(3000, Number(syncCfg.minGapMs) || 20000),
  };
  const SITE_URL = location.origin + location.pathname;

  // ---------------------------------------------------------------------------
  // 小工具
  // ---------------------------------------------------------------------------
  const store = {
    get(key, fallback = null) {
      try {
        const raw = localStorage.getItem(key);
        return raw === null ? fallback : JSON.parse(raw);
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
      } catch {
        return false;
      }
    },
    del(key) {
      try {
        localStorage.removeItem(key);
      } catch {
        /* ignore */
      }
    },
  };
  const $ = (sel) => screen.querySelector(sel);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // 依鍵名排序後序列化，用來比較兩份存檔是否相同（資料庫的 jsonb 不保留鍵的順序）
  function canon(v) {
    if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
    if (v && typeof v === 'object') {
      return '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
    }
    return JSON.stringify(v === undefined ? null : v);
  }
  const same = (a, b) => canon(a) === canon(b);

  function uuid() {
    if (window.crypto && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  }

  // 給 progress.js 的事件：member（會員狀態改變）、synced（同步完成）
  const cloudListeners = { member: [], synced: [] };
  function emitCloud(event, payload) {
    for (const fn of cloudListeners[event] || []) {
      try {
        fn(payload);
      } catch (err) {
        console.error('[FlappyKiro] cloud listener error:', err);
      }
    }
  }

  // 依序執行，避免登入、登出、同步互相交錯
  let chain = Promise.resolve();
  function exclusive(fn) {
    const p = chain.then(fn, fn);
    chain = p.catch(() => {});
    return p;
  }

  // 等到玩家不在遊戲中（替換存檔只能在選單或結算畫面進行）
  function waitIdle() {
    return new Promise((resolve) => {
      if (game.isIdle()) return resolve();
      const t = setInterval(() => {
        if (game.isIdle()) {
          clearInterval(t);
          resolve();
        }
      }, 400);
    });
  }

  // ---------------------------------------------------------------------------
  // 設定檢查（拒絕 service_role / secret 金鑰）
  // ---------------------------------------------------------------------------
  function jwtRole(key) {
    const parts = key.split('.');
    if (parts.length !== 3) return null;
    try {
      const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      return JSON.parse(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))).role || null;
    } catch {
      return null;
    }
  }

  function checkConfig() {
    const url = String(cfg.supabaseUrl || '').trim().replace(/\/+$/, '');
    const key = String(cfg.supabaseAnonKey || '').trim();
    if (!url && !key) return { ok: false, reason: 'unset' };
    if (/^sb_secret_/i.test(key) || jwtRole(key) === 'service_role') {
      console.error(
        '[FlappyKiro] cloud-config.js 填入了 service_role / secret 金鑰。這種金鑰會繞過所有 RLS，絕不可放在前端。' +
          '雲端功能已停用。請立刻到 Supabase 重新產生（rotate）這把金鑰，並改填 anon / publishable 金鑰。',
      );
      return { ok: false, reason: 'secret' };
    }
    if (!url || !key) return { ok: false, reason: 'incomplete' };
    let u;
    try {
      u = new URL(url);
    } catch {
      return { ok: false, reason: 'bad_url' };
    }
    const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1';
    if (!(u.protocol === 'https:' || (local && u.protocol === 'http:'))) return { ok: false, reason: 'bad_url' };
    if (location.protocol !== 'https:' && location.protocol !== 'http:') return { ok: false, reason: 'file' };
    return { ok: true, url: u.origin, key };
  }

  const DISABLED_TEXT = {
    unset: '雲端功能尚未設定，目前以訪客模式遊玩，進度只會保存在這台裝置。',
    incomplete: 'cloud-config.js 的設定不完整（需要 supabaseUrl 與 supabaseAnonKey）。目前以訪客模式遊玩。',
    secret: '⚠️ 設定錯誤：偵測到 service_role / secret 金鑰，已停用雲端功能。請立刻到 Supabase 重新產生這把金鑰，並改用 anon / publishable 金鑰。',
    bad_url: 'cloud-config.js 的 supabaseUrl 格式不正確（必須是 https:// 開頭）。目前以訪客模式遊玩。',
    file: '你是直接雙擊 index.html 開啟的（file://），這種方式無法使用會員功能，因為驗證信的連結無法導回本機檔案。請改用網址開啟：在專案資料夾執行「python -m http.server 8000」，再用瀏覽器開啟 http://localhost:8000/（這個網址也要加入 Supabase 的 Redirect URLs）。遊戲本身仍可正常遊玩。',
    sdk: '無法載入雲端模組（可能是網路中斷）。目前以訪客或離線模式遊玩，連線後重新開啟會員中心即可。',
  };

  // ---------------------------------------------------------------------------
  // 狀態
  // ---------------------------------------------------------------------------
  const st = {
    conf: checkConfig(),
    client: null,
    clientPromise: null,
    sdkFailed: false,
    user: null, // Supabase 使用者
    ready: false, // 帳號存檔已載入並占用遊戲存檔
    pendingChoice: null, // 等待玩家選擇是否合併訪客進度
    pendingSwitch: false, // 已登入但離線，尚未取得雲端存檔
    recovery: false, // 由重設密碼連結進入
    view: 'login',
    status: 'idle', // idle | syncing | synced | offline | error
    statusText: '',
    lastPushAt: 0,
    dueAt: 0,
    timer: null,
    backoff: 0,
    hiddenAt: 0,
    busy: false,
    cooldown: {},
    profile: null,
    profileAt: 0,
    history: { stack: [null], index: 0, cache: new Map(), rows: [], hasMore: false, loading: false, error: '' },
    url: readUrlAuthState(),
  };

  function readUrlAuthState() {
    const q = new URLSearchParams(location.search);
    const h = new URLSearchParams(location.hash.replace(/^#/, ''));
    const get = (k) => q.get(k) || h.get(k);
    return {
      code: q.get('code'),
      error: get('error_description') || get('error'),
      errorCode: get('error_code'),
      tokens: h.has('access_token'),
    };
  }

  function cleanUrl() {
    const url = new URL(location.href);
    let changed = false;
    for (const k of ['code', 'flow_id', 'error', 'error_code', 'error_description', 'type']) {
      if (url.searchParams.has(k)) {
        url.searchParams.delete(k);
        changed = true;
      }
    }
    if (/access_token|error_description|error_code/.test(url.hash)) {
      url.hash = '';
      changed = true;
    }
    if (changed) history.replaceState(history.state, '', url.pathname + url.search + url.hash);
  }

  const activeId = () => store.get(K.active, null);
  const isMemberActive = () => !!(st.ready && st.user && activeId() === st.user.id);

  function loadSyncMeta(uid) {
    const m = store.get(K.sync(uid), null) || {};
    return {
      base: m.base && typeof m.base === 'object' ? m.base : null,
      rev: Number.isInteger(m.rev) && m.rev >= 0 ? m.rev : 0,
      snapshot: m.snapshot && typeof m.snapshot === 'object' ? m.snapshot : null,
      lastSync: Number(m.lastSync) || 0,
    };
  }
  const saveSyncMeta = (uid, meta) => store.set(K.sync(uid), meta);
  const getQueue = (uid) => {
    const q = store.get(K.queue(uid), []);
    return Array.isArray(q) ? q : [];
  };

  // ---------------------------------------------------------------------------
  // 存檔合併（三方合併：remote = 雲端、local = 本機、base = 上次雙方一致的版本）
  //   累積數字（金幣、場次、時間…）：remote + (local − base)，保留兩邊各自新增的部分
  //   最高紀錄：取較大值；角色與成就：聯集；設定：本機有改就用本機，否則用雲端
  // ---------------------------------------------------------------------------
  function mergeTop(a, b) {
    const seen = new Set();
    const all = [];
    for (const e of [...a, ...b]) {
      const k = `${e.score}|${e.date}|${e.coins}|${e.time}|${e.legacy}`;
      if (!seen.has(k)) {
        seen.add(k);
        all.push(e);
      }
    }
    all.sort((x, y) => y.score - x.score || (x.date || 0) - (y.date || 0));
    return all.slice(0, 5);
  }

  function mergeData(remote, local, base) {
    const R = game.sanitizeData(remote);
    const L = game.sanitizeData(local);
    const B = game.sanitizeData(base || {});
    const add = (r, l, b) => Math.max(0, r + (l - b));
    const union = (a, b) => [...new Set([...a, ...b])];
    const pick = (r, l, b) => {
      const out = {};
      for (const k of Object.keys(r)) out[k] = same(l[k], b[k]) ? r[k] : l[k];
      return out;
    };
    const out = {
      v: 1,
      high: Math.max(R.high, L.high),
      highTimed: Math.max(R.highTimed, L.highTimed),
      coins: add(R.coins, L.coins, B.coins),
      unlocked: union(R.unlocked, L.unlocked),
      selected: L.selected !== B.selected ? L.selected : R.selected,
      achievements: union(R.achievements, L.achievements),
      settings: pick(R.settings, L.settings, B.settings),
      prefs: pick(R.prefs, L.prefs, B.prefs),
      stats: {},
      records: {},
    };
    for (const k of Object.keys(R.stats)) {
      out.stats[k] = COUNTERS.has(k) ? add(R.stats[k], L.stats[k], B.stats[k]) : Math.max(R.stats[k], L.stats[k]);
    }
    for (const m of Object.keys(R.records)) {
      out.records[m] = {};
      for (const d of Object.keys(R.records[m])) {
        const r = R.records[m][d];
        const l = L.records[m][d];
        const b = B.records[m][d];
        out.records[m][d] = {
          best: Math.max(r.best, l.best),
          plays: add(r.plays, l.plays, b.plays),
          bestCoins: Math.max(r.bestCoins, l.bestCoins),
          bestTime: Math.max(r.bestTime, l.bestTime),
          top: mergeTop(r.top, l.top),
        };
      }
    }
    return game.sanitizeData(out);
  }

  function summarize(data) {
    const d = game.sanitizeData(data);
    let best = Math.max(d.stats.bestScore, d.high, d.highTimed);
    for (const m of Object.values(d.records)) for (const r of Object.values(m)) best = Math.max(best, r.best);
    return { coins: d.coins, games: d.stats.gamesPlayed, achievements: d.achievements.length, characters: d.unlocked.length, best };
  }

  function hasProgress(data) {
    const s = summarize(data);
    return s.coins > 0 || s.games > 0 || s.achievements > 0 || s.characters > 1 || s.best > 0;
  }

  // ---------------------------------------------------------------------------
  // Supabase SDK（延遲載入，訪客不需下載）
  // ---------------------------------------------------------------------------
  let sdkPromise = null;
  function loadSdk() {
    if (window.supabase && typeof window.supabase.createClient === 'function') return Promise.resolve(window.supabase);
    if (!sdkPromise) {
      sdkPromise = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = SDK_SRC;
        s.async = true;
        s.onload = () =>
          window.supabase && typeof window.supabase.createClient === 'function'
            ? resolve(window.supabase)
            : reject(new Error('sdk_invalid'));
        s.onerror = () => {
          s.remove();
          sdkPromise = null;
          reject(new Error('sdk_load_failed'));
        };
        document.head.appendChild(s);
      });
    }
    return sdkPromise;
  }

  function ensureClient() {
    if (!st.conf.ok) return Promise.reject(new Error('cloud_disabled'));
    if (st.client) return Promise.resolve(st.client);
    if (!st.clientPromise) {
      st.sdkFailed = false;
      st.clientPromise = loadSdk()
        .then((sdk) => {
          const client = sdk.createClient(st.conf.url, st.conf.key, {
            auth: {
              storageKey: AUTH_STORAGE_KEY,
              flowType: 'pkce', // Email 連結回傳一次性的 code，不在網址中暴露 token
              persistSession: true,
              autoRefreshToken: true,
              detectSessionInUrl: true,
            },
            global: { headers: { 'X-Client-Info': 'flappy-kiro/1.0' } },
          });
          st.client = client;
          // 官方建議：不要在 callback 內直接 await 其他 Supabase 呼叫，因此延後處理
          client.auth.onAuthStateChange((event, session) => setTimeout(() => onAuthEvent(event, session), 0));
          return client;
        })
        .catch((err) => {
          st.clientPromise = null;
          st.sdkFailed = true;
          render();
          throw err;
        });
    }
    return st.clientPromise;
  }

  // ---------------------------------------------------------------------------
  // 登入狀態變化
  // ---------------------------------------------------------------------------
  function onAuthEvent(event, session) {
    exclusive(async () => {
      if (event === 'PASSWORD_RECOVERY') {
        st.recovery = true;
        st.view = 'reset';
        if (session && session.user) await handleUser(session.user);
        st.view = 'reset';
        game.openAccount();
        notify('請設定新的密碼。', 'info');
        render();
        return;
      }
      if (event === 'SIGNED_OUT') {
        await handleNoSession();
      } else if (session && session.user) {
        await handleUser(session.user);
      } else if (event === 'INITIAL_SESSION') {
        await handleNoSession();
      }
      if (event === 'INITIAL_SESSION') handleUrlResult(!!(session && session.user));
    }).catch((err) => console.error('[FlappyKiro] auth handling failed:', err));
  }

  // 處理 Email 驗證 / 重設密碼連結的結果
  function handleUrlResult(signedIn) {
    const u = st.url;
    if (!u.code && !u.error && !u.tokens) return;
    st.url = { code: null, error: null, errorCode: null, tokens: false };
    cleanUrl();
    // 先打開會員中心，訊息才會顯示在畫面內而不是浮動通知
    if (u.error) {
      const expired = u.errorCode === 'otp_expired' || /expired|invalid/i.test(u.error);
      st.view = 'login';
      game.openAccount();
      notify(expired ? '連結已失效或已使用過。請重新寄送驗證信或重設密碼連結。' : '連結處理失敗：' + u.error, 'error');
    } else if (signedIn && !st.recovery) {
      game.openAccount();
      notify('Email 驗證完成，已登入。', 'ok');
    } else if (!signedIn) {
      // 在另一個瀏覽器或裝置開啟驗證連結時，無法自動登入，但 Email 已完成驗證
      st.view = 'login';
      game.openAccount();
      notify('連結已處理。如果你剛完成註冊，Email 已驗證，請直接登入。', 'info');
    }
    render();
  }

  async function handleUser(user) {
    const sameUser = st.user && st.user.id === user.id;
    st.user = user;
    store.set(K.profile(user.id), { ...(store.get(K.profile(user.id), {}) || {}), email: user.email || '' });
    if (sameUser && (st.ready || st.pendingChoice)) {
      render();
      return;
    }
    st.ready = false;
    render();
    await waitIdle();
    await activateAccount(user);
  }

  // 讓這位會員的存檔占用遊戲（必要時詢問是否合併訪客進度）
  async function activateAccount(user) {
    const uid = user.id;
    const active = activeId();
    const meta = loadSyncMeta(uid);

    if (active === uid) {
      // 這台裝置上次就是這個帳號：直接同步
      st.ready = true;
      st.pendingSwitch = false;
      render();
      loadProfile();
      emitCloud('member');
      await doSync({ pull: true });
      return;
    }

    let remote;
    try {
      remote = await fetchRemote(uid);
    } catch (err) {
      if (!meta.snapshot) {
        // 離線且沒有快取：先保留目前的訪客存檔，連線後再處理
        st.pendingSwitch = true;
        setStatus('offline', '已登入，等待連線以載入雲端進度');
        scheduleAt(Date.now() + 15000, true);
        return;
      }
      remote = undefined; // 離線但有這個帳號的本機快取
    }

    const current = game.exportData();
    let guestData = null;
    if (!active) {
      guestData = current;
    } else {
      // 另一個帳號仍占用存檔（例如在別的分頁換了帳號）：先收好它的資料
      const other = loadSyncMeta(active);
      other.snapshot = current;
      saveSyncMeta(active, other);
    }

    let account = null;
    let base = meta.base;
    let rev = meta.rev;
    if (remote) {
      account = meta.snapshot ? mergeData(remote.data, meta.snapshot, meta.base) : game.sanitizeData(remote.data);
      base = remote.data;
      rev = remote.rev;
    } else if (meta.snapshot) {
      account = meta.snapshot;
      if (remote === null) {
        base = null;
        rev = 0;
      }
    }

    if (!account) {
      // 全新帳號：把這台裝置目前的進度當作帳號的初始存檔
      const migrate = !!guestData && hasProgress(guestData);
      finalize(uid, { data: current, base: null, rev: 0, migratedGuest: migrate ? guestData : null, keepGuest: migrate ? null : guestData });
      if (migrate) notify('已將這台裝置的訪客進度轉移到你的帳號。', 'ok');
      return;
    }
    if (guestData && hasProgress(guestData)) {
      st.pendingChoice = { uid, account, base, rev };
      st.view = 'choice';
      game.openAccount();
      render();
      return;
    }
    finalize(uid, { data: account, base, rev, keepGuest: guestData });
  }

  function finalize(uid, o) {
    if (o.migratedGuest) {
      store.set(K.backup, { at: Date.now(), uid, data: o.migratedGuest });
      store.del(K.guest);
    } else if (o.keepGuest) {
      store.set(K.guest, o.keepGuest);
    }
    if (!game.applyData(o.data)) throw new Error('not_idle');
    const meta = loadSyncMeta(uid);
    meta.base = o.base;
    meta.rev = o.rev;
    meta.snapshot = null;
    saveSyncMeta(uid, meta);
    store.set(K.active, uid);
    st.ready = true;
    st.pendingSwitch = false;
    st.pendingChoice = null;
    if (st.view !== 'reset') st.view = 'profile';
    resetHistory();
    render();
    loadProfile();
    emitCloud('member');
    requestSync('now');
  }

  function resolveChoice(merge) {
    return exclusive(async () => {
      const p = st.pendingChoice;
      if (!p) return;
      await waitIdle();
      const guest = game.exportData();
      if (merge) {
        finalize(p.uid, { data: mergeData(p.account, guest, null), base: p.base, rev: p.rev, migratedGuest: guest });
        notify('已把訪客進度合併到帳號。', 'ok');
      } else {
        finalize(p.uid, { data: p.account, base: p.base, rev: p.rev, keepGuest: guest });
        notify('已載入雲端進度，訪客進度保留在這台裝置。', 'ok');
      }
    });
  }

  // 沒有登入（或已登出）：把遊戲存檔換回訪客
  async function handleNoSession() {
    st.user = null;
    st.profile = null;
    st.pendingChoice = null;
    st.pendingSwitch = false;
    st.recovery = false;
    const active = activeId();
    if (active) {
      await waitIdle();
      switchToGuest(active);
    }
    st.ready = false;
    if (MEMBER_VIEWS.has(st.view)) st.view = 'login';
    setStatus('idle');
    render();
    emitCloud('member');
  }

  function switchToGuest(uid) {
    const meta = loadSyncMeta(uid);
    const current = game.exportData();
    const queue = getQueue(uid);
    const synced = queue.length === 0 && meta.base && same(game.sanitizeData(meta.base), current);
    if (synced) {
      // 已完整同步：不在這台裝置留下帳號資料
      store.del(K.sync(uid));
      store.del(K.queue(uid));
      store.del(K.profile(uid));
    } else {
      // 有尚未上傳的進度：保留在本機，下次登入時再同步
      meta.snapshot = current;
      saveSyncMeta(uid, meta);
    }
    const guest = store.get(K.guest, null);
    game.applyData(guest || game.defaultData());
    store.del(K.guest);
    store.del(K.active);
    resetHistory();
    return synced;
  }

  async function logout() {
    if (!st.client || st.busy) return;
    st.busy = true;
    render();
    try {
      // 先嘗試上傳最新進度（最多等 5 秒）
      if (isMemberActive()) await Promise.race([syncNow(), sleep(5000)]);
      const { error } = await st.client.auth.signOut({ scope: 'local' });
      if (error) {
        // 離線時伺服器端無法登出，仍清除這台裝置的登入資料
        store.del(AUTH_STORAGE_KEY);
        await exclusive(handleNoSession);
      }
      notify('已登出，目前以訪客身分遊玩。', 'ok');
    } finally {
      st.busy = false;
      render();
    }
  }

  // ---------------------------------------------------------------------------
  // 雲端存取
  // ---------------------------------------------------------------------------
  function toError(e) {
    const message = (e && (e.message || e.error_description)) || String(e);
    return {
      message,
      code: (e && e.code) || '',
      status: (e && e.status) || 0,
      network: /fetch|network|load failed|timed? ?out|offline/i.test(message),
    };
  }

  async function fetchRemote(uid) {
    const { data, error } = await st.client.from('player_saves').select('data, rev, updated_at').eq('user_id', uid).maybeSingle();
    if (error) throw toError(error);
    return data ? { data: data.data, rev: Number(data.rev) } : null;
  }

  // ---------------------------------------------------------------------------
  // 同步排程（節流 + 退避）
  // ---------------------------------------------------------------------------
  function scheduleAt(due, force = false) {
    if (!force && st.dueAt && st.dueAt <= due) return; // 已經排了更早的同步
    clearTimeout(st.timer);
    st.dueAt = due;
    st.timer = setTimeout(() => {
      st.timer = null;
      st.dueAt = 0;
      if (st.pendingSwitch && st.user) exclusive(() => activateAccount(st.user));
      else syncNow();
    }, Math.max(0, due - Date.now()));
  }

  function requestSync(kind) {
    const now = Date.now();
    if (kind === 'now') return scheduleAt(now);
    const gap = st.lastPushAt + SYNC.minGap;
    if (kind === 'soon') return scheduleAt(Math.max(now + 3000, gap)); // 一場遊戲結束
    return scheduleAt(Math.max(now + SYNC.debounce, gap)); // 一般變更
  }

  function hasUnsynced() {
    const uid = activeId();
    if (!uid) return false;
    const meta = loadSyncMeta(uid);
    return getQueue(uid).length > 0 || !meta.base || !same(game.sanitizeData(meta.base), game.exportData());
  }

  const syncNow = (opts) => exclusive(() => doSync(opts));

  async function doSync({ pull = false } = {}) {
    clearTimeout(st.timer);
    st.timer = null;
    st.dueAt = 0;
    const uid = activeId();
    if (!st.client || !st.user || !st.ready || uid !== st.user.id) return;
    if (navigator.onLine === false) {
      setStatus('offline');
      return;
    }
    setStatus('syncing');
    let runsSent = 0;
    try {
      const meta = loadSyncMeta(uid);
      if (pull) {
        const remote = await fetchRemote(uid);
        if (remote && remote.rev !== meta.rev) {
          if (!game.applyData(mergeData(remote.data, game.exportData(), meta.base))) return deferSync();
          meta.base = remote.data;
          meta.rev = remote.rev;
          saveSyncMeta(uid, meta);
        } else if (!remote && meta.rev > 0) {
          meta.base = null; // 雲端沒有存檔（例如被管理員清除）：重新上傳
          meta.rev = 0;
          saveSyncMeta(uid, meta);
        }
      }
      let conflicts = 0;
      let adjustPending = false;
      for (let round = 0; round < 6; round++) {
        const local = game.exportData();
        const runs = getQueue(uid).slice(0, RUNS_PER_SYNC);
        if (meta.base && same(game.sanitizeData(meta.base), local) && runs.length === 0) break;
        const { data, error } = await st.client.rpc('sync_player', {
          p_data: local,
          p_expected_rev: meta.rev,
          p_runs: runs.map(({ client_id, mode, difficulty, score, coins, duration, played_at, powerups }) => ({ client_id, mode, difficulty, score, coins, duration, played_at, powerups: powerups || 0 })),
        });
        if (error) throw toError(error);
        if (data && data.ok) {
          meta.base = local;
          meta.rev = Number(data.rev);
          saveSyncMeta(uid, meta);
          if (data.adjusted && data.data && typeof data.data === 'object') {
            // 伺服器修正了存檔（例如金幣或解鎖不符合規則）：改用伺服器接受的版本，避免本機與雲端不一致
            if (game.applyData(data.data)) {
              meta.base = game.exportData();
            } else {
              meta.base = null; // 遊戲進行中無法替換：稍後重送，會再次取得修正版
              adjustPending = true;
            }
            saveSyncMeta(uid, meta);
          }
          const sent = new Set(runs.map((r) => r.client_id));
          store.set(K.queue(uid), getQueue(uid).filter((r) => !sent.has(r.client_id)));
          st.lastPushAt = Date.now();
          if (runs.length) {
            invalidateHistory();
            runsSent += runs.length;
          }
          if (getQueue(uid).length === 0) break;
          await sleep(2100); // 伺服器限制同一帳號 2 秒內只寫入一次
        } else {
          // 其他裝置已更新：合併後再送一次
          if (++conflicts > 3) throw toError(new Error('sync_conflict_loop'));
          if (!game.applyData(mergeData((data && data.data) || {}, game.exportData(), meta.base))) return deferSync();
          meta.base = (data && data.data) || null;
          meta.rev = Number((data && data.rev) || 0);
          saveSyncMeta(uid, meta);
        }
      }
      meta.lastSync = Date.now();
      saveSyncMeta(uid, meta);
      st.backoff = 0;
      setStatus('synced');
      emitCloud('synced', { runsSent });
      if (adjustPending) scheduleAt(Date.now() + 5000, true);
    } catch (err) {
      onSyncError(err && err.message !== undefined && 'network' in err ? err : toError(err));
    }
  }

  // 遊戲中途無法替換存檔：等回到選單再試
  function deferSync() {
    setStatus('syncing');
    scheduleAt(Date.now() + 5000, true);
  }

  function onSyncError(err) {
    if (err.message === 'rate_limited') {
      scheduleAt(Date.now() + 3000, true);
      return;
    }
    if (err.network) setStatus('offline');
    else if (err.status === 401 || /jwt|not_authenticated/i.test(err.message)) setStatus('error', '登入已過期，請重新登入。');
    else {
      console.warn('[FlappyKiro] sync failed:', err);
      setStatus('error', '同步失敗，稍後會自動重試。');
    }
    st.backoff = Math.min(st.backoff ? st.backoff * 2 : 5000, MAX_BACKOFF);
    scheduleAt(Date.now() + st.backoff, true);
  }

  function setStatus(status, text = '') {
    st.status = status;
    st.statusText = text;
    renderChip();
    renderSync();
  }

  // ---------------------------------------------------------------------------
  // 個人資料
  // ---------------------------------------------------------------------------
  async function loadProfile(force = false) {
    if (!st.client || !st.user) return;
    const uid = st.user.id;
    const cached = store.get(K.profile(uid), null);
    if (!st.profile && cached && cached.display_name) st.profile = cached;
    if (!force && st.profileAt && Date.now() - st.profileAt < PROFILE_TTL) return;
    const { data, error } = await st.client.from('profiles').select('display_name, created_at').eq('id', uid).maybeSingle();
    if (error || !data || !st.user || st.user.id !== uid) return;
    st.profile = data;
    st.profileAt = Date.now();
    store.set(K.profile(uid), { ...data, email: st.user.email || '' });
    render();
  }

  function validName(name) {
    if (name.length < 2 || name.length > 20) return '玩家名稱需要 2–20 個字。';
    if (/[\u0000-\u001f\u007f]/.test(name)) return '玩家名稱不能包含控制字元。';
    // 零寬字元與雙向文字控制字元會讓名稱看起來和別人一樣或顯示順序錯亂（資料庫也會拒絕）
    if (/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/.test(name)) return '玩家名稱不能包含不可見的特殊字元。';
    return '';
  }

  async function rename(name) {
    if (!st.client || !st.user) return;
    const problem = validName(name);
    if (problem) return notify(problem, 'error');
    if (st.profile && st.profile.display_name === name) return notify('名稱沒有變更。', 'info');
    if (!cool('rename', NAME_COOLDOWN)) return notify('更改太頻繁，請稍後再試。', 'error');
    st.busy = true;
    render();
    try {
      const { data, error } = await st.client
        .from('profiles')
        .update({ display_name: name })
        .eq('id', st.user.id)
        .select('display_name, created_at')
        .single();
      if (error) {
        if (error.code === '23505') notify('這個名稱已經有人使用，請換一個。', 'error');
        else if (error.code === '23514') notify('名稱格式不符（2–20 個字，前後不能有空白）。', 'error');
        else notify(friendlyError(error), 'error');
        return;
      }
      st.profile = data;
      st.profileAt = Date.now();
      store.set(K.profile(st.user.id), { ...data, email: st.user.email || '' });
      notify('玩家名稱已更新。', 'ok');
      $('#acc-rename').reset();
    } finally {
      st.busy = false;
      render();
    }
  }

  // ---------------------------------------------------------------------------
  // 雲端遊戲紀錄（keyset 分頁 + 60 秒快取）
  // ---------------------------------------------------------------------------
  function resetHistory() {
    st.history = { stack: [null], index: 0, cache: new Map(), rows: [], hasMore: false, loading: false, error: '' };
  }
  const invalidateHistory = () => st.history.cache.clear();

  async function loadHistory() {
    if (!st.client || !isMemberActive()) return;
    const h = st.history;
    const cursor = h.stack[h.index];
    const key = JSON.stringify(cursor);
    const hit = h.cache.get(key);
    if (hit && Date.now() - hit.at < HISTORY_TTL) {
      h.rows = hit.rows;
      h.hasMore = hit.hasMore;
      h.error = '';
      return renderHistory();
    }
    h.loading = true;
    renderHistory();
    try {
      let q = st.client
        .from('game_runs')
        .select('id, mode, difficulty, score, coins, duration, played_at')
        .eq('user_id', st.user.id)
        .order('played_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(PAGE_SIZE + 1);
      if (cursor) q = q.or(`played_at.lt."${cursor.t}",and(played_at.eq."${cursor.t}",id.lt.${cursor.id})`);
      const { data, error } = await q;
      if (error) throw toError(error);
      const rows = (data || []).slice(0, PAGE_SIZE);
      h.rows = rows;
      h.hasMore = (data || []).length > PAGE_SIZE;
      h.error = '';
      h.cache.set(key, { rows, hasMore: h.hasMore, at: Date.now() });
    } catch (err) {
      h.error = err.network ? '離線中，無法載入雲端紀錄。' : '無法載入雲端紀錄。';
    } finally {
      h.loading = false;
      renderHistory();
    }
  }

  function pageHistory(dir) {
    const h = st.history;
    if (h.loading) return;
    if (dir > 0) {
      if (!h.hasMore || !h.rows.length) return;
      const last = h.rows[h.rows.length - 1];
      h.stack = h.stack.slice(0, h.index + 1);
      h.stack.push({ t: last.played_at, id: last.id });
      h.index += 1;
    } else {
      if (h.index === 0) return;
      h.index -= 1;
    }
    loadHistory();
  }

  // ---------------------------------------------------------------------------
  // 登入、註冊、忘記密碼、重設密碼
  // ---------------------------------------------------------------------------
  function cool(name, ms) {
    const now = Date.now();
    if (st.cooldown[name] && now - st.cooldown[name] < ms) return false;
    st.cooldown[name] = now;
    return true;
  }

  function friendlyError(error) {
    const e = toError(error);
    const code = e.code;
    if (e.network) return '無法連線到伺服器，請檢查網路後再試。';
    if (e.status === 429 || /rate_limit|over_/.test(code)) return '請求太頻繁，請稍後再試。';
    const map = {
      invalid_credentials: 'Email 或密碼錯誤。',
      email_not_confirmed: 'Email 尚未驗證。請先點擊驗證信中的連結，或重新寄送驗證信。',
      weak_password: '密碼強度不足，請使用至少 8 個字元，並混合英文字母與數字。',
      same_password: '新密碼不能與目前的密碼相同。',
      user_already_exists: '這個 Email 已經註冊，請直接登入。',
      email_exists: '這個 Email 已經註冊，請直接登入。',
      signup_disabled: '目前暫停開放註冊。',
      email_address_invalid: 'Email 格式不正確。',
      validation_failed: '輸入的資料格式不正確。',
      session_not_found: '登入已過期，請重新登入。',
      reauthentication_needed: '為了安全，請重新登入後再更改密碼。',
    };
    if (map[code]) return map[code];
    if (/invalid login credentials/i.test(e.message)) return map.invalid_credentials;
    if (/email not confirmed/i.test(e.message)) return map.email_not_confirmed;
    return '發生錯誤：' + e.message;
  }

  const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) && v.length <= 254;
  const formValue = (form, name) => String((form.elements[name] && form.elements[name].value) || '');

  async function withBusy(fn) {
    if (st.busy) return;
    st.busy = true;
    clearNotice();
    render();
    try {
      await ensureClient();
      await fn();
    } catch (err) {
      notify(err && err.message === 'sdk_load_failed' ? DISABLED_TEXT.sdk : friendlyError(err), 'error');
    } finally {
      st.busy = false;
      render();
    }
  }

  function onLogin(form) {
    const email = formValue(form, 'email').trim();
    const password = formValue(form, 'password');
    if (!emailOk(email)) return notify('請輸入正確的 Email。', 'error');
    if (!password) return notify('請輸入密碼。', 'error');
    return withBusy(async () => {
      st.lastEmail = email;
      const { error } = await st.client.auth.signInWithPassword({ email, password });
      if (error) {
        st.needResend = error.code === 'email_not_confirmed' || /not confirmed/i.test(error.message || '');
        return notify(friendlyError(error), 'error');
      }
      st.needResend = false;
      form.reset();
    });
  }

  function onSignup(form) {
    const name = formValue(form, 'name').trim();
    const email = formValue(form, 'email').trim();
    const password = formValue(form, 'password');
    const problem = validName(name);
    if (problem) return notify(problem, 'error');
    if (!emailOk(email)) return notify('請輸入正確的 Email。', 'error');
    if (password.length < 8) return notify('密碼至少需要 8 個字元。', 'error');
    if (password !== formValue(form, 'confirm')) return notify('兩次輸入的密碼不一致。', 'error');
    return withBusy(async () => {
      const { data, error } = await st.client.auth.signUp({
        email,
        password,
        options: { data: { display_name: name }, emailRedirectTo: SITE_URL },
      });
      if (error) return notify(friendlyError(error), 'error');
      form.reset();
      if (data && data.session) return; // 專案關閉了 Email 驗證：直接登入
      st.lastEmail = email;
      showSent(`驗證信已寄到 ${email}。請打開信中的連結完成註冊，然後回到這裡登入。沒收到的話，請檢查垃圾郵件匣。`);
    });
  }

  function onForgot(form) {
    const email = formValue(form, 'email').trim();
    if (!emailOk(email)) return notify('請輸入正確的 Email。', 'error');
    if (!cool('forgot', EMAIL_COOLDOWN)) return notify('請稍等一分鐘後再寄送。', 'error');
    return withBusy(async () => {
      const { error } = await st.client.auth.resetPasswordForEmail(email, { redirectTo: SITE_URL });
      if (error) {
        st.cooldown.forgot = 0;
        return notify(friendlyError(error), 'error');
      }
      form.reset();
      // 不透露這個 Email 是否已註冊
      showSent(`如果 ${email} 已經註冊，你會收到一封重設密碼的信。請在這台裝置的瀏覽器打開信中的連結。`);
    });
  }

  function onResend() {
    const email = st.lastEmail || formValue($('#acc-login'), 'email').trim();
    if (!emailOk(email)) return notify('請先在上方輸入 Email。', 'error');
    if (!cool('resend', EMAIL_COOLDOWN)) return notify('請稍等一分鐘後再寄送。', 'error');
    return withBusy(async () => {
      const { error } = await st.client.auth.resend({ type: 'signup', email, options: { emailRedirectTo: SITE_URL } });
      if (error) {
        st.cooldown.resend = 0;
        return notify(friendlyError(error), 'error');
      }
      st.needResend = false;
      showSent(`已重新寄送驗證信到 ${email}。`);
    });
  }

  function onReset(form) {
    const password = formValue(form, 'password');
    if (password.length < 8) return notify('密碼至少需要 8 個字元。', 'error');
    if (password !== formValue(form, 'confirm')) return notify('兩次輸入的密碼不一致。', 'error');
    return withBusy(async () => {
      const { error } = await st.client.auth.updateUser({ password });
      if (error) return notify(friendlyError(error), 'error');
      form.reset();
      st.recovery = false;
      st.view = 'profile';
      notify('密碼已更新。', 'ok');
    });
  }

  function showSent(text) {
    $('#acc-sent-text').textContent = text;
    st.view = 'sent';
    render();
  }

  // ---------------------------------------------------------------------------
  // 畫面
  // ---------------------------------------------------------------------------
  let noticeTimer = null;
  function notify(text, kind = 'info') {
    const el = $('#acc-msg');
    el.textContent = text;
    el.className = `acc-msg acc-msg-${kind}`;
    clearTimeout(noticeTimer);
    if (kind !== 'error') noticeTimer = setTimeout(clearNotice, 6000);
    if (!game.isAccountOpen()) toast(text);
  }
  function clearNotice() {
    const el = $('#acc-msg');
    el.textContent = '';
    el.className = 'acc-msg hidden';
  }
  function toast(text) {
    const area = document.getElementById('toast-area');
    if (!area) return;
    const el = document.createElement('div');
    el.className = 'toast toast-info';
    el.setAttribute('role', 'status');
    el.textContent = text;
    area.appendChild(el);
    setTimeout(() => el.classList.add('leaving'), 3200);
    setTimeout(() => el.remove(), 3700);
  }

  function currentView() {
    if (!st.conf.ok) return 'disabled';
    if (st.sdkFailed && !st.client) return 'disabled';
    if (st.user && st.view === 'reset') return 'reset';
    if (st.pendingChoice) return 'choice';
    if (st.user) return st.ready ? 'profile' : 'loading';
    if (!st.client) return 'loading';
    return ['login', 'signup', 'forgot', 'sent'].includes(st.view) ? st.view : 'login';
  }

  const STATUS_LABEL = {
    idle: '尚未同步',
    syncing: '同步中…',
    synced: '已同步',
    offline: '離線中：進度先存在這台裝置，連線後自動上傳',
    error: '同步失敗，稍後會自動重試',
  };

  function displayName() {
    if (st.profile && st.profile.display_name) return st.profile.display_name;
    const uid = st.user ? st.user.id : activeId();
    const cached = uid ? store.get(K.profile(uid), null) : null;
    return (cached && cached.display_name) || (st.user && st.user.email) || '會員';
  }

  function renderChip() {
    const nameEl = document.getElementById('account-chip-name');
    const dot = document.getElementById('account-chip-status');
    // 只有「完全沒設定」才隱藏入口；直接開啟檔案（file://）時仍顯示，並說明要改用網址開啟
    if (st.conf.reason === 'unset') {
      chip.classList.add('hidden');
      return;
    }
    chip.classList.remove('hidden');
    let status = '';
    let label;
    if (st.conf.reason === 'file') {
      label = '會員・需用網址開啟';
      status = 'idle';
    } else if (!st.conf.ok) {
      label = '雲端設定錯誤';
      status = 'error';
    } else if (st.user || activeId()) {
      label = displayName();
      status = st.user ? st.status : 'offline';
      if (st.pendingChoice) status = 'syncing';
    } else {
      label = '訪客・登入同步';
    }
    nameEl.textContent = label;
    dot.className = 'chip-status' + (status ? ' status-' + status : '');
    chip.title = st.user ? `${label}（${STATUS_LABEL[st.status] || ''}）` : label;
  }

  function renderSync() {
    const text = $('#acc-sync-text');
    const dot = $('#acc-sync-dot');
    if (!text) return;
    let label = st.statusText || STATUS_LABEL[st.status] || '';
    const uid = activeId();
    if (st.status === 'synced' && uid) {
      const t = loadSyncMeta(uid).lastSync;
      if (t) label += `（${new Date(t).toLocaleTimeString()}）`;
    }
    text.textContent = label;
    dot.className = 'chip-status status-' + st.status;
    const q = $('#acc-queue');
    const n = uid ? getQueue(uid).length : 0;
    q.textContent = n ? `另有 ${n} 場紀錄在這台裝置上，下次同步時會上傳。` : '';
    q.classList.toggle('hidden', !n);
  }

  const MODE_NAME = { normal: '普通', timed: '限時' };
  const DIFF_NAME = { easy: '簡單', normal: '中等', hard: '困難' };

  function renderHistory() {
    const list = $('#acc-history');
    const h = st.history;
    list.textContent = '';
    const msg = h.loading ? '載入中…' : h.error || (h.rows.length ? '' : h.index === 0 ? '還沒有雲端紀錄，玩一場就會出現在這裡。' : '沒有更多紀錄。');
    if (msg) {
      const li = document.createElement('li');
      li.className = 'rec-empty';
      li.textContent = msg;
      list.appendChild(li);
    }
    if (!h.loading) {
      for (const r of h.rows) {
        const li = document.createElement('li');
        li.className = 'rec-row acc-run';
        const cells = [
          ['rec-rank', MODE_NAME[r.mode] || r.mode],
          ['rec-score', `${r.score} 分`],
          ['rec-meta', `${DIFF_NAME[r.difficulty] || r.difficulty} · 金幣 ${r.coins} · ${Math.round(r.duration)} 秒`],
          ['rec-date', new Date(r.played_at).toLocaleString()],
        ];
        for (const [cls, t] of cells) {
          const span = document.createElement('span');
          span.className = cls;
          span.textContent = t;
          li.appendChild(span);
        }
        list.appendChild(li);
      }
    }
    $('#acc-page').textContent = `第 ${h.index + 1} 頁`;
    $('[data-acc="prev"]').disabled = h.loading || h.index === 0;
    $('[data-acc="next"]').disabled = h.loading || !h.hasMore;
  }

  function renderCompare() {
    const p = st.pendingChoice;
    if (!p) return;
    const fill = (dl, s) => {
      dl.textContent = '';
      for (const [k, v] of [['金幣', s.coins], ['遊玩場次', s.games], ['成就', s.achievements], ['角色', s.characters], ['最高分', s.best]]) {
        const dt = document.createElement('dt');
        dt.textContent = k;
        const dd = document.createElement('dd');
        dd.textContent = String(v);
        dl.append(dt, dd);
      }
    };
    fill($('#acc-cmp-guest'), summarize(game.exportData()));
    fill($('#acc-cmp-cloud'), summarize(p.account));
  }

  function render() {
    renderChip();
    const view = currentView();
    screen.querySelectorAll('.acc-view').forEach((el) => el.classList.toggle('hidden', el.dataset.view !== view));
    if (view === 'disabled') {
      $('#acc-disabled-text').textContent = st.conf.ok ? DISABLED_TEXT.sdk : DISABLED_TEXT[st.conf.reason] || DISABLED_TEXT.unset;
    } else if (view === 'loading') {
      $('#acc-loading-text').textContent = st.pendingSwitch ? '已登入，等待網路連線以載入雲端進度…' : st.user ? '正在載入你的雲端進度…' : '連線中…';
    } else if (view === 'login') {
      $('[data-acc="resend"]').classList.toggle('hidden', !st.needResend);
    } else if (view === 'choice') {
      renderCompare();
    } else if (view === 'profile') {
      $('#acc-name').textContent = displayName();
      $('#acc-email').textContent = (st.user && st.user.email) || '';
      const since = st.profile && st.profile.created_at;
      $('#acc-since').textContent = since ? `加入日期：${new Date(since).toLocaleDateString()}` : '';
      renderSync();
      renderHistory();
    }
    // 送出中停用表單；分頁按鈕另外由 renderHistory 控制
    screen.querySelectorAll('.acc-view button, .acc-view input').forEach((el) => {
      if (el.dataset.acc !== 'prev' && el.dataset.acc !== 'next') el.disabled = st.busy;
    });
  }

  // ---------------------------------------------------------------------------
  // 事件
  // ---------------------------------------------------------------------------
  const forms = { 'acc-login': onLogin, 'acc-signup': onSignup, 'acc-forgot': onForgot, 'acc-reset': onReset };
  for (const [id, handler] of Object.entries(forms)) {
    const form = document.getElementById(id);
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        handler(form);
      });
    }
  }
  const renameForm = document.getElementById('acc-rename');
  renameForm.addEventListener('submit', (e) => {
    e.preventDefault();
    rename(formValue(renameForm, 'name').trim());
  });

  screen.addEventListener('click', (e) => {
    const viewBtn = e.target.closest('[data-acc-view]');
    if (viewBtn) {
      clearNotice();
      st.view = viewBtn.dataset.accView;
      st.needResend = false;
      render();
      const first = screen.querySelector(`.acc-view[data-view="${st.view}"] input`);
      if (first) first.focus();
      return;
    }
    const btn = e.target.closest('[data-acc]');
    if (!btn || btn.disabled) return;
    const act = btn.dataset.acc;
    if (act === 'resend') onResend();
    else if (act === 'merge') resolveChoice(true);
    else if (act === 'separate') resolveChoice(false);
    else if (act === 'logout') logout();
    else if (act === 'prev') pageHistory(-1);
    else if (act === 'next') pageHistory(1);
    else if (act === 'sync') {
      if (!cool('manual-sync', 5000)) return notify('剛剛才同步過，請稍等幾秒。', 'info');
      syncNow({ pull: true }).then(() => {
        invalidateHistory();
        loadHistory();
      });
    }
  });

  // 遊戲事件
  game.on('change', () => {
    if (isMemberActive()) requestSync('change');
  });
  game.on('run', (run) => {
    // 帳號占用存檔時就記錄（即使 SDK 還在載入或離線），之後一併上傳
    const uid = activeId();
    if (!uid) return;
    const q = getQueue(uid);
    q.push({
      client_id: uuid(),
      mode: run.mode,
      difficulty: run.difficulty,
      score: run.score,
      coins: run.coins,
      duration: run.duration,
      played_at: new Date(run.playedAt).toISOString(),
      powerups: Math.max(0, Math.min(10000, Math.floor(Number(run.powerups) || 0))),
    });
    store.set(K.queue(uid), q.slice(-RUN_QUEUE_MAX));
    if (isMemberActive()) requestSync('soon');
  });
  game.on('account-open', () => {
    render();
    if (!st.conf.ok) return;
    ensureClient()
      .then(() => {
        if (isMemberActive()) {
          loadProfile();
          loadHistory();
        }
      })
      .catch(() => render());
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      st.hiddenAt = Date.now();
      if (isMemberActive() && hasUnsynced()) syncNow(); // 切到背景前盡量上傳
    } else if (isMemberActive() && st.hiddenAt && Date.now() - st.hiddenAt > PULL_AFTER_HIDDEN) {
      syncNow({ pull: true }); // 離開很久：其他裝置可能已更新
    }
  });
  window.addEventListener('online', () => {
    if (st.pendingSwitch && st.user) exclusive(() => activateAccount(st.user));
    else if (isMemberActive()) syncNow({ pull: true });
    else if (st.conf.ok && st.sdkFailed && (activeId() || store.get(AUTH_STORAGE_KEY))) ensureClient().catch(() => {});
  });
  window.addEventListener('offline', () => {
    if (st.user) setStatus('offline');
  });

  // ---------------------------------------------------------------------------
  // 提供給 progress.js（成長系統）的最小介面
  //   只允許呼叫成長系統用到的 RPC；訪客模式下所有方法都會拒絕，不會載入 SDK 或連網
  // ---------------------------------------------------------------------------
  const ALLOWED_RPC = new Set(['get_progression', 'claim_reward']);

  window.FlappyKiroCloud = Object.freeze({
    on(event, fn) {
      if (cloudListeners[event] && typeof fn === 'function') cloudListeners[event].push(fn);
    },
    member: () => (isMemberActive() ? { id: st.user.id } : null),
    // 目前遊戲存檔屬於哪個帳號（離線開啟時也有值，但此時無法呼叫 RPC）；訪客為 null
    account: () => activeId(),
    status: () => st.status,
    async rpc(name, args) {
      if (!ALLOWED_RPC.has(name)) throw new Error('rpc_not_allowed');
      if (!isMemberActive() || !st.client) throw new Error('not_member');
      const { data, error } = await st.client.rpc(name, args || {});
      if (error) throw toError(error);
      return data;
    },
    // 最近的獎勵領取紀錄（RLS 只回傳自己的資料）
    async claims(limit = 15) {
      if (!isMemberActive() || !st.client) throw new Error('not_member');
      const { data, error } = await st.client
        .from('reward_claims')
        .select('id, kind, quest_id, period, coins, exp, detail, claimed_at')
        .eq('user_id', st.user.id)
        .order('claimed_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(Math.max(1, Math.min(50, limit)));
      if (error) throw toError(error);
      return data || [];
    },
    // 上傳尚未同步的存檔與遊戲紀錄，最多等約 9 秒
    async flush() {
      if (!isMemberActive()) return false;
      for (let i = 0; i < 4; i++) {
        await syncNow();
        if (!hasUnsynced()) return true;
        await sleep(2300);
      }
      return !hasUnsynced();
    },
    // 取得雲端最新存檔（例如領取獎勵之後）
    pull: () => (isMemberActive() ? syncNow({ pull: true }) : Promise.resolve()),
  });

  // ---------------------------------------------------------------------------
  // 啟動：只有在這台裝置有登入狀態、或網址帶有驗證結果時才載入 SDK
  // ---------------------------------------------------------------------------
  render();
  if (st.conf.ok) {
    const hasSession = !!store.get(AUTH_STORAGE_KEY, null);
    const fromEmail = !!(st.url.code || st.url.error || st.url.tokens);
    if (hasSession || fromEmail || activeId()) ensureClient().catch(() => {});
  } else if (st.url.code || st.url.error) {
    cleanUrl();
  }
})();
