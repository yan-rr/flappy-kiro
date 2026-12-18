'use strict';

/* =============================================================================
 * 檔案：docs/js/scenes-draw.js
 * 職責：管理 10 大場景的即時動態環境粒子（飛鳥、螢火蟲、飛行車、流星、海鷗、雪花、
 *       蝙蝠、火星、神殿光塵）、每幀繪製 10 大場景天空／遠近景／動態地標／地面、
 *       跨場景平滑淡入轉場（drawWithSceneFade）與主選單場景縮圖繪製（renderSceneThumbs）。
 * ============================================================================= */
(() => {
  const FK = window.__FK__;
  const {
    W,
    H,
    GROUND_H,
    GROUND_Y,
    AMBIENT_SPAN,
    SCENES,
    LITE,
    clamp,
    rand,
    mulberry32,
    roundRect,
    cachedGradient,
    keepWhere,
    mainCtx,
    fadeCanvas,
    fadeCtx,
    vp,
    game,
    clouds,
    scene,
    TILE,
    layers,
    cityBuildings,
    skyWaterfalls,
    dayWindmills,
    nightCampfires,
    nightOwls,
    spaceDishes,
    volcanoConesList,
    volcanoFalls,
    candyFalls,
    carnivalWheels,
    cloudSprite,
  } = FK;

  let gameW = vp.gameW;
  let viewW = vp.viewW;
  let ctx = mainCtx; // 場景淡入或繪製主選單縮圖時會暫時切換到離屏畫布

  function syncSceneViewport(nextW) {
    gameW = nextW;
    viewW = nextW;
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
    keepWhere(ambient.meteors, (m) => m.age < m.life);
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
    const sr = layers.citySun.r;
    ctx.drawImage(layers.citySun.canvas, viewW / 2 - sr, GROUND_Y - 260, sr * 2, sr * 2);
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

    const coneLayerY = GROUND_Y - 335;
    drawLayer(layers.volcanoCones, coneLayerY, 0.06);
    // 1) 遠景火山口動態沸騰噴發火泉 ＋ 沿三道蜿蜒河槽持續往下奔流的熾熱岩漿浪潮！
    const coneOff = (((scene.scroll * 0.06) % TILE) + TILE) % TILE;
    for (const cone of volcanoConesList) {
      for (let shift = -coneOff; shift < viewW; shift += TILE) {
        const cx = cone.cx + shift;
        if (cx < -110 || cx > viewW + 110) continue;
        const topY = coneLayerY + cone.topY;
        const botH = coneLayerY + cone.h;
        const ch = cone.ch;

        // 火山口呼吸翻湧金紅火光與向上噴濺落下的熔岩火珠
        const boil = 0.5 + 0.5 * Math.sin(game.time * 6.2 + cone.cx);
        ctx.fillStyle = `rgba(255, 236, 153, ${0.55 + boil * 0.35})`;
        ctx.beginPath();
        ctx.ellipse(cx, topY + 2, 16 + boil * 4, 3.5 + boil * 1.2, 0, 0, Math.PI * 2);
        ctx.fill();
        for (let k = 0; k < 4; k++) {
          const u = (game.time * 0.92 + k * 0.25 + cone.cx * 0.01) % 1;
          const dir = k % 2 === 0 ? -1 : 1;
          const spread = (6 + (k % 3) * 7) * dir;
          const bx = cx + spread * u;
          const by = topY - Math.sin(u * Math.PI) * (20 + (k % 2) * 11) + u * u * 10;
          ctx.fillStyle = u < 0.45 ? '#fff9db' : '#ff922b';
          ctx.globalAlpha = 1 - u * 0.75;
          ctx.beginPath();
          ctx.arc(bx, by, 2.8 - u * 1.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        // 三條分岔火山斜坡熔岩河：以二次貝茲曲線計算連續往下滑落的亮黃／金橘岩漿流脈
        const streams = [
          [cx - 10, topY + 5, cx - 34, topY + ch * 0.45, cx - 20, botH - 14, 0.46, 0.0],
          [cx + 8, topY + 5, cx + 32, topY + ch * 0.42, cx + 58, botH - 10, 0.52, 0.17],
          [cx + 21, topY + ch * 0.36, cx + 7, topY + ch * 0.65, cx + 14, botH - 8, 0.58, 0.35],
        ];
        for (const [x0, y0, qx, qy, x1, y1, spd, phaseOff] of streams) {
          for (let j = 0; j < 7; j++) {
            const t = (j / 7 + game.time * spd + phaseOff) % 1;
            const mt = 1 - t;
            const px = mt * mt * x0 + 2 * mt * t * qx + t * t * x1;
            const py = mt * mt * y0 + 2 * mt * t * qy + t * t * y1;
            // 取下一小步切線方向，拉出順著山坡流淌的液態火舌長條
            const t2 = Math.min(1, t + 0.055);
            const mt2 = 1 - t2;
            const px2 = mt2 * mt2 * x0 + 2 * mt2 * t2 * qx + t2 * t2 * x1;
            const py2 = mt2 * mt2 * y0 + 2 * mt2 * t2 * qy + t2 * t2 * y1;
            const fade = Math.sin(t * Math.PI);
            ctx.strokeStyle = `rgba(255, 180, 45, ${0.45 + fade * 0.5})`;
            ctx.lineWidth = 4.6;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(px2, py2);
            ctx.stroke();
            ctx.strokeStyle = `rgba(255, 249, 210, ${0.55 + fade * 0.45})`;
            ctx.lineWidth = 2.1;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo((px + px2) * 0.5, (py + py2) * 0.5);
            ctx.stroke();
          }
        }
      }
    }

    const midLayerY = GROUND_Y - 195;
    drawLayer(layers.volcanoMid, midLayerY, 0.14);
    // 2) 中景玄武岩斷崖「動態熔岩大瀑布」：如天空之城瀑布般連續向下傾瀉的金白火流與底部翻騰火池！
    const vfOff = (((scene.scroll * 0.14) % TILE) + TILE) % TILE;
    const lavaFlowFast = (game.time * 96) % 32;
    const lavaFlowMid = (game.time * 68) % 26;
    for (const vf of volcanoFalls) {
      for (let shift = -vfOff; shift < viewW; shift += TILE) {
        const x = vf.x + shift;
        if (x > viewW + 36 || x + vf.w < -36) continue;
        const wy = midLayerY + vf.y;
        const botY = wy + vf.h;

        // 崖口翻湧溢出的滾燙亮白岩漿浪頭
        const crest = 0.5 + 0.5 * Math.sin(game.time * 7.5 + vf.x);
        ctx.fillStyle = '#fff3bf';
        for (const ox of [4, 10, 16, 20]) {
          ctx.beginPath();
          ctx.arc(x + ox, wy + 2, 2.8 + (ox % 3 === 0 ? crest * 1.1 : 0), 0, Math.PI * 2);
          ctx.fill();
        }

        // 多道交錯高速向下奔流的金橘／熾白熔岩流絲
        ctx.fillStyle = 'rgba(255, 214, 70, 0.88)';
        for (let dy = lavaFlowFast; dy < vf.h - 14; dy += 32) {
          roundRect(ctx, Math.round(x + 3), Math.round(wy + dy), 4, 15, 2);
          ctx.fill();
          roundRect(ctx, Math.round(x + 16), Math.round(wy + ((dy + 16) % (vf.h - 14))), 4, 14, 2);
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(255, 250, 220, 0.92)';
        for (let dy = lavaFlowMid; dy < vf.h - 12; dy += 26) {
          roundRect(ctx, Math.round(x + 9.5), Math.round(wy + dy), 4.5, 13, 2);
          ctx.fill();
        }
        // 瀑布兩側飛濺滴落的熔岩火滴
        for (let d = 0; d < 3; d++) {
          const du = (game.time * 1.35 + d * 0.33 + vf.x * 0.01) % 1;
          const dx = d % 2 === 0 ? x - 2.5 : x + vf.w + 2.5;
          const dy = wy + 10 + du * (vf.h - 18);
          ctx.fillStyle = '#ffa94d';
          ctx.fillRect(Math.round(dx), Math.round(dy), 2.5, 5);
        }

        // 瀑布底部滾沸翻騰的岩漿激流火池與飛濺火星
        const poolY = botY - 8;
        ctx.fillStyle = `rgba(255, 146, 43, ${0.42 + crest * 0.3})`;
        ctx.beginPath();
        ctx.ellipse(x + vf.w * 0.5, poolY, 21 + crest * 5, 7 + crest * 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255, 243, 191, ${0.6 + crest * 0.32})`;
        ctx.beginPath();
        ctx.ellipse(x + vf.w * 0.5, poolY, 11 + crest * 3, 4 + crest, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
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

  // 11. 聖誕小鎮：極光雪夜、聖誕老人馴鹿雪橇飛越夜空、煙囪白煙與飄雪
  function drawXmasScene() {
    skyGradient([[0, '#061124'], [0.38, '#0f2744'], [0.72, '#1d4c6e'], [1, '#3d7ea6']]);
    twinkle(ambient.nightStars, '#fff9db', 0.02);

    // 聖誕翠綠與玫瑰金極光波帶
    ctx.save();
    for (let b = 0; b < 2; b++) {
      ctx.fillStyle = b === 0 ? 'rgba(56, 217, 169, 0.14)' : 'rgba(255, 143, 171, 0.11)';
      ctx.beginPath();
      const baseY = 58 + b * 28;
      ctx.moveTo(0, baseY + 34);
      for (let x = 0; x <= viewW + 40; x += 40) {
        const wy = baseY + Math.sin(x * 0.012 + game.time * (0.9 + b * 0.3) + b * 2) * 14;
        ctx.lineTo(x, wy);
      }
      ctx.lineTo(viewW + 40, baseY + 42);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 溫潤冬夜滿月
    const moonX = Math.round(viewW * 0.8);
    const moonY = 82;
    const mg = cachedGradient(`xmasMoon:${moonX}`, () => {
      const gr = ctx.createRadialGradient(moonX, moonY, 6, moonX, moonY, 64);
      gr.addColorStop(0, 'rgba(255, 249, 219, 0.95)');
      gr.addColorStop(0.45, 'rgba(255, 224, 130, 0.32)');
      gr.addColorStop(1, 'rgba(255, 224, 130, 0)');
      return gr;
    });
    ctx.fillStyle = mg;
    ctx.fillRect(moonX - 64, moonY - 64, 128, 128);
    ctx.fillStyle = '#fff9db';
    pixelDisc(moonX, moonY, 20, 3);

    drawLayer(layers.xmasSky, 0, 0.04);

    // 高空動態飛越的「聖誕老人與雙馴鹿雪橇」＋金星尾跡
    const sSpan = Math.max(W, viewW) + 260;
    const sx = sSpan - 120 - (((scene.scroll * 0.09 + game.time * 48 + 220) % sSpan + sSpan) % sSpan);
    if (sx > -90 && sx < viewW + 110) {
      const sy = 88 + Math.sin(game.time * 2.2) * 8;
      ctx.save();
      ctx.translate(sx, sy);
      // 魔法金粉星塵尾跡
      for (let k = 1; k <= 6; k++) {
        ctx.fillStyle = `rgba(255, 224, 102, ${0.72 - k * 0.1})`;
        ctx.fillRect(22 + k * 9, 2 + Math.sin(game.time * 6 + k) * 3, 3, 3);
      }
      // 兩隻奔馳馴鹿與金色韁繩
      ctx.strokeStyle = 'rgba(255, 212, 59, 0.7)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-36, -1);
      ctx.lineTo(4, 1);
      ctx.stroke();
      for (const rx of [-42, -22]) {
        const leap = Math.sin(game.time * 9 + rx) * 2.5;
        ctx.fillStyle = '#8d5524';
        ctx.beginPath();
        ctx.ellipse(rx, leap, 7, 3.8, 0, 0, Math.PI * 2);
        ctx.arc(rx - 6, leap - 4, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffd43b';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(rx - 6, leap - 6);
        ctx.lineTo(rx - 4, leap - 11);
        ctx.stroke();
      }
      // 紅鼻子魯道夫發光紅點
      ctx.fillStyle = '#ff2a5f';
      ctx.beginPath();
      ctx.arc(-49.5, Math.sin(game.time * 9 - 42) * 2.5 - 4, 1.8, 0, Math.PI * 2);
      ctx.fill();
      // 紅色黃金雪橇、聖誕老人與禮物袋
      ctx.fillStyle = '#e03131';
      roundRect(ctx, 2, -5, 24, 10, 3);
      ctx.fill();
      ctx.strokeStyle = '#ffd43b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-2, 7);
      ctx.lineTo(28, 7);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(11, -8, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e03131';
      ctx.beginPath();
      ctx.arc(11, -11, 3.5, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#38b000';
      ctx.beginPath();
      ctx.arc(20, -8, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawLayer(layers.xmasPeaks, GROUND_Y - 265, 0.08);
    const townY = GROUND_Y - 210;
    drawLayer(layers.xmasTown, townY, 0.16);
    // 木屋煙囪動態裊裊白煙圈
    const townOff = (((scene.scroll * 0.16) % TILE) + TILE) % TILE;
    for (const hx of [105, 365, 635, 875]) {
      for (let shift = -townOff; shift < viewW; shift += TILE) {
        const cx = hx + 23 + shift;
        if (cx < -20 || cx > viewW + 20) continue;
        for (let p = 0; p < 3; p++) {
          const u = (game.time * 0.55 + p * 0.33 + hx * 0.01) % 1;
          ctx.fillStyle = `rgba(235, 248, 255, ${(1 - u) * 0.45})`;
          ctx.beginPath();
          ctx.arc(cx + Math.sin(u * 5 + hx) * 5, townY + 110 - u * 28, 3.5 + u * 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    drawLayer(layers.xmasNear, GROUND_Y - 96, 0.26);
    // 漫天紛飛瑞雪
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < ambient.snowflakes.length; i++) {
      const s = ambient.snowflakes[i];
      if (s.x > viewW + 10) continue;
      ctx.globalAlpha = i % 2 === 0 ? 0.88 : 0.52;
      ctx.fillRect(Math.round(s.x), Math.round(s.y), s.size, s.size);
    }
    ctx.globalAlpha = 1;
    drawVignette('xmas');
  }

  // 12. 農曆新年：高空動態綻放煙火、冉冉升空祈福天燈、宮廷牌樓紅燈籠與迎春金粉
  function drawLunarScene() {
    skyGradient([[0, '#1e040d'], [0.36, '#570a1c'], [0.72, '#a11a27'], [1, '#e85d24']]);
    twinkle(ambient.nightStars, '#ffe066', 0.02);

    // 高空動態綻放的新春煙火（三組交錯週期盛開的牡丹金／桃紅／翠玉煙火環）
    const fwSpots = [
      [0.24, 86, 0.0, '#ffd43b', '#ff6b9d'],
      [0.56, 68, 0.37, '#ff758f', '#fff3bf'],
      [0.82, 98, 0.71, '#4de8ff', '#ffd43b'],
    ];
    for (const [rx, fy, phase, colA, colB] of fwSpots) {
      const fx = viewW * rx;
      const u = (game.time * 0.52 + phase) % 1;
      const radius = 8 + Math.pow(u, 0.65) * 44;
      const alpha = Math.max(0, 1 - u * 1.05);
      if (alpha <= 0.03) continue;
      ctx.save();
      ctx.globalAlpha = alpha;
      for (let k = 0; k < 12; k++) {
        const a = (k * Math.PI) / 6 + phase;
        const x1 = fx + Math.cos(a) * (radius * 0.42);
        const y1 = fy + Math.sin(a) * (radius * 0.42);
        const x2 = fx + Math.cos(a) * radius;
        const y2 = fy + Math.sin(a) * radius + u * u * 8;
        ctx.strokeStyle = k % 2 === 0 ? colA : colB;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.fillStyle = '#fff9db';
        ctx.fillRect(Math.round(x2) - 1.5, Math.round(y2) - 1.5, 3, 3);
      }
      ctx.restore();
    }

    drawLayer(layers.lunarSky, 0, 0.04);

    // 冉冉升空的祈福天燈群（暖橘金光緩緩飄向夜空）
    const lSpan = Math.max(W, viewW) + 160;
    for (let i = 0; i < 7; i++) {
      const lx = (((i * 157 + 60 - scene.scroll * 0.07) % lSpan) + lSpan) % lSpan - 40;
      if (lx < -30 || lx > viewW + 30) continue;
      const cycle = (game.time * (0.09 + (i % 3) * 0.025) + i * 0.19) % 1;
      const ly = GROUND_Y - 110 - cycle * (GROUND_Y - 145);
      const sway = Math.sin(game.time * 1.8 + i * 2) * 6;
      const sc = 0.72 + (i % 3) * 0.16;
      ctx.save();
      ctx.translate(lx + sway, ly);
      ctx.scale(sc, sc);
      ctx.fillStyle = 'rgba(255, 196, 77, 0.25)';
      ctx.beginPath();
      ctx.arc(0, 2, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff4d2e';
      ctx.beginPath();
      ctx.moveTo(-8, -9);
      ctx.quadraticCurveTo(0, -13, 8, -9);
      ctx.lineTo(6, 7);
      ctx.lineTo(-6, 7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff3bf';
      ctx.beginPath();
      ctx.arc(0, 5, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawLayer(layers.lunarFar, GROUND_Y - 260, 0.08);
    drawLayer(layers.lunarTown, GROUND_Y - 215, 0.16);
    drawLayer(layers.lunarNear, GROUND_Y - 92, 0.26);

    // 飄舞迎春金箔與桃花瓣
    for (let i = 0; i < 20; i++) {
      const em = ambient.embers[i];
      if (!em || em.x > viewW + 10) continue;
      ctx.fillStyle = i % 2 === 0 ? '#ffd43b' : '#ff85a9';
      ctx.globalAlpha = 0.75;
      ctx.fillRect(Math.round(em.x), Math.round(em.y * 0.9), 3, 3);
    }
    ctx.globalAlpha = 1;
    drawVignette('lunar');
  }

  // 13. 糖果王國（跑跑薑餅人甜點風）：棉花糖雲、馬卡龍飛艇、動態流淌熱巧克力／草莓糖漿瀑布
  function drawCandyScene() {
    skyGradient([[0, '#ff7aa8'], [0.38, '#ffa8c9'], [0.74, '#ffdbe9'], [1, '#fff7e8']]);
    drawLayer(layers.candySky, 0, 0.04);
    drawClouds(true);
    drawLayer(layers.candyCastle, GROUND_Y - 265, 0.08);

    const midY = GROUND_Y - 195;
    drawLayer(layers.candyMid, midY, 0.15);
    // 威化餅乾高台「動態流淌的熱巧克力＆草莓糖漿瀑布」＋底部鮮奶油泡泡池
    const cfOff = (((scene.scroll * 0.15) % TILE) + TILE) % TILE;
    const syrupFlow = (game.time * 74) % 30;
    for (const cf of candyFalls) {
      for (let shift = -cfOff; shift < viewW; shift += TILE) {
        const x = cf.x + shift;
        if (x > viewW + 32 || x + cf.w < -32) continue;
        const wy = midY + cf.y;
        const isChoco = cf.flavor === 'choco';
        ctx.fillStyle = isChoco ? 'rgba(212, 145, 94, 0.85)' : 'rgba(255, 214, 232, 0.88)';
        for (let dy = syrupFlow; dy < cf.h - 14; dy += 30) {
          roundRect(ctx, Math.round(x + 4), Math.round(wy + dy), 3.5, 13, 2);
          ctx.fill();
          roundRect(ctx, Math.round(x + 14), Math.round(wy + ((dy + 15) % (cf.h - 14))), 4, 14, 2);
          ctx.fill();
        }
        const bub = 0.5 + 0.5 * Math.sin(game.time * 4.6 + cf.x);
        ctx.fillStyle = isChoco ? '#fff5e4' : '#ffffff';
        ctx.beginPath();
        ctx.ellipse(x + cf.w * 0.5, wy + cf.h - 8, 17 + bub * 3, 6 + bub * 1.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawLayer(layers.candyNear, GROUND_Y - 125, 0.26);
    // 空中閃爍的彩虹糖粉星芒
    const sugarCols = ['#ffffff', '#ffd43b', '#ff5d8f', '#4cc9f0'];
    for (let i = 0; i < 16; i++) {
      const f = ambient.fireflies[i];
      if (!f || f.x > viewW + 10) continue;
      ctx.fillStyle = sugarCols[i % 4];
      ctx.globalAlpha = 0.55 + 0.4 * Math.sin(game.time * 4 + f.phase);
      ctx.fillRect(Math.round(f.x), Math.round(f.y * 0.82), 3, 3);
    }
    ctx.globalAlpha = 1;
    drawVignette('candy');
  }

  // 14. 珊瑚海宮（跑跑薑餅人海底珍珠神殿風）：波光折射光束、鬼蝠魟與發光水母、熱帶魚群與上升氣泡串
  function drawOceanScene() {
    skyGradient([[0, '#18b8d9'], [0.34, '#0c7fb0'], [0.72, '#084a82'], [1, '#052347']]);

    // 海面穿透而下的動態搖曳波光束
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const sway = Math.sin(game.time * 1.1 + i * 1.6) * 22;
      const rx = viewW * (0.14 + i * 0.24) + sway;
      ctx.fillStyle = 'rgba(180, 248, 255, 0.08)';
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx + 46, 0);
      ctx.lineTo(rx + 96, GROUND_Y - 110);
      ctx.lineTo(rx + 18, GROUND_Y - 110);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    drawLayer(layers.oceanSky, 0, 0.04);

    // 上層海域優雅滑翔的鬼蝠魟（Manta Ray）與脈動發光水母
    const oSpan = Math.max(W, viewW) + 220;
    const mx = oSpan - 80 - (((scene.scroll * 0.075 + game.time * 28 + 140) % oSpan + oSpan) % oSpan);
    if (mx > -50 && mx < viewW + 50) {
      const my = 86 + Math.sin(game.time * 1.7) * 9;
      const wing = Math.sin(game.time * 4.2) * 8;
      ctx.save();
      ctx.translate(mx, my);
      ctx.fillStyle = 'rgba(7, 45, 86, 0.65)';
      ctx.beginPath();
      ctx.moveTo(-22, 0);
      ctx.quadraticCurveTo(-4, -14 - wing, 14, -2);
      ctx.lineTo(32, 3);
      ctx.lineTo(14, 3);
      ctx.quadraticCurveTo(-4, 11 + wing * 0.6, -22, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    for (const [seed, baseY, col] of [[120, 112, '#ffafcc'], [470, 78, '#90e0ef'], [790, 134, '#e0aaff']]) {
      const jx = (((seed - scene.scroll * 0.085) % oSpan) + oSpan) % oSpan - 40;
      if (jx < -30 || jx > viewW + 30) continue;
      const pulse = Math.sin(game.time * 3.4 + seed);
      const jy = baseY - pulse * 6;
      ctx.save();
      ctx.translate(jx, jy);
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.arc(0, 0, 10 + pulse * 1.2, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.3;
      for (const tx of [-5, 0, 5]) {
        ctx.beginPath();
        ctx.moveTo(tx, 0);
        ctx.quadraticCurveTo(tx + pulse * 3, 8, tx - pulse * 2, 16);
        ctx.stroke();
      }
      ctx.restore();
    }

    drawLayer(layers.oceanPalace, GROUND_Y - 270, 0.08);
    drawLayer(layers.oceanReef, GROUND_Y - 200, 0.16);

    // 穿梭珊瑚間的繽紛熱帶小魚群
    for (let i = 0; i < ambient.birds.length; i++) {
      const b = ambient.birds[i];
      if (b.x < -30 || b.x > viewW + 30) continue;
      const fy = 150 + (i % 4) * 68 + Math.sin(game.time * 3 + b.phase) * 8;
      ctx.fillStyle = i % 2 === 0 ? '#ffd166' : '#ff6b9d';
      ctx.beginPath();
      ctx.ellipse(b.x, fy, 7, 4, 0, 0, Math.PI * 2);
      ctx.moveTo(b.x + 6, fy);
      ctx.lineTo(b.x + 12, fy - 4);
      ctx.lineTo(b.x + 12, fy + 4);
      ctx.fill();
    }

    drawLayer(layers.oceanFloor, GROUND_Y - 105, 0.26);

    // 海底持續冉冉上升的晶瑩氣泡串
    ctx.strokeStyle = 'rgba(224, 251, 255, 0.72)';
    ctx.lineWidth = 1.3;
    for (let i = 0; i < 18; i++) {
      const em = ambient.embers[i];
      if (!em || em.x > viewW + 10) continue;
      ctx.beginPath();
      ctx.arc(em.x, em.y, 2 + (i % 3) * 1.4, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawVignette('ocean');
  }

  // 15. 夢幻樂園（跑跑薑餅人嘉年華風）：高空動態雲霄飛車列車、即時旋轉巨型霓虹摩天輪與繽紛氣球
  function drawCarnivalScene() {
    skyGradient([[0, '#160b30'], [0.34, '#391968'], [0.68, '#822f8e'], [1, '#ffad69']]);
    twinkle(ambient.nightStars, '#fff3bf', 0.02);

    drawLayer(layers.carnivalSky, 0, 0.04);
    // 沿著高空波浪軌道飛馳的發光雲霄飛車三節列車
    const skyOff = (((scene.scroll * 0.04) % TILE) + TILE) % TILE;
    const trainWorldX = (game.time * 165) % TILE;
    for (let carIdx = 0; carIdx < 3; carIdx++) {
      const wx = (((trainWorldX - carIdx * 18) % TILE) + TILE) % TILE;
      for (let shift = -skyOff; shift < viewW; shift += TILE) {
        const sx = wx + shift;
        if (sx < -20 || sx > viewW + 20) continue;
        const sy = 144 + Math.sin((wx / TILE) * Math.PI * 4) * 22;
        ctx.fillStyle = carIdx === 0 ? '#ffd43b' : '#4cc9f0';
        roundRect(ctx, sx - 7, sy - 6, 14, 7, 2.5);
        ctx.fill();
        ctx.fillStyle = '#ff4d6d';
        ctx.fillRect(sx - 5, sy - 4, 10, 2.5);
      }
    }

    const farY = GROUND_Y - 295;
    drawLayer(layers.carnivalFar, farY, 0.09);
    // 即時動態旋轉的「巨型霓虹摩天輪」（雙層發光輪圈、12 根輪輻與 8 個保持水平懸吊的彩色車廂）
    const fwOff = (((scene.scroll * 0.09) % TILE) + TILE) % TILE;
    const rot = game.time * 0.55;
    const gondolaCols = ['#ff4d6d', '#ffd43b', '#4cc9f0', '#72efdd', '#ff922b', '#c77dff', '#ff70a6', '#80ed99'];
    for (const wh of carnivalWheels) {
      for (let shift = -fwOff; shift < viewW; shift += TILE) {
        const cx = wh.x + shift;
        if (cx < -wh.r - 30 || cx > viewW + wh.r + 30) continue;
        const cy = farY + wh.hubY;
        const r = wh.r;

        // 摩天輪雙層霓虹輪圈與輪輻
        ctx.strokeStyle = 'rgba(255, 212, 59, 0.82)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(76, 201, 240, 0.65)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 243, 191, 0.45)';
        ctx.lineWidth = 1.3;
        for (let k = 0; k < 12; k++) {
          const a = rot + (k * Math.PI) / 6;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
          ctx.stroke();
        }
        // 8 個始終垂直向下懸掛的彩色摩天輪車廂
        for (let g = 0; g < 8; g++) {
          const a = rot + (g * Math.PI) / 4;
          const gx = cx + Math.cos(a) * r;
          const gy = cy + Math.sin(a) * r;
          ctx.fillStyle = gondolaCols[g];
          roundRect(ctx, gx - 6.5, gy + 1, 13, 10, 3);
          ctx.fill();
          ctx.fillStyle = '#fff9db';
          ctx.fillRect(gx - 4, gy + 3, 8, 3.5);
        }
        // 摩天輪中心發光星盤軸心
        ctx.fillStyle = '#ff4d6d';
        ctx.beginPath();
        ctx.arc(cx, cy, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff3bf';
        ctx.beginPath();
        ctx.arc(cx, cy, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawLayer(layers.carnivalMid, GROUND_Y - 195, 0.17);
    drawLayer(layers.carnivalNear, GROUND_Y - 96, 0.26);

    // 歡樂飄舞的嘉年華彩紙星塵
    const confCols = ['#ffd43b', '#ff4d6d', '#4cc9f0', '#72efdd'];
    for (let i = 0; i < 16; i++) {
      const f = ambient.fireflies[i];
      if (!f || f.x > viewW + 10) continue;
      ctx.fillStyle = confCols[i % 4];
      ctx.fillRect(Math.round(f.x), Math.round(f.y * 0.85), 3.2, 3.2);
    }
    drawVignette('carnival');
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
    xmas: { base: '#216e45', stripe: '#c92a2a', top: '#ffffff' },
    lunar: { base: '#7c101c', stripe: '#5c0a14', top: '#ffd43b' },
    candy: { base: '#d99152', stripe: '#c2783c', top: '#ff85b3' },
    ocean: { base: '#16698a', stripe: '#0e4f6e', top: '#90e0ef' },
    carnival: { base: '#34135c', stripe: '#521e8a', top: '#ffd43b' },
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
    else if (id === 'sky') drawSkyScene();
    else if (id === 'xmas') drawXmasScene();
    else if (id === 'lunar') drawLunarScene();
    else if (id === 'candy') drawCandyScene();
    else if (id === 'ocean') drawOceanScene();
    else drawCarnivalScene();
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
    } else if (id === 'candy') {
      // 糖霜淋面與彩色糖珠地面邊條
      ctx.fillRect(0, GROUND_Y, viewW, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, GROUND_Y, viewW, 2.5);
      const spCols = ['#ffd43b', '#4cc9f0', '#ffffff', '#80ed99'];
      for (let x = -tileOff, k = 0; x < viewW; x += 16, k++) {
        ctx.fillStyle = spCols[k % 4];
        ctx.fillRect(x, GROUND_Y + 3, 5, 2);
      }
    } else if (id === 'carnival') {
      // 嘉年華燈泡跑馬燈邊條
      ctx.fillRect(0, GROUND_Y, viewW, 4);
      for (let x = -tileOff, k = 0; x < viewW; x += 16, k++) {
        ctx.fillStyle = k % 2 === 0 ? '#ff4d6d' : '#4cc9f0';
        ctx.fillRect(x + 2, GROUND_Y + 1, 4, 3);
      }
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

  Object.assign(FK, {
    ambient,
    initAmbient,
    updateAmbient,
    syncSceneViewport,
    drawSceneBackground,
    drawSceneGround,
    drawWithSceneFade,
    renderSceneThumbs,
  });
})();
