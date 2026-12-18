'use strict';

/* =============================================================================
 * 檔案：docs/js/gameplay.js
 * 職責：遊戲核心玩法與物理引擎，包含點擊跳躍（flap）、幽靈重力物理（updateGhostPhysics）、
 *       9 種道具效果觸發與計時（護盾、磁鐵、減速、雙倍、衝刺、巨大化、縮小、全畫面爆破炸彈、
 *       神秘寶箱）、水管／尖刺／雷射／小怪碰撞偵測，以及每幀邏輯更新入口 update(dt)。
 * ============================================================================= */
(() => {
  const FK = window.__FK__;
  const {
    H,
    GROUND_Y,
    AMBIENT_SPAN,
    CONFIG,
    POWERUPS,
    POWERUP_TYPES,
    sceneIndexFor,
    clamp,
    rand,
    circleRectHit,
    circleTriangleHit,
    keepWhere,
    save,
    persist,
    sounds,
    sfx,
    vp,
    game,
    effects,
    ghost,
    ghostHitRadius,
    pipes,
    coins,
    powerups,
    enemies,
    clouds,
    scene,
    hudFx,
    speedFor,
    spacingFor,
    laserStateOf,
    spikeTriangles,
    spawnPipe,
    resetEffects,
    setScene,
    addParticle,
    burst,
    floatText,
    updateParticles,
    updateAmbient,
    getPipePalette,
    updateHudFx,
    updateScoreUI,
    die,
    endRun,
    showGameOver,
    checkAchievements,
  } = FK;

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
      if (!e.dead && e.x > -20 && e.x < vp.gameW + 240) {
        e.dead = true;
        cleared += 1;
        burst(e.cx, e.y, '#ff922b', 16, 250);
      }
    }
    // 爆破幽靈前方（含身邊）畫面上所有障礙物（一般水管、移動管、尖刺、水晶管、雷射等全部炸飛！）
    for (const p of pipes) {
      if (!p.smashed && p.x + CONFIG.pipeWidth > ghost.x - 36 && p.x < vp.gameW + 200) {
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
      floatText(x, y - 18, `${prefix}${def.name}！`, def.color, 18);
      sfx.powerup();
    } else if (type === 'bomb') {
      const { cleared, gainedScore } = triggerBomb(x, y);
      const label =
        gainedScore > 0
          ? `${prefix}全爆破 +${gainedScore}！`
          : cleared > 0
            ? `${prefix}爆破清場 ×${cleared}！`
            : `${prefix}轟炸清場！`;
      floatText(x, y - 18, label, '#ff922b', 18);
    } else if (type === 'dash') {
      effects.dash = def.duration;
      floatText(x, y - 18, `${prefix}衝刺！`, def.color, 18);
      sfx.dash();
    } else if (type === 'giant') {
      effects.giant = def.duration;
      effects.tiny = 0; // 巨大化與縮小互斥，後取得的覆蓋前者
      floatText(x, y - 18, `${prefix}巨大化！`, def.color, 18);
      sfx.powerup();
    } else if (type === 'tiny') {
      effects.tiny = def.duration;
      effects.giant = 0;
      floatText(x, y - 18, `${prefix}縮小！`, def.color, 18);
      sfx.powerup();
    } else {
      effects[type] = def.duration; // 重複取得時重新計時，不會疊加出錯
      floatText(x, y - 18, `${prefix}${def.name}！`, def.color, 18);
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
        floatText(x, y - 20, `寶箱 +${bonus} 金幣！`, '#ffd43b', 18);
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
    keepWhere(coins, (c) => !c.collected && c.x > -CONFIG.coinRadius * 2);

    const preach = pickupR + CONFIG.powerupRadius;
    for (const p of powerups) {
      p.x -= speed * dt;
      p.y = p.baseY + Math.sin(game.time * 3 + p.phase) * 6;
      if (Math.hypot(ghost.x - p.x, ghost.y - p.y) < preach) {
        p.collected = true;
        activatePowerup(p.type, p.x, p.y);
      }
    }
    keepWhere(powerups, (p) => !p.collected && p.x > -CONFIG.powerupRadius * 2);
  }

  // ---------------------------------------------------------------------------
  // 更新
  // ---------------------------------------------------------------------------
  function updateBackground(dt, speed) {
    const cloudSpan = Math.max(AMBIENT_SPAN, vp.gameW);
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
      const onScreen = bx > 0 && bx < vp.gameW;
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
    keepWhere(enemies, (e) => !e.dead && e.x > -40);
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
    keepWhere(pipes, (p) => p.x + CONFIG.pipeWidth + CONFIG.capOverhang > 0);

    const sceneIdx = sceneIndexFor(game.score);
    if (sceneIdx !== scene.cur) setScene(sceneIdx);

    const spacing = spacingFor(game.score);
    let last = pipes[pipes.length - 1];
    if (!last) {
      spawnPipe(game.runTime < 0.08 ? Math.min(vp.gameW + 120, ghost.x + 700) : vp.gameW + 120);
      last = pipes[pipes.length - 1];
    }
    while (last && last.x <= vp.gameW - 60) {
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

  Object.assign(FK, {
    flap,
    update,
  });
})();
