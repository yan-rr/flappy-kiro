'use strict';

/* =============================================================================
 * 檔案：docs/js/hud.js
 * 職責：繪製飛行小怪（drawEnemies）、旋轉八角金幣（drawCoins）、9 種道具徽章
 *       （drawPowerups）、粒子與飄浮文字（drawParticles）、衝刺速度線／炸彈震波／
 *       減速紫霧濾鏡、左上角金幣與飛行金幣動畫、中央分數與限時倒數、道具剩餘秒數條、
 *       頂端迷你場景切換橫幅（drawSceneBanner）以及每幀總繪製入口 render()。
 * ============================================================================= */
(() => {
  const FK = window.__FK__;
  const {
    H,
    GROUND_Y,
    CONFIG,
    TIMED_DURATION,
    POWERUPS,
    POWERUP_TYPES,
    SCENES,
    LITE,
    clamp,
    lerp,
    roundRect,
    cachedGradient,
    save,
    canvas,
    mainCtx: ctx,
    vp,
    ui,
    game,
    effects,
    ghost,
    coins,
    powerups,
    particles,
    enemies,
    scene,
    hudFx,
    drawSceneBackground,
    drawSceneGround,
    drawWithSceneFade,
    drawObstacles,
    drawGhost,
  } = FK;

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
    const g = cachedGradient(`slow:${vp.viewW}`, () => {
      const gr = ctx.createRadialGradient(vp.viewW / 2, H / 2, H * 0.3, vp.viewW / 2, H / 2, Math.max(vp.viewW, H) * 0.85);
      gr.addColorStop(0, 'rgba(121, 80, 242, 0)');
      gr.addColorStop(1, 'rgba(121, 80, 242, 0.28)');
      return gr;
    });
    ctx.save();
    ctx.globalAlpha = Math.min(1, k);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, vp.viewW, H);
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
        const x = vp.viewW - (((game.time * 1100 + i * 137) % (vp.viewW + len)));
        ctx.fillRect(x, y, len, 2);
      }
      ctx.restore();
    }
    // 炸彈擴散雙重火金衝擊波與瞬間閃光
    if (game.shockwave) {
      const sw = game.shockwave;
      const maxR = Math.max(vp.viewW, H) * 1.05;
      ctx.save();
      if (sw.t < 0.25) {
        ctx.fillStyle = `rgba(255, 243, 191, ${(1 - sw.t / 0.25) * 0.28})`;
        ctx.fillRect(0, 0, vp.viewW, H);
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
  const HUD_COIN = { x: 30, y: 31 };

  const SHORT_BUFF_NAME = {
    shield: '護盾',
    magnet: '磁鐵',
    slow: '減速',
    double: '雙倍',
    dash: '衝刺',
    giant: '巨大',
    tiny: '縮小',
  };

  function hudText(text, x, y, size, align = 'left', color = '#fff', family = FONT_PIXEL) {
    ctx.font = `${family === FONT_PIXEL ? 400 : 400} ${size}px ${family}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.lineWidth = size <= 11 ? 2.6 : Math.max(4, size / 5);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(8, 10, 28, 0.9)';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  // 缺角的像素面板
  function hudPanel(x, y, w, h, border = 'rgba(76, 85, 179, 0.9)', fill = 'rgba(8, 10, 28, 0.72)', thin = false) {
    const n = thin ? 2 : 3;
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
    ctx.lineWidth = thin ? 1.5 : 2;
    ctx.strokeStyle = border;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.fillRect(x + n, y + (thin ? 1 : 2), w - n * 2, thin ? 1 : 2);
  }

  // 分段像素進度條
  function segBar(x, y, w, h, ratio, color, segs) {
    const gap = h <= 2.5 ? 1.5 : 2;
    const sw = (w - gap * (segs - 1)) / segs;
    const lit = Math.ceil(clamp(ratio, 0, 1) * segs);
    for (let i = 0; i < segs; i++) {
      ctx.fillStyle = i < lit ? color : 'rgba(255, 255, 255, 0.12)';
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
    ctx.translate(vp.viewW / 2, 54 + scoreShift);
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
      const bx = Math.min(vp.viewW - 54, vp.viewW / 2 + 22 + scoreText.length * 20);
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
      const px = vp.viewW / 2 - pw / 2;
      hudPanel(px, 88 + timerShift, pw, 42, flash ? 'rgba(255, 90, 110, 1)' : 'rgba(76, 85, 179, 0.9)');
      const tScale = urgent ? 1 + 0.1 * Math.max(0, Math.sin((game.timeLeft % 1) * Math.PI)) : 1;
      ctx.save();
      ctx.translate(vp.viewW / 2, 103 + timerShift);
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

    // 目前生效道具：輕巧半透明迷你膠囊（大幅縮小面積；窄螢幕限時模式於倒數下方橫向並排，不擋飛行視野）
    const compact = vp.viewW < 480;
    const startX = compact ? 8 : 12;
    const bw = compact ? 80 : 96;
    const bh = compact ? 18 : 20;
    const horizTimed = compact && game.mode === 'timed';
    const cols = horizTimed ? Math.max(1, Math.floor((vp.viewW - startX * 2 + 4) / (bw + 4))) : 1;
    const scoreWide = compact && scoreText.length >= 3 && vp.viewW < 340;
    const startY = compact
      ? game.mode === 'timed'
        ? 133 + timerShift
        : (scoreWide ? 76 : 53) + Math.round(bAlpha * 10)
      : 54;
    let slot = 0;
    for (const type of POWERUP_TYPES) {
      const def = POWERUPS[type];
      if (def.instant) continue;
      const active = type === 'shield' ? effects.shield : effects[type] > 0;
      if (!active) continue;
      const col = slot % cols;
      const row = Math.floor(slot / cols);
      const px = startX + col * (bw + 4);
      const py = startY + row * (bh + 3);
      const blink = type !== 'shield' && effects[type] < 1.5 && Math.floor(game.time * 8) % 2 === 0;
      ctx.globalAlpha = blink ? 0.48 : 0.92;
      hudPanel(px, py, bw, bh, def.color, 'rgba(8, 10, 28, 0.50)', true);
      drawPowerupBadge(ctx, type, px + (compact ? 9.5 : 11), py + bh / 2, compact ? 5.8 : 6.8);
      const tx = px + (compact ? 18 : 21);
      const ty = py + (compact ? 6.5 : 7.2);
      hudText(SHORT_BUFF_NAME[type] || def.name, tx, ty, compact ? 9 : 10, 'left', '#ffffff');
      if (type === 'shield') {
        hudText('ON', px + bw - (compact ? 4 : 5.5), ty, compact ? 6.5 : 7.5, 'right', def.color, FONT_ARCADE);
        segBar(tx, py + bh - (compact ? 4 : 4.5), bw - (compact ? 22 : 26.5), compact ? 2 : 2.5, 1, def.color, 8);
      } else {
        hudText(`${Math.ceil(effects[type])}s`, px + bw - (compact ? 4 : 5.5), ty, compact ? 6.5 : 7.5, 'right', '#fff3bf', FONT_ARCADE);
        segBar(tx, py + bh - (compact ? 4 : 4.5), bw - (compact ? 22 : 26.5), compact ? 2 : 2.5, effects[type] / def.duration, def.color, 8);
      }
      ctx.globalAlpha = 1;
      slot += 1;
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
    const rightSafe = vp.viewW - Math.max(52, Math.ceil(58 * cssScale)) - 6;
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
    const cx = clamp(vp.viewW / 2, leftSafe + bw / 2, Math.max(leftSafe + bw / 2, rightSafe - bw / 2));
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

  Object.assign(FK, {
    drawCoinShape,
    drawPowerupBadge,
    updateHudFx,
    render,
  });
})();
