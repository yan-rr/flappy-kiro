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
    powerupChance: 0.28, // 兩組管道之間出現道具的機率
    powerupMinScore: 1,
    magnetRadius: 230,
    magnetPull: 700, // px/s
    slowFactor: 0.5, // 減速時的世界速度倍率
    dashFactor: 2.15, // 衝刺時的世界速度倍率
    dashExitInvuln: 1.5, // 衝刺結束後的無敵緩衝（秒），避免剛好卡在管道內死掉
    giantScale: 1.85, // 巨大化倍率（可直接撞碎管道與敵人）
    tinyScale: 0.58, // 縮小倍率（碰撞範圍同步縮小，好鑽窄縫）
    invulnTime: 1.2, // 護盾破裂或巨大化結束後的無敵時間（秒）

    // 特殊障礙物（出現分數門檻與機率見 chooseKind）
    movingAmpMin: 30, // 移動管道上下擺幅
    movingAmpMax: 70,
    movingSpeed: 1.6, // rad/s
    movingGapBonus: 16, // 移動管道額外加寬的開口
    crystalGapBonus: 22, // 水晶呼吸管基準加寬，收合到最窄時仍保證寬裕可過
    crystalAmp: 28, // 水晶管單邊呼吸伸縮幅度（總開口變化 ±28px）
    crystalSpeed: 2.0, // rad/s
    ringRadius: 44, // 霓虹光環加分判定半徑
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
    dash: { name: '衝刺', color: '#0ca678', duration: 5 },
    giant: { name: '巨大化', color: '#ff6b35', duration: 6 },
    tiny: { name: '縮小', color: '#3bc9db', duration: 8 },
    bomb: { name: '炸彈', color: '#495057', duration: 0, instant: true },
    mystery: { name: '神秘寶箱', color: '#e64980', duration: 0, instant: true },
  };
  const POWERUP_TYPES = Object.keys(POWERUPS);

  const CHARACTERS = [
    { id: 'classic', name: '經典小白', price: 0, tint: null, grad: ['#ffffff', '#eef4ff'], blush: '#ff8fab', accessory: 'classicBlush' },
    { id: 'mint', name: '薄荷精靈', price: 20, tint: '#8ce99a', grad: ['#e6fcf5', '#69db7c'], blush: '#ff8fab', back: 'fairyWings', accessory: 'sprout' },
    { id: 'sakura', name: '櫻花少女', price: 40, tint: '#ffa8d5', grad: ['#fff0f6', '#ff85b3'], blush: '#ff4d8d', accessory: 'bow' },
    { id: 'pirate', name: '海盜船長', price: 50, tint: '#74c0fc', grad: ['#e7f5ff', '#4dabf7'], accessory: 'pirate' },
    { id: 'violet', name: '紫晶天使', price: 60, tint: '#b197fc', grad: ['#f3d9fa', '#9775fa'], blush: '#ffa8d5', back: 'angelWings', accessory: 'halo' },
    { id: 'chef', name: '甜點主廚', price: 75, tint: '#ffd8a8', grad: ['#fff9db', '#ffc078'], blush: '#ff8787', accessory: 'chef' },
    { id: 'pumpkin', name: '南瓜巫師', price: 90, tint: '#ffa94d', grad: ['#ffe8cc', '#ff7b00'], blush: '#ffec99', back: 'wizardCape', accessory: 'witchHat' },
    { id: 'ninja', name: '疾風忍者', price: 110, tint: '#748ffc', grad: ['#dbe4ff', '#4c6ef5'], back: 'ninjaTails', accessory: 'ninja' },
    { id: 'pharaoh', name: '古埃及法老', price: 130, tint: '#ffd43b', grad: ['#fff3bf', '#f08c00'], accessory: 'pharaoh' },
    { id: 'gold', name: '黃金王者', price: 150, tint: '#ffd43b', grad: ['#fff9db', '#fcc419', '#e67700'], back: 'royalCape', accessory: 'crown' },
    { id: 'astronaut', name: '太空探險家', price: 165, tint: '#d0ebff', grad: ['#ffffff', '#a5d8ff'], back: 'jetpack', accessory: 'astronaut' },
    { id: 'strawberry', name: '草莓甜心', price: 180, tint: '#ff8787', grad: ['#ffd8e0', '#ff4d6d'], blush: '#fff0f6', accessory: 'strawberry' },
    { id: 'frost', name: '冰雪女王', price: 200, tint: '#99e9f2', grad: ['#ffffff', '#90e0ef', '#48cae4'], back: 'iceWings', accessory: 'iceCrown' },
    { id: 'flame', name: '烈焰魔王', price: 230, tint: '#ff922b', grad: ['#fff3bf', '#ff7b00', '#e03131'], back: 'fireWings', accessory: 'flameCrown' },
    { id: 'rainbow', name: '彩虹獨角獸', price: 260, tint: '#ffc9de', grad: ['#ffc9de', '#fff3bf', '#b2f7ef', '#d0bfff'], blush: '#ff70a6', back: 'angelWings', accessory: 'unicorn' },
    // 等級造型：不能用金幣購買，達到等級後由 progress.js 解鎖
    { id: 'neon', name: '霓虹幽靈', price: null, level: 5, tint: '#74f2ff', grad: ['#e3fafc', '#22d3ee', '#4dabf7'], accessory: 'visor' },
    { id: 'shadow', name: '暗影幽靈', price: null, level: 10, tint: '#8a8fc4', grad: ['#bac8ff', '#5c6bc0', '#2b2d55'], back: 'batWings', accessory: 'horns' },
    { id: 'nova', name: '星河幽靈', price: null, level: 20, tint: '#d4a5ff', grad: ['#ffd6ff', '#b197fc', '#4cc9f0'], back: 'starCape', accessory: 'orbit' },
  ];
  const CHAR_MAP = new Map(CHARACTERS.map((c) => [c.id, c]));

  const SCENES = [
    { id: 'day', name: '白天草原', icon: '☀' },
    { id: 'night', name: '夜晚森林', icon: '☾' },
    { id: 'city', name: '科技城市', icon: '◆' },
    { id: 'space', name: '太空世界', icon: '★' },
    { id: 'sunset', name: '夕陽海灘', icon: '≋' },
    { id: 'desert', name: '沙漠金字塔', icon: '▲' },
    { id: 'snow', name: '雪山冰原', icon: '✻' },
    { id: 'graveyard', name: '萬聖墓園', icon: '✞' },
    { id: 'volcano', name: '火山熔岩', icon: '❖' },
    { id: 'sky', name: '天空之城', icon: '✧' },
  ];
  // 從玩家選擇的起始場景開始，每 15 分切換到下一個，全部場景依序循環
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
    { id: 'explorer', icon: '🌌', name: '場景旅人', desc: '單場遊戲經歷 4 種不同場景', reward: 30, target: 4, value: () => Math.max(save.stats.bestScenes, inRun() ? runScenes() : 0) },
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

  // 以原圖為基礎產生預縮放＋立體漸層上色版本：multiply 漸層上色後再用原圖 alpha 裁切，眼睛維持深邃黑色
  function getSprite(ch) {
    if (!ghostImgReady) return null;
    if (spriteCache.has(ch.id)) return spriteCache.get(ch.id);
    const targetH = 180;
    const targetW = Math.max(32, Math.round(targetH * (ghostImg.naturalWidth / ghostImg.naturalHeight)));
    const c = document.createElement('canvas');
    c.width = targetW;
    c.height = targetH;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = true;
    x.imageSmoothingQuality = 'high';
    x.drawImage(ghostImg, 0, 0, targetW, targetH);
    if (ch.grad || ch.tint) {
      x.globalCompositeOperation = 'multiply';
      if (ch.grad && ch.grad.length > 1) {
        const g = x.createLinearGradient(0, targetH * 0.05, targetW * 0.35, targetH * 0.95);
        ch.grad.forEach((col, i) => g.addColorStop(i / (ch.grad.length - 1), col));
        x.fillStyle = g;
      } else {
        x.fillStyle = ch.tint;
      }
      x.fillRect(0, 0, targetW, targetH);
      x.globalCompositeOperation = 'destination-in';
      x.drawImage(ghostImg, 0, 0, targetW, targetH);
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
    const SCENE_KEY = [0, -3, 4, -7, 2, -5, 5, -6, -2, 7]; // 10 個場景各自不同調性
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

  const AMBIENT_SPAN = 1800;
  const ghostXFor = (w) =>
    w < W ? Math.round(clamp(w * (CONFIG.ghostX / W), 76, CONFIG.ghostX)) : Math.round(clamp(w * 0.22, CONFIG.ghostX, 280));

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let nextW = W;
    const rect = canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      nextW = clamp(Math.round(H * (rect.width / rect.height)), 240, 2400);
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
    shake: 0, // 撞碎與炸彈的短暫震動秒數
    shockwave: null, // 炸彈擴散光環 { x, y, t }
  };

  // 道具效果：數字為剩餘秒數；shield 為是否持有
  const effects = { shield: false, magnet: 0, slow: 0, double: 0, dash: 0, giant: 0, tiny: 0, invuln: 0 };

  const ghost = { x: CONFIG.ghostX, y: H * 0.42, vy: 0, rot: 0, scale: 1, flapGlow: 0, dead: false };
  const ghostHitRadius = () => CONFIG.hitRadius * ghost.scale;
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
    const span = Math.max(AMBIENT_SPAN, gameW);
    for (let i = 0; i < 20; i++) {
      const far = i < 12;
      clouds.push({
        x: rand(0, span),
        y: far ? rand(18, 175) : rand(45, 255),
        w: far ? rand(64, 96) : rand(84, 126),
        h: far ? rand(30, 42) : rand(40, 54),
        speed: far ? 0.14 : 0.34, // 視差倍率
        alpha: far ? 0.62 : 0.9,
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

  const RARE_PIPE_STYLES = ['sakura', 'amethyst', 'royal'];

  // 隨分數逐步加入特殊與獎勵型水管，比例也逐漸提高
  function chooseKind(score) {
    const weights = [['pipe', 1]];
    if (score >= 2) weights.push(['gold', 0.16]);
    if (score >= 3) weights.push(['ring', Math.min(0.32, 0.14 + (score - 3) * 0.01)]);
    if (score >= 4) weights.push(['moving', Math.min(0.46, 0.14 + (score - 4) * 0.018)]);
    if (score >= 6) weights.push(['crystal', Math.min(0.38, 0.14 + (score - 6) * 0.015)]);
    if (score >= 8) weights.push(['spike', Math.min(0.38, 0.12 + (score - 8) * 0.014)]);
    if (score >= 12) weights.push(['laser', Math.min(0.36, 0.12 + (score - 12) * 0.014)]);
    let total = 0;
    for (const [, w] of weights) total += w;
    let r = Math.random() * total;
    for (const [kind, w] of weights) {
      r -= w;
      if (r < 0) return kind;
    }
    return 'pipe';
  }

  // 特殊障礙物會補償自身占用的空間，讓淨通道始終安全可過
  function gapForKind(kind, baseGap) {
    if (kind === 'moving') return baseGap + CONFIG.movingGapBonus;
    if (kind === 'crystal') return baseGap + CONFIG.crystalGapBonus;
    if (kind === 'ring') return baseGap + 12;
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
    // 普通水管預設使用當前場景專屬主題造型；約 24% 機率隨機穿插稀有華麗造型（櫻花藤、紫水晶、翡翠皇家）
    const sceneId = SCENES[scene.cur] ? SCENES[scene.cur].id : 'day';
    const style =
      kind === 'pipe'
        ? Math.random() < 0.24
          ? RARE_PIPE_STYLES[Math.floor(Math.random() * RARE_PIPE_STYLES.length)]
          : sceneId
        : kind;
    const pipe = {
      kind,
      style,
      decoSeed: Math.floor(rand(1, 9999)),
      x,
      gap,
      baseGap: gap,
      amp,
      center,
      baseCenter: center,
      passed: false,
      ringTaken: false,
      ringPop: 0,
      t: 0,
      phase: rand(0, Math.PI * 2),
      laserOffset: rand(0, CONFIG.laserOff + CONFIG.laserWarn + CONFIG.laserOn),
      laserState: 'off',
    };
    if (kind === 'moving') pipe.center = center + Math.sin(pipe.phase) * amp;
    if (kind === 'crystal') pipe.gap = gap + Math.sin(pipe.phase) * CONFIG.crystalAmp;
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
      const choices = POWERUP_TYPES.filter((t) => {
        if (t === 'shield' && effects.shield) return false;
        if (t === 'dash' && effects.dash > 1) return false;
        return true;
      });
      const type = choices[Math.floor(Math.random() * choices.length)];
      const p = pointAt(0.5);
      powerups.push({ type, x: p.x, y: p.y, baseY: p.y, phase: rand(0, Math.PI * 2) });
    } else if (Math.random() < CONFIG.coinRowChance) {
      for (const t of [0.25, 0.5, 0.75]) {
        const p = pointAt(t);
        addCoin(p.x, p.y);
      }
    }
    // 移動管道的開口會移動、光環管中央已有霓虹光環，不重疊放固定金幣
    if (pipe.kind !== 'moving' && pipe.kind !== 'ring' && Math.random() < CONFIG.gapCoinChance) addCoin(pipe.x + CONFIG.pipeWidth / 2, c2);
  }

  function addCoin(x, y) {
    coins.push({ x, y, phase: rand(0, Math.PI * 2), pulled: false });
  }

  function resetEffects() {
    effects.shield = false;
    effects.magnet = 0;
    effects.slow = 0;
    effects.double = 0;
    effects.dash = 0;
    effects.giant = 0;
    effects.tiny = 0;
    effects.invuln = 0;
    game.worldScale = 1;
    game.shake = 0;
    game.shockwave = null;
    ghost.scale = 1;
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
    const activeBtn = document.querySelector(`#scene-picker [data-scene="${idx}"]`);
    if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
      try {
        activeBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      } catch {
        /* 舊版瀏覽器忽略 */
      }
    }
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

  function triggerBomb(x, y) {
    game.shake = Math.max(game.shake, 0.36);
    game.shockwave = { x, y, t: 0 };
    let cleared = 0;
    let gainedScore = 0;
    // 爆破前方與畫面上所有敵人
    for (const e of enemies) {
      if (!e.dead && e.x > -20 && e.x < gameW + 240) {
        e.dead = true;
        cleared += 1;
        burst(e.cx, e.y, '#ff922b', 16, 250);
      }
    }
    // 爆破幽靈前方（含身邊）畫面上所有障礙物（一般水管、移動管、尖刺、水晶管、雷射等全部炸飛！）
    for (const p of pipes) {
      if (!p.smashed && p.x + CONFIG.pipeWidth > ghost.x - 36 && p.x < gameW + 200) {
        p.smashed = true;
        p.laserBroken = true;
        p.laserState = 'off';
        cleared += 1;
        if (!p.passed) {
          p.passed = true;
          const basePts = p.kind === 'gold' ? 2 : 1;
          gainedScore += effects.double > 0 ? basePts * 2 : basePts;
          if (p.kind === 'gold') grantBonusCoins(3, p.x + CONFIG.pipeWidth / 2, p.center);
        }
        const bx = p.x + CONFIG.pipeWidth / 2;
        const pal = getPipePalette(p);
        const topEdge = clamp(p.center - p.gap / 2, 40, GROUND_Y - 40);
        const botEdge = clamp(p.center + p.gap / 2, 40, GROUND_Y - 40);
        for (const ey of [topEdge * 0.5, (botEdge + GROUND_Y) * 0.5]) {
          for (let i = 0; i < 8; i++) {
            addParticle({
              x: bx + rand(-24, 24),
              y: ey + rand(-40, 40),
              vx: rand(-140, 280),
              vy: rand(-240, 120),
              gravity: 540,
              life: rand(0.45, 0.85),
              size: rand(4, 8),
              color: i % 3 === 0 ? '#ffd43b' : i % 2 === 0 ? pal.light : '#ff6b35',
            });
          }
        }
      }
    }
    if (gainedScore > 0) {
      game.score += gainedScore;
      updateScoreUI();
      checkAchievements();
    }
    sfx.bomb();
    return { cleared, gainedScore };
  }

  function grantBonusCoins(amount, x, y) {
    game.runCoins += amount;
    save.coins += amount;
    save.stats.totalCoins += amount;
    persist.coins();
    persist.stats();
    updateScoreUI();
    const flies = Math.min(10, amount);
    for (let i = 0; i < flies && hudFx.flyCoins.length < 16; i++) {
      hudFx.flyCoins.push({ sx: x + rand(-18, 18), sy: y + rand(-18, 18), t: -i * 0.03 });
    }
    burst(x, y, '#ffd43b', 18, 240);
    sfx.buy();
  }

  function applyPowerupEffect(type, x, y, fromMystery) {
    const def = POWERUPS[type];
    const prefix = fromMystery ? '寶箱：' : '';
    if (type === 'shield') {
      effects.shield = true;
      floatText(x, y - 20, `${prefix}${def.name}！`, def.color, 24);
      sfx.powerup();
    } else if (type === 'bomb') {
      const { cleared, gainedScore } = triggerBomb(x, y);
      const label =
        gainedScore > 0
          ? `${prefix}全爆破 +${gainedScore}！`
          : cleared > 0
            ? `${prefix}爆破清場 ×${cleared}！`
            : `${prefix}轟炸清場！`;
      floatText(x, y - 20, label, '#ff922b', 24);
    } else if (type === 'dash') {
      effects.dash = def.duration;
      floatText(x, y - 20, `${prefix}衝刺！`, def.color, 24);
      sfx.dash();
    } else if (type === 'giant') {
      effects.giant = def.duration;
      effects.tiny = 0; // 巨大化與縮小互斥，後取得的覆蓋前者
      floatText(x, y - 20, `${prefix}巨大化！`, def.color, 24);
      sfx.powerup();
    } else if (type === 'tiny') {
      effects.tiny = def.duration;
      effects.giant = 0;
      floatText(x, y - 20, `${prefix}縮小！`, def.color, 24);
      sfx.powerup();
    } else {
      effects[type] = def.duration; // 重複取得時重新計時，不會疊加出錯
      floatText(x, y - 20, `${prefix}${def.name}！`, def.color, 24);
      sfx.powerup();
    }
    burst(x, y, def.color, 14, 220);
  }

  function activatePowerup(type, x, y) {
    const def = POWERUPS[type];
    game.powerupsUsed += 1;
    save.stats.totalPowerups += 1;
    persist.stats();
    if (type === 'mystery') {
      burst(x, y, def.color, 14, 220);
      // 神秘寶箱：25% 開出大量金幣大禮包，75% 隨機開出一種強效道具
      if (Math.random() < 0.25) {
        const bonus = Math.floor(rand(8, 15));
        grantBonusCoins(bonus, x, y);
        floatText(x, y - 22, `寶箱 +${bonus} 金幣！`, '#ffd43b', 24);
      } else {
        const pool = ['dash', 'giant', 'shield', 'magnet', 'double', 'tiny', 'slow', 'bomb'].filter((t) => {
          if (t === 'shield' && effects.shield) return false;
          if (t === 'dash' && effects.dash > 1) return false;
          return true;
        });
        const rolled = pool[Math.floor(Math.random() * pool.length)] || 'double';
        applyPowerupEffect(rolled, x, y, true);
      }
    } else {
      applyPowerupEffect(type, x, y, false);
    }
    checkAchievements();
  }

  function smashPipe(p) {
    p.smashed = true;
    const basePass = p.kind === 'gold' ? 2 : 1;
    let pts = 1;
    if (!p.passed) {
      p.passed = true;
      pts += effects.double > 0 ? basePass * 2 : basePass;
      if (p.kind === 'gold') grantBonusCoins(3, p.x + CONFIG.pipeWidth / 2, clamp(ghost.y, 60, GROUND_Y - 60));
    } else if (effects.double > 0) {
      pts = 2;
    }
    game.score += pts;
    game.shake = Math.max(game.shake, 0.22);
    updateScoreUI();
    checkAchievements();
    const cx = p.x + CONFIG.pipeWidth / 2;
    const cy = clamp(ghost.y, 60, GROUND_Y - 60);
    const pal = getPipePalette(p);
    for (let i = 0; i < 18; i++) {
      addParticle({
        x: cx + rand(-22, 22),
        y: cy + rand(-70, 70),
        vx: rand(60, 320),
        vy: rand(-240, 140),
        gravity: 560,
        life: rand(0.45, 0.8),
        size: rand(4, 8),
        color: i % 3 === 0 ? '#fff3bf' : i % 2 === 0 ? pal.light : pal.dark,
      });
    }
    floatText(cx, cy - 28, `撞碎 +${pts}！`, '#ff922b', 24);
    sfx.smash();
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
    effects.tiny = Math.max(0, effects.tiny - dt);
    if (effects.dash > 0) {
      effects.dash = Math.max(0, effects.dash - dt);
      if (effects.dash === 0) {
        // 衝刺結束後給 1.5 秒無敵緩衝；若剛好貼在地面上則輕微彈起避免落地判定
        effects.invuln = Math.max(effects.invuln, CONFIG.dashExitInvuln);
        if (ghost.y + ghostHitRadius() >= GROUND_Y - 6) {
          ghost.vy = CONFIG.flapVelocity * 0.75;
        }
      }
    }
    if (effects.giant > 0) {
      effects.giant = Math.max(0, effects.giant - dt);
      if (effects.giant === 0) {
        effects.invuln = Math.max(effects.invuln, CONFIG.invulnTime);
      }
    }
    effects.invuln = Math.max(0, effects.invuln - dt);
    game.shake = Math.max(0, game.shake - dt);
    if (game.shockwave) {
      game.shockwave.t += dt / 0.45;
      if (game.shockwave.t >= 1) game.shockwave = null;
    }

    const targetScale = effects.giant > 0 ? CONFIG.giantScale : effects.tiny > 0 ? CONFIG.tinyScale : 1;
    ghost.scale += (targetScale - ghost.scale) * Math.min(1, dt * 10);

    const target = effects.dash > 0 ? CONFIG.dashFactor : effects.slow > 0 ? CONFIG.slowFactor : 1;
    const stepScale = dt * (effects.dash > 0 || game.worldScale > 1 ? 5 : 2);
    if (game.worldScale < target) game.worldScale = Math.min(target, game.worldScale + stepScale);
    else if (game.worldScale > target) game.worldScale = Math.max(target, game.worldScale - stepScale);
  }

  function updatePickups(dt, speed) {
    const pickupR = Math.max(CONFIG.hitRadius, ghostHitRadius()) + (effects.dash > 0 ? 10 : 0);
    const reach = pickupR + CONFIG.coinRadius;
    const pullRadius = effects.magnet > 0 ? CONFIG.magnetRadius : effects.dash > 0 ? 115 : 0;
    for (const c of coins) {
      c.x -= speed * dt;
      const dx = ghost.x - c.x;
      const dy = ghost.y - c.y;
      const d = Math.hypot(dx, dy);
      if (pullRadius > 0 && d < pullRadius && d > 0) {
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

    const preach = pickupR + CONFIG.powerupRadius;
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
    const cloudSpan = Math.max(AMBIENT_SPAN, gameW);
    for (const c of clouds) {
      c.x -= speed * c.speed * dt;
      if (c.x + c.w < -10) {
        c.x = cloudSpan + rand(10, 120);
        c.y = c.speed < 0.2 ? rand(18, 175) : rand(45, 255);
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

  // 障礙物自身的動畫（減速時變慢，衝刺時維持正常頻率）
  function updateObstacle(p, dt) {
    if (p.smashed) return;
    p.t = (p.t || 0) + dt * Math.min(1, game.worldScale);
    if (p.kind === 'moving') {
      p.center = p.baseCenter + Math.sin(p.t * CONFIG.movingSpeed + p.phase) * p.amp;
    } else if (p.kind === 'crystal') {
      p.gap = (p.baseGap || p.gap) + Math.sin(p.t * CONFIG.crystalSpeed + p.phase) * CONFIG.crystalAmp;
    } else if (p.kind === 'ring') {
      if (p.ringTaken && p.ringPop < 1) p.ringPop = Math.min(1, p.ringPop + dt * 3.2);
    } else if (p.kind === 'laser') {
      if (p.laserBroken) {
        p.laserState = 'off';
        return;
      }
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
      e.t += dt * Math.min(1, game.worldScale);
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
    const r = ghostHitRadius();
    // 衝刺時維持與平常完全相同的重力下落與點擊跳躍手感
    ghost.vy = Math.min(ghost.vy + CONFIG.gravity * dt, CONFIG.maxFallSpeed);
    ghost.y += ghost.vy * dt;
    if (effects.dash > 0 && Math.random() < dt * 45) {
      addParticle({
        x: ghost.x - r * 0.9,
        y: ghost.y + rand(-r * 0.7, r * 0.7),
        vx: rand(-260, -140),
        vy: rand(-25, 25),
        life: rand(0.18, 0.32),
        size: rand(3, 6),
        color: Math.random() < 0.5 ? '#38d9a9' : '#fff3bf',
      });
    }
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
    if (p.smashed || p.laserBroken) return false;
    const r = ghostHitRadius();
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

  function findPipeHit() {
    return pipes.find(hitsObstacle) || null;
  }

  function findEnemyHit() {
    const reach = ghostHitRadius() + CONFIG.enemyRadius - 2 + (effects.dash > 0 ? 10 : 0);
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
      // 霓虹光環水管：從開口中央能量環穿過時觸發炫彩加分
      if (p.kind === 'ring' && !p.smashed && !p.ringTaken) {
        const bx = p.x + CONFIG.pipeWidth / 2;
        if (Math.abs(ghost.x - bx) < 26 && Math.abs(ghost.y - p.center) < CONFIG.ringRadius + ghostHitRadius() * 0.4) {
          p.ringTaken = true;
          const bonus = effects.double > 0 ? 4 : 2;
          game.score += bonus;
          effects.invuln = Math.max(effects.invuln, 0.65);
          for (const col of ['#4de8ff', '#ff5ec8', '#ffd43b', '#69db7c']) burst(bx, p.center, col, 6, 210);
          floatText(bx, p.center - 28, `穿環 +${bonus}！`, '#4de8ff', 24);
          sfx.ring();
          updateScoreUI();
          checkAchievements();
        }
      }
      if (!p.passed && p.x + CONFIG.pipeWidth < ghost.x - ghostHitRadius()) {
        p.passed = true;
        if (p.kind === 'gold') {
          const points = effects.double > 0 ? 4 : 2;
          game.score += points;
          grantBonusCoins(3, ghost.x, ghost.y);
          floatText(ghost.x, ghost.y - 36, `黃金管 +${points}分 +3幣！`, '#ffd43b', 22);
        } else {
          const points = effects.double > 0 ? 2 : 1;
          game.score += points;
          if (points > 1) floatText(ghost.x, ghost.y - 34, '+2', '#f59f00', 22);
        }
        updateScoreUI();
        checkAchievements();
      }
    }
    pipes = pipes.filter((p) => p.x + CONFIG.pipeWidth + CONFIG.capOverhang > 0);

    const sceneIdx = sceneIndexFor(game.score);
    if (sceneIdx !== scene.cur) setScene(sceneIdx);

    const spacing = spacingFor(game.score);
    let last = pipes[pipes.length - 1];
    if (!last) {
      spawnPipe(game.runTime < 0.08 ? Math.min(gameW + 120, ghost.x + 700) : gameW + 120);
      last = pipes[pipes.length - 1];
    }
    while (last && last.x <= gameW - 60) {
      spawnPipe(last.x + spacing);
      last = pipes[pipes.length - 1];
    }

    updatePickups(dt, speed);
    updateEnemies(dt, speed);
    updateBackground(dt, speed);

    const hitR = ghostHitRadius();
    if (ghost.y + hitR >= GROUND_Y) {
      ghost.y = GROUND_Y - hitR;
      if (effects.dash > 0) {
        // 衝刺無敵期間沒按會自然落到地面滑行（不自動亂跳、也不會摔死），一按就照常起跳
        ghost.vy = 0;
      } else if (effects.giant > 0) {
        ghost.vy = CONFIG.flapVelocity * 0.85;
        game.shake = Math.max(game.shake, 0.14);
        burst(ghost.x, GROUND_Y, '#ffd43b', 8, 140);
      } else if (effects.invuln > 0 || effects.shield) {
        // 護盾也能抵擋一次落地，並把幽靈彈回空中
        if (effects.invuln <= 0) breakShield();
        ghost.vy = CONFIG.flapVelocity * 0.9;
      } else {
        die();
        return;
      }
    }
    const hitPipe = findPipeHit();
    if (hitPipe && effects.dash <= 0) {
      if (effects.giant > 0) {
        smashPipe(hitPipe);
      } else if (effects.invuln > 0) {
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
    if (enemy) {
      if (effects.dash > 0 || effects.giant > 0) {
        destroyEnemy(enemy);
        if (effects.giant > 0) {
          const pts = effects.double > 0 ? 2 : 1;
          game.score += pts;
          game.shake = Math.max(game.shake, 0.16);
          floatText(enemy.cx, enemy.y - 42, `+${pts}`, '#ff922b', 22);
          updateScoreUI();
          checkAchievements();
        }
      } else if (effects.invuln <= 0) {
        if (effects.shield) {
          breakShield();
          destroyEnemy(enemy); // 護盾會擊退敵人
        } else {
          die();
        }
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
  const skyWaterfalls = []; // 天空之城瀑布座標，用於繪製動態流洩水花
  const dayWindmills = []; // 白天草原風車座標，用於繪製動態旋轉葉片
  const nightCampfires = []; // 夜晚森林營火座標，用於繪製躍動火光與火星
  const nightOwls = []; // 夜晚森林樹枝貓頭鷹座標，用於繪製眨眼金瞳
  const spaceDishes = []; // 太空月面基地雷達天線座標，用於繪製閃爍信標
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
    const colors = [
      'rgba(151, 71, 255, 0.34)',
      'rgba(34, 211, 238, 0.24)',
      'rgba(255, 79, 216, 0.25)',
      'rgba(255, 196, 92, 0.16)',
      'rgba(92, 124, 250, 0.28)',
    ];
    // 特別加強畫面上半部與中段的絢麗星雲團塊
    for (let i = 0; i < 14; i++) {
      const x = (i / 14) * TILE + (rnd() - 0.5) * 90;
      const y = i < 9 ? 25 + rnd() * (h * 0.48) : h * 0.45 + rnd() * (h * 0.42);
      const r = 110 + rnd() * 175;
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, colors[i % colors.length]);
      g.addColorStop(0.55, colors[(i + 2) % colors.length].replace(/0\.\d+\)/, '0.10)'));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // 斜向銀河星塵光帶（橫跨畫面上方至中段）
    c.save();
    for (const [cx, cy, rx, ry, ang, col] of [
      [230, 105, 210, 44, -0.22, 'rgba(116, 242, 255, 0.12)'],
      [690, 125, 235, 48, 0.18, 'rgba(255, 133, 228, 0.13)'],
    ]) {
      c.save();
      c.translate(cx, cy);
      c.rotate(ang);
      const rg = c.createRadialGradient(0, 0, 8, 0, 0, rx);
      rg.addColorStop(0, col);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = rg;
      c.scale(1, ry / rx);
      c.beginPath();
      c.arc(0, 0, rx, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
    c.restore();
    // 璀璨十字星芒亮星（集中點綴於上空與星雲核心）
    const starCols = ['#fff9db', '#74f2ff', '#ff9ebb', '#e5dbff'];
    for (let i = 0; i < 22; i++) {
      const sx = rnd() * TILE;
      const sy = 16 + rnd() * (h * 0.68);
      const sr = 4 + rnd() * 5.5;
      const col = starCols[i % starCols.length];
      c.fillStyle = col;
      c.globalAlpha = 0.72;
      c.fillRect(sx - sr, sy - 0.7, sr * 2, 1.4);
      c.fillRect(sx - 0.7, sy - sr, 1.4, sr * 2);
      c.globalAlpha = 0.95;
      c.beginPath();
      c.arc(sx, sy, 1.8, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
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
      // 山頂亮面（僅套用在山體像素上，避免在夜空或太空畫出半透明橫帶）
      c.save();
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = 'rgba(255, 255, 255, 0.08)';
      c.fillRect(0, 0, TILE, h * 0.18);
      c.restore();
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

  // 太空：立體隕石與晶礦小行星帶（涵蓋上空至中景）
  function paintAsteroids(c, rnd, h) {
    for (let i = 0; i < 30; i++) {
      const x = (i / 30) * TILE + rnd() * 26;
      const y = 18 + rnd() * (h - 36);
      const r = 4 + rnd() * 9.5;
      const pts = [];
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const rr = r * (0.72 + rnd() * 0.36);
        pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
      }
      c.fillStyle = rnd() < 0.5 ? '#3d3759' : '#4f496e';
      c.beginPath();
      pts.forEach(([px, py], idx) => (idx === 0 ? c.moveTo(px, py) : c.lineTo(px, py)));
      c.closePath();
      c.fill();
      // 左上受光岩面
      c.fillStyle = 'rgba(215, 210, 245, 0.24)';
      c.beginPath();
      c.moveTo(x, y);
      for (let k = 4; k <= 7; k++) c.lineTo(pts[k][0], pts[k][1]);
      c.closePath();
      c.fill();
      // 小隕石坑與偶發能量晶石閃光
      if (r > 6.5) {
        c.fillStyle = 'rgba(18, 14, 34, 0.48)';
        c.beginPath();
        c.arc(x + r * 0.18, y + r * 0.15, r * 0.24, 0, Math.PI * 2);
        c.arc(x - r * 0.25, y - r * 0.1, r * 0.15, 0, Math.PI * 2);
        c.fill();
        if (i % 4 === 0) {
          c.fillStyle = i % 8 === 0 ? '#4de8ff' : '#e599f7';
          c.fillRect(Math.round(x - r * 0.15), Math.round(y - r * 0.32), 2.5, 2.5);
        }
      }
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
    dayWindmills.length = 0;
    nightCampfires.length = 0;
    nightOwls.length = 0;
    spaceDishes.length = 0;

    // 共用：立體多層蓬鬆雲團與高空彩色熱氣球繪製輔助
    const paintFluffyCluster = (c, cx, cy, rx, ry, under, mid, topCol) => {
      const rBase = ry * 0.62 + rx * 0.17;
      const puffs = [
        [-0.54, 0.16, 0.56],
        [-0.3, -0.05, 0.74],
        [-0.02, -0.22, 0.88],
        [0.27, -0.06, 0.72],
        [0.52, 0.15, 0.55],
        [-0.18, 0.18, 0.66],
        [0.18, 0.18, 0.66],
      ];
      c.fillStyle = under;
      c.beginPath();
      c.ellipse(cx, cy + ry * 0.24, rx * 0.74, ry * 0.44, 0, 0, Math.PI * 2);
      for (const [px, py, pr] of puffs) {
        const rr = pr * rBase;
        const ox = cx + px * rx;
        const oy = cy + py * ry + ry * 0.16;
        c.moveTo(ox + rr, oy);
        c.arc(ox, oy, rr, 0, Math.PI * 2);
      }
      c.fill();

      c.fillStyle = mid;
      c.beginPath();
      c.ellipse(cx, cy + ry * 0.12, rx * 0.68, ry * 0.4, 0, 0, Math.PI * 2);
      for (const [px, py, pr] of puffs) {
        const rr = pr * rBase * 0.94;
        const ox = cx + px * rx;
        const oy = cy + py * ry + ry * 0.03;
        c.moveTo(ox + rr, oy);
        c.arc(ox, oy, rr, 0, Math.PI * 2);
      }
      c.fill();

      c.fillStyle = topCol;
      c.beginPath();
      for (const [px, py, pr] of puffs.slice(0, 5)) {
        const rr = pr * rBase * 0.8;
        const ox = cx + px * rx - rx * 0.02;
        const oy = cy + py * ry - ry * 0.08;
        c.moveTo(ox + rr, oy);
        c.arc(ox, oy, rr, 0, Math.PI * 2);
      }
      c.fill();
    };

    const paintBalloon = (c, bx, by, sc, baseCol, stripeCol, bandCol = '#ffd166', basketCol = '#9c6644') => {
      c.save();
      c.translate(bx, by);
      c.scale(sc, sc);
      c.fillStyle = baseCol;
      c.beginPath();
      c.arc(0, 0, 15, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = stripeCol;
      c.beginPath();
      c.ellipse(0, 0, 7.5, 15, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = bandCol;
      c.fillRect(-14.5, -2, 29, 3);
      c.strokeStyle = 'rgba(255, 255, 255, 0.7)';
      c.lineWidth = 1.1;
      c.beginPath();
      c.moveTo(-6, 13);
      c.lineTo(-4, 20);
      c.moveTo(6, 13);
      c.lineTo(4, 20);
      c.stroke();
      c.fillStyle = basketCol;
      c.fillRect(-5.5, 20, 11, 5.5);
      c.restore();
    };

    // 1. 白天草原：新增高空蓬鬆雲帶與遠方彩色熱氣球層，填補上半部天空
    layers.daySky = makeLayer(210, 10, (c) => {
      for (const [ux, uy, rx, ry] of [
        [95, 54, 68, 25],
        [335, 38, 78, 28],
        [585, 62, 72, 26],
        [835, 44, 66, 24],
        [215, 132, 56, 21],
        [715, 138, 62, 22],
      ]) {
        paintFluffyCluster(c, ux, uy, rx, ry, 'rgba(130, 195, 235, 0.55)', 'rgba(232, 248, 255, 0.85)', 'rgba(255, 255, 255, 0.94)');
      }
      // 遠空悠閒飄浮的彩色熱氣球群
      paintBalloon(c, 185, 76, 0.86, '#fff9db', '#ff6b6b');
      paintBalloon(c, 485, 96, 0.7, '#e3fafc', '#339af0');
      paintBalloon(c, 770, 82, 0.92, '#fff9db', '#51cf66');
    });

    layers.dayMountains = makeLayer(240, 13, (c, rnd, h) => {
      paintMountains('#89bbd9', '#b8deee', 5, 135, 220)(c, rnd, h);
      // 遠山皚皚白雪峰頂點綴
      const peaks = 5;
      const r2 = mulberry32(13);
      let x = -20;
      c.fillStyle = 'rgba(255, 255, 255, 0.72)';
      while (x < TILE + 20) {
        const w = TILE / peaks;
        const ph = 135 + r2() * 85;
        r2();
        r2();
        const px = x + w * 0.5;
        const py = h - ph;
        c.beginPath();
        c.moveTo(px, py);
        c.lineTo(px - w * 0.16, py + ph * 0.24);
        c.lineTo(px - w * 0.04, py + ph * 0.19);
        c.lineTo(px + w * 0.06, py + ph * 0.25);
        c.lineTo(px + w * 0.17, py + ph * 0.23);
        c.closePath();
        c.fill();
        x += w;
      }
    });
    layers.dayTufts = makeLayer(36, 14, paintTufts('#4e9a3c', ['#ff8fab', '#ffd43b', '#ffffff', '#b197fc']));

    // 2. 夜晚森林（夢幻螢光月夜豪華版）：上空星座連線與銀邊夜雲 + 月光雪嶺瞭望塔 + 湖畔暖光木屋 + 老橡樹貓頭鷹、露營帳篷營火與梅花鹿 + 螢光蘑菇蕨叢
    layers.nightSky = makeLayer(215, 20, (c) => {
      // 上空星座幾何淡銀連線與亮星（大熊座／仙后座風格星圖）
      const constellations = [
        [[75, 48], [118, 38], [154, 52], [188, 68], [184, 102], [228, 106], [234, 72], [188, 68]],
        [[515, 42], [548, 72], [582, 54], [616, 80], [652, 48]],
        [[780, 62], [822, 44], [860, 68], [824, 96], [780, 62]],
      ];
      c.strokeStyle = 'rgba(165, 216, 255, 0.22)';
      c.lineWidth = 1.2;
      for (const pts of constellations) {
        c.beginPath();
        pts.forEach(([sx, sy], idx) => (idx === 0 ? c.moveTo(sx, sy) : c.lineTo(sx, sy)));
        c.stroke();
        for (const [sx, sy] of pts) {
          c.fillStyle = 'rgba(255, 249, 219, 0.85)';
          c.fillRect(sx - 3.5, sy - 0.6, 7, 1.2);
          c.fillRect(sx - 0.6, sy - 3.5, 1.2, 7);
          c.beginPath();
          c.arc(sx, sy, 1.8, 0, Math.PI * 2);
          c.fill();
        }
      }
      // 月光映照的銀藍夜雲帶（分布於畫面上半部）
      for (const [ux, uy, rx, ry] of [
        [140, 124, 76, 24],
        [405, 86, 86, 27],
        [690, 134, 78, 24],
        [895, 96, 64, 21],
      ]) {
        paintFluffyCluster(
          c,
          ux,
          uy,
          rx,
          ry,
          'rgba(10, 22, 54, 0.68)',
          'rgba(30, 58, 108, 0.72)',
          'rgba(195, 225, 255, 0.42)'
        );
      }
    });

    layers.nightMountains = makeLayer(270, 23, (c, rnd, h) => {
      paintMountains('#1f315c', '#2c4878', 4, 150, 238)(c, rnd, h);
      // 月光銀藍山稜積雪與山頂古老觀星瞭望塔
      const r2 = mulberry32(23);
      let x = -20;
      const peaks = 4;
      c.fillStyle = 'rgba(186, 220, 255, 0.28)';
      let towerPeak = null;
      let idx = 0;
      while (x < TILE + 20) {
        const w = TILE / peaks;
        const ph = 150 + r2() * 88;
        r2();
        r2();
        const px = x + w * 0.5;
        const py = h - ph;
        c.beginPath();
        c.moveTo(px, py);
        c.lineTo(px + w * 0.18, py + ph * 0.26);
        c.lineTo(px + w * 0.04, py + ph * 0.2);
        c.lineTo(px - w * 0.08, py + ph * 0.24);
        c.closePath();
        c.fill();
        if (idx === 1) towerPeak = [px, py];
        x += w;
        idx++;
      }
      if (towerPeak) {
        const [tx, ty] = towerPeak;
        c.fillStyle = '#142242';
        c.fillRect(tx - 8, ty - 22, 16, 26);
        c.beginPath();
        c.arc(tx, ty - 22, 9, Math.PI, 0);
        c.fill();
        c.fillStyle = '#ffd166';
        c.fillRect(tx - 3, ty - 18, 6, 7);
      }
    });

    layers.nightFar = makeLayer(255, 21, (c, rnd, h) => {
      paintForest('#1c395e', 26, 125, 215)(c, rnd, h);
      // 中景月光高地山坡平台（托高湖泊與木屋，不被近景樹叢遮擋）
      c.fillStyle = '#152c4a';
      c.fillRect(0, h - 56, TILE, 56);
      // 森林靜謐月光湖泊與銀金波光倒影
      for (const [lx, lw] of [[240, 175], [735, 190]]) {
        const ly = h - 48;
        const lg = c.createLinearGradient(0, ly - 16, 0, ly + 16);
        lg.addColorStop(0, '#2b5c94');
        lg.addColorStop(1, '#132a4a');
        c.fillStyle = lg;
        c.beginPath();
        c.ellipse(lx, ly, lw * 0.5, 15, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = 'rgba(255, 249, 219, 0.48)';
        for (let i = 0; i < 5; i++) {
          const rw = 38 - i * 6;
          c.fillRect(lx - rw * 0.5 + (i % 2) * 5, ly - 9 + i * 4, rw, 2);
        }
      }
      // 湖畔溫馨森林小木屋（透出暖橘燈光與裊裊銀煙）
      for (const cx of [115, 575]) {
        const by = h - 50;
        c.fillStyle = '#33221d';
        c.fillRect(cx - 25, by - 28, 50, 28);
        c.fillStyle = '#1d3557';
        c.beginPath();
        c.moveTo(cx - 32, by - 26);
        c.lineTo(cx, by - 49);
        c.lineTo(cx + 32, by - 26);
        c.closePath();
        c.fill();
        c.fillStyle = '#415a77';
        c.fillRect(cx + 10, by - 48, 7, 15);
        c.fillStyle = 'rgba(210, 232, 255, 0.34)';
        for (let s = 0; s < 3; s++) {
          c.beginPath();
          c.arc(cx + 14 + s * 5, by - 54 - s * 8, 4 + s * 1.6, 0, Math.PI * 2);
          c.fill();
        }
        // 暖光窗格與門廊柔暈
        const wg = c.createRadialGradient(cx, by - 15, 3, cx, by - 15, 38);
        wg.addColorStop(0, 'rgba(255, 200, 87, 0.52)');
        wg.addColorStop(1, 'rgba(255, 200, 87, 0)');
        c.fillStyle = wg;
        c.fillRect(cx - 38, by - 46, 76, 52);
        c.fillStyle = '#ffd166';
        c.fillRect(cx - 16, by - 20, 11, 11);
        c.fillRect(cx + 5, by - 20, 11, 11);
        c.fillStyle = '#fff9db';
        c.fillRect(cx - 13.5, by - 17.5, 4, 4);
        c.fillRect(cx + 7.5, by - 17.5, 4, 4);
      }
    });

    layers.nightNear = makeLayer(205, 22, (c, rnd, h, primary) => {
      // 交錯近景松林（留出林間空地給遠景湖畔木屋、近景露營營火與梅花鹿）
      c.fillStyle = '#0d203b';
      for (let i = 0; i < 16; i++) {
        const tx = (i / 16) * TILE + rnd() * 18;
        if (
          Math.abs(tx - 115) < 44 ||
          Math.abs(tx - 310) < 62 ||
          Math.abs(tx - 575) < 44 ||
          Math.abs(tx - 775) < 56
        ) {
          continue;
        }
        const th = 90 + rnd() * 72;
        pine(c, tx, h, th * 0.52, th);
      }
      c.fillRect(-10, h - 8, TILE + 20, 8);

      // 盤根古老大橡樹與枝頭棲息的貓頭鷹
      for (const ox of [185, 655]) {
        const by = h - 6;
        c.fillStyle = '#09172b';
        c.fillRect(ox - 10, by - 96, 20, 96);
        c.strokeStyle = '#09172b';
        c.lineWidth = 8;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(ox, by - 78);
        c.quadraticCurveTo(ox + 22, by - 88, ox + 42, by - 84);
        c.moveTo(ox - 2, by - 88);
        c.quadraticCurveTo(ox - 24, by - 102, ox - 40, by - 98);
        c.stroke();
        // 濃密月夜樹冠
        c.fillStyle = '#0f2747';
        for (const [dx, dy, r] of [[0, -124, 36], [-28, -110, 26], [28, -108, 25], [-12, -138, 24], [16, -134, 24]]) {
          c.beginPath();
          c.arc(ox + dx, by + dy, r, 0, Math.PI * 2);
          c.fill();
        }
        // 枝頭圓滾滾貓頭鷹剪影
        const owlX = ox + 30;
        const owlY = by - 93;
        c.fillStyle = '#182f52';
        c.beginPath();
        c.ellipse(owlX, owlY, 6.5, 8.5, 0, 0, Math.PI * 2);
        c.moveTo(owlX - 6, owlY - 5);
        c.lineTo(owlX - 7, owlY - 11);
        c.lineTo(owlX - 2, owlY - 7);
        c.moveTo(owlX + 6, owlY - 5);
        c.lineTo(owlX + 7, owlY - 11);
        c.lineTo(owlX + 2, owlY - 7);
        c.fill();
        if (primary) nightOwls.push({ x: owlX, y: owlY - 3 });
      }

      // 林間空地：發光三角露營帳篷、木樁座與石圈營火（火焰於 drawNightScene 即時躍動）
      const campX = 310;
      const campY = h - 7;
      const tg = c.createRadialGradient(campX - 24, campY - 16, 4, campX - 24, campY - 16, 46);
      tg.addColorStop(0, 'rgba(255, 184, 77, 0.45)');
      tg.addColorStop(1, 'rgba(255, 146, 43, 0)');
      c.fillStyle = tg;
      c.fillRect(campX - 70, campY - 56, 96, 58);
      c.fillStyle = '#2b5876';
      c.beginPath();
      c.moveTo(campX - 52, campY);
      c.lineTo(campX - 26, campY - 38);
      c.lineTo(campX, campY);
      c.closePath();
      c.fill();
      c.fillStyle = '#ffd166';
      c.beginPath();
      c.moveTo(campX - 34, campY);
      c.lineTo(campX - 26, campY - 24);
      c.lineTo(campX - 18, campY);
      c.closePath();
      c.fill();
      // 營火石頭圈與柴薪
      const fx = campX + 24;
      c.fillStyle = '#495057';
      for (const dx of [-9, -4, 1, 6, 10]) {
        c.beginPath();
        c.arc(fx + dx, campY - 2, 3.2, 0, Math.PI * 2);
        c.fill();
      }
      if (primary) nightCampfires.push({ x: fx, y: campY - 4 });

      // 寧靜林間空地：優雅雄鹿剪影（含分岔鹿角）與步道小吊燈
      const dx = 775;
      const dy = h - 7;
      c.fillStyle = '#09182e';
      c.beginPath();
      c.ellipse(dx, dy - 20, 14, 7.5, 0, 0, Math.PI * 2);
      c.fill();
      for (const lx of [-10, -5, 5, 10]) c.fillRect(dx + lx, dy - 15, 2.4, 15);
      c.beginPath();
      c.moveTo(dx - 9, dy - 22);
      c.lineTo(dx - 16, dy - 38);
      c.lineTo(dx - 10, dy - 38);
      c.lineTo(dx - 4, dy - 22);
      c.fill();
      c.beginPath();
      c.ellipse(dx - 16, dy - 39, 6, 3.8, -0.2, 0, Math.PI * 2);
      c.fill();
      // 鹿角
      c.strokeStyle = '#09182e';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(dx - 14, dy - 42);
      c.lineTo(dx - 18, dy - 54);
      c.moveTo(dx - 16, dy - 48);
      c.lineTo(dx - 22, dy - 51);
      c.moveTo(dx - 12, dy - 42);
      c.lineTo(dx - 9, dy - 53);
      c.moveTo(dx - 10, dy - 48);
      c.lineTo(dx - 5, dy - 50);
      c.stroke();

      // 森林木柱小吊燈
      for (const lx of [470, 880]) {
        c.fillStyle = '#09172b';
        c.fillRect(lx - 2, h - 62, 4, 56);
        c.fillRect(lx - 2, h - 62, 14, 3);
        const lg = c.createRadialGradient(lx + 11, h - 52, 2, lx + 11, h - 52, 22);
        lg.addColorStop(0, 'rgba(99, 230, 190, 0.55)');
        lg.addColorStop(1, 'rgba(99, 230, 190, 0)');
        c.fillStyle = lg;
        c.fillRect(lx - 11, h - 74, 44, 44);
        c.fillStyle = '#63e6be';
        c.fillRect(lx + 8, h - 56, 6, 8);
        c.fillStyle = '#e6fcf5';
        c.fillRect(lx + 9.5, h - 54.5, 3, 5);
      }
    });

    layers.nightTufts = makeLayer(52, 24, (c, rnd, h) => {
      paintTufts('#143322', ['#74c0fc', '#b197fc', '#63e6be'])(c, rnd, h);
      // 近景奇幻發光森林蘑菇叢與蕨葉
      const mushCols = [
        ['#38d9a9', 'rgba(56, 217, 169, 0.35)'],
        ['#74c0fc', 'rgba(116, 192, 252, 0.35)'],
        ['#da77f2', 'rgba(218, 119, 242, 0.32)'],
      ];
      for (let mx = 36, i = 0; mx < TILE - 20; mx += 88 + Math.floor(rnd() * 34), i++) {
        const [capCol, glowCol] = mushCols[i % mushCols.length];
        const mg = c.createRadialGradient(mx, h - 10, 2, mx, h - 10, 20);
        mg.addColorStop(0, glowCol);
        mg.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = mg;
        c.fillRect(mx - 20, h - 30, 40, 30);
        for (const [dx, sh, cr] of [[0, 11, 8], [9, 7, 5.2]]) {
          c.fillStyle = '#e6fcf5';
          c.fillRect(mx + dx - 1.5, h - sh, 3, sh);
          c.fillStyle = capCol;
          c.beginPath();
          c.arc(mx + dx, h - sh + 1, cr, Math.PI, 0);
          c.fill();
          c.fillStyle = '#ffffff';
          c.fillRect(mx + dx - cr * 0.45, h - sh - cr * 0.45, 2, 2);
          c.fillRect(mx + dx + cr * 0.2, h - sh - cr * 0.55, 1.8, 1.8);
        }
      }
    });

    // 3. 科技城市：新增上空霓虹映照雲層與賽博飛艇層，讓上半部天空充滿未來立體感
    layers.citySky = makeLayer(210, 30, (c) => {
      for (const [ux, uy, rx, ry, glowCol] of [
        [135, 54, 82, 24, 'rgba(255, 79, 216, 0.38)'],
        [445, 38, 92, 26, 'rgba(34, 211, 238, 0.34)'],
        [755, 62, 86, 25, 'rgba(255, 79, 216, 0.36)'],
      ]) {
        paintFluffyCluster(c, ux, uy, rx, ry, glowCol, 'rgba(42, 16, 78, 0.78)', 'rgba(24, 9, 48, 0.85)');
      }
      // 高空巡航的賽博霓虹飛艇（附全息廣告光板與尾翼）
      for (const [bx, by, sc, neonA, neonB] of [
        [275, 96, 1, '#22d3ee', '#ff4fd8'],
        [815, 118, 0.82, '#ff4fd8', '#ffd166'],
      ]) {
        c.save();
        c.translate(bx, by);
        c.scale(sc, sc);
        c.fillStyle = '#1b1038';
        c.beginPath();
        c.ellipse(0, 0, 44, 15, 0, 0, Math.PI * 2);
        c.fill();
        // 尾翼
        c.beginPath();
        c.moveTo(34, -4);
        c.lineTo(50, -14);
        c.lineTo(46, 0);
        c.lineTo(50, 12);
        c.lineTo(34, 4);
        c.closePath();
        c.fill();
        // 艇身霓虹光帶與全息看板
        c.fillStyle = neonA;
        c.fillRect(-34, -2, 66, 2.5);
        c.strokeStyle = neonB;
        c.lineWidth = 1.6;
        roundRect(c, -20, -9, 36, 12, 3);
        c.stroke();
        c.fillStyle = neonB;
        for (let sx = -15; sx <= 9; sx += 6) c.fillRect(sx, -5, 3.5, 4);
        // 底部吊艙燈
        c.fillStyle = '#120826';
        c.fillRect(-12, 14, 22, 5);
        c.fillStyle = '#ffd166';
        for (let wx = -9; wx <= 6; wx += 5) c.fillRect(wx, 15.5, 3, 2);
        c.restore();
      }
    });
    layers.cityHaze = makeLayer(360, 33, paintFarSkyline('#3a1f70', 'rgba(255, 95, 162, 0.35)'));
    layers.cityFar = makeLayer(320, 31, paintSkyline('#2b1655', ['#4b2c86', '#5a3a9a'], 40, 90, 120, 300, false));
    layers.cityNear = makeLayer(240, 32, paintSkyline('#170a33', ['#ffd166', '#5ce1e6', '#ff8fd8', '#3a2a66'], 60, 120, 90, 220, true));
    citySun = buildCitySun();

    // 4. 太空世界（璀璨星雲艦隊與月面基地豪華版）：全幅星雲十字星芒 + 隕石帶 + 遠方月面環形山脈 + 玻璃生態穹頂基地、深空雷達、探測車與外星能量晶簇
    layers.spaceAsteroids = makeLayer(390, 44, paintAsteroids);
    const farStars = paintStars(210, 0.5, 1.4, ['#ffffff', '#c5d8ff', '#ffd6ff', '#fff3bf']);
    layers.spaceFar = makeLayer(GROUND_Y, 42, (c, rnd, h, primary) => {
      paintNebula(c, mulberry32(41), h);
      farStars(c, rnd, h, primary);
    });
    layers.spaceNear = makeLayer(GROUND_Y, 43, paintStars(75, 1.2, 2.3, ['#ffffff', '#ffe8a3', '#a5d8ff', '#ffafcc']));
    layers.spaceHorizon = makeLayer(150, 45, (c, rnd, h) => {
      // 遠方無大氣月面鋸齒山脈與大型隕石火山口
      paintMountains('#252247', '#171430', 5, 76, 134)(c, rnd, h);
      for (const [cx, cw, ch] of [[190, 74, 24], [545, 92, 30], [840, 68, 22]]) {
        const cy = h - 34;
        c.fillStyle = '#2f2b57';
        c.beginPath();
        c.moveTo(cx - cw * 0.62, cy + ch);
        c.lineTo(cx - cw * 0.42, cy);
        c.lineTo(cx + cw * 0.42, cy);
        c.lineTo(cx + cw * 0.62, cy + ch);
        c.closePath();
        c.fill();
        c.fillStyle = '#141129';
        c.beginPath();
        c.ellipse(cx, cy + 2, cw * 0.38, 6, 0, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = 'rgba(180, 195, 255, 0.32)';
        c.lineWidth = 1.5;
        c.beginPath();
        c.ellipse(cx, cy + 2, cw * 0.4, 6, 0, Math.PI, Math.PI * 2);
        c.stroke();
      }
    });
    layers.spaceBase = makeLayer(120, 46, (c, rnd, h, primary) => {
      paintHills('#3b3d5c', 6, 140, 210, 26, 46)(c, rnd, h);
      c.fillStyle = '#4c5073';
      c.fillRect(-10, h - 18, TILE + 20, 18);

      // (A) 未來感月面透明生態穹頂基地（Geodesic Biodome）與連通艙道
      for (const bx of [210, 710]) {
        const by = h - 16;
        // 連通氣密走廊與副艙
        c.fillStyle = '#adb5bd';
        c.fillRect(bx - 56, by - 14, 112, 12);
        c.fillStyle = '#495057';
        c.fillRect(bx - 56, by - 5, 112, 5);
        c.fillStyle = '#74f2ff';
        for (let wx = bx - 50; wx <= bx + 44; wx += 14) {
          if (Math.abs(wx - bx) < 28) continue;
          c.fillRect(wx, by - 11, 7, 4);
        }
        // 透明發光主穹頂與內部綠植微景
        const dg = c.createRadialGradient(bx, by - 12, 4, bx, by - 12, 38);
        dg.addColorStop(0, 'rgba(116, 242, 255, 0.45)');
        dg.addColorStop(1, 'rgba(77, 171, 247, 0.14)');
        c.fillStyle = dg;
        c.beginPath();
        c.arc(bx, by - 2, 32, Math.PI, 0);
        c.fill();
        // 穹頂內的小綠樹生命圈
        c.fillStyle = '#51cf66';
        c.beginPath();
        c.arc(bx - 8, by - 10, 7, 0, Math.PI * 2);
        c.arc(bx + 7, by - 9, 6, 0, Math.PI * 2);
        c.arc(bx, by - 13, 8, 0, Math.PI * 2);
        c.fill();
        // 穹頂金屬網格骨架與底座
        c.strokeStyle = 'rgba(185, 245, 255, 0.72)';
        c.lineWidth = 1.6;
        c.beginPath();
        c.arc(bx, by - 2, 32, Math.PI, 0);
        c.ellipse(bx, by - 2, 16, 32, 0, Math.PI, 0);
        c.moveTo(bx - 29, by - 14);
        c.lineTo(bx + 29, by - 14);
        c.stroke();
        c.fillStyle = '#dee2e6';
        c.fillRect(bx - 35, by - 6, 70, 6);
      }

      // (B) 深空拋物面雷達通訊天線（附閃爍信標座標）
      for (const dx of [380, 865]) {
        const dy = h - 16;
        c.fillStyle = '#868e96';
        c.beginPath();
        c.moveTo(dx - 9, dy);
        c.lineTo(dx, dy - 26);
        c.lineTo(dx + 9, dy);
        c.closePath();
        c.fill();
        c.save();
        c.translate(dx, dy - 28);
        c.rotate(-0.55);
        c.strokeStyle = '#e9ecef';
        c.lineWidth = 3;
        c.beginPath();
        c.arc(0, 0, 16, Math.PI * 0.15, Math.PI * 0.85);
        c.stroke();
        c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(0, 14);
        c.lineTo(0, -4);
        c.stroke();
        c.restore();
        if (primary) spaceDishes.push({ x: dx + 6, y: dy - 38 });
      }

      // (C) 六輪月球探測車（Lunar Rover）與太空旗幟
      const rx = 515;
      const ry = h - 15;
      c.fillStyle = '#e9ecef';
      c.fillRect(rx - 14, ry - 12, 28, 7);
      c.fillStyle = '#ffd43b';
      c.fillRect(rx - 8, ry - 16, 14, 5);
      c.strokeStyle = '#ced4da';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(rx + 10, ry - 12);
      c.lineTo(rx + 14, ry - 24);
      c.stroke();
      c.fillStyle = '#4de8ff';
      c.beginPath();
      c.arc(rx + 14, ry - 25, 2.5, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#212529';
      for (const wx of [-11, 0, 11]) {
        c.beginPath();
        c.arc(rx + wx, ry - 3.5, 4.2, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#adb5bd';
        c.beginPath();
        c.arc(rx + wx, ry - 3.5, 1.8, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#212529';
      }
      // 星際探險旗幟
      const fx = rx - 38;
      c.fillStyle = '#f8f9fa';
      c.fillRect(fx, ry - 32, 2, 32);
      c.fillStyle = '#ff5ec8';
      c.fillRect(fx + 2, ry - 32, 16, 10);
      c.fillStyle = '#fff9db';
      c.fillRect(fx + 8, ry - 29, 4, 4);

      // (D) 發光外星紫水晶與青晶礦簇
      for (const [cx, colA, colB] of [[85, '#da77f2', '#f3d9fa'], [605, '#4de8ff', '#e3fafc'], [930, '#b197fc', '#f3f0ff']]) {
        const cy = h - 14;
        const cg = c.createRadialGradient(cx, cy - 10, 2, cx, cy - 10, 24);
        cg.addColorStop(0, colA.replace(')', ', 0.35)').replace('rgb', 'rgba'));
        cg.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = 'rgba(180, 140, 255, 0.24)';
        c.beginPath();
        c.arc(cx, cy - 10, 20, 0, Math.PI * 2);
        c.fill();
        for (const [dx, ang, ch, cw] of [[-7, -0.32, 18, 5], [0, 0.04, 26, 6.5], [7, 0.35, 16, 4.5]]) {
          c.save();
          c.translate(cx + dx, cy);
          c.rotate(ang);
          c.fillStyle = colA;
          c.beginPath();
          c.moveTo(-cw * 0.5, 0);
          c.lineTo(0, -ch);
          c.lineTo(cw * 0.5, 0);
          c.closePath();
          c.fill();
          c.fillStyle = colB;
          c.beginPath();
          c.moveTo(-cw * 0.5, 0);
          c.lineTo(0, -ch);
          c.lineTo(0, 0);
          c.closePath();
          c.fill();
          c.restore();
        }
      }
    });

    layers.galaxy = buildGalaxy();
    const vigDay = buildVignette('rgba(20, 60, 110, 0.22)');
    const vigNight = buildVignette('rgba(2, 6, 22, 0.55)');
    const vigCity = buildVignette('rgba(12, 0, 30, 0.5)');
    const vigSpace = buildVignette('rgba(0, 0, 0, 0.55)');
    layers.vignette = {
      day: vigDay,
      night: vigNight,
      city: vigCity,
      space: vigSpace,
      sunset: vigDay,
      desert: vigDay,
      snow: vigDay,
      sky: vigDay,
      graveyard: vigNight,
      volcano: vigCity,
    };
    layers.dayFar = makeLayer(185, 11, (c, rnd, h, primary) => {
      paintHills('#99d9b8', 6, 150, 230, 82, 132)(c, rnd, h);
      // 遠方田園紅頂小農舍與圓樹叢
      for (const [hx, hyOff] of [[155, 86], [565, 92]]) {
        const by = h - hyOff;
        c.fillStyle = '#fff9ec';
        c.fillRect(hx - 18, by - 18, 36, 22);
        c.fillStyle = '#e0533c';
        c.beginPath();
        c.moveTo(hx - 23, by - 17);
        c.lineTo(hx, by - 33);
        c.lineTo(hx + 23, by - 17);
        c.closePath();
        c.fill();
        c.fillStyle = '#ffd166';
        c.fillRect(hx - 10, by - 12, 7, 7);
        c.fillRect(hx + 3, by - 12, 7, 7);
        c.fillStyle = '#8d5b3c';
        c.fillRect(hx - 3, by - 6, 6, 10);
      }
      // 荷蘭風車塔身（葉片於 drawDayScene 即時轉動）
      for (const [wx, wyOff] of [[345, 84], [790, 90]]) {
        const by = h - wyOff;
        if (primary) dayWindmills.push({ x: wx, hubY: by - 42 });
        c.fillStyle = '#f8f5ee';
        c.beginPath();
        c.moveTo(wx - 15, by + 6);
        c.lineTo(wx - 10, by - 38);
        c.lineTo(wx + 10, by - 38);
        c.lineTo(wx + 15, by + 6);
        c.closePath();
        c.fill();
        c.fillStyle = '#d9483b';
        c.beginPath();
        c.arc(wx, by - 38, 11, Math.PI, 0);
        c.fill();
        c.fillStyle = '#6c4a32';
        c.fillRect(wx - 4, by - 8, 8, 12);
      }
      for (const tx of [75, 245, 460, 680, 895]) {
        const by = h - 74 - (tx % 16);
        c.fillStyle = '#6c584c';
        c.fillRect(tx - 2, by - 4, 4, 14);
        c.fillStyle = '#52b788';
        c.beginPath();
        c.arc(tx, by - 12, 14, 0, Math.PI * 2);
        c.arc(tx - 9, by - 7, 10, 0, Math.PI * 2);
        c.arc(tx + 9, by - 7, 10, 0, Math.PI * 2);
        c.fill();
      }
    });
    layers.dayNear = makeLayer(130, 12, (c, rnd, h) => {
      paintHills('#7bc96f', 8, 95, 160, 48, 88)(c, rnd, h);
      // 牧場白色木柵欄
      c.fillStyle = '#fffdf7';
      for (const [fx0, fw] of [[40, 190], [470, 220]]) {
        const fy = h - 38;
        c.fillRect(fx0, fy - 11, fw, 3);
        c.fillRect(fx0, fy - 5, fw, 3);
        for (let px = fx0; px <= fx0 + fw; px += 18) {
          c.fillRect(px, fy - 16, 4, 18);
        }
      }
      // 近景果樹（點綴紅蘋果）與向日葵花叢
      for (const tx of [295, 765]) {
        const by = h - 36;
        c.fillStyle = '#6f4e37';
        c.fillRect(tx - 4, by - 22, 8, 26);
        c.fillStyle = '#2d8a4e';
        c.beginPath();
        c.arc(tx, by - 38, 22, 0, Math.PI * 2);
        c.arc(tx - 15, by - 30, 16, 0, Math.PI * 2);
        c.arc(tx + 15, by - 30, 16, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#52b788';
        c.beginPath();
        c.arc(tx - 4, by - 43, 14, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#ff4d6d';
        for (const [ax, ay] of [[-12, -32], [4, -44], [12, -28], [-2, -26]]) {
          c.beginPath();
          c.arc(tx + ax, by + ay, 3, 0, Math.PI * 2);
          c.fill();
        }
      }
      // 向日葵
      for (const sx of [165, 395, 625, 875]) {
        const sy = h - 22;
        c.fillStyle = '#2b8a3e';
        c.fillRect(sx - 1.5, sy - 20, 3, 22);
        c.fillStyle = '#ffd43b';
        c.beginPath();
        c.arc(sx, sy - 22, 7.5, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#6c3c18';
        c.beginPath();
        c.arc(sx, sy - 22, 3.8, 0, Math.PI * 2);
        c.fill();
      }
    });

    // 5. 夕陽海灘（雙層金邊晚霞雲 + 高空暮星與海上拖曳傘／熱氣球 + 燈塔帆船 + 海濱涼亭與椰林）
    layers.sunsetClouds = makeLayer(225, 50, (c) => {
      // 天頂暮光初現的太白金星與微星芒
      for (const [sx, sy, sr] of [[85, 22, 4.5], [310, 18, 3.5], [545, 26, 5], [790, 20, 4]]) {
        c.fillStyle = 'rgba(255, 243, 191, 0.8)';
        c.fillRect(sx - sr, sy - 0.6, sr * 2, 1.2);
        c.fillRect(sx - 0.6, sy - sr, 1.2, sr * 2);
      }
      // 上層紫紅金邊晚霞雲 + 中上層暖珊瑚晚霞雲（填滿上半部天空）
      for (const [ux, uy, rx, ry] of [
        [115, 52, 68, 26],
        [385, 40, 80, 30],
        [665, 56, 74, 27],
        [895, 44, 62, 24],
        [245, 132, 72, 25],
        [535, 146, 76, 26],
        [805, 128, 66, 23],
      ]) {
        paintFluffyCluster(c, ux, uy, rx, ry, 'rgba(255, 204, 102, 0.84)', '#c94b72', '#8b2b61');
      }
      // 遠空海灣度假熱氣球與滑翔翼剪影
      paintBalloon(c, 190, 88, 0.82, '#ffe066', '#e85d04', '#fff3bf', '#3b1747');
      paintBalloon(c, 735, 94, 0.72, '#ff8fab', '#7209b7', '#ffd166', '#3b1747');
    });
    layers.sunsetIslands = makeLayer(155, 51, (c, rnd, h) => {
      paintHills('#4e1f5e', 5, 130, 220, 52, 104)(c, rnd, h);
      paintHills('#371347', 4, 110, 180, 36, 76)(c, mulberry32(515), h);
      // 岬角條紋燈塔與暖黃燈室
      for (const lx of [205, 760]) {
        const by = h - 42;
        c.fillStyle = '#2c0e3a';
        c.beginPath();
        c.moveTo(lx - 9, by + 6);
        c.lineTo(lx - 5, by - 46);
        c.lineTo(lx + 5, by - 46);
        c.lineTo(lx + 9, by + 6);
        c.closePath();
        c.fill();
        c.fillStyle = '#f8ad9d';
        c.fillRect(lx - 7, by - 28, 14, 7);
        c.fillRect(lx - 6, by - 14, 12, 7);
        c.fillStyle = '#ffe066';
        c.fillRect(lx - 5, by - 54, 10, 8);
        c.fillStyle = '#2c0e3a';
        c.beginPath();
        c.moveTo(lx - 8, by - 54);
        c.lineTo(lx, by - 63);
        c.lineTo(lx + 8, by - 54);
        c.closePath();
        c.fill();
      }
      // 遠海夕陽帆船剪影
      for (const [sx, sc] of [[425, 1], [615, 0.8], [905, 0.9]]) {
        c.save();
        c.translate(sx, h - 3);
        c.scale(sc, sc);
        c.fillStyle = '#240b33';
        c.beginPath();
        c.moveTo(-18, -5);
        c.lineTo(18, -5);
        c.lineTo(12, 0);
        c.lineTo(-13, 0);
        c.closePath();
        c.fill();
        c.fillStyle = '#3d1652';
        c.beginPath();
        c.moveTo(-1, -6);
        c.lineTo(-1, -34);
        c.lineTo(-15, -7);
        c.closePath();
        c.fill();
        c.fillStyle = '#ffd166';
        c.beginPath();
        c.moveTo(1, -6);
        c.lineTo(1, -30);
        c.lineTo(13, -7);
        c.closePath();
        c.fill();
        c.restore();
      }
    });
    layers.sunsetShore = makeLayer(145, 53, (c) => {
      // 海濱木棧道、茅草度假涼亭與彩色海灘陽傘
      for (const px of [235, 715]) {
        const by = 138;
        // 水上木樁棧橋
        c.fillStyle = '#280d38';
        c.fillRect(px - 44, by - 18, 88, 5);
        for (let sx = px - 38; sx <= px + 38; sx += 19) c.fillRect(sx, by - 14, 4, 18);
        // 茅草屋頂涼亭與串燈
        c.fillRect(px - 22, by - 46, 4, 28);
        c.fillRect(px + 18, by - 46, 4, 28);
        c.fillStyle = '#3f174f';
        c.beginPath();
        c.moveTo(px - 34, by - 44);
        c.lineTo(px, by - 68);
        c.lineTo(px + 34, by - 44);
        c.closePath();
        c.fill();
        c.fillStyle = '#ffe066';
        for (let lx = px - 18; lx <= px + 18; lx += 9) {
          c.beginPath();
          c.arc(lx, by - 41, 2.3, 0, Math.PI * 2);
          c.fill();
        }
      }
      // 沙洲彩色海灘陽傘與躺椅
      for (const [ux, col] of [[470, '#ff5ec8'], [515, '#4de8ff'], [895, '#ffd166']]) {
        const uy = 136;
        c.strokeStyle = '#210b2c';
        c.lineWidth = 2.5;
        c.beginPath();
        c.moveTo(ux, uy);
        c.lineTo(ux + 3, uy - 24);
        c.stroke();
        c.fillStyle = col;
        c.beginPath();
        c.arc(ux + 3, uy - 22, 16, Math.PI, 0);
        c.fill();
        c.fillStyle = '#fff3bf';
        c.beginPath();
        c.arc(ux + 3, uy - 22, 7, Math.PI, 0);
        c.fill();
      }
    });
    layers.sunsetPalms = makeLayer(195, 52, (c, rnd, h) => {
      // 沙灘岸線與海浪白沫花邊
      c.fillStyle = '#210b2c';
      c.fillRect(-10, h - 14, TILE + 20, 14);
      c.fillStyle = 'rgba(255, 243, 209, 0.65)';
      for (let wx = 0; wx < TILE; wx += 28) {
        c.beginPath();
        c.ellipse(wx + 14, h - 14, 15, 3, 0, 0, Math.PI * 2);
        c.fill();
      }
      for (let x = 40; x < TILE; x += 140 + rnd() * 90) {
        const th = 98 + rnd() * 62;
        const lean = (rnd() - 0.35) * 32;
        const tx = x + lean;
        const ty = h - 10 - th;
        c.strokeStyle = '#210b2c';
        c.lineWidth = 7;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(x, h - 8);
        c.quadraticCurveTo(x + lean * 0.35, h - 10 - th * 0.55, tx, ty);
        c.stroke();
        // 椰子果實與扶疏椰葉
        c.fillStyle = '#3b1747';
        c.beginPath();
        c.arc(tx - 3, ty + 5, 4, 0, Math.PI * 2);
        c.arc(tx + 4, ty + 5, 4, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#210b2c';
        for (let i = 0; i < 7; i++) {
          const a = -Math.PI * 1.15 + (i / 6) * Math.PI * 1.3;
          const len = 34 + rnd() * 14;
          c.beginPath();
          c.moveTo(tx, ty);
          c.quadraticCurveTo(tx + Math.cos(a) * len * 0.55, ty + Math.sin(a) * len * 0.55 - 10, tx + Math.cos(a) * len, ty + Math.sin(a) * len + 12);
          c.quadraticCurveTo(tx + Math.cos(a) * len * 0.5, ty + Math.sin(a) * len * 0.5 - 2, tx, ty + 3);
          c.fill();
        }
      }
      // 海岸扶桑花灌木點綴
      for (let bx = 95; bx < TILE; bx += 165) {
        c.fillStyle = '#260c36';
        c.beginPath();
        c.arc(bx, h - 14, 14, Math.PI, 0);
        c.arc(bx + 12, h - 14, 11, Math.PI, 0);
        c.fill();
        c.fillStyle = '#ff5ec8';
        c.fillRect(bx - 4, h - 22, 4, 4);
        c.fillStyle = '#ffd166';
        c.fillRect(bx + 10, h - 20, 4, 4);
      }
    });

    // 6. 沙漠金字塔（古埃及強化版）：高空金砂雲層與皇家熱氣球 + 磚紋金字塔與黃金頂石 + 獅身人面像、方尖碑、神殿列柱、駱駝商隊 + 綠洲沙丘
    layers.desertSky = makeLayer(215, 60, (c) => {
      // 上空陽光映照的暖金砂雲層與流沙光帶
      for (const [ux, uy, rx, ry] of [
        [105, 46, 74, 23],
        [385, 36, 84, 25],
        [665, 52, 76, 24],
        [895, 42, 64, 21],
        [240, 126, 66, 20],
        [545, 134, 70, 21],
      ]) {
        paintFluffyCluster(
          c,
          ux,
          uy,
          rx,
          ry,
          'rgba(196, 102, 28, 0.42)',
          'rgba(248, 190, 106, 0.76)',
          'rgba(255, 244, 198, 0.88)'
        );
      }
      // 遠空古埃及藍金皇家條紋熱氣球
      paintBalloon(c, 195, 86, 0.84, '#ffe066', '#1d4e89', '#fff3bf', '#6b3410');
      paintBalloon(c, 745, 98, 0.72, '#fff3bf', '#c94b2c', '#ffe066', '#6b3410');
    });
    layers.desertPyramids = makeLayer(235, 61, (c, rnd, h) => {
      // 遠方砂岩台地剪影
      c.fillStyle = 'rgba(186, 108, 38, 0.42)';
      for (const [mx, mw, mh] of [[40, 170, 58], [410, 210, 48], [760, 190, 62]]) {
        c.beginPath();
        c.moveTo(mx, h);
        c.lineTo(mx + 24, h - mh);
        c.lineTo(mx + mw - 28, h - mh);
        c.lineTo(mx + mw, h);
        c.closePath();
        c.fill();
      }
      const specs = [
        [120, 175, 240],
        [305, 118, 168],
        [605, 198, 272],
        [815, 128, 178],
      ];
      for (const [cx, ph, pw] of specs) {
        const apexY = h - ph;
        const splitX = cx + pw * 0.08;
        // 受光面
        c.fillStyle = '#e7a947';
        c.beginPath();
        c.moveTo(cx - pw * 0.5, h);
        c.lineTo(cx, apexY);
        c.lineTo(splitX, h);
        c.closePath();
        c.fill();
        // 背光面
        c.fillStyle = '#a35820';
        c.beginPath();
        c.moveTo(splitX, h);
        c.lineTo(cx, apexY);
        c.lineTo(cx + pw * 0.5, h);
        c.closePath();
        c.fill();
        // 石磚層理線
        c.strokeStyle = 'rgba(110, 52, 14, 0.28)';
        c.lineWidth = 1.2;
        for (let y = apexY + 18; y < h - 4; y += 11) {
          const t = (y - apexY) / ph;
          const lx = cx - pw * 0.5 * t;
          const rx = cx + pw * 0.5 * t;
          c.beginPath();
          c.moveTo(lx, y);
          c.lineTo(rx, y);
          c.stroke();
        }
        // 黃金金字塔頂石（Pyramidion）
        const capT = 0.14;
        c.fillStyle = '#fff3bf';
        c.beginPath();
        c.moveTo(cx, apexY);
        c.lineTo(cx - pw * 0.5 * capT, apexY + ph * capT);
        c.lineTo(cx + pw * 0.08 * capT, apexY + ph * capT);
        c.closePath();
        c.fill();
        c.fillStyle = '#f59f00';
        c.beginPath();
        c.moveTo(cx, apexY);
        c.lineTo(cx + pw * 0.08 * capT, apexY + ph * capT);
        c.lineTo(cx + pw * 0.5 * capT, apexY + ph * capT);
        c.closePath();
        c.fill();
      }
    });
    layers.desertRuins = makeLayer(205, 64, (c, rnd, h) => {
      // 中景高沙嶺底線（高於前景沙丘，讓獅身人面像、神殿列柱與駱駝商隊完整露出）
      c.fillStyle = '#ce8233';
      c.fillRect(-10, h - 68, TILE + 20, 68);
      paintHills('#ce8233', 5, 160, 240, 68, 92)(c, rnd, h);

      // (A) 獅身人面像（Sphinx）
      const sx = 175;
      const sy = h - 72;
      // 獅身與前爪
      c.fillStyle = '#b96d25';
      c.fillRect(sx - 44, sy - 34, 72, 34);
      c.fillRect(sx + 24, sy - 14, 34, 14);
      c.fillStyle = '#df9a42';
      c.fillRect(sx - 42, sy - 34, 68, 9);
      c.fillRect(sx + 26, sy - 14, 32, 5);
      // 條紋法老頭巾（Nemes）與臉龐
      c.fillStyle = '#9c5219';
      c.beginPath();
      c.moveTo(sx + 4, sy - 74);
      c.lineTo(sx + 32, sy - 72);
      c.lineTo(sx + 38, sy - 34);
      c.lineTo(sx - 4, sy - 34);
      c.closePath();
      c.fill();
      c.fillStyle = '#f0b45a';
      for (let k = 0; k < 5; k++) c.fillRect(sx + 2, sy - 70 + k * 7, 22, 3);
      // 法老側臉與鬍鬚
      c.fillStyle = '#d88b35';
      c.fillRect(sx + 22, sy - 65, 14, 22);
      c.fillRect(sx + 35, sy - 57, 4, 6);
      c.fillStyle = '#6b3410';
      c.fillRect(sx + 27, sy - 60, 4, 2);
      c.fillRect(sx + 31, sy - 43, 5, 10);

      // (B) 成對方尖碑（Obelisks + 聖書體刻紋）
      for (const [ox, oh] of [[395, 114], [438, 96], [875, 108]]) {
        const oy = h - 70;
        c.fillStyle = '#dfa048';
        c.beginPath();
        c.moveTo(ox - 8, oy);
        c.lineTo(ox - 5, oy - oh);
        c.lineTo(ox + 1, oy - oh);
        c.lineTo(ox + 2, oy);
        c.closePath();
        c.fill();
        c.fillStyle = '#8f4919';
        c.beginPath();
        c.moveTo(ox + 2, oy);
        c.lineTo(ox + 1, oy - oh);
        c.lineTo(ox + 6, oy - oh);
        c.lineTo(ox + 9, oy);
        c.closePath();
        c.fill();
        // 金色尖頂
        c.fillStyle = '#ffe066';
        c.beginPath();
        c.moveTo(ox - 5, oy - oh);
        c.lineTo(ox + 0.5, oy - oh - 13);
        c.lineTo(ox + 6, oy - oh);
        c.closePath();
        c.fill();
        // 象形文字刻痕
        c.fillStyle = '#6b3410';
        for (let ky = oy - oh + 10; ky < oy - 14; ky += 9) {
          c.fillRect(ox - 3, ky, 3, 2);
          c.fillRect(ox - 2, ky + 4, 2, 3);
        }
      }

      // (C) 古埃及神殿門樓與紙莎草石柱遺跡（裝飾太陽翼徽）
      const tx = 655;
      const ty = h - 68;
      c.fillStyle = '#a85a21';
      c.fillRect(tx - 62, ty - 78, 124, 12);
      c.fillStyle = '#e6a54a';
      c.fillRect(tx - 66, ty - 84, 132, 7);
      // 太陽圓盤翼徽
      c.fillStyle = '#ffe066';
      c.fillRect(tx - 24, ty - 75, 48, 4);
      c.beginPath();
      c.arc(tx, ty - 73, 5, 0, Math.PI * 2);
      c.fill();
      for (const dx of [-48, -18, 18, 48]) {
        c.fillStyle = '#d48d3b';
        c.fillRect(tx + dx - 6, ty - 66, 8, 66);
        c.fillStyle = '#8a4517';
        c.fillRect(tx + dx + 2, ty - 66, 5, 66);
        // 柱頭
        c.fillStyle = '#eab057';
        c.beginPath();
        c.moveTo(tx + dx - 10, ty - 66);
        c.lineTo(tx + dx + 10, ty - 66);
        c.lineTo(tx + dx + 6, ty - 56);
        c.lineTo(tx + dx - 6, ty - 56);
        c.closePath();
        c.fill();
      }

      // (D) 駱駝商隊剪影
      c.fillStyle = '#5a2b0c';
      for (let i = 0; i < 3; i++) {
        const kx = 492 + i * 34;
        const ky = h - 76 - Math.sin(i) * 3;
        // 身體與雙駝峰
        c.beginPath();
        c.ellipse(kx, ky - 14, 11, 6, 0, 0, Math.PI * 2);
        c.arc(kx - 4, ky - 20, 4.5, Math.PI, 0);
        c.arc(kx + 4, ky - 19, 4, Math.PI, 0);
        c.fill();
        // 頸與頭（朝左前行）
        c.lineWidth = 3;
        c.strokeStyle = '#5a2b0c';
        c.beginPath();
        c.moveTo(kx - 9, ky - 14);
        c.quadraticCurveTo(kx - 15, ky - 16, kx - 15, ky - 25);
        c.stroke();
        c.fillRect(kx - 20, ky - 27, 7, 4);
        // 四肢
        for (const lx of [-7, -2, 4, 8]) c.fillRect(kx + lx, ky - 10, 2, 11);
      }
    });
    layers.desertDunes = makeLayer(125, 62, (c, rnd, h) => {
      paintHills('#c8792b', 6, 155, 235, 58, 104)(c, rnd, h);
      paintHills('#eba952', 6, 130, 210, 38, 78)(c, mulberry32(620), h);
      // 綠洲水窪與椰棗樹
      for (const ox of [240, 735]) {
        c.fillStyle = '#48cae4';
        c.beginPath();
        c.ellipse(ox, h - 10, 42, 7, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#caf0f8';
        c.fillRect(ox - 24, h - 12, 32, 2);
        for (const [dx, lean, th] of [[-26, -14, 62], [22, 16, 54]]) {
          c.strokeStyle = '#5c3012';
          c.lineWidth = 5;
          c.beginPath();
          c.moveTo(ox + dx, h - 10);
          c.quadraticCurveTo(ox + dx + lean * 0.4, h - 10 - th * 0.5, ox + dx + lean, h - 10 - th);
          c.stroke();
          const px = ox + dx + lean;
          const py = h - 10 - th;
          c.fillStyle = '#2d6a4f';
          for (let a = -2.4; a <= 0.4; a += 0.55) {
            c.beginPath();
            c.ellipse(px + Math.cos(a) * 13, py + Math.sin(a) * 6 + 4, 13, 3.5, a * 0.5, 0, Math.PI * 2);
            c.fill();
          }
        }
      }
    });
    layers.desertCacti = makeLayer(105, 63, (c, rnd, h) => {
      for (let x = 28; x < TILE; x += 82 + rnd() * 78) {
        const bx = Math.round(x);
        if (rnd() < 0.35) {
          // 古埃及陶甕與斷裂石塊
          c.fillStyle = '#8f4719';
          c.beginPath();
          c.ellipse(bx, h - 13, 9, 11, 0, 0, Math.PI * 2);
          c.fill();
          c.fillRect(bx - 5, h - 27, 10, 4);
          c.fillStyle = '#ffd166';
          c.fillRect(bx - 8, h - 16, 16, 3);
          c.fillStyle = '#753913';
          c.fillRect(bx + 12, h - 12, 16, 10);
        } else {
          // 仙人掌與頂端沙漠小花
          const ch = 36 + rnd() * 42;
          c.fillStyle = '#3a5a28';
          c.fillRect(bx - 4, h - ch, 8, ch);
          c.fillStyle = '#58813c';
          c.fillRect(bx - 2, h - ch, 3, ch);
          if (rnd() > 0.25) {
            const ay = Math.round(h - ch * 0.62);
            c.fillStyle = '#3a5a28';
            c.fillRect(bx - 15, ay, 11, 6);
            c.fillRect(bx - 15, ay - 14, 6, 16);
          }
          if (rnd() > 0.3) {
            const ay = Math.round(h - ch * 0.46);
            c.fillStyle = '#3a5a28';
            c.fillRect(bx + 4, ay, 11, 6);
            c.fillRect(bx + 9, ay - 16, 6, 18);
          }
          c.fillStyle = '#ff8fab';
          c.fillRect(bx - 2, h - ch - 4, 4, 4);
        }
      }
      c.fillStyle = '#7c4318';
      c.fillRect(-10, h - 5, TILE + 20, 5);
    });

    // 7. 雪山冰原（精緻極地版）：高空冰晶雲帶與雪嶺觀光纜車 + 雙層稜線冰川山脈 + 覆雪松林、暖光小木屋與冰晶塔 + 雪人與雪丘
    layers.snowSky = makeLayer(205, 70, (c) => {
      for (const [ux, uy, rx, ry] of [
        [85, 44, 70, 24],
        [345, 34, 82, 26],
        [625, 48, 76, 25],
        [875, 38, 64, 22],
        [215, 122, 62, 20],
        [745, 128, 66, 21],
      ]) {
        paintFluffyCluster(c, ux, uy, rx, ry, 'rgba(130, 200, 232, 0.5)', 'rgba(225, 248, 255, 0.85)', 'rgba(255, 255, 255, 0.95)');
      }
      // 遠方高空橫跨雪嶺的觀光纜車索道與可愛紅白纜車廂
      c.strokeStyle = 'rgba(220, 245, 255, 0.42)';
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(0, 92);
      c.quadraticCurveTo(240, 108, 480, 90);
      c.quadraticCurveTo(720, 106, TILE, 92);
      c.stroke();
      for (const [gx, gy, col] of [[165, 101, '#ff5a6e'], [480, 90, '#ffd166'], [775, 100, '#ff5a6e']]) {
        c.strokeStyle = 'rgba(220, 245, 255, 0.7)';
        c.lineWidth = 1.4;
        c.beginPath();
        c.moveTo(gx, gy);
        c.lineTo(gx, gy + 11);
        c.stroke();
        c.fillStyle = col;
        roundRect(c, gx - 9, gy + 11, 18, 12, 3);
        c.fill();
        c.fillStyle = '#e3fafc';
        c.fillRect(gx - 6, gy + 13, 5, 5);
        c.fillRect(gx + 1, gy + 13, 5, 5);
      }
    });
    layers.snowPeaks = makeLayer(270, 71, (c, rnd, h) => {
      // 遠景淡藍冰峰群
      c.fillStyle = '#9cc7de';
      const farN = 7;
      for (let i = 0; i < farN; i++) {
        const fx = (i + 0.5) * (TILE / farN);
        const fh = 155 + (i % 3) * 32;
        c.beginPath();
        c.moveTo(fx - 135, h);
        c.lineTo(fx, h - fh);
        c.lineTo(fx + 135, h);
        c.closePath();
        c.fill();
      }
      // 主峰稜線（受光雪面、冰藍背光面與冰河裂隙）
      const peaks = [
        [105, 225, 175],
        [310, 178, 150],
        [525, 246, 195],
        [740, 192, 160],
        [910, 215, 165],
      ];
      for (const [px, ph, bw] of peaks) {
        const topY = h - ph;
        c.fillStyle = '#78add0';
        c.beginPath();
        c.moveTo(px - bw, h);
        c.lineTo(px, topY);
        c.lineTo(px + bw * 0.08, h);
        c.closePath();
        c.fill();
        c.fillStyle = '#4f82a8';
        c.beginPath();
        c.moveTo(px + bw * 0.08, h);
        c.lineTo(px, topY);
        c.lineTo(px + bw, h);
        c.closePath();
        c.fill();
        // 受光白雪冠與鋸齒雪線
        const cap = ph * 0.5;
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.moveTo(px, topY);
        c.lineTo(px - bw * 0.5, topY + cap);
        c.lineTo(px - bw * 0.24, topY + cap * 0.78);
        c.lineTo(px - bw * 0.06, topY + cap * 1.06);
        c.lineTo(px + bw * 0.05, topY + cap * 0.88);
        c.closePath();
        c.fill();
        c.fillStyle = '#d8f1fc';
        c.beginPath();
        c.moveTo(px, topY);
        c.lineTo(px + bw * 0.05, topY + cap * 0.88);
        c.lineTo(px + bw * 0.25, topY + cap * 1.04);
        c.lineTo(px + bw * 0.5, topY + cap);
        c.closePath();
        c.fill();
      }
    });
    layers.snowPines = makeLayer(185, 72, (c, rnd, h) => {
      // 多層積雪冷杉林
      for (let i = 0; i < 20; i++) {
        const th = 78 + rnd() * 72;
        const tx = (i / 20) * TILE + rnd() * 24;
        const w = th * 0.58;
        c.fillStyle = '#3b2b22';
        c.fillRect(tx - w * 0.07, h - th * 0.16, w * 0.14, th * 0.16);
        for (let k = 0; k < 3; k++) {
          const ty = h - th * 0.15 - k * th * 0.26;
          const tw = w * (1 - k * 0.2);
          const segH = th * 0.42;
          c.fillStyle = '#1f4966';
          c.beginPath();
          c.moveTo(tx - tw * 0.5, ty);
          c.lineTo(tx + tw * 0.5, ty);
          c.lineTo(tx, ty - segH);
          c.closePath();
          c.fill();
          // 每層樹枝上的厚白積雪
          c.fillStyle = '#f2fbff';
          c.beginPath();
          c.moveTo(tx, ty - segH);
          c.lineTo(tx - tw * 0.34, ty - segH * 0.35);
          c.quadraticCurveTo(tx - tw * 0.12, ty - segH * 0.22, tx, ty - segH * 0.38);
          c.quadraticCurveTo(tx + tw * 0.14, ty - segH * 0.22, tx + tw * 0.34, ty - segH * 0.35);
          c.closePath();
          c.fill();
        }
      }
      // 溫馨雪頂小木屋（透出暖黃燈光與炊煙）
      for (const cx of [210, 690]) {
        const by = h - 8;
        c.fillStyle = '#5c3a24';
        c.fillRect(cx - 24, by - 28, 48, 28);
        c.fillStyle = '#3d2516';
        for (let ly = by - 24; ly < by; ly += 6) c.fillRect(cx - 24, ly, 48, 2);
        // 煙囪與白煙
        c.fillStyle = '#495057';
        c.fillRect(cx + 10, by - 48, 8, 16);
        c.fillStyle = 'rgba(255, 255, 255, 0.55)';
        for (let s = 0; s < 3; s++) {
          c.beginPath();
          c.arc(cx + 15 + s * 5, by - 54 - s * 8, 4 + s * 1.5, 0, Math.PI * 2);
          c.fill();
        }
        // 厚雪屋頂
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.moveTo(cx - 31, by - 26);
        c.lineTo(cx, by - 48);
        c.lineTo(cx + 31, by - 26);
        c.closePath();
        c.fill();
        // 暖光窗戶
        c.fillStyle = '#ffd166';
        c.fillRect(cx - 14, by - 20, 10, 10);
        c.fillRect(cx + 4, by - 20, 10, 10);
        c.fillStyle = '#fff9db';
        c.fillRect(cx - 12, by - 18, 4, 4);
        c.fillRect(cx + 6, by - 18, 4, 4);
      }
      // 冰晶尖塔群
      for (const ix of [445, 885]) {
        for (const [dx, cw, ch, col] of [[-12, 10, 44, '#90e0ef'], [0, 14, 64, '#caf0f8'], [13, 9, 38, '#72efdd']]) {
          c.fillStyle = col;
          c.beginPath();
          c.moveTo(ix + dx - cw * 0.5, h - 6);
          c.lineTo(ix + dx, h - 6 - ch);
          c.lineTo(ix + dx + cw * 0.5, h - 6);
          c.closePath();
          c.fill();
          c.fillStyle = 'rgba(255, 255, 255, 0.65)';
          c.beginPath();
          c.moveTo(ix + dx - cw * 0.5, h - 6);
          c.lineTo(ix + dx, h - 6 - ch);
          c.lineTo(ix + dx, h - 6);
          c.closePath();
          c.fill();
        }
      }
      c.fillStyle = '#d0ecf7';
      c.fillRect(-10, h - 8, TILE + 20, 8);
    });
    layers.snowDrifts = makeLayer(96, 73, (c, rnd, h) => {
      paintHills('#cdebf7', 7, 130, 200, 38, 68)(c, rnd, h);
      paintHills('#f5fcff', 8, 110, 180, 24, 48)(c, mulberry32(730), h);
      // 可愛像素雪人
      for (const sx of [140, 585]) {
        const sy = h - 16;
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.arc(sx, sy - 10, 13, 0, Math.PI * 2);
        c.arc(sx, sy - 27, 9.5, 0, Math.PI * 2);
        c.fill();
        // 紅圍巾與禮帽
        c.fillStyle = '#ff5a6e';
        c.fillRect(sx - 9, sy - 20, 18, 4);
        c.fillRect(sx + 3, sy - 18, 4, 10);
        c.fillStyle = '#2b2d42';
        c.fillRect(sx - 10, sy - 37, 20, 3);
        c.fillRect(sx - 7, sy - 46, 14, 9);
        // 眼睛與紅蘿蔔鼻
        c.fillRect(sx - 4, sy - 30, 2, 2);
        c.fillRect(sx + 2, sy - 30, 2, 2);
        c.fillStyle = '#ff922b';
        c.fillRect(sx + 4, sy - 28, 6, 3);
      }
      // 近景小冰晶簇
      for (const cx of [340, 795]) {
        c.fillStyle = '#72efdd';
        for (const [dx, ang, ch] of [[-7, -0.3, 18], [0, 0, 25], [7, 0.3, 16]]) {
          c.save();
          c.translate(cx + dx, h - 10);
          c.rotate(ang);
          c.fillRect(-2.5, -ch, 5, ch);
          c.fillStyle = '#ffffff';
          c.fillRect(-2.5, -ch, 2, ch);
          c.fillStyle = '#72efdd';
          c.restore();
        }
      }
    });

    // 8. 萬聖墓園（哥德華麗版）：鬼屋古堡與張牙枯樹 + 石墓陵寢與南瓜街燈 + 雕花鐵欄杆、月光墓碑、立體南瓜燈與黑貓
    const paintDeadTree = (c, tx, ty, trunkH, col) => {
      c.strokeStyle = col;
      c.lineCap = 'round';
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(tx, ty);
      c.quadraticCurveTo(tx - 6, ty - trunkH * 0.5, tx + 3, ty - trunkH);
      c.stroke();
      c.lineWidth = 4;
      for (const [bx, by, ex, ey] of [
        [tx, ty - trunkH * 0.65, tx - 34, ty - trunkH * 1.05],
        [tx + 2, ty - trunkH * 0.78, tx + 36, ty - trunkH * 1.15],
        [tx - 16, ty - trunkH * 0.86, tx - 26, ty - trunkH * 1.24],
        [tx + 18, ty - trunkH * 0.96, tx + 14, ty - trunkH * 1.28],
      ]) {
        c.beginPath();
        c.moveTo(bx, by);
        c.quadraticCurveTo((bx + ex) * 0.5, by - 10, ex, ey);
        c.stroke();
      }
    };
    layers.graveSky = makeLayer(215, 80, (c) => {
      // 上空詭譎紫黑橘邊夜雲與漂浮幽魂微光（豐富墓園上半部夜空）
      for (const [ux, uy, rx, ry] of [
        [105, 46, 78, 25],
        [375, 36, 88, 27],
        [655, 52, 80, 26],
        [890, 40, 68, 23],
        [240, 126, 70, 22],
        [540, 136, 74, 23],
      ]) {
        paintFluffyCluster(
          c,
          ux,
          uy,
          rx,
          ry,
          'rgba(255, 158, 64, 0.26)',
          'rgba(52, 22, 92, 0.78)',
          'rgba(24, 9, 46, 0.86)'
        );
      }
      // 高空飄浮的迷你小幽靈光影與萬聖天燈
      for (const [lx, ly] of [[195, 84], [485, 92], [790, 98]]) {
        const lg = c.createRadialGradient(lx, ly, 2, lx, ly, 18);
        lg.addColorStop(0, 'rgba(255, 169, 77, 0.5)');
        lg.addColorStop(1, 'rgba(255, 169, 77, 0)');
        c.fillStyle = lg;
        c.fillRect(lx - 18, ly - 18, 36, 36);
        c.fillStyle = '#ff922b';
        roundRect(c, lx - 5, ly - 7, 10, 13, 3);
        c.fill();
        c.fillStyle = '#fff3bf';
        c.fillRect(lx - 2.5, ly - 4, 5, 7);
      }
    });
    layers.graveHills = makeLayer(245, 81, (c, rnd, h) => {
      paintHills('#210e3d', 5, 150, 230, 75, 130)(c, rnd, h);
      // 哥德式鬼屋古堡群
      for (const sx of [175, 620]) {
        const base = h - 42;
        c.fillStyle = '#150829';
        // 中央主樓與左右尖塔
        c.fillRect(sx - 38, base - 92, 76, 92);
        c.fillRect(sx - 62, base - 72, 26, 72);
        c.fillRect(sx + 36, base - 78, 26, 78);
        c.fillRect(sx - 16, base - 132, 32, 42);
        for (const [rx, rw, ry, rh] of [
          [sx, 24, base - 132, 54],
          [sx - 49, 19, base - 72, 40],
          [sx + 49, 19, base - 78, 44],
        ]) {
          c.beginPath();
          c.moveTo(rx - rw, ry);
          c.lineTo(rx, ry - rh);
          c.lineTo(rx + rw, ry);
          c.closePath();
          c.fill();
          // 塔頂十字
          c.fillRect(rx - 1, ry - rh - 12, 2, 12);
          c.fillRect(rx - 5, ry - rh - 8, 10, 2);
        }
        // 發光拱窗
        for (const [wx, wy, ww, wh] of [
          [sx - 5, base - 118, 10, 18],
          [sx - 22, base - 72, 10, 18],
          [sx + 12, base - 72, 10, 18],
          [sx - 53, base - 54, 8, 14],
          [sx + 45, base - 58, 8, 14],
        ]) {
          c.fillStyle = '#ff922b';
          c.fillRect(wx, wy, ww, wh);
          c.beginPath();
          c.arc(wx + ww / 2, wy, ww / 2, Math.PI, 0);
          c.fill();
          c.fillStyle = '#ffe066';
          c.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
        }
      }
      for (const tx of [55, 370, 465, 835]) paintDeadTree(c, tx, h - 38, 85 + (tx % 35), '#140726');
    });
    layers.graveMid = makeLayer(175, 83, (c, rnd, h) => {
      paintHills('#190a30', 6, 130, 200, 35, 62)(c, rnd, h);
      // 遠排歪斜墓碑與哥德吊燈柱
      for (let x = 30; x < TILE; x += 68) {
        c.save();
        c.translate(x, h - 18);
        c.rotate((rnd() - 0.5) * 0.22);
        c.fillStyle = '#2d1850';
        c.fillRect(-9, -32, 18, 32);
        c.beginPath();
        c.arc(0, -32, 9, Math.PI, 0);
        c.fill();
        c.fillStyle = '#5a388c';
        c.fillRect(-9, -32, 2, 32);
        c.restore();
      }
      for (const lx of [125, 435, 760]) {
        const ly = h - 16;
        c.fillStyle = '#120624';
        c.fillRect(lx - 2, ly - 96, 4, 96);
        c.fillRect(lx - 2, ly - 96, 20, 3);
        c.fillRect(lx + 15, ly - 93, 2, 8);
        const g = c.createRadialGradient(lx + 16, ly - 80, 2, lx + 16, ly - 80, 26);
        g.addColorStop(0, 'rgba(255, 180, 60, 0.55)');
        g.addColorStop(1, 'rgba(255, 120, 30, 0)');
        c.fillStyle = g;
        c.fillRect(lx - 10, ly - 106, 52, 52);
        c.fillStyle = '#ff922b';
        c.fillRect(lx + 11, ly - 85, 10, 12);
        c.fillStyle = '#fff3bf';
        c.fillRect(lx + 13, ly - 83, 6, 8);
      }
    });
    layers.graveStones = makeLayer(155, 82, (c, rnd, h) => {
      // 雕花尖矛鐵欄杆與石柱門墩
      c.fillStyle = '#10051f';
      c.fillRect(-10, h - 42, TILE + 20, 3);
      c.fillRect(-10, h - 18, TILE + 20, 3);
      for (let fx = 0; fx < TILE; fx += 20) {
        c.fillRect(fx, h - 54, 3, 54);
        c.beginPath();
        c.moveTo(fx - 2, h - 54);
        c.lineTo(fx + 1.5, h - 62);
        c.lineTo(fx + 5, h - 54);
        c.closePath();
        c.fill();
      }
      // 石門柱與柱頂黑貓剪影
      for (const gx of [290, 770]) {
        c.fillStyle = '#241342';
        c.fillRect(gx - 14, h - 76, 28, 76);
        c.fillStyle = '#472a7a';
        c.fillRect(gx - 16, h - 80, 32, 6);
        // 黑貓（尖耳、彎尾、亮黃雙眼）
        c.fillStyle = '#07020f';
        c.beginPath();
        c.ellipse(gx, h - 89, 7, 9, 0, 0, Math.PI * 2);
        c.arc(gx, h - 100, 5.5, 0, Math.PI * 2);
        c.fill();
        c.beginPath();
        c.moveTo(gx - 5, h - 103);
        c.lineTo(gx - 6, h - 110);
        c.lineTo(gx - 1, h - 105);
        c.moveTo(gx + 5, h - 103);
        c.lineTo(gx + 6, h - 110);
        c.lineTo(gx + 1, h - 105);
        c.fill();
        c.strokeStyle = '#07020f';
        c.lineWidth = 2.5;
        c.beginPath();
        c.moveTo(gx + 6, h - 83);
        c.quadraticCurveTo(gx + 17, h - 86, gx + 14, h - 98);
        c.stroke();
        c.fillStyle = '#ffe066';
        c.fillRect(gx - 3, h - 101, 2, 2);
        c.fillRect(gx + 1, h - 101, 2, 2);
      }

      for (let x = 26; x < TILE; x += 54 + rnd() * 36) {
        if (Math.abs(x - 290) < 28 || Math.abs(x - 770) < 28) continue;
        const kind = rnd();
        if (kind < 0.42) {
          // 月光邊緣石墓碑（附十字刻紋與小蠟燭）
          const sw = 26 + rnd() * 10;
          const sh = 42 + rnd() * 26;
          c.fillStyle = '#2b184d';
          c.fillRect(x - sw / 2, h - sh, sw, sh);
          c.beginPath();
          c.arc(x, h - sh, sw / 2, Math.PI, 0);
          c.fill();
          c.fillStyle = '#6c46a3';
          c.fillRect(x - sw / 2, h - sh, 2, sh);
          c.fillStyle = '#170b2e';
          c.fillRect(x - 2, h - sh - 2, 4, 16);
          c.fillRect(x - 6, h - sh + 2, 12, 3);
          c.fillRect(x - sw * 0.28, h - sh + 20, sw * 0.56, 3);
        } else if (kind < 0.7) {
          // 哥德塞爾特十字架碑
          const ch = 56 + rnd() * 28;
          c.fillStyle = '#331c59';
          c.fillRect(x - 4, h - ch, 8, ch);
          c.fillRect(x - 16, h - ch + 14, 32, 7);
          c.strokeStyle = '#5f3d96';
          c.lineWidth = 2.5;
          c.beginPath();
          c.arc(x, h - ch + 17.5, 9, 0, Math.PI * 2);
          c.stroke();
        } else {
          // 立體南瓜傑克燈（含暖橘光暈、瓜稜與邪笑刻臉）
          const g = c.createRadialGradient(x, h - 16, 4, x, h - 16, 32);
          g.addColorStop(0, 'rgba(255, 169, 77, 0.5)');
          g.addColorStop(1, 'rgba(255, 107, 53, 0)');
          c.fillStyle = g;
          c.fillRect(x - 32, h - 48, 64, 52);
          c.fillStyle = '#e85d04';
          c.beginPath();
          c.ellipse(x, h - 16, 18, 14, 0, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = '#ff8800';
          c.beginPath();
          c.ellipse(x, h - 16, 11, 14, 0, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = '#3d6b45';
          c.fillRect(x - 2, h - 34, 4, 6);
          c.fillStyle = '#fff3bf';
          // 三角眼睛與鋸齒笑嘴
          c.beginPath();
          c.moveTo(x - 9, h - 17);
          c.lineTo(x - 6, h - 22);
          c.lineTo(x - 3, h - 17);
          c.moveTo(x + 3, h - 17);
          c.lineTo(x + 6, h - 22);
          c.lineTo(x + 9, h - 17);
          c.fill();
          c.fillRect(x - 8, h - 12, 16, 3);
          c.fillStyle = '#e85d04';
          c.fillRect(x - 4, h - 12, 2, 2);
          c.fillRect(x + 2, h - 12, 2, 2);
        }
      }
      c.fillStyle = '#10051f';
      c.fillRect(-10, h - 6, TILE + 20, 6);
    });

    // 9. 火山熔岩（煉獄豐富版）：雙層熾熱火山灰雷暴雲與懸浮火岩 + 噴發火柱火山群 + 熔岩瀑布斷崖與黑曜石拱橋 + 發紅裂紋岩柱
    layers.volcanoSmoke = makeLayer(235, 90, (c) => {
      // 上層濃密火山灰雲幕 + 中上層赤紅火光映照雷雲
      for (let x = 20; x < TILE; x += 128) {
        const cy = 28 + (x % 3) * 14;
        const rx = 86 + (x % 5) * 12;
        const ry = 36 + (x % 4) * 5;
        paintFluffyCluster(c, x, cy, rx, ry, 'rgba(255, 102, 42, 0.42)', '#3c0f15', '#1b0508');
      }
      for (const [ux, uy, rx, ry] of [[115, 114, 78, 26], [395, 98, 86, 28], [675, 122, 82, 27], [895, 104, 70, 24]]) {
        paintFluffyCluster(c, ux, uy, rx, ry, 'rgba(255, 140, 56, 0.36)', 'rgba(74, 17, 24, 0.85)', 'rgba(40, 8, 12, 0.88)');
      }
      // 雲隙裂開的火山閃電金紅光脈與上空飄浮熔岩碎石
      c.strokeStyle = 'rgba(255, 212, 96, 0.55)';
      c.lineWidth = 1.8;
      for (const [lx, ly] of [[245, 58], [715, 68]]) {
        c.beginPath();
        c.moveTo(lx, ly);
        c.lineTo(lx - 12, ly + 18);
        c.lineTo(lx + 4, ly + 24);
        c.lineTo(lx - 10, ly + 46);
        c.moveTo(lx - 12, ly + 18);
        c.lineTo(lx - 26, ly + 32);
        c.stroke();
      }
      for (const [rx, ry, rw, rh] of [[175, 154, 18, 11], [545, 142, 22, 13], [835, 158, 16, 10]]) {
        c.fillStyle = '#26080c';
        c.beginPath();
        c.moveTo(rx - rw * 0.5, ry);
        c.lineTo(rx + rw * 0.3, ry - rh * 0.5);
        c.lineTo(rx + rw * 0.5, ry + rh * 0.2);
        c.lineTo(rx - rw * 0.1, ry + rh * 0.6);
        c.closePath();
        c.fill();
        c.strokeStyle = '#ff6b35';
        c.lineWidth = 1.4;
        c.beginPath();
        c.moveTo(rx - rw * 0.3, ry);
        c.lineTo(rx + rw * 0.2, ry + rh * 0.2);
        c.stroke();
      }
    });
    layers.volcanoCones = makeLayer(335, 91, (c, rnd, h) => {
      // 遠景暗紅連峰
      paintHills('#360d13', 6, 150, 230, 95, 145)(c, rnd, h);
      const cones = [
        [165, 225, 225],
        [485, 182, 190],
        [790, 242, 245],
      ];
      for (const [cx, ch, bw] of cones) {
        const topY = h - ch;
        // 火山口向上噴發的煙柱與火光
        const plume = c.createRadialGradient(cx, topY - 12, 6, cx, topY - 12, 68);
        plume.addColorStop(0, 'rgba(255, 214, 102, 0.75)');
        plume.addColorStop(0.5, 'rgba(255, 84, 0, 0.38)');
        plume.addColorStop(1, 'rgba(255, 84, 0, 0)');
        c.fillStyle = plume;
        c.fillRect(cx - 68, Math.max(0, topY - 80), 136, 110);

        // 雙面受光火山錐
        c.fillStyle = '#3b1016';
        c.beginPath();
        c.moveTo(cx - bw, h);
        c.lineTo(cx - 28, topY);
        c.lineTo(cx + 6, topY + 4);
        c.lineTo(cx + 22, h);
        c.closePath();
        c.fill();
        c.fillStyle = '#22070b';
        c.beginPath();
        c.moveTo(cx + 6, topY + 4);
        c.lineTo(cx + 28, topY);
        c.lineTo(cx + bw, h);
        c.lineTo(cx + 22, h);
        c.closePath();
        c.fill();

        // 火山口沸騰岩漿與分岔熔岩河
        c.fillStyle = '#ff5400';
        c.fillRect(cx - 25, topY - 2, 50, 9);
        c.fillStyle = '#fff3bf';
        c.fillRect(cx - 16, topY - 1, 32, 5);
        for (const [lw, col] of [[6, '#ff5400'], [2.5, '#ffd166']]) {
          c.strokeStyle = col;
          c.lineWidth = lw;
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(cx - 10, topY + 5);
          c.quadraticCurveTo(cx - 32, topY + ch * 0.45, cx - 18, h - 18);
          c.moveTo(cx + 8, topY + 5);
          c.quadraticCurveTo(cx + 30, topY + ch * 0.4, cx + 56, h - 12);
          c.moveTo(cx + 22, topY + ch * 0.38);
          c.quadraticCurveTo(cx + 8, topY + ch * 0.65, cx + 14, h - 10);
          c.stroke();
        }
      }
    });
    layers.volcanoMid = makeLayer(195, 93, (c, rnd, h) => {
      // 中景玄武岩斷崖平台與熔岩瀑布
      for (const [px, pw, ph] of [[40, 210, 128], [355, 225, 112], [680, 230, 138]]) {
        c.fillStyle = '#26090e';
        c.beginPath();
        c.moveTo(px - 24, h);
        c.lineTo(px, h - ph);
        c.lineTo(px + pw, h - ph);
        c.lineTo(px + pw + 28, h);
        c.closePath();
        c.fill();
        c.fillStyle = '#5c1920';
        c.fillRect(px, h - ph, pw, 5);
        // 傾瀉而下的熾熱熔岩瀑布
        const fx = px + pw * 0.46;
        const g = c.createRadialGradient(fx + 10, h - 12, 4, fx + 10, h - 12, 44);
        g.addColorStop(0, 'rgba(255, 214, 102, 0.7)');
        g.addColorStop(1, 'rgba(255, 84, 0, 0)');
        c.fillStyle = g;
        c.fillRect(fx - 34, h - 56, 88, 56);
        c.fillStyle = '#ff5400';
        c.fillRect(fx, h - ph + 2, 20, ph - 2);
        c.fillStyle = '#ffd166';
        c.fillRect(fx + 4, h - ph + 2, 11, ph - 2);
        c.fillStyle = '#fff9db';
        c.fillRect(fx + 7, h - ph + 2, 4, ph - 2);
      }
      // 黑曜石天然拱橋
      for (const ax of [285, 615]) {
        c.strokeStyle = '#1c060a';
        c.lineWidth = 16;
        c.beginPath();
        c.arc(ax, h - 12, 58, Math.PI, 0);
        c.stroke();
        c.strokeStyle = '#7a1f24';
        c.lineWidth = 3;
        c.beginPath();
        c.arc(ax, h - 12, 65, Math.PI * 1.08, -Math.PI * 0.08);
        c.stroke();
      }
    });
    layers.volcanoCrags = makeLayer(145, 92, (c, rnd, h) => {
      let x = -10;
      while (x < TILE + 10) {
        const w = 30 + rnd() * 44;
        const ph = 48 + rnd() * 88;
        c.fillStyle = '#160407';
        c.beginPath();
        c.moveTo(x, h);
        c.lineTo(x + w * 0.36, h - ph);
        c.lineTo(x + w * 0.72, h - ph * 0.8);
        c.lineTo(x + w + 6, h);
        c.closePath();
        c.fill();
        // 火光邊緣與岩縫紅光
        c.strokeStyle = '#c93b1e';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(x + 2, h - 4);
        c.lineTo(x + w * 0.36, h - ph);
        c.lineTo(x + w * 0.72, h - ph * 0.8);
        c.stroke();
        if (rnd() < 0.55) {
          c.strokeStyle = '#ff922b';
          c.lineWidth = 1.6;
          c.beginPath();
          c.moveTo(x + w * 0.4, h - ph * 0.62);
          c.lineTo(x + w * 0.32, h - ph * 0.32);
          c.lineTo(x + w * 0.48, h - 10);
          c.stroke();
        }
        x += w * 0.84;
      }
      // 前景沸騰熔岩池光帶
      c.fillStyle = '#ff6b35';
      c.fillRect(-10, h - 7, TILE + 20, 7);
      c.fillStyle = '#ffd166';
      for (let lx = 12; lx < TILE; lx += 46) c.fillRect(lx, h - 5, 22, 3);
    });

    // 10. 天空之城（夢幻立體雲海與瀑布升級版）：天頂星環聖殿與高空雲冠 + 遠方天空城堡 + 聖殿空島與漸層水霧瀑布 + 三層蓬鬆雲海
    layers.skyFar = makeLayer(295, 100, (c) => {
      // 最上層天頂亮白蓬鬆雲冠與懸浮星盤拱門（豐富畫面上緣）
      for (const [ux, uy, rx, ry] of [
        [75, 34, 62, 22],
        [355, 28, 74, 24],
        [615, 36, 68, 22],
        [885, 30, 60, 21],
        [145, 96, 54, 20],
        [495, 86, 66, 24],
        [835, 102, 56, 21],
      ]) {
        paintFluffyCluster(c, ux, uy, rx, ry, 'rgba(155, 208, 246, 0.72)', '#e6f5ff', '#ffffff');
      }
      // 天頂漂浮的小神殿涼亭與雙層黃金星環
      for (const [ax, ay, sc] of [[425, 58, 0.85], [895, 66, 0.75]]) {
        c.save();
        c.translate(ax, ay);
        c.scale(sc, sc);
        c.strokeStyle = 'rgba(255, 224, 130, 0.55)';
        c.lineWidth = 2;
        c.beginPath();
        c.arc(0, -10, 24, 0, Math.PI * 2);
        c.stroke();
        c.fillStyle = 'rgba(240, 250, 255, 0.88)';
        c.fillRect(-14, -6, 28, 5);
        c.fillRect(-11, -20, 4, 14);
        c.fillRect(7, -20, 4, 14);
        c.fillStyle = '#ffd166';
        c.beginPath();
        c.arc(0, -20, 13, Math.PI, 0);
        c.fill();
        paintFluffyCluster(c, 0, 2, 28, 10, 'rgba(168, 213, 247, 0.8)', '#eaf7ff', '#ffffff');
        c.restore();
      }
      // 遠方高空漂浮城堡剪影與金色天環
      for (const [cx, cy, sc] of [[240, 132, 1], [720, 148, 0.88]]) {
        c.save();
        c.translate(cx, cy);
        c.scale(sc, sc);
        c.strokeStyle = 'rgba(255, 224, 130, 0.55)';
        c.lineWidth = 3;
        c.beginPath();
        c.ellipse(0, -10, 56, 16, -0.18, 0, Math.PI * 2);
        c.stroke();
        c.fillStyle = 'rgba(215, 240, 255, 0.82)';
        c.fillRect(-26, -18, 52, 22);
        c.fillRect(-10, -44, 20, 28);
        c.fillRect(-24, -32, 10, 18);
        c.fillRect(14, -32, 10, 18);
        c.fillStyle = 'rgba(255, 214, 110, 0.88)';
        for (const [tx, tw, ty, th] of [[0, 13, -44, 22], [-19, 8, -32, 14], [19, 8, -32, 14]]) {
          c.beginPath();
          c.moveTo(tx - tw, ty);
          c.lineTo(tx, ty - th);
          c.lineTo(tx + tw, ty);
          c.closePath();
          c.fill();
        }
        // 遠島底部小岩錐與細銀瀑布
        c.fillStyle = 'rgba(155, 188, 218, 0.78)';
        c.beginPath();
        c.moveTo(-34, 4);
        c.lineTo(34, 4);
        c.lineTo(6, 36);
        c.lineTo(-10, 28);
        c.closePath();
        c.fill();
        const fg = c.createLinearGradient(0, 4, 0, 74);
        fg.addColorStop(0, 'rgba(225, 250, 255, 0.82)');
        fg.addColorStop(1, 'rgba(225, 250, 255, 0)');
        c.fillStyle = fg;
        c.fillRect(10, 4, 6, 70);
        paintFluffyCluster(c, 0, 6, 48, 16, 'rgba(175, 218, 248, 0.82)', '#e6f6ff', '#ffffff');
        c.restore();
      }
    });
    skyWaterfalls.length = 0;
    layers.skyIslands = makeLayer(310, 101, (c, rnd, h, primary) => {
      const islands = [
        [155, 88, 148],
        [465, 118, 126],
        [770, 76, 162],
      ];
      for (const [cx, topY, iw] of islands) {
        // 周圍伴隨漂浮的小碎石島
        for (const [dx, dy, rw, rh] of [[-iw * 0.64, 18, 18, 12], [iw * 0.62, 26, 15, 10], [-iw * 0.42, 58, 12, 9]]) {
          c.fillStyle = '#6c809a';
          c.beginPath();
          c.moveTo(cx + dx - rw * 0.5, topY + dy);
          c.lineTo(cx + dx + rw * 0.5, topY + dy);
          c.lineTo(cx + dx + 1, topY + dy + rh);
          c.closePath();
          c.fill();
          c.fillStyle = '#52b788';
          c.fillRect(cx + dx - rw * 0.52, topY + dy - 3, rw * 1.04, 4);
        }

        // 多層次立體島底岩層（受光面、中層與深影面）
        const botY = topY + iw * 0.66;
        c.fillStyle = '#8fa3bc';
        c.beginPath();
        c.moveTo(cx - iw * 0.5, topY + 10);
        c.lineTo(cx + 8, topY + 10);
        c.lineTo(cx - 4, botY);
        c.lineTo(cx - iw * 0.3, topY + iw * 0.42);
        c.closePath();
        c.fill();
        c.fillStyle = '#5c6f8a';
        c.beginPath();
        c.moveTo(cx + 8, topY + 10);
        c.lineTo(cx + iw * 0.5, topY + 10);
        c.lineTo(cx + iw * 0.3, topY + iw * 0.44);
        c.lineTo(cx + 12, topY + iw * 0.54);
        c.lineTo(cx - 4, botY);
        c.closePath();
        c.fill();
        // 垂掛藤蔓
        c.strokeStyle = '#40916c';
        c.lineWidth = 2;
        for (const vx of [-iw * 0.34, -iw * 0.14, iw * 0.32]) {
          c.beginPath();
          c.moveTo(cx + vx, topY + 14);
          c.quadraticCurveTo(cx + vx - 3, topY + 28, cx + vx + 2, topY + 42);
          c.stroke();
        }

        // 島上花樹與起伏綠茵草皮
        for (const [tx, tr, col] of [[-iw * 0.34, 13, '#74c69d'], [-iw * 0.24, 10, '#ffafcc'], [iw * 0.34, 12, '#74c69d']]) {
          c.fillStyle = '#6c584c';
          c.fillRect(cx + tx - 2, topY - 8, 4, 12);
          c.fillStyle = col;
          c.beginPath();
          c.arc(cx + tx, topY - 12, tr, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = 'rgba(255, 255, 255, 0.35)';
          c.beginPath();
          c.arc(cx + tx - 3, topY - 15, tr * 0.55, 0, Math.PI * 2);
          c.fill();
        }
        c.fillStyle = '#2d6a4f';
        c.fillRect(cx - iw * 0.52, topY + 6, iw * 1.04, 8);
        c.fillStyle = '#52b788';
        c.beginPath();
        c.ellipse(cx, topY + 6, iw * 0.53, 8, 0, Math.PI, 0);
        c.fill();
        c.fillStyle = '#95d5b2';
        c.fillRect(cx - iw * 0.46, topY + 3, iw * 0.92, 3);

        // 古典白玉黃金聖殿與水道拱門
        const tx = cx - iw * 0.08;
        c.fillStyle = '#e9ecef';
        c.fillRect(tx - 32, topY - 3, 64, 6);
        c.fillStyle = '#ffffff';
        c.fillRect(tx - 28, topY - 29, 56, 26);
        // 聖殿廊柱陰影
        c.fillStyle = '#cfe8f7';
        for (const colX of [-20, -8, 4, 16]) c.fillRect(tx + colX, topY - 26, 5, 23);
        // 黃金三角山牆與圓頂尖塔
        c.fillStyle = '#ffd166';
        c.beginPath();
        c.moveTo(tx - 34, topY - 29);
        c.lineTo(tx, topY - 48);
        c.lineTo(tx + 34, topY - 29);
        c.closePath();
        c.fill();
        c.fillStyle = '#fff3bf';
        c.beginPath();
        c.arc(tx, topY - 36, 4.5, 0, Math.PI * 2);
        c.fill();
        c.fillRect(tx - 1, topY - 56, 2, 9);

        // 水道石拱出水口與柔美漸層水霧瀑布
        const wx = cx + iw * 0.17;
        const wy = topY + 9;
        const fallH = h - wy;
        const ww = 22;
        if (primary) skyWaterfalls.push({ x: wx, y: wy, w: ww, h: fallH });

        c.fillStyle = '#ced4da';
        c.fillRect(wx - 4, topY - 2, ww + 8, 13);
        c.fillStyle = '#0096c7';
        c.beginPath();
        c.arc(wx + ww * 0.5, topY + 10, ww * 0.42, Math.PI, 0);
        c.fill();

        // 瀑布本體：上窄下略寬的柔和半透明水簾漸層 + 多道白浪水絲
        const wg = c.createLinearGradient(wx, wy, wx, h);
        wg.addColorStop(0, 'rgba(220, 250, 255, 0.96)');
        wg.addColorStop(0.25, 'rgba(120, 224, 245, 0.88)');
        wg.addColorStop(0.75, 'rgba(72, 202, 228, 0.72)');
        wg.addColorStop(1, 'rgba(202, 240, 248, 0.15)');
        c.fillStyle = wg;
        c.beginPath();
        c.moveTo(wx + 2, wy);
        c.quadraticCurveTo(wx + ww * 0.5, wy - 4, wx + ww - 2, wy);
        c.lineTo(wx + ww + 5, h);
        c.lineTo(wx - 5, h);
        c.closePath();
        c.fill();

        // 瀑布頂端翻湧白沫與縱向水紋高光
        c.fillStyle = '#ffffff';
        for (const ox of [3, 8, 13, 18]) {
          c.beginPath();
          c.arc(wx + ox, wy + 2, 3.5, 0, Math.PI * 2);
          c.fill();
        }
        const sg = c.createLinearGradient(0, wy, 0, h);
        sg.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
        sg.addColorStop(0.8, 'rgba(255, 255, 255, 0.45)');
        sg.addColorStop(1, 'rgba(255, 255, 255, 0)');
        c.fillStyle = sg;
        c.fillRect(wx + 3, wy + 2, 3, fallH - 12);
        c.fillRect(wx + 10, wy + 5, 4, fallH - 8);
        c.fillRect(wx + 17, wy + 3, 2.5, fallH - 16);

        // 瀑布中段岩階激起的水霧與底部蓬鬆水氣雲團
        const mistG = c.createRadialGradient(wx + ww * 0.5, h - 18, 4, wx + ww * 0.5, h - 18, 42);
        mistG.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
        mistG.addColorStop(0.6, 'rgba(224, 247, 255, 0.5)');
        mistG.addColorStop(1, 'rgba(224, 247, 255, 0)');
        c.fillStyle = mistG;
        c.fillRect(wx + ww * 0.5 - 42, h - 60, 84, 60);
        paintFluffyCluster(c, wx + ww * 0.5, h - 14, 34, 15, '#bfe3fa', '#eaf7ff', '#ffffff');
      }
    });
    layers.skyCloudSea = makeLayer(135, 102, (c) => {
      // 三層立體蓬鬆雲海（遠淡藍、中柔白、近亮白雲朵簇）
      for (let x = 30; x < TILE; x += 138) {
        paintFluffyCluster(c, x, 64, 82, 34, '#8ec5f0', '#cae7fc', '#eef8ff');
      }
      for (let x = 0; x < TILE; x += 120) {
        paintFluffyCluster(c, x + 55, 90, 76, 32, '#a6d4f7', '#e3f3fe', '#ffffff');
      }
      for (let x = 20; x < TILE; x += 108) {
        paintFluffyCluster(c, x, 114, 68, 28, '#bedff9', '#f2faff', '#ffffff');
      }
      c.fillStyle = '#ffffff';
      c.fillRect(-10, 118, TILE + 20, 20);
    });
  }

  // ---------------------------------------------------------------------------
  // 場景：背景動畫元素
  // ---------------------------------------------------------------------------
  const ambient = {
    birds: [],
    fireflies: [],
    cars: [],
    meteors: [],
    nightStars: [],
    spaceStars: [],
    snowflakes: [],
    embers: [],
    bats: [],
    sand: [],
    meteorTimer: 1.5,
  };

  function initAmbient() {
    const rnd = mulberry32(7);
    for (let i = 0; i < 8; i++) ambient.birds.push({ x: rnd() * AMBIENT_SPAN, y: 60 + rnd() * 160, speed: 30 + rnd() * 30, phase: rnd() * 6, size: 6 + rnd() * 4 });
    for (let i = 0; i < 36; i++) ambient.fireflies.push({ x: rnd() * AMBIENT_SPAN, y: GROUND_Y - 30 - rnd() * 220, phase: rnd() * 6, vx: -10 + rnd() * 20, vy: -8 + rnd() * 16 });
    for (let i = 0; i < 9; i++) ambient.cars.push({ x: rnd() * AMBIENT_SPAN, y: 80 + rnd() * 220, speed: (rnd() < 0.5 ? -1 : 1) * (90 + rnd() * 120), color: rnd() < 0.5 ? '#ff4fd8' : '#22d3ee' });
    for (let i = 0; i < 140; i++) ambient.nightStars.push({ x: rnd() * AMBIENT_SPAN, y: rnd() * (GROUND_Y - 200), r: 0.6 + rnd() * 1.4, phase: rnd() * 6, speed: 1 + rnd() * 3 });
    for (let i = 0; i < 64; i++) ambient.spaceStars.push({ x: rnd() * AMBIENT_SPAN, y: rnd() * GROUND_Y, r: 1 + rnd() * 1.6, phase: rnd() * 6, speed: 1.5 + rnd() * 3 });
    for (let i = 0; i < 56; i++) ambient.snowflakes.push({ x: rnd() * AMBIENT_SPAN, y: rnd() * GROUND_Y, vy: 36 + rnd() * 44, sway: rnd() * 6, size: 2 + Math.floor(rnd() * 3) });
    for (let i = 0; i < 48; i++) ambient.embers.push({ x: rnd() * AMBIENT_SPAN, y: rnd() * GROUND_Y, vy: 45 + rnd() * 75, sway: rnd() * 6, size: 2 + Math.floor(rnd() * 3), warm: rnd() < 0.5 });
    for (let i = 0; i < 12; i++) ambient.bats.push({ x: rnd() * AMBIENT_SPAN, y: 55 + rnd() * 190, speed: 45 + rnd() * 45, phase: rnd() * 6, size: 7 + rnd() * 4 });
    for (let i = 0; i < 36; i++) ambient.sand.push({ x: rnd() * AMBIENT_SPAN, y: GROUND_Y - 20 - rnd() * 240, speed: 90 + rnd() * 110, len: 8 + rnd() * 14 });
  }

  function updateAmbient(dt, speed) {
    const span = Math.max(AMBIENT_SPAN, gameW);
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
    for (const s of ambient.snowflakes) {
      s.x -= (speed * 0.25 - Math.sin(game.time * 1.8 + s.sway) * 18) * dt;
      s.y += s.vy * dt;
      if (s.y > GROUND_Y) {
        s.y = -6;
        s.x = rand(0, span);
      }
      if (s.x < -10) s.x += span + 20;
    }
    for (const em of ambient.embers) {
      em.x -= (speed * 0.22 - Math.sin(game.time * 2.4 + em.sway) * 24) * dt;
      em.y -= em.vy * dt;
      if (em.y < -8) {
        em.y = GROUND_Y - 4;
        em.x = rand(0, span);
      }
      if (em.x < -10) em.x += span + 20;
    }
    for (const b of ambient.bats) {
      b.x -= (b.speed + speed * 0.2) * dt;
      b.y += Math.sin(game.time * 4 + b.phase) * 18 * dt;
      if (b.x < -30) {
        b.x = gameW + rand(20, 220);
        b.y = rand(55, 230);
      }
    }
    for (const sd of ambient.sand) {
      sd.x -= (sd.speed + speed * 0.35) * dt;
      if (sd.x < -30) {
        sd.x = span + rand(10, 120);
        sd.y = GROUND_Y - 18 - rand(0, 240);
      }
    }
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
    const span = Math.max(AMBIENT_SPAN, viewW);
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

  const skyCloudSprites = new Map();
  function skyCloudSprite(w, h) {
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (skyCloudSprites.has(key)) return skyCloudSprites.get(key);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pad = 12;
    const cw = w + pad * 2;
    const ch = h + pad * 2;
    const c = document.createElement('canvas');
    c.width = Math.round(cw * dpr);
    c.height = Math.round(ch * dpr);
    const x = c.getContext('2d');
    x.scale(dpr, dpr);
    const cx = cw * 0.5;
    const cy = ch * 0.56;
    const rx = w * 0.5;
    const ry = h * 0.55;
    const puffs = [
      [-0.56, 0.16, 0.38],
      [-0.28, -0.05, 0.5],
      [0.02, -0.2, 0.58],
      [0.3, -0.03, 0.48],
      [0.54, 0.16, 0.36],
      [-0.16, 0.18, 0.44],
      [0.2, 0.18, 0.44],
    ];
    x.fillStyle = 'rgba(135, 192, 238, 0.65)';
    for (const [px, py, pr] of puffs) {
      x.beginPath();
      x.arc(cx + px * rx, cy + py * ry + ry * 0.16, pr * ry, 0, Math.PI * 2);
      x.fill();
    }
    x.fillStyle = '#dff2ff';
    for (const [px, py, pr] of puffs) {
      x.beginPath();
      x.arc(cx + px * rx, cy + py * ry + ry * 0.03, pr * ry * 0.96, 0, Math.PI * 2);
      x.fill();
    }
    x.fillStyle = '#ffffff';
    for (const [px, py, pr] of puffs.slice(0, 5)) {
      x.beginPath();
      x.arc(cx + px * rx - 1.5, cy + py * ry - ry * 0.08, pr * ry * 0.84, 0, Math.PI * 2);
      x.fill();
    }
    const sprite = { canvas: c, pad, w: cw, h: ch };
    skyCloudSprites.set(key, sprite);
    return sprite;
  }

  function drawClouds(fluffy = false) {
    for (const c of clouds) {
      if (c.x > viewW + 24 || c.x + c.w < -24) continue;
      const s = fluffy ? skyCloudSprite(c.w * 1.12, c.h * 1.2) : cloudSprite(c.w, c.h);
      ctx.globalAlpha = fluffy ? Math.min(1, c.alpha + 0.12) : c.alpha;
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
    // 太陽：柔光、斜射金色暖陽束、旋轉像素光芒與像素圓盤
    const sunX = viewW >= 520 ? viewW - 110 : Math.round(viewW * 0.76);
    const sunY = viewW >= 520 ? 86 : 118;
    ctx.save();
    ctx.fillStyle = 'rgba(255, 250, 215, 0.13)';
    for (const [offA, wA] of [[-1.05, 0.13], [-0.62, 0.11], [-0.22, 0.12]]) {
      ctx.beginPath();
      ctx.moveTo(sunX, sunY);
      ctx.lineTo(sunX + Math.cos(Math.PI * 0.78 + offA) * 520, sunY + Math.sin(Math.PI * 0.78 + offA) * 520);
      ctx.lineTo(sunX + Math.cos(Math.PI * 0.78 + offA + wA) * 520, sunY + Math.sin(Math.PI * 0.78 + offA + wA) * 520);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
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
    ctx.rotate(Math.floor(game.time * 4) * (Math.PI / 96));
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

    // 上空高層雲團與彩色熱氣球層 + 悠閒巡航的復古紅白雙翼小飛機（附空中飄帶）
    drawLayer(layers.daySky, 10, 0.03);
    const pSpan = Math.max(W, viewW) + 220;
    const bx = pSpan - 90 - (((scene.scroll * 0.08 + game.time * 28 + 260) % pSpan + pSpan) % pSpan);
    if (bx > -80 && bx < viewW + 80) {
      const by = 72 + Math.sin(game.time * 1.9) * 5;
      ctx.save();
      ctx.translate(bx, by);
      // 機尾飄揚小橫幅
      const wave = Math.sin(game.time * 7) * 2.2;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(15, 0);
      ctx.lineTo(25, wave * 0.4);
      ctx.stroke();
      ctx.fillStyle = '#fff9db';
      ctx.beginPath();
      ctx.moveTo(25, -4 + wave * 0.4);
      ctx.lineTo(50, -3 - wave * 0.6);
      ctx.lineTo(47, 1 - wave * 0.5);
      ctx.lineTo(50, 5 - wave * 0.6);
      ctx.lineTo(25, 4 + wave * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ff6b6b';
      ctx.fillRect(29, -1 + wave * 0.1, 14, 2);
      // 紅白雙翼機身與旋轉螺旋槳
      ctx.fillStyle = '#e03131';
      ctx.fillRect(-13, -3, 24, 6);
      ctx.beginPath();
      ctx.moveTo(10, -3);
      ctx.lineTo(15, -9);
      ctx.lineTo(16, 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff9db';
      ctx.fillRect(-11, -8, 18, 2.5);
      ctx.fillRect(-10, 4, 16, 2.2);
      ctx.fillStyle = '#495057';
      const propH = 4 + Math.abs(Math.sin(game.time * 36)) * 6;
      ctx.fillRect(-15, -propH * 0.5, 2, propH);
      ctx.restore();
    }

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
    const farY = GROUND_Y - 185;
    drawLayer(layers.dayFar, farY, 0.08);
    // 風車動態旋轉四葉翼片
    const wmOff = (((scene.scroll * 0.08) % TILE) + TILE) % TILE;
    for (const wm of dayWindmills) {
      for (let shift = -wmOff; shift < viewW; shift += TILE) {
        const wx = wm.x + shift;
        if (wx < -50 || wx > viewW + 50) continue;
        const wy = farY + wm.hubY;
        ctx.save();
        ctx.translate(wx, wy);
        ctx.rotate(game.time * 0.9);
        ctx.strokeStyle = '#7f5539';
        ctx.fillStyle = 'rgba(255, 250, 240, 0.88)';
        ctx.lineWidth = 2;
        for (let k = 0; k < 4; k++) {
          ctx.rotate(Math.PI / 2);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(0, -30);
          ctx.stroke();
          ctx.fillRect(1, -28, 7, 19);
        }
        ctx.fillStyle = '#5c3a21';
        ctx.beginPath();
        ctx.arc(0, 0, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    drawClouds(true);
    drawLayer(layers.dayNear, GROUND_Y - 130, 0.2);
    // 草原飛舞彩色小蝴蝶與上空飄浮蒲公英絨球
    const bfCols = ['#ff8fab', '#ffd43b', '#74c0fc', '#ffa8d5'];
    for (let i = 0; i < 10; i++) {
      const f = ambient.fireflies[i];
      if (!f || f.x > viewW + 16) continue;
      if (i < 6) {
        const by = GROUND_Y - 35 - ((i * 29) % 95) + Math.sin(game.time * 3.5 + f.phase) * 10;
        const wing = 2 + Math.abs(Math.sin(game.time * 14 + f.phase)) * 4;
        ctx.fillStyle = bfCols[i % bfCols.length];
        ctx.beginPath();
        ctx.ellipse(f.x - wing * 0.6, by, wing, 3.2, -0.3, 0, Math.PI * 2);
        ctx.ellipse(f.x + wing * 0.6, by, wing, 3.2, 0.3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const dy = 70 + ((i * 37) % 130) + Math.sin(game.time * 2 + f.phase) * 8;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.beginPath();
        ctx.arc(f.x, dy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    drawLayer(layers.dayTufts, GROUND_Y - 36, 0.55);
    drawFlyingBirds('#3d5a6c');
    drawVignette('day');
  }

  // 夜空極光：波浪極光緞帶 + 天頂垂直搖曳極光光簾
  function drawAurora() {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const maxX = Math.ceil(viewW / 20) * 20;
    const bands = [
      ['rgba(77, 232, 160, 0.12)', 48, 0],
      ['rgba(77, 200, 255, 0.10)', 86, 2],
      ['rgba(170, 120, 255, 0.08)', 124, 4],
    ];
    for (const [color, baseY, ph] of bands) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, baseY + 60);
      for (let x = 0; x <= maxX; x += 20) {
        const y = baseY + Math.sin(x * 0.012 + game.time * 0.5 + ph) * 18 + Math.sin(x * 0.03 - game.time * 0.3) * 8;
        ctx.lineTo(x, y);
      }
      for (let x = maxX; x >= 0; x -= 20) {
        const y = baseY + 52 + Math.sin(x * 0.012 + game.time * 0.5 + ph + 0.6) * 14;
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
    }
    // 垂直柔和漸層極光光簾（上下淡出，自然融入夜空最上緣）
    const pillarG = cachedGradient('auroraPillar', () => {
      const gr = ctx.createLinearGradient(0, 0, 0, 96);
      gr.addColorStop(0, 'rgba(99, 230, 190, 0)');
      gr.addColorStop(0.35, 'rgba(99, 230, 190, 0.9)');
      gr.addColorStop(0.7, 'rgba(116, 192, 252, 0.6)');
      gr.addColorStop(1, 'rgba(116, 192, 252, 0)');
      return gr;
    });
    ctx.fillStyle = pillarG;
    for (let x = 18; x < viewW; x += 42) {
      const a = 0.04 + 0.06 * ((Math.sin(x * 0.045 + game.time * 1.4) + 1) * 0.5);
      const y0 = 2 + Math.sin(x * 0.025 + game.time * 0.5) * 12;
      const scY = 0.72 + Math.sin(x * 0.07 - game.time * 0.8) * 0.25;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(x, y0);
      ctx.scale(1, scY);
      ctx.fillRect(0, 0, 22, 96);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawNightScene() {
    skyGradient([[0, '#060f2a'], [0.55, '#142c58'], [1, '#2a4c7d']]);
    twinkle(ambient.nightStars, '#fffbe6', 0.02);
    drawAurora();

    // 月亮與雙層脈動光暈
    const moonX = viewW >= 520 ? viewW - 160 : Math.round(viewW * 0.74);
    const moonY = viewW >= 520 ? 96 : 120;
    const glow = Math.round(78 + Math.sin(game.time * 1.2) * 6);
    const g = cachedGradient(`moon:${moonX},${moonY},${glow}`, () => {
      const gr = ctx.createRadialGradient(moonX, moonY, 28, moonX, moonY, glow);
      gr.addColorStop(0, 'rgba(255, 249, 219, 0.5)');
      gr.addColorStop(1, 'rgba(255, 249, 219, 0)');
      return gr;
    });
    ctx.fillStyle = g;
    ctx.fillRect(moonX - glow, Math.max(0, moonY - glow), glow * 2, glow * 2);
    ctx.strokeStyle = 'rgba(255, 249, 219, 0.2)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 48, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fbf6dc';
    pixelDisc(moonX, moonY, 34);
    ctx.fillStyle = '#fffdf2';
    pixelDisc(moonX - 5, moonY - 5, 24);
    ctx.fillStyle = '#e4d9a8';
    for (const [dx, dy, r] of [[-10, -8, 8], [9, 6, 6], [-4, 14, 4], [12, -12, 4]]) pixelDisc(moonX + dx, moonY + dy, r, 2);

    // 上空星圖連線與銀邊月夜雲層 + 劃過上空的許願銀流星與滑翔雪鴞
    drawLayer(layers.nightSky, 6, 0.025);
    const stCycle = (game.time * 0.42) % 3.2;
    if (stCycle < 0.85) {
      const p = stCycle / 0.85;
      const sx = viewW * 0.68 - p * 220;
      const sy = 34 + p * 68;
      ctx.strokeStyle = `rgba(255, 251, 230, ${(1 - p) * 0.85})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 38, sy - 12);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(sx) - 1, Math.round(sy) - 1, 3, 3);
    }
    const owlSpan = Math.max(W, viewW) + 180;
    const gox = owlSpan - 70 - (((scene.scroll * 0.09 + game.time * 24 + 340) % owlSpan + owlSpan) % owlSpan);
    if (gox > -40 && gox < viewW + 40) {
      const goy = 112 + Math.sin(game.time * 2.2) * 6;
      const flap = Math.sin(game.time * 7) * 5;
      ctx.save();
      ctx.translate(gox, goy);
      ctx.fillStyle = '#d8e8f8';
      ctx.beginPath();
      ctx.ellipse(0, 0, 7, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e7f5ff';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-13, -flap);
      ctx.quadraticCurveTo(-5, -4, 0, 0);
      ctx.quadraticCurveTo(5, -4, 13, -flap);
      ctx.stroke();
      ctx.fillStyle = '#ffd43b';
      ctx.fillRect(-5, -1, 2, 2);
      ctx.restore();
    }

    drawLayer(layers.nightMountains, GROUND_Y - 270, 0.05);
    drawLayer(layers.nightFar, GROUND_Y - 255, 0.1);
    const mist = cachedGradient('mist', () => {
      const gr = ctx.createLinearGradient(0, GROUND_Y - 170, 0, GROUND_Y);
      gr.addColorStop(0, 'rgba(120, 175, 225, 0)');
      gr.addColorStop(1, 'rgba(120, 175, 225, 0.26)');
      return gr;
    });
    ctx.fillStyle = mist;
    ctx.fillRect(0, GROUND_Y - 170, viewW, 170);

    const nearY = GROUND_Y - 205;
    drawLayer(layers.nightNear, nearY, 0.25);
    const nearOff = (((scene.scroll * 0.25) % TILE) + TILE) % TILE;
    // 樹枝貓頭鷹眨動金瞳
    if (Math.sin(game.time * 1.9) > -0.82) {
      ctx.fillStyle = '#ffd43b';
      for (const owl of nightOwls) {
        for (let shift = -nearOff; shift < viewW; shift += TILE) {
          const ox = owl.x + shift;
          if (ox < -20 || ox > viewW + 20) continue;
          ctx.fillRect(Math.round(ox - 3.5), Math.round(nearY + owl.y), 2.2, 2.2);
          ctx.fillRect(Math.round(ox + 1.3), Math.round(nearY + owl.y), 2.2, 2.2);
        }
      }
    }
    // 林間露營營火即時跳動火苗、暖光暈與上升火星
    for (const cf of nightCampfires) {
      for (let shift = -nearOff; shift < viewW; shift += TILE) {
        const fx = cf.x + shift;
        if (fx < -40 || fx > viewW + 40) continue;
        const fy = nearY + cf.y;
        const flick = Math.sin(game.time * 15 + cf.x) * 2.2;
        ctx.fillStyle = 'rgba(255, 146, 43, 0.24)';
        ctx.beginPath();
        ctx.arc(fx, fy - 7, 22 + flick, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff6b35';
        ctx.beginPath();
        ctx.moveTo(fx - 8, fy);
        ctx.quadraticCurveTo(fx - 5, fy - 16, fx + flick * 0.5, fy - 20 - flick);
        ctx.quadraticCurveTo(fx + 6, fy - 15, fx + 8, fy);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffd43b';
        ctx.beginPath();
        ctx.moveTo(fx - 4.5, fy);
        ctx.lineTo(fx - flick * 0.3, fy - 13 - flick * 0.5);
        ctx.lineTo(fx + 4.5, fy);
        ctx.closePath();
        ctx.fill();
        // 飄升小火星
        ctx.fillStyle = '#fff3bf';
        for (let k = 0; k < 3; k++) {
          const sp = (game.time * 1.4 + k * 0.33) % 1;
          ctx.fillRect(Math.round(fx + Math.sin(sp * 8 + k) * 5), Math.round(fy - 14 - sp * 24), 2, 2);
        }
      }
    }

    // 螢火蟲（涵蓋林間與上半空）
    for (let i = 0; i < ambient.fireflies.length; i++) {
      const f = ambient.fireflies[i];
      if (f.x > viewW + 12) continue;
      const fy = i % 3 === 0 ? f.y * 0.48 : f.y;
      const a = (Math.sin(game.time * 3 + f.phase) + 1) / 2;
      if (a < 0.15) continue;
      ctx.globalAlpha = a;
      ctx.drawImage(getFireflyGlow(), f.x - 10, fy - 10, 20, 20);
      ctx.globalAlpha = 1;
      ctx.fillStyle = `rgba(240, 255, 200, ${a})`;
      ctx.fillRect(Math.round(f.x) - 1, Math.round(fy) - 1, 2, 2);
    }
    drawLayer(layers.nightTufts, GROUND_Y - 52, 0.55);
    drawVignette('night');
  }

  function drawCityScene() {
    skyGradient([[0, '#0b0424'], [0.5, '#341058'], [1, '#ff5fa2']]);
    twinkle(ambient.nightStars, 'rgba(255, 220, 255, 0.8)', 0.02);
    // 上空霓虹映照夜雲與賽博飛艇層
    drawLayer(layers.citySky, 8, 0.035);
    // 探照燈光束
    const slLeft = Math.round(viewW * 0.24);
    const slRight = Math.round(viewW * 0.76);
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

    // 上空巡邏的霓虹四軸無人機（含下方微光掃描錐與閃爍警示燈）
    const dSpan = Math.max(W, viewW) + 180;
    for (const [seed, baseY, col] of [[150, 68, '#22d3ee'], [610, 126, '#ff4fd8']]) {
      const dx = dSpan - 60 - (((scene.scroll * 0.11 + game.time * 34 + seed) % dSpan + dSpan) % dSpan);
      if (dx < -40 || dx > viewW + 40) continue;
      const dy = baseY + Math.sin(game.time * 2.8 + seed) * 5;
      ctx.save();
      ctx.translate(dx, dy);
      ctx.fillStyle = 'rgba(34, 211, 238, 0.10)';
      ctx.beginPath();
      ctx.moveTo(-2, 3);
      ctx.lineTo(2, 3);
      ctx.lineTo(14, 34);
      ctx.lineTo(-14, 34);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#140b2e';
      ctx.fillRect(-10, -2, 20, 4);
      ctx.fillRect(-13, -4, 6, 1.8);
      ctx.fillRect(7, -4, 6, 1.8);
      ctx.fillStyle = Math.floor(game.time * 6 + seed) % 2 === 0 ? col : '#ffffff';
      ctx.fillRect(-2, -1, 4, 2.5);
      ctx.restore();
    }

    // 飛行車光軌（分層涵蓋上空與中景航道）
    for (let i = 0; i < ambient.cars.length; i++) {
      const car = ambient.cars[i];
      if (car.x > viewW + 60 || car.x < -60) continue;
      const cy = i % 2 === 0 ? 48 + (car.y % 115) : car.y;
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
      ctx.fillRect(Math.min(0, -dir * 50), cy - 1.5, 50, 3);
      ctx.restore();
      ctx.fillStyle = '#fff';
      ctx.fillRect(car.x - 2, cy - 2, 4, 4);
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
    // 雙圈冰塵土星環（後半圈）
    for (const [rxM, ryM, lw, col] of [
      [1.95, 0.48, 3.5, 'rgba(255, 180, 210, 0.45)'],
      [1.68, 0.41, 4.5, 'rgba(255, 224, 175, 0.82)'],
    ]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * rxM, r * ryM, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
    // 氣態巨行星本體與雲帶條紋
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.clip();
    const g = cachedGradient(`planet:${r}`, () => {
      const gr = ctx.createRadialGradient(-r * 0.38, -r * 0.38, r * 0.08, 0, 0, r);
      gr.addColorStop(0, '#ffd8a8');
      gr.addColorStop(0.55, '#f08c5b');
      gr.addColorStop(1, '#7a2e63');
      return gr;
    });
    ctx.fillStyle = g;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.fillStyle = 'rgba(255, 243, 191, 0.22)';
    ctx.fillRect(-r, -r * 0.42, r * 2, r * 0.16);
    ctx.fillRect(-r, r * 0.12, r * 2, r * 0.12);
    ctx.fillStyle = 'rgba(72, 18, 68, 0.25)';
    ctx.fillRect(-r, -r * 0.12, r * 2, r * 0.18);
    ctx.restore();
    // 雙圈土星環（前半圈）
    for (const [rxM, ryM, lw, col] of [
      [1.95, 0.48, 3.5, 'rgba(255, 180, 210, 0.52)'],
      [1.68, 0.41, 4.5, 'rgba(255, 224, 175, 0.88)'],
    ]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * rxM, r * ryM, 0, 0, Math.PI);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSpaceScene() {
    skyGradient([[0, '#04010d'], [0.55, '#110930'], [1, '#22104f']]);
    drawLayer(layers.spaceFar, 0, 0.03);

    // 遠方螺旋星系（上移至上空 y = 108，讓上半部宇宙深邃壯麗）
    const gal = layers.galaxy;
    const gx = viewW + 140 - ((scene.scroll * 0.015 + 520) % (viewW + 280));
    ctx.save();
    ctx.globalAlpha = 0.88;
    ctx.translate(gx, 108);
    ctx.rotate(-0.35 + Math.sin(game.time * 0.05) * 0.03);
    ctx.drawImage(gal.canvas, -gal.size / 2, -gal.size / 2, gal.size, gal.size);
    ctx.restore();

    drawLayer(layers.spaceNear, 0, 0.1);
    twinkle(ambient.spaceStars, '#ffffff', 0.1);

    // 高空紫紅冰環矮行星（位於 y = 68）
    const dpx = viewW + 100 - ((scene.scroll * 0.032 + 160) % (viewW + 200));
    ctx.save();
    ctx.translate(dpx, 68);
    ctx.rotate(0.28);
    ctx.strokeStyle = 'rgba(185, 145, 255, 0.55)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 32, 8, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#9c36b5';
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e599f7';
    ctx.beginPath();
    ctx.arc(-4, -4, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, 0, 32, 8, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();

    // 主土星巨行星與大氣光暈
    const px = viewW + 160 - ((scene.scroll * 0.05 + 300) % (viewW + 320));
    ctx.save();
    ctx.translate(px, 146);
    ctx.fillStyle = cachedGradient('atm', () => {
      const gr = ctx.createRadialGradient(0, 0, 40, 0, 0, 92);
      gr.addColorStop(0, 'rgba(255, 175, 125, 0.36)');
      gr.addColorStop(1, 'rgba(255, 175, 125, 0)');
      return gr;
    });
    ctx.fillRect(-92, -92, 184, 184);
    ctx.restore();
    drawRingedPlanet(px, 146, 44, -0.25 + Math.sin(game.time * 0.4) * 0.06);

    // 碧藍海洋行星與環繞小衛星（上移至 y = 258 避開月面基地）
    const mx = viewW + 80 - ((scene.scroll * 0.085 + 650) % (viewW + 160));
    ctx.save();
    ctx.translate(mx, 258);
    ctx.fillStyle = cachedGradient('smallplanet', () => {
      const gr = ctx.createRadialGradient(-7, -7, 2, 0, 0, 23);
      gr.addColorStop(0, '#96f2d7');
      gr.addColorStop(0.6, '#22b8cf');
      gr.addColorStop(1, '#1864ab');
      return gr;
    });
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.fillRect(-14, -7, 22, 3.5);
    ctx.fillRect(-10, 4, 18, 2.5);
    // 環繞運行的小衛星
    const orbA = game.time * 1.1;
    ctx.fillStyle = '#ffe8cc';
    ctx.beginPath();
    ctx.arc(Math.cos(orbA) * 34, Math.sin(orbA) * 10, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 上空與中空巡航的太空艦隊：(1) 太陽能軌道太空站、(2) 霓虹飛碟 UFO、(3) 復古探險小火箭
    const sSpan = Math.max(W, viewW) + 240;
    // (1) 軌道太空站（y = 82）
    const stx = sSpan - 90 - (((scene.scroll * 0.07 + game.time * 14 + 120) % sSpan + sSpan) % sSpan);
    if (stx > -60 && stx < viewW + 60) {
      const sty = 82 + Math.sin(game.time * 1.2) * 4;
      ctx.save();
      ctx.translate(stx, sty);
      ctx.rotate(-0.08);
      // 兩側金色太陽能板陣列
      ctx.fillStyle = '#1971c2';
      ctx.fillRect(-38, -7, 24, 14);
      ctx.fillRect(14, -7, 24, 14);
      ctx.strokeStyle = '#ffd43b';
      ctx.lineWidth = 1;
      ctx.strokeRect(-38, -7, 24, 14);
      ctx.strokeRect(14, -7, 24, 14);
      ctx.beginPath();
      ctx.moveTo(-26, -7);
      ctx.lineTo(-26, 7);
      ctx.moveTo(26, -7);
      ctx.lineTo(26, 7);
      ctx.moveTo(-38, 0);
      ctx.lineTo(38, 0);
      ctx.stroke();
      // 中央銀白太空艙與亮青舷窗
      ctx.fillStyle = '#dee2e6';
      roundRect(ctx, -11, -6, 22, 12, 3);
      ctx.fill();
      ctx.fillStyle = '#74f2ff';
      ctx.fillRect(-6, -2, 4, 4);
      ctx.fillRect(2, -2, 4, 4);
      if (Math.floor(game.time * 4) % 2 === 0) {
        ctx.fillStyle = '#ff4d6d';
        ctx.fillRect(-1.5, -11, 3, 3);
      }
      ctx.restore();
    }

    // (2) 發光外星小飛碟 UFO（y = 124）
    const ufx = sSpan - 90 - (((scene.scroll * 0.12 + game.time * 32 + 540) % sSpan + sSpan) % sSpan);
    if (ufx > -45 && ufx < viewW + 45) {
      const ufy = 124 + Math.sin(game.time * 3.2) * 7;
      ctx.save();
      ctx.translate(ufx, ufy);
      ctx.fillStyle = 'rgba(116, 242, 255, 0.55)';
      ctx.beginPath();
      ctx.arc(0, -3, 9, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#adb5bd';
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      const uCols = ['#4de8ff', '#ff5ec8', '#ffd43b'];
      const step = Math.floor(game.time * 8);
      for (let k = -1; k <= 1; k++) {
        ctx.fillStyle = uCols[(k + 1 + step) % 3];
        ctx.beginPath();
        ctx.arc(k * 9, 0.5, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // (3) 復古紅白探險小火箭（y = 204，朝左前飛行並噴出電漿尾焰）
    const rkx = sSpan - 90 - (((scene.scroll * 0.14 + game.time * 42 + 860) % sSpan + sSpan) % sSpan);
    if (rkx > -50 && rkx < viewW + 50) {
      const rky = 204 + Math.sin(game.time * 2.4) * 5;
      ctx.save();
      ctx.translate(rkx, rky);
      // 噴射尾焰
      const fl = 9 + Math.sin(game.time * 28) * 4;
      ctx.fillStyle = '#ff922b';
      ctx.beginPath();
      ctx.moveTo(13, -3.5);
      ctx.lineTo(13 + fl * 1.4, 0);
      ctx.lineTo(13, 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff3bf';
      ctx.beginPath();
      ctx.moveTo(13, -2);
      ctx.lineTo(13 + fl * 0.8, 0);
      ctx.lineTo(13, 2);
      ctx.closePath();
      ctx.fill();
      // 紅色尾翼與白色火箭艙體
      ctx.fillStyle = '#fa5252';
      ctx.beginPath();
      ctx.moveTo(6, -5);
      ctx.lineTo(14, -10);
      ctx.lineTo(13, 0);
      ctx.lineTo(14, 10);
      ctx.lineTo(6, 5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f8f9fa';
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fa5252';
      ctx.beginPath();
      ctx.arc(-10, 0, 5.2, Math.PI * 0.55, Math.PI * 1.45);
      ctx.fill();
      ctx.fillStyle = '#4de8ff';
      ctx.beginPath();
      ctx.arc(-1, 0, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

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

    // 遠方月面環形山脈 + 立體隕石帶 + 月面穹頂太空基地與雷達閃爍信標
    drawLayer(layers.spaceHorizon, GROUND_Y - 150, 0.12);
    drawLayer(layers.spaceAsteroids, 14, 0.34);
    const baseY = GROUND_Y - 120;
    drawLayer(layers.spaceBase, baseY, 0.24);
    const bOff = (((scene.scroll * 0.24) % TILE) + TILE) % TILE;
    if (Math.sin(game.time * 5) > -0.2) {
      ctx.fillStyle = '#4de8ff';
      for (const d of spaceDishes) {
        for (let shift = -bOff; shift < viewW; shift += TILE) {
          const dx = d.x + shift;
          if (dx < -20 || dx > viewW + 20) continue;
          ctx.beginPath();
          ctx.arc(dx, baseY + d.y, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    drawVignette('space');
  }

  function drawFlyingBirds(color) {
    ctx.strokeStyle = color;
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
  }

  function drawVFlock(cx, cy, count, span, col, phase) {
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.7;
    ctx.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const side = i === 0 ? 0 : i % 2 === 1 ? 1 : -1;
      const rank = Math.ceil(i / 2);
      const bx = cx + rank * span * 1.15;
      const by = cy + side * rank * span * 0.62;
      const flap = Math.sin(game.time * 8.5 + phase + i * 0.7) * 3.2;
      ctx.beginPath();
      ctx.moveTo(bx - 5, by - flap);
      ctx.quadraticCurveTo(bx - 2, by - 1.5, bx, by);
      ctx.quadraticCurveTo(bx + 2, by - 1.5, bx + 5, by - flap);
      ctx.stroke();
    }
  }

  function drawSunsetScene() {
    skyGradient([[0, '#2b1055'], [0.42, '#b83b5e'], [0.78, '#f08a5d'], [1, '#ffd166']]);
    const sunX = Math.round(viewW * 0.5);
    const horizonY = GROUND_Y - 108;
    const sun = cachedGradient(`sunsetSun:${sunX}`, () => {
      const gr = ctx.createRadialGradient(sunX, horizonY - 12, 24, sunX, horizonY - 12, 165);
      gr.addColorStop(0, 'rgba(255, 224, 102, 0.85)');
      gr.addColorStop(1, 'rgba(255, 120, 90, 0)');
      return gr;
    });
    ctx.fillStyle = sun;
    ctx.fillRect(sunX - 165, horizonY - 177, 330, 220);
    ctx.fillStyle = '#ffe066';
    pixelDisc(sunX, horizonY - 56, 54);
    ctx.fillStyle = '#fff3bf';
    pixelDisc(sunX, horizonY - 62, 36);

    // 雙層金邊晚霞雲、暮星與遠空熱氣球（涵蓋 y = 8..233）
    drawLayer(layers.sunsetClouds, 8, 0.035);

    // 高空排成人字形歸巢的海鳥群與悠閒海上拖曳傘
    const uSpan = Math.max(W, viewW) + 180;
    const fx = uSpan - 70 - (((scene.scroll * 0.08 + 140) % uSpan + uSpan) % uSpan);
    if (fx > -60 && fx < viewW + 60) drawVFlock(fx, 72, 5, 11, 'rgba(43, 16, 85, 0.78)', 0.4);
    const px = uSpan - 70 - (((scene.scroll * 0.06 + 520) % uSpan + uSpan) % uSpan);
    if (px > -50 && px < viewW + 50) {
      const py = 114 + Math.sin(game.time * 1.5) * 5;
      ctx.save();
      ctx.translate(px, py);
      ctx.fillStyle = '#ff5ec8';
      ctx.beginPath();
      ctx.arc(0, 0, 16, Math.PI * 1.05, -Math.PI * 0.05);
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(0, 0, 9, Math.PI * 1.05, -Math.PI * 0.05);
      ctx.fill();
      ctx.strokeStyle = 'rgba(43, 16, 85, 0.65)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-13, 0);
      ctx.lineTo(-2, 16);
      ctx.moveTo(13, 0);
      ctx.lineTo(2, 16);
      ctx.stroke();
      ctx.fillStyle = '#2b1055';
      ctx.fillRect(-2, 15, 4, 5);
      ctx.restore();
    }

    // 海平面與夕陽金色波光倒影
    const sea = cachedGradient('sunsetSea', () => {
      const gr = ctx.createLinearGradient(0, horizonY, 0, GROUND_Y);
      gr.addColorStop(0, '#5e2366');
      gr.addColorStop(0.5, '#3b1c55');
      gr.addColorStop(1, '#1e3a5f');
      return gr;
    });
    ctx.fillStyle = sea;
    ctx.fillRect(0, horizonY, viewW, GROUND_Y - horizonY);
    ctx.fillStyle = 'rgba(255, 214, 102, 0.55)';
    for (let i = 0; i < 8; i++) {
      const wy = horizonY + 5 + i * 12;
      const ww = Math.max(18, 96 - i * 9 + Math.sin(game.time * 3 + i) * 10);
      const wx = sunX - ww / 2 + Math.sin(game.time * 2.2 + i * 1.3) * 8;
      ctx.fillRect(Math.round(wx), wy, Math.round(ww), 3);
    }

    drawLayer(layers.sunsetIslands, horizonY - 155, 0.06);
    // 遠海躍出波面的海豚剪影
    const dSpan = Math.max(W, viewW) + 120;
    const dx = dSpan - 60 - (((scene.scroll * 0.14 + 260) % dSpan + dSpan) % dSpan);
    const arcPhase = (game.time * 1.3) % (Math.PI * 2);
    if (Math.sin(arcPhase) > 0 && dx > -30 && dx < viewW + 30) {
      const dy = horizonY + 18 - Math.sin(arcPhase) * 22;
      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(-Math.cos(arcPhase) * 0.55);
      ctx.fillStyle = '#240b33';
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 4.5, 0, 0, Math.PI * 2);
      ctx.moveTo(2, -3);
      ctx.lineTo(-3, -9);
      ctx.lineTo(-4, -3);
      ctx.moveTo(11, 0);
      ctx.lineTo(16, -4);
      ctx.lineTo(15, 4);
      ctx.fill();
      ctx.restore();
    }
    drawFlyingBirds('#2b1055');
    drawLayer(layers.sunsetShore, GROUND_Y - 145, 0.18);
    drawLayer(layers.sunsetPalms, GROUND_Y - 195, 0.3);
    drawVignette('sunset');
  }

  function drawDesertScene() {
    skyGradient([[0, '#b85414'], [0.48, '#f09848'], [1, '#fae588']]);
    const sunX = viewW >= 520 ? viewW - 125 : Math.round(viewW * 0.75);
    const sunY = viewW >= 520 ? 88 : 114;
    // 上空斜射金色陽光束
    ctx.save();
    ctx.fillStyle = 'rgba(255, 248, 205, 0.11)';
    for (const [offA, wA] of [[-0.95, 0.14], [-0.55, 0.11], [-0.18, 0.13]]) {
      ctx.beginPath();
      ctx.moveTo(sunX, sunY);
      ctx.lineTo(sunX + Math.cos(Math.PI * 0.75 + offA) * 520, sunY + Math.sin(Math.PI * 0.75 + offA) * 520);
      ctx.lineTo(sunX + Math.cos(Math.PI * 0.75 + offA + wA) * 520, sunY + Math.sin(Math.PI * 0.75 + offA + wA) * 520);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    const sun = cachedGradient(`desertSun:${sunX},${sunY}`, () => {
      const gr = ctx.createRadialGradient(sunX, sunY, 18, sunX, sunY, 155);
      gr.addColorStop(0, 'rgba(255, 250, 210, 0.88)');
      gr.addColorStop(1, 'rgba(255, 210, 110, 0)');
      return gr;
    });
    ctx.fillStyle = sun;
    ctx.fillRect(sunX - 155, Math.max(0, sunY - 155), 310, 310);
    // 古埃及太陽神雙翼光環裝飾
    ctx.strokeStyle = 'rgba(255, 243, 191, 0.42)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 50, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 243, 191, 0.28)';
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(sunX + dir * 48, sunY - 6);
      ctx.lineTo(sunX + dir * 92, sunY - 16);
      ctx.lineTo(sunX + dir * 80, sunY + 4);
      ctx.lineTo(sunX + dir * 48, sunY + 8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#fff9db';
    pixelDisc(sunX, sunY, 35);

    // 上空暖金砂雲與皇家熱氣球層 + 展翅盤旋的荷魯斯沙漠獵鷹
    drawLayer(layers.desertSky, 10, 0.032);
    const fSpan = Math.max(W, viewW) + 160;
    for (const [seed, baseY, sc] of [[190, 74, 1], [620, 122, 0.8]]) {
      const hx = fSpan - 60 - (((scene.scroll * 0.09 + seed) % fSpan + fSpan) % fSpan);
      if (hx < -30 || hx > viewW + 30) continue;
      const hy = baseY + Math.sin(game.time * 1.8 + seed) * 7;
      const flap = Math.sin(game.time * 6 + seed) * 4.5;
      ctx.strokeStyle = '#6b3410';
      ctx.lineWidth = 2.4 * sc;
      ctx.beginPath();
      ctx.moveTo(hx - 14 * sc, hy - flap * sc);
      ctx.quadraticCurveTo(hx - 6 * sc, hy - 5 * sc, hx, hy);
      ctx.quadraticCurveTo(hx + 6 * sc, hy - 5 * sc, hx + 14 * sc, hy - flap * sc);
      ctx.stroke();
    }

    drawLayer(layers.desertPyramids, GROUND_Y - 235, 0.06);
    const heat = cachedGradient('desertHeat', () => {
      const gr = ctx.createLinearGradient(0, GROUND_Y - 195, 0, GROUND_Y - 55);
      gr.addColorStop(0, 'rgba(255, 232, 160, 0)');
      gr.addColorStop(1, 'rgba(255, 220, 130, 0.42)');
      return gr;
    });
    ctx.fillStyle = heat;
    ctx.fillRect(0, GROUND_Y - 195, viewW, 140);
    drawLayer(layers.desertRuins, GROUND_Y - 205, 0.15);
    drawLayer(layers.desertDunes, GROUND_Y - 125, 0.24);
    drawLayer(layers.desertCacti, GROUND_Y - 105, 0.36);
    ctx.fillStyle = 'rgba(255, 243, 191, 0.58)';
    for (const sd of ambient.sand) {
      if (sd.x > viewW + 20) continue;
      ctx.fillRect(Math.round(sd.x), Math.round(sd.y), Math.round(sd.len), 2);
    }
    drawVignette('desert');
  }

  function drawSnowScene() {
    skyGradient([[0, '#163d57'], [0.48, '#5aa9c2'], [1, '#dff4f8']]);
    // 極地淡彩冰光帶與垂直冰晶光柱
    const maxX = Math.ceil(viewW / 24) * 24;
    for (const [col, by, ph] of [
      ['rgba(144, 224, 239, 0.18)', 54, 0],
      ['rgba(202, 240, 248, 0.15)', 92, 2.1],
      ['rgba(180, 225, 255, 0.12)', 128, 3.8],
    ]) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(0, by + 34);
      for (let x = 0; x <= maxX; x += 24) {
        ctx.lineTo(x, by + Math.sin(x * 0.014 + game.time * 0.45 + ph) * 12);
      }
      for (let x = maxX; x >= 0; x -= 24) {
        ctx.lineTo(x, by + 28 + Math.sin(x * 0.014 + game.time * 0.45 + ph + 0.7) * 10);
      }
      ctx.closePath();
      ctx.fill();
    }
    // 雙層幻日冰晶日暈與冬陽
    const sunX = viewW >= 520 ? 150 : Math.round(viewW * 0.28);
    const sunY = viewW >= 520 ? 92 : 114;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 56, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(224, 251, 252, 0.18)';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 82, 0, Math.PI * 2);
    ctx.stroke();
    // 幻日左右亮斑（Sundogs）
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.arc(sunX - 56, sunY, 4.5, 0, Math.PI * 2);
    ctx.arc(sunX + 56, sunY, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    pixelDisc(sunX, sunY, 42);
    ctx.fillStyle = '#f8fdff';
    pixelDisc(sunX, sunY, 25);

    // 上空冰晶雲帶、高山觀光纜車索道與南飛雪雁隊列
    drawLayer(layers.snowSky, 8, 0.032);
    const gSpan = Math.max(W, viewW) + 180;
    const gx = gSpan - 70 - (((scene.scroll * 0.075 + 310) % gSpan + gSpan) % gSpan);
    if (gx > -60 && gx < viewW + 60) drawVFlock(gx, 66, 5, 11, 'rgba(255, 255, 255, 0.85)', 1.2);

    drawLayer(layers.snowPeaks, GROUND_Y - 270, 0.05);
    drawClouds(true);
    drawLayer(layers.snowPines, GROUND_Y - 185, 0.16);
    drawLayer(layers.snowDrifts, GROUND_Y - 96, 0.34);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    for (let i = 0; i < ambient.snowflakes.length; i++) {
      const s = ambient.snowflakes[i];
      if (s.x > viewW + 10) continue;
      const sx = Math.round(s.x);
      const sy = Math.round(s.y);
      if (i % 4 === 0) {
        // 十字冰晶雪花
        ctx.fillRect(sx - 3, sy, 7, 1.5);
        ctx.fillRect(sx, sy - 3, 1.5, 7);
      } else {
        ctx.fillRect(sx, sy, s.size, s.size);
      }
    }
    drawVignette('snow');
  }

  function drawGraveyardScene() {
    skyGradient([[0, '#090314'], [0.5, '#251046'], [1, '#521f75']]);
    twinkle(ambient.nightStars, '#e5dbff', 0.02);
    const moonX = viewW >= 520 ? viewW - 155 : Math.round(viewW * 0.72);
    const moonY = viewW >= 520 ? 100 : 120;
    const glow = cachedGradient(`graveMoon:${moonX},${moonY}`, () => {
      const gr = ctx.createRadialGradient(moonX, moonY, 28, moonX, moonY, 125);
      gr.addColorStop(0, 'rgba(255, 169, 77, 0.62)');
      gr.addColorStop(1, 'rgba(255, 107, 53, 0)');
      return gr;
    });
    ctx.fillStyle = glow;
    ctx.fillRect(moonX - 125, Math.max(0, moonY - 125), 250, 250);
    ctx.fillStyle = '#ff9e00';
    pixelDisc(moonX, moonY, 44);
    ctx.fillStyle = '#ffd166';
    pixelDisc(moonX - 5, moonY - 5, 34);
    // 月面暗紋與飄過的紫夜薄雲
    ctx.fillStyle = 'rgba(217, 119, 6, 0.42)';
    for (const [dx, dy, r] of [[12, 10, 7], [-14, 12, 5], [8, -14, 5]]) pixelDisc(moonX + dx, moonY + dy, r, 2);

    // 上空詭譎紫黑橘邊雷雲與漂浮萬聖天燈層
    drawLayer(layers.graveSky, 6, 0.036);

    const wispOff = Math.sin(game.time * 0.4) * 14;
    ctx.fillStyle = 'rgba(38, 17, 71, 0.48)';
    ctx.fillRect(Math.round(moonX - 56 + wispOff), moonY + 14, 76, 7);
    ctx.fillRect(Math.round(moonX - 24 - wispOff * 0.7), moonY - 22, 68, 5);

    // 高空騎掃帚飛越月夜的小魔女剪影（附尖帽、披風與星塵尾跡）
    const wSpan = Math.max(W, viewW) + 200;
    const wx = wSpan - 80 - (((scene.scroll * 0.11 + game.time * 26 + 180) % wSpan + wSpan) % wSpan);
    if (wx > -50 && wx < viewW + 50) {
      const wy = 88 + Math.sin(game.time * 2.2) * 8;
      ctx.save();
      ctx.translate(wx, wy);
      ctx.strokeStyle = '#120524';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-18, 4);
      ctx.lineTo(16, -2);
      ctx.stroke();
      // 掃帚刷毛
      ctx.fillStyle = '#240b3b';
      ctx.beginPath();
      ctx.moveTo(14, -2);
      ctx.lineTo(24, -7);
      ctx.lineTo(23, 3);
      ctx.closePath();
      ctx.fill();
      // 魔女披風、身體與尖巫師帽
      ctx.fillStyle = '#120524';
      ctx.beginPath();
      ctx.moveTo(-4, -9);
      ctx.lineTo(10, -1);
      ctx.lineTo(2, 4);
      ctx.lineTo(-6, 1);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-4, -12, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-11, -14);
      ctx.lineTo(3, -14);
      ctx.lineTo(-2, -25);
      ctx.closePath();
      ctx.fill();
      // 星塵金光尾跡
      ctx.fillStyle = 'rgba(255, 214, 102, 0.75)';
      for (let k = 1; k <= 3; k++) {
        ctx.fillRect(22 + k * 7, -3 + Math.sin(game.time * 9 + k) * 3, 2.2, 2.2);
      }
      ctx.restore();
    }

    drawLayer(layers.graveHills, GROUND_Y - 245, 0.06);
    drawLayer(layers.graveMid, GROUND_Y - 175, 0.15);
    // 飛舞蝙蝠（帶發光小黃眼）
    ctx.strokeStyle = '#07020f';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    for (const b of ambient.bats) {
      if (b.x > viewW + 24) continue;
      const flapY = Math.sin(game.time * 14 + b.phase) * b.size * 0.75;
      ctx.beginPath();
      ctx.moveTo(b.x - b.size, b.y - flapY);
      ctx.quadraticCurveTo(b.x - b.size * 0.45, b.y - b.size * 0.48, b.x, b.y);
      ctx.quadraticCurveTo(b.x + b.size * 0.45, b.y - b.size * 0.48, b.x + b.size, b.y - flapY);
      ctx.stroke();
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(Math.round(b.x) - 1, Math.round(b.y) - 1, 2, 2);
    }
    const mist = cachedGradient('graveMist', () => {
      const gr = ctx.createLinearGradient(0, GROUND_Y - 155, 0, GROUND_Y);
      gr.addColorStop(0, 'rgba(155, 93, 229, 0)');
      gr.addColorStop(1, 'rgba(155, 93, 229, 0.36)');
      return gr;
    });
    ctx.fillStyle = mist;
    ctx.fillRect(0, GROUND_Y - 155, viewW, 155);
    drawLayer(layers.graveStones, GROUND_Y - 155, 0.26);
    // 幽靈鬼火（青綠與紫粉雙色飄浮）
    for (let i = 0; i < ambient.fireflies.length; i++) {
      const f = ambient.fireflies[i];
      if (f.x > viewW + 12) continue;
      const a = (Math.sin(game.time * 3.2 + f.phase) + 1) / 2;
      if (a < 0.2) continue;
      ctx.globalAlpha = a * 0.75;
      ctx.drawImage(getFireflyGlow(), f.x - 9, f.y - 9, 18, 18);
      ctx.globalAlpha = 1;
      ctx.fillStyle = i % 2 === 0 ? `rgba(114, 239, 221, ${a})` : `rgba(224, 170, 255, ${a})`;
      ctx.fillRect(Math.round(f.x) - 2, Math.round(f.y) - 2, 4, 4);
    }
    drawVignette('graveyard');
  }

  function drawVolcanoScene() {
    skyGradient([[0, '#140406'], [0.42, '#4a0d16'], [0.78, '#a62626'], [1, '#ff7b29']]);
    drawLayer(layers.volcanoSmoke, 0, 0.04);

    // 上空偶發閃爍的火山雷雲電光與盤旋火龍（Wyvern）剪影、噴射火球流星
    const vSpan = Math.max(W, viewW) + 200;
    if (Math.sin(game.time * 5.3) > 0.86) {
      const lx = Math.round(viewW * 0.38);
      ctx.strokeStyle = 'rgba(255, 243, 191, 0.8)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(lx, 34);
      ctx.lineTo(lx - 14, 62);
      ctx.lineTo(lx + 5, 70);
      ctx.lineTo(lx - 12, 106);
      ctx.stroke();
    }
    for (const [seed, baseY, sc] of [[180, 88, 1], [660, 134, 0.76]]) {
      const dx = vSpan - 80 - (((scene.scroll * 0.095 + game.time * 22 + seed) % vSpan + vSpan) % vSpan);
      if (dx < -45 || dx > viewW + 45) continue;
      const dy = baseY + Math.sin(game.time * 2.1 + seed) * 7;
      const flap = Math.sin(game.time * 6.5 + seed) * 9;
      ctx.save();
      ctx.translate(dx, dy);
      ctx.scale(sc, sc);
      // 熾熱半透明火翼膜
      ctx.fillStyle = 'rgba(255, 115, 45, 0.58)';
      ctx.beginPath();
      ctx.moveTo(-5, -2);
      ctx.lineTo(6, -16 - flap);
      ctx.lineTo(14, -2);
      ctx.closePath();
      ctx.fill();
      // 黑曜龍身、長尾與翼骨剪影
      ctx.fillStyle = '#24060a';
      ctx.beginPath();
      ctx.ellipse(0, 0, 13, 4.2, 0, 0, Math.PI * 2);
      ctx.moveTo(-12, 0);
      ctx.lineTo(-23, -3.5);
      ctx.lineTo(-18, 2.5);
      ctx.moveTo(11, 0);
      ctx.lineTo(27, 4.5);
      ctx.lineTo(12, 2.2);
      ctx.fill();
      ctx.strokeStyle = '#ff922b';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-4, -2);
      ctx.lineTo(6, -16 - flap);
      ctx.stroke();
      ctx.fillStyle = '#ffd43b';
      ctx.fillRect(-17, -2.5, 2.2, 2.2);
      ctx.restore();
    }
    // 高空劃過的熾熱火山熔岩火球
    const fbx = vSpan - 60 - (((scene.scroll * 0.16 + game.time * 95 + 410) % vSpan + vSpan) % vSpan);
    if (fbx > -40 && fbx < viewW + 40) {
      const fby = 64 + ((viewW - fbx) * 0.09);
      ctx.strokeStyle = 'rgba(255, 146, 43, 0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(fbx, fby);
      ctx.lineTo(fbx + 28, fby - 10);
      ctx.stroke();
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.arc(fbx, fby, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }

    drawLayer(layers.volcanoCones, GROUND_Y - 335, 0.06);
    drawLayer(layers.volcanoMid, GROUND_Y - 195, 0.14);
    const lavaGlow = cachedGradient('volcanoGlow', () => {
      const gr = ctx.createLinearGradient(0, GROUND_Y - 170, 0, GROUND_Y);
      gr.addColorStop(0, 'rgba(255, 107, 53, 0)');
      gr.addColorStop(1, 'rgba(255, 146, 43, 0.45)');
      return gr;
    });
    ctx.fillStyle = lavaGlow;
    ctx.fillRect(0, GROUND_Y - 170, viewW, 170);
    drawLayer(layers.volcanoCrags, GROUND_Y - 145, 0.26);
    for (let i = 0; i < ambient.embers.length; i++) {
      const em = ambient.embers[i];
      if (em.x > viewW + 10) continue;
      const a = 0.45 + 0.55 * ((Math.sin(game.time * 7 + em.sway) + 1) / 2);
      ctx.globalAlpha = a;
      ctx.fillStyle = i % 5 === 0 ? '#3d1518' : em.warm ? '#fff3bf' : '#ff6b35';
      ctx.fillRect(Math.round(em.x), Math.round(em.y), em.size, em.size);
    }
    ctx.globalAlpha = 1;
    drawVignette('volcano');
  }

  function drawSkyScene() {
    skyGradient([[0, '#1e6091'], [0.48, '#4ea8de'], [1, '#caf0f8']]);
    // 天頂傾瀉而下的柔和聖光束
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    for (const [rx0, rw] of [[viewW * 0.2, 56], [viewW * 0.54, 72], [viewW * 0.82, 48]]) {
      ctx.beginPath();
      ctx.moveTo(rx0, 0);
      ctx.lineTo(rx0 + rw, 0);
      ctx.lineTo(rx0 + rw + 68, 250);
      ctx.lineTo(rx0 + 42, 250);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 彩虹拱橋（維持原樣不動）
    const rx = viewW * 0.5;
    const ry = GROUND_Y - 40;
    const rr = Math.max(220, Math.min(360, viewW * 0.62));
    const rainbow = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93'];
    ctx.save();
    ctx.globalAlpha = 0.24;
    ctx.lineWidth = 7;
    for (let i = 0; i < rainbow.length; i++) {
      ctx.strokeStyle = rainbow[i];
      ctx.beginPath();
      ctx.arc(rx, ry, rr - i * 7, Math.PI, 0);
      ctx.stroke();
    }
    ctx.restore();

    // 天頂雲冠、懸浮星環涼亭、遠方天空城堡與遠雲（上移至 y = 10 填滿上空）
    drawLayer(layers.skyFar, 10, 0.04);

    // 悠閒飄行的天空熱氣球與高空皇家飛翼天船
    const span = Math.max(W, viewW) + 180;
    const shipX = span - 80 - (((scene.scroll * 0.065 + game.time * 16 + 380) % span + span) % span);
    if (shipX > -55 && shipX < viewW + 55) {
      const shipY = 68 + Math.sin(game.time * 1.6) * 4.5;
      ctx.save();
      ctx.translate(shipX, shipY);
      // 飛艇氣囊與金邊
      ctx.fillStyle = '#f8f9fa';
      ctx.beginPath();
      ctx.ellipse(0, -14, 24, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(-22, -15.5, 44, 3);
      // 吊索與木質飛翼船身
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-11, -6);
      ctx.lineTo(-9, 3);
      ctx.moveTo(11, -6);
      ctx.lineTo(9, 3);
      ctx.stroke();
      ctx.fillStyle = '#b07d4f';
      ctx.beginPath();
      ctx.moveTo(-18, 2);
      ctx.lineTo(18, 2);
      ctx.lineTo(12, 9);
      ctx.lineTo(-13, 9);
      ctx.closePath();
      ctx.fill();
      // 船側白色羽翼
      const wingY = Math.sin(game.time * 5) * 2.5;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-2, 4);
      ctx.lineTo(10, -2 - wingY);
      ctx.lineTo(6, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    for (const [seedX, baseY, sc, stripeCol] of [[180, 108, 1, '#ff8fab'], [590, 152, 0.78, '#4cc9f0']]) {
      const bx = span - 80 - (((scene.scroll * 0.055 + seedX) % span + span) % span);
      if (bx < -40 || bx > viewW + 40) continue;
      const by = baseY + Math.sin(game.time * 1.4 + seedX) * 5;
      ctx.save();
      ctx.translate(bx, by);
      ctx.scale(sc, sc);
      ctx.fillStyle = '#fff9db';
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = stripeCol;
      ctx.beginPath();
      ctx.ellipse(0, 0, 7, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(-15, -2, 30, 3);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-6, 13);
      ctx.lineTo(-4, 21);
      ctx.moveTo(6, 13);
      ctx.lineTo(4, 21);
      ctx.stroke();
      ctx.fillStyle = '#b07d4f';
      ctx.fillRect(-6, 21, 12, 6);
      ctx.restore();
    }

    // 主空島聖殿與動態流洩瀑布水花
    const islandY = GROUND_Y - 310;
    drawLayer(layers.skyIslands, islandY, 0.09);
    const wfOff = (((scene.scroll * 0.09) % TILE) + TILE) % TILE;
    const flow = (game.time * 92) % 36;
    for (const wf of skyWaterfalls) {
      for (let shift = -wfOff; shift < viewW; shift += TILE) {
        const x = wf.x + shift;
        if (x > viewW + 30 || x + wf.w < -30) continue;
        const wy = islandY + wf.y;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        for (let dy = flow; dy < wf.h - 22; dy += 36) {
          ctx.fillRect(Math.round(x + 4), Math.round(wy + dy), 3, 13);
          ctx.fillRect(Math.round(x + 12), Math.round(wy + ((dy + 18) % (wf.h - 22))), 3.5, 15);
        }
        const splash = 0.5 + 0.5 * Math.sin(game.time * 5 + wf.x);
        ctx.fillStyle = `rgba(255, 255, 255, ${0.35 + splash * 0.35})`;
        ctx.beginPath();
        ctx.arc(x + wf.w * 0.5, islandY + 296, 18 + splash * 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawClouds(true);
    drawFlyingBirds('#ffffff');
    // 飄浮金色光塵
    for (let i = 0; i < 10; i++) {
      const f = ambient.fireflies[i];
      if (!f || f.x > viewW + 10) continue;
      const a = 0.35 + 0.55 * ((Math.sin(game.time * 2.6 + f.phase) + 1) / 2);
      ctx.fillStyle = `rgba(255, 243, 176, ${a})`;
      ctx.fillRect(Math.round(f.x), Math.round(f.y * 0.72), 3, 3);
    }
    drawLayer(layers.skyCloudSea, GROUND_Y - 135, 0.26);
    drawVignette('sky');
  }

  const GROUND_STYLES = {
    day: { base: '#5fae4a', stripe: '#4e9a3c', top: '#7cc95f' },
    night: { base: '#24452f', stripe: '#1c3825', top: '#3d6b45' },
    city: { base: '#1c1533', stripe: '#2a2050', top: '#22d3ee' },
    space: { base: '#6b6f8a', stripe: '#5d6079', top: '#9aa0bd' },
    sunset: { base: '#e6b566', stripe: '#d49b4b', top: '#fff3d1' },
    desert: { base: '#c97b32', stripe: '#ad6323', top: '#f3c677' },
    snow: { base: '#90dbf4', stripe: '#72c3e0', top: '#ffffff' },
    graveyard: { base: '#1e1633', stripe: '#150f26', top: '#6c46a3' },
    volcano: { base: '#2b1114', stripe: '#47181d', top: '#ff6b35' },
    sky: { base: '#d8e8f8', stripe: '#bcd4ec', top: '#ffd166' },
  };

  function drawSceneBackground(idx) {
    const id = SCENES[idx].id;
    if (id === 'day') drawDayScene();
    else if (id === 'night') drawNightScene();
    else if (id === 'city') drawCityScene();
    else if (id === 'space') drawSpaceScene();
    else if (id === 'sunset') drawSunsetScene();
    else if (id === 'desert') drawDesertScene();
    else if (id === 'snow') drawSnowScene();
    else if (id === 'graveyard') drawGraveyardScene();
    else if (id === 'volcano') drawVolcanoScene();
    else drawSkyScene();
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
    } else if (id === 'volcano') {
      ctx.fillRect(0, GROUND_Y, viewW, 5);
      ctx.fillStyle = '#ffd166';
      for (let x = -tileOff; x < viewW; x += 16) ctx.fillRect(x, GROUND_Y + 1, 8, 2);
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
    // 10 大場景專屬華麗立體材質配色（含高光 spec、亮面 light、主色 mid、暗面 dark、深邊 edge、反光 bounce）
    day: { spec: '#c8f7c5', light: '#6ee06e', mid: '#2f9e44', dark: '#217331', edge: '#11421b', bounce: '#37b24d', cap: '#2b8a3e', rim: '#071c0c' },
    night: { spec: '#a8f5e8', light: '#4ecdc4', mid: '#1b6b66', dark: '#124745', edge: '#092829', bounce: '#2ca69f', cap: '#165955', rim: '#041618' },
    city: { spec: '#9fa8ff', light: '#5a52c4', mid: '#2a236e', dark: '#1a154a', edge: '#0d092b', bounce: '#4c3ec2', cap: '#251e66', rim: '#060417' },
    space: { spec: '#dbe4ff', light: '#7e92d6', mid: '#3b4878', dark: '#252e52', edge: '#131930', bounce: '#5c7cfa', cap: '#33406e', rim: '#080b18' },
    sunset: { spec: '#ffe0b2', light: '#ff965e', mid: '#d6532b', dark: '#9c3316', edge: '#5e1a08', bounce: '#ff7b47', cap: '#c24621', rim: '#290a03' },
    desert: { spec: '#fff3bf', light: '#f7ca6d', mid: '#cf8a29', dark: '#995f13', edge: '#5e3606', bounce: '#e6a845', cap: '#ba771e', rim: '#301903' },
    snow: { spec: '#ffffff', light: '#b5f2ff', mid: '#4aa3c7', dark: '#286c8c', edge: '#154259', bounce: '#8ce9f8', cap: '#378aad', rim: '#0a2330' },
    graveyard: { spec: '#d0bfff', light: '#8c63bd', mid: '#4b2d73', dark: '#311b4f', edge: '#1c0e30', bounce: '#6d469c', cap: '#3f2463', rim: '#0d051a' },
    volcano: { spec: '#8a4a52', light: '#59282f', mid: '#2e1317', dark: '#1c0a0d', edge: '#0f0406', bounce: '#7a2519', cap: '#3b181d', rim: '#080203' },
    sky: { spec: '#ffffff', light: '#f4f9ff', mid: '#cdddf0', dark: '#9ab3cf', edge: '#6882a1', bounce: '#e6f2ff', cap: '#dceafa', rim: '#354b66' },
    // 3 種隨機穿插的稀有華麗造型
    sakura: { spec: '#fff0f6', light: '#ffa8c5', mid: '#d94882', dark: '#9e2657', edge: '#631234', bounce: '#ff7aa8', cap: '#c73872', rim: '#330619' },
    amethyst: { spec: '#f3d9fa', light: '#c79eff', mid: '#7946e3', dark: '#4f27a8', edge: '#2b1269', bounce: '#9d6bff', cap: '#6837cf', rim: '#16073b' },
    royal: { spec: '#b2f2dd', light: '#42e3b4', mid: '#0b8a66', dark: '#065c43', edge: '#033828', bounce: '#20c997', cap: '#097556', rim: '#021f15' },
    // 特殊與獎勵型水管配色
    pipe: { spec: '#c8f7c5', light: '#6ee06e', mid: '#2f9e44', dark: '#217331', edge: '#11421b', bounce: '#37b24d', cap: '#2b8a3e', rim: '#071c0c' },
    gold: { spec: '#ffffff', light: '#fef08a', mid: '#eab308', dark: '#b45309', edge: '#78350f', bounce: '#fde047', cap: '#ca8a04', rim: '#361402' },
    ring: { spec: '#dbe4ff', light: '#91a7ff', mid: '#3b5bdb', dark: '#253996', edge: '#14205c', bounce: '#5c7cfa', cap: '#364fc7', rim: '#0a1036' },
    crystal: { spec: '#e3fafc', light: '#74f2ff', mid: '#2b6cb0', dark: '#1e3a8a', edge: '#111d4a', bounce: '#38d9ff', cap: '#2563eb', rim: '#090f2b' },
    moving: { spec: '#c3fae8', light: '#5ee6c0', mid: '#0ca678', dark: '#087554', edge: '#044733', bounce: '#20c997', cap: '#099268', rim: '#032117' },
    spike: { spec: '#ffffff', light: '#e9ecef', mid: '#868e96', dark: '#555c63', edge: '#2b3035', bounce: '#adb5bd', cap: '#6c757d', rim: '#16191c' },
  };

  function getPipePalette(p) {
    return PIPE_PALETTES[p.style] || PIPE_PALETTES[p.kind] || PIPE_PALETTES.pipe;
  }

  // 快取 8 階圓柱高光水平漸層（轉移座標後以 0..w 繪製，零每幀配置成本）
  function fillPipeCylinder(x, y, w, h, pal, styleKey) {
    if (h <= 0 || w <= 0) return;
    const grad = cachedGradient(`pCyl:${styleKey}:${Math.round(w)}`, () => {
      const gr = ctx.createLinearGradient(0, 0, w, 0);
      gr.addColorStop(0, pal.edge);
      gr.addColorStop(0.08, pal.dark);
      gr.addColorStop(0.21, pal.light);
      gr.addColorStop(0.3, pal.spec || '#ffffff');
      gr.addColorStop(0.42, pal.light);
      gr.addColorStop(0.64, pal.mid || pal.dark);
      gr.addColorStop(0.84, pal.edge);
      gr.addColorStop(0.94, pal.bounce || pal.dark);
      gr.addColorStop(1, pal.edge);
      return gr;
    });
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    // 高質感圓柱雙高光細條
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.fillRect(Math.round(w * 0.25), 0, Math.max(3, Math.round(w * 0.085)), h);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.fillRect(Math.round(w * 0.37), 0, 2, h);
    ctx.restore();
  }

  function drawSparkleStar(cx, cy, r, col = '#ffffff', glowCol = null) {
    if (glowCol) {
      ctx.fillStyle = glowCol;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.15, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.24, cy - r * 0.24);
    ctx.lineTo(cx + r, cy);
    ctx.lineTo(cx + r * 0.24, cy + r * 0.24);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r * 0.24, cy + r * 0.24);
    ctx.lineTo(cx - r, cy);
    ctx.lineTo(cx - r * 0.24, cy - r * 0.24);
    ctx.closePath();
    ctx.fill();
  }

  function drawMiniFlower(x, y, petalCol, centerCol = '#fff3bf', r = 6.8, isSakura = false) {
    // 醒目大尺寸 5 瓣立體花朵（含底影、深色外輪廓、雙層花瓣高光與立體花蕊）
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.beginPath();
    ctx.arc(x + 0.9, y + 1.4, r * 1.08, 0, Math.PI * 2);
    ctx.fill();
    // 深色描邊墊底讓花朵在亮色管身上也超清楚
    ctx.fillStyle = isSakura ? '#691033' : '#1b4332';
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r * 0.56, y + Math.sin(a) * r * 0.56, r * 0.56 + 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = petalCol;
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
      const px = x + Math.cos(a) * r * 0.56;
      const py = y + Math.sin(a) * r * 0.56;
      ctx.beginPath();
      ctx.arc(px, py, r * 0.53, 0, Math.PI * 2);
      ctx.fill();
      if (isSakura) {
        // 櫻花瓣尖微凹刻痕
        ctx.fillStyle = '#8c1d48';
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * r * 1.08, y + Math.sin(a) * r * 1.08, r * 0.16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = petalCol;
      }
    }
    // 花瓣內圈亮澤
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r * 0.46 - 0.4, y + Math.sin(a) * r * 0.46 - 0.5, r * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = isSakura ? '#c9184a' : '#d9480f';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = centerCol;
    ctx.beginPath();
    ctx.arc(x - 0.3, y - 0.3, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawMiniLeaf(x, y, angle, col, veinCol, scale = 1) {
    // 尖尾雙色立體嫩葉（附深色葉緣與清晰中脈）
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.moveTo(-7.5, 1.2);
    ctx.quadraticCurveTo(-1, -5.8, 8.5, 1.2);
    ctx.quadraticCurveTo(-1, 7.8, -7.5, 1.2);
    ctx.fill();

    ctx.fillStyle = veinCol;
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.quadraticCurveTo(-1, -6.2, 8.8, 0);
    ctx.quadraticCurveTo(-1, 6.2, -8, 0);
    ctx.fill();

    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(-6.8, 0);
    ctx.quadraticCurveTo(-1, -4.8, 7.4, 0);
    ctx.quadraticCurveTo(-1, 4.8, -6.8, 0);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.beginPath();
    ctx.moveTo(-6, -0.2);
    ctx.quadraticCurveTo(-1, -4.4, 6.6, -0.2);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = veinCol;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-5.8, 0);
    ctx.lineTo(5.8, 0);
    ctx.stroke();
    ctx.restore();
  }

  function drawGlowingMushroom(x, y, r, capDark, capLight, glowCol, tilt = 0) {
    // 奇幻夜光斑點小蘑菇（含柔光暈、奶油菌柄、暗色菌褶與亮白圓斑）
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.fillStyle = glowCol;
    ctx.beginPath();
    ctx.arc(0, -r * 0.2, r * 1.65, 0, Math.PI * 2);
    ctx.fill();
    // 菌柄
    ctx.fillStyle = '#071f21';
    roundRect(ctx, -r * 0.34 - 0.8, -1, r * 0.68 + 1.6, r * 1.05 + 1.6, 2);
    ctx.fill();
    ctx.fillStyle = '#f4fce3';
    roundRect(ctx, -r * 0.28, 0, r * 0.56, r * 0.98, 1.8);
    ctx.fill();
    // 菌傘底盤與立體傘面
    ctx.fillStyle = '#061a1c';
    ctx.beginPath();
    ctx.arc(0, 1, r + 1.2, Math.PI * 1.04, -Math.PI * 0.04);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = capDark;
    ctx.beginPath();
    ctx.arc(0, 0.8, r, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = capLight;
    ctx.beginPath();
    ctx.arc(-r * 0.12, 0.5, r * 0.78, Math.PI * 1.06, -Math.PI * 0.18);
    ctx.closePath();
    ctx.fill();
    // 發光菌斑
    ctx.fillStyle = '#ffffff';
    for (const [sx, sy, sr] of [[-r * 0.42, -r * 0.32, r * 0.18], [r * 0.08, -r * 0.58, r * 0.2], [r * 0.45, -r * 0.26, r * 0.15]]) {
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(1.1, sr), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawMiniGem(x, y, r, fillCol, hiCol = '#ffffff', bezelCol = '#ffd43b') {
    // 皇家八角立體切面寶石（含金屬鑲座、明暗切面與星芒反光）
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.arc(x + 0.8, y + 1.4, r + 2.6, 0, Math.PI * 2);
    ctx.fill();
    if (bezelCol) {
      ctx.fillStyle = '#1f1300';
      ctx.beginPath();
      ctx.moveTo(x, y - r - 3);
      ctx.lineTo(x + r + 3, y);
      ctx.lineTo(x, y + r + 3);
      ctx.lineTo(x - r - 3, y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = bezelCol;
      ctx.beginPath();
      ctx.moveTo(x, y - r - 2.1);
      ctx.lineTo(x + r + 2.1, y);
      ctx.lineTo(x, y + r + 2.1);
      ctx.lineTo(x - r - 2.1, y);
      ctx.closePath();
      ctx.fill();
    }
    // 寶石本體與明暗切面
    ctx.fillStyle = fillCol;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r, y);
    ctx.lineTo(x, y + r);
    ctx.lineTo(x - r, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x, y + r);
    ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r * 0.52, y - r * 0.12);
    ctx.lineTo(x, y + r * 0.12);
    ctx.lineTo(x - r * 0.72, y - r * 0.1);
    ctx.closePath();
    ctx.fill();
    // 檯面中心切面與星芒亮點
    ctx.fillStyle = fillCol;
    ctx.fillRect(x - r * 0.32, y - r * 0.32, r * 0.64, r * 0.64);
    ctx.fillStyle = hiCol;
    ctx.fillRect(x - r * 0.44, y - r * 0.56, Math.max(2, r * 0.42), Math.max(2, r * 0.42));
  }

  function drawStarfish(cx, cy, r, col, dotCol = '#fff3bf', rot = 0.16) {
    // 飽滿五腕立體珊瑚海星（含深色描邊、腕脊亮面與珍珠顆粒）
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    const traceStar = (rad, ox = 0, oy = 0) => {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rr = i % 2 === 0 ? rad : rad * 0.46;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const px = Math.cos(a) * rr + ox;
        const py = Math.sin(a) * rr + oy;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    traceStar(r + 1.2, 1, 1.4);
    ctx.fill();
    ctx.fillStyle = '#3d1308';
    traceStar(r + 1.1);
    ctx.fill();
    ctx.fillStyle = col;
    traceStar(r);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    traceStar(r * 0.58, -0.4, -0.4);
    ctx.fill();
    // 五腕珍珠棘點
    ctx.fillStyle = dotCol;
    ctx.beginPath();
    ctx.arc(0, 0, 1.7, 0, Math.PI * 2);
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
      ctx.moveTo(Math.cos(a) * r * 0.52 + 1.1, Math.sin(a) * r * 0.52);
      ctx.arc(Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52, 1.1, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.restore();
  }

  function drawScallopShell(cx, cy, r, col, ridgeCol) {
    // 立體扇形珍珠貝殼（含深色輪廓、五道放射肋紋與底部貝耳）
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.arc(0.8, 2.2, r + 1, Math.PI * 1.06, -Math.PI * 0.06);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = ridgeCol;
    ctx.beginPath();
    ctx.arc(0, 1.5, r + 1.1, Math.PI * 1.08, -Math.PI * 0.08);
    ctx.lineTo(3.2, r * 0.72);
    ctx.lineTo(-3.2, r * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(0, 1.5, r, Math.PI * 1.07, -Math.PI * 0.07);
    ctx.lineTo(2.4, r * 0.64);
    ctx.lineTo(-2.4, r * 0.64);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ridgeCol;
    ctx.lineWidth = 1.15;
    for (const dx of [-r * 0.68, -r * 0.34, 0, r * 0.34, r * 0.68]) {
      ctx.beginPath();
      ctx.moveTo(0, r * 0.58);
      ctx.lineTo(dx, -r * 0.62);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSnowflake(cx, cy, r) {
    // 六角雙分枝冰晶雪花徽章
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(15, 56, 84, 0.35)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.65;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-r, 0);
      ctx.lineTo(r, 0);
      for (const s of [-1, 1]) {
        ctx.moveTo(s * r * 0.66, -2.8);
        ctx.lineTo(s * r * 0.4, 0);
        ctx.lineTo(s * r * 0.66, 2.8);
      }
      ctx.stroke();
      ctx.rotate(Math.PI / 3);
    }
    ctx.fillStyle = '#e3fafc';
    ctx.beginPath();
    ctx.arc(0, 0, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawHexBolt(cx, cy, r, faceCol = '#dee2e6', rimCol = '#1b1f22') {
    // 真實六角鋼釘（含底影、六角金屬切面、墊圈與一字螺槽）
    ctx.save();
    ctx.translate(cx, cy);
    const hex = (rad, ox = 0, oy = 0) => {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 - Math.PI / 6;
        const px = Math.cos(a) * rad + ox;
        const py = Math.sin(a) * rad + oy;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    hex(r + 0.9, 0.8, 1.1);
    ctx.fill();
    ctx.fillStyle = rimCol;
    hex(r + 0.9);
    ctx.fill();
    ctx.fillStyle = faceCol;
    hex(r * 0.86);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.beginPath();
    ctx.arc(-r * 0.16, -r * 0.18, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#343a40';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.42, -r * 0.2);
    ctx.lineTo(r * 0.42, r * 0.2);
    ctx.stroke();
    ctx.restore();
  }

  function drawMiniGear(cx, cy, r, angle, col, rimCol, holeCol, teeth = 8) {
    // 蒸氣龐克鏤空輻條大黃銅齒輪
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.arc(1, 1.5, r + 3.2, 0, Math.PI * 2);
    ctx.fill();
    // 外齒圈描邊 + 金屬齒
    ctx.fillStyle = '#1f1200';
    for (let i = 0; i < teeth; i++) {
      ctx.rotate((Math.PI * 2) / teeth);
      ctx.fillRect(-2.7, -r - 3.6, 5.4, r * 2 + 7.2);
    }
    ctx.fillStyle = rimCol;
    for (let i = 0; i < teeth; i++) {
      ctx.rotate((Math.PI * 2) / teeth);
      ctx.fillRect(-2.1, -r - 2.9, 4.2, r * 2 + 5.8);
    }
    ctx.fillStyle = '#1f1200';
    ctx.beginPath();
    ctx.arc(0, 0, r + 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    // 內凹鏤空槽與十字輻條
    ctx.fillStyle = holeCol;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.66, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = col;
    ctx.fillRect(-r * 0.72, -1.5, r * 1.44, 3);
    ctx.fillRect(-1.5, -r * 0.72, 3, r * 1.44);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
    ctx.stroke();
    // 軸心鉚釘
    ctx.fillStyle = '#fff3bf';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCornerCobweb(ax, ay, dirX, dirY, size, withSpider = false, phase = 0) {
    // 哥德石柱管角大型多圈銀白蜘蛛網（跨接於突出的管口與管身轉角處，極度醒目）
    ctx.save();
    ctx.strokeStyle = 'rgba(243, 236, 255, 0.82)';
    ctx.lineWidth = 1.3;
    const angles = [0.06, 0.36, 0.72, 1.12, 1.48];
    ctx.beginPath();
    for (const a of angles) {
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax + dirX * Math.cos(a) * size, ay + dirY * Math.sin(a) * size);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(225, 212, 255, 0.72)';
    ctx.lineWidth = 1.15;
    for (const ring of [0.34, 0.62, 0.9]) {
      const rr = size * ring;
      ctx.beginPath();
      for (let i = 0; i < angles.length - 1; i++) {
        const a0 = angles[i];
        const a1 = angles[i + 1];
        const x0 = ax + dirX * Math.cos(a0) * rr;
        const y0 = ay + dirY * Math.sin(a0) * rr;
        const x1 = ax + dirX * Math.cos(a1) * rr;
        const y1 = ay + dirY * Math.sin(a1) * rr;
        const am = (a0 + a1) * 0.5;
        const xm = ax + dirX * Math.cos(am) * rr * 0.82;
        const ym = ay + dirY * Math.sin(am) * rr * 0.82;
        if (i === 0) ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(xm, ym, x1, y1);
      }
      ctx.stroke();
    }
    if (withSpider) {
      const drop = 11 + Math.sin(game.time * 2.6 + phase) * 3.5;
      const sx = ax + dirX * size * 0.52;
      const sy = ay + dirY * (size * 0.42 + drop);
      ctx.strokeStyle = 'rgba(240, 235, 255, 0.65)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx, ay + dirY * size * 0.3);
      ctx.lineTo(sx, sy);
      ctx.stroke();
      ctx.fillStyle = '#120724';
      ctx.beginPath();
      ctx.arc(sx, sy, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff922b';
      ctx.fillRect(sx - 1.5, sy - 0.8, 1.1, 1.1);
      ctx.fillRect(sx + 0.5, sy - 0.8, 1.1, 1.1);
    }
    ctx.restore();
  }

  function drawLaurelBranch(cx, cy, dir) {
    // 古希臘黃金桂冠枝葉（dir = -1 左翼 / +1 右翼）
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(dir, 1);
    ctx.strokeStyle = '#8c5e00';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(4, 3);
    ctx.quadraticCurveTo(15, 5, 27, -2);
    ctx.stroke();
    ctx.strokeStyle = '#ffd43b';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    for (const [lx, ly, ang] of [[8, 1.5, -0.52], [15, 1, -0.4], [22, -0.8, -0.28], [11, 5.2, 0.48], [18.5, 4.2, 0.38]]) {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(ang);
      ctx.fillStyle = '#7a5200';
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.8, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.ellipse(0, -0.35, 4.9, 2.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // 管身主題立體浮雕裝飾（自動裁切在管身內部，並搭配 drawPipeExteriorDecor 延伸外輪廓）
  function drawShaftDecor(p, x, y, w, h, style, isTop) {
    if (h < 14) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 2.5, y, w - 5, h);
    ctx.clip();

    if (style === 'day' || style === 'sakura') {
      // 粗壯立體雙股纏繞花藤、捲鬚、對生嫩葉與大朵五瓣粉黃花／櫻花
      const isSak = style === 'sakura';
      const vineShadow = isSak ? '#4a0a23' : '#082910';
      const vineMain = isSak ? '#7d193f' : '#185c26';
      const vineHi = isSak ? '#ff85a8' : '#74e38a';
      const leafCol = isSak ? '#ffd6e4' : '#94f2a2';
      const veinCol = isSak ? '#9e1c4e' : '#134f20';
      const flwA = isSak ? '#fff0f6' : '#ff6b9d';
      const flwB = isSak ? '#ff85a9' : '#ffd43b';

      if (isSak) {
        // 粉晶斜向晶透折射光帶
        ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        for (let yy = y - 20; yy < y + h + 20; yy += 48) {
          ctx.beginPath();
          ctx.moveTo(x, yy + 22);
          ctx.lineTo(x + w, yy - 4);
          ctx.lineTo(x + w, yy + 9);
          ctx.lineTo(x, yy + 35);
          ctx.closePath();
          ctx.fill();
        }
      }

      // 副藤蔓與小捲鬚
      ctx.strokeStyle = isSak ? 'rgba(255, 209, 224, 0.58)' : 'rgba(163, 247, 181, 0.52)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let yy = y - 8; yy <= y + h + 8; yy += 7) {
        const vx2 = x + w * 0.5 - Math.sin((yy + p.decoSeed) * 0.052 + 0.85) * (w * 0.3);
        if (yy === y - 8) ctx.moveTo(vx2, yy);
        else ctx.lineTo(vx2, yy);
      }
      ctx.stroke();

      // 主藤蔓（深色立體底影 + 藤莖 + 受光亮邊）
      const traceVine = (dx, dy) => {
        ctx.beginPath();
        for (let yy = y - 8; yy <= y + h + 8; yy += 6) {
          const vx = x + w * 0.5 + Math.sin((yy + p.decoSeed) * 0.052) * (w * 0.32) + dx;
          if (yy === y - 8) ctx.moveTo(vx, yy + dy);
          else ctx.lineTo(vx, yy + dy);
        }
      };
      ctx.lineCap = 'round';
      ctx.strokeStyle = vineShadow;
      ctx.lineWidth = 6.2;
      traceVine(1, 1.4);
      ctx.stroke();
      ctx.strokeStyle = vineMain;
      ctx.lineWidth = 4.2;
      traceVine(0, 0);
      ctx.stroke();
      ctx.strokeStyle = vineHi;
      ctx.lineWidth = 1.4;
      traceVine(-0.8, -0.5);
      ctx.stroke();

      // 沿藤蔓綻放的大朵五瓣繁花、雙向嫩葉與含苞小花蕾
      for (let yy = y + 18, idx = 0; yy < y + h - 10; yy += 30, idx++) {
        const vx = x + w * 0.5 + Math.sin((yy + p.decoSeed) * 0.052) * (w * 0.32);
        const side = Math.cos((yy + p.decoSeed) * 0.052) >= 0 ? 1 : -1;
        drawMiniLeaf(vx + side * 9.5, yy - 6, side * -0.45, leafCol, veinCol, 1.05);
        drawMiniLeaf(vx - side * 8.5, yy + 7, side * 0.55 + Math.PI, leafCol, veinCol, 0.96);
        drawMiniFlower(vx, yy, (idx + p.decoSeed) % 2 === 0 ? flwA : flwB, '#fff3bf', 7.1, isSak);
        // 副藤上的小花苞
        const bx = x + w * 0.5 - Math.sin((yy + 14 + p.decoSeed) * 0.052 + 0.85) * (w * 0.28);
        if (yy + 15 < y + h - 8) {
          ctx.fillStyle = veinCol;
          ctx.beginPath();
          ctx.arc(bx, yy + 14, 3.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = (idx + 1) % 2 === 0 ? flwA : flwB;
          ctx.beginPath();
          ctx.arc(bx, yy + 13.5, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (style === 'night') {
      // 盤繞古樹黑根、發光青綠靈脈、雙色斑點夜光蘑菇群與漂浮螢光孢子
      ctx.strokeStyle = 'rgba(6, 26, 28, 0.85)';
      ctx.lineWidth = 5.4;
      ctx.beginPath();
      for (let yy = y - 6; yy <= y + h + 6; yy += 8) {
        const vx = x + w * 0.5 + Math.cos((yy + p.decoSeed) * 0.05) * (w * 0.31);
        if (yy === y - 6) ctx.moveTo(vx, yy);
        else ctx.lineTo(vx, yy);
      }
      ctx.stroke();
      ctx.strokeStyle = '#38d9a9';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = '#c3fae8';
      ctx.lineWidth = 0.8;
      ctx.stroke();

      for (let yy = y + 22, idx = 0; yy < y + h - 12; yy += 34, idx++) {
        const rightSide = (idx + p.decoSeed) % 2 === 1;
        const mx = rightSide ? x + w - 21 : x + 21;
        const isViolet = idx % 3 === 1;
        drawGlowingMushroom(
          mx,
          yy,
          8.4,
          isViolet ? '#ae3ec9' : '#0ca678',
          isViolet ? '#e599f7' : '#63e6be',
          isViolet ? 'rgba(218, 119, 242, 0.3)' : 'rgba(99, 230, 190, 0.32)',
          rightSide ? -0.12 : 0.12
        );
        drawGlowingMushroom(
          mx + (rightSide ? -10 : 10),
          yy + 4,
          5.2,
          '#12b886',
          '#96f2d7',
          'rgba(99, 230, 190, 0.22)',
          rightSide ? -0.22 : 0.22
        );
        // 漂浮發光孢子光珠
        const sx = x + w * 0.5 + (rightSide ? -12 : 12);
        ctx.fillStyle = 'rgba(99, 230, 190, 0.32)';
        ctx.beginPath();
        ctx.arc(sx, yy - 10, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e6fcf5';
        ctx.beginPath();
        ctx.arc(sx, yy - 10, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (style === 'city') {
      // 重裝賽博裝甲凹槽、高亮度青／粉雙色寬版霓虹燈軌、金青 PCB 電路晶片與動態閃爍指示燈
      for (let yy = y + 20; yy < y + h - 10; yy += 36) {
        ctx.fillStyle = 'rgba(5, 3, 18, 0.72)';
        ctx.fillRect(x + 4, yy, w - 8, 4);
        ctx.fillStyle = 'rgba(145, 167, 255, 0.25)';
        ctx.fillRect(x + 4, yy + 4, w - 8, 1.4);
      }
      // 左側青色賽博 LED 燈槽（深色燈匣 + 霓虹光暈 + 青光管 + 白熱光芯）
      ctx.fillStyle = '#07051a';
      ctx.fillRect(x + 6, y, 10, h);
      ctx.fillStyle = 'rgba(34, 211, 238, 0.32)';
      ctx.fillRect(x + 4, y, 14, h);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(x + 8, y, 6, h);
      ctx.fillStyle = '#e0fbfc';
      ctx.fillRect(x + 10, y, 2, h);

      // 右側桃粉賽博 LED 燈槽
      ctx.fillStyle = '#07051a';
      ctx.fillRect(x + w - 16, y, 10, h);
      ctx.fillStyle = 'rgba(255, 79, 216, 0.32)';
      ctx.fillRect(x + w - 18, y, 14, h);
      ctx.fillStyle = '#ff4fd8';
      ctx.fillRect(x + w - 14, y, 6, h);
      ctx.fillStyle = '#ffe3fa';
      ctx.fillRect(x + w - 12, y, 2, h);

      // 中央 45° 電路走線、IC 晶片模組與動態閃爍指示燈
      const blinkStep = Math.floor(game.time * 6 + p.phase);
      for (let yy = y + 8, idx = 0; yy < y + h - 22; yy += 36, idx++) {
        ctx.strokeStyle = idx % 2 === 0 ? '#4de8ff' : '#ffd43b';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(x + 16, yy + 6);
        ctx.lineTo(x + 26, yy + 6);
        ctx.lineTo(x + 32, yy + 12);
        ctx.lineTo(x + w - 22, yy + 12);
        ctx.stroke();

        // IC 晶片與閃爍指示燈座
        const icX = Math.round(x + w * 0.5 - 8);
        ctx.fillStyle = '#08061c';
        roundRect(ctx, icX, yy + 15, 16, 11, 2.5);
        ctx.fill();
        ctx.strokeStyle = 'rgba(145, 167, 255, 0.55)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
        const on = (blinkStep + idx) % 2 === 0;
        const ledCol = idx % 3 === 0 ? '#38f8b2' : idx % 3 === 1 ? '#ff4fd8' : '#ffd43b';
        ctx.fillStyle = on ? ledCol : 'rgba(255, 255, 255, 0.2)';
        ctx.beginPath();
        ctx.arc(icX + 5, yy + 20.5, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = !on ? '#22d3ee' : '#ffffff';
        ctx.beginPath();
        ctx.arc(icX + 11, yy + 20.5, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (style === 'space') {
      // 星際重裝艙壁裝甲接縫、六角鉚釘、橘白航太識別條與大型八角電漿藍能量視窗
      for (let yy = y + 32; yy < y + h - 6; yy += 42) {
        // 交錯裝甲咬合接縫
        ctx.fillStyle = '#090d1f';
        ctx.fillRect(x + 3, yy, w - 6, 4.5);
        ctx.fillRect(x + w * 0.5 - 10, yy - 3, 20, 4);
        ctx.fillStyle = 'rgba(219, 228, 255, 0.36)';
        ctx.fillRect(x + 4, yy + 4.5, w - 8, 1.6);
        // 橘白航太塗裝識別色帶
        ctx.fillStyle = '#ff922b';
        ctx.fillRect(x + 6, yy - 5, 10, 3);
        ctx.fillStyle = '#f8f9fa';
        ctx.fillRect(x + w - 16, yy - 5, 10, 3);
      }
      for (let yy = y + 6, idx = 0; yy < y + h - 28; yy += 42, idx++) {
        const wx = Math.round(x + w * 0.5 - 15);
        const wy = yy;
        const ww = 30;
        const wh = 22;
        // 八角裝甲金屬窗框
        const oct = (pad) => {
          const c = 5;
          ctx.beginPath();
          ctx.moveTo(wx + c - pad, wy - pad);
          ctx.lineTo(wx + ww - c + pad, wy - pad);
          ctx.lineTo(wx + ww + pad, wy + c - pad);
          ctx.lineTo(wx + ww + pad, wy + wh - c + pad);
          ctx.lineTo(wx + ww - c + pad, wy + wh + pad);
          ctx.lineTo(wx + c - pad, wy + wh + pad);
          ctx.lineTo(wx - pad, wy + wh - c + pad);
          ctx.lineTo(wx - pad, wy + c - pad);
          ctx.closePath();
        };
        ctx.fillStyle = '#0a0e24';
        oct(2);
        ctx.fill();
        ctx.fillStyle = '#5c6f9e';
        oct(0.6);
        ctx.fill();
        ctx.fillStyle = '#0b7285';
        oct(-2.4);
        ctx.fill();
        // 電漿藍能量核心與動態電弧光束
        const pulse = 0.72 + 0.28 * Math.sin(game.time * 7 + p.phase + idx);
        ctx.fillStyle = `rgba(34, 211, 238, ${pulse})`;
        oct(-4.2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(wx + 7, wy + wh * 0.52);
        ctx.lineTo(wx + ww * 0.45, wy + wh * 0.34 + Math.sin(game.time * 12 + idx) * 2.5);
        ctx.lineTo(wx + ww - 7, wy + wh * 0.52);
        ctx.stroke();
        // 斜向強化玻璃反光與兩側艙壁螺釘
        ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
        ctx.beginPath();
        ctx.moveTo(wx + 6, wy + 3);
        ctx.lineTo(wx + 13, wy + 3);
        ctx.lineTo(wx + 7, wy + 13);
        ctx.lineTo(wx + 4, wy + 13);
        ctx.closePath();
        ctx.fill();
        drawHexBolt(x + 11, wy + wh * 0.5, 3.2, '#ced4da', '#10162e');
        drawHexBolt(x + w - 11, wy + wh * 0.5, 3.2, '#ced4da', '#10162e');
      }
    } else if (style === 'sunset') {
      // 珊瑚縱向自然紋理 + 雙脊黃金竹節環、深棕十字藤編綁繩、大尺寸立體海星與珍珠扇貝
      ctx.fillStyle = 'rgba(255, 240, 200, 0.12)';
      for (const gx of [17, 32, 48, 60]) ctx.fillRect(x + gx, y, 2, h);

      let idx = 0;
      for (let yy = y + 20; yy < y + h - 8; yy += 40, idx++) {
        // 雙脊立體黃金竹節環
        ctx.fillStyle = '#4a1507';
        ctx.fillRect(x + 2, yy - 2, w - 4, 13);
        ctx.fillStyle = '#f59f00';
        ctx.fillRect(x + 2, yy - 0.5, w - 4, 4.5);
        ctx.fillRect(x + 2, yy + 5, w - 4, 4.5);
        ctx.fillStyle = '#fff3bf';
        ctx.fillRect(x + 6, yy + 0.5, w * 0.48, 2);
        ctx.fillRect(x + 6, yy + 6, w * 0.48, 2);
        // 十字交叉深棕藤繩結
        ctx.strokeStyle = '#5c1908';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let lx = x + 11; lx < x + w - 13; lx += 15) {
          ctx.moveTo(lx, yy - 1);
          ctx.lineTo(lx + 7, yy + 9.5);
          ctx.moveTo(lx + 7, yy - 1);
          ctx.lineTo(lx, yy + 9.5);
        }
        ctx.stroke();

        // 節間醒目立體海星與珍珠扇貝
        if (yy + 27 < y + h - 5) {
          if ((idx + p.decoSeed) % 2 === 0) {
            drawStarfish(x + w * 0.56, yy + 24, 8.8, '#38d9ff', '#fff9db', 0.22);
            drawScallopShell(x + 19, yy + 26, 5.6, '#fff3bf', '#c92a2a');
          } else {
            drawScallopShell(x + w * 0.44, yy + 24, 7.6, '#fff3bf', '#d9480f');
            drawStarfish(x + w - 19, yy + 25, 6.8, '#ffd43b', '#ffffff', -0.25);
          }
        }
      }
    } else if (style === 'desert') {
      // 古埃及砂岩巨石磚縫、青金石綠松石金邊寶石橫帶與大型荷魯斯之眼／生命之符聖書體浮雕
      ctx.fillStyle = 'rgba(74, 40, 5, 0.28)';
      for (let sy = y + 26; sy < y + h; sy += 26) ctx.fillRect(x + 3, sy, w - 6, 1.5);

      let idx = 0;
      for (let yy = y + 14; yy < y + h - 12; yy += 52, idx++) {
        // 華麗青金石金邊橫帶
        ctx.fillStyle = '#3b1e04';
        ctx.fillRect(x + 2, yy - 3, w - 4, 17);
        ctx.fillStyle = '#ffd43b';
        ctx.fillRect(x + 2, yy - 1.8, w - 4, 3);
        ctx.fillRect(x + 2, yy + 9.8, w - 4, 3);
        ctx.fillStyle = '#184e87';
        ctx.fillRect(x + 2, yy + 1.2, w - 4, 8.6);
        // 綠松石、紅玉髓與黃金菱塊鑲嵌
        for (let bx = x + 6, bi = 0; bx < x + w - 10; bx += 11, bi++) {
          ctx.fillStyle = bi % 3 === 0 ? '#2ec4b6' : bi % 3 === 1 ? '#ff6b35' : '#ffe066';
          ctx.fillRect(bx, yy + 3, 7, 5);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
          ctx.fillRect(bx + 1, yy + 3.5, 3, 1.8);
        }

        // 大型王室橢圓聖書體護符碑框（交替刻畫荷魯斯之眼與生命之符 Ankh）
        if (yy + 44 < y + h - 4) {
          const cx = Math.round(x + w * 0.5);
          const cy = yy + 32;
          ctx.fillStyle = 'rgba(66, 34, 4, 0.55)';
          roundRect(ctx, cx - 17, cy - 14, 34, 28, 9);
          ctx.fill();
          ctx.strokeStyle = '#ffe066';
          ctx.lineWidth = 2;
          ctx.stroke();

          if ((idx + p.decoSeed) % 2 === 0) {
            // 聖書體：生命之符 Ankh + 兩側權杖刻紋
            ctx.strokeStyle = '#fff3bf';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.ellipse(cx, cy - 5.5, 3.6, 4.5, 0, 0, Math.PI * 2);
            ctx.moveTo(cx - 6.5, cy);
            ctx.lineTo(cx + 6.5, cy);
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx, cy + 9.5);
            ctx.stroke();
            ctx.fillStyle = '#2ec4b6';
            ctx.fillRect(cx - 12, cy - 7, 2.4, 15);
            ctx.fillRect(cx + 9.6, cy - 7, 2.4, 15);
          } else {
            // 聖書體：黃金荷魯斯之眼（Eye of Horus）
            ctx.strokeStyle = '#fff3bf';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(cx - 11, cy - 1);
            ctx.quadraticCurveTo(cx, cy - 9, cx + 11, cy - 1);
            ctx.quadraticCurveTo(cx, cy + 5, cx - 11, cy - 1);
            ctx.moveTo(cx - 10, cy - 5);
            ctx.quadraticCurveTo(cx, cy - 11, cx + 11, cy - 5);
            ctx.moveTo(cx + 2, cy + 2);
            ctx.quadraticCurveTo(cx + 5, cy + 9, cx + 9, cy + 7);
            ctx.moveTo(cx - 2, cy + 2);
            ctx.lineTo(cx - 4, cy + 9);
            ctx.stroke();
            ctx.fillStyle = '#2ec4b6';
            ctx.beginPath();
            ctx.arc(cx, cy - 1.5, 3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    } else if (style === 'snow') {
      // 立體冰川鑽石切面折射光帶、晶裂亮線與大尺寸六角雪花結晶
      for (let yy = y - 10; yy < y + h + 20; yy += 40) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
        ctx.beginPath();
        ctx.moveTo(x + 3, yy + 22);
        ctx.lineTo(x + w * 0.54, yy + 2);
        ctx.lineTo(x + w - 3, yy + 16);
        ctx.lineTo(x + w * 0.46, yy + 34);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(x + 5, yy + 21);
        ctx.lineTo(x + w * 0.54, yy + 2);
        ctx.lineTo(x + w - 5, yy + 15);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(227, 250, 252, 0.52)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x + 8, yy + 32);
        ctx.lineTo(x + w - 8, yy + 10);
        ctx.stroke();
      }
      for (let yy = y + 22; yy < y + h - 14; yy += 42) {
        drawSnowflake(x + w * 0.52, yy, 8.2);
        drawSparkleStar(x + 17, yy - 11, 3.8, '#ffffff');
      }
    } else if (style === 'graveyard') {
      // 深邃哥德立體石磚倒角磚縫、風化裂痕與脈動發光橘色神秘符文碑
      let row = 0;
      for (let yy = y + 20; yy < y + h + 20; yy += 22, row++) {
        ctx.fillStyle = 'rgba(8, 2, 18, 0.76)';
        ctx.fillRect(x + 3, yy, w - 6, 3.2);
        ctx.fillStyle = 'rgba(224, 198, 255, 0.3)';
        ctx.fillRect(x + 4, yy + 3.2, w - 8, 1.8);
        const jx = x + (row % 2 === 0 ? 23 : 47);
        ctx.fillStyle = 'rgba(8, 2, 18, 0.72)';
        ctx.fillRect(jx, yy - 22, 3, 22);
        ctx.fillStyle = 'rgba(224, 198, 255, 0.24)';
        ctx.fillRect(jx + 3, yy - 20, 1.6, 18);
      }
      // 發光橘色符文石龕
      const runePulse = 0.78 + 0.22 * Math.sin(game.time * 5 + p.phase);
      for (let yy = y + 24, idx = 0; yy < y + h - 18; yy += 46, idx++) {
        const cx = x + w * 0.5;
        ctx.fillStyle = `rgba(255, 136, 0, ${0.32 * runePulse})`;
        ctx.beginPath();
        ctx.arc(cx, yy, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#180a2e';
        roundRect(ctx, cx - 10, yy - 12, 20, 24, 5);
        ctx.fill();
        ctx.strokeStyle = '#ff922b';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // 雙層橘金神秘古符文刻線
        ctx.strokeStyle = '#ff6b00';
        ctx.lineWidth = 3.6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        if (idx % 2 === 0) {
          ctx.moveTo(cx, yy - 8);
          ctx.lineTo(cx + 6, yy - 2);
          ctx.lineTo(cx, yy + 4);
          ctx.lineTo(cx - 6, yy - 2);
          ctx.closePath();
          ctx.moveTo(cx - 5, yy + 3);
          ctx.lineTo(cx - 6, yy + 8);
          ctx.moveTo(cx + 5, yy + 3);
          ctx.lineTo(cx + 6, yy + 8);
        } else {
          ctx.moveTo(cx, yy - 8);
          ctx.lineTo(cx, yy + 8);
          ctx.moveTo(cx - 6, yy - 5);
          ctx.lineTo(cx, yy - 1);
          ctx.lineTo(cx + 6, yy - 5);
          ctx.moveTo(cx - 5, yy + 4);
          ctx.lineTo(cx + 5, yy - 2);
        }
        ctx.stroke();
        ctx.strokeStyle = '#fff3bf';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    } else if (style === 'volcano') {
      // 熾熱脈動分岔岩漿裂脈、火光散溢與赤金鍛鐵鉚釘箍環
      const heat = 0.82 + 0.18 * Math.sin(game.time * 5.5 + p.phase);
      for (let yy = y + 6, idx = 0; yy < y + h - 8; yy += 36, idx++) {
        const flip = idx % 2 === 0 ? 1 : -1;
        const traceCrack = () => {
          ctx.beginPath();
          ctx.moveTo(x + (flip > 0 ? 6 : w - 6), yy);
          ctx.lineTo(x + w * 0.36, yy + 10);
          ctx.lineTo(x + w * 0.62, yy + 7);
          ctx.lineTo(x + (flip > 0 ? w - 6 : 6), yy + 19);
          ctx.moveTo(x + w * 0.36, yy + 10);
          ctx.lineTo(x + w * 0.24, yy + 24);
          ctx.moveTo(x + w * 0.62, yy + 7);
          ctx.lineTo(x + w * 0.74, yy - 3);
        };
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = `rgba(255, 69, 0, ${0.34 * heat})`;
        ctx.lineWidth = 10;
        traceCrack();
        ctx.stroke();
        ctx.strokeStyle = '#120305';
        ctx.lineWidth = 6.5;
        traceCrack();
        ctx.stroke();
        ctx.strokeStyle = '#ff4800';
        ctx.lineWidth = 4.2;
        traceCrack();
        ctx.stroke();
        ctx.strokeStyle = '#ffd43b';
        ctx.lineWidth = 2;
        traceCrack();
        ctx.stroke();
        ctx.strokeStyle = '#fff9db';
        ctx.lineWidth = 0.9;
        traceCrack();
        ctx.stroke();
      }
      // 赤金鍛鐵箍環（內圈本體；外側凸耳於 drawPipeExteriorDecor 延伸）
      for (let yy = y + 28; yy < y + h - 14; yy += 54) {
        ctx.fillStyle = '#140608';
        ctx.fillRect(x + 2, yy - 1.5, w - 4, 13);
        ctx.fillStyle = '#d9480f';
        ctx.fillRect(x + 2, yy, w - 4, 2.5);
        ctx.fillRect(x + 2, yy + 7.5, w - 4, 2.5);
        ctx.fillStyle = '#2b1216';
        ctx.fillRect(x + 2, yy + 2.5, w - 4, 5);
        ctx.fillStyle = '#ffd43b';
        ctx.fillRect(x + 6, yy + 0.5, w * 0.44, 1.4);
        ctx.fillRect(x + 6, yy + 8, w * 0.44, 1.4);
        for (const rx of [x + 12, x + w * 0.5, x + w - 12]) {
          drawHexBolt(rx, yy + 5, 3, '#ffd43b', '#140608');
        }
      }
    } else if (style === 'sky') {
      // 古希臘神殿深雕半圓凹槽柱紋（左暗右亮立體陰影 + 圓拱收邊）與黃金桂冠浮雕頸環
      const fTop = isTop ? y + 4 : y + 16;
      const fBot = isTop ? y + h - 16 : y + h - 4;
      if (fBot > fTop + 8) {
        for (const gx of [9, 20.5, 32, 43.5, 55]) {
          const fw = 7.5;
          ctx.fillStyle = 'rgba(74, 102, 138, 0.52)';
          roundRect(ctx, x + gx, fTop, fw, fBot - fTop, 3.6);
          ctx.fill();
          ctx.fillStyle = 'rgba(218, 234, 250, 0.82)';
          roundRect(ctx, x + gx + 2.4, fTop + 1.5, fw - 2.8, Math.max(2, fBot - fTop - 3), 2.5);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x + gx + fw - 1.6, fTop + 2.5, 1.6, Math.max(0, fBot - fTop - 5));
        }
      }
      // 黃金回紋飾帶頸環 + 長柱中段黃金天藍寶石束環
      if (h > 24) {
        const gy = isTop ? y + h - 13 : y + 4;
        ctx.fillStyle = '#7a5200';
        ctx.fillRect(x + 2, gy - 1.5, w - 4, 10);
        ctx.fillStyle = '#ffd43b';
        ctx.fillRect(x + 2, gy, w - 4, 7);
        ctx.fillStyle = '#fff9db';
        ctx.fillRect(x + 5, gy + 1, w - 10, 2);
        ctx.fillStyle = '#9c6b00';
        for (let lx = x + 7; lx < x + w - 9; lx += 9) ctx.fillRect(lx, gy + 3, 5, 2.5);
      }
      if (h > 110) {
        const my = Math.round(y + h * 0.5);
        ctx.fillStyle = '#7a5200';
        ctx.fillRect(x + 2, my - 4.5, w - 4, 9);
        ctx.fillStyle = '#ffd43b';
        ctx.fillRect(x + 2, my - 3, w - 4, 6);
        drawMiniGem(x + w * 0.5, my, 5.2, '#22d3ee', '#ffffff', '#fff9db');
      }
    } else if (style === 'amethyst' || style === 'crystal') {
      // 大切面立體紫水晶／奧術冰晶稜鏡網格、璀璨八芒星芒與鑲嵌寶石
      const isAm = style === 'amethyst';
      for (let yy = y + 4, idx = 0; yy < y + h - 6; yy += 36, idx++) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.beginPath();
        ctx.moveTo(x + 5, yy);
        ctx.lineTo(x + w * 0.5, yy + 18);
        ctx.lineTo(x + 5, yy + 36);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = isAm ? 'rgba(255, 175, 240, 0.25)' : 'rgba(116, 242, 255, 0.26)';
        ctx.beginPath();
        ctx.moveTo(x + w - 5, yy);
        ctx.lineTo(x + w * 0.5, yy + 18);
        ctx.lineTo(x + w - 5, yy + 36);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = isAm ? 'rgba(255, 236, 179, 0.72)' : 'rgba(227, 250, 252, 0.75)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(x + 5, yy);
        ctx.lineTo(x + w * 0.5, yy + 18);
        ctx.lineTo(x + w - 5, yy);
        ctx.moveTo(x + 5, yy + 36);
        ctx.lineTo(x + w * 0.5, yy + 18);
        ctx.lineTo(x + w - 5, yy + 36);
        ctx.stroke();

        if (isAm) {
          // 紫水晶專屬黃金八芒星斜射光芒
          const gx = x + w * 0.5;
          const gy = yy + 18;
          ctx.strokeStyle = 'rgba(255, 224, 102, 0.75)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(gx - 11, gy - 11);
          ctx.lineTo(gx + 11, gy + 11);
          ctx.moveTo(gx + 11, gy - 11);
          ctx.lineTo(gx - 11, gy + 11);
          ctx.stroke();
        }

        drawMiniGem(
          x + w * 0.5,
          yy + 18,
          6.4,
          isAm ? (idx % 2 === 0 ? '#e599f7' : '#ff6b9d') : '#4de8ff',
          '#ffffff',
          isAm ? '#ffd43b' : '#e3fafc'
        );
        drawSparkleStar(
          x + (idx % 2 === 0 ? 17 : w - 17),
          yy + 9,
          5.6,
          '#ffffff',
          isAm ? 'rgba(255, 212, 59, 0.36)' : 'rgba(116, 242, 255, 0.38)'
        );
      }
    } else if (style === 'gold' || style === 'royal') {
      // 皇室巴洛克菱格金紋雕花、流光金屬斜帶與大型紅／藍／綠皇家寶石箍帶
      const isGold = style === 'gold';
      // 鏡面金屬斜向流光
      ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
      for (let yy = y - 24; yy < y + h + 24; yy += 54) {
        ctx.beginPath();
        ctx.moveTo(x + 3, yy + 22);
        ctx.lineTo(x + w - 3, yy - 6);
        ctx.lineTo(x + w - 3, yy + 7);
        ctx.lineTo(x + 3, yy + 35);
        ctx.closePath();
        ctx.fill();
      }
      // 皇家巴洛克雙線菱格金雕花紋
      ctx.strokeStyle = isGold ? 'rgba(120, 53, 15, 0.45)' : 'rgba(255, 218, 106, 0.62)';
      ctx.lineWidth = 1.8;
      for (let yy = y + 4; yy < y + h - 8; yy += 42) {
        ctx.beginPath();
        ctx.moveTo(x + 10, yy + 13);
        ctx.lineTo(x + w * 0.5, yy + 2);
        ctx.lineTo(x + w - 10, yy + 13);
        ctx.lineTo(x + w * 0.5, yy + 24);
        ctx.closePath();
        ctx.stroke();
        // 渦卷金葉點綴
        ctx.fillStyle = isGold ? '#fff9db' : '#ffd43b';
        ctx.beginPath();
        ctx.arc(x + 14, yy + 13, 2.2, 0, Math.PI * 2);
        ctx.arc(x + w - 14, yy + 13, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      // 寶石鑲嵌金箍帶
      const gems = ['#ff2a5f', '#22d3ee', '#40c057'];
      for (let yy = y + 26, idx = 0; yy < y + h - 14; yy += 42, idx++) {
        ctx.fillStyle = isGold ? '#78350f' : '#032b1e';
        ctx.fillRect(x + 3, yy - 2, w - 6, 10);
        ctx.fillStyle = isGold ? '#fff3bf' : '#ffd43b';
        ctx.fillRect(x + 3, yy - 0.5, w - 6, 7);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x + 6, yy + 0.8, w * 0.45, 2);
        drawMiniGem(x + w * 0.5, yy + 3, 6.8, gems[idx % gems.length], '#ffffff', isGold ? '#fff9db' : '#ffd43b');
      }
    } else if (style === 'ring') {
      // 霓虹星門三色電漿導光線圈與能量核心節點
      ctx.fillStyle = 'rgba(77, 232, 255, 0.25)';
      ctx.fillRect(x + 9, y, 4, h);
      ctx.fillRect(x + w - 13, y, 4, h);
      const cols = ['#ff5ec8', '#ffd43b', '#4de8ff'];
      for (let yy = y + 18, i = 0; yy < y + h - 10; yy += 32, i++) {
        const c = cols[i % cols.length];
        ctx.fillStyle = '#080d2e';
        ctx.fillRect(x + 3, yy - 2, w - 6, 9.5);
        ctx.fillStyle = c;
        ctx.fillRect(x + 3, yy, w - 6, 5.5);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x + 8, yy + 1.4, w * 0.45, 2);
        drawMiniGem(x + w * 0.5, yy + 2.8, 5.2, '#fff9db', '#ffffff', c);
      }
    } else if (style === 'moving') {
      // 蒸氣龐克雙側黃銅液壓活塞桿、紅銅扣環與裝甲鉚縫
      for (const rx of [x + 6, x + w - 13]) {
        ctx.fillStyle = '#032b1f';
        ctx.fillRect(rx, y, 7, h);
        ctx.fillStyle = '#f59f00';
        ctx.fillRect(rx + 1, y, 5, h);
        ctx.fillStyle = '#fff3bf';
        ctx.fillRect(rx + 2, y, 2, h);
      }
      for (let yy = y + 20; yy < y + h - 8; yy += 30) {
        ctx.fillStyle = 'rgba(2, 26, 19, 0.55)';
        ctx.fillRect(x + 13, yy, w - 26, 3.5);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
        ctx.fillRect(x + 13, yy + 3.5, w - 26, 1.5);
        // 活塞紅銅套環
        ctx.fillStyle = '#d9480f';
        ctx.fillRect(x + 5, yy - 2, 9, 7);
        ctx.fillRect(x + w - 14, yy - 2, 9, 7);
      }
    } else if (style === 'spike') {
      // 重裝鋼鐵交叉防爆桁架（立體雙層鋼樑）與大尺寸六角鋼釘列
      for (let yy = y + 6; yy < y + h - 24; yy += 34) {
        ctx.strokeStyle = '#1b1f22';
        ctx.lineWidth = 5.2;
        ctx.beginPath();
        ctx.moveTo(x + 14, yy + 4);
        ctx.lineTo(x + w - 14, yy + 26);
        ctx.moveTo(x + w - 14, yy + 4);
        ctx.lineTo(x + 14, yy + 26);
        ctx.stroke();
        ctx.strokeStyle = '#ced4da';
        ctx.lineWidth = 2.4;
        ctx.stroke();

        // 重裝甲橫向接縫
        ctx.fillStyle = '#1b1f22';
        ctx.fillRect(x + 3, yy + 29, w - 6, 3.5);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.fillRect(x + 4, yy + 32.5, w - 8, 1.5);
        drawHexBolt(x + w * 0.5, yy + 15, 3.8, '#f1f3f5', '#1b1f22');
      }
      for (let yy = y + 14; yy < y + h - 8; yy += 22) {
        drawHexBolt(x + 9.5, yy, 3.8, '#e9ecef', '#1b1f22');
        drawHexBolt(x + w - 9.5, yy, 3.8, '#e9ecef', '#1b1f22');
      }
    }

    ctx.restore();
  }

  // 管口柱頭（28px 加高華麗版 Cap）專屬立體浮雕裝飾
  function drawCapDecor(p, x, y, w, h, style, isTop) {
    const cy = y + h * 0.5;
    if (style === 'day' || style === 'sakura') {
      // 華麗花環柱頭：橫貫藤蔓花冠 + 雙側垂葉 + 三朵大尺寸立體五瓣花／櫻花
      const isSak = style === 'sakura';
      const leafCol = isSak ? '#ffd6e4' : '#94f2a2';
      const veinCol = isSak ? '#9e1c4e' : '#134f20';
      const flwA = isSak ? '#fff0f6' : '#ffd43b';
      const flwB = isSak ? '#ff7aa8' : '#ff6b9d';

      ctx.strokeStyle = veinCol;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(x + 6, cy + 1);
      ctx.quadraticCurveTo(x + w * 0.28, cy - 5, x + w * 0.5, cy + 1);
      ctx.quadraticCurveTo(x + w * 0.72, cy + 6, x + w - 6, cy - 1);
      ctx.stroke();

      drawMiniLeaf(x + 7, cy + 3, 2.35, leafCol, veinCol, 1);
      drawMiniLeaf(x + w - 7, cy + 3, 0.78, leafCol, veinCol, 1);
      for (const fx of [x + 20, x + w * 0.5, x + w - 20]) {
        drawMiniLeaf(fx - 7, cy + 1, -0.35, leafCol, veinCol, 0.92);
        drawMiniLeaf(fx + 7, cy + 1, 0.35, leafCol, veinCol, 0.92);
      }
      drawMiniFlower(x + 19, cy, flwA, '#fff3bf', 6.4, isSak);
      drawMiniFlower(x + w * 0.5, cy, flwB, '#fff3bf', 7.6, isSak);
      drawMiniFlower(x + w - 19, cy, flwA, '#fff3bf', 6.4, isSak);
    } else if (style === 'night') {
      // 管口覆蓋厚實垂墜發光青苔毯 + 管緣簇生夜光斑點小蘑菇群
      const mouthY = isTop ? y + h - 3 : y + 3;
      const dir = isTop ? 1 : -1;
      // 青苔底影與雙層波浪苔蘚簾
      ctx.fillStyle = '#06332e';
      ctx.fillRect(x + 2, isTop ? y + h - 11 : y + 1, w - 4, 10);
      ctx.fillStyle = '#12b886';
      ctx.fillRect(x + 2, isTop ? y + h - 10 : y + 1.5, w - 4, 8.5);
      for (let mx = x + 7, i = 0; mx <= x + w - 7; mx += 8.5, i++) {
        const lobeR = i % 2 === 0 ? 5.6 : 4.2;
        const drop = (i % 3 === 0 ? 7.5 : i % 2 === 0 ? 5 : 3) * dir;
        ctx.fillStyle = '#087f5b';
        ctx.beginPath();
        ctx.arc(mx, mouthY + dir * 2, lobeR + 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = i % 2 === 0 ? '#38d9a9' : '#63e6be';
        ctx.beginPath();
        ctx.arc(mx, mouthY + dir * 1.2, lobeR, 0, Math.PI * 2);
        ctx.fill();
        // 垂掛螢光苔絲與露珠
        ctx.fillRect(mx - 1.3, dir > 0 ? mouthY : mouthY + drop, 2.6, Math.abs(drop));
        ctx.fillStyle = '#e6fcf5';
        ctx.beginPath();
        ctx.arc(mx, mouthY + drop, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
      // 管口兩側簇生的夜光小蘑菇
      const mushY = isTop ? y + 11 : y + h - 5;
      drawGlowingMushroom(x + 17, mushY, 6.8, '#0ca678', '#63e6be', 'rgba(99, 230, 190, 0.34)', -0.16);
      drawGlowingMushroom(x + 26, mushY + 2, 4.4, '#ae3ec9', '#e599f7', 'rgba(218, 119, 242, 0.28)', 0.14);
      drawGlowingMushroom(x + w - 17, mushY, 6.8, '#ae3ec9', '#e599f7', 'rgba(218, 119, 242, 0.34)', 0.16);
      drawGlowingMushroom(x + w - 26, mushY + 2, 4.4, '#0ca678', '#63e6be', 'rgba(99, 230, 190, 0.28)', -0.14);
    } else if (style === 'city') {
      // 賽博雙色導光邊條 + 6 格動態跑馬霓虹面板與雙側閃爍警示燈
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(x + 4, y + 3, w - 8, 3);
      ctx.fillStyle = '#ff4fd8';
      ctx.fillRect(x + 4, y + h - 6, w - 8, 3);

      ctx.fillStyle = '#060417';
      roundRect(ctx, x + 7, cy - 6.5, w - 14, 13, 3.5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(77, 232, 255, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      const step = Math.floor(game.time * 8 + p.phase);
      const cellW = (w - 26) / 6;
      for (let i = 0; i < 6; i++) {
        const active = (i + step) % 2 === 0;
        const col = i < 3 ? (active ? '#22d3ee' : '#154c61') : active ? '#ff4fd8' : '#5e1652';
        const lx = x + 11 + i * cellW;
        ctx.fillStyle = col;
        ctx.fillRect(lx, cy - 3.8, cellW - 2.5, 7.6);
        if (active) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(lx + 1.5, cy - 2, Math.max(2, cellW - 5.5), 3.2);
        }
      }
    } else if (style === 'space') {
      // 星際太空艙對接鎖扣環、橘白警示標記與三顆高亮度電漿信標燈
      ctx.fillStyle = '#0d1329';
      roundRect(ctx, x + 6, cy - 6.5, w - 12, 13, 3);
      ctx.fill();
      ctx.strokeStyle = '#7e92d6';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      const pulse = 0.6 + 0.4 * Math.sin(game.time * 6.5 + p.phase);
      for (const [lx, isCenter] of [[x + 21, false], [x + w * 0.5, true], [x + w - 21, false]]) {
        const r = isCenter ? 5.2 : 4.2;
        ctx.fillStyle = isCenter ? `rgba(77, 232, 255, ${0.35 * pulse})` : 'rgba(255, 184, 77, 0.28)';
        ctx.beginPath();
        ctx.arc(lx, cy, r + 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = isCenter ? '#22d3ee' : '#ff922b';
        ctx.beginPath();
        ctx.arc(lx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(lx - 1.1, cy - 1.1, r * 0.42, 0, Math.PI * 2);
        ctx.fill();
      }
      drawHexBolt(x + 10, cy, 3.3, '#dbe4ff', '#090d1f');
      drawHexBolt(x + w - 10, cy, 3.3, '#dbe4ff', '#090d1f');
    } else if (style === 'sunset') {
      // 南洋雙道黃金竹節箍邊、藤編繩結、巨型珊瑚海星與雙側珍珠扇貝
      for (const by of [y + 2.5, y + h - 7]) {
        ctx.fillStyle = '#4a1507';
        ctx.fillRect(x + 2, by - 0.8, w - 4, 6);
        ctx.fillStyle = '#ffd43b';
        ctx.fillRect(x + 2, by, w - 4, 4.4);
        ctx.fillStyle = '#fff9db';
        ctx.fillRect(x + 6, by + 0.8, w * 0.45, 1.8);
      }
      drawScallopShell(x + 17, cy + 0.5, 6.8, '#fff3bf', '#c92a2a');
      drawScallopShell(x + w - 17, cy + 0.5, 6.8, '#fff3bf', '#c92a2a');
      drawStarfish(x + w * 0.5, cy, 9.4, '#38d9ff', '#fff9db', 0.14);
    } else if (style === 'desert') {
      // 古埃及盛開彩繪蓮花柱頭（9 瓣青金石／綠松石／赤紅／黃金尖拱蓮瓣）+ 黃金有翼太陽圓盤
      const petalCols = ['#184e87', '#2ec4b6', '#e76f51', '#ffd43b', '#184e87', '#ffd43b', '#e76f51', '#2ec4b6', '#184e87'];
      const pwStep = (w - 8) / petalCols.length;
      for (let i = 0; i < petalCols.length; i++) {
        const px = x + 4 + i * pwStep;
        const tipToMouth = isTop;
        ctx.fillStyle = '#2b1503';
        ctx.fillRect(px, y + 3, pwStep, h - 6);
        ctx.fillStyle = petalCols[i];
        ctx.beginPath();
        if (tipToMouth) {
          ctx.moveTo(px + 0.8, y + 4);
          ctx.lineTo(px + pwStep - 0.8, y + 4);
          ctx.lineTo(px + pwStep * 0.5, y + h - 3.5);
        } else {
          ctx.moveTo(px + pwStep * 0.5, y + 3.5);
          ctx.lineTo(px + pwStep - 0.8, y + h - 4);
          ctx.lineTo(px + 0.8, y + h - 4);
        }
        ctx.closePath();
        ctx.fill();
      }
      // 上下雙道黃金箍線與中央有翼太陽寶石徽
      ctx.fillStyle = '#ffd43b';
      ctx.fillRect(x + 2.5, y + 2, w - 5, 4);
      ctx.fillRect(x + 2.5, y + h - 6, w - 5, 4);
      ctx.fillStyle = '#3b1e04';
      roundRect(ctx, x + w * 0.5 - 19, cy - 3.5, 38, 7, 3);
      ctx.fill();
      ctx.fillStyle = '#ffe066';
      roundRect(ctx, x + w * 0.5 - 18, cy - 2.5, 36, 5, 2.5);
      ctx.fill();
      drawMiniGem(x + w * 0.5, cy, 6.2, '#184e87', '#74f2ff', '#ffe066');
    } else if (style === 'snow') {
      if (!isTop) {
        // 下方管口：厚實蓬鬆立體純白積雪蓋（滿鋪整個管頂並自然圓弧垂墜）
        ctx.fillStyle = '#74c0fc';
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(x - 2, y - 3, w + 4, 13, 6) : roundRect(ctx, x - 2, y - 3, w + 4, 13, 6);
        ctx.fill();
        for (let sx = x + 6, i = 0; sx <= x + w - 5; sx += 11, i++) {
          const r = i % 2 === 0 ? 7.2 : 5.6;
          ctx.beginPath();
          ctx.arc(sx, y + 9.5, r, 0, Math.PI);
          ctx.fill();
        }
        ctx.fillStyle = '#ffffff';
        roundRect(ctx, x - 2, y - 3.5, w + 4, 10.5, 5);
        ctx.fill();
        for (let sx = x + 6, i = 0; sx <= x + w - 5; sx += 11, i++) {
          const r = i % 2 === 0 ? 6.6 : 5;
          ctx.beginPath();
          ctx.arc(sx, y + 7.2, r, 0, Math.PI);
          ctx.fill();
        }
        drawMiniGem(x + w * 0.5, y + h - 7.5, 5.2, '#74f2ff', '#ffffff', '#1c7ed6');
      } else {
        // 上方管緣：冰霜冠頂 + 整排長短錯落的晶瑩稜面小冰柱（兩側修長、中央精緻短冰牙不擋通道）
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.fillRect(x + 2, y + h - 6, w - 4, 4);
        const icicles = [
          [x + 4, 16, 4.2],
          [x + 12, 11, 3.4],
          [x + 20, 13, 3.6],
          [x + 29, 6.5, 2.8],
          [x + w * 0.5, 5.5, 2.6],
          [x + w - 29, 6.5, 2.8],
          [x + w - 20, 13, 3.6],
          [x + w - 12, 11, 3.4],
          [x + w - 4, 16, 4.2],
        ];
        for (const [ix, len, hw] of icicles) {
          ctx.fillStyle = '#1c7ed6';
          ctx.beginPath();
          ctx.moveTo(ix - hw - 0.8, y + h - 2);
          ctx.lineTo(ix + hw + 0.8, y + h - 2);
          ctx.lineTo(ix, y + h + len + 1.2);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#99e9f2';
          ctx.beginPath();
          ctx.moveTo(ix - hw, y + h - 2);
          ctx.lineTo(ix + hw, y + h - 2);
          ctx.lineTo(ix, y + h + len);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(ix - hw * 0.85, y + h - 2);
          ctx.lineTo(ix + 0.3, y + h - 2);
          ctx.lineTo(ix - 0.2, y + h + len * 0.9);
          ctx.closePath();
          ctx.fill();
        }
        drawMiniGem(x + w * 0.5, cy - 1, 5.6, '#e3fafc', '#ffffff', '#1c7ed6');
      }
    } else if (style === 'graveyard') {
      // 哥德鍛鐵雕飾邊框、中央發光橘魂寶石與下方管口雙側滴蠟搖曳燭台
      ctx.fillStyle = '#140826';
      ctx.fillRect(x + 3, y + 3, w - 6, 4);
      ctx.fillRect(x + 3, y + h - 7, w - 6, 4);
      // 管口小銀網紋與發光橘符寶石
      drawMiniGem(x + w * 0.5, cy, 6.4, '#ff7b00', '#fff3bf', '#23123b');
      for (const sx of [x + 17, x + w - 17]) {
        drawSparkleStar(sx, cy, 4.2, '#ffbe0b', 'rgba(255, 136, 0, 0.28)');
      }
      if (!isTop) {
        // 下方管頂兩側哥德滴蠟小蠟燭與搖曳火光
        for (const [cx2, phOff] of [[x + 11, 0], [x + w - 11, 1.7]]) {
          ctx.fillStyle = '#1b0c30';
          ctx.fillRect(cx2 - 3.6, y - 9, 7.2, 10);
          ctx.fillStyle = '#f8f0fc';
          ctx.fillRect(cx2 - 2.6, y - 8, 5.2, 9);
          // 滴落蠟淚
          ctx.fillRect(cx2 - 2.6, y + 1, 1.8, 3.5);
          const sway = Math.sin(game.time * 11 + p.phase + phOff) * 1.1;
          ctx.fillStyle = 'rgba(255, 146, 43, 0.48)';
          ctx.beginPath();
          ctx.arc(cx2 + sway, y - 12.5, 5.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ff922b';
          ctx.beginPath();
          ctx.ellipse(cx2 + sway, y - 12, 2.4, 4.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fff9db';
          ctx.beginPath();
          ctx.ellipse(cx2 + sway * 0.6, y - 11.2, 1.2, 2.2, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (style === 'volcano') {
      // 赤金鍛造黑鐵龍牙箍頭、鉚釘金邊與高熱熔岩火爐格柵
      ctx.fillStyle = '#d9480f';
      ctx.fillRect(x + 2.5, y + 2.5, w - 5, 3.5);
      ctx.fillRect(x + 2.5, y + h - 6, w - 5, 3.5);
      ctx.fillStyle = '#ffd43b';
      ctx.fillRect(x + 6, y + 3.2, w * 0.45, 1.6);
      ctx.fillRect(x + 6, y + h - 5.2, w * 0.45, 1.6);

      ctx.fillStyle = '#120406';
      roundRect(ctx, x + 7, cy - 6, w - 14, 12, 3);
      ctx.fill();
      for (let vx = x + 12; vx < x + w - 16; vx += 14) {
        ctx.fillStyle = '#ff4800';
        ctx.fillRect(vx, cy - 3.8, 9, 7.6);
        ctx.fillStyle = '#ffd43b';
        ctx.fillRect(vx + 1.5, cy - 2.3, 6, 4.6);
        ctx.fillStyle = '#fff9db';
        ctx.fillRect(vx + 2.8, cy - 1.1, 3.4, 2.2);
      }
    } else if (style === 'sky') {
      // 奧林帕斯黃金桂冠柱頭：左右大尺寸愛奧尼亞黃金渦卷 + 對稱黃金桂冠枝葉 + 中央大顆天藍寶石
      ctx.fillStyle = '#8c5e00';
      ctx.fillRect(x + 2, y + 2, w - 4, 5);
      ctx.fillRect(x + 2, y + h - 7, w - 4, 5);
      ctx.fillStyle = '#ffd43b';
      ctx.fillRect(x + 2, y + 2.5, w - 4, 3.6);
      ctx.fillRect(x + 2, y + h - 6.2, w - 4, 3.6);

      // 對稱黃金月桂冠枝葉向中央寶石聚攏
      drawLaurelBranch(x + w * 0.5 + 3, cy + 1, -1);
      drawLaurelBranch(x + w * 0.5 - 3, cy + 1, 1);

      // 左右雙側立體愛奧尼亞黃金螺旋渦卷（Ionic Volutes）
      for (const sx of [x + 7, x + w - 7]) {
        ctx.fillStyle = '#7a5200';
        ctx.beginPath();
        ctx.arc(sx, cy, 9.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffd43b';
        ctx.beginPath();
        ctx.arc(sx, cy, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#8c5e00';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(sx, cy, 5.4, 0, Math.PI * 1.7);
        ctx.stroke();
        ctx.fillStyle = '#fff9db';
        ctx.beginPath();
        ctx.arc(sx, cy, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      drawMiniGem(x + w * 0.5, cy, 7.2, '#22d3ee', '#ffffff', '#ffd43b');
    } else if (style === 'gold' || style === 'royal') {
      // 皇室金冠浮雕邊、皇家皇冠尖峰（royal 專屬）與三顆巨型皇家紅／藍切面寶石
      ctx.fillStyle = '#78350f';
      ctx.fillRect(x + 2.5, y + 2, w - 5, 5);
      ctx.fillRect(x + 2.5, y + h - 7, w - 5, 5);
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(x + 2.5, y + 2.5, w - 5, 3.6);
      ctx.fillRect(x + 2.5, y + h - 6.2, w - 5, 3.6);

      if (style === 'royal') {
        // 👑 翡翠皇家管專屬：柱頭外緣立體黃金皇冠尖峰與金珠
        const baseEdge = isTop ? y + 2 : y + h - 2;
        const dir = isTop ? -1 : 1;
        for (const [px, ph] of [[x + 14, 6], [x + 29, 7.5], [x + w * 0.5, 9], [x + w - 29, 7.5], [x + w - 14, 6]]) {
          ctx.fillStyle = '#5c3c00';
          ctx.beginPath();
          ctx.moveTo(px - 5.5, baseEdge);
          ctx.lineTo(px + 5.5, baseEdge);
          ctx.lineTo(px, baseEdge + dir * (ph + 1.2));
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ffd43b';
          ctx.beginPath();
          ctx.moveTo(px - 4.4, baseEdge);
          ctx.lineTo(px + 4.4, baseEdge);
          ctx.lineTo(px, baseEdge + dir * ph);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#fff9db';
          ctx.beginPath();
          ctx.arc(px, baseEdge + dir * (ph + 1.5), 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 金色雕花橫飾線
      ctx.strokeStyle = '#fff3bf';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 12, cy);
      ctx.lineTo(x + w - 12, cy);
      ctx.stroke();

      drawMiniGem(x + 18, cy, 5.8, style === 'gold' ? '#40c057' : '#22d3ee', '#ffffff', '#ffd43b');
      drawMiniGem(x + w * 0.5, cy, 7.4, '#ff2a5f', '#ffffff', '#fff9db');
      drawMiniGem(x + w - 18, cy, 5.8, style === 'gold' ? '#40c057' : '#22d3ee', '#ffffff', '#ffd43b');
    } else if (style === 'crystal' || style === 'amethyst') {
      // 璀璨紫晶／奧術冰晶尖冠冕與三顆星芒切面寶石
      const isAm = style === 'amethyst';
      const edgeY = isTop ? y + 2 : y + h - 2;
      const dir = isTop ? -1 : 1;
      for (let cx2 = x + 9, i = 0; cx2 <= x + w - 9; cx2 += 11, i++) {
        const ch2 = i % 2 === 0 ? 7.5 : 5.2;
        ctx.fillStyle = isAm ? '#2b1269' : '#0b1338';
        ctx.beginPath();
        ctx.moveTo(cx2 - 5, edgeY);
        ctx.lineTo(cx2 + 5, edgeY);
        ctx.lineTo(cx2, edgeY + dir * (ch2 + 1.4));
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = isAm ? (i % 2 === 0 ? '#f3d9fa' : '#c79eff') : i % 2 === 0 ? '#e3fafc' : '#74f2ff';
        ctx.beginPath();
        ctx.moveTo(cx2 - 4, edgeY);
        ctx.lineTo(cx2 + 4, edgeY);
        ctx.lineTo(cx2, edgeY + dir * ch2);
        ctx.closePath();
        ctx.fill();
      }
      drawMiniGem(x + 18, cy, 5.6, isAm ? '#e599f7' : '#74f2ff', '#ffffff', isAm ? '#ffe066' : '#e3fafc');
      drawMiniGem(x + w * 0.5, cy, 7.2, isAm ? '#ff6b9d' : '#22d3ee', '#ffffff', isAm ? '#ffd43b' : '#ffffff');
      drawMiniGem(x + w - 18, cy, 5.6, isAm ? '#e599f7' : '#74f2ff', '#ffffff', isAm ? '#ffe066' : '#e3fafc');
      drawSparkleStar(x + w * 0.5 - 12, cy - 5, 4.2, '#ffffff');
    } else if (style === 'ring') {
      // 霓虹星門能量投射環口與三色電漿核心
      ctx.fillStyle = '#4de8ff';
      ctx.fillRect(x + 3, y + 2.5, w - 6, 3.5);
      ctx.fillStyle = '#ff5ec8';
      ctx.fillRect(x + 3, y + h - 6, w - 6, 3.5);
      ctx.fillStyle = '#0a1036';
      roundRect(ctx, x + 10, cy - 5.5, w - 20, 11, 4);
      ctx.fill();
      drawMiniGem(x + 20, cy, 4.8, '#ff5ec8', '#ffffff', '#4de8ff');
      drawMiniGem(x + w * 0.5, cy, 6.6, '#ffd43b', '#ffffff', '#4de8ff');
      drawMiniGem(x + w - 20, cy, 4.8, '#ff5ec8', '#ffffff', '#4de8ff');
    } else if (style === 'moving') {
      // 兩側機械軸承護座（外掛大尺寸旋轉黃銅齒輪於 drawPipeExteriorDecor 繪製）
      for (const bx of [x + 8, x + w - 8]) {
        drawHexBolt(bx, cy, 4.2, '#ffd43b', '#1b1f22');
      }
    } else if (style === 'spike') {
      // 重裝防爆鋼鐵夾具與四顆大尺寸立體六角鋼釘
      ctx.fillStyle = 'rgba(18, 21, 24, 0.52)';
      roundRect(ctx, x + 4, cy - 6, w - 8, 12, 3);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      for (const rx of [x + 12, x + 29, x + w - 29, x + w - 12]) {
        drawHexBolt(rx, cy, 4.5, '#f1f3f5', '#16191c');
      }
    } else {
      for (const rx of [x + 10, x + w - 10]) {
        drawHexBolt(rx, cy, 3.8, '#e9ecef', '#1b1f22');
      }
    }
  }

  // 外輪廓立體浮雕裝飾：適度延伸至管身邊緣外側 3～6px（仍位於安全帽沿寬度內），讓藤蔓花朵、蘑菇、蜘蛛網、竹節、鐵箍與大齒輪一眼就能看清楚
  function drawPipeExteriorDecor(p, x, top, bottom, pw, topCh, botCh, vco, style) {
    const segments = [
      [0, top - topCh, topCh, true],
      [bottom + botCh, GROUND_Y - bottom - botCh, botCh, false],
    ];

    if (style === 'day' || style === 'sakura') {
      const isSak = style === 'sakura';
      const leafCol = isSak ? '#ffd6e4' : '#94f2a2';
      const veinCol = isSak ? '#9e1c4e' : '#134f20';
      const flwA = isSak ? '#fff0f6' : '#ff6b9d';
      const flwB = isSak ? '#ff85a9' : '#ffd43b';
      for (const [sy, sh] of segments) {
        if (sh < 36) continue;
        for (let yy = sy + 20, idx = 0; yy < sy + sh - 14; yy += 38, idx++) {
          const onRight = (idx + p.decoSeed) % 2 === 0;
          const ex = onRight ? x + pw - 1 : x + 1;
          const dir = onRight ? 1 : -1;
          drawMiniLeaf(ex + dir * 3, yy - 5, dir > 0 ? -0.45 : Math.PI + 0.45, leafCol, veinCol, 0.95);
          drawMiniLeaf(ex + dir * 2, yy + 5, dir > 0 ? 0.48 : Math.PI - 0.48, leafCol, veinCol, 0.88);
          if (idx % 2 === 0) {
            drawMiniFlower(ex + dir * 1.5, yy, idx % 4 === 0 ? flwA : flwB, '#fff3bf', 5.8, isSak);
          }
        }
      }
    } else if (style === 'night') {
      // 管身兩側樹皮向外探出的夜光小蘑菇簇
      for (const [sy, sh] of segments) {
        if (sh < 40) continue;
        for (let yy = sy + 26, idx = 0; yy < sy + sh - 16; yy += 46, idx++) {
          const onRight = (idx + p.decoSeed) % 2 === 1;
          const ex = onRight ? x + pw + 1 : x - 1;
          const isV = idx % 2 === 1;
          drawGlowingMushroom(
            ex,
            yy,
            6.2,
            isV ? '#ae3ec9' : '#0ca678',
            isV ? '#e599f7' : '#63e6be',
            isV ? 'rgba(218, 119, 242, 0.28)' : 'rgba(99, 230, 190, 0.3)',
            onRight ? 0.38 : -0.38
          );
        }
      }
    } else if (style === 'sunset') {
      // 突出管身外緣 3px 的立體黃金竹節外環凸脊
      for (const [sy, sh] of segments) {
        if (sh < 28) continue;
        for (let yy = sy + 20; yy < sy + sh - 8; yy += 40) {
          for (const lx of [x - 3, x + pw - 2]) {
            ctx.fillStyle = '#3d1004';
            roundRect(ctx, lx, yy - 2.5, 5, 14, 2);
            ctx.fill();
            ctx.fillStyle = '#ffd43b';
            roundRect(ctx, lx + 0.8, yy - 1, 3.4, 11, 1.5);
            ctx.fill();
          }
        }
      }
    } else if (style === 'volcano') {
      // 赤金鍛鐵箍環兩側外突鉚釘鐵耳與尖刺
      for (const [sy, sh] of segments) {
        if (sh < 38) continue;
        for (let yy = sy + 28; yy < sy + sh - 14; yy += 54) {
          for (const [lx, dir] of [[x - 3.5, -1], [x + pw - 1.5, 1]]) {
            ctx.fillStyle = '#120305';
            ctx.fillRect(lx, yy - 2, 5, 14);
            ctx.fillStyle = '#ff922b';
            ctx.fillRect(lx + 0.8, yy - 0.5, 3.4, 11);
            // 鍛鐵側尖角
            ctx.fillStyle = '#ffd43b';
            ctx.beginPath();
            ctx.moveTo(dir < 0 ? lx : lx + 5, yy + 2);
            ctx.lineTo(dir < 0 ? lx - 4 : lx + 9, yy + 5);
            ctx.lineTo(dir < 0 ? lx : lx + 5, yy + 8);
            ctx.closePath();
            ctx.fill();
          }
        }
      }
    } else if (style === 'graveyard') {
      // 管口與管身 L 型外轉角處的大型銀白蜘蛛網（上下左右四個轉角清晰可見 + 垂掛小蜘蛛）
      if (top - topCh > 26) {
        drawCornerCobweb(x, top - topCh, -1, -1, 23, true, p.phase);
        drawCornerCobweb(x + pw, top - topCh, 1, -1, 19, false, p.phase);
      }
      if (GROUND_Y - bottom - botCh > 26) {
        drawCornerCobweb(x, bottom + botCh, -1, 1, 22, false, p.phase);
        drawCornerCobweb(x + pw, bottom + botCh, 1, 1, 24, true, p.phase + 2.1);
      }
    } else if (style === 'amethyst' || style === 'crystal') {
      // 管身兩側斜向簇生突出的半透明紫／青水晶尖簇
      for (const [sy, sh] of segments) {
        if (sh < 42) continue;
        for (let yy = sy + 26, idx = 0; yy < sy + sh - 18; yy += 52, idx++) {
          const onRight = (idx + p.decoSeed) % 2 === 0;
          const bx = onRight ? x + pw - 1 : x + 1;
          const dir = onRight ? 1 : -1;
          ctx.fillStyle = '#26105c';
          ctx.beginPath();
          ctx.moveTo(bx, yy - 7);
          ctx.lineTo(bx + dir * 8.5, yy - 2);
          ctx.lineTo(bx + dir * 5.5, yy + 6);
          ctx.lineTo(bx, yy + 8);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = idx % 2 === 0 ? '#e599f7' : '#74f2ff';
          ctx.beginPath();
          ctx.moveTo(bx, yy - 5.5);
          ctx.lineTo(bx + dir * 7, yy - 1.5);
          ctx.lineTo(bx + dir * 4.2, yy + 4.8);
          ctx.lineTo(bx, yy + 6.5);
          ctx.closePath();
          ctx.fill();
        }
      }
    } else if (style === 'moving') {
      // 移動水管：於上下管口兩側外掛大尺寸動態嚙合運轉的黃銅＆紅銅機械齒輪組！
      const ang = game.time * 3 + p.phase;
      for (const [capY, ch, isTop] of [[top - topCh, topCh, true], [bottom, botCh, false]]) {
        const gy = capY + ch * 0.5;
        const subOff = isTop ? -10 : 10;
        drawMiniGear(x - vco + 2, gy, 10.2, ang, '#ffd43b', '#e67700', '#063d2c', 8);
        drawMiniGear(x - vco + 10, gy + subOff, 6.6, -ang * 1.5, '#ff922b', '#c92a2a', '#063d2c', 6);
        drawMiniGear(x + pw + vco - 2, gy, 10.2, -ang, '#ffd43b', '#e67700', '#063d2c', 8);
        drawMiniGear(x + pw + vco - 10, gy + subOff, 6.6, ang * 1.5, '#ff922b', '#c92a2a', '#063d2c', 6);
      }
    }
  }

  // 天花板與地面建築柱礎底座（Plinth），讓廊柱與導管穩固銜接天地
  function drawPipePlinth(x, y, w, h, pal, style, isTop) {
    if (h < 20) return;
    const ph = 10;
    const py = isTop ? y : y + h - ph;
    const px = x - 3;
    const pw2 = w + 6;
    fillPipeCylinder(px, py, pw2, ph, pal, style);
    ctx.fillStyle = isTop ? 'rgba(0, 0, 0, 0.28)' : 'rgba(255, 255, 255, 0.28)';
    ctx.fillRect(px + 2, isTop ? py + ph - 3 : py + 1.5, pw2 - 4, 2);
    ctx.strokeStyle = pal.rim || '#071c0c';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(px + 1, py + 1, pw2 - 2, ph - 2);
  }

  // 立體圓柱水管管身：8 階平滑圓柱金屬／石材漸層 + 主題浮雕 + 柱頸立體飾環與投射陰影
  function drawPipeSegment(x, y, w, h, pal, p, style, isTop) {
    if (h <= 0) return;
    fillPipeCylinder(x, y, w, h, pal, style);

    drawShaftDecor(p, x, y, w, h, style, isTop);

    // 管口柱頭與管身交界處的立體投射陰影與雕塑頸環（Necking Molding）
    if (isTop) {
      const sh = Math.min(10, h);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.fillRect(x + 2, y + h - Math.min(6, sh), w - 4, Math.min(6, sh));
      if (h > 11) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.fillRect(x + 3, y + h - 8.5, w - 6, 2.2);
      }
    } else {
      const sh = Math.min(12, h);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillRect(x + 2, y, w - 4, Math.min(6, sh));
      if (h > 6) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
        ctx.fillRect(x + 2, y + 6, w - 4, Math.min(4, h - 6));
      }
      if (h > 12) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
        ctx.fillRect(x + 3, y + 10, w - 6, 2.2);
      }
    }

    ctx.fillStyle = pal.rim || 'rgba(6, 20, 12, 0.92)';
    ctx.fillRect(x, y, 2.8, h);
    ctx.fillRect(x + w - 2.8, y, 2.8, h);

    drawPipePlinth(x, y, w, h, pal, style, isTop);
  }

  function drawCap(x, y, w, h, pal, hazard, p, style, isTop) {
    // 柱頭底部外擴投射微影
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    roundRect(ctx, x + 1, y + (isTop ? -2 : 2), w, h, 3);
    ctx.fill();

    // 環圈本體 8 階圓柱高光漸層
    fillPipeCylinder(x, y, w, h, pal, style + ':cap');

    if (hazard) {
      // 移動管道：嵌入式金屬框高對比黃黑警示斜紋
      ctx.save();
      ctx.beginPath();
      ctx.rect(x + 4, y + 5.5, w - 8, h - 11);
      ctx.clip();
      ctx.fillStyle = '#0c1713';
      ctx.fillRect(x + 4, y + 5.5, w - 8, h - 11);
      ctx.fillStyle = '#ffd43b';
      for (let sx = x - h; sx < x + w; sx += 16) {
        ctx.beginPath();
        ctx.moveTo(sx, y + h);
        ctx.lineTo(sx + 8, y + h);
        ctx.lineTo(sx + 8 + h, y);
        ctx.lineTo(sx + h, y);
        ctx.fill();
      }
      ctx.restore();
      ctx.strokeStyle = '#ffd43b';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x + 4.5, y + 5.5, w - 9, h - 11);
    } else {
      // 上下雙層立體建築線腳倒角
      ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
      ctx.fillRect(x + 3, y + 2.5, w - 6, 3.2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
      ctx.fillRect(x + 4, y + 5.7, w - 8, 1.5);
    }

    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.fillRect(x + 2, y + h - 5, w - 4, 3.5);
    ctx.strokeStyle = pal.rim || 'rgba(6, 20, 12, 0.92)';
    ctx.lineWidth = 2.8;
    ctx.strokeRect(x + 1.4, y + 1.4, w - 2.8, h - 2.8);

    drawCapDecor(p, x, y, w, h, style, isTop);
  }

  function drawPipeObstacle(p) {
    const { pipeWidth: pw } = CONFIG;
    const style = p.style || p.kind || 'pipe';
    const pal = getPipePalette(p);
    const top = p.center - p.gap / 2;
    const bottom = p.center + p.gap / 2;
    const cx = p.x + pw / 2;
    // 視覺升級為 28px 華麗加高柱頭與 6px 飛簷（開口邊界仍嚴格對齊 top 與 bottom，完全不縮減安全通道！）
    const vco = 6;
    const topCh = Math.min(28, Math.max(14, top));
    const botCh = Math.min(28, Math.max(14, GROUND_Y - bottom));

    drawPipeSegment(p.x, 0, pw, top - topCh, pal, p, style, true);
    drawCap(p.x - vco, top - topCh, pw + vco * 2, topCh, pal, p.kind === 'moving', p, style, true);
    drawPipeSegment(p.x, bottom + botCh, pw, GROUND_Y - bottom - botCh, pal, p, style, false);
    drawCap(p.x - vco, bottom, pw + vco * 2, botCh, pal, p.kind === 'moving', p, style, false);
    drawPipeExteriorDecor(p, p.x, top, bottom, pw, topCh, botCh, vco, style);

    if (p.kind === 'gold') {
      // 黃金寶石獎勵管：開口處華麗閃耀四角金星芒與皇家金光微粒
      for (const [dx, dy, ph, sz] of [
        [-20, -p.gap * 0.25, 0, 7.5],
        [20, p.gap * 0.23, 1.8, 7],
        [0, 0, 3.4, 9],
        [-12, p.gap * 0.16, 4.9, 5],
      ]) {
        const tw = 0.45 + 0.55 * Math.sin(game.time * 6.5 + p.phase + ph);
        drawSparkleStar(
          cx + dx,
          p.center + dy,
          sz * (0.78 + tw * 0.35),
          `rgba(255, 252, 225, ${0.65 + tw * 0.35})`,
          `rgba(255, 212, 59, ${0.26 + tw * 0.28})`
        );
      }
    } else if (p.kind === 'crystal') {
      // 水晶呼吸開合管：雙股魔法水晶能量束、流動星芒光珠與雙層發光水晶開合箭頭
      const opening = Math.cos(p.t * CONFIG.crystalSpeed + p.phase) >= 0;
      ctx.strokeStyle = 'rgba(210, 185, 255, 0.42)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(cx - 4, top + 3);
      ctx.lineTo(cx - 4, bottom - 3);
      ctx.moveTo(cx + 4, top + 3);
      ctx.lineTo(cx + 4, bottom - 3);
      ctx.stroke();
      ctx.setLineDash([]);

      const span = Math.max(24, bottom - top - 28);
      for (let i = 0; i < 3; i++) {
        const prog = (game.time * 0.9 + p.phase * 0.2 + i * 0.33) % 1;
        const my = top + 14 + (opening ? Math.abs(prog - 0.5) * 2 : 1 - Math.abs(prog - 0.5) * 2) * (span * 0.5);
        drawSparkleStar(cx, my, 4.4, '#ffffff', 'rgba(116, 242, 255, 0.45)');
      }
      for (const [yy, dir] of [[top + 16, opening ? -1 : 1], [bottom - 16, opening ? 1 : -1]]) {
        ctx.fillStyle = '#261363';
        ctx.beginPath();
        ctx.moveTo(cx - 11, yy - dir * 4.5);
        ctx.lineTo(cx + 11, yy - dir * 4.5);
        ctx.lineTo(cx, yy + dir * 8.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#74f2ff';
        ctx.beginPath();
        ctx.moveTo(cx - 8.5, yy - dir * 3.4);
        ctx.lineTo(cx + 8.5, yy - dir * 3.4);
        ctx.lineTo(cx, yy + dir * 6.4);
        ctx.closePath();
        ctx.fill();
      }
    } else if (p.kind === 'ring') {
      // 霓虹光環水管：管口能量投射束 + 四層華麗立體霓虹電漿星環與環繞星珠
      if (!p.ringTaken || p.ringPop < 1) {
        const pop = p.ringTaken ? p.ringPop : 0;
        const rr = (CONFIG.ringRadius - 5) * (1 + pop * 0.55);
        const rx = Math.max(15, rr * 0.46);
        ctx.save();
        ctx.globalAlpha = 1 - pop;
        ctx.strokeStyle = 'rgba(77, 232, 255, 0.34)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx, top);
        ctx.lineTo(cx, p.center - rr - 3);
        ctx.moveTo(cx, bottom);
        ctx.lineTo(cx, p.center + rr + 3);
        ctx.stroke();

        ctx.translate(cx, p.center);
        for (const [lw, col, scale] of [
          [12, 'rgba(255, 94, 200, 0.32)', 1.1],
          [7.5, 'rgba(77, 232, 255, 0.45)', 1.03],
          [4.8, '#4de8ff', 1],
          [2.4, '#ffffff', 0.94],
        ]) {
          ctx.strokeStyle = col;
          ctx.lineWidth = lw;
          ctx.beginPath();
          ctx.ellipse(0, 0, rx * scale, rr * scale, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        const a = game.time * 4.2 + p.phase;
        for (let i = 0; i < 4; i++) {
          const ang = a + (i * Math.PI) / 2;
          const ox = Math.cos(ang) * rx;
          const oy = Math.sin(ang) * rr;
          ctx.fillStyle = i % 2 === 0 ? '#ffd43b' : '#ff5ec8';
          ctx.beginPath();
          ctx.arc(ox, oy, i % 2 === 0 ? 5.2 : 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(ox - 1, oy - 1, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
        drawSparkleStar(0, 0, 5.5, '#fff9db', 'rgba(77, 232, 255, 0.32)');
        ctx.restore();
      }
    } else if (p.kind === 'moving') {
      // 醒目黃銅鑲邊方向指示箭頭徽章
      const dir = Math.cos(p.t * CONFIG.movingSpeed + p.phase) >= 0 ? 1 : -1;
      for (const y of [top - topCh - 18, bottom + botCh + 18]) {
        if (y < 14 || y > GROUND_Y - 14) continue;
        ctx.fillStyle = '#032117';
        ctx.beginPath();
        ctx.moveTo(cx - 12, y - dir * 6);
        ctx.lineTo(cx + 12, y - dir * 6);
        ctx.lineTo(cx, y + dir * 9.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffd43b';
        ctx.beginPath();
        ctx.moveTo(cx - 9, y - dir * 4.5);
        ctx.lineTo(cx + 9, y - dir * 4.5);
        ctx.lineTo(cx, y + dir * 7);
        ctx.closePath();
        ctx.fill();
      }
    } else if (p.kind === 'spike') {
      // 高質感立體雙切面鍍鉻鋼刺（亮銀受光面、暗鋼背光面、熾紅激光刃尖與鉚釘底座）
      for (const t of spikeTriangles(p)) {
        const midX = (t[0] + t[2]) * 0.5;
        const tipDir = Math.sign(t[5] - t[1]);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(t[0], t[1]);
        ctx.lineTo(midX, t[1]);
        ctx.lineTo(t[4], t[5]);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#868e96';
        ctx.beginPath();
        ctx.moveTo(midX, t[1]);
        ctx.lineTo(t[2], t[3]);
        ctx.lineTo(t[4], t[5]);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ff3b3b';
        ctx.beginPath();
        ctx.moveTo(t[4] - 3.6, t[5] - tipDir * 6);
        ctx.lineTo(t[4] + 3.6, t[5] - tipDir * 6);
        ctx.lineTo(t[4], t[5]);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#16191c';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(t[0], t[1]);
        ctx.lineTo(t[2], t[3]);
        ctx.lineTo(t[4], t[5]);
        ctx.closePath();
        ctx.stroke();

        ctx.fillStyle = '#2b3035';
        ctx.fillRect(Math.min(t[0], t[2]), t[1] - (tipDir > 0 ? 2.5 : 0), Math.abs(t[2] - t[0]), 2.5);
      }
    }
  }

  function drawLaserObstacle(p) {
    const { pipeWidth: pw, laserHousingW: hw, laserHousingH: hh, laserNodeR: nr, laserBeamW: bw } = CONFIG;
    const bx = p.x + pw / 2;
    const top = p.center - p.gap / 2;
    const bottom = p.center + p.gap / 2;
    const st = p.laserBroken ? 'off' : p.laserState;
    if (p.laserBroken) {
      ctx.save();
      ctx.globalAlpha = 0.35;
    }

    // 重裝雙軌金屬能量導柱（不具傷害）
    for (const [y0, segH] of [[hh, top - nr - hh], [bottom + nr, GROUND_Y - hh - bottom - nr]]) {
      if (segH <= 0) continue;
      ctx.fillStyle = 'rgba(22, 25, 32, 0.72)';
      ctx.fillRect(bx - 7, y0, 14, segH);
      ctx.fillStyle = 'rgba(173, 181, 189, 0.45)';
      ctx.fillRect(bx - 5, y0, 2.5, segH);
      ctx.fillRect(bx + 2.5, y0, 2.5, segH);
      // 能量線圈環節
      ctx.fillStyle = st === 'on' ? 'rgba(255, 77, 77, 0.7)' : 'rgba(77, 232, 255, 0.35)';
      for (let cy = y0 + 12; cy < y0 + segH - 8; cy += 22) {
        ctx.fillRect(bx - 8, cy, 16, 3.5);
      }
    }

    if (st === 'on') {
      ctx.save();
      if (!LITE) {
        ctx.shadowColor = '#ff2d2d';
        ctx.shadowBlur = 18;
      }
      const wob = bw + Math.sin(game.time * 40) * 1.5;
      for (const [y0, y1] of [[hh, top - nr], [bottom + nr, GROUND_Y - hh]]) {
        if (y1 <= y0) continue;
        ctx.fillStyle = 'rgba(255, 45, 45, 0.28)';
        ctx.fillRect(bx - wob / 2 - 7, y0, wob + 14, y1 - y0);
        ctx.fillStyle = 'rgba(255, 45, 45, 0.92)';
        ctx.fillRect(bx - wob / 2, y0, wob, y1 - y0);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(bx - 2.2, y0, 4.4, y1 - y0);
      }
      ctx.restore();
    } else if (st === 'warn' && Math.floor(game.time * 12) % 2 === 0) {
      ctx.strokeStyle = 'rgba(255, 146, 43, 0.95)';
      ctx.lineWidth = 2.8;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(bx, hh);
      ctx.lineTo(bx, top - nr);
      ctx.moveTo(bx, bottom + nr);
      ctx.lineTo(bx, GROUND_Y - hh);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 精密重裝雷射基座外殼（附黃黑警示邊、六角鉚釘與充能核心條）
    const barCol = st === 'on' ? '#ff3b3b' : st === 'warn' ? '#ff922b' : '#5c1a1a';
    for (const y of [0, GROUND_Y - hh]) {
      ctx.fillStyle = '#16191c';
      roundRect(ctx, bx - hw / 2 - 3, y, hw + 6, hh, 6);
      ctx.fill();
      ctx.fillStyle = '#495057';
      roundRect(ctx, bx - hw / 2 - 1, y + 2, hw + 2, hh - 4, 4);
      ctx.fill();
      ctx.fillStyle = '#ffd43b';
      ctx.fillRect(bx - hw / 2 + 2, y + (y === 0 ? hh - 5 : 2.5), hw - 4, 2.5);
      drawHexBolt(bx - hw / 2 + 5, y + hh / 2, 2.8, '#dee2e6', '#16191c');
      drawHexBolt(bx + hw / 2 - 5, y + hh / 2, 2.8, '#dee2e6', '#16191c');
      ctx.fillStyle = barCol;
      roundRect(ctx, bx - hw / 2 + 11, y + hh / 2 - 4, hw - 22, 8, 2);
      ctx.fill();
      if (st !== 'off') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(bx - hw / 2 + 13, y + hh / 2 - 1.5, hw - 26, 3);
      }
    }
    // 立體裝甲聚焦透鏡發射節點
    const core = st === 'on' ? '#ff2d2d' : st === 'warn' ? '#ff922b' : '#7a2e2e';
    for (const y of [top - nr, bottom + nr]) {
      ctx.fillStyle = '#16191c';
      ctx.beginPath();
      ctx.arc(bx, y, nr + 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#adb5bd';
      ctx.beginPath();
      ctx.arc(bx, y, nr + 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2b3035';
      ctx.beginPath();
      ctx.arc(bx, y, nr * 0.76, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.laserBroken ? '#212529' : core;
      ctx.beginPath();
      ctx.arc(bx, y, nr * 0.56, 0, Math.PI * 2);
      ctx.fill();
      if (!p.laserBroken && st !== 'off') {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(bx - nr * 0.16, y - nr * 0.16, nr * 0.24, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (p.laserBroken) ctx.restore();
  }

  function drawObstacles() {
    for (const p of pipes) {
      if (p.smashed) continue;
      if (p.kind === 'laser') drawLaserObstacle(p);
      else drawPipeObstacle(p);
    }
  }

  function drawEnemies() {
    const r = CONFIG.enemyRadius;
    for (const e of enemies) {
      if (e.dead) continue;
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
    } else if (type === 'dash') {
      // 雙重推進箭頭 »
      c.lineWidth = Math.max(2, r * 0.2);
      c.beginPath();
      c.moveTo(-r * 0.45, -r * 0.42);
      c.lineTo(-r * 0.02, 0);
      c.lineTo(-r * 0.45, r * 0.42);
      c.moveTo(r * 0.02, -r * 0.42);
      c.lineTo(r * 0.48, 0);
      c.lineTo(r * 0.02, r * 0.42);
      c.stroke();
    } else if (type === 'giant') {
      // 蘑菇造型：白底菌柄 + 半圓菌傘與圓點
      c.fillRect(-r * 0.22, r * 0.04, r * 0.44, r * 0.46);
      c.beginPath();
      c.arc(0, r * 0.08, r * 0.56, Math.PI, 0);
      c.closePath();
      c.fill();
      c.fillStyle = POWERUPS.giant.color;
      c.beginPath();
      c.arc(-r * 0.22, -r * 0.14, r * 0.11, 0, Math.PI * 2);
      c.arc(r * 0.2, -r * 0.18, r * 0.09, 0, Math.PI * 2);
      c.fill();
    } else if (type === 'tiny') {
      // 向內縮小的四角箭頭與核心小菱形
      c.lineWidth = Math.max(1.6, r * 0.14);
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          c.beginPath();
          c.moveTo(sx * r * 0.52, sy * r * 0.52);
          c.lineTo(sx * r * 0.22, sy * r * 0.22);
          c.stroke();
        }
      }
      c.beginPath();
      c.arc(0, 0, r * 0.2, 0, Math.PI * 2);
      c.fill();
    } else if (type === 'bomb') {
      // 炸彈本體 + 引線火花
      c.fillStyle = '#212529';
      c.beginPath();
      c.arc(-r * 0.05, r * 0.1, r * 0.46, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.55)';
      c.beginPath();
      c.arc(-r * 0.2, -r * 0.05, r * 0.12, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#ffe066';
      c.lineWidth = Math.max(1.6, r * 0.13);
      c.beginPath();
      c.moveTo(r * 0.18, -r * 0.22);
      c.quadraticCurveTo(r * 0.38, -r * 0.5, r * 0.48, -r * 0.42);
      c.stroke();
      c.fillStyle = '#ff922b';
      c.beginPath();
      c.arc(r * 0.48, -r * 0.42, r * 0.16, 0, Math.PI * 2);
      c.fill();
    } else if (type === 'mystery') {
      // 禮盒 + 金色十字緞帶
      c.fillStyle = '#fff';
      c.fillRect(-r * 0.46, -r * 0.22, r * 0.92, r * 0.72);
      c.fillRect(-r * 0.52, -r * 0.42, r * 1.04, r * 0.22);
      c.fillStyle = '#ffd43b';
      c.fillRect(-r * 0.12, -r * 0.42, r * 0.24, r * 0.92);
      c.fillRect(-r * 0.46, r * 0.04, r * 0.92, r * 0.18);
      c.beginPath();
      c.arc(-r * 0.16, -r * 0.48, r * 0.13, 0, Math.PI * 2);
      c.arc(r * 0.16, -r * 0.48, r * 0.13, 0, Math.PI * 2);
      c.fill();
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

  function drawBackAccessory(c, back, w, h) {
    if (!back) return;
    const t = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
    const flap = Math.sin(t * 7) * 0.14;
    c.save();
    if (back === 'angelWings' || back === 'iceWings' || back === 'fireWings') {
      const colMain = back === 'iceWings' ? '#caf0f8' : back === 'fireWings' ? '#ff922b' : '#ffffff';
      const colInner = back === 'iceWings' ? '#48cae4' : back === 'fireWings' ? '#ffd43b' : '#e5dbff';
      for (const s of [-1, 1]) {
        c.save();
        c.translate(s * w * 0.24, -h * 0.04);
        c.scale(s, 1);
        c.rotate(-0.18 + flap);
        c.fillStyle = colMain;
        c.beginPath();
        c.moveTo(0, 0);
        c.quadraticCurveTo(w * 0.48, -h * 0.36, w * 0.56, -h * 0.06);
        c.quadraticCurveTo(w * 0.46, h * 0.12, w * 0.28, h * 0.16);
        c.quadraticCurveTo(w * 0.16, h * 0.24, 0, h * 0.14);
        c.closePath();
        c.fill();
        c.fillStyle = colInner;
        c.beginPath();
        c.ellipse(w * 0.26, -h * 0.03, w * 0.16, h * 0.07, -0.2, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
    } else if (back === 'fairyWings') {
      for (const s of [-1, 1]) {
        c.save();
        c.translate(s * w * 0.25, -h * 0.05);
        c.scale(s, 1);
        c.rotate(flap * 1.2);
        c.fillStyle = 'rgba(185, 251, 192, 0.78)';
        c.strokeStyle = '#40c057';
        c.lineWidth = 1.2;
        c.beginPath();
        c.ellipse(w * 0.22, -h * 0.1, w * 0.22, h * 0.11, -0.35, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.beginPath();
        c.ellipse(w * 0.18, h * 0.08, w * 0.15, h * 0.08, 0.25, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
    } else if (back === 'batWings') {
      c.fillStyle = '#241b4b';
      for (const s of [-1, 1]) {
        c.save();
        c.translate(s * w * 0.24, -h * 0.05);
        c.scale(s, 1);
        c.rotate(-0.12 + flap);
        c.beginPath();
        c.moveTo(0, -2);
        c.quadraticCurveTo(w * 0.36, -h * 0.34, w * 0.56, -h * 0.08);
        c.quadraticCurveTo(w * 0.38, -h * 0.02, w * 0.36, h * 0.12);
        c.quadraticCurveTo(w * 0.2, 0, 0, h * 0.14);
        c.closePath();
        c.fill();
        c.restore();
      }
    } else if (back === 'royalCape' || back === 'wizardCape' || back === 'starCape') {
      const wave = Math.sin(t * 5) * 3;
      c.fillStyle = back === 'royalCape' ? '#c92a2a' : back === 'wizardCape' ? '#4c2a85' : '#3b2878';
      c.beginPath();
      c.moveTo(-w * 0.28, -h * 0.08);
      c.quadraticCurveTo(-w * 0.58, h * 0.22, -w * 0.48 + wave, h * 0.44);
      c.lineTo(w * 0.36 + wave * 0.5, h * 0.4);
      c.quadraticCurveTo(w * 0.42, h * 0.12, w * 0.26, -h * 0.08);
      c.closePath();
      c.fill();
      c.strokeStyle = '#ffd43b';
      c.lineWidth = 2;
      c.stroke();
    } else if (back === 'ninjaTails') {
      const wave = Math.sin(t * 9) * 4;
      c.strokeStyle = '#e03131';
      c.lineWidth = 4;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(-w * 0.32, -h * 0.26);
      c.quadraticCurveTo(-w * 0.56, -h * 0.3 + wave * 0.5, -w * 0.72, -h * 0.18 + wave);
      c.moveTo(-w * 0.32, -h * 0.22);
      c.quadraticCurveTo(-w * 0.52, -h * 0.14 - wave * 0.4, -w * 0.66, -h * 0.04 - wave * 0.7);
      c.stroke();
    } else if (back === 'jetpack') {
      c.fillStyle = '#adb5bd';
      roundRect(c, -w * 0.52, -h * 0.14, w * 0.22, h * 0.38, 4);
      c.fill();
      c.fillStyle = '#495057';
      c.fillRect(-w * 0.48, h * 0.22, w * 0.14, 5);
      c.fillStyle = '#ff922b';
      c.beginPath();
      c.moveTo(-w * 0.47, h * 0.27);
      c.lineTo(-w * 0.35, h * 0.27);
      c.lineTo(-w * 0.41, h * 0.4 + Math.sin(t * 20) * 3);
      c.closePath();
      c.fill();
    }
    c.restore();
  }

  function drawBlush(c, col, w, h) {
    if (!col) return;
    c.save();
    c.fillStyle = col;
    c.globalAlpha *= 0.42;
    c.beginPath();
    c.ellipse(-w * 0.2, -h * 0.02, w * 0.1, h * 0.048, 0, 0, Math.PI * 2);
    c.ellipse(w * 0.28, -h * 0.02, w * 0.09, h * 0.045, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  function drawAccessory(c, type, w, h) {
    const top = -h / 2;
    const t = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
    c.save();
    c.shadowColor = 'transparent';
    if (type === 'sprout') {
      c.strokeStyle = '#2b8a3e';
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(0, top + 5);
      c.quadraticCurveTo(3, top - 4, 0, top - 10);
      c.stroke();
      c.fillStyle = '#40c057';
      c.beginPath();
      c.ellipse(-7, top - 9, 7.5, 3.8, -0.45, 0, Math.PI * 2);
      c.ellipse(7, top - 10, 7.5, 3.8, 0.45, 0, Math.PI * 2);
      c.fill();
      // 嫩芽頂端小白花
      c.fillStyle = '#ffffff';
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        c.beginPath();
        c.arc(Math.cos(a) * 3.5, top - 14 + Math.sin(a) * 3.5, 2.2, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = '#ffd43b';
      c.beginPath();
      c.arc(0, top - 14, 2, 0, Math.PI * 2);
      c.fill();
    } else if (type === 'bow') {
      const bx = w * 0.2;
      const by = top + h * 0.1;
      // 緞帶垂尾
      c.fillStyle = '#c2255c';
      c.beginPath();
      c.moveTo(bx - 2, by + 2);
      c.lineTo(bx - 8, by + 13);
      c.lineTo(bx - 1, by + 10);
      c.moveTo(bx + 2, by + 2);
      c.lineTo(bx + 8, by + 13);
      c.lineTo(bx + 1, by + 10);
      c.fill();
      // 立體雙蝴蝶結
      c.fillStyle = '#ff4d8d';
      c.beginPath();
      c.ellipse(bx - 7, by, 7.5, 5.5, -0.25, 0, Math.PI * 2);
      c.ellipse(bx + 7, by, 7.5, 5.5, 0.25, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#fff0f6';
      c.beginPath();
      c.arc(bx, by, 3.5, 0, Math.PI * 2);
      c.fill();
    } else if (type === 'halo') {
      c.strokeStyle = 'rgba(255, 224, 102, 0.38)';
      c.lineWidth = 6.5;
      c.beginPath();
      c.ellipse(0, top - 7, w * 0.32, 5, 0, 0, Math.PI * 2);
      c.stroke();
      c.strokeStyle = '#ffd43b';
      c.lineWidth = 2.8;
      c.stroke();
    } else if (type === 'witchHat') {
      const brimY = top + h * 0.1;
      c.fillStyle = '#4c2a85';
      c.beginPath();
      c.ellipse(0, brimY, w * 0.52, 5.5, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#5f3dc4';
      c.beginPath();
      c.moveTo(-w * 0.3, brimY);
      c.quadraticCurveTo(-w * 0.05, brimY - 18, w * 0.2, brimY - 27);
      c.lineTo(w * 0.24, brimY - 21);
      c.lineTo(w * 0.3, brimY);
      c.closePath();
      c.fill();
      c.fillStyle = '#ff922b';
      c.fillRect(-w * 0.25, brimY - 7, w * 0.5, 4.5);
      c.fillStyle = '#ffd43b';
      c.fillRect(-4, brimY - 8, 8, 6);
    } else if (type === 'crown') {
      const baseY = top + h * 0.1;
      const cw = w * 0.6;
      c.fillStyle = '#fcc419';
      c.strokeStyle = '#b45309';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(-cw / 2, baseY);
      c.lineTo(-cw * 0.54, baseY - 14);
      c.lineTo(-cw * 0.24, baseY - 7);
      c.lineTo(0, baseY - 19);
      c.lineTo(cw * 0.24, baseY - 7);
      c.lineTo(cw * 0.54, baseY - 14);
      c.lineTo(cw / 2, baseY);
      c.closePath();
      c.fill();
      c.stroke();
      for (const [gx, gy, col] of [[0, baseY - 6, '#ff4d6d'], [-cw * 0.28, baseY - 4, '#4de8ff'], [cw * 0.28, baseY - 4, '#51cf66']]) {
        c.fillStyle = col;
        c.beginPath();
        c.arc(gx, gy, 2.4, 0, Math.PI * 2);
        c.fill();
      }
    } else if (type === 'pirate') {
      const by = top + h * 0.11;
      // 紅頭巾與三角海盜船長帽
      c.fillStyle = '#e03131';
      c.fillRect(-w * 0.36, by - 2, w * 0.72, 5);
      c.fillStyle = '#1b1f2a';
      c.beginPath();
      c.moveTo(-w * 0.5, by);
      c.quadraticCurveTo(0, by - 24, w * 0.5, by);
      c.quadraticCurveTo(0, by + 4, -w * 0.5, by);
      c.fill();
      c.strokeStyle = '#ffd43b';
      c.lineWidth = 1.8;
      c.stroke();
      // 帽徽金色十字小圓章 + 帥氣單眼眼罩
      c.fillStyle = '#fff3bf';
      c.beginPath();
      c.arc(0, by - 8, 3.5, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#1b1f2a';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(-w * 0.34, -h * 0.22);
      c.lineTo(w * 0.34, -h * 0.1);
      c.stroke();
      c.fillStyle = '#1b1f2a';
      c.beginPath();
      c.arc(-w * 0.04, -h * 0.15, 4.2, 0, Math.PI * 2);
      c.fill();
    } else if (type === 'chef') {
      const by = top + h * 0.1;
      // 蓬鬆法式主廚高帽 + 紅領巾
      c.fillStyle = '#ffffff';
      c.strokeStyle = '#dee2e6';
      c.lineWidth = 1.5;
      for (const [dx, dy, r] of [[-9, -15, 7], [0, -18, 8.5], [9, -15, 7]]) {
        c.beginPath();
        c.arc(dx, by + dy, r, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
      c.fillRect(-w * 0.28, by - 11, w * 0.56, 11);
      c.strokeRect(-w * 0.28, by - 11, w * 0.56, 11);
      c.fillStyle = '#ff5a6e';
      c.beginPath();
      c.moveTo(-w * 0.22, h * 0.16);
      c.lineTo(w * 0.22, h * 0.16);
      c.lineTo(w * 0.06, h * 0.28);
      c.closePath();
      c.fill();
    } else if (type === 'ninja') {
      // 忍者赤紅護額與金屬額當
      const hy = top + h * 0.18;
      c.fillStyle = '#c92a2a';
      c.fillRect(-w * 0.38, hy - 4, w * 0.76, 7);
      c.fillStyle = '#ced4da';
      c.fillRect(-8, hy - 3, 18, 5);
      c.fillStyle = '#495057';
      c.fillRect(-6, hy - 1.5, 2, 2);
      c.fillRect(6, hy - 1.5, 2, 2);
    } else if (type === 'pharaoh') {
      // 古埃及藍金條紋法老頭冠與聖蛇徽
      const by = top + h * 0.08;
      c.fillStyle = '#1d4e89';
      c.beginPath();
      c.moveTo(-w * 0.44, by + 18);
      c.lineTo(-w * 0.38, by - 8);
      c.quadraticCurveTo(0, by - 18, w * 0.38, by - 8);
      c.lineTo(w * 0.44, by + 18);
      c.lineTo(w * 0.26, by + 18);
      c.lineTo(w * 0.24, by + 1);
      c.lineTo(-w * 0.24, by + 1);
      c.lineTo(-w * 0.26, by + 18);
      c.closePath();
      c.fill();
      c.fillStyle = '#ffd43b';
      c.fillRect(-w * 0.34, by - 4, w * 0.68, 4);
      c.fillRect(-w * 0.41, by + 5, w * 0.14, 3);
      c.fillRect(w * 0.27, by + 5, w * 0.14, 3);
      c.fillRect(-w * 0.43, by + 12, w * 0.15, 3);
      c.fillRect(w * 0.28, by + 12, w * 0.15, 3);
      c.fillStyle = '#ff922b';
      c.beginPath();
      c.arc(2, by - 9, 4, 0, Math.PI * 2);
      c.fill();
    } else if (type === 'astronaut') {
      // 透明太空玻璃頭盔罩、高光弧線與通訊天線
      c.strokeStyle = '#74c0fc';
      c.lineWidth = 2.4;
      c.fillStyle = 'rgba(165, 216, 255, 0.16)';
      c.beginPath();
      c.arc(0, -h * 0.08, w * 0.56, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.strokeStyle = 'rgba(255, 255, 255, 0.8)';
      c.lineWidth = 2.2;
      c.beginPath();
      c.arc(0, -h * 0.08, w * 0.47, -2.35, -1.35);
      c.stroke();
      c.strokeStyle = '#adb5bd';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-w * 0.36, top - 2);
      c.lineTo(-w * 0.44, top - 12);
      c.stroke();
      c.fillStyle = '#ff6b6b';
      c.beginPath();
      c.arc(-w * 0.44, top - 13, 3, 0, Math.PI * 2);
      c.fill();
    } else if (type === 'strawberry') {
      // 草莓籽點綴 + 翠綠草莓蒂葉帽與小白花
      c.fillStyle = 'rgba(255, 243, 191, 0.85)';
      for (const [sx, sy] of [[-8, 6], [6, 8], [-2, 14], [11, 2], [-11, -1]]) {
        c.fillRect(sx, sy, 2, 2.5);
      }
      const by = top + 5;
      c.fillStyle = '#2b8a3e';
      for (const ang of [-0.9, -0.45, 0, 0.45, 0.9]) {
        c.beginPath();
        c.ellipse(Math.sin(ang) * 11, by + Math.cos(ang) * 2, 6.5, 3.2, ang * 0.5, 0, Math.PI * 2);
        c.fill();
      }
      c.fillRect(-1.5, by - 8, 3, 7);
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(10, by - 2, 4, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#ffd43b';
      c.beginPath();
      c.arc(10, by - 2, 1.8, 0, Math.PI * 2);
      c.fill();
    } else if (type === 'iceCrown') {
      // 冰雪水晶五尖皇冠
      const by = top + h * 0.09;
      c.fillStyle = '#caf0f8';
      c.strokeStyle = '#0096c7';
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(-w * 0.32, by);
      c.lineTo(-w * 0.28, by - 12);
      c.lineTo(-w * 0.14, by - 5);
      c.lineTo(0, by - 20);
      c.lineTo(w * 0.14, by - 5);
      c.lineTo(w * 0.28, by - 12);
      c.lineTo(w * 0.32, by);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(0, by - 9, 2.5, 0, Math.PI * 2);
      c.fill();
    } else if (type === 'flameCrown') {
      // 跳動烈焰魔角與火冠
      const by = top + h * 0.1;
      const flick = Math.sin(t * 14) * 2.5;
      c.fillStyle = '#2b090c';
      for (const s of [-1, 1]) {
        c.beginPath();
        c.moveTo(s * w * 0.18, by);
        c.lineTo(s * w * 0.38, by - 14);
        c.lineTo(s * w * 0.3, by + 3);
        c.closePath();
        c.fill();
      }
      c.fillStyle = '#ff5400';
      c.beginPath();
      c.moveTo(-11, by);
      c.quadraticCurveTo(-8, by - 14, -4, by - 10);
      c.quadraticCurveTo(0, by - 23 - flick, 4, by - 10);
      c.quadraticCurveTo(8, by - 14, 11, by);
      c.closePath();
      c.fill();
      c.fillStyle = '#ffd43b';
      c.beginPath();
      c.moveTo(-6, by);
      c.quadraticCurveTo(0, by - 14 - flick * 0.7, 6, by);
      c.closePath();
      c.fill();
    } else if (type === 'unicorn') {
      // 彩虹花朵鬃毛與金色螺旋獨角獸角
      const by = top + h * 0.08;
      for (const [dx, dy, col] of [[-10, 1, '#ff8fab'], [-4, -1, '#ffd166'], [3, -1, '#72efdd'], [9, 1, '#b197fc']]) {
        c.fillStyle = col;
        c.beginPath();
        c.arc(dx, by + dy, 4.5, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = '#ffd43b';
      c.strokeStyle = '#e67700';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(-4, by - 2);
      c.lineTo(3, by - 22);
      c.lineTo(5, by - 2);
      c.closePath();
      c.fill();
      c.stroke();
    } else if (type === 'visor') {
      // 賽博耳機與霓虹護目鏡
      const vy = -h * 0.16;
      c.strokeStyle = '#1b2447';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(0, -h * 0.12, w * 0.45, Math.PI * 1.08, -Math.PI * 0.08);
      c.stroke();
      c.fillStyle = '#ff4fd8';
      c.fillRect(-w * 0.48, vy - 5, 5, 11);
      c.fillRect(w * 0.48 - 5, vy - 5, 5, 11);
      if (!LITE) {
        c.shadowColor = 'rgba(77, 232, 255, 0.9)';
        c.shadowBlur = 8;
      }
      c.fillStyle = '#0b1030';
      c.fillRect(-w * 0.36, vy - 5, w * 0.72, 10);
      c.fillStyle = '#4de8ff';
      c.fillRect(-w * 0.32, vy - 3, w * 0.64, 6);
      c.fillStyle = '#ffffff';
      c.fillRect(-w * 0.26, vy - 2, 7, 2);
    } else if (type === 'horns') {
      // 暗影雙魔角與額間紫晶
      c.fillStyle = '#221c44';
      for (const s of [-1, 1]) {
        c.beginPath();
        c.moveTo(s * w * 0.13, top + 6);
        c.quadraticCurveTo(s * w * 0.4, top - 4, s * w * 0.36, top - 15);
        c.lineTo(s * w * 0.31, top + 8);
        c.closePath();
        c.fill();
      }
      c.fillStyle = '#ff5ec8';
      c.beginPath();
      c.moveTo(0, top + 2);
      c.lineTo(3.5, top + 7);
      c.lineTo(0, top + 12);
      c.lineTo(-3.5, top + 7);
      c.closePath();
      c.fill();
    } else if (type === 'orbit') {
      // 星河皇冠與雙軌道環繞星辰
      c.fillStyle = '#ffd43b';
      c.beginPath();
      c.moveTo(-7, top + 3);
      c.lineTo(0, top - 9);
      c.lineTo(7, top + 3);
      c.closePath();
      c.fill();
      c.strokeStyle = 'rgba(212, 165, 255, 0.65)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.ellipse(0, -h * 0.04, w * 0.64, h * 0.2, -0.22, 0, Math.PI * 2);
      c.stroke();
      for (let i = 0; i < 3; i++) {
        const a = t * 1.8 + (i * Math.PI * 2) / 3;
        const x = Math.cos(a) * w * 0.64;
        const y = -h * 0.04 + Math.sin(a) * h * 0.2;
        c.fillStyle = i === 0 ? '#fff3bf' : i === 1 ? '#4de8ff' : '#ff8fab';
        c.beginPath();
        c.arc(x, y, 2.8, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.restore();
  }

  // 在 (0,0) 繪製指定角色，高度為 size（依序繪製：背部翅膀/披風 → 漸層本體 → 腮紅 → 頭飾配件）
  function drawCharacter(c, id, size) {
    const ch = CHAR_MAP.get(id) || CHARACTERS[0];
    const sprite = getSprite(ch);
    const h = size;
    let w = size * 0.85;
    if (sprite) {
      w = size * (sprite.width / sprite.height);
    }
    drawBackAccessory(c, ch.back, w, h);
    if (sprite) {
      c.drawImage(sprite, -w / 2, -h / 2, w, h);
    } else {
      drawFallbackGhost(c, size, ch.tint);
    }
    drawBlush(c, ch.blush, w, h);
    drawAccessory(c, ch.accessory, w, h);
  }

  function drawGhost() {
    const size = CONFIG.ghostSize * ghost.scale;
    // 地面上的影子：離地越高越小、越淡，增加景深
    const alt = clamp((GROUND_Y - ghost.y) / GROUND_Y, 0, 1);
    ctx.fillStyle = `rgba(0, 0, 0, ${0.28 * (1 - alt * 0.75)})`;
    const sw = Math.round((size * 0.75 * (1 - alt * 0.55)) / 2) * 2;
    ctx.fillRect(Math.round(ghost.x - sw / 2), GROUND_Y + 1, sw, 4);
    ctx.fillRect(Math.round(ghost.x - sw / 2 + 4), GROUND_Y + 5, Math.max(0, sw - 8), 2);
    ctx.save();
    ctx.translate(ghost.x, ghost.y);

    // 衝刺殘影與破風光錐
    if (effects.dash > 0) {
      ctx.fillStyle = 'rgba(56, 217, 169, 0.22)';
      ctx.beginPath();
      ctx.ellipse(-size * 0.45, 0, size * 0.95, size * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 243, 191, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(size * 0.12, 0, size * 0.68, -0.95, 0.95);
      ctx.stroke();
    }

    // 巨大化霸氣光圈
    if (effects.giant > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(game.time * 10);
      ctx.strokeStyle = `rgba(255, 146, 43, ${0.35 + pulse * 0.35})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.64, 0, Math.PI * 2);
      ctx.stroke();
    }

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

  function drawActionOverlays() {
    // 衝刺全畫面速度線
    if (effects.dash > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      for (let i = 0; i < 9; i++) {
        const y = ((i * 67 + Math.floor(game.time * 240)) % (GROUND_Y - 30)) + 15;
        const len = 55 + (i % 3) * 35;
        const x = viewW - (((game.time * 1100 + i * 137) % (viewW + len)));
        ctx.fillRect(x, y, len, 2);
      }
      ctx.restore();
    }
    // 炸彈擴散雙重火金衝擊波與瞬間閃光
    if (game.shockwave) {
      const sw = game.shockwave;
      const maxR = Math.max(viewW, H) * 1.05;
      ctx.save();
      if (sw.t < 0.25) {
        ctx.fillStyle = `rgba(255, 243, 191, ${(1 - sw.t / 0.25) * 0.28})`;
        ctx.fillRect(0, 0, viewW, H);
      }
      ctx.globalAlpha = Math.max(0, 1 - sw.t);
      ctx.strokeStyle = '#ff6b35';
      ctx.lineWidth = 14 * (1 - sw.t * 0.55);
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.t * maxR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#fff3bf';
      ctx.lineWidth = 6 * (1 - sw.t * 0.5);
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.t * maxR * 0.78, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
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
      if (f.t < 0) continue;
      const t = f.t * f.t * (3 - 2 * f.t); // ease in-out
      const cx = f.sx + (f.sx - 40 > HUD_COIN.x ? -60 : 40);
      const cy = Math.min(f.sy, HUD_COIN.y) - 90;
      const x = (1 - t) * (1 - t) * f.sx + 2 * (1 - t) * t * cx + t * t * HUD_COIN.x;
      const y = (1 - t) * (1 - t) * f.sy + 2 * (1 - t) * t * cy + t * t * HUD_COIN.y;
      drawCoinShape(ctx, x, y, CONFIG.coinRadius * (1 - t * 0.35), game.time * 14);
    }
  }

  function sceneBannerAlpha() {
    if (scene.banner <= 0) return 0;
    const total = CONFIG.sceneBanner;
    return clamp(Math.min(scene.banner / 0.35, (total - scene.banner) / 0.25), 0, 1);
  }

  function drawHUD() {
    if (game.state !== 'playing' && game.state !== 'paused') return;
    ctx.save();

    const bAlpha = sceneBannerAlpha();
    const scoreShift = Math.round(bAlpha * 16);
    const timerShift = Math.round(bAlpha * 14);

    // 分數：街機字型、霓虹雙層陰影，變動時彈跳（場景提示出現時微幅下移避開頂部提示條）
    if (game.score !== hudFx.lastScore) {
      if (game.score > hudFx.lastScore) hudFx.scorePop = 1;
      hudFx.lastScore = game.score;
    }
    const pop = 1 + 0.28 * Math.sin(hudFx.scorePop * Math.PI) * (hudFx.scorePop > 0 ? 1 : 0);
    const scoreText = String(game.score);
    ctx.save();
    ctx.translate(viewW / 2, 54 + scoreShift);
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
      hudPanel(bx - 4, 36 + scoreShift, 46, 26, `rgba(255, 204, 51, ${glow})`, 'rgba(60, 40, 0, 0.75)');
      hudText('×2', bx + 19, 50 + scoreShift, 14, 'center', '#ffcc33', FONT_ARCADE);
    }

    // 限時模式倒數：像素面板 + 分段進度條，最後 10 秒變紅閃爍
    if (game.mode === 'timed') {
      const secs = Math.ceil(game.timeLeft);
      const urgent = secs <= 10;
      const flash = urgent && Math.floor(game.time * 4) % 2 === 0;
      const color = urgent ? '#ff5a6e' : '#4de8ff';
      const pw = 190;
      const px = viewW / 2 - pw / 2;
      hudPanel(px, 88 + timerShift, pw, 42, flash ? 'rgba(255, 90, 110, 1)' : 'rgba(76, 85, 179, 0.9)');
      const tScale = urgent ? 1 + 0.1 * Math.max(0, Math.sin((game.timeLeft % 1) * Math.PI)) : 1;
      ctx.save();
      ctx.translate(viewW / 2, 103 + timerShift);
      ctx.scale(tScale, tScale);
      hudText(`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`, 0, 0, 15, 'center', urgent ? '#ff8a98' : '#ffffff', FONT_ARCADE);
      ctx.restore();
      segBar(px + 10, 117 + timerShift, pw - 20, 6, game.timeLeft / TIMED_DURATION, color, 20);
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
    let y = viewW < 480 ? (game.mode === 'timed' ? 136 + timerShift : 84 + Math.round(bAlpha * 12)) : 62;
    for (const type of POWERUP_TYPES) {
      const def = POWERUPS[type];
      if (def.instant) continue;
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
    const a = sceneBannerAlpha();
    const s = SCENES[scene.cur];
    const cssScale = canvas.clientHeight > 0 ? H / canvas.clientHeight : 1;
    const leftSafe = 12 + 54 + String(game.runCoins).length * 14 + 8;
    const rightSafe = viewW - Math.max(52, Math.ceil(58 * cssScale)) - 6;
    const availW = Math.max(104, rightSafe - leftSafe);
    const wide = availW >= 230;
    const bh = wide ? 30 : 26;
    const fontSize = wide ? 15 : availW < 132 ? 12 : 13;
    const label = `${s.icon} ${s.name}`;

    ctx.save();
    ctx.font = `400 ${fontSize}px ${FONT_PIXEL}`;
    const labelW = ctx.measureText(label).width;
    let tagW = 0;
    if (wide) {
      ctx.font = `400 9px ${FONT_ARCADE}`;
      tagW = ctx.measureText('STAGE').width + 12;
    }
    const targetBw = clamp(Math.ceil(labelW + tagW + (wide ? 28 : 18)), wide ? 176 : 104, Math.min(310, availW));
    const wScale = 0.88 + 0.12 * Math.min(1, (total - scene.banner) / 0.2);
    const bw = Math.round(targetBw * wScale);
    const cx = clamp(viewW / 2, leftSafe + bw / 2, Math.max(leftSafe + bw / 2, rightSafe - bw / 2));
    const bx = Math.round(cx - bw / 2);
    const topY = Math.round((wide ? 8 : 11) - (1 - a) * 24);
    const midY = topY + bh / 2;

    ctx.globalAlpha = a;
    hudPanel(bx, topY, bw, bh, 'rgba(77, 232, 255, 0.78)', 'rgba(8, 10, 28, 0.56)');
    ctx.fillStyle = 'rgba(255, 94, 200, 0.82)';
    ctx.fillRect(bx + 5, topY + 2, Math.max(8, bw - 10), 2);
    if (wide) {
      const tx = cx - (tagW + labelW) / 2;
      hudText('STAGE', tx, midY + 1, 9, 'left', '#4de8ff', FONT_ARCADE);
      ctx.fillStyle = 'rgba(77, 232, 255, 0.5)';
      ctx.fillRect(Math.round(tx + tagW - 7), topY + 7, 2, bh - 14);
      hudText(label, tx + tagW, midY + 1, fontSize, 'left', '#fff9db');
    } else {
      hudText(label, cx, midY + 1, fontSize, 'center', '#fff9db');
    }
    ctx.restore();
  }

  function render() {
    drawWithSceneFade(drawSceneBackground);
    const shaking = game.shake > 0 && game.state === 'playing';
    if (shaking) {
      const mag = Math.min(6, game.shake * 24);
      ctx.save();
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }
    drawObstacles();
    drawCoins();
    drawPowerups();
    drawEnemies();
    if (shaking) ctx.restore();
    drawWithSceneFade(drawSceneGround);
    if (shaking) {
      const mag = Math.min(5, game.shake * 20);
      ctx.save();
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }
    drawGhost();
    drawParticles();
    if (shaking) ctx.restore();
    drawActionOverlays();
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
