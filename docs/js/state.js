'use strict';

/* =============================================================================
 * 檔案：docs/js/state.js
 * 職責：管理畫布與介面 DOM 參照、全螢幕／直橫式自適應縮放（resizeCanvas）、
 *       本局遊戲狀態（game、effects、ghost、scene）、障礙物／金幣／道具／小怪生成，
 *       以及通用粒子特效（addParticle、burst、floatText）。
 * ============================================================================= */
(() => {
  const FK = window.__FK__;
  const {
    W,
    H,
    GROUND_Y,
    AMBIENT_SPAN,
    CONFIG,
    TIMED_DURATION,
    DIFFICULTIES,
    POWERUP_TYPES,
    SCENES,
    sceneIndexFor,
    inRun,
    clamp,
    rand,
    lerp,
    keepWhere,
    save,
    sfx,
  } = FK;

  // ---------------------------------------------------------------------------
  // DOM
  // ---------------------------------------------------------------------------
  const canvas = document.getElementById('game');
  const mainCtx = canvas.getContext('2d');
  const vp = { gameW: W, viewW: W }; // 動態畫布邏輯寬度與目前視景寬度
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
    const sizeChanged = vp.gameW !== nextW || canvas.width !== pw || canvas.height !== ph;
    vp.gameW = nextW;
    vp.viewW = nextW;
    if (FK.syncSceneViewport) FK.syncSceneViewport(nextW);
    if (sizeChanged) {
      for (const [cv, c] of [[canvas, mainCtx], [fadeCanvas, fadeCtx]]) {
        cv.width = pw;
        cv.height = ph;
        c.setTransform(pw / nextW, 0, 0, ph / H, 0, 0);
      }
    }
    const nextGhostX = ghostXFor(vp.gameW);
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
    if (sizeChanged && FK.isLoopStarted && FK.isLoopStarted()) FK.render();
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
  const pipes = [];
  const coins = [];
  const powerups = [];
  const particles = [];
  const enemies = [];
  const hudFx = { lastScore: 0, scorePop: 0, coinBump: 0, flyCoins: [] };
  const clouds = [];
  // cur/prev 為 SCENES 索引；fade 0→1 為淡入進度；scroll 為累計捲動距離（視差用）
  const scene = { cur: 0, prev: -1, fade: 1, banner: 0, scroll: 0 };

  function initClouds() {
    clouds.length = 0;
    const span = Math.max(AMBIENT_SPAN, vp.gameW);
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
    pipes.length = 0;
    coins.length = 0;
    powerups.length = 0;
    particles.length = 0;
    enemies.length = 0;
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
    ghost.x = ghostXFor(vp.gameW);
    ghost.y = H * 0.42;
    ghost.vy = 0;
    ghost.rot = 0;
    ghost.dead = false;
    hudFx.flyCoins = [];
    hudFx.lastScore = 0;
    hudFx.scorePop = 0;
    hudFx.coinBump = 0;
    FK.updateScoreUI();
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
    keepWhere(particles, (p) => p.age < p.life);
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
      addParticle({ x: rand(0, vp.gameW), y: rand(0, GROUND_Y), vy: rand(-40, -10), life: rand(0.6, 1.2), size: rand(2, 4), color: '#fff9db' });
    }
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

  Object.assign(FK, {
    canvas,
    mainCtx,
    fadeCanvas,
    fadeCtx,
    vp,
    ui,
    ghostXFor,
    resizeCanvas,
    game,
    effects,
    ghost,
    ghostHitRadius,
    pipes,
    coins,
    powerups,
    particles,
    enemies,
    clouds,
    scene,
    hudFx,
    initClouds,
    speedFor,
    gapFor,
    spacingFor,
    maxShiftFor,
    kindScore,
    RARE_PIPE_STYLES,
    chooseKind,
    gapForKind,
    laserStateOf,
    spikeTriangles,
    spawnPipe,
    maybeSpawnEnemy,
    spawnPickups,
    addCoin,
    resetEffects,
    resetWorld,
    setScene,
    addParticle,
    burst,
    floatText,
    updateParticles,
  });
})();
