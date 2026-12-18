'use strict';

/* =============================================================================
 * 檔案：docs/js/save-audio.js
 * 職責：本機存檔讀寫與資料驗證（最高分、6 組模式難度紀錄、金幣、角色、成就）、
 *       雲端同步事件橋接（供 cloud.js / progress.js 呼叫）、行動裝置 LITE 偵測、
 *       Web Audio 合成音效（sfx）與 10 場景變調背景音樂（music）。
 * ============================================================================= */
(() => {
  const FK = window.__FK__;
  const {
    KEYS,
    DIFFICULTIES,
    DIFF_IDS,
    MODE_IDS,
    RECORD_TOP,
    MODES,
    CHAR_MAP,
    SCENES,
    ACH_IDS,
    clamp,
    hasKey,
    toCount,
    storage,
  } = FK;

  // ---------------------------------------------------------------------------
  // 存檔（最高分、金幣、角色）
  // ---------------------------------------------------------------------------
  const emptyRecord = () => ({ best: 0, plays: 0, bestCoins: 0, bestTime: 0, top: [] });

  function sanitizeRecord(r) {
    const rec = emptyRecord();
    if (!r || typeof r !== 'object') return rec;
    rec.best = toCount(r.best);
    rec.plays = toCount(r.plays);
    rec.bestCoins = toCount(r.bestCoins);
    rec.bestTime = Math.max(0, Number(r.bestTime) || 0);
    if (Array.isArray(r.top)) {
      rec.top = r.top
        .filter((e) => e && typeof e === 'object' && Number.isFinite(Number(e.score)))
        .map((e) => ({
          score: toCount(e.score),
          coins: toCount(e.coins),
          time: Math.max(0, Number(e.time) || 0),
          date: Number.isFinite(e.date) ? e.date : null,
          legacy: e.legacy === true,
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, RECORD_TOP);
    }
    rec.best = Math.max(rec.best, rec.top.length ? rec.top[0].score : 0);
    return rec;
  }

  // 讀取 6 組紀錄；舊版沒有分難度，第一次載入時把舊的最高分歸到「中等」
  // get(key, fallback) 為資料來源：本機 LocalStorage 或雲端存檔；migrate=false 時不寫回本機
  function loadRecords(get, legacyHigh, legacyTimed, migrate) {
    const raw = get(KEYS.records, null);
    const records = {};
    for (const m of MODE_IDS) {
      records[m] = {};
      for (const d of DIFF_IDS) records[m][d] = sanitizeRecord(raw && raw[m] && raw[m][d]);
    }
    if (!raw || typeof raw !== 'object') {
      for (const [m, legacy] of [['normal', legacyHigh], ['timed', legacyTimed]]) {
        if (legacy > 0) {
          const rec = records[m].normal;
          rec.best = legacy;
          rec.top = [{ score: legacy, coins: 0, time: 0, date: null, legacy: true }];
        }
      }
      if (migrate) storage.set(KEYS.records, records);
    }
    return records;
  }

  function loadSave(get = storage.get, migrate = true) {
    const rawUnlocked = get(KEYS.unlocked, []);
    const unlocked = new Set(['classic']);
    if (Array.isArray(rawUnlocked)) {
      for (const id of rawUnlocked) if (CHAR_MAP.has(id)) unlocked.add(id);
    }
    let selected = get(KEYS.selected, 'classic');
    if (!unlocked.has(selected)) selected = 'classic';

    const high = toCount(get(KEYS.high, 0));
    const coins = toCount(get(KEYS.coins, 0));

    const rs = get(KEYS.settings, {}) || {};
    const settings = {
      music: typeof rs.music === 'boolean' ? rs.music : true,
      sfx: typeof rs.sfx === 'boolean' ? rs.sfx : true,
      volume: Number.isFinite(rs.volume) ? clamp(rs.volume, 0, 1) : 0.7,
      difficulty: hasKey(DIFFICULTIES, rs.difficulty) ? rs.difficulty : 'normal',
    };

    const rp = get(KEYS.prefs, {}) || {};
    const prefs = {
      mode: hasKey(MODES, rp.mode) ? rp.mode : 'normal',
      startScene: Number.isInteger(rp.startScene) && rp.startScene >= 0 && rp.startScene < SCENES.length ? rp.startScene : 0,
      // 顯示的稱號與徽章（progress.js 會再依等級檢查是否已解鎖）
      title: typeof rp.title === 'string' && /^[a-z0-9_]{1,24}$/.test(rp.title) ? rp.title : '',
      badge: typeof rp.badge === 'string' && /^[a-z0-9_]{1,24}$/.test(rp.badge) ? rp.badge : '',
    };

    // 舊存檔沒有統計資料時，用現有最高分與金幣當作起始值
    const rawStats = get(KEYS.stats, null);
    const st = rawStats && typeof rawStats === 'object' ? rawStats : { totalCoins: coins, bestScore: high };
    const stats = {};
    for (const k of ['gamesPlayed', 'totalCoins', 'totalPowerups', 'bestScore', 'bestSurvival', 'bestTimed', 'bestScenes', 'totalTime']) {
      const seconds = k === 'bestSurvival' || k === 'totalTime';
      stats[k] = seconds ? Math.max(0, Number(st[k]) || 0) : toCount(st[k]);
    }

    const highTimed = toCount(get(KEYS.highTimed, 0));
    const records = loadRecords(get, high, highTimed, migrate);

    const rawAch = get(KEYS.achievements, []);
    const achievements = new Set(Array.isArray(rawAch) ? rawAch.filter((id) => ACH_IDS.has(id)) : []);

    return {
      high, // 各模式所有難度中的最高分（舊版欄位，保留相容）
      highTimed,
      records,
      coins,
      unlocked,
      selected,
      settings,
      prefs,
      stats,
      achievements,
    };
  }

  const save = loadSave();
  const persist = {
    high: () => {
      storage.set(KEYS.high, save.high);
      storage.set(KEYS.highTimed, save.highTimed);
    },
    coins: () => storage.set(KEYS.coins, save.coins),
    settings: () => storage.set(KEYS.settings, save.settings),
    prefs: () => storage.set(KEYS.prefs, save.prefs),
    stats: () => storage.set(KEYS.stats, save.stats),
    achievements: () => storage.set(KEYS.achievements, [...save.achievements]),
    records: () => storage.set(KEYS.records, save.records),
    characters: () => {
      storage.set(KEYS.unlocked, [...save.unlocked]);
      storage.set(KEYS.selected, save.selected);
    },
  };

  // ---------------------------------------------------------------------------
  // 外部模組橋接（cloud.js 會員與雲端同步使用）
  // ---------------------------------------------------------------------------
  const hooks = { change: [], run: [], 'account-open': [], 'quests-open': [], 'menu-open': [] };
  let suppressHooks = false;
  function emit(event, payload) {
    if (suppressHooks) return;
    for (const fn of hooks[event] || []) {
      try {
        fn(payload);
      } catch (err) {
        console.error('[FlappyKiro] hook error:', err); // 外部模組出錯不可影響遊戲
      }
    }
  }
  // 每次存檔寫入本機後通知（雲端模組用來排程同步）
  for (const name of Object.keys(persist)) {
    const write = persist[name];
    persist[name] = () => {
      write();
      emit('change', name);
    };
  }

  // 存檔欄位與 LocalStorage key 的對應
  const DATA_FIELDS = {
    high: KEYS.high,
    highTimed: KEYS.highTimed,
    coins: KEYS.coins,
    unlocked: KEYS.unlocked,
    selected: KEYS.selected,
    settings: KEYS.settings,
    prefs: KEYS.prefs,
    stats: KEYS.stats,
    achievements: KEYS.achievements,
    records: KEYS.records,
  };

  // 把存檔轉成純 JSON（可上傳或保存）
  function exportData(s = save) {
    return {
      v: 1,
      high: s.high,
      highTimed: s.highTimed,
      coins: s.coins,
      unlocked: [...s.unlocked],
      selected: s.selected,
      settings: { ...s.settings },
      prefs: { ...s.prefs },
      stats: { ...s.stats },
      achievements: [...s.achievements],
      records: JSON.parse(JSON.stringify(s.records)),
    };
  }

  // 用與本機存檔相同的規則檢查外部資料（雲端資料一律視為不可信）
  function sanitizeData(data) {
    const src = data && typeof data === 'object' && !Array.isArray(data) ? data : {};
    const byKey = {};
    for (const [field, key] of Object.entries(DATA_FIELDS)) byKey[key] = src[field];
    const get = (key, fallback) => (byKey[key] === undefined || byKey[key] === null ? fallback : byKey[key]);
    return exportData(loadSave(get, false));
  }

  // 以外部資料取代目前存檔（登入、登出、雲端合併時使用）。遊戲進行中不可呼叫
  function applyData(data) {
    if (FK.game.state === 'playing' || FK.game.state === 'paused') return false;
    const clean = sanitizeData(data);
    suppressHooks = true;
    try {
      for (const [field, key] of Object.entries(DATA_FIELDS)) storage.set(key, clean[field]);
      Object.assign(save, loadSave());
    } finally {
      suppressHooks = false;
    }
    audio.applySettings();
    if (FK.game.state !== 'over') {
      FK.game.mode = save.prefs.mode;
      FK.game.diff = DIFFICULTIES[save.settings.difficulty];
    }
    if (FK.game.state === 'menu') FK.setScene(save.prefs.startScene, true);
    FK.renderTitleGhost();
    FK.renderMenu();
    if (FK.game.state === 'shop') FK.renderShop();
    else if (FK.game.state === 'achievements') FK.renderAchievements();
    else if (FK.game.state === 'settings') FK.renderSettings();
    else if (FK.game.state === 'records') FK.renderRecords();
    return true;
  }

  // ---------------------------------------------------------------------------
  // 音效與背景音樂
  // ---------------------------------------------------------------------------
  // Web Audio：主音量 → 音效匯流排 / 音樂匯流排。在玩家第一次互動後才建立（瀏覽器自動播放限制）
  const audio = (() => {
    let ac = null;
    let master = null;
    let sfxBus = null;
    let musicBus = null;

    function applySettings() {
      if (!ac) return;
      const s = save.settings;
      const t = ac.currentTime;
      master.gain.setTargetAtTime(s.volume, t, 0.02);
      sfxBus.gain.setTargetAtTime(s.sfx ? 1 : 0, t, 0.02);
      musicBus.gain.setTargetAtTime(s.music ? 0.55 : 0, t, 0.05);
    }

    function ensure() {
      if (!ac) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        try {
          ac = new AC();
        } catch {
          return null;
        }
        master = ac.createGain();
        sfxBus = ac.createGain();
        musicBus = ac.createGain();
        sfxBus.connect(master);
        musicBus.connect(master);
        master.connect(ac.destination);
        applySettings();
      }
      if (ac.state === 'suspended' && !document.hidden) ac.resume().catch(() => {});
      return ac;
    }

    function tone(bus, freq, start, dur, { type = 'square', vol = 0.08, to = null } = {}) {
      if (!ac || ac.state !== 'running' || !bus) return;
      const t0 = ac.currentTime + Math.max(0, start);
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (to) osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain).connect(bus);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    }

    return {
      ensure,
      applySettings,
      tone,
      suspend() {
        if (ac && ac.state === 'running') ac.suspend().catch(() => {});
      },
      get ctx() {
        return ac;
      },
      get master() {
        return master;
      },
      get sfxBus() {
        return sfxBus;
      },
      get musicBus() {
        return musicBus;
      },
    };
  })();

  // 觸控裝置（手機 / 平板）：關閉昂貴的 shadowBlur 發光，改用便宜的半透明疊色。
  // 可在網址加上 ?lite=1 強制開啟（測試用）。
  const LITE = (() => {
    try {
      return (
        !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
        /iPhone|iPad|iPod/.test(navigator.userAgent) ||
        /[?&]lite=1/.test(location.search)
      );
    } catch {
      return false;
    }
  })();

  // 音效：優先使用預先解碼的 Web Audio 緩衝（幾乎零延遲、不卡畫面）；
  // 尚未就緒或失敗時退回 HTMLAudio（iOS 上 cloneNode().play() 會造成明顯頓挫）
  function createSound(src, volume) {
    let base = null;
    let failed = false;
    let buffer = null;
    let loading = false;
    let tries = 0;
    try {
      base = new Audio(src);
      base.preload = 'auto';
      base.volume = volume;
      base.addEventListener('error', () => {
        failed = true;
      });
    } catch {
      failed = true;
    }
    function load() {
      const ac = audio.ctx;
      if (buffer || loading || !ac || tries >= 3 || typeof fetch !== 'function') return;
      loading = true;
      tries += 1;
      fetch(src)
        .then((r) => {
          if (!r.ok) throw new Error('http');
          return r.arrayBuffer();
        })
        .then(
          (data) =>
            new Promise((resolve, reject) => {
              const p = ac.decodeAudioData(data, resolve, reject);
              if (p && typeof p.then === 'function') p.then(resolve, reject);
            }),
        )
        .then((b) => {
          buffer = b;
          loading = false;
        })
        .catch(() => {
          loading = false;
        });
    }
    return {
      load,
      play() {
        if (!save.settings.sfx || save.settings.volume <= 0) return;
        const ac = audio.ctx;
        if (buffer && ac && ac.state === 'running' && audio.sfxBus) {
          try {
            const node = ac.createBufferSource();
            const gain = ac.createGain();
            node.buffer = buffer;
            gain.gain.value = volume;
            node.connect(gain);
            gain.connect(audio.sfxBus); // 主音量與音效開關由匯流排處理
            node.start(0);
            return;
          } catch {
            // 退回 HTMLAudio
          }
        }
        if (failed || !base) return;
        // 複製節點，讓快速連按時音效可以重疊播放
        const node = base.cloneNode();
        node.volume = clamp(volume * save.settings.volume, 0, 1);
        const p = node.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      },
    };
  }

  const sounds = {
    jump: createSound('assets/jump.wav', 0.5),
    gameOver: createSound('assets/game_over.wav', 0.6),
  };

  // 合成音效（金幣、道具、護盾、購買、成就等）
  const sfx = (() => {
    const tone = (...args) => {
      if (save.settings.sfx) audio.tone(audio.sfxBus, ...args);
    };
    return {
      unlock() {
        const ac = audio.ensure();
        if (ac) {
          sounds.jump.load();
          sounds.gameOver.load();
        }
        return ac;
      },
      coin() {
        tone(988, 0, 0.07);
        tone(1319, 0.06, 0.14);
      },
      powerup() {
        tone(330, 0, 0.28, { type: 'triangle', vol: 0.14, to: 990 });
        tone(660, 0.12, 0.2, { type: 'square', vol: 0.05, to: 1320 });
      },
      shieldBreak() {
        tone(600, 0, 0.25, { type: 'sawtooth', vol: 0.09, to: 120 });
      },
      buy() {
        [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.07, 0.12, { type: 'triangle', vol: 0.12 }));
      },
      error() {
        tone(180, 0, 0.18, { type: 'square', vol: 0.06, to: 140 });
      },
      laser() {
        tone(160, 0, 0.22, { type: 'sawtooth', vol: 0.035, to: 90 });
      },
      enemyPop() {
        tone(520, 0, 0.12, { type: 'square', vol: 0.07, to: 1040 });
        tone(260, 0.05, 0.18, { type: 'triangle', vol: 0.1, to: 80 });
      },
      scene() {
        [392, 523, 659, 784].forEach((f, i) => tone(f, i * 0.09, 0.22, { type: 'sine', vol: 0.12 }));
      },
      achievement() {
        [659, 784, 988, 1319].forEach((f, i) => tone(f, i * 0.08, 0.18, { type: 'triangle', vol: 0.13 }));
        tone(1568, 0.34, 0.4, { type: 'sine', vol: 0.1 });
      },
      tick() {
        tone(1200, 0, 0.06, { type: 'square', vol: 0.05 });
      },
      timeUp() {
        [784, 659, 523].forEach((f, i) => tone(f, i * 0.14, 0.22, { type: 'triangle', vol: 0.14 }));
        tone(392, 0.42, 0.5, { type: 'triangle', vol: 0.14 });
      },
      dash() {
        tone(260, 0, 0.22, { type: 'sawtooth', vol: 0.08, to: 1040 });
        tone(520, 0.08, 0.26, { type: 'triangle', vol: 0.12, to: 1560 });
      },
      smash() {
        tone(220, 0, 0.16, { type: 'sawtooth', vol: 0.12, to: 65 });
        tone(440, 0.03, 0.12, { type: 'square', vol: 0.08, to: 880 });
      },
      bomb() {
        tone(180, 0, 0.35, { type: 'sawtooth', vol: 0.14, to: 42 });
        tone(320, 0.04, 0.24, { type: 'square', vol: 0.08, to: 70 });
        tone(760, 0.1, 0.18, { type: 'triangle', vol: 0.09, to: 120 });
      },
      ring() {
        [587, 880, 1175, 1568].forEach((f, i) => tone(f, i * 0.055, 0.16, { type: 'triangle', vol: 0.12 }));
      },
      click() {
        tone(880, 0, 0.05, { type: 'triangle', vol: 0.08 });
      },
    };
  })();

  // 背景音樂：以 Web Audio 即時合成的循環旋律，每個場景使用不同調性
  const music = (() => {
    const STEP = 0.25; // 八分音符（120 BPM）
    const MELODY = [0, 4, 7, 12, 7, 4, 0, 4, 5, 9, 12, 9, 5, 9, 12, 14, 7, 11, 14, 19, 14, 11, 7, 11, 12, 7, 4, 7, 0, null, null, null];
    const BASS = [0, 0, 5, 5, 7, 7, 0, 0];
    const SCENE_KEY = [0, -3, 4, -7, 2, -5, 5, -6, -2, 7, 3, 5, 7, -4, 4]; // 15 個場景各自不同調性
    let step = 0;
    let next = 0;
    return {
      tick() {
        const ac = audio.ctx;
        if (!ac || ac.state !== 'running' || !save.settings.music) {
          next = 0;
          return;
        }
        if (next < ac.currentTime) next = ac.currentTime + 0.05; // 分頁切回或剛開啟時重新對齊
        while (next < ac.currentTime + 0.25) {
          const key = SCENE_KEY[FK.scene.cur] || 0;
          const offset = next - ac.currentTime;
          const m = MELODY[step % MELODY.length];
          if (m !== null) audio.tone(audio.musicBus, 523.25 * 2 ** ((m + key) / 12), offset, STEP * 0.8, { type: 'square', vol: 0.03 });
          if (step % 4 === 0) {
            const b = BASS[(step / 4) % BASS.length];
            audio.tone(audio.musicBus, 130.81 * 2 ** ((b + key) / 12), offset, STEP * 3.6, { type: 'triangle', vol: 0.09 });
          }
          step += 1;
          next += STEP;
        }
      },
    };
  })();

  Object.assign(FK, {
    save,
    persist,
    hooks,
    emit,
    exportData,
    sanitizeData,
    applyData,
    audio,
    LITE,
    sounds,
    sfx,
    music,
  });
})();
