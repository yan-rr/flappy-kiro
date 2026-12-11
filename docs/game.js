'use strict';

(() => {
  // ---------------------------------------------------------------------------
  // 設定
  // ---------------------------------------------------------------------------
  const W = 800; // 基準邏輯寬度（4:3 桌機與場景縮圖）
  const H = 600; // 邏輯高度（固定不變，確保各裝置重力與跳躍手感一致）
  let gameW = W; // 目前畫布邏輯寬度（手機直式會依 #stage 實際比例動態計算）
  let viewW = W; // 目前繪製寬度（平時等於 gameW，繪製 4:3 縮圖時暫時切回 W）
  const GROUND_H = 28;
  const GROUND_Y = H - GROUND_H;

  const CONFIG = {
    gravity: 1600, // px/s²
    flapVelocity: -480, // px/s
    maxFallSpeed: 720,
    ghostX: 220,
    ghostSize: 46, // 繪製高度
    hitRadius: 16, // 碰撞圓半徑（比圖片略小，手感較寬容）

    pipeWidth: 74,
    capHeight: 22,
    capOverhang: 5,

    // 難度：隨分數線性變化，並設有安全上下限
    baseSpeed: 170,
    maxSpeed: 320,
    speedPerPoint: 5,
    baseGap: 190,
    minGap: 140,
    gapPerPoint: 2,
    baseSpacing: 300,
    minSpacing: 240,
    spacingPerPoint: 2,
    baseMaxShift: 160, // 相鄰兩組管道開口中心最大高度差
    maxMaxShift: 260,
    shiftPerPoint: 4,
    edgeMargin: 60,

    // 金幣與道具
    coinRadius: 12,
    powerupRadius: 18,
    coinRowChance: 0.6, // 兩組管道之間出現一排金幣的機率
    gapCoinChance: 0.3, // 管道開口中出現金幣的機率
    powerupChance: 0.22, // 兩組管道之間出現道具的機率
    powerupMinScore: 1,
    magnetRadius: 230,
    magnetPull: 700, // px/s
    slowFactor: 0.5, // 減速時的世界速度倍率
    invulnTime: 1.2, // 護盾破裂後的無敵時間（秒）

    // 特殊障礙物（出現分數門檻與機率見 chooseKind）
    movingAmpMin: 30, // 移動管道上下擺幅
    movingAmpMax: 70,
    movingSpeed: 1.6, // rad/s
    movingGapBonus: 16, // 移動管道額外加寬的開口
    spikeLen: 14, // 尖刺長度（開口會加寬 2 倍尖刺長度，淨通道不變）
    spikeCount: 5,
    laserBeamW: 10,
    laserHousingW: 40,
    laserHousingH: 26,
    laserNodeR: 9,
    laserOff: 1.3, // 雷射循環：關閉 → 預警 → 開啟（秒）
    laserWarn: 0.6,
    laserOn: 1.0,
    enemyRadius: 14,
    enemyAmpMin: 30,
    enemyAmpMax: 60,
    enemySpeed: 1.6, // rad/s
    enemyLaneClear: 80, // 敵人活動範圍與安全路線的最小距離
    enemyMinScore: 6,

    // 場景
    scenePoints: 15, // 每 15 分切換一次場景
    sceneFade: 1.2, // 場景淡入秒數
    sceneBanner: 2.4,

    maxStep: 1 / 120, // 物理子步長，避免低 FPS 時穿透
    maxFrameDt: 0.1,
    overDelay: 0.7, // 死亡後顯示結束畫面的延遲（秒）
  };

  const KEYS = {
    high: 'flappyKiro.highScore',
    highTimed: 'flappyKiro.highScoreTimed',
    coins: 'flappyKiro.coins',
    unlocked: 'flappyKiro.unlockedCharacters',
    selected: 'flappyKiro.selectedCharacter',
    settings: 'flappyKiro.settings',
    prefs: 'flappyKiro.prefs',
    stats: 'flappyKiro.stats',
    achievements: 'flappyKiro.achievements',
    records: 'flappyKiro.records', // 模式 × 難度 共 6 組最高分與歷史最佳成績
  };

  const TIMED_DURATION = 60; // 限時模式秒數

  const MODES = {
    normal: { name: '普通模式', highLabel: '普通最高分' },
    timed: { name: '限時 60 秒', highLabel: '限時最高分' },
  };

  // 難度：speed 為速度倍率，gap 為開口加減（px），kindShift 讓特殊障礙物提早或延後出現
  const DIFFICULTIES = {
    easy: { id: 'easy', name: '簡單', speed: 0.85, gap: 25, kindShift: -4, desc: '速度較慢、開口較大，特殊障礙物較晚出現' },
    normal: { id: 'normal', name: '中等', speed: 1, gap: 0, kindShift: 0, desc: '標準速度與開口' },
    hard: { id: 'hard', name: '困難', speed: 1.15, gap: -12, kindShift: 3, desc: '速度較快、開口較小，特殊障礙物較早出現' },
  };
  const DIFF_IDS = ['easy', 'normal', 'hard'];
  const MODE_IDS = ['normal', 'timed'];
  const RECORD_TOP = 5; // 每組紀錄保留的歷史最佳場次數

  const POWERUPS = {
    shield: { name: '護盾', color: '#339af0', duration: 0 },
    magnet: { name: '磁鐵', color: '#f03e3e', duration: 8 },
    slow: { name: '減速', color: '#7950f2', duration: 5 },
    double: { name: '雙倍積分', color: '#f59f00', duration: 10 },
  };
  const POWERUP_TYPES = Object.keys(POWERUPS);

  const CHARACTERS = [
    { id: 'classic', name: '經典小白', price: 0, tint: null, accessory: null },
    { id: 'mint', name: '薄荷精靈', price: 20, tint: '#8ce99a', accessory: 'sprout' },
    { id: 'sakura', name: '櫻花少女', price: 40, tint: '#ffa8d5', accessory: 'bow' },
    { id: 'violet', name: '紫晶天使', price: 60, tint: '#b197fc', accessory: 'halo' },
    { id: 'pumpkin', name: '南瓜巫師', price: 90, tint: '#ffa94d', accessory: 'witchHat' },
    { id: 'gold', name: '黃金王者', price: 150, tint: '#ffd43b', accessory: 'crown' },
    // 等級造型：不能用金幣購買，達到等級後由 progress.js 解鎖
    { id: 'neon', name: '霓虹幽靈', price: null, level: 5, tint: '#74f2ff', accessory: 'visor' },
    { id: 'shadow', name: '暗影幽靈', price: null, level: 10, tint: '#8a8fc4', accessory: 'horns' },
    { id: 'nova', name: '星河幽靈', price: null, level: 20, tint: '#d4a5ff', accessory: 'orbit' },
  ];
  const CHAR_MAP = new Map(CHARACTERS.map((c) => [c.id, c]));

  const SCENES = [
    { id: 'day', name: '白天草原', icon: '☀' },
    { id: 'night', name: '夜晚森林', icon: '☾' },
    { id: 'city', name: '科技城市', icon: '◆' },
    { id: 'space', name: '太空世界', icon: '★' },
  ];
  // 從玩家選擇的起始場景開始，每 15 分切換到下一個，四個場景循環
  const sceneIndexFor = (score) => (save.prefs.startScene + Math.floor(score / CONFIG.scenePoints)) % SCENES.length;

  // 成就：value() 回傳目前進度（取歷史最佳與本局數值較大者）
  const inRun = () => game.state === 'playing' || game.state === 'paused' || game.state === 'over';
  const runScore = () => (inRun() ? game.score : 0);
  const ACHIEVEMENTS = [
    { id: 'first', icon: '🚀', name: '初次起飛', desc: '第一次開始遊戲', reward: 5, target: 1, value: () => save.stats.gamesPlayed },
    { id: 'score10', icon: '🎈', name: '新手飛行員', desc: '單場獲得 10 分', reward: 10, target: 10, value: () => Math.max(save.stats.bestScore, runScore()) },
    { id: 'score50', icon: '🛩️', name: '飛行高手', desc: '單場獲得 50 分', reward: 30, target: 50, value: () => Math.max(save.stats.bestScore, runScore()) },
    { id: 'score100', icon: '👑', name: '幽靈傳說', desc: '單場獲得 100 分', reward: 80, target: 100, value: () => Math.max(save.stats.bestScore, runScore()) },
    { id: 'coins100', icon: '💰', name: '金幣收藏家', desc: '累積收集 100 枚金幣', reward: 20, target: 100, value: () => save.stats.totalCoins },
    { id: 'powerups20', icon: '✨', name: '道具大師', desc: '累積使用 20 次特殊道具', reward: 20, target: 20, value: () => save.stats.totalPowerups },
    { id: 'survive120', icon: '⏳', name: '生存專家', desc: '單場遊戲存活 120 秒', reward: 40, target: 120, value: () => Math.floor(Math.max(save.stats.bestSurvival, inRun() ? game.runTime : 0)) },
    { id: 'timed20', icon: '⚡', name: '限時達人', desc: '限時模式獲得 20 分', reward: 25, target: 20, value: () => Math.max(save.stats.bestTimed, game.mode === 'timed' ? runScore() : 0) },
    { id: 'explorer', icon: '🌌', name: '場景旅人', desc: '單場遊戲經歷全部四種場景', reward: 30, target: 4, value: () => Math.max(save.stats.bestScenes, inRun() ? runScenes() : 0) },
  ];
  const ACH_IDS = new Set(ACHIEVEMENTS.map((a) => a.id));
  const runScenes = () => Math.min(SCENES.length, Math.floor(game.score / CONFIG.scenePoints) + 1);

  // ---------------------------------------------------------------------------
  // 工具
  // ---------------------------------------------------------------------------
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const rand = (min, max) => min + Math.random() * (max - min);
  const lerp = (a, b, t) => a + (b - a) * t;
  // Object.hasOwn 在 iOS Safari 15.4 以前不支援，改用相容寫法
  const hasKey = (obj, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(obj, k);
  const toCount = (v) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  };

  const storage = {
    get(key, fallback) {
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
        /* 無痕模式或容量不足時忽略 */
      }
    },
  };

  function circleRectHit(cx, cy, r, rx, ry, rw, rh) {
    const nx = clamp(cx, rx, rx + rw);
    const ny = clamp(cy, ry, ry + rh);
    const dx = cx - nx;
    const dy = cy - ny;
    return dx * dx + dy * dy < r * r;
  }

  function pointSegDist2(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    const x = ax + t * dx - px;
    const y = ay + t * dy - py;
    return x * x + y * y;
  }

  // 圓形與三角形 [ax, ay, bx, by, qx, qy] 的碰撞
  function circleTriangleHit(cx, cy, r, tri) {
    const [ax, ay, bx, by, qx, qy] = tri;
    const side = (x1, y1, x2, y2) => (cx - x2) * (y1 - y2) - (x1 - x2) * (cy - y2);
    const d1 = side(ax, ay, bx, by);
    const d2 = side(bx, by, qx, qy);
    const d3 = side(qx, qy, ax, ay);
    const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
    const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
    if (!(hasNeg && hasPos)) return true; // 圓心在三角形內
    const r2 = r * r;
    return (
      pointSegDist2(cx, cy, ax, ay, bx, by) < r2 ||
      pointSegDist2(cx, cy, bx, by, qx, qy) < r2 ||
      pointSegDist2(cx, cy, qx, qy, ax, ay) < r2
    );
  }

  // 可重現的亂數，讓預先繪製的背景每次都一樣
  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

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
    if (game.state === 'playing' || game.state === 'paused') return false;
    const clean = sanitizeData(data);
    suppressHooks = true;
    try {
      for (const [field, key] of Object.entries(DATA_FIELDS)) storage.set(key, clean[field]);
      Object.assign(save, loadSave());
    } finally {
      suppressHooks = false;
    }
    audio.applySettings();
    if (game.state !== 'over') {
      game.mode = save.prefs.mode;
      game.diff = DIFFICULTIES[save.settings.difficulty];
    }
    if (game.state === 'menu') setScene(save.prefs.startScene, true);
    renderTitleGhost();
    renderMenu();
    if (game.state === 'shop') renderShop();
    else if (game.state === 'achievements') renderAchievements();
    else if (game.state === 'settings') renderSettings();
    else if (game.state === 'records') renderRecords();
    return true;
  }

  // ---------------------------------------------------------------------------
  // 素材
  // ---------------------------------------------------------------------------
  const ghostImg = new Image();
  let ghostImgReady = false;
  const spriteCache = new Map();
  ghostImg.onload = () => {
    ghostImgReady = ghostImg.naturalWidth > 0;
    spriteCache.clear();
    renderTitleGhost();
  };
  ghostImg.onerror = () => {
    ghostImgReady = false; // 改用 Canvas 繪製的替代幽靈
  };
  ghostImg.src = 'assets/ghosty.png';

  // 以原圖為基礎產生上色版本：multiply 上色後再用原圖 alpha 裁切，眼睛維持黑色
  function getSprite(ch) {
    if (!ghostImgReady) return null;
    if (spriteCache.has(ch.id)) return spriteCache.get(ch.id);
    const c = document.createElement('canvas');
    c.width = ghostImg.naturalWidth;
    c.height = ghostImg.naturalHeight;
    const x = c.getContext('2d');
    x.drawImage(ghostImg, 0, 0);
    if (ch.tint) {
      x.globalCompositeOperation = 'multiply';
      x.fillStyle = ch.tint;
      x.fillRect(0, 0, c.width, c.height);
      x.globalCompositeOperation = 'destination-in';
      x.drawImage(ghostImg, 0, 0);
    }
    spriteCache.set(ch.id, c);
    return c;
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
    const SCENE_KEY = [0, -3, 4, -7]; // 白天 C、夜晚 A、城市 E、太空 F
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
          const key = SCENE_KEY[scene.cur] || 0;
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

  // ---------------------------------------------------------------------------
  // DOM
  // ---------------------------------------------------------------------------
  const canvas = document.getElementById('game');
  const mainCtx = canvas.getContext('2d');
  let ctx = mainCtx; // 場景淡入時會暫時切換到離屏畫布
  const fadeCanvas = document.createElement('canvas');
  const fadeCtx = fadeCanvas.getContext('2d');
  const ui = {
    pauseBtn: document.getElementById('pause-btn'),
    start: document.getElementById('start-screen'),
    pause: document.getElementById('pause-screen'),
    over: document.getElementById('over-screen'),
    shop: document.getElementById('shop-screen'),
    shopGrid: document.getElementById('shop-grid'),
    titleGhost: document.getElementById('title-ghost'),
    score: document.getElementById('score'),
    high: document.getElementById('high'),
    totalCoins: document.getElementById('total-coins'),
    startHigh: document.getElementById('start-high'),
    startCoins: document.getElementById('start-coins'),
    shopCoins: document.getElementById('shop-coins'),
    finalScore: document.getElementById('final-score'),
    finalHigh: document.getElementById('final-high'),
    finalCoins: document.getElementById('final-coins'),
    newRecord: document.getElementById('new-record'),
    highLabel: document.getElementById('high-label'),
    startHighLabel: document.getElementById('start-high-label'),
    finalHighLabel: document.getElementById('final-high-label'),
    overTitle: document.getElementById('over-title'),
    overMeta: document.getElementById('over-meta'),
    achieve: document.getElementById('achieve-screen'),
    achieveList: document.getElementById('achieve-list'),
    achieveCount: document.getElementById('achieve-count'),
    menuAchCount: document.getElementById('menu-ach-count'),
    settings: document.getElementById('settings-screen'),
    setMusic: document.getElementById('set-music'),
    setSfx: document.getElementById('set-sfx'),
    setVolume: document.getElementById('set-volume'),
    volumeLabel: document.getElementById('volume-label'),
    diffDesc: document.getElementById('diff-desc'),
    startDiff: document.getElementById('start-diff'),
    toastArea: document.getElementById('toast-area'),
    modeTag: document.getElementById('mode-tag'),
    records: document.getElementById('records-screen'),
    recBest: document.getElementById('rec-best'),
    recCombo: document.getElementById('rec-combo'),
    recPlays: document.getElementById('rec-plays'),
    recCoins: document.getElementById('rec-coins'),
    recTime: document.getElementById('rec-time'),
    recTop: document.getElementById('rec-top'),
    recGrid: document.getElementById('rec-grid'),
    statList: document.getElementById('stat-list'),
    account: document.getElementById('account-screen'),
    quests: document.getElementById('quests-screen'),
  };

  const portraitQuery = window.matchMedia ? window.matchMedia('(orientation: portrait) and (max-width: 900px)') : null;
  const ghostXFor = (w) => (w >= W ? CONFIG.ghostX : Math.round(clamp(w * (CONFIG.ghostX / W), 76, CONFIG.ghostX)));

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let nextW = W;
    if (portraitQuery && portraitQuery.matches) {
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        nextW = clamp(Math.round(H * (rect.width / rect.height)), 240, 1200);
      }
    }
    const pw = Math.round(nextW * dpr);
    const ph = Math.round(H * dpr);
    const sizeChanged = gameW !== nextW || canvas.width !== pw || canvas.height !== ph;
    gameW = nextW;
    viewW = nextW;
    if (sizeChanged) {
      for (const [cv, c] of [[canvas, mainCtx], [fadeCanvas, fadeCtx]]) {
        cv.width = pw;
        cv.height = ph;
        c.setTransform(pw / nextW, 0, 0, ph / H, 0, 0);
      }
    }
    const nextGhostX = ghostXFor(gameW);
    const dx = nextGhostX - ghost.x;
    if (dx !== 0) {
      ghost.x = nextGhostX;
      if (inRun()) {
        for (const p of pipes) p.x += dx;
        for (const c of coins) c.x += dx;
        for (const p of powerups) p.x += dx;
        for (const e of enemies) {
          e.x += dx;
          e.cx += dx;
        }
        for (const pt of particles) pt.x += dx;
      }
    }
    if (sizeChanged && loopStarted) render();
  }

  // ---------------------------------------------------------------------------
  // 遊戲狀態
  // ---------------------------------------------------------------------------
  // state: 'menu' | 'shop' | 'playing' | 'paused' | 'over'
  const game = {
    state: 'menu',
    score: 0,
    runCoins: 0,
    powerupsUsed: 0,
    time: 0, // 全域動畫時間
    overTimer: 0,
    overShown: false,
    newRecord: false,
    groundOffset: 0,
    worldScale: 1, // 減速道具使用的世界速度倍率
    mode: save.prefs.mode, // 本局模式（開始時鎖定）
    diff: DIFFICULTIES[save.settings.difficulty], // 本局難度（開始時鎖定）
    timeLeft: TIMED_DURATION,
    runTime: 0, // 本局實際存活秒數（不含暫停）
    endReason: null, // 'crash' | 'timeup'
  };

  // 道具效果：數字為剩餘秒數；shield 為是否持有
  const effects = { shield: false, magnet: 0, slow: 0, double: 0, invuln: 0 };

  const ghost = { x: CONFIG.ghostX, y: H * 0.42, vy: 0, rot: 0, flapGlow: 0, dead: false };
  let pipes = [];
  let coins = [];
  let powerups = [];
  let particles = [];
  let enemies = [];
  const clouds = [];
  // cur/prev 為 SCENES 索引；fade 0→1 為淡入進度；scroll 為累計捲動距離（視差用）
  const scene = { cur: 0, prev: -1, fade: 1, banner: 0, scroll: 0 };

  function initClouds() {
    clouds.length = 0;
    const span = Math.max(W, gameW);
    for (let i = 0; i < 9; i++) {
      const far = i < 5;
      clouds.push({
        x: rand(0, span),
        y: rand(30, GROUND_Y - 160),
        w: far ? rand(60, 90) : rand(80, 120),
        h: far ? rand(30, 40) : rand(40, 52),
        speed: far ? 0.15 : 0.35, // 視差倍率
        alpha: far ? 0.6 : 0.9,
      });
    }
  }

  // 難度曲線（套用本局鎖定的難度設定 game.diff）
  const speedFor = (s) => Math.min(CONFIG.maxSpeed, CONFIG.baseSpeed + s * CONFIG.speedPerPoint) * game.diff.speed;
  const gapFor = (s) => Math.max(CONFIG.minGap, CONFIG.baseGap - s * CONFIG.gapPerPoint) + game.diff.gap;
  const spacingFor = (s) => Math.max(CONFIG.minSpacing, CONFIG.baseSpacing - s * CONFIG.spacingPerPoint);
  // 速度變快時可用來爬升的時間變短，最大高度差依速度倍率等比縮小
  const maxShiftFor = (s) =>
    Math.min(CONFIG.maxMaxShift, CONFIG.baseMaxShift + s * CONFIG.shiftPerPoint) / Math.max(1, game.diff.speed);
  const kindScore = (s) => s + game.diff.kindShift;

  // 隨分數逐步加入特殊障礙物，比例也逐漸提高
  function chooseKind(score) {
    const weights = [['pipe', 1]];
    if (score >= 4) weights.push(['moving', Math.min(0.5, 0.15 + (score - 4) * 0.02)]);
    if (score >= 8) weights.push(['spike', Math.min(0.4, 0.12 + (score - 8) * 0.015)]);
    if (score >= 12) weights.push(['laser', Math.min(0.4, 0.12 + (score - 12) * 0.015)]);
    let total = 0;
    for (const [, w] of weights) total += w;
    let r = Math.random() * total;
    for (const [kind, w] of weights) {
      r -= w;
      if (r < 0) return kind;
    }
    return 'pipe';
  }

  // 特殊障礙物會補償自身占用的空間，讓淨通道始終不小於 gapFor()
  function gapForKind(kind, baseGap) {
    if (kind === 'moving') return baseGap + CONFIG.movingGapBonus;
    if (kind === 'spike') return baseGap + CONFIG.spikeLen * 2;
    return baseGap;
  }

  function laserStateOf(p) {
    const { laserOff: off, laserWarn: warn, laserOn: on } = CONFIG;
    const ph = (p.t + p.laserOffset) % (off + warn + on);
    return ph < off ? 'off' : ph < off + warn ? 'warn' : 'on';
  }

  // pipes 陣列中的每個元素都是一個「障礙物槽位」：
  // kind = pipe（普通）| moving（上下移動）| spike（尖刺）| laser（間歇雷射）
  // baseCenter 為安全通道中心，center 為目前開口中心（移動管道會變動）
  function spawnPipe(x, forcedKind) {
    const kind = forcedKind || (pipes.length ? chooseKind(kindScore(game.score)) : 'pipe');
    const gap = gapForKind(kind, gapFor(game.score));
    const ampMax = lerp(CONFIG.movingAmpMin, CONFIG.movingAmpMax, clamp(game.score / 40, 0, 1));
    const amp = kind === 'moving' ? rand(CONFIG.movingAmpMin, ampMax) : 0;
    const minC = CONFIG.edgeMargin + gap / 2 + amp;
    const maxC = GROUND_Y - CONFIG.edgeMargin - gap / 2 - amp;
    const prev = pipes[pipes.length - 1];
    let center = rand(minC, maxC);
    if (prev) {
      const prevBase = prev.baseCenter ?? prev.center;
      // 移動管道的擺幅會吃掉可用的高度差，必須扣除，確保一定來得及穿越
      const shift = Math.max(40, maxShiftFor(game.score) - (prev.amp || 0) - amp);
      center = clamp(clamp(center, prevBase - shift, prevBase + shift), minC, maxC);
    }
    const pipe = {
      kind,
      x,
      gap,
      amp,
      center,
      baseCenter: center,
      passed: false,
      t: 0,
      phase: rand(0, Math.PI * 2),
      laserOffset: rand(0, CONFIG.laserOff + CONFIG.laserWarn + CONFIG.laserOn),
      laserState: 'off',
    };
    if (kind === 'moving') pipe.center = center + Math.sin(pipe.phase) * amp;
    if (kind === 'laser') pipe.laserState = laserStateOf(pipe);
    pipes.push(pipe);
    if (prev) spawnPickups(prev, pipe);
    return pipe;
  }

  // 敵人放在兩組障礙物之間，活動範圍與安全路線保持距離，一定有閃避空間
  function maybeSpawnEnemy(left, right, c1, c2) {
    const ks = kindScore(game.score);
    if (ks < CONFIG.enemyMinScore) return;
    const chance = Math.min(0.45, 0.15 + (ks - CONFIG.enemyMinScore) * 0.01);
    if (Math.random() >= chance) return;
    const x = (left + right) / 2;
    const laneY = (c1 + c2) / 2;
    const r = CONFIG.enemyRadius;
    const amp = rand(CONFIG.enemyAmpMin, CONFIG.enemyAmpMax);
    const offset = amp + CONFIG.enemyLaneClear;
    const sides = Math.random() < 0.5 ? [-1, 1] : [1, -1];
    for (const s of sides) {
      const base = laneY + s * offset;
      if (base - amp - r >= 12 && base + amp + r <= GROUND_Y - 12) {
        const phase = rand(0, Math.PI * 2);
        enemies.push({ x, cx: x, base, y: base + Math.sin(phase) * amp, amp, t: 0, phase, wobble: rand(0, Math.PI * 2), dead: false });
        return;
      }
    }
  }

  // 在相鄰兩組管道之間放置道具或金幣（沿著兩個開口中心的連線，一定可以拿到）
  function spawnPickups(prev, pipe) {
    const left = prev.x + CONFIG.pipeWidth + CONFIG.capOverhang;
    const right = pipe.x - CONFIG.capOverhang;
    const c1 = prev.baseCenter ?? prev.center;
    const c2 = pipe.baseCenter ?? pipe.center;
    maybeSpawnEnemy(left, right, c1, c2);
    const pointAt = (t) => ({ x: lerp(left, right, t), y: lerp(c1, c2, t) });

    if (game.score >= CONFIG.powerupMinScore && powerups.length === 0 && Math.random() < CONFIG.powerupChance) {
      const choices = POWERUP_TYPES.filter((t) => !(t === 'shield' && effects.shield));
      const type = choices[Math.floor(Math.random() * choices.length)];
      const p = pointAt(0.5);
      powerups.push({ type, x: p.x, y: p.y, baseY: p.y, phase: rand(0, Math.PI * 2) });
    } else if (Math.random() < CONFIG.coinRowChance) {
      for (const t of [0.25, 0.5, 0.75]) {
        const p = pointAt(t);
        addCoin(p.x, p.y);
      }
    }
    // 移動管道的開口會移動，不放固定金幣，避免引誘玩家撞上
    if (pipe.kind !== 'moving' && Math.random() < CONFIG.gapCoinChance) addCoin(pipe.x + CONFIG.pipeWidth / 2, c2);
  }

  function addCoin(x, y) {
    coins.push({ x, y, phase: rand(0, Math.PI * 2), pulled: false });
  }

  function resetEffects() {
    effects.shield = false;
    effects.magnet = 0;
    effects.slow = 0;
    effects.double = 0;
    effects.invuln = 0;
    game.worldScale = 1;
  }

  function resetWorld() {
    pipes = [];
    coins = [];
    powerups = [];
    particles = [];
    enemies = [];
    setScene(save.prefs.startScene, true);
    resetEffects();
    game.timeLeft = TIMED_DURATION;
    game.runTime = 0;
    game.endReason = null;
    game.score = 0;
    game.runCoins = 0;
    game.powerupsUsed = 0;
    game.overTimer = 0;
    game.overShown = false;
    game.newRecord = false;
    ghost.x = ghostXFor(gameW);
    ghost.y = H * 0.42;
    ghost.vy = 0;
    ghost.rot = 0;
    ghost.dead = false;
    hudFx.flyCoins = [];
    hudFx.lastScore = 0;
    hudFx.scorePop = 0;
    hudFx.coinBump = 0;
    updateScoreUI();
  }

  // ---------------------------------------------------------------------------
  // 粒子特效
  // ---------------------------------------------------------------------------
  function addParticle(p) {
    particles.push({ vx: 0, vy: 0, gravity: 0, age: 0, life: 0.6, size: 4, color: '#fff', text: null, ...p });
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + rand(-0.3, 0.3);
      const s = speed * rand(0.6, 1.1);
      addParticle({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.35, 0.6), size: rand(2.5, 4.5), color });
    }
  }

  function floatText(x, y, text, color, size = 22) {
    addParticle({ x, y, vy: -60, life: 0.8, text, color, size });
  }

  function updateParticles(dt) {
    for (const p of particles) {
      p.age += dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    particles = particles.filter((p) => p.age < p.life);
  }

  // ---------------------------------------------------------------------------
  // 畫面切換
  // ---------------------------------------------------------------------------
  const SUBSCREENS = ['shop', 'achievements', 'settings', 'records', 'account', 'quests'];

  function showOnly(screen) {
    if (screen === ui.start) emit('menu-open');
    for (const el of [ui.start, ui.pause, ui.over, ui.shop, ui.achieve, ui.settings, ui.records, ui.account, ui.quests]) {
      el.classList.toggle('hidden', el !== screen);
    }
    // 遊戲進行中：通知改到畫面下方，避免擋住分數與倒數
    document.body.classList.toggle('in-run', game.state === 'playing' || game.state === 'paused');
    ui.pauseBtn.classList.toggle('hidden', !(game.state === 'playing' || game.state === 'paused'));
  }

  // 目前顯示的模式：遊戲中用本局模式，選單中用玩家選擇的模式
  const shownMode = () => (inRun() ? game.mode : save.prefs.mode);
  const shownDiff = () => (inRun() ? game.diff.id : save.settings.difficulty);
  const recordOf = (mode, diffId) => save.records[mode][diffId];
  const comboLabel = (mode, diffId) => `${mode === 'timed' ? '限時' : '普通'}·${DIFFICULTIES[diffId].name}`;

  function updateScoreUI() {
    const mode = shownMode();
    const diffId = shownDiff();
    ui.score.textContent = game.score;
    ui.high.textContent = recordOf(mode, diffId).best;
    ui.highLabel.textContent = '最高';
    ui.modeTag.textContent = comboLabel(mode, diffId);
    ui.startHigh.textContent = recordOf(save.prefs.mode, save.settings.difficulty).best;
    ui.startHighLabel.textContent = `${comboLabel(save.prefs.mode, save.settings.difficulty)} 最高分`;
    setCount(ui.totalCoins, save.coins);
    setCount(ui.startCoins, save.coins);
    setCount(ui.shopCoins, save.coins);
  }

  // 更新數字；數值增加時播放彈跳動畫
  function setCount(el, value) {
    const prev = Number(el.textContent);
    el.textContent = value;
    if (Number.isFinite(prev) && value > prev && el.offsetParent !== null) {
      el.classList.remove('bump');
      void el.offsetWidth;
      el.classList.add('bump');
    }
  }

  function goMenu() {
    abandonRunIfActive();
    game.state = 'menu';
    game.mode = save.prefs.mode;
    resetWorld();
    renderTitleGhost();
    renderMenu();
    showOnly(ui.start);
  }

  function startGame() {
    abandonRunIfActive();
    game.mode = save.prefs.mode;
    game.diff = DIFFICULTIES[save.settings.difficulty];
    resetWorld();
    game.state = 'playing';
    save.stats.gamesPlayed += 1;
    persist.stats();
    showOnly(null);
    flap();
    checkAchievements();
  }

  function pauseGame() {
    if (game.state !== 'playing') return;
    game.state = 'paused';
    showOnly(ui.pause);
  }

  function resumeGame() {
    if (game.state !== 'paused') return;
    game.state = 'playing';
    showOnly(null);
  }

  function togglePause() {
    if (game.state === 'playing') pauseGame();
    else if (game.state === 'paused') resumeGame();
  }

  function die() {
    endRun('crash');
  }

  // 結束本局：撞到障礙物（crash）或限時模式時間到（timeup）
  function endRun(reason) {
    if (game.state !== 'playing') return;
    game.state = 'over';
    game.endReason = reason;
    if (reason === 'crash') {
      ghost.dead = true;
      ghost.vy = Math.min(ghost.vy, -200); // 死亡時輕微彈起
      sounds.gameOver.play();
    } else {
      sfx.timeUp();
      burst(ghost.x, ghost.y, '#ffd43b', 20, 240);
    }
    resetEffects();
    recordRun();
    updateScoreUI();
    ui.pauseBtn.classList.add('hidden');
  }

  // 保存本局成績與統計。結束、時間到，或從暫停畫面離開時都會呼叫
  function recordRun() {
    // 依「模式 × 難度」寫入對應的紀錄
    const rec = recordOf(game.mode, game.diff.id);
    const time = Math.round(game.runTime * 10) / 10;
    rec.plays += 1;
    if (game.score > rec.best) {
      rec.best = game.score;
      game.newRecord = true;
    }
    rec.bestCoins = Math.max(rec.bestCoins, game.runCoins);
    rec.bestTime = Math.max(rec.bestTime, time);
    rec.top.push({ score: game.score, coins: game.runCoins, time, date: Date.now(), legacy: false });
    rec.top.sort((a, b) => b.score - a.score || (a.date || 0) - (b.date || 0));
    rec.top = rec.top.slice(0, RECORD_TOP);
    persist.records();

    // 舊版欄位：各模式不分難度的最高分
    const highKey = game.mode === 'timed' ? 'highTimed' : 'high';
    if (game.score > save[highKey]) {
      save[highKey] = game.score;
      persist.high();
    }
    const st = save.stats;
    st.totalTime += game.runTime;
    st.bestScore = Math.max(st.bestScore, game.score);
    st.bestSurvival = Math.max(st.bestSurvival, Math.round(game.runTime * 10) / 10);
    st.bestScenes = Math.max(st.bestScenes, runScenes());
    if (game.mode === 'timed') st.bestTimed = Math.max(st.bestTimed, game.score);
    persist.stats();
    checkAchievements();
    emit('run', {
      mode: game.mode,
      difficulty: game.diff.id,
      score: game.score,
      coins: game.runCoins,
      duration: time,
      powerups: game.powerupsUsed,
      playedAt: Date.now(),
    });
  }

  // 從暫停畫面重新開始或返回主選單時，先保存進行中的成績
  function abandonRunIfActive() {
    if (game.state === 'playing' || game.state === 'paused') recordRun();
  }

  function showGameOver() {
    game.overShown = true;
    ui.overTitle.textContent = game.endReason === 'timeup' ? '時間到！' : '遊戲結束';
    ui.overMeta.textContent = `${MODES[game.mode].name} · 難度${game.diff.name} · 存活 ${Math.floor(game.runTime)} 秒`;
    ui.finalScore.textContent = game.score;
    ui.finalHighLabel.textContent = `${comboLabel(game.mode, game.diff.id)} 最高`;
    ui.finalHigh.textContent = recordOf(game.mode, game.diff.id).best;
    ui.finalCoins.textContent = '+' + game.runCoins;
    ui.newRecord.classList.toggle('hidden', !game.newRecord);
    showOnly(ui.over);
  }

  function flap() {
    ghost.vy = CONFIG.flapVelocity;
    ghost.flapGlow = 1;
    sounds.jump.play();
    // 跳躍時從身後噴出的像素煙
    for (let i = 0; i < 4; i++) {
      addParticle({ x: ghost.x - 14, y: ghost.y + 10 + rand(-4, 6), vx: rand(-120, -60), vy: rand(20, 80), life: rand(0.25, 0.4), size: rand(3, 5), color: 'rgba(230, 245, 255, 0.85)' });
    }
  }

  // ---------------------------------------------------------------------------
  // 角色商店
  // ---------------------------------------------------------------------------
  function drawPreview(cv, id, size) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = cv.width / (cv._dpr || 1);
    const cssH = cv.height / (cv._dpr || 1);
    cv.width = Math.round(cssW * dpr);
    cv.height = Math.round(cssH * dpr);
    cv._dpr = dpr;
    const c = cv.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, cssW, cssH);
    c.translate(cssW / 2, cssH / 2 + size * 0.08);
    drawCharacter(c, id, size);
  }

  function renderTitleGhost() {
    if (ui.titleGhost) drawPreview(ui.titleGhost, save.selected, 52);
  }

  function renderShop() {
    updateScoreUI();
    ui.shopGrid.textContent = '';
    for (const ch of CHARACTERS) {
      const owned = save.unlocked.has(ch.id);
      const selected = save.selected === ch.id;
      const card = document.createElement('div');
      card.className = 'char-card' + (selected ? ' selected' : '') + (owned ? '' : ' locked');
      card.dataset.id = ch.id;

      const cv = document.createElement('canvas');
      cv.width = 84;
      cv.height = 76;
      cv.className = 'char-preview';
      card.appendChild(cv);

      const name = document.createElement('div');
      name.className = 'char-name';
      name.textContent = ch.name;
      card.appendChild(name);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn small' + (owned ? (selected ? ' ghost-btn' : ' primary') : ' buy');
      if (selected) {
        btn.textContent = '使用中';
        btn.disabled = true;
      } else if (owned) {
        btn.textContent = '使用';
      } else if (ch.price === null) {
        // 等級造型：只能靠等級解鎖
        btn.textContent = `🔒 Lv.${ch.level} 解鎖`;
        btn.classList.add('cant-afford', 'level-lock');
        card.classList.add('level-skin');
      } else {
        btn.innerHTML = '<span class="coin-icon"></span>';
        btn.append(' ' + ch.price);
        if (save.coins < ch.price) btn.classList.add('cant-afford');
      }
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        btn.blur();
        handleCharacter(ch.id, card);
      });
      card.appendChild(btn);
      ui.shopGrid.appendChild(card);
      drawPreview(cv, ch.id, 50);
    }
  }

  function handleCharacter(id, card) {
    const ch = CHAR_MAP.get(id);
    if (!ch) return;
    if (save.unlocked.has(id)) {
      save.selected = id;
      persist.characters();
    } else if (ch.price !== null && save.coins >= ch.price) {
      save.coins -= ch.price;
      save.unlocked.add(id);
      save.selected = id;
      persist.coins();
      persist.characters();
      sfx.buy();
    } else {
      sfx.error();
      card.classList.remove('shake');
      void card.offsetWidth; // 重新觸發動畫
      card.classList.add('shake');
      return;
    }
    renderShop();
    renderTitleGhost();
  }

  // ---------------------------------------------------------------------------
  // 子畫面：角色商店、成就、設定
  // ---------------------------------------------------------------------------
  function openSub(name) {
    if (game.state !== 'menu') return;
    game.state = name;
    if (name === 'shop') {
      renderShop();
      showOnly(ui.shop);
    } else if (name === 'achievements') {
      renderAchievements();
      showOnly(ui.achieve);
    } else if (name === 'records') {
      // 預設顯示目前選擇的模式與難度
      recView.mode = save.prefs.mode;
      recView.diff = save.settings.difficulty;
      renderRecords();
      showOnly(ui.records);
    } else if (name === 'account') {
      showOnly(ui.account); // 內容由 cloud.js 繪製
      emit('account-open');
    } else if (name === 'quests') {
      showOnly(ui.quests); // 內容由 progress.js 繪製
      emit('quests-open');
    } else {
      renderSettings();
      showOnly(ui.settings);
    }
  }

  function goBack() {
    if (!SUBSCREENS.includes(game.state)) return;
    game.state = 'menu';
    renderTitleGhost();
    renderMenu();
    showOnly(ui.start);
  }

  // ---------------------------------------------------------------------------
  // 主選單：模式與起始場景
  // ---------------------------------------------------------------------------
  function renderMenu() {
    document.querySelectorAll('#mode-picker [data-mode]').forEach((b) => {
      const on = b.dataset.mode === save.prefs.mode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    document.querySelectorAll('#scene-picker [data-scene]').forEach((b) => {
      const on = Number(b.dataset.scene) === save.prefs.startScene;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    ui.menuAchCount.textContent = `${save.achievements.size}/${ACHIEVEMENTS.length}`;
    ui.startDiff.textContent = DIFFICULTIES[save.settings.difficulty].name;
    updateScoreUI();
  }

  function setMode(mode) {
    if (game.state !== 'menu' || !hasKey(MODES, mode)) return;
    save.prefs.mode = mode;
    game.mode = mode;
    persist.prefs();
    sfx.click();
    renderMenu();
  }

  function setStartScene(idx) {
    if (game.state !== 'menu' || !(idx >= 0 && idx < SCENES.length)) return;
    save.prefs.startScene = idx;
    persist.prefs();
    setScene(idx, true); // 主選單背景立即換成選擇的場景
    sfx.click();
    renderMenu();
  }

  // 用實際的場景繪製函式產生縮圖
  function renderSceneThumbs() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const prevViewW = viewW;
    viewW = W;
    try {
      document.querySelectorAll('#scene-picker [data-scene]').forEach((btn) => {
        const cv = btn.querySelector('canvas');
        const idx = Number(btn.dataset.scene);
        cv.width = Math.round(120 * dpr);
        cv.height = Math.round(90 * dpr);
        const c = cv.getContext('2d');
        c.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
        ctx = c;
        try {
          drawSceneBackground(idx);
          drawSceneGround(idx);
        } finally {
          ctx = mainCtx;
        }
      });
    } finally {
      viewW = prevViewW;
    }
  }

  // ---------------------------------------------------------------------------
  // 設定
  // ---------------------------------------------------------------------------
  function renderSettings() {
    const s = save.settings;
    ui.setMusic.checked = s.music;
    ui.setSfx.checked = s.sfx;
    ui.setVolume.value = Math.round(s.volume * 100);
    ui.volumeLabel.textContent = Math.round(s.volume * 100) + '%';
    document.querySelectorAll('#diff-picker [data-diff]').forEach((b) => {
      const on = b.dataset.diff === s.difficulty;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    ui.diffDesc.textContent = DIFFICULTIES[s.difficulty].desc;
  }

  function updateSetting(key, value) {
    save.settings[key] = value;
    persist.settings();
    audio.ensure();
    audio.applySettings();
    renderSettings();
  }

  // ---------------------------------------------------------------------------
  // 成就
  // ---------------------------------------------------------------------------
  function checkAchievements() {
    for (const a of ACHIEVEMENTS) {
      if (!save.achievements.has(a.id) && a.value() >= a.target) unlockAchievement(a);
    }
  }

  function unlockAchievement(a) {
    save.achievements.add(a.id);
    save.coins += a.reward;
    persist.achievements();
    persist.coins();
    updateScoreUI();
    showToast(a);
    sfx.achievement();
    if (game.state === 'playing') floatText(ghost.x, ghost.y - 40, `🏆 +${a.reward}`, '#ffd43b', 22);
    if (game.state === 'menu') renderMenu();
  }

  function showToast(a) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    const icon = document.createElement('div');
    icon.className = 'toast-icon';
    icon.textContent = a.icon;
    const body = document.createElement('div');
    const head = document.createElement('div');
    head.className = 'toast-head';
    head.textContent = '成就解鎖！';
    const name = document.createElement('div');
    name.className = 'toast-name';
    name.textContent = a.name;
    const reward = document.createElement('div');
    reward.className = 'toast-reward';
    reward.innerHTML = '<span class="coin-icon"></span>';
    reward.append(` +${a.reward} 金幣`);
    body.append(head, name, reward);
    el.append(icon, body);
    // 從圖示噴出的像素碎片
    for (let i = 0; i < 14; i++) {
      const s = document.createElement('span');
      s.className = 'toast-spark';
      const a = (i / 14) * Math.PI * 2;
      const d = 40 + Math.random() * 40;
      s.style.left = '38px';
      s.style.top = '50%';
      s.style.setProperty('--dx', `${Math.cos(a) * d}px`);
      s.style.setProperty('--dy', `${Math.sin(a) * d}px`);
      s.style.animationDelay = `${0.15 + Math.random() * 0.15}s`;
      if (i % 3 === 0) s.style.background = '#4de8ff';
      el.appendChild(s);
    }
    ui.toastArea.appendChild(el);
    setTimeout(() => el.classList.add('leaving'), 3000);
    setTimeout(() => el.remove(), 3500);
  }

  // ---------------------------------------------------------------------------
  // 個人紀錄與統計
  // ---------------------------------------------------------------------------
  const recView = { mode: 'normal', diff: 'normal' };

  function formatDuration(sec) {
    const s = Math.floor(sec);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    if (h > 0) return `${h} 小時 ${m} 分`;
    if (m > 0) return `${m} 分 ${r} 秒`;
    return `${r} 秒`;
  }

  function formatDate(ts) {
    if (!ts) return '舊版紀錄';
    const d = new Date(ts);
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  function renderRecords() {
    for (const [sel, key] of [['#rec-mode [data-rec-mode]', 'mode'], ['#rec-diff [data-rec-diff]', 'diff']]) {
      document.querySelectorAll(sel).forEach((b) => {
        const v = key === 'mode' ? b.dataset.recMode : b.dataset.recDiff;
        b.classList.toggle('active', v === recView[key]);
        b.setAttribute('aria-pressed', String(v === recView[key]));
      });
    }
    const rec = recordOf(recView.mode, recView.diff);
    ui.recCombo.textContent = `${MODES[recView.mode].name} · ${DIFFICULTIES[recView.diff].name}`;
    ui.recBest.textContent = rec.best;
    ui.recPlays.textContent = rec.plays;
    ui.recCoins.textContent = rec.bestCoins;
    ui.recTime.textContent = formatDuration(rec.bestTime);

    ui.recTop.textContent = '';
    if (!rec.top.length) {
      const li = document.createElement('li');
      li.className = 'rec-empty';
      li.textContent = '還沒有紀錄，快去挑戰吧！';
      ui.recTop.appendChild(li);
    }
    rec.top.forEach((e, i) => {
      const li = document.createElement('li');
      li.className = 'rec-row' + (i === 0 ? ' first' : '');
      const cells = [
        ['rec-rank', ['🥇', '🥈', '🥉'][i] || String(i + 1)],
        ['rec-score', `${e.score} 分`],
        ['rec-meta', e.legacy ? '' : `金幣 ${e.coins} · ${formatDuration(e.time)}`],
        ['rec-date', formatDate(e.legacy ? null : e.date)],
      ];
      for (const [cls, text] of cells) {
        const span = document.createElement('span');
        span.className = cls;
        span.textContent = text;
        li.appendChild(span);
      }
      ui.recTop.appendChild(li);
    });

    // 6 組最高分總覽，點擊可切換
    ui.recGrid.querySelectorAll('[data-cell]').forEach((cell) => {
      const [m, d] = cell.dataset.cell.split(':');
      cell.querySelector('b').textContent = recordOf(m, d).best;
      cell.classList.toggle('active', m === recView.mode && d === recView.diff);
    });

    const st = save.stats;
    const rows = [
      ['🎮', '總遊玩場次', `${st.gamesPlayed} 場`],
      ['⏱', '累積飛行時間', formatDuration(st.totalTime)],
      ['🏅', '最高單場分數', `${st.bestScore} 分`],
      ['💰', '累積收集金幣', `${st.totalCoins} 枚`],
      ['✨', '道具使用次數', `${st.totalPowerups} 次`],
      ['⏳', '最長單場存活', formatDuration(st.bestSurvival)],
    ];
    ui.statList.textContent = '';
    for (const [icon, label, value] of rows) {
      const div = document.createElement('div');
      div.className = 'stat-item';
      const i = document.createElement('span');
      i.className = 'stat-icon';
      i.textContent = icon;
      const l = document.createElement('span');
      l.className = 'stat-label';
      l.textContent = label;
      const v = document.createElement('strong');
      v.textContent = value;
      div.append(i, l, v);
      ui.statList.appendChild(div);
    }
  }

  function renderAchievements() {
    ui.achieveCount.textContent = `${save.achievements.size} / ${ACHIEVEMENTS.length}`;
    ui.achieveList.textContent = '';
    for (const a of ACHIEVEMENTS) {
      const done = save.achievements.has(a.id);
      const cur = Math.min(a.target, a.value());
      const item = document.createElement('div');
      item.className = 'ach-item' + (done ? ' done' : '');
      item.dataset.id = a.id;
      item.innerHTML = `
        <div class="ach-icon"></div>
        <div class="ach-body">
          <div class="ach-name"></div>
          <div class="ach-desc"></div>
          <div class="ach-bar"><span></span></div>
        </div>
        <div class="ach-side">
          <div class="ach-reward"><span class="coin-icon"></span> <b></b></div>
          <div class="ach-progress"></div>
        </div>`;
      item.querySelector('.ach-icon').textContent = done ? a.icon : '🔒';
      item.querySelector('.ach-name').textContent = a.name;
      item.querySelector('.ach-desc').textContent = a.desc;
      item.querySelector('.ach-bar span').style.width = `${(done ? 1 : cur / a.target) * 100}%`;
      item.querySelector('.ach-reward b').textContent = '+' + a.reward;
      item.querySelector('.ach-progress').textContent = done ? '已完成' : `${cur} / ${a.target}`;
      ui.achieveList.appendChild(item);
    }
  }

  // ---------------------------------------------------------------------------
  // 道具與金幣
  // ---------------------------------------------------------------------------
  function collectCoin(c) {
    if (hudFx.flyCoins.length < 12) hudFx.flyCoins.push({ sx: c.x, sy: c.y, t: 0 }); // 金幣飛向左上角計數器
    game.runCoins += 1;
    save.coins += 1;
    save.stats.totalCoins += 1;
    persist.coins(); // 每枚都即時保存，重新整理也不會遺失
    persist.stats();
    updateScoreUI();
    burst(c.x, c.y, '#ffd43b', 8, 140);
    floatText(c.x, c.y - 10, '+1', '#ffd43b', 20);
    sfx.coin();
    checkAchievements();
  }

  function activatePowerup(type, x, y) {
    const def = POWERUPS[type];
    if (type === 'shield') effects.shield = true;
    else effects[type] = def.duration; // 重複取得時重新計時，不會疊加出錯
    game.powerupsUsed += 1;
    save.stats.totalPowerups += 1;
    persist.stats();
    burst(x, y, def.color, 14, 220);
    floatText(x, y - 20, def.name + '！', def.color, 24);
    sfx.powerup();
    checkAchievements();
  }

  function breakShield() {
    effects.shield = false;
    effects.invuln = CONFIG.invulnTime;
    burst(ghost.x, ghost.y, '#74c0fc', 18, 260);
    floatText(ghost.x, ghost.y - 30, '護盾抵擋！', '#339af0', 22);
    sfx.shieldBreak();
  }

  function tickEffects(dt) {
    effects.magnet = Math.max(0, effects.magnet - dt);
    effects.slow = Math.max(0, effects.slow - dt);
    effects.double = Math.max(0, effects.double - dt);
    effects.invuln = Math.max(0, effects.invuln - dt);
    const target = effects.slow > 0 ? CONFIG.slowFactor : 1;
    // 線性過渡約 0.25 秒，結束後必定精確回到原本速度
    const stepScale = dt * 2;
    if (game.worldScale < target) game.worldScale = Math.min(target, game.worldScale + stepScale);
    else if (game.worldScale > target) game.worldScale = Math.max(target, game.worldScale - stepScale);
  }

  function updatePickups(dt, speed) {
    const reach = CONFIG.hitRadius + CONFIG.coinRadius;
    for (const c of coins) {
      c.x -= speed * dt;
      const dx = ghost.x - c.x;
      const dy = ghost.y - c.y;
      const d = Math.hypot(dx, dy);
      if (effects.magnet > 0 && d < CONFIG.magnetRadius && d > 0) {
        const step = Math.min(CONFIG.magnetPull * dt, d);
        c.x += (dx / d) * step;
        c.y += (dy / d) * step;
        c.pulled = true;
      }
      if (Math.hypot(ghost.x - c.x, ghost.y - c.y) < reach) {
        c.collected = true;
        collectCoin(c);
      }
    }
    coins = coins.filter((c) => !c.collected && c.x > -CONFIG.coinRadius * 2);

    const preach = CONFIG.hitRadius + CONFIG.powerupRadius;
    for (const p of powerups) {
      p.x -= speed * dt;
      p.y = p.baseY + Math.sin(game.time * 3 + p.phase) * 6;
      if (Math.hypot(ghost.x - p.x, ghost.y - p.y) < preach) {
        p.collected = true;
        activatePowerup(p.type, p.x, p.y);
      }
    }
    powerups = powerups.filter((p) => !p.collected && p.x > -CONFIG.powerupRadius * 2);
  }

  // ---------------------------------------------------------------------------
  // 更新
  // ---------------------------------------------------------------------------
  function updateBackground(dt, speed) {
    const cloudSpan = Math.max(W, gameW);
    for (const c of clouds) {
      c.x -= speed * c.speed * dt;
      if (c.x + c.w < -10) {
        c.x = cloudSpan + rand(10, 120);
        c.y = rand(30, GROUND_Y - 160);
      }
    }
    game.groundOffset = (game.groundOffset + speed * dt) % 40;
    scene.scroll += speed * dt;
    updateAmbient(dt, speed);
  }

  function setScene(idx, instant) {
    if (instant) {
      scene.cur = idx;
      scene.prev = -1;
      scene.fade = 1;
      scene.banner = 0;
      return;
    }
    if (idx === scene.cur) return;
    scene.prev = scene.cur;
    scene.cur = idx;
    scene.fade = 0;
    scene.banner = CONFIG.sceneBanner;
    sfx.scene();
    for (let i = 0; i < 24; i++) {
      addParticle({ x: rand(0, gameW), y: rand(0, GROUND_Y), vy: rand(-40, -10), life: rand(0.6, 1.2), size: rand(2, 4), color: '#fff9db' });
    }
  }

  // 障礙物自身的動畫（受減速道具影響）
  function updateObstacle(p, dt) {
    p.t = (p.t || 0) + dt * game.worldScale;
    if (p.kind === 'moving') {
      p.center = p.baseCenter + Math.sin(p.t * CONFIG.movingSpeed + p.phase) * p.amp;
    } else if (p.kind === 'laser') {
      const st = laserStateOf(p);
      const bx = p.x + CONFIG.pipeWidth / 2;
      const nodeTop = p.center - p.gap / 2 - CONFIG.laserNodeR;
      const nodeBottom = p.center + p.gap / 2 + CONFIG.laserNodeR;
      const onScreen = bx > 0 && bx < gameW;
      if (st === 'on' && p.laserState !== 'on' && onScreen) {
        sfx.laser();
        burst(bx, nodeTop, '#ff6b6b', 6, 120);
        burst(bx, nodeBottom, '#ff6b6b', 6, 120);
      }
      if (st === 'on' && onScreen && Math.random() < dt * 12) {
        const y = Math.random() < 0.5 ? nodeTop : nodeBottom;
        addParticle({ x: bx, y, vx: rand(-80, 80), vy: rand(-80, 40), gravity: 300, life: 0.35, size: 2, color: '#ffa8a8' });
      }
      p.laserState = st;
    }
  }

  function updateEnemies(dt, speed) {
    for (const e of enemies) {
      e.x -= speed * dt;
      e.t += dt * game.worldScale;
      e.y = e.base + Math.sin(e.t * CONFIG.enemySpeed + e.phase) * e.amp;
      e.cx = e.x + Math.sin(e.t * 2.2 + e.wobble) * 10;
    }
    enemies = enemies.filter((e) => !e.dead && e.x > -40);
  }

  function destroyEnemy(e) {
    e.dead = true;
    burst(e.cx, e.y, '#be4bdb', 16, 220);
    floatText(e.cx, e.y - 24, '擊退！', '#e599f7', 22);
    sfx.enemyPop();
  }

  function updateGhostPhysics(dt) {
    ghost.vy = Math.min(ghost.vy + CONFIG.gravity * dt, CONFIG.maxFallSpeed);
    ghost.y += ghost.vy * dt;
    const r = CONFIG.hitRadius;
    if (ghost.y - r < 0) {
      // 頂部邊界：不可飛出畫面
      ghost.y = r;
      ghost.vy = Math.max(ghost.vy, 0);
    }
    const targetRot = clamp(ghost.vy / 900, -0.45, 1.1);
    ghost.rot += (targetRot - ghost.rot) * Math.min(1, dt * 10);
    ghost.flapGlow = Math.max(0, ghost.flapGlow - dt * 4);
  }

  // 尖刺三角形：上排尖端朝下、下排尖端朝上，都指向開口內
  function spikeTriangles(p) {
    const { pipeWidth: pw, capOverhang: co, spikeLen: L, spikeCount: n } = CONFIG;
    const top = p.center - p.gap / 2;
    const bottom = p.center + p.gap / 2;
    const x0 = p.x - co;
    const sw = (pw + co * 2) / n;
    const tris = [];
    for (let i = 0; i < n; i++) {
      const a = x0 + i * sw;
      tris.push([a, top, a + sw, top, a + sw / 2, top + L]);
      tris.push([a, bottom, a + sw, bottom, a + sw / 2, bottom - L]);
    }
    return tris;
  }

  function hitsObstacle(p) {
    const r = CONFIG.hitRadius;
    const { pipeWidth: pw, capHeight: ch, capOverhang: co } = CONFIG;
    const gx = ghost.x;
    const gy = ghost.y;
    if (p.x > gx + r + co || p.x + pw < gx - r - co) return false;
    const top = p.center - p.gap / 2;
    const bottom = p.center + p.gap / 2;

    if (p.kind === 'laser') {
      const bx = p.x + pw / 2;
      const { laserHousingW: hw, laserHousingH: hh, laserNodeR: nr, laserBeamW: bw } = CONFIG;
      // 外殼與發射節點一直都有碰撞
      if (circleRectHit(gx, gy, r, bx - hw / 2, 0, hw, hh)) return true;
      if (circleRectHit(gx, gy, r, bx - hw / 2, GROUND_Y - hh, hw, hh)) return true;
      if (Math.hypot(gx - bx, gy - (top - nr)) < r + nr) return true;
      if (Math.hypot(gx - bx, gy - (bottom + nr)) < r + nr) return true;
      // 光束只在開啟時致命（預警階段安全）
      if (p.laserState === 'on') {
        if (circleRectHit(gx, gy, r, bx - bw / 2, 0, bw, top - nr)) return true;
        if (circleRectHit(gx, gy, r, bx - bw / 2, bottom + nr, bw, GROUND_Y - bottom - nr)) return true;
      }
      return false;
    }

    if (
      circleRectHit(gx, gy, r, p.x, 0, pw, top) ||
      circleRectHit(gx, gy, r, p.x - co, top - ch, pw + co * 2, ch) ||
      circleRectHit(gx, gy, r, p.x, bottom, pw, GROUND_Y - bottom) ||
      circleRectHit(gx, gy, r, p.x - co, bottom, pw + co * 2, ch)
    ) {
      return true;
    }
    if (p.kind === 'spike') {
      for (const t of spikeTriangles(p)) if (circleTriangleHit(gx, gy, r, t)) return true;
    }
    return false;
  }

  function checkPipeCollision() {
    return pipes.some(hitsObstacle);
  }

  function findEnemyHit() {
    const reach = CONFIG.hitRadius + CONFIG.enemyRadius - 2;
    return enemies.find((e) => !e.dead && Math.hypot(ghost.x - e.cx, ghost.y - e.y) < reach) || null;
  }

  function stepPlaying(dt) {
    // 存活時間與限時倒數使用實際時間（不受減速道具影響）
    const prevSecond = Math.floor(game.runTime);
    game.runTime += dt;
    if (Math.floor(game.runTime) !== prevSecond) checkAchievements();
    if (game.mode === 'timed') {
      const before = Math.ceil(game.timeLeft);
      game.timeLeft = Math.max(0, game.timeLeft - dt);
      const after = Math.ceil(game.timeLeft);
      if (after !== before && after <= 5 && after > 0) sfx.tick();
      if (game.timeLeft <= 0) {
        endRun('timeup');
        return;
      }
    }

    tickEffects(dt);
    const speed = speedFor(game.score) * game.worldScale;
    updateGhostPhysics(dt);

    for (const p of pipes) {
      p.x -= speed * dt;
      updateObstacle(p, dt);
      if (!p.passed && p.x + CONFIG.pipeWidth < ghost.x - CONFIG.hitRadius) {
        p.passed = true;
        const points = effects.double > 0 ? 2 : 1;
        game.score += points;
        if (points > 1) floatText(ghost.x, ghost.y - 34, '+2', '#f59f00', 22);
        updateScoreUI();
        checkAchievements();
      }
    }
    pipes = pipes.filter((p) => p.x + CONFIG.pipeWidth + CONFIG.capOverhang > 0);

    const sceneIdx = sceneIndexFor(game.score);
    if (sceneIdx !== scene.cur) setScene(sceneIdx);

    const spacing = spacingFor(game.score);
    const last = pipes[pipes.length - 1];
    if (!last) spawnPipe(gameW + 120);
    else if (last.x <= gameW - 60) spawnPipe(last.x + spacing);

    updatePickups(dt, speed);
    updateEnemies(dt, speed);
    updateBackground(dt, speed);

    if (ghost.y + CONFIG.hitRadius >= GROUND_Y) {
      ghost.y = GROUND_Y - CONFIG.hitRadius;
      if (effects.invuln > 0 || effects.shield) {
        // 護盾也能抵擋一次落地，並把幽靈彈回空中
        if (effects.invuln <= 0) breakShield();
        ghost.vy = CONFIG.flapVelocity * 0.9;
      } else {
        die();
        return;
      }
    }
    if (checkPipeCollision()) {
      if (effects.invuln > 0) {
        // 仍在管道內時延長無敵，避免護盾擋下後又立刻撞死
        effects.invuln = Math.max(effects.invuln, 0.25);
      } else if (effects.shield) {
        breakShield();
      } else {
        die();
        return;
      }
    }

    const enemy = findEnemyHit();
    if (enemy && effects.invuln <= 0) {
      if (effects.shield) {
        breakShield();
        destroyEnemy(enemy); // 護盾會擊退敵人
      } else {
        die();
      }
    }
  }

  function stepOver(dt) {
    if (game.endReason === 'timeup') {
      // 時間到：幽靈停在空中輕輕漂浮
      ghost.vy = 0;
      ghost.rot += (0 - ghost.rot) * Math.min(1, dt * 6);
      ghost.y += Math.sin(game.time * 3) * 12 * dt;
    } else if (ghost.y + CONFIG.hitRadius < GROUND_Y) {
      // 死亡後幽靈掉落至地面
      ghost.vy = Math.min(ghost.vy + CONFIG.gravity * dt, CONFIG.maxFallSpeed);
      ghost.y = Math.min(ghost.y + ghost.vy * dt, GROUND_Y - CONFIG.hitRadius);
      ghost.rot = Math.min(ghost.rot + dt * 6, 1.6);
    }
    game.overTimer += dt;
    if (!game.overShown && game.overTimer >= CONFIG.overDelay) showGameOver();
  }

  function stepMenu(dt) {
    ghost.y = H * 0.42 + Math.sin(game.time * 3) * 10;
    ghost.rot = Math.sin(game.time * 3 + 1) * 0.08;
    updateBackground(dt, CONFIG.baseSpeed * 0.6);
  }

  function update(dt) {
    if (game.state === 'paused') return;
    game.time += dt;
    if (scene.fade < 1) scene.fade = Math.min(1, scene.fade + dt / CONFIG.sceneFade);
    scene.banner = Math.max(0, scene.banner - dt);
    if (game.state === 'playing') stepPlaying(dt);
    else if (game.state === 'over') stepOver(dt);
    else stepMenu(dt); // menu 與 shop
    updateParticles(dt);
    updateHudFx(dt);
  }

  // ---------------------------------------------------------------------------
  // 繪製：背景、管道、地面
  // ---------------------------------------------------------------------------
  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  // ---------------------------------------------------------------------------
  // 場景：預先繪製的視差圖層（可無縫重複）
  // ---------------------------------------------------------------------------
  const TILE = 960;
  const layers = {};
  const cityBuildings = []; // 近景大樓位置，用於繪製閃爍霓虹招牌
  let citySun = null;

  function makeLayer(height, seed, painter) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const c = document.createElement('canvas');
    c.width = Math.round(TILE * dpr);
    c.height = Math.round(height * dpr);
    const x = c.getContext('2d');
    x.scale(dpr, dpr);
    // 同一組內容畫三次（-TILE、0、+TILE），超出邊界的部分會接到另一側
    for (const off of [-TILE, 0, TILE]) {
      x.save();
      x.translate(off, 0);
      painter(x, mulberry32(seed), height, off === 0);
      x.restore();
    }
    return { canvas: c, height };
  }

  function drawLayer(layer, y, factor) {
    const off = (((scene.scroll * factor) % TILE) + TILE) % TILE;
    const sc = layer.canvas.width / TILE;
    for (let x = -off; x < viewW; x += TILE) {
      // 只取畫面可見的那一段，避免每幀縮放整張 960 寬的大圖
      const sx = Math.max(0, -x);
      const sw = Math.min(TILE, viewW - x) - sx;
      if (sw <= 0) continue;
      ctx.drawImage(layer.canvas, sx * sc, 0, sw * sc, layer.canvas.height, x + sx, y, sw, layer.height);
    }
  }

  function paintHills(color, count, minR, maxR, minH, maxH) {
    return (c, rnd, h) => {
      c.fillStyle = color;
      for (let i = 0; i < count; i++) {
        const cx = (i / count) * TILE + rnd() * 60;
        c.beginPath();
        c.ellipse(cx, h, minR + rnd() * (maxR - minR), minH + rnd() * (maxH - minH), 0, Math.PI, 0);
        c.fill();
      }
    };
  }

  function pine(c, x, baseY, w, h) {
    c.fillRect(x - w * 0.06, baseY - h * 0.15, w * 0.12, h * 0.15);
    for (let i = 0; i < 3; i++) {
      const ty = baseY - h * 0.15 - i * h * 0.26;
      const tw = w * (1 - i * 0.22);
      c.beginPath();
      c.moveTo(x - tw / 2, ty);
      c.lineTo(x + tw / 2, ty);
      c.lineTo(x, ty - h * 0.42);
      c.closePath();
      c.fill();
    }
  }

  function paintForest(color, count, minH, maxH) {
    return (c, rnd, h) => {
      c.fillStyle = color;
      for (let i = 0; i < count; i++) {
        const th = minH + rnd() * (maxH - minH);
        pine(c, (i / count) * TILE + rnd() * 30, h, th * 0.55, th);
      }
      c.fillRect(-10, h - 6, TILE + 20, 6);
    };
  }

  function paintSkyline(color, windowColors, minW, maxW, minH, maxH, record) {
    return (c, rnd, h, primary) => {
      let x = 0;
      while (x < TILE) {
        const bw = minW + rnd() * (maxW - minW);
        const bh = minH + rnd() * (maxH - minH);
        const top = h - bh;
        c.fillStyle = color;
        c.fillRect(x, top, bw - 4, bh);
        if (rnd() < 0.35) c.fillRect(x + bw / 2 - 2, top - 18, 3, 18); // 天線
        for (let wy = top + 10; wy < h - 10; wy += 14) {
          for (let wx = x + 6; wx < x + bw - 12; wx += 11) {
            if (rnd() < 0.45) {
              c.fillStyle = windowColors[Math.floor(rnd() * windowColors.length)];
              c.fillRect(wx, wy, 5, 7);
            }
          }
        }
        const neon = rnd();
        if (record && primary) {
          cityBuildings.push({ x, top, w: bw - 4, antenna: neon < 0.5, sign: neon > 0.55, hue: rnd() < 0.5 ? '#ff4fd8' : '#22d3ee', blink: rnd() * 10 });
        }
        x += bw;
      }
    };
  }

  function paintStars(count, minR, maxR, seedColors) {
    return (c, rnd, h) => {
      for (let i = 0; i < count; i++) {
        c.globalAlpha = 0.35 + rnd() * 0.65;
        c.fillStyle = seedColors[Math.floor(rnd() * seedColors.length)];
        c.beginPath();
        c.arc(rnd() * TILE, rnd() * h, minR + rnd() * (maxR - minR), 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;
    };
  }

  function paintNebula(c, rnd, h) {
    const colors = ['rgba(151, 71, 255, 0.28)', 'rgba(34, 211, 238, 0.18)', 'rgba(255, 79, 216, 0.18)'];
    for (let i = 0; i < 7; i++) {
      const x = rnd() * TILE;
      const y = rnd() * h;
      const r = 120 + rnd() * 180;
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, colors[i % colors.length]);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }

  function buildCitySun() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = 110;
    const c = document.createElement('canvas');
    c.width = c.height = Math.round(r * 2 * dpr);
    const x = c.getContext('2d');
    x.scale(dpr, dpr);
    const g = x.createLinearGradient(0, 0, 0, r * 2);
    g.addColorStop(0, '#ffe066');
    g.addColorStop(1, '#ff4fa3');
    x.fillStyle = g;
    x.beginPath();
    x.arc(r, r, r, 0, Math.PI * 2);
    x.fill();
    // 復古未來風格的橫向切口
    x.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 7; i++) {
      const y = r + 8 + i * 14;
      x.fillRect(0, y, r * 2, 2 + i * 1.2);
    }
    return { canvas: c, r };
  }

  // 遠山（帶霧氣漸層），用於白天與夜晚的最遠層
  function paintMountains(top, bottom, peaks, minH, maxH) {
    return (c, rnd, h) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, top);
      g.addColorStop(1, bottom);
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(-20, h);
      let x = -20;
      while (x < TILE + 20) {
        const w = TILE / peaks;
        const ph = minH + rnd() * (maxH - minH);
        c.lineTo(x + w * 0.5, h - ph);
        c.lineTo(x + w * (0.75 + rnd() * 0.2), h - ph * (0.55 + rnd() * 0.2));
        x += w;
        c.lineTo(x, h - ph * 0.35);
      }
      c.lineTo(TILE + 20, h);
      c.closePath();
      c.fill();
      // 山頂亮面
      c.fillStyle = 'rgba(255, 255, 255, 0.08)';
      c.fillRect(0, 0, TILE, h * 0.15);
    };
  }

  // 近景草叢與小花（像素方塊）
  function paintTufts(grass, flowers) {
    return (c, rnd, h) => {
      for (let x = 0; x < TILE; x += 14 + rnd() * 30) {
        const th = 6 + Math.floor(rnd() * 4) * 3;
        c.fillStyle = grass;
        for (let i = 0; i < 4; i++) c.fillRect(Math.floor(x + i * 3), h - th + (i % 2) * 3, 3, th);
        if (flowers && rnd() < 0.35) {
          c.fillStyle = flowers[Math.floor(rnd() * flowers.length)];
          c.fillRect(Math.floor(x + 3), h - th - 6, 6, 6);
          c.fillStyle = '#fff3bf';
          c.fillRect(Math.floor(x + 5), h - th - 4, 2, 2);
        }
      }
    };
  }

  // 遠方城市剪影（帶霧光）
  function paintFarSkyline(color, glow) {
    return (c, rnd, h) => {
      let x = 0;
      while (x < TILE) {
        const bw = 20 + rnd() * 50;
        const bh = 60 + rnd() * (h - 70);
        c.fillStyle = color;
        c.fillRect(Math.floor(x), Math.floor(h - bh), Math.ceil(bw - 2), Math.ceil(bh));
        if (rnd() < 0.3) c.fillRect(Math.floor(x + bw / 2 - 1), Math.floor(h - bh - 14), 2, 14);
        x += bw;
      }
      const g = c.createLinearGradient(0, h * 0.4, 0, h);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, glow);
      c.fillStyle = g;
      c.fillRect(0, h * 0.4, TILE, h * 0.6);
    };
  }

  // 太空：小行星帶（近景，視差較快）
  function paintAsteroids(c, rnd, h) {
    for (let i = 0; i < 26; i++) {
      const x = rnd() * TILE;
      const y = h * 0.15 + rnd() * h * 0.7;
      const r = 2 + rnd() * 6;
      c.fillStyle = rnd() < 0.5 ? '#4a4566' : '#5d5878';
      c.beginPath();
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2;
        const rr = r * (0.7 + rnd() * 0.4);
        if (k === 0) c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
        else c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      c.closePath();
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.18)';
      c.fillRect(Math.floor(x - r * 0.4), Math.floor(y - r * 0.4), Math.max(1, Math.floor(r * 0.5)), Math.max(1, Math.floor(r * 0.35)));
    }
  }

  // 預先繪製的螺旋星系
  function buildGalaxy() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 220;
    const c = document.createElement('canvas');
    c.width = c.height = Math.round(size * dpr);
    const x = c.getContext('2d');
    x.scale(dpr, dpr);
    x.translate(size / 2, size / 2);
    x.scale(1, 0.45);
    const core = x.createRadialGradient(0, 0, 0, 0, 0, 40);
    core.addColorStop(0, 'rgba(255, 240, 210, 0.9)');
    core.addColorStop(1, 'rgba(255, 180, 230, 0)');
    x.fillStyle = core;
    x.fillRect(-60, -60, 120, 120);
    const rnd = mulberry32(99);
    for (let i = 0; i < 520; i++) {
      const arm = i % 2;
      const t = rnd() * 3.2;
      const a = t * 2.1 + arm * Math.PI + rnd() * 0.5;
      const r = 8 + t * 30 + rnd() * 8;
      x.fillStyle = rnd() < 0.5 ? 'rgba(200, 170, 255, 0.55)' : 'rgba(140, 220, 255, 0.5)';
      x.fillRect(Math.cos(a) * r, Math.sin(a) * r, 1.6, 1.6);
    }
    return { canvas: c, size };
  }

  // 像素階梯造型的雲（每種大小預先繪製一次）
  const cloudSprites = new Map();
  function cloudSprite(w, h) {
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (cloudSprites.has(key)) return cloudSprites.get(key);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pad = 6;
    const c = document.createElement('canvas');
    c.width = Math.round((w + pad * 2) * dpr);
    c.height = Math.round((h + pad * 2) * dpr);
    const x = c.getContext('2d');
    x.scale(dpr, dpr);
    x.translate(pad, pad);
    const p = 4; // 像素格
    const shape = (dx, dy, color) => {
      x.fillStyle = color;
      x.fillRect(dx + p * 3, dy, w - p * 6, h);
      x.fillRect(dx + p, dy + p, w - p * 2, h - p * 2);
      x.fillRect(dx, dy + p * 2, w, h - p * 4);
      x.fillRect(dx + w * 0.2, dy - p * 2, w * 0.35, p * 3);
      x.fillRect(dx + w * 0.25, dy - p * 3, w * 0.22, p);
    };
    shape(3, 5, 'rgba(60, 120, 170, 0.22)'); // 陰影
    shape(0, 0, '#f4fbff');
    x.fillStyle = 'rgba(160, 200, 230, 0.45)'; // 底部陰影帶
    x.fillRect(p, h - p * 2, w - p * 2, p);
    x.fillStyle = '#ffffff'; // 頂部高光
    x.fillRect(w * 0.25, -p * 2, w * 0.2, p);
    const sprite = { canvas: c, pad, w: w + pad * 2, h: h + pad * 2 };
    cloudSprites.set(key, sprite);
    return sprite;
  }

  // 暗角（每個場景各一張，增加景深）
  function buildVignette(color) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const c = document.createElement('canvas');
    c.width = Math.round(W * dpr);
    c.height = Math.round(GROUND_Y * dpr);
    const x = c.getContext('2d');
    x.scale(dpr, dpr);
    const g = x.createRadialGradient(W / 2, GROUND_Y * 0.55, GROUND_Y * 0.35, W / 2, GROUND_Y * 0.55, W * 0.72);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, color);
    x.fillStyle = g;
    x.fillRect(0, 0, W, GROUND_Y);
    return c;
  }

  function buildSceneLayers() {
    cityBuildings.length = 0;
    layers.dayMountains = makeLayer(220, 13, paintMountains('#9fc9e6', '#bfe0ee', 5, 110, 200));
    layers.dayTufts = makeLayer(30, 14, paintTufts('#4e9a3c', ['#ff8fab', '#ffd43b', '#ffffff', '#b197fc']));
    layers.nightMountains = makeLayer(260, 23, paintMountains('#24355f', '#2f4a7a', 4, 140, 230));
    layers.nightTufts = makeLayer(30, 24, paintTufts('#14301f', null));
    layers.cityHaze = makeLayer(360, 33, paintFarSkyline('#3a1f70', 'rgba(255, 95, 162, 0.35)'));
    layers.spaceAsteroids = makeLayer(240, 44, paintAsteroids);
    // 星雲與遠方星星合併成一層（兩者視差都很慢），減少每幀繪製的全畫面圖層
    const farStars = paintStars(170, 0.5, 1.2, ['#ffffff', '#c5d8ff']);
    layers.spaceFar = makeLayer(GROUND_Y, 42, (c, rnd, h, primary) => {
      paintNebula(c, mulberry32(41), h);
      farStars(c, rnd, h, primary);
    });
    layers.galaxy = buildGalaxy();
    layers.vignette = {
      day: buildVignette('rgba(20, 60, 110, 0.22)'),
      night: buildVignette('rgba(2, 6, 22, 0.55)'),
      city: buildVignette('rgba(12, 0, 30, 0.5)'),
      space: buildVignette('rgba(0, 0, 0, 0.6)'),
    };
    layers.dayFar = makeLayer(150, 11, paintHills('#a6dcc0', 6, 140, 220, 70, 120));
    layers.dayNear = makeLayer(100, 12, paintHills('#86c96a', 8, 90, 150, 40, 80));
    layers.nightFar = makeLayer(240, 21, paintForest('#1d3a5f', 26, 120, 210));
    layers.nightNear = makeLayer(180, 22, paintForest('#0f2240', 16, 90, 170));
    layers.cityFar = makeLayer(320, 31, paintSkyline('#2b1655', ['#4b2c86', '#5a3a9a'], 40, 90, 120, 300, false));
    layers.cityNear = makeLayer(240, 32, paintSkyline('#170a33', ['#ffd166', '#5ce1e6', '#ff8fd8', '#3a2a66'], 60, 120, 90, 220, true));
    layers.spaceNear = makeLayer(GROUND_Y, 43, paintStars(55, 1.2, 2.2, ['#ffffff', '#ffe8a3', '#a5d8ff']));
    citySun = buildCitySun();
  }

  // ---------------------------------------------------------------------------
  // 場景：背景動畫元素
  // ---------------------------------------------------------------------------
  const ambient = { birds: [], fireflies: [], cars: [], meteors: [], nightStars: [], spaceStars: [], meteorTimer: 1.5 };

  function initAmbient() {
    const rnd = mulberry32(7);
    for (let i = 0; i < 4; i++) ambient.birds.push({ x: rnd() * W, y: 60 + rnd() * 160, speed: 30 + rnd() * 30, phase: rnd() * 6, size: 6 + rnd() * 4 });
    for (let i = 0; i < 18; i++) ambient.fireflies.push({ x: rnd() * W, y: GROUND_Y - 30 - rnd() * 220, phase: rnd() * 6, vx: -10 + rnd() * 20, vy: -8 + rnd() * 16 });
    for (let i = 0; i < 5; i++) ambient.cars.push({ x: rnd() * W, y: 80 + rnd() * 220, speed: (rnd() < 0.5 ? -1 : 1) * (90 + rnd() * 120), color: rnd() < 0.5 ? '#ff4fd8' : '#22d3ee' });
    for (let i = 0; i < 70; i++) ambient.nightStars.push({ x: rnd() * W, y: rnd() * (GROUND_Y - 200), r: 0.6 + rnd() * 1.4, phase: rnd() * 6, speed: 1 + rnd() * 3 });
    for (let i = 0; i < 30; i++) ambient.spaceStars.push({ x: rnd() * W, y: rnd() * GROUND_Y, r: 1 + rnd() * 1.6, phase: rnd() * 6, speed: 1.5 + rnd() * 3 });
  }

  function updateAmbient(dt, speed) {
    const span = Math.max(W, gameW);
    for (const b of ambient.birds) {
      b.x -= (b.speed + speed * 0.15) * dt;
      if (b.x < -30) {
        b.x = gameW + rand(20, 240);
        b.y = rand(60, 220);
      }
    }
    for (const f of ambient.fireflies) {
      f.x += (f.vx - speed * 0.3) * dt;
      f.y += Math.sin(game.time * 1.5 + f.phase) * 12 * dt + f.vy * dt * 0.2;
      if (f.x < -10) f.x += span + 20;
      if (f.x > span + 10) f.x -= span + 20;
      f.y = clamp(f.y, 60, GROUND_Y - 20);
    }
    for (const car of ambient.cars) {
      car.x += (car.speed - speed * 0.2) * dt;
      if (car.x < -60) car.x = span + 60;
      if (car.x > span + 60) car.x = -60;
    }
    ambient.meteorTimer -= dt;
    if (ambient.meteorTimer <= 0) {
      ambient.meteorTimer = rand(1.2, 3);
      ambient.meteors.push({ x: rand(gameW * 0.3, gameW + 100), y: rand(-20, 160), vx: -rand(380, 520), vy: rand(160, 240), age: 0, life: rand(0.7, 1.1) });
    }
    for (const m of ambient.meteors) {
      m.age += dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
    }
    ambient.meteors = ambient.meteors.filter((m) => m.age < m.life);
  }

  // 漸層物件與繪圖環境無關，可快取重複使用，避免每幀重新建立
  const gradCache = new Map();
  function cachedGradient(key, make) {
    let g = gradCache.get(key);
    if (!g) {
      g = make();
      gradCache.set(key, g);
    }
    return g;
  }

  // 螢火蟲光暈：預先繪製一張，之後只用 drawImage + 透明度
  let fireflyGlow = null;
  function getFireflyGlow() {
    if (fireflyGlow) return fireflyGlow;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const c = document.createElement('canvas');
    c.width = c.height = Math.round(20 * dpr);
    const x = c.getContext('2d');
    x.scale(dpr, dpr);
    const g = x.createRadialGradient(10, 10, 0, 10, 10, 10);
    g.addColorStop(0, 'rgba(216, 245, 162, 1)');
    g.addColorStop(1, 'rgba(216, 245, 162, 0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 20, 20);
    fireflyGlow = c;
    return c;
  }

  function skyGradient(stops) {
    const g = cachedGradient('sky:' + stops.map((s) => s[1]).join(), () => {
      const gr = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
      stops.forEach(([p, c]) => gr.addColorStop(p, c));
      return gr;
    });
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, viewW, GROUND_Y);
  }

  function twinkle(stars, color, factor) {
    const span = Math.max(W, viewW);
    ctx.fillStyle = color;
    for (const s of stars) {
      const x = (((s.x - scene.scroll * factor) % span) + span) % span;
      if (x > viewW + 4) continue;
      const a = 0.35 + 0.65 * ((Math.sin(game.time * s.speed + s.phase) + 1) / 2);
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawClouds() {
    for (const c of clouds) {
      if (c.x > viewW + 20 || c.x + c.w < -20) continue;
      const s = cloudSprite(c.w, c.h);
      ctx.globalAlpha = c.alpha;
      ctx.drawImage(s.canvas, Math.round(c.x - s.pad), Math.round(c.y - s.pad), s.w, s.h);
    }
    ctx.globalAlpha = 1;
  }

  // 像素風格的圓：以水平條帶堆出階梯邊緣
  function pixelDisc(cx, cy, r, step = 4) {
    for (let y = -r; y < r; y += step) {
      const half = Math.sqrt(Math.max(0, r * r - (y + step / 2) * (y + step / 2)));
      const w = Math.round(half / step) * step;
      ctx.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2, step);
    }
  }

  function drawVignette(id) {
    const v = layers.vignette && layers.vignette[id];
    if (v) ctx.drawImage(v, 0, 0, viewW, GROUND_Y);
  }

  function drawDayScene() {
    skyGradient([[0, '#5fb8e6'], [0.6, '#93d3ef'], [1, '#c9ecf7']]);
    // 太陽：柔光、旋轉的像素光芒與像素圓盤（窄螢幕時自動內縮避免超出右緣）
    const sunX = viewW >= 520 ? viewW - 110 : Math.round(viewW * 0.76);
    const sunY = viewW >= 520 ? 86 : 118;
    const sun = cachedGradient(`sun:${sunX},${sunY}`, () => {
      const gr = ctx.createRadialGradient(sunX, sunY, 20, sunX, sunY, 140);
      gr.addColorStop(0, 'rgba(255, 246, 200, 0.75)');
      gr.addColorStop(1, 'rgba(255, 246, 200, 0)');
      return gr;
    });
    ctx.fillStyle = sun;
    ctx.fillRect(sunX - 140, Math.max(0, sunY - 140), 280, 280);
    ctx.save();
    ctx.translate(sunX, sunY);
    ctx.rotate(Math.floor(game.time * 4) * (Math.PI / 96)); // 以小段落旋轉，帶點像素動畫感
    ctx.fillStyle = 'rgba(255, 244, 179, 0.4)';
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6);
      ctx.fillRect(-4, 46, 8, 10);
      ctx.fillRect(-2, 58, 4, 10);
    }
    ctx.restore();
    ctx.fillStyle = '#ffe9a0';
    pixelDisc(sunX, sunY, 38);
    ctx.fillStyle = '#fff7d1';
    pixelDisc(sunX - 6, sunY - 6, 28);
    drawLayer(layers.dayMountains, GROUND_Y - 220, 0.04);
    // 地平線霧氣
    const haze = cachedGradient('haze', () => {
      const gr = ctx.createLinearGradient(0, GROUND_Y - 200, 0, GROUND_Y - 60);
      gr.addColorStop(0, 'rgba(220, 242, 250, 0)');
      gr.addColorStop(1, 'rgba(220, 242, 250, 0.55)');
      return gr;
    });
    ctx.fillStyle = haze;
    ctx.fillRect(0, GROUND_Y - 200, viewW, 140);
    drawLayer(layers.dayFar, GROUND_Y - 150, 0.08);
    drawClouds();
    drawLayer(layers.dayNear, GROUND_Y - 100, 0.2);
    drawLayer(layers.dayTufts, GROUND_Y - 30, 0.55);
    // 小鳥
    ctx.strokeStyle = '#3d5a6c';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (const b of ambient.birds) {
      if (b.x > viewW + 20) continue;
      const flapY = Math.sin(game.time * 10 + b.phase) * b.size * 0.6;
      ctx.beginPath();
      ctx.moveTo(b.x - b.size, b.y - flapY);
      ctx.quadraticCurveTo(b.x - b.size / 2, b.y - b.size * 0.2, b.x, b.y);
      ctx.quadraticCurveTo(b.x + b.size / 2, b.y - b.size * 0.2, b.x + b.size, b.y - flapY);
      ctx.stroke();
    }
    drawVignette('day');
  }

  // 夜空極光：數條半透明的波浪光帶
  function drawAurora() {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const maxX = Math.ceil(viewW / 20) * 20;
    const bands = [['rgba(77, 232, 160, 0.10)', 70, 0], ['rgba(77, 200, 255, 0.08)', 105, 2], ['rgba(170, 120, 255, 0.07)', 140, 4]];
    for (const [color, baseY, ph] of bands) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, baseY + 60);
      for (let x = 0; x <= maxX; x += 20) {
        const y = baseY + Math.sin(x * 0.012 + game.time * 0.5 + ph) * 18 + Math.sin(x * 0.03 - game.time * 0.3) * 8;
        ctx.lineTo(x, y);
      }
      for (let x = maxX; x >= 0; x -= 20) {
        const y = baseY + 50 + Math.sin(x * 0.012 + game.time * 0.5 + ph + 0.6) * 14;
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawNightScene() {
    skyGradient([[0, '#060f2a'], [0.55, '#142c58'], [1, '#2a4c7d']]);
    twinkle(ambient.nightStars, '#fffbe6', 0.02);
    drawAurora();
    // 月亮與脈動光暈
    const moonX = viewW >= 520 ? viewW - 160 : Math.round(viewW * 0.74);
    const moonY = viewW >= 520 ? 100 : 124;
    const glow = Math.round(70 + Math.sin(game.time * 1.2) * 6);
    const g = cachedGradient(`moon:${moonX},${moonY},${glow}`, () => {
      const gr = ctx.createRadialGradient(moonX, moonY, 30, moonX, moonY, glow);
      gr.addColorStop(0, 'rgba(255, 249, 219, 0.45)');
      gr.addColorStop(1, 'rgba(255, 249, 219, 0)');
      return gr;
    });
    ctx.fillStyle = g;
    ctx.fillRect(moonX - glow, moonY - glow, glow * 2, glow * 2);
    ctx.fillStyle = '#fbf6dc';
    pixelDisc(moonX, moonY, 34);
    ctx.fillStyle = '#e4d9a8';
    for (const [dx, dy, r] of [[-10, -8, 8], [9, 6, 6], [-4, 14, 4], [12, -12, 4]]) pixelDisc(moonX + dx, moonY + dy, r, 2);
    drawLayer(layers.nightMountains, GROUND_Y - 260, 0.05);
    drawLayer(layers.nightFar, GROUND_Y - 240, 0.1);
    const mist = cachedGradient('mist', () => {
      const gr = ctx.createLinearGradient(0, GROUND_Y - 160, 0, GROUND_Y);
      gr.addColorStop(0, 'rgba(120, 160, 210, 0)');
      gr.addColorStop(1, 'rgba(120, 160, 210, 0.25)');
      return gr;
    });
    ctx.fillStyle = mist;
    ctx.fillRect(0, GROUND_Y - 160, viewW, 160);
    drawLayer(layers.nightNear, GROUND_Y - 180, 0.25);
    // 螢火蟲
    for (const f of ambient.fireflies) {
      if (f.x > viewW + 12) continue;
      const a = (Math.sin(game.time * 3 + f.phase) + 1) / 2;
      if (a < 0.15) continue;
      ctx.globalAlpha = a;
      ctx.drawImage(getFireflyGlow(), f.x - 10, f.y - 10, 20, 20);
      ctx.globalAlpha = 1;
      ctx.fillStyle = `rgba(240, 255, 200, ${a})`;
      ctx.fillRect(Math.round(f.x) - 1, Math.round(f.y) - 1, 2, 2);
    }
    drawLayer(layers.nightTufts, GROUND_Y - 30, 0.55);
    drawVignette('night');
  }

  function drawCityScene() {
    skyGradient([[0, '#0b0424'], [0.5, '#341058'], [1, '#ff5fa2']]);
    twinkle(ambient.nightStars, 'rgba(255, 220, 255, 0.8)', 0.02);
    // 探照燈光束
    const slLeft = viewW >= 520 ? 180 : Math.round(viewW * 0.24);
    const slRight = viewW >= 520 ? viewW - 180 : Math.round(viewW * 0.76);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const [bx, ph, color] of [[slLeft, 0, 'rgba(77, 232, 255, 0.07)'], [slRight, 2.2, 'rgba(255, 94, 200, 0.07)']]) {
      const a = Math.sin(game.time * 0.45 + ph) * 0.45;
      ctx.save();
      ctx.translate(bx, GROUND_Y - 120);
      ctx.rotate(a);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(6, 0);
      ctx.lineTo(70, -520);
      ctx.lineTo(-70, -520);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    const sr = citySun.r;
    ctx.drawImage(citySun.canvas, viewW / 2 - sr, GROUND_Y - 260, sr * 2, sr * 2);
    drawLayer(layers.cityHaze, GROUND_Y - 360, 0.04);
    drawLayer(layers.cityFar, GROUND_Y - 320, 0.1);
    // 飛行車光軌
    for (const car of ambient.cars) {
      if (car.x > viewW + 60 || car.x < -60) continue;
      const dir = Math.sign(car.speed);
      const tail = cachedGradient(`tail:${car.color}:${dir}`, () => {
        const gr = ctx.createLinearGradient(0, 0, -dir * 50, 0);
        gr.addColorStop(0, car.color);
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        return gr;
      });
      ctx.save();
      ctx.translate(car.x, 0);
      ctx.fillStyle = tail;
      ctx.fillRect(Math.min(0, -dir * 50), car.y - 1.5, 50, 3);
      ctx.restore();
      ctx.fillStyle = '#fff';
      ctx.fillRect(car.x - 2, car.y - 2, 4, 4);
    }
    drawLayer(layers.cityNear, GROUND_Y - 240, 0.3);
    // 霓虹招牌與天線燈（與近景同步捲動）
    const off = (((scene.scroll * 0.3) % TILE) + TILE) % TILE;
    const baseY = GROUND_Y - 240;
    for (const b of cityBuildings) {
      for (let shift = 0; shift - off < viewW; shift += TILE) {
        const x = b.x - off + shift;
        if (x > viewW || x + b.w < 0) continue;
        if (b.sign) {
          const flicker = Math.sin(game.time * 9 + b.blink) > -0.85 && Math.sin(game.time * 23 + b.blink * 2) > -0.95;
          ctx.save();
          ctx.globalAlpha *= flicker ? 1 : 0.25;
          ctx.strokeStyle = b.hue;
          roundRect(ctx, x + b.w * 0.18, baseY + b.top + 14, b.w * 0.64, 16, 5);
          if (LITE) {
            // 以較粗的半透明描邊取代模糊發光
            const a0 = ctx.globalAlpha;
            ctx.globalAlpha = a0 * 0.28;
            ctx.lineWidth = 9;
            ctx.stroke();
            ctx.globalAlpha = a0;
          } else {
            ctx.shadowColor = b.hue;
            ctx.shadowBlur = 12;
          }
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.restore();
        }
        if (b.antenna && Math.sin(game.time * 4 + b.blink) > 0) {
          ctx.fillStyle = '#ff6b6b';
          ctx.fillRect(Math.round(x + b.w / 2 - 2), Math.round(baseY + b.top - 21), 5, 5);
        }
      }
    }
    // 地平線霓虹網格（往前延伸的透視線）
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(255, 94, 200, 0.22)';
    ctx.lineWidth = 1;
    const gy = GROUND_Y - 34;
    const shift = (scene.scroll * 0.6) % 40;
    const halfCols = Math.max(12, Math.ceil(viewW / 40) + 4);
    ctx.beginPath();
    for (let i = -halfCols; i <= halfCols; i++) {
      const bx = viewW / 2 + i * 40 - shift;
      ctx.moveTo(viewW / 2 + (bx - viewW / 2) * 0.2, gy);
      ctx.lineTo(bx, GROUND_Y);
    }
    for (const t of [0, 0.25, 0.55, 1]) {
      const y = gy + (GROUND_Y - gy) * t;
      ctx.moveTo(0, y);
      ctx.lineTo(viewW, y);
    }
    ctx.stroke();
    ctx.restore();
    drawVignette('city');
  }

  function drawRingedPlanet(x, y, r, tilt) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.strokeStyle = 'rgba(255, 214, 165, 0.75)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.8, r * 0.45, 0, Math.PI, Math.PI * 2); // 後半圈
    ctx.stroke();
    const g = cachedGradient(`planet:${r}`, () => {
      const gr = ctx.createRadialGradient(-r * 0.4, -r * 0.4, r * 0.1, 0, 0, r);
      gr.addColorStop(0, '#ffc078');
      gr.addColorStop(1, '#a6517a');
      return gr;
    });
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.8, r * 0.45, 0, 0, Math.PI); // 前半圈
    ctx.stroke();
    ctx.restore();
  }

  function drawSpaceScene() {
    skyGradient([[0, '#04010d'], [0.6, '#0f0828'], [1, '#1d0d45']]);
    // 遠方螺旋星系（極慢的視差與自轉感）
    const gal = layers.galaxy;
    const gx = viewW + 140 - ((scene.scroll * 0.015 + 520) % (viewW + 280));
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.translate(gx, 250);
    ctx.rotate(-0.35 + Math.sin(game.time * 0.05) * 0.03);
    ctx.drawImage(gal.canvas, -gal.size / 2, -gal.size / 2, gal.size, gal.size);
    ctx.restore();
    drawLayer(layers.spaceFar, 0, 0.03);
    drawLayer(layers.spaceNear, 0, 0.1);
    twinkle(ambient.spaceStars, '#ffffff', 0.1);
    const px = viewW + 160 - ((scene.scroll * 0.05 + 300) % (viewW + 320));
    // 行星大氣光暈
    ctx.save();
    ctx.translate(px, 150);
    ctx.fillStyle = cachedGradient('atm', () => {
      const gr = ctx.createRadialGradient(0, 0, 40, 0, 0, 90);
      gr.addColorStop(0, 'rgba(255, 170, 120, 0.35)');
      gr.addColorStop(1, 'rgba(255, 170, 120, 0)');
      return gr;
    });
    ctx.fillRect(-90, -90, 180, 180);
    ctx.restore();
    drawRingedPlanet(px, 150, 44, -0.25 + Math.sin(game.time * 0.4) * 0.06);
    const mx = viewW + 60 - ((scene.scroll * 0.09 + 650) % (viewW + 120));
    ctx.save();
    ctx.translate(mx, 380);
    ctx.fillStyle = cachedGradient('smallplanet', () => {
      const gr = ctx.createRadialGradient(-6, -6, 2, 0, 0, 20);
      gr.addColorStop(0, '#96f2d7');
      gr.addColorStop(1, '#1c7ed6');
      return gr;
    });
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // 流星
    for (const m of ambient.meteors) {
      const a = 1 - m.age / m.life;
      const tail = ctx.createLinearGradient(m.x, m.y, m.x - m.vx * 0.12, m.y - m.vy * 0.12);
      tail.addColorStop(0, `rgba(255,255,255,${a})`);
      tail.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = tail;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(m.x - m.vx * 0.12, m.y - m.vy * 0.12);
      ctx.stroke();
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      ctx.fillRect(Math.round(m.x) - 2, Math.round(m.y) - 2, 4, 4);
    }
    drawLayer(layers.spaceAsteroids, GROUND_Y - 300, 0.35);
  }

  const GROUND_STYLES = {
    day: { base: '#5fae4a', stripe: '#4e9a3c', top: '#7cc95f' },
    night: { base: '#24452f', stripe: '#1c3825', top: '#3d6b45' },
    city: { base: '#1c1533', stripe: '#2a2050', top: '#22d3ee' },
    space: { base: '#6b6f8a', stripe: '#5d6079', top: '#9aa0bd' },
  };

  function drawSceneBackground(idx) {
    const id = SCENES[idx].id;
    if (id === 'day') drawDayScene();
    else if (id === 'night') drawNightScene();
    else if (id === 'city') drawCityScene();
    else drawSpaceScene();
  }

  function drawSceneGround(idx) {
    const id = SCENES[idx].id;
    const s = GROUND_STYLES[id];
    ctx.fillStyle = s.base;
    ctx.fillRect(0, GROUND_Y, viewW, GROUND_H);
    // 像素磚紋：每 8px 一格，隨地面捲動
    const tileOff = Math.floor(game.groundOffset / 4) * 4;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
    for (let x = -tileOff; x < viewW; x += 16) {
      ctx.fillRect(x, GROUND_Y + 12, 8, 4);
      ctx.fillRect(x + 8, GROUND_Y + 20, 8, 4);
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.fillRect(0, GROUND_Y + 5, viewW, 3);
    if (id === 'space') {
      // 月面坑洞
      ctx.fillStyle = s.stripe;
      const off = scene.scroll % 160;
      for (let x = -off; x < viewW + 160; x += 160) {
        ctx.beginPath();
        ctx.ellipse(x + 30, GROUND_Y + 16, 18, 5, 0, 0, Math.PI * 2);
        ctx.ellipse(x + 105, GROUND_Y + 11, 10, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = s.stripe;
      for (let x = -game.groundOffset; x < viewW; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, GROUND_Y + GROUND_H);
        ctx.lineTo(x + 20, GROUND_Y + 6);
        ctx.lineTo(x + 34, GROUND_Y + 6);
        ctx.lineTo(x + 14, GROUND_Y + GROUND_H);
        ctx.fill();
      }
    }
    ctx.fillStyle = s.top;
    if (id === 'city') {
      ctx.save();
      if (LITE) {
        ctx.globalAlpha = 0.3;
        ctx.fillRect(0, GROUND_Y - 4, viewW, 11);
        ctx.globalAlpha = 1;
      } else {
        ctx.shadowColor = s.top;
        ctx.shadowBlur = 10;
      }
      ctx.fillRect(0, GROUND_Y, viewW, 3);
      ctx.fillStyle = '#ff4fd8';
      ctx.fillRect(0, GROUND_Y + GROUND_H - 4, viewW, 2);
      ctx.restore();
    } else {
      ctx.fillRect(0, GROUND_Y, viewW, 5);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      for (let x = -tileOff; x < viewW; x += 12) ctx.fillRect(x, GROUND_Y, 4, 2);
    }
  }

  // 場景淡入：先畫舊場景，再把新場景畫到離屏畫布後以透明度疊上
  function drawWithSceneFade(fn) {
    if (scene.prev < 0 || scene.fade >= 1) {
      fn(scene.cur);
      return;
    }
    fn(scene.prev);
    ctx = fadeCtx;
    ctx.clearRect(0, 0, viewW, H);
    fn(scene.cur);
    ctx = mainCtx;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = scene.fade;
    ctx.drawImage(fadeCanvas, 0, 0);
    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // 繪製：障礙物
  // ---------------------------------------------------------------------------
  const PIPE_PALETTES = {
    pipe: { dark: '#2f9e44', light: '#6ad46a', edge: '#1d6b2c', cap: '#2b8a3e' },
    moving: { dark: '#0ca678', light: '#5ee6c0', edge: '#087f5b', cap: '#099268' },
    spike: { dark: '#6c757d', light: '#ced4da', edge: '#495057', cap: '#5c636a' },
  };

  // 像素風格的管道：分段色帶（不用平滑漸層）、高光條、深色外框
  function drawPipeSegment(x, y, w, h, pal) {
    if (h <= 0) return;
    ctx.fillStyle = pal.edge;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = pal.dark;
    ctx.fillRect(x + 4, y, w - 12, h);
    ctx.fillStyle = pal.light;
    ctx.fillRect(x + 10, y, w * 0.38, h);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(x + 14, y, 6, h);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(x + 24, y, 3, h);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x + w - 14, y, 6, h);
    ctx.fillStyle = 'rgba(6, 20, 12, 0.85)';
    ctx.fillRect(x, y, 3, h);
    ctx.fillRect(x + w - 3, y, 3, h);
  }

  function drawCap(x, y, w, h, pal, hazard) {
    ctx.fillStyle = pal.cap;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = pal.light;
    ctx.fillRect(x + 6, y + 3, w * 0.4, h - 8);
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.fillRect(x + 10, y + 3, 6, h - 8);
    if (hazard) {
      // 移動管道：黃黑警示條紋
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      ctx.fillStyle = '#fcc419';
      for (let sx = x - h; sx < x + w; sx += 16) {
        ctx.beginPath();
        ctx.moveTo(sx, y + h);
        ctx.lineTo(sx + 8, y + h);
        ctx.lineTo(sx + 8 + h, y);
        ctx.lineTo(sx + h, y);
        ctx.fill();
      }
      ctx.restore();
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(x + 4, y + 3, w - 8, 4);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(x, y + h - 4, w, 4);
    ctx.strokeStyle = 'rgba(6, 20, 12, 0.85)';
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
  }

  function drawPipeObstacle(p) {
    const { pipeWidth: pw, capHeight: ch, capOverhang: co } = CONFIG;
    const pal = PIPE_PALETTES[p.kind] || PIPE_PALETTES.pipe;
    const top = p.center - p.gap / 2;
    const bottom = p.center + p.gap / 2;
    drawPipeSegment(p.x, 0, pw, top - ch, pal);
    drawCap(p.x - co, top - ch, pw + co * 2, ch, pal, p.kind === 'moving');
    drawPipeSegment(p.x, bottom + ch, pw, GROUND_Y - bottom - ch, pal);
    drawCap(p.x - co, bottom, pw + co * 2, ch, pal, p.kind === 'moving');

    if (p.kind === 'moving') {
      // 上下箭頭提示移動方向
      const dir = Math.cos(p.t * CONFIG.movingSpeed + p.phase) >= 0 ? 1 : -1;
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (const y of [top - ch - 18, bottom + ch + 18]) {
        if (y < 10 || y > GROUND_Y - 10) continue;
        const cx = p.x + pw / 2;
        ctx.beginPath();
        ctx.moveTo(cx - 8, y - dir * 4);
        ctx.lineTo(cx + 8, y - dir * 4);
        ctx.lineTo(cx, y + dir * 6);
        ctx.closePath();
        ctx.fill();
      }
    } else if (p.kind === 'spike') {
      for (const t of spikeTriangles(p)) {
        ctx.fillStyle = '#dee2e6';
        ctx.strokeStyle = '#6c757d';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(t[0], t[1]);
        ctx.lineTo(t[2], t[3]);
        ctx.lineTo(t[4], t[5]);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 紅色尖端
        const tipDir = Math.sign(t[5] - t[1]);
        ctx.fillStyle = '#e03131';
        ctx.beginPath();
        ctx.moveTo(t[4] - 3, t[5] - tipDir * 5);
        ctx.lineTo(t[4] + 3, t[5] - tipDir * 5);
        ctx.lineTo(t[4], t[5]);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  function drawLaserObstacle(p) {
    const { pipeWidth: pw, laserHousingW: hw, laserHousingH: hh, laserNodeR: nr, laserBeamW: bw } = CONFIG;
    const bx = p.x + pw / 2;
    const top = p.center - p.gap / 2;
    const bottom = p.center + p.gap / 2;
    const st = p.laserState;

    // 導軌（不具傷害）
    ctx.fillStyle = 'rgba(52, 58, 64, 0.45)';
    ctx.fillRect(bx - 2, hh, 4, top - nr - hh);
    ctx.fillRect(bx - 2, bottom + nr, 4, GROUND_Y - hh - bottom - nr);

    if (st === 'on') {
      ctx.save();
      if (!LITE) {
        ctx.shadowColor = '#ff2d2d';
        ctx.shadowBlur = 18;
      }
      const wob = bw + Math.sin(game.time * 40) * 1.5;
      for (const [y0, y1] of [[hh, top - nr], [bottom + nr, GROUND_Y - hh]]) {
        if (LITE) {
          ctx.fillStyle = 'rgba(255, 45, 45, 0.25)';
          ctx.fillRect(bx - wob / 2 - 5, y0, wob + 10, y1 - y0);
        }
        ctx.fillStyle = 'rgba(255, 45, 45, 0.85)';
        ctx.fillRect(bx - wob / 2, y0, wob, y1 - y0);
        ctx.fillStyle = '#fff5f5';
        ctx.fillRect(bx - 1.5, y0, 3, y1 - y0);
      }
      ctx.restore();
    } else if (st === 'warn' && Math.floor(game.time * 12) % 2 === 0) {
      ctx.strokeStyle = 'rgba(255, 146, 43, 0.9)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(bx, hh);
      ctx.lineTo(bx, top - nr);
      ctx.moveTo(bx, bottom + nr);
      ctx.lineTo(bx, GROUND_Y - hh);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 外殼
    for (const y of [0, GROUND_Y - hh]) {
      ctx.fillStyle = '#343a40';
      roundRect(ctx, bx - hw / 2, y, hw, hh, 6);
      ctx.fill();
      ctx.fillStyle = st === 'off' ? '#5c1a1a' : '#ff6b6b';
      ctx.fillRect(bx - hw / 2 + 6, y + hh / 2 - 3, hw - 12, 6);
    }
    // 發射節點
    const core = st === 'on' ? '#ff2d2d' : st === 'warn' ? '#ff922b' : '#7a2e2e';
    for (const y of [top - nr, bottom + nr]) {
      ctx.fillStyle = '#495057';
      ctx.beginPath();
      ctx.arc(bx, y, nr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(bx, y, nr * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawObstacles() {
    for (const p of pipes) {
      if (p.kind === 'laser') drawLaserObstacle(p);
      else drawPipeObstacle(p);
    }
  }

  function drawEnemies() {
    const r = CONFIG.enemyRadius;
    for (const e of enemies) {
      ctx.save();
      ctx.translate(e.cx, e.y);
      // 翅膀拍動
      const flapA = Math.sin(game.time * 16 + e.phase) * 0.6;
      ctx.fillStyle = '#5f3dc4';
      for (const s of [-1, 1]) {
        ctx.save();
        ctx.scale(s, 1);
        ctx.rotate(-flapA);
        ctx.beginPath();
        ctx.moveTo(r * 0.6, -2);
        ctx.quadraticCurveTo(r * 1.6, -r * 1.1, r * 2, -r * 0.2);
        ctx.quadraticCurveTo(r * 1.4, -r * 0.2, r * 1.2, r * 0.3);
        ctx.quadraticCurveTo(r, 0, r * 0.6, r * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      const g = cachedGradient(`enemy:${r}`, () => {
        const gr = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 2, 0, 0, r);
        gr.addColorStop(0, '#e599f7');
        gr.addColorStop(1, '#862e9c');
        return gr;
      });
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      // 小角
      ctx.fillStyle = '#5f3dc4';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s * r * 0.35, -r * 0.85);
        ctx.lineTo(s * r * 0.75, -r * 1.35);
        ctx.lineTo(s * r * 0.75, -r * 0.6);
        ctx.closePath();
        ctx.fill();
      }
      // 盯著玩家的眼睛
      const look = Math.atan2(ghost.y - e.y, ghost.x - e.cx);
      for (const s of [-1, 1]) {
        const ex = s * r * 0.38;
        const ey = -r * 0.1;
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(ex, ey, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#212529';
        ctx.beginPath();
        ctx.arc(ex + Math.cos(look) * 1.6, ey + Math.sin(look) * 1.6, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#212529';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.62, -r * 0.5);
      ctx.lineTo(-r * 0.18, -r * 0.32);
      ctx.moveTo(r * 0.62, -r * 0.5);
      ctx.lineTo(r * 0.18, -r * 0.32);
      ctx.stroke();
      ctx.restore();
    }
  }

  // ---------------------------------------------------------------------------
  // 繪製：金幣與道具圖示
  // ---------------------------------------------------------------------------
  // 像素金幣：八角形外框、內圈、刻痕與高光（翻轉時水平縮放）
  function octagon(c, r) {
    const k = r * 0.42;
    c.beginPath();
    c.moveTo(-k, -r);
    c.lineTo(k, -r);
    c.lineTo(r, -k);
    c.lineTo(r, k);
    c.lineTo(k, r);
    c.lineTo(-k, r);
    c.lineTo(-r, k);
    c.lineTo(-r, -k);
    c.closePath();
  }

  function drawCoinShape(c, x, y, r, spin) {
    const sx = Math.max(0.15, Math.abs(Math.cos(spin)));
    c.save();
    c.translate(x, y);
    c.scale(sx, 1);
    octagon(c, r + 1.5);
    c.fillStyle = '#5a3400';
    c.fill();
    octagon(c, r);
    c.fillStyle = '#e89b00';
    c.fill();
    octagon(c, r * 0.72);
    c.fillStyle = '#ffd84a';
    c.fill();
    c.fillStyle = '#c47f00';
    c.fillRect(-r * 0.14, -r * 0.42, r * 0.28, r * 0.84);
    c.fillStyle = '#fff6c2';
    c.fillRect(-r * 0.55, -r * 0.55, r * 0.3, r * 0.3);
    c.restore();
  }

  function drawCoins() {
    for (const c of coins) {
      drawCoinShape(ctx, c.x, c.y, CONFIG.coinRadius, game.time * 4 + c.phase);
      // 閃光
      const tw = (Math.sin(game.time * 6 + c.phase * 3) + 1) / 2;
      if (tw > 0.85) {
        ctx.fillStyle = `rgba(255,255,255,${(tw - 0.85) * 6})`;
        ctx.beginPath();
        ctx.arc(c.x + 6, c.y - 7, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // 在 (0,0) 繪製道具符號，r 為圖示半徑
  function drawPowerupSymbol(c, type, r) {
    c.save();
    c.fillStyle = '#fff';
    c.strokeStyle = '#fff';
    c.lineCap = 'round';
    c.lineJoin = 'round';
    if (type === 'shield') {
      c.beginPath();
      c.moveTo(0, -r * 0.6);
      c.lineTo(r * 0.5, -r * 0.4);
      c.quadraticCurveTo(r * 0.5, r * 0.3, 0, r * 0.62);
      c.quadraticCurveTo(-r * 0.5, r * 0.3, -r * 0.5, -r * 0.4);
      c.closePath();
      c.fill();
      c.fillStyle = POWERUPS.shield.color;
      c.fillRect(-r * 0.06, -r * 0.35, r * 0.12, r * 0.65);
    } else if (type === 'magnet') {
      c.lineWidth = r * 0.3;
      c.beginPath();
      c.moveTo(-r * 0.38, -r * 0.45);
      c.lineTo(-r * 0.38, 0);
      c.arc(0, 0, r * 0.38, Math.PI, 0, true);
      c.lineTo(r * 0.38, -r * 0.45);
      c.stroke();
      c.fillStyle = '#ced4da';
      c.fillRect(-r * 0.53, -r * 0.62, r * 0.3, r * 0.2);
      c.fillRect(r * 0.23, -r * 0.62, r * 0.3, r * 0.2);
    } else if (type === 'slow') {
      c.lineWidth = r * 0.12;
      c.beginPath();
      c.moveTo(-r * 0.4, -r * 0.55);
      c.lineTo(r * 0.4, -r * 0.55);
      c.lineTo(-r * 0.4, r * 0.55);
      c.lineTo(r * 0.4, r * 0.55);
      c.closePath();
      c.stroke();
      c.beginPath();
      c.moveTo(-r * 0.22, -r * 0.42);
      c.lineTo(r * 0.22, -r * 0.42);
      c.lineTo(0, -r * 0.1);
      c.closePath();
      c.moveTo(0, r * 0.15);
      c.lineTo(r * 0.28, r * 0.45);
      c.lineTo(-r * 0.28, r * 0.45);
      c.closePath();
      c.fill();
    } else if (type === 'double') {
      c.font = `900 ${Math.round(r * 0.95)}px "Segoe UI", sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('×2', 0, r * 0.05);
    }
    c.restore();
  }

  function drawPowerupBadge(c, type, x, y, r) {
    const color = POWERUPS[type].color;
    c.save();
    c.translate(x, y);
    const g = cachedGradient(`badge:${color}:${r}`, () => {
      const gr = c.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
      gr.addColorStop(0, '#ffffff');
      gr.addColorStop(0.25, color);
      gr.addColorStop(1, color);
      return gr;
    });
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.fill();
    c.lineWidth = Math.max(2, r * 0.12);
    c.strokeStyle = 'rgba(255,255,255,0.9)';
    c.stroke();
    drawPowerupSymbol(c, type, r);
    c.restore();
  }

  function drawPowerups() {
    for (const p of powerups) {
      const pulse = (game.time * 1.5 + p.phase) % 1;
      ctx.strokeStyle = POWERUPS[p.type].color;
      ctx.globalAlpha = 1 - pulse;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, CONFIG.powerupRadius + pulse * 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      if (!LITE) {
        ctx.shadowColor = 'rgba(0,0,0,0.25)';
        ctx.shadowBlur = 6;
        ctx.shadowOffsetY = 3;
      }
      drawPowerupBadge(ctx, p.type, p.x, p.y, CONFIG.powerupRadius);
      ctx.shadowColor = 'transparent';
    }
  }

  // ---------------------------------------------------------------------------
  // 繪製：角色
  // ---------------------------------------------------------------------------
  function drawFallbackGhost(c, size, color) {
    // 圖片載入失敗時的替代幽靈
    const w = size * 0.85;
    const h = size;
    c.fillStyle = color || '#ffffff';
    c.beginPath();
    c.arc(0, -h * 0.1, w / 2, Math.PI, 0);
    c.lineTo(w / 2, h / 2);
    for (let i = 0; i < 4; i++) {
      const x0 = w / 2 - (i * w) / 4;
      c.quadraticCurveTo(x0 - w / 8, h * 0.3, x0 - w / 4, h / 2);
    }
    c.closePath();
    c.fill();
    c.fillStyle = '#222';
    c.beginPath();
    c.ellipse(-w * 0.15, -h * 0.12, 3, 4.5, 0, 0, Math.PI * 2);
    c.ellipse(w * 0.15, -h * 0.12, 3, 4.5, 0, 0, Math.PI * 2);
    c.fill();
  }

  function drawAccessory(c, type, w, h) {
    const top = -h / 2;
    c.save();
    c.shadowColor = 'transparent';
    if (type === 'sprout') {
      c.strokeStyle = '#2b8a3e';
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(0, top + 4);
      c.quadraticCurveTo(2, top - 4, 0, top - 9);
      c.stroke();
      c.fillStyle = '#40c057';
      c.beginPath();
      c.ellipse(-6, top - 10, 7, 3.5, -0.5, 0, Math.PI * 2);
      c.ellipse(6, top - 11, 7, 3.5, 0.5, 0, Math.PI * 2);
      c.fill();
    } else if (type === 'bow') {
      const bx = w * 0.22;
      const by = top + h * 0.1;
      c.fillStyle = '#e64980';
      c.beginPath();
      c.moveTo(bx, by);
      c.lineTo(bx - 10, by - 7);
      c.lineTo(bx - 10, by + 7);
      c.closePath();
      c.moveTo(bx, by);
      c.lineTo(bx + 10, by - 7);
      c.lineTo(bx + 10, by + 7);
      c.closePath();
      c.fill();
      c.fillStyle = '#c2255c';
      c.beginPath();
      c.arc(bx, by, 3.5, 0, Math.PI * 2);
      c.fill();
    } else if (type === 'halo') {
      c.strokeStyle = '#fcc419';
      c.lineWidth = 3;
      if (!LITE) {
        c.shadowColor = 'rgba(252,196,25,0.8)';
        c.shadowBlur = 8;
      }
      c.beginPath();
      c.ellipse(0, top - 6, w * 0.3, 4.5, 0, 0, Math.PI * 2);
      c.stroke();
    } else if (type === 'witchHat') {
      const brimY = top + h * 0.1;
      c.fillStyle = '#5f3dc4';
      c.beginPath();
      c.moveTo(-w * 0.28, brimY);
      c.lineTo(w * 0.12, brimY - 26);
      c.lineTo(w * 0.28, brimY);
      c.closePath();
      c.fill();
      c.beginPath();
      c.ellipse(0, brimY, w * 0.48, 5, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#fd7e14';
      c.fillRect(-w * 0.23, brimY - 7, w * 0.46, 4);
    } else if (type === 'crown') {
      const baseY = top + h * 0.1;
      const cw = w * 0.56;
      c.fillStyle = '#f59f00';
      c.strokeStyle = '#d9480f';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(-cw / 2, baseY);
      c.lineTo(-cw / 2, baseY - 14);
      c.lineTo(-cw / 4, baseY - 7);
      c.lineTo(0, baseY - 17);
      c.lineTo(cw / 4, baseY - 7);
      c.lineTo(cw / 2, baseY - 14);
      c.lineTo(cw / 2, baseY);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = '#e03131';
      c.beginPath();
      c.arc(0, baseY - 5, 2.5, 0, Math.PI * 2);
      c.fill();
    } else if (type === 'visor') {
      // 霓虹護目鏡
      const vy = -h * 0.16;
      if (!LITE) {
        c.shadowColor = 'rgba(77, 232, 255, 0.9)';
        c.shadowBlur = 8;
      }
      c.fillStyle = '#0b1030';
      c.fillRect(-w * 0.36, vy - 5, w * 0.72, 10);
      c.fillStyle = '#4de8ff';
      c.fillRect(-w * 0.32, vy - 3, w * 0.64, 6);
      c.fillStyle = '#ffffff';
      c.fillRect(-w * 0.26, vy - 2, 6, 2);
    } else if (type === 'horns') {
      // 暗影小角
      c.fillStyle = '#2b2d55';
      for (const s of [-1, 1]) {
        c.beginPath();
        c.moveTo(s * w * 0.12, top + 6);
        c.lineTo(s * w * 0.34, top - 12);
        c.lineTo(s * w * 0.3, top + 8);
        c.closePath();
        c.fill();
      }
      c.fillStyle = '#ff5ec8';
      c.fillRect(-w * 0.2, -h * 0.2, 4, 4);
      c.fillRect(w * 0.2 - 4, -h * 0.2, 4, 4);
    } else if (type === 'orbit') {
      // 環繞的小星星
      const t = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
      c.strokeStyle = 'rgba(212, 165, 255, 0.6)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.ellipse(0, -h * 0.05, w * 0.62, h * 0.2, -0.2, 0, Math.PI * 2);
      c.stroke();
      for (let i = 0; i < 3; i++) {
        const a = t * 1.6 + (i * Math.PI * 2) / 3;
        const x = Math.cos(a) * w * 0.62;
        const y = -h * 0.05 + Math.sin(a) * h * 0.2;
        c.fillStyle = i === 0 ? '#fff3bf' : '#b197fc';
        c.fillRect(Math.round(x - 2), Math.round(y - 2), 4, 4);
      }
    }
    c.restore();
  }

  // 在 (0,0) 繪製指定角色，高度為 size
  function drawCharacter(c, id, size) {
    const ch = CHAR_MAP.get(id) || CHARACTERS[0];
    const sprite = getSprite(ch);
    const h = size;
    let w = size * 0.85;
    if (sprite) {
      w = size * (sprite.width / sprite.height);
      c.drawImage(sprite, -w / 2, -h / 2, w, h);
    } else {
      drawFallbackGhost(c, size, ch.tint);
    }
    drawAccessory(c, ch.accessory, w, h);
  }

  function drawGhost() {
    const size = CONFIG.ghostSize;
    // 地面上的影子：離地越高越小、越淡，增加景深
    const alt = clamp((GROUND_Y - ghost.y) / GROUND_Y, 0, 1);
    ctx.fillStyle = `rgba(0, 0, 0, ${0.28 * (1 - alt * 0.75)})`;
    const sw = Math.round((size * 0.75 * (1 - alt * 0.55)) / 2) * 2;
    ctx.fillRect(Math.round(ghost.x - sw / 2), GROUND_Y + 1, sw, 4);
    ctx.fillRect(Math.round(ghost.x - sw / 2 + 4), GROUND_Y + 5, Math.max(0, sw - 8), 2);
    ctx.save();
    ctx.translate(ghost.x, ghost.y);

    // 跳躍時短暫出現的光暈
    if (ghost.flapGlow > 0) {
      ctx.fillStyle = `rgba(255,255,255,${ghost.flapGlow * 0.35})`;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.62, 0, Math.PI * 2);
      ctx.fill();
    }

    // 磁鐵範圍提示
    if (effects.magnet > 0) {
      ctx.strokeStyle = 'rgba(240, 62, 62, 0.25)';
      ctx.setLineDash([6, 8]);
      ctx.lineDashOffset = -game.time * 30;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, CONFIG.magnetRadius * (0.35 + ((game.time * 0.8) % 1) * 0.65), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.save();
    ctx.rotate(ghost.rot);
    // 拍動時輕微壓扁伸展
    const squash = 1 + ghost.flapGlow * 0.12;
    ctx.scale(1 / squash, squash);
    if (!LITE) {
      ctx.shadowColor = 'rgba(0, 40, 80, 0.3)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 4;
    }
    // 護盾破裂後的無敵時間閃爍
    if (effects.invuln > 0 && Math.floor(game.time * 14) % 2 === 0) ctx.globalAlpha = 0.35;
    drawCharacter(ctx, save.selected, size);
    ctx.restore();

    // 護盾泡泡
    if (effects.shield) {
      const r = size * 0.72 + Math.sin(game.time * 5) * 2;
      const g = ctx.createRadialGradient(0, 0, r * 0.6, 0, 0, r);
      g.addColorStop(0, 'rgba(116, 192, 252, 0.05)');
      g.addColorStop(1, 'rgba(51, 154, 240, 0.35)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, r - 6, -2.4, -1.7);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // 繪製：特效與 HUD
  // ---------------------------------------------------------------------------
  function drawParticles() {
    for (const p of particles) {
      const a = 1 - p.age / p.life;
      ctx.globalAlpha = a;
      if (p.text) {
        // 浮字：像素字型，出現時先放大再縮回
        const k = p.age / p.life;
        const s = k < 0.15 ? 0.6 + (k / 0.15) * 0.6 : 1.2 - Math.min(0.2, (k - 0.15) * 0.6);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.scale(s, s);
        ctx.font = `400 ${p.size}px "FK Cubic", "Microsoft JhengHei", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 5;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(8, 10, 28, 0.9)';
        ctx.strokeText(p.text, 0, 0);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, 0, 0);
        ctx.restore();
      } else {
        // 像素方塊粒子
        const s = Math.max(1, Math.round(p.size * (0.5 + a * 0.5) * 1.6));
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), s, s);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawSlowOverlay() {
    const k = (1 - game.worldScale) / (1 - CONFIG.slowFactor);
    if (k <= 0.01) return;
    const g = cachedGradient(`slow:${viewW}`, () => {
      const gr = ctx.createRadialGradient(viewW / 2, H / 2, H * 0.3, viewW / 2, H / 2, Math.max(viewW, H) * 0.85);
      gr.addColorStop(0, 'rgba(121, 80, 242, 0)');
      gr.addColorStop(1, 'rgba(121, 80, 242, 0.28)');
      return gr;
    });
    ctx.save();
    ctx.globalAlpha = Math.min(1, k);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, viewW, H);
    ctx.restore();
  }

  const FONT_ARCADE = '"FK Arcade", "FK Cubic", monospace';
  const FONT_PIXEL = '"FK Cubic", "Microsoft JhengHei", "PingFang TC", sans-serif';
  // HUD 動畫狀態：分數彈跳、金幣計數彈跳、飛向計數器的金幣
  const hudFx = { lastScore: 0, scorePop: 0, coinBump: 0, flyCoins: [] };
  const HUD_COIN = { x: 30, y: 31 };

  function hudText(text, x, y, size, align = 'left', color = '#fff', family = FONT_PIXEL) {
    ctx.font = `${family === FONT_PIXEL ? 400 : 400} ${size}px ${family}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(4, size / 5);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(8, 10, 28, 0.9)';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  // 缺角的像素面板
  function hudPanel(x, y, w, h, border = 'rgba(76, 85, 179, 0.9)', fill = 'rgba(8, 10, 28, 0.72)') {
    const n = 3;
    ctx.beginPath();
    ctx.moveTo(x + n, y);
    ctx.lineTo(x + w - n, y);
    ctx.lineTo(x + w - n, y + n);
    ctx.lineTo(x + w, y + n);
    ctx.lineTo(x + w, y + h - n);
    ctx.lineTo(x + w - n, y + h - n);
    ctx.lineTo(x + w - n, y + h);
    ctx.lineTo(x + n, y + h);
    ctx.lineTo(x + n, y + h - n);
    ctx.lineTo(x, y + h - n);
    ctx.lineTo(x, y + n);
    ctx.lineTo(x + n, y + n);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = border;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.fillRect(x + n, y + 2, w - n * 2, 2);
  }

  // 分段像素進度條
  function segBar(x, y, w, h, ratio, color, segs) {
    const gap = 2;
    const sw = (w - gap * (segs - 1)) / segs;
    const lit = Math.ceil(clamp(ratio, 0, 1) * segs);
    for (let i = 0; i < segs; i++) {
      ctx.fillStyle = i < lit ? color : 'rgba(255, 255, 255, 0.1)';
      ctx.fillRect(Math.round(x + i * (sw + gap)), y, Math.max(1, Math.round(sw)), h);
    }
  }

  function updateHudFx(dt) {
    hudFx.scorePop = Math.max(0, hudFx.scorePop - dt * 4);
    hudFx.coinBump = Math.max(0, hudFx.coinBump - dt * 5);
    for (const f of hudFx.flyCoins) {
      f.t += dt / 0.5;
      if (f.t >= 1 && !f.done) {
        f.done = true;
        hudFx.coinBump = 1;
      }
    }
    hudFx.flyCoins = hudFx.flyCoins.filter((f) => !f.done);
  }

  function drawFlyCoins() {
    for (const f of hudFx.flyCoins) {
      const t = f.t * f.t * (3 - 2 * f.t); // ease in-out
      const cx = f.sx + (f.sx - 40 > HUD_COIN.x ? -60 : 40);
      const cy = Math.min(f.sy, HUD_COIN.y) - 90;
      const x = (1 - t) * (1 - t) * f.sx + 2 * (1 - t) * t * cx + t * t * HUD_COIN.x;
      const y = (1 - t) * (1 - t) * f.sy + 2 * (1 - t) * t * cy + t * t * HUD_COIN.y;
      drawCoinShape(ctx, x, y, CONFIG.coinRadius * (1 - t * 0.35), game.time * 14);
    }
  }

  function drawHUD() {
    if (game.state !== 'playing' && game.state !== 'paused') return;
    ctx.save();

    // 分數：街機字型、霓虹雙層陰影，變動時彈跳
    if (game.score !== hudFx.lastScore) {
      if (game.score > hudFx.lastScore) hudFx.scorePop = 1;
      hudFx.lastScore = game.score;
    }
    const pop = 1 + 0.28 * Math.sin(hudFx.scorePop * Math.PI) * (hudFx.scorePop > 0 ? 1 : 0);
    const scoreText = String(game.score);
    ctx.save();
    ctx.translate(viewW / 2, 54);
    ctx.scale(pop, pop);
    ctx.font = `400 40px ${FONT_ARCADE}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(8, 10, 28, 0.9)';
    ctx.fillText(scoreText, 5, 6);
    ctx.fillStyle = '#ff5ec8';
    ctx.fillText(scoreText, 3, 3);
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(8, 10, 28, 0.95)';
    ctx.strokeText(scoreText, 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(scoreText, 0, 0);
    ctx.restore();
    if (effects.double > 0) {
      const bx = Math.min(viewW - 54, viewW / 2 + 22 + scoreText.length * 20);
      const glow = 0.6 + 0.4 * Math.sin(game.time * 8);
      hudPanel(bx - 4, 36, 46, 26, `rgba(255, 204, 51, ${glow})`, 'rgba(60, 40, 0, 0.75)');
      hudText('×2', bx + 19, 50, 14, 'center', '#ffcc33', FONT_ARCADE);
    }

    // 限時模式倒數：像素面板 + 分段進度條，最後 10 秒變紅閃爍
    if (game.mode === 'timed') {
      const secs = Math.ceil(game.timeLeft);
      const urgent = secs <= 10;
      const flash = urgent && Math.floor(game.time * 4) % 2 === 0;
      const color = urgent ? '#ff5a6e' : '#4de8ff';
      const pw = 190;
      const px = viewW / 2 - pw / 2;
      hudPanel(px, 88, pw, 42, flash ? 'rgba(255, 90, 110, 1)' : 'rgba(76, 85, 179, 0.9)');
      const tScale = urgent ? 1 + 0.1 * Math.max(0, Math.sin((game.timeLeft % 1) * Math.PI)) : 1;
      ctx.save();
      ctx.translate(viewW / 2, 103);
      ctx.scale(tScale, tScale);
      hudText(`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`, 0, 0, 15, 'center', urgent ? '#ff8a98' : '#ffffff', FONT_ARCADE);
      ctx.restore();
      segBar(px + 10, 117, pw - 20, 6, game.timeLeft / TIMED_DURATION, color, 20);
    }

    // 本局金幣：收集時彈跳
    const cb = 1 + 0.35 * Math.sin(hudFx.coinBump * Math.PI);
    const coinText = String(game.runCoins);
    hudPanel(12, 13, 54 + coinText.length * 14, 36, hudFx.coinBump > 0 ? 'rgba(255, 204, 51, 0.95)' : 'rgba(76, 85, 179, 0.9)');
    ctx.save();
    ctx.translate(HUD_COIN.x, HUD_COIN.y);
    ctx.scale(cb, cb);
    drawCoinShape(ctx, 0, 0, 11, 0);
    ctx.restore();
    hudText(coinText, 48, 32, 15, 'left', '#ffcc33', FONT_ARCADE);

    // 目前道具：圖示 + 名稱 + 分段剩餘時間（窄螢幕限時模式下移到倒數面板下方避免重疊）
    let y = game.mode === 'timed' && viewW < 480 ? 136 : 62;
    for (const type of POWERUP_TYPES) {
      const def = POWERUPS[type];
      const active = type === 'shield' ? effects.shield : effects[type] > 0;
      if (!active) continue;
      const blink = type !== 'shield' && effects[type] < 1.5 && Math.floor(game.time * 8) % 2 === 0;
      ctx.globalAlpha = blink ? 0.5 : 1;
      hudPanel(12, y, 176, 34, def.color);
      drawPowerupBadge(ctx, type, 30, y + 17, 11);
      hudText(def.name, 48, y + 11, 13, 'left', '#ffffff');
      if (type === 'shield') {
        hudText('ON', 176, y + 11, 9, 'right', def.color, FONT_ARCADE);
        segBar(48, y + 22, 128, 5, 1, def.color, 10);
      } else {
        hudText(`${Math.ceil(effects[type])}s`, 176, y + 11, 9, 'right', '#ffffff', FONT_ARCADE);
        segBar(48, y + 22, 128, 5, effects[type] / def.duration, def.color, 10);
      }
      ctx.globalAlpha = 1;
      y += 42;
    }
    ctx.restore();
  }

  function drawSceneBanner() {
    if (scene.banner <= 0) return;
    const total = CONFIG.sceneBanner;
    const a = clamp(Math.min(scene.banner / 0.4, (total - scene.banner) / 0.3), 0, 1);
    const s = SCENES[scene.cur];
    const y = H * 0.3 - (1 - a) * 12;
    const wScale = 0.6 + 0.4 * Math.min(1, (total - scene.banner) / 0.25); // 由窄展開
    const maxBw = Math.min(360, viewW - 28);
    const bw = maxBw * wScale;
    const titleSize = maxBw < 320 ? Math.max(22, Math.round(30 * (maxBw / 360))) : 30;
    ctx.save();
    ctx.globalAlpha = a;
    hudPanel(viewW / 2 - bw / 2, y - 46, bw, 92, 'rgba(77, 232, 255, 0.9)', 'rgba(8, 10, 28, 0.78)');
    ctx.fillStyle = 'rgba(255, 94, 200, 0.85)';
    ctx.fillRect(viewW / 2 - bw / 2 + 6, y - 40, bw - 12, 3);
    hudText('STAGE', viewW / 2, y - 22, 11, 'center', '#4de8ff', FONT_ARCADE);
    hudText(`${s.icon} ${s.name}`, viewW / 2, y + 6, titleSize, 'center', '#fff9db');
    hudText('進入新場景！', viewW / 2, y + 32, 14, 'center', '#a3abdf');
    ctx.restore();
  }

  function render() {
    drawWithSceneFade(drawSceneBackground);
    drawObstacles();
    drawCoins();
    drawPowerups();
    drawEnemies();
    drawWithSceneFade(drawSceneGround);
    drawGhost();
    drawParticles();
    drawSlowOverlay();
    drawHUD();
    drawFlyCoins();
    drawSceneBanner();
  }

  // ---------------------------------------------------------------------------
  // 主迴圈（只建立一次）
  // ---------------------------------------------------------------------------
  let lastTime = 0;
  let loopStarted = false;

  function frame(now) {
    if (!lastTime) lastTime = now;
    let dt = Math.min((now - lastTime) / 1000, CONFIG.maxFrameDt);
    lastTime = now;
    // 以固定子步更新，讓不同 FPS 下速度一致，也避免穿透
    while (dt > 0) {
      const step = Math.min(dt, CONFIG.maxStep);
      update(step);
      dt -= step;
    }
    render();
    music.tick();
    requestAnimationFrame(frame);
  }

  function startLoop() {
    if (loopStarted) return;
    loopStarted = true;
    requestAnimationFrame(frame);
  }

  // ---------------------------------------------------------------------------
  // 輸入
  // ---------------------------------------------------------------------------
  function primaryAction() {
    if (game.state === 'menu') startGame();
    else if (game.state === 'playing') flap();
    else if (game.state === 'over' && game.overShown) startGame();
  }

  const JUMP_KEYS = new Set(['Space', 'ArrowUp', 'KeyW']);

  // 第一次互動時啟用 Web Audio（瀏覽器自動播放限制）
  window.addEventListener('pointerdown', sfx.unlock, { capture: true });
  window.addEventListener('keydown', sfx.unlock, { capture: true });
  // iOS Safari 有時只在 touchend 時允許恢復 AudioContext
  window.addEventListener('touchend', sfx.unlock, { capture: true, passive: true });

  window.addEventListener('keydown', (e) => {
    // 在輸入框打字時（例如登入表單），只保留 Esc 返回，其他快捷鍵不作用
    const t = e.target;
    const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
    if (typing && e.code !== 'Escape') return;
    const inSub = SUBSCREENS.includes(game.state);
    if (JUMP_KEYS.has(e.code)) {
      if (inSub) return; // 子畫面中保留原生鍵盤操作（例如切換開關、調整音量）
      e.preventDefault(); // 防止頁面捲動或觸發聚焦中的按鈕
      if (e.repeat) return;
      primaryAction();
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      e.preventDefault();
      if (inSub) goBack();
      else togglePause();
    }
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    primaryAction();
  });
  // 避免手機上的雙擊縮放、長按選單
  canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  ui.pauseBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    togglePause();
  });

  const actions = {
    start: startGame,
    resume: resumeGame,
    restart: startGame,
    menu: goMenu,
    shop: () => openSub('shop'),
    achievements: () => openSub('achievements'),
    settings: () => openSub('settings'),
    records: () => openSub('records'),
    account: () => openSub('account'),
    quests: () => openSub('quests'),
    back: goBack,
  };

  document.querySelectorAll('#rec-mode [data-rec-mode]').forEach((b) =>
    b.addEventListener('click', () => {
      b.blur();
      if (MODE_IDS.includes(b.dataset.recMode)) recView.mode = b.dataset.recMode;
      renderRecords();
    }),
  );
  document.querySelectorAll('#rec-diff [data-rec-diff]').forEach((b) =>
    b.addEventListener('click', () => {
      b.blur();
      if (DIFF_IDS.includes(b.dataset.recDiff)) recView.diff = b.dataset.recDiff;
      renderRecords();
    }),
  );
  document.querySelectorAll('#rec-grid [data-cell]').forEach((cell) =>
    cell.addEventListener('click', () => {
      cell.blur();
      const [m, d] = cell.dataset.cell.split(':');
      if (MODE_IDS.includes(m) && DIFF_IDS.includes(d)) {
        recView.mode = m;
        recView.diff = d;
        renderRecords();
      }
    }),
  );

  document.querySelectorAll('#mode-picker [data-mode]').forEach((b) =>
    b.addEventListener('click', () => {
      b.blur();
      setMode(b.dataset.mode);
    }),
  );
  document.querySelectorAll('#scene-picker [data-scene]').forEach((b) =>
    b.addEventListener('click', () => {
      b.blur();
      setStartScene(Number(b.dataset.scene));
    }),
  );
  document.querySelectorAll('#diff-picker [data-diff]').forEach((b) =>
    b.addEventListener('click', () => {
      b.blur();
      if (hasKey(DIFFICULTIES, b.dataset.diff)) {
        updateSetting('difficulty', b.dataset.diff);
        sfx.click();
      }
    }),
  );
  ui.setMusic.addEventListener('change', () => updateSetting('music', ui.setMusic.checked));
  ui.setSfx.addEventListener('change', () => {
    updateSetting('sfx', ui.setSfx.checked);
    sfx.click();
  });
  ui.setVolume.addEventListener('input', () => updateSetting('volume', clamp(Number(ui.setVolume.value) / 100, 0, 1)));
  ui.setVolume.addEventListener('change', () => sfx.coin()); // 放開滑桿時播放試聽音效

  document.querySelectorAll('[data-action]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      btn.blur(); // 避免之後按空白鍵重複觸發按鈕
      const fn = actions[btn.dataset.action];
      if (fn) fn();
    });
  });

  // 切換分頁或視窗失焦時自動暫停
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      pauseGame();
      audio.suspend(); // 背景分頁不播放音樂
    } else if (audio.ctx) {
      audio.ensure();
    }
  });
  window.addEventListener('blur', pauseGame);
  window.addEventListener('resize', resizeCanvas);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resizeCanvas);
  if (typeof ResizeObserver === 'function' && canvas.parentElement) {
    new ResizeObserver(() => resizeCanvas()).observe(canvas.parentElement);
  }

  // ---------------------------------------------------------------------------
  // 啟動
  // ---------------------------------------------------------------------------
  resizeCanvas();
  initClouds();
  initAmbient();
  buildSceneLayers();
  renderSceneThumbs();
  // 預先載入像素字型，讓畫布上的 HUD 一開始就使用正確字型（載入失敗時沿用系統字型）
  if (document.fonts && document.fonts.load) {
    Promise.all([document.fonts.load('16px "FK Arcade"'), document.fonts.load('16px "FK Cubic"', '分數')]).catch(() => {});
  }
  goMenu();
  startLoop();

  // 提供給 cloud.js 的最小介面。遊戲本身不依賴它，cloud.js 不存在或失敗也能正常遊玩
  window.FlappyKiro = Object.freeze({
    on(event, fn) {
      if (hooks[event] && typeof fn === 'function') hooks[event].push(fn);
    },
    exportData: () => exportData(),
    sanitizeData,
    applyData,
    defaultData: () => sanitizeData({}),
    isIdle: () => game.state !== 'playing' && game.state !== 'paused',
    isAccountOpen: () => game.state === 'account',
    isQuestsOpen: () => game.state === 'quests',
    playSfx(name) {
      if (['achievement', 'coin', 'powerup', 'scene', 'buy', 'click', 'error'].includes(name)) sfx[name]();
    },
    isMenu: () => game.state === 'menu',
    // 訪客的任務 / 登入獎勵金幣（會員的獎勵由伺服器直接加到雲端存檔，不使用這個函式）
    grantCoins(n) {
      const v = Math.floor(Number(n));
      if (!Number.isFinite(v) || v <= 0 || v > 100000) return false;
      save.coins += v;
      persist.coins();
      updateScoreUI();
      if (game.state === 'shop') renderShop();
      return true;
    },
    // 等級造型解鎖
    grantCharacter(id) {
      const ch = CHAR_MAP.get(id);
      if (!ch || save.unlocked.has(id)) return false;
      save.unlocked.add(id);
      persist.characters();
      if (game.state === 'shop') renderShop();
      return true;
    },
    characters: () => CHARACTERS.map((c) => ({ id: c.id, name: c.name, level: c.level || 0, price: c.price })),
    drawCharacterPreview(canvas, id, size) {
      if (CHAR_MAP.has(id)) drawPreview(canvas, id, size);
    },
    cosmetics: () => ({ title: save.prefs.title, badge: save.prefs.badge }),
    setCosmetics({ title, badge }) {
      const ok = (v) => typeof v === 'string' && /^[a-z0-9_]{0,24}$/.test(v);
      if (title !== undefined && ok(title)) save.prefs.title = title;
      if (badge !== undefined && ok(badge)) save.prefs.badge = badge;
      persist.prefs();
    },
    openAccount() {
      if (game.state === 'account') return true;
      if (SUBSCREENS.includes(game.state)) goBack();
      if (game.state === 'over') goMenu();
      if (game.state !== 'menu') return false;
      openSub('account');
      return true;
    },
  });
})();
