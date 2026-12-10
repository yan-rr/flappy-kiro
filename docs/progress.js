'use strict';

// =============================================================================
// Flappy Kiro 玩家成長系統：每日 / 每週任務、每日登入獎勵、等級、稱號、徽章、等級造型
//
// * 會員：日期、任務進度與獎勵都由伺服器（Supabase）判斷與發放：
//     get_progression() 讀取進度，claim_reward() 領取。前端只負責顯示與送出請求，
//     無法指定日期、進度或獎勵金額；同一份獎勵在伺服器端只會入帳一次。
// * 訪客：相同的規則在本機執行，獎勵只保存在這台裝置（依裝置時間換算成 UTC+8）。
// * 等級只由 EXP 決定；稱號、徽章、造型依等級解鎖（純外觀，不影響玩法）。
// =============================================================================
(() => {
  const game = window.FlappyKiro;
  const screen = document.getElementById('quests-screen');
  if (!game || !screen) return;

  const cloud = () => window.FlappyKiroCloud || null;
  const accountId = () => (cloud() ? cloud().account() : null); // 存檔屬於哪個帳號（含離線）
  const onlineMember = () => (cloud() ? cloud().member() : null); // 可以呼叫伺服器的會員
  const $ = (id) => document.getElementById(id);

  // ---------------------------------------------------------------------------
  // 定義（會員的目標與獎勵以伺服器回傳為準；這裡的數字給訪客使用，並需與 schema.sql 一致）
  // ---------------------------------------------------------------------------
  const QUESTS = {
    d_play3: { period: 'daily', slot: 0, metric: 'runs', target: 3, coins: 20, exp: 30, icon: '🎮', name: '熱身飛行', desc: '遊玩 3 場' },
    d_score15: { period: 'daily', slot: 1, metric: 'score_best', target: 15, coins: 25, exp: 40, icon: '🏅', name: '小試身手', desc: '單場獲得 15 分' },
    d_coins20: { period: 'daily', slot: 2, metric: 'coins_total', target: 20, coins: 20, exp: 30, icon: '💰', name: '金幣收集', desc: '收集 20 枚金幣' },
    d_power3: { period: 'daily', slot: 3, metric: 'powerups_total', target: 3, coins: 20, exp: 30, icon: '✨', name: '道具玩家', desc: '使用 3 次特殊道具' },
    d_timed1: { period: 'daily', slot: 4, metric: 'timed_runs', target: 1, coins: 15, exp: 25, icon: '⏱', name: '限時挑戰', desc: '完成 1 場限時模式' },
    d_fly120: { period: 'daily', slot: 5, metric: 'duration_total', target: 120, coins: 20, exp: 35, icon: '🕊️', name: '長途飛行', desc: '累積飛行 120 秒' },
    w_play20: { period: 'weekly', slot: 0, metric: 'runs', target: 20, coins: 100, exp: 150, icon: '🗓️', name: '每週常客', desc: '本週遊玩 20 場' },
    w_score300: { period: 'weekly', slot: 1, metric: 'score_total', target: 300, coins: 120, exp: 200, icon: '📈', name: '分數累積', desc: '本週累積 300 分' },
    w_hard5: { period: 'weekly', slot: 2, metric: 'hard_runs', target: 5, coins: 150, exp: 250, icon: '🔥', name: '困難試煉', desc: '本週完成 5 場困難模式' },
  };
  const METRICS = ['runs', 'score_best', 'score_total', 'coins_total', 'powerups_total', 'timed_runs', 'hard_runs', 'duration_total'];
  const LOGIN_REWARDS = [[10, 10], [15, 15], [20, 20], [25, 25], [30, 30], [40, 40], [100, 120]]; // [金幣, EXP]

  const MAX_LEVEL = 30;
  const TITLES = [
    { id: 'rookie', name: '菜鳥幽靈', level: 1 },
    { id: 'cadet', name: '見習飛行員', level: 3 },
    { id: 'piper', name: '管道穿梭者', level: 5 },
    { id: 'hunter', name: '金幣獵人', level: 8 },
    { id: 'night', name: '夜空旅人', level: 12 },
    { id: 'neon', name: '霓虹傳奇', level: 16 },
    { id: 'king', name: '星際幽靈王', level: 25 },
  ];
  const BADGES = [
    { id: 'b_bronze', icon: '🥉', name: '銅翼徽章', level: 2 },
    { id: 'b_silver', icon: '🥈', name: '銀翼徽章', level: 6 },
    { id: 'b_gold', icon: '🥇', name: '金翼徽章', level: 10 },
    { id: 'b_diamond', icon: '💎', name: '鑽石徽章', level: 15 },
    { id: 'b_crown', icon: '👑', name: '王者徽章', level: 20 },
    { id: 'week_star', icon: '🌟', name: '七日之星', special: true, desc: '連續登入 7 天' },
  ];
  const BADGE_MAP = new Map(BADGES.map((b) => [b.id, b]));
  const TITLE_MAP = new Map(TITLES.map((t) => [t.id, t]));
  // 等級造型（與 game.js CHARACTERS 的 level 造型對應）
  const LEVEL_SKINS = [
    { id: 'neon', level: 5 },
    { id: 'shadow', level: 10 },
    { id: 'nova', level: 20 },
  ];

  // 升到下一級所需 EXP：100、150、200…（每級多 50）
  const expToReach = (L) => 100 * (L - 1) + 25 * (L - 1) * (L - 2);
  function levelInfo(exp) {
    let level = 1;
    while (level < MAX_LEVEL && exp >= expToReach(level + 1)) level++;
    const cur = expToReach(level);
    const capped = level >= MAX_LEVEL;
    const next = capped ? cur : expToReach(level + 1);
    return { level, exp, into: exp - cur, need: capped ? 0 : next - cur, ratio: capped ? 1 : (exp - cur) / (next - cur), max: capped };
  }
  const titleAt = (level) => TITLES.filter((t) => level >= t.level).sort((a, b) => b.level - a.level)[0] || null;
  const unlockedTitles = (level) => TITLES.filter((t) => level >= t.level);
  const unlockedBadges = (level, serverBadges) =>
    BADGES.filter((b) => (b.special ? serverBadges.includes(b.id) : level >= b.level));

  // ---------------------------------------------------------------------------
  // 日期（UTC+8，與伺服器 fk_game_day 相同）
  // ---------------------------------------------------------------------------
  const DAY_MS = 86400000;
  const TZ_MS = 8 * 3600000;
  const isDay = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
  const gameDay = (ms) => new Date(ms + TZ_MS).toISOString().slice(0, 10);
  const dayMs = (day) => Date.parse(day + 'T00:00:00Z');
  const addDays = (day, k) => new Date(dayMs(day) + k * DAY_MS).toISOString().slice(0, 10);
  const weekStartOf = (day) => addDays(day, -((new Date(dayMs(day)).getUTCDay() + 6) % 7));
  const dailySlots = (day) => {
    const n = Math.round((dayMs(day) - Date.UTC(2024, 0, 1)) / DAY_MS);
    return [n, n + 1, n + 3].map((x) => ((x % 6) + 6) % 6);
  };
  const claimKey = (q, today, week) => `${q.period}:${q.period === 'daily' ? today : week}:${q.id}`;

  // ---------------------------------------------------------------------------
  // 本機儲存（訪客）
  // ---------------------------------------------------------------------------
  const GUEST_KEY = 'flappyKiro.progress';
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
      } catch {
        /* 容量不足或無痕模式 */
      }
    },
  };
  const count = (v) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  };
  const emptyMetrics = () => Object.fromEntries(METRICS.map((k) => [k, 0]));
  const cleanMetrics = (m) => Object.fromEntries(METRICS.map((k) => [k, count(m && m[k])]));

  function loadGuest() {
    const raw = store.get(GUEST_KEY, null) || {};
    const claims = {};
    if (raw.claims && typeof raw.claims === 'object') {
      for (const [k, v] of Object.entries(raw.claims)) if (v === true && /^(login|daily|weekly):/.test(k)) claims[k] = true;
    }
    const s = {
      exp: count(raw.exp),
      streak: count(raw.streak),
      lastLoginDay: isDay(raw.lastLoginDay) ? raw.lastLoginDay : null,
      badges: Array.isArray(raw.badges) ? raw.badges.filter((b) => BADGE_MAP.has(b) && BADGE_MAP.get(b).special) : [],
      day: { key: raw.day && isDay(raw.day.key) ? raw.day.key : null, m: cleanMetrics(raw.day && raw.day.m) },
      week: { key: raw.week && isDay(raw.week.key) ? raw.week.key : null, m: cleanMetrics(raw.week && raw.week.m) },
      claims,
      history: Array.isArray(raw.history) ? raw.history.filter((h) => h && typeof h === 'object').slice(0, 30) : [],
    };
    rollover(s);
    return s;
  }

  // 換日 / 換週：重置進度，只保留本日與本週的領取紀錄
  function rollover(s) {
    const today = gameDay(Date.now());
    const week = weekStartOf(today);
    let changed = false;
    if (s.day.key !== today) {
      s.day = { key: today, m: emptyMetrics() };
      changed = true;
    }
    if (s.week.key !== week) {
      s.week = { key: week, m: emptyMetrics() };
      changed = true;
    }
    for (const k of Object.keys(s.claims)) {
      if (!k.includes(':' + today + ':') && !k.includes(':' + week + ':') && k !== 'login:' + today) {
        delete s.claims[k];
        changed = true;
      }
    }
    return changed;
  }

  const saveGuest = (s) => store.set(GUEST_KEY, s);
  let guest = loadGuest();

  // ---------------------------------------------------------------------------
  // 狀態
  // ---------------------------------------------------------------------------
  const memberKey = (uid) => `flappyKiro.progress.member.${uid}`; // 會員進度快取（離線時顯示用）
  const st = {
    member: null, // { uid, data(已驗證), at }
    loading: null,
    inflight: new Set(), // 正在送出的領取請求（防止連點與重複請求）
    history: { owner: null, rows: [], at: 0, loading: false, error: '' },
    levels: {}, // owner → 上次看到的等級（用來判斷升級）
    hinted: '',
    claimable: 0,
    msgTimer: null,
    tick: null,
  };
  const ownerId = () => accountId() || 'guest';
  const HISTORY_TTL = 30 * 1000;
  const PROGRESS_TTL = 60 * 1000;

  // 伺服器回傳的資料一律視為不可信：只接受已知欄位與合理範圍
  function sanitizeServer(d, at = Date.now()) {
    if (!d || typeof d !== 'object' || !isDay(d.today)) return null;
    const t = Date.parse(d.server_time);
    const quests = Array.isArray(d.quests)
      ? d.quests
          .filter((q) => q && QUESTS[q.id] && QUESTS[q.id].period === q.period)
          .map((q) => ({
            id: q.id,
            period: q.period,
            target: Math.max(1, count(q.target)),
            coins: Math.min(100000, count(q.coins)),
            exp: Math.min(100000, count(q.exp)),
            progress: count(q.progress),
            claimed: q.claimed === true,
          }))
      : [];
    return {
      today: d.today,
      weekStart: isDay(d.week_start) ? d.week_start : weekStartOf(d.today),
      exp: count(d.exp),
      streak: count(d.streak),
      loginClaimed: d.login_claimed === true,
      loginDay: Math.min(7, Math.max(1, count(d.login_day) || 1)),
      badges: Array.isArray(d.badges) ? d.badges.filter((b) => BADGE_MAP.has(b) && BADGE_MAP.get(b).special) : [],
      quests,
      dayReset: Date.parse(d.next_reset) || null,
      weekReset: Date.parse(d.week_reset) || null,
      offset: Number.isFinite(t) ? t - at : 0, // 伺服器時間 − 本機時間
    };
  }

  function questView(def, id, src) {
    return { id, period: def.period, icon: def.icon, name: def.name, desc: def.desc, target: src.target, coins: src.coins, exp: src.exp, progress: Math.min(src.target, src.progress), claimed: src.claimed, complete: src.progress >= src.target };
  }

  function guestModel() {
    if (rollover(guest)) saveGuest(guest);
    const today = gameDay(Date.now());
    const week = weekStartOf(today);
    // 裝置時鐘被往回調時，視為今天已領取，避免重複領取
    const claimed = guest.lastLoginDay !== null && guest.lastLoginDay >= today;
    const k = claimed ? guest.streak - 1 : guest.lastLoginDay === addDays(today, -1) ? guest.streak : 0;
    const slots = dailySlots(today);
    const quests = [];
    for (const [id, def] of Object.entries(QUESTS)) {
      if (def.period === 'daily' && !slots.includes(def.slot)) continue;
      const m = def.period === 'daily' ? guest.day.m : guest.week.m;
      quests.push(questView(def, id, { target: def.target, coins: def.coins, exp: def.exp, progress: m[def.metric], claimed: !!guest.claims[claimKey({ period: def.period, id }, today, week)] }));
    }
    quests.sort((a, b) => (a.period === b.period ? QUESTS[a.id].slot - QUESTS[b.id].slot : a.period < b.period ? -1 : 1));
    return {
      kind: 'guest',
      online: true,
      stale: false,
      today,
      weekStart: week,
      exp: guest.exp,
      streak: guest.lastLoginDay !== null && guest.lastLoginDay >= addDays(today, -1) ? guest.streak : 0,
      loginClaimed: claimed,
      loginDay: (k % 7) + 1,
      badges: guest.badges,
      quests,
      dayReset: dayMs(addDays(today, 1)) - TZ_MS,
      weekReset: dayMs(addDays(week, 7)) - TZ_MS,
      offset: 0,
    };
  }

  function memberModel(acc, online) {
    let data = st.member && st.member.uid === acc ? st.member.data : null;
    if (!data) {
      const cached = store.get(memberKey(acc), null);
      data = cached ? sanitizeServer(cached.raw, cached.at) : null;
    }
    if (!data) {
      return { kind: 'member', online, stale: true, today: gameDay(Date.now()), weekStart: weekStartOf(gameDay(Date.now())), exp: 0, streak: 0, loginClaimed: true, loginDay: 1, badges: [], quests: [], dayReset: null, weekReset: null, offset: 0, empty: true };
    }
    const quests = data.quests.map((q) => questView(QUESTS[q.id], q.id, q));
    quests.sort((a, b) => (a.period === b.period ? QUESTS[a.id].slot - QUESTS[b.id].slot : a.period < b.period ? -1 : 1));
    return { kind: 'member', online, stale: !online || !st.member, ...data, quests };
  }

  // 瀏覽器回報離線，或雲端模組已判定離線時，不能領取（日期與獎勵必須由伺服器確認）
  const networkUp = () => navigator.onLine !== false && !(cloud() && cloud().status() === 'offline');

  function currentModel() {
    const acc = accountId();
    if (!acc) return guestModel();
    const m = onlineMember();
    return memberModel(acc, !!(m && m.id === acc) && networkUp());
  }

  const canClaim = (model) => model.kind === 'guest' || (model.online && !model.stale);
  function claimableCount(model) {
    if (!canClaim(model)) return 0;
    return (model.loginClaimed ? 0 : 1) + model.quests.filter((q) => q.complete && !q.claimed).length;
  }

  // ---------------------------------------------------------------------------
  // 訪客：本機版任務進度與領取（規則與伺服器相同，只保存在這台裝置）
  // ---------------------------------------------------------------------------
  function guestAddRun(run) {
    rollover(guest);
    const add = (bucket) => {
      const m = bucket.m;
      m.runs += 1;
      m.score_best = Math.max(m.score_best, count(run.score));
      m.score_total += count(run.score);
      m.coins_total += count(run.coins);
      m.powerups_total += count(run.powerups);
      if (run.mode === 'timed') m.timed_runs += 1;
      if (run.difficulty === 'hard') m.hard_runs += 1;
      m.duration_total += Math.floor(Number(run.duration) || 0);
    };
    add(guest.day);
    add(guest.week);
    saveGuest(guest);
  }

  function pushHistory(entry) {
    guest.history.unshift({ ...entry, t: Date.now() });
    guest.history = guest.history.slice(0, 30);
  }

  function guestClaim(kind, questId) {
    rollover(guest);
    const model = guestModel();
    const { today, weekStart } = model;
    let key;
    let coins;
    let exp;
    let extra = {};
    if (kind === 'login') {
      if (model.loginClaimed) return { ok: false, reason: 'already_claimed' };
      key = 'login:' + today;
      const streak = guest.lastLoginDay === addDays(today, -1) ? guest.streak + 1 : 1;
      const cycle = ((streak - 1) % 7) + 1;
      [coins, exp] = LOGIN_REWARDS[cycle - 1];
      guest.streak = streak;
      guest.lastLoginDay = today;
      if (cycle === 7 && !guest.badges.includes('week_star')) guest.badges.push('week_star');
      extra = { streak, cycle_day: cycle, badge: cycle === 7 ? 'week_star' : null };
      pushHistory({ kind, name: `每日登入 第 ${cycle} 天`, coins, exp });
    } else {
      const def = QUESTS[questId];
      if (!def || def.period !== kind) return { ok: false, reason: 'invalid_quest' };
      const q = model.quests.find((x) => x.id === questId);
      if (!q) return { ok: false, reason: 'quest_not_active' };
      key = claimKey({ period: kind, id: questId }, today, weekStart);
      if (guest.claims[key]) return { ok: false, reason: 'already_claimed' };
      if (!q.complete) return { ok: false, reason: 'not_complete' };
      coins = def.coins;
      exp = def.exp;
      pushHistory({ kind, name: def.name, coins, exp });
    }
    guest.claims[key] = true;
    guest.exp += exp;
    saveGuest(guest);
    game.grantCoins(coins);
    return { ok: true, coins, exp, total_exp: guest.exp, ...extra };
  }

  // ---------------------------------------------------------------------------
  // 會員：向伺服器讀取進度與領取獎勵
  // ---------------------------------------------------------------------------
  async function refresh(force = false) {
    const m = onlineMember();
    if (!m) return;
    if (!force && st.member && st.member.uid === m.id && Date.now() - st.member.at < PROGRESS_TTL) return;
    if (st.loading) return st.loading;
    st.loading = (async () => {
      try {
        const raw = await cloud().rpc('get_progression');
        const at = Date.now();
        const data = sanitizeServer(raw, at);
        if (data && onlineMember() && onlineMember().id === m.id) {
          st.member = { uid: m.id, data, at };
          store.set(memberKey(m.id), { raw, at });
        }
      } catch {
        /* 離線或伺服器忙碌：沿用快取，不影響遊戲 */
      } finally {
        st.loading = null;
        onModelChanged();
      }
    })();
    return st.loading;
  }

  async function memberClaim(kind, questId) {
    const args = { p_kind: kind, p_quest: questId || null };
    try {
      return await cloud().rpc('claim_reward', args);
    } catch (e) {
      if (e && e.message === 'no_save') {
        await cloud().flush(); // 先建立雲端存檔再重試一次
        return cloud().rpc('claim_reward', args);
      }
      throw e;
    }
  }

  // ---------------------------------------------------------------------------
  // 領取流程（會員與訪客共用）
  // ---------------------------------------------------------------------------
  async function claim(kind, questId, btn) {
    const key = `${kind}:${questId || ''}`;
    if (st.inflight.has(key)) return; // 同一份獎勵送出中：忽略重複點擊
    const model = currentModel();
    if (!canClaim(model)) return say('離線中，需要連線後才能領取（日期與獎勵由伺服器確認）。', 'info');
    st.inflight.add(key);
    if (btn) btn.disabled = true;
    try {
      let res;
      if (model.kind === 'guest') res = guestClaim(kind, questId);
      else res = await memberClaim(kind, questId);
      if (res && res.ok) {
        celebrate(kind, questId, res);
        if (model.kind === 'member') {
          await cloud().pull(); // 獎勵金幣已由伺服器加進雲端存檔，取回並合併到本機
          await refresh(true);
        }
      } else {
        const reason = res && res.reason;
        say(
          reason === 'already_claimed' ? '這份獎勵已經領取過了。' : reason === 'not_complete' ? '任務還沒完成，再努力一下！' : '現在無法領取這個獎勵。',
          'info',
        );
        if (model.kind === 'member') await refresh(true);
      }
    } catch (e) {
      const net = e && e.network;
      say(net ? '無法連線到伺服器，請稍後再試。' : '領取失敗：' + ((e && e.message) || '未知錯誤'), 'error');
      if (!net && model.kind === 'member') refresh(true);
    } finally {
      st.inflight.delete(key);
      onModelChanged();
      if (model.kind === 'member') st.history.at = 0;
      if (game.isQuestsOpen() && model.kind === 'member') loadHistory(true);
    }
  }

  // ---------------------------------------------------------------------------
  // 小工具與通知
  // ---------------------------------------------------------------------------
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function sparks(host, n) {
    for (let i = 0; i < n; i++) {
      const s = el('span', 'toast-spark');
      const a = (i / n) * Math.PI * 2;
      const d = 40 + Math.random() * 40;
      s.style.left = '38px';
      s.style.top = '50%';
      s.style.setProperty('--dx', `${Math.cos(a) * d}px`);
      s.style.setProperty('--dy', `${Math.sin(a) * d}px`);
      s.style.animationDelay = `${0.15 + Math.random() * 0.15}s`;
      if (i % 3 === 0) s.style.background = '#4de8ff';
      host.appendChild(s);
    }
  }

  function showToast(cls, icon, head, name, line) {
    const area = $('toast-area');
    if (!area) return;
    const t = el('div', 'toast ' + cls);
    t.setAttribute('role', 'status');
    const ic = el('div', 'toast-icon', icon);
    const body = el('div');
    body.append(el('div', 'toast-head', head), el('div', 'toast-name', name));
    if (line) body.appendChild(el('div', 'toast-reward', line));
    t.append(ic, body);
    sparks(t, 12);
    area.appendChild(t);
    setTimeout(() => t.classList.add('leaving'), 3200);
    setTimeout(() => t.remove(), 3700);
  }

  const rewardToast = (o) => showToast('toast-reward-claim', o.icon, o.head, o.name, o.line);

  function infoToast(text) {
    const area = $('toast-area');
    if (!area) return;
    const t = el('div', 'toast toast-info', text);
    t.setAttribute('role', 'status');
    area.appendChild(t);
    setTimeout(() => t.classList.add('leaving'), 3200);
    setTimeout(() => t.remove(), 3700);
  }

  function say(text, kind = 'info') {
    if (game.isQuestsOpen()) {
      const m = $('q-msg');
      m.textContent = text;
      m.className = `acc-msg acc-msg-${kind}`;
      clearTimeout(st.msgTimer);
      if (kind !== 'error') st.msgTimer = setTimeout(() => { m.className = 'acc-msg hidden'; m.textContent = ''; }, 5000);
    } else {
      infoToast(text);
    }
  }

  function celebrate(kind, questId, res) {
    game.playSfx('achievement');
    const def = QUESTS[questId];
    const coins = count(res.coins);
    const exp = count(res.exp);
    const name = kind === 'login' ? `每日登入 第 ${Math.min(7, count(res.cycle_day) || 1)} 天` : def ? def.name : '任務完成';
    rewardToast({ icon: kind === 'login' ? '📅' : def ? def.icon : '🎯', head: '獎勵入帳', name, line: `+${coins} 金幣 · +${exp} EXP` });
    const b = BADGE_MAP.get(res.badge);
    if (b) setTimeout(() => rewardToast({ icon: b.icon, head: '特殊獎勵', name: b.name, line: '連續登入 7 天！' }), 600);
  }

  // ---------------------------------------------------------------------------
  // 等級效果：解鎖造型、升級通知
  // ---------------------------------------------------------------------------
  function applyLevelEffects(model) {
    if (model.empty) return;
    const info = levelInfo(model.exp);
    for (const s of LEVEL_SKINS) if (info.level >= s.level) game.grantCharacter(s.id);
    const owner = ownerId();
    const prev = st.levels[owner];
    st.levels[owner] = info.level;
    if (prev === undefined || info.level <= prev || model.stale) return;
    const names = [];
    for (const t of TITLES) if (t.level > prev && t.level <= info.level) names.push('稱號「' + t.name + '」');
    for (const b of BADGES) if (!b.special && b.level > prev && b.level <= info.level) names.push(b.icon + ' ' + b.name);
    const chars = new Map(game.characters().map((c) => [c.id, c]));
    for (const s of LEVEL_SKINS) if (s.level > prev && s.level <= info.level && chars.get(s.id)) names.push('造型「' + chars.get(s.id).name + '」');
    game.playSfx('scene');
    showToast('toast-levelup', '⬆', 'LEVEL UP!', `Lv.${info.level}`, names.length ? '解鎖：' + names.join('、') : '繼續加油！');
  }

  // ---------------------------------------------------------------------------
  // 畫面：等級卡
  // ---------------------------------------------------------------------------
  function equipped(model) {
    const info = levelInfo(model.exp);
    const cos = game.cosmetics();
    const titles = unlockedTitles(info.level);
    const title = TITLE_MAP.get(cos.title) && titles.some((t) => t.id === cos.title) ? TITLE_MAP.get(cos.title) : titleAt(info.level);
    const badge = BADGE_MAP.get(cos.badge) && unlockedBadges(info.level, model.badges).some((b) => b.id === cos.badge) ? BADGE_MAP.get(cos.badge) : null;
    return { info, title, badge };
  }

  function renderLevelCard(box, model) {
    if (!box) return;
    const { info, title, badge } = equipped(model);
    const pct = Math.round(info.ratio * 100);
    const prev = Number(box.dataset.ratio);
    box.textContent = '';
    const lv = el('div', 'lv-badge');
    lv.append(el('small', null, 'LV'), el('b', null, String(info.level)));
    const body = el('div', 'lv-body');
    const top = el('div', 'lv-title');
    top.appendChild(el('span', 'lv-title-text', title ? title.name : ''));
    if (badge) {
      const ic = el('span', 'lv-badge-ic', badge.icon);
      ic.title = badge.name;
      top.appendChild(ic);
    }
    const bar = el('div', 'exp-bar');
    const fill = el('span');
    fill.style.width = (Number.isFinite(prev) && prev <= pct ? prev : 0) + '%';
    bar.appendChild(fill);
    body.append(top, bar, el('div', 'lv-exp', info.max ? `MAX · ${info.exp} EXP` : `${info.into} / ${info.need} EXP`));
    box.append(lv, body);
    box.dataset.ratio = String(pct);
    requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = pct + '%'; }));
  }

  function renderMenuCard(model) {
    const box = $('menu-level');
    if (box) renderLevelCard(box, model);
    const dot = $('quest-dot');
    if (dot) {
      dot.textContent = String(st.claimable);
      dot.classList.toggle('hidden', st.claimable === 0);
    }
  }

  // ---------------------------------------------------------------------------
  // 畫面：任務頁
  // ---------------------------------------------------------------------------
  function fmtCountdown(ms) {
    if (!Number.isFinite(ms) || ms < 0) return '';
    const s = Math.floor(ms / 1000);
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    const p = (n) => String(n).padStart(2, '0');
    return d > 0 ? `${d} 天 ${h} 小時` : `${p(h)}:${p(m)}:${p(s % 60)}`;
  }

  function updateCountdowns(model) {
    const now = Date.now() + (model.offset || 0);
    const dEl = $('q-daily-reset');
    const wEl = $('q-weekly-reset');
    if (dEl) dEl.textContent = model.dayReset ? `${fmtCountdown(model.dayReset - now)} 後重置` : '';
    if (wEl) wEl.textContent = model.weekReset ? `${fmtCountdown(model.weekReset - now)} 後重置` : '';
    if (model.dayReset && now >= model.dayReset + 1000 && model.kind === 'member') refresh(true); // 跨日：向伺服器重新取得
    if (model.kind === 'guest' && model.dayReset && Date.now() >= model.dayReset) onModelChanged();
  }

  function questItem(q) {
    const li = el('li', 'quest' + (q.claimed ? ' claimed' : q.complete ? ' ready' : ''));
    li.dataset.id = q.id;
    li.append(el('div', 'quest-icon', q.icon));
    const body = el('div', 'quest-body');
    body.append(el('div', 'quest-name', q.name), el('div', 'quest-desc', q.desc));
    const bar = el('div', 'quest-bar');
    const fill = el('span');
    fill.style.width = Math.round((q.progress / q.target) * 100) + '%';
    bar.appendChild(fill);
    body.appendChild(bar);
    const side = el('div', 'quest-side');
    side.appendChild(el('div', 'quest-num', `${q.progress} / ${q.target}`));
    side.appendChild(el('div', 'quest-reward', `+${q.coins} 金幣 · +${q.exp} EXP`));
    const btn = el('button', 'btn small ' + (q.complete && !q.claimed ? 'primary' : 'ghost-btn'));
    btn.type = 'button';
    btn.dataset.claim = 'quest';
    btn.dataset.kind = q.period;
    btn.dataset.quest = q.id;
    btn.textContent = q.claimed ? '已領取' : q.complete ? '領取' : '進行中';
    btn.disabled = q.claimed || !q.complete || st.inflight.has(`${q.period}:${q.id}`);
    side.appendChild(btn);
    li.append(body, side);
    return li;
  }

  function renderLogin(model) {
    const box = $('q-login');
    box.textContent = '';
    const day = model.loginDay;
    for (let i = 1; i <= 7; i++) {
      const done = model.loginClaimed ? i <= day : i < day;
      const current = !model.loginClaimed && i === day;
      const cell = el('div', 'login-day' + (done ? ' done' : '') + (current ? ' current' : '') + (i === 7 ? ' special' : ''));
      cell.append(el('small', null, `第 ${i} 天`), el('div', 'login-ic', done ? '✔' : i === 7 ? '🌟' : '🪙'), el('b', null, `${LOGIN_REWARDS[i - 1][0]}`));
      cell.title = `${LOGIN_REWARDS[i - 1][0]} 金幣 + ${LOGIN_REWARDS[i - 1][1]} EXP` + (i === 7 ? ' + 七日之星徽章' : '');
      box.appendChild(cell);
    }
    const btn = $('q-login-btn');
    const can = canClaim(model);
    btn.disabled = model.loginClaimed || !can || st.inflight.has('login:');
    btn.textContent = model.loginClaimed ? '今天已領取，明天再來！' : can ? `領取第 ${day} 天獎勵` : '離線中，連線後可領取';
    $('q-login-note').textContent = model.streak > 0 ? `連續登入 ${model.streak} 天` : '今天開始累積連續登入';
  }

  function renderCosmetics(model) {
    const { info, title, badge } = equipped(model);
    const tbox = $('q-titles');
    tbox.textContent = '';
    for (const t of TITLES) {
      const open = info.level >= t.level;
      const b = el('button', 'chip' + (open ? '' : ' locked') + (title && title.id === t.id ? ' active' : ''), open ? t.name : `🔒 Lv.${t.level}`);
      b.type = 'button';
      b.dataset.title = t.id;
      b.disabled = !open;
      if (!open) b.title = `${t.name}（Lv.${t.level} 解鎖）`;
      tbox.appendChild(b);
    }
    const bbox = $('q-badges');
    bbox.textContent = '';
    const open = new Set(unlockedBadges(info.level, model.badges).map((b) => b.id));
    for (const bd of BADGES) {
      const ok = open.has(bd.id);
      const b = el('button', 'chip badge-chip' + (ok ? '' : ' locked') + (badge && badge.id === bd.id ? ' active' : ''));
      b.type = 'button';
      b.dataset.badge = bd.id;
      b.disabled = !ok;
      b.append(el('span', 'badge-ic', ok ? bd.icon : '🔒'), el('span', null, bd.special ? bd.name : ok ? bd.name : `Lv.${bd.level}`));
      b.title = bd.special ? `${bd.name}（${bd.desc}）` : `${bd.name}（Lv.${bd.level} 解鎖）`;
      bbox.appendChild(b);
    }
  }

  function renderRoadmap(model) {
    const box = $('q-roadmap');
    box.textContent = '';
    const info = levelInfo(model.exp);
    const chars = new Map(game.characters().map((c) => [c.id, c]));
    const byLevel = new Map();
    const add = (lv, txt) => byLevel.set(lv, [...(byLevel.get(lv) || []), txt]);
    for (const t of TITLES) if (t.level > 1) add(t.level, '🏷 ' + t.name);
    for (const b of BADGES) if (!b.special) add(b.level, b.icon + ' ' + b.name);
    for (const s of LEVEL_SKINS) add(s.level, '👻 ' + ((chars.get(s.id) || {}).name || s.id));
    for (const lv of [...byLevel.keys()].sort((a, b) => a - b)) {
      const li = el('li', info.level >= lv ? 'done' : '');
      li.append(el('b', null, `Lv.${lv}`), el('span', null, byLevel.get(lv).join('　')));
      box.appendChild(li);
    }
  }

  function historyRows() {
    if (accountId()) return st.history.owner === accountId() ? st.history.rows : [];
    return guest.history.map((h) => ({ name: h.name, coins: count(h.coins), exp: count(h.exp), at: h.t }));
  }

  function renderHistoryInto(list, limit) {
    list.textContent = '';
    const rows = historyRows().slice(0, limit);
    if (!rows.length) {
      const msg = st.history.loading ? '載入中…' : st.history.error || '還沒有領取紀錄，完成任務後會顯示在這裡。';
      list.appendChild(el('li', 'rec-empty', msg));
      return;
    }
    for (const r of rows) {
      const li = el('li', 'rec-row claim-row');
      li.append(el('span', 'rec-rank', r.icon || '🎁'), el('span', 'rec-score claim-name', r.name), el('span', 'rec-meta', `+${r.coins} 金幣 · +${r.exp} EXP`), el('span', 'rec-date', new Date(r.at).toLocaleString()));
      list.appendChild(li);
    }
  }

  function renderQuests() {
    const model = currentModel();
    renderLevelCard($('q-level'), model);
    const note = $('q-note');
    const offline = model.kind === 'member' && !model.online;
    note.textContent = model.kind === 'guest'
      ? '訪客模式：任務與獎勵只保存在這台裝置。登入會員後，進度會由伺服器計算並同步到雲端。'
      : offline
        ? '離線中：顯示上次同步的進度。日期與獎勵需要連線由伺服器確認，連線後才能領取。'
        : model.empty ? '正在載入你的進度…' : '';
    note.classList.toggle('hidden', !note.textContent);
    renderLogin(model);
    const fill = (id, period) => {
      const ul = $(id);
      ul.textContent = '';
      const items = model.quests.filter((q) => q.period === period);
      if (!items.length) ul.appendChild(el('li', 'rec-empty', model.empty ? '載入中…' : '沒有任務'));
      for (const q of items) ul.appendChild(questItem(q));
    };
    fill('q-daily', 'daily');
    fill('q-weekly', 'weekly');
    renderCosmetics(model);
    renderRoadmap(model);
    renderHistoryInto($('q-history'), 10);
    updateCountdowns(model);
  }

  // 會員中心：等級、EXP 進度條與任務紀錄
  function renderAccount() {
    const box = $('acc-growth');
    if (!box) return;
    const model = currentModel();
    if (!accountId()) return;
    renderLevelCard(box, model);
    const list = $('acc-claims');
    if (list) renderHistoryInto(list, 10);
  }

  // 領取紀錄（會員：伺服器；訪客：本機）
  async function loadHistory(force = false) {
    const m = onlineMember();
    if (!m) return;
    const h = st.history;
    if (!force && h.owner === m.id && Date.now() - h.at < HISTORY_TTL) return;
    h.loading = true;
    try {
      const rows = await cloud().claims(10);
      h.owner = m.id;
      h.rows = rows.map((r) => {
        const def = QUESTS[r.quest_id];
        const cycle = r.detail && count(r.detail.cycle_day);
        return {
          name: r.kind === 'login' ? `每日登入 第 ${cycle || '?'} 天` : def ? def.name : '任務獎勵',
          icon: r.kind === 'login' ? '📅' : def ? def.icon : '🎁',
          coins: count(r.coins),
          exp: count(r.exp),
          at: Date.parse(r.claimed_at) || Date.now(),
        };
      });
      h.at = Date.now();
      h.error = '';
    } catch (e) {
      h.error = e && e.network ? '離線中，無法載入領取紀錄。' : '無法載入領取紀錄。';
    } finally {
      h.loading = false;
      if (game.isQuestsOpen()) renderQuests();
      renderAccount();
    }
  }

  // ---------------------------------------------------------------------------
  // 整體更新
  // ---------------------------------------------------------------------------
  function onModelChanged() {
    const model = currentModel();
    st.claimable = claimableCount(model);
    applyLevelEffects(model);
    renderMenuCard(model);
    if (game.isQuestsOpen()) renderQuests();
    renderAccount();
  }

  function startTick() {
    if (st.tick) return;
    st.tick = setInterval(() => {
      if (!game.isQuestsOpen()) {
        clearInterval(st.tick);
        st.tick = null;
        return;
      }
      updateCountdowns(currentModel());
    }, 1000);
  }

  // ---------------------------------------------------------------------------
  // 事件
  // ---------------------------------------------------------------------------
  screen.addEventListener('click', (e) => {
    const c = e.target.closest('[data-claim]');
    if (c && !c.disabled) {
      c.blur();
      claim(c.dataset.claim === 'login' ? 'login' : c.dataset.kind, c.dataset.quest, c);
      return;
    }
    const t = e.target.closest('[data-title]');
    if (t && !t.disabled) {
      t.blur();
      game.setCosmetics({ title: t.dataset.title });
      onModelChanged();
      return;
    }
    const b = e.target.closest('[data-badge]');
    if (b && !b.disabled) {
      b.blur();
      const same = game.cosmetics().badge === b.dataset.badge;
      game.setCosmetics({ badge: same ? '' : b.dataset.badge }); // 再點一次可取消配戴
      onModelChanged();
    }
  });

  game.on('run', (run) => {
    if (accountId()) return; // 會員的進度由伺服器根據上傳的紀錄計算，同步完成後再更新
    const before = st.claimable;
    guestAddRun(run);
    onModelChanged();
    if (st.claimable > before) setTimeout(() => infoToast('🎯 有任務可以領取了！'), 900);
  });

  game.on('quests-open', async () => {
    startTick();
    renderQuests();
    if (onlineMember()) {
      // 先把剛玩完的紀錄上傳，進度才是最新的；再取回其他裝置領取的獎勵（金幣）
      await Promise.race([cloud().flush(), new Promise((r) => setTimeout(r, 9000))]).catch(() => {});
      await cloud().pull().catch(() => {});
      await refresh(true);
      loadHistory(true);
    }
  });

  game.on('menu-open', () => {
    onModelChanged();
    if (onlineMember()) refresh(false);
    const model = currentModel();
    const tag = `${ownerId()}:${model.today}`;
    if (canClaim(model) && !model.loginClaimed && st.hinted !== tag) {
      st.hinted = tag;
      // 只在仍停留在主選單時提示（已經點進任務頁就不需要了）
      setTimeout(() => {
        if (game.isMenu()) infoToast('📅 今日登入獎勵可以領取了！');
      }, 700);
    }
  });

  game.on('account-open', () => {
    renderAccount();
    if (onlineMember()) {
      refresh(false);
      loadHistory(false);
    }
  });

  if (cloud()) {
    cloud().on('member', () => {
      st.member = null;
      st.history = { owner: null, rows: [], at: 0, loading: false, error: '' };
      const acc = accountId();
      // 清除其他帳號留在這台裝置上的快取
      try {
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const k = localStorage.key(i);
          if (k && k.startsWith('flappyKiro.progress.member.') && (!acc || k !== memberKey(acc))) localStorage.removeItem(k);
        }
      } catch {
        /* ignore */
      }
      onModelChanged();
      refresh(true);
      loadHistory(true);
    });
    cloud().on('synced', (info) => {
      if (info && info.runsSent > 0) {
        const before = st.claimable;
        refresh(true).then(() => {
          if (st.claimable > before) infoToast('🎯 有任務可以領取了！');
        });
        st.history.at = 0;
      }
      renderMenuCard(currentModel());
    });
  }

  // 其他分頁修改了訪客進度時同步（例如在另一個分頁領取）
  window.addEventListener('storage', (e) => {
    if (e.key === GUEST_KEY) {
      guest = loadGuest();
      onModelChanged();
    }
  });

  onModelChanged();
  if (onlineMember()) refresh(false);
})();
