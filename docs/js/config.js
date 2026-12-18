'use strict';

/* =============================================================================
 * 檔案：docs/js/config.js
 * 職責：遊戲核心常數、物理與難度參數、18 種幽靈角色設定、10 大場景清單、
 *       9 種道具定義、成就條件，以及通用數學／碰撞／亂數／漸層快取工具函式。
 * 修改提示：想調整重力、速度、道具秒數、新增角色或修改價格，請編輯此檔案。
 * ============================================================================= */
(() => {
  const FK = (window.__FK__ = {});

  // ---------------------------------------------------------------------------
  // 設定
  // ---------------------------------------------------------------------------
  const W = 800; // 基準邏輯寬度（4:3 桌機與場景縮圖）
  const H = 600; // 邏輯高度（固定不變，確保各裝置重力與跳躍手感一致）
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
    { id: 'gingerbrave', name: '勇敢薑餅', price: 95, tint: '#d9822b', grad: ['#ffe8cc', '#e08e3c', '#9c5218'], blush: '#ff8fab', back: 'candyCaneBack', accessory: 'gingerIcing' },
    { id: 'ninja', name: '疾風忍者', price: 110, tint: '#748ffc', grad: ['#dbe4ff', '#4c6ef5'], back: 'ninjaTails', accessory: 'ninja' },
    { id: 'santa', name: '聖誕老公公', price: 120, tint: '#ffc9c9', grad: ['#ffffff', '#ffe3e3', '#ffa8a8'], blush: '#ff6b6b', back: 'giftSack', accessory: 'santaHat' },
    { id: 'pharaoh', name: '古埃及法老', price: 130, tint: '#ffd43b', grad: ['#fff3bf', '#f08c00'], accessory: 'pharaoh' },
    { id: 'reindeer', name: '聖誕馴鹿', price: 140, tint: '#e6a15c', grad: ['#fff3e0', '#e6a15c', '#a66332'], blush: '#ff8787', back: 'hollyScarf', accessory: 'antlers' },
    { id: 'gold', name: '黃金王者', price: 150, tint: '#ffd43b', grad: ['#fff9db', '#fcc419', '#e67700'], back: 'royalCape', accessory: 'crown' },
    { id: 'astronaut', name: '太空探險家', price: 165, tint: '#d0ebff', grad: ['#ffffff', '#a5d8ff'], back: 'jetpack', accessory: 'astronaut' },
    { id: 'liondance', name: '醒獅賀歲', price: 175, tint: '#ff8787', grad: ['#fff3bf', '#ff8787', '#e03131'], blush: '#ffd43b', back: 'lionCloak', accessory: 'lionHead' },
    { id: 'strawberry', name: '草莓甜心', price: 180, tint: '#ff8787', grad: ['#ffd8e0', '#ff4d6d'], blush: '#fff0f6', accessory: 'strawberry' },
    { id: 'creamberry', name: '奶油泡芙', price: 195, tint: '#ffd8a8', grad: ['#fffdf7', '#ffe8cc', '#ffa94d'], blush: '#ff70a6', back: 'creamCape', accessory: 'creamBeret' },
    { id: 'frost', name: '冰雪女王', price: 200, tint: '#99e9f2', grad: ['#ffffff', '#90e0ef', '#48cae4'], back: 'iceWings', accessory: 'iceCrown' },
    { id: 'fortunegod', name: '招財福神', price: 210, tint: '#ffd43b', grad: ['#fff9db', '#ffd43b', '#e67700'], blush: '#ff6b6b', back: 'fortuneRibbon', accessory: 'fortuneHat' },
    { id: 'flame', name: '烈焰魔王', price: 230, tint: '#ff922b', grad: ['#fff3bf', '#ff7b00', '#e03131'], back: 'fireWings', accessory: 'flameCrown' },
    { id: 'seafairy', name: '滄海仙子', price: 245, tint: '#72efdd', grad: ['#f0fcff', '#72efdd', '#0096c7'], blush: '#ffafcc', back: 'waterWings', accessory: 'pearlTiara' },
    { id: 'rainbow', name: '彩虹獨角獸', price: 260, tint: '#ffc9de', grad: ['#ffc9de', '#fff3bf', '#b2f7ef', '#d0bfff'], blush: '#ff70a6', back: 'angelWings', accessory: 'unicorn' },
    { id: 'cacaoknight', name: '黑巧騎士', price: 280, tint: '#9775fa', grad: ['#ede9fe', '#845ef7', '#3b1f2b'], back: 'cacaoCape', accessory: 'cacaoHelm' },
    { id: 'ringmaster', name: '星光團長', price: 295, tint: '#e599f7', grad: ['#fff0f6', '#f783ac', '#9c36b5'], blush: '#ff70a6', back: 'circusCape', accessory: 'topHat' },
    { id: 'moonlight', name: '星月魔女', price: 320, tint: '#c084fc', grad: ['#fff9db', '#b197fc', '#241b57'], blush: '#ffa8d5', back: 'moonVeil', accessory: 'crescentHat' },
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
    { id: 'xmas', name: '聖誕小鎮', icon: '❅' },
    { id: 'lunar', name: '農曆新年', icon: '◈' },
    { id: 'candy', name: '糖果王國', icon: '♥' },
    { id: 'ocean', name: '珊瑚海宮', icon: '≋' },
    { id: 'carnival', name: '夢幻樂園', icon: '★' },
  ];
  // 從玩家選擇的起始場景開始，每 15 分切換到下一個，全部場景依序循環
  const sceneIndexFor = (score) => (FK.save.prefs.startScene + Math.floor(score / CONFIG.scenePoints)) % SCENES.length;

  // 成就：value() 回傳目前進度（取歷史最佳與本局數值較大者）
  const inRun = () => FK.game.state === 'playing' || FK.game.state === 'paused' || FK.game.state === 'over';
  const runScore = () => (inRun() ? FK.game.score : 0);
  const ACHIEVEMENTS = [
    { id: 'first', icon: '🚀', name: '初次起飛', desc: '第一次開始遊戲', reward: 5, target: 1, value: () => FK.save.stats.gamesPlayed },
    { id: 'score10', icon: '🎈', name: '新手飛行員', desc: '單場獲得 10 分', reward: 10, target: 10, value: () => Math.max(FK.save.stats.bestScore, runScore()) },
    { id: 'score50', icon: '🛩️', name: '飛行高手', desc: '單場獲得 50 分', reward: 30, target: 50, value: () => Math.max(FK.save.stats.bestScore, runScore()) },
    { id: 'score100', icon: '👑', name: '幽靈傳說', desc: '單場獲得 100 分', reward: 80, target: 100, value: () => Math.max(FK.save.stats.bestScore, runScore()) },
    { id: 'coins100', icon: '💰', name: '金幣收藏家', desc: '累積收集 100 枚金幣', reward: 20, target: 100, value: () => FK.save.stats.totalCoins },
    { id: 'powerups20', icon: '✨', name: '道具大師', desc: '累積使用 20 次特殊道具', reward: 20, target: 20, value: () => FK.save.stats.totalPowerups },
    { id: 'survive120', icon: '⏳', name: '生存專家', desc: '單場遊戲存活 120 秒', reward: 40, target: 120, value: () => Math.floor(Math.max(FK.save.stats.bestSurvival, inRun() ? FK.game.runTime : 0)) },
    { id: 'timed20', icon: '⚡', name: '限時達人', desc: '限時模式獲得 20 分', reward: 25, target: 20, value: () => Math.max(FK.save.stats.bestTimed, FK.game.mode === 'timed' ? runScore() : 0) },
    { id: 'explorer', icon: '🌌', name: '場景旅人', desc: '單場遊戲經歷 4 種不同場景', reward: 30, target: 4, value: () => Math.max(FK.save.stats.bestScenes, inRun() ? runScenes() : 0) },
  ];
  const ACH_IDS = new Set(ACHIEVEMENTS.map((a) => a.id));
  const runScenes = () => Math.min(SCENES.length, Math.floor(FK.game.score / CONFIG.scenePoints) + 1);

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

  const AMBIENT_SPAN = 1800;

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

  // 原地過濾陣列元素（保留同一個陣列參照，讓各模組共用陣列且減少記憶體垃圾回收）
  function keepWhere(arr, pred) {
    let w = 0;
    for (let i = 0; i < arr.length; i++) {
      if (pred(arr[i])) arr[w++] = arr[i];
    }
    arr.length = w;
  }

  Object.assign(FK, {
    W,
    H,
    GROUND_H,
    GROUND_Y,
    AMBIENT_SPAN,
    CONFIG,
    KEYS,
    TIMED_DURATION,
    MODES,
    DIFFICULTIES,
    DIFF_IDS,
    MODE_IDS,
    RECORD_TOP,
    POWERUPS,
    POWERUP_TYPES,
    CHARACTERS,
    CHAR_MAP,
    SCENES,
    sceneIndexFor,
    inRun,
    runScore,
    ACHIEVEMENTS,
    ACH_IDS,
    runScenes,
    clamp,
    rand,
    lerp,
    hasKey,
    toCount,
    storage,
    circleRectHit,
    pointSegDist2,
    circleTriangleHit,
    mulberry32,
    roundRect,
    cachedGradient,
    keepWhere,
  });
})();
