'use strict';

/* =============================================================================
 * 檔案：docs/js/scenes-layers-a.js
 * 職責：無縫視差圖層產生器（makeLayer）、共用地形／雲朵／星雲／熱氣球繪製工具，
 *       以及前 5 大場景的離屏背景圖層建構（buildSceneLayersA）：
 *       1. 白天草原（day）  2. 夜晚森林（night）  3. 科技城市（city）
 *       4. 太空世界（space） 5. 夕陽海灘（sunset）
 * ============================================================================= */
(() => {
  const FK = window.__FK__;
  const { W, H, GROUND_Y, LITE, mulberry32, roundRect } = FK;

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
  const volcanoConesList = []; // 火山錐座標，用於繪製火山口噴發與斜坡動態流動熔岩河
  const volcanoFalls = []; // 中景熔岩斷崖瀑布座標，用於繪製動態流瀉火瀑與滾沸岩漿池
  const candyFalls = []; // 糖果王國巧克力／草莓糖漿瀑布座標，用於繪製動態流淌糖漿
  const carnivalWheels = []; // 夢幻樂園摩天輪座標，用於繪製即時旋轉霓虹輪盤與車廂

  function makeLayer(height, seed, painter) {
    // 15 大場景共 60+ 張離屏視差圖層：桌機上限 1.5x、行動裝置（LITE）上限 1.25x，大幅降低逾半 GPU 紋理記憶體並杜絕 iOS/Android 換場景卡頓
    const dpr = Math.min(window.devicePixelRatio || 1, LITE ? 1.25 : 1.5);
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


  function buildSceneLayersA() {
    cityBuildings.length = 0;
    dayWindmills.length = 0;
    nightCampfires.length = 0;
    nightOwls.length = 0;
    spaceDishes.length = 0;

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
    layers.citySun = buildCitySun();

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
      xmas: vigNight,
      lunar: vigCity,
      candy: vigDay,
      ocean: vigNight,
      carnival: vigCity,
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

  }

  Object.assign(FK, {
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
    makeLayer,
    paintHills,
    pine,
    paintStars,
    paintMountains,
    paintFluffyCluster,
    paintBalloon,
    cloudSprite,
    buildVignette,
    buildSceneLayersA,
  });
})();
