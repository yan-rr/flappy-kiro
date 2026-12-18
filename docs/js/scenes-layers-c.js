'use strict';

/* =============================================================================
 * 檔案：docs/js/scenes-layers-c.js
 * 職責：第 11～15 大場景的離屏視差背景圖層建構（buildSceneLayersC）：
 *       11. 聖誕小鎮（xmas）     — 極光雪夜、高空松枝金鈴花環、歐風薑餅木屋、巨型聖誕樹與雪人禮物
 *       12. 農曆新年（lunar）    — 金色祥雲與高空燈串、五層迎春寶塔、飛簷牌樓閣樓、大紅燈籠與梅花金桔
 *       13. 糖果王國（candy）    — 跑跑薑餅人甜點風：馬卡龍熱氣球與甜甜圈雲、巧克力城堡、威化糖漿瀑布、薑餅屋與棒棒糖樹
 *       14. 珊瑚海宮（ocean）    — 跑跑薑餅人海底神殿風：海面波光與珍珠吊飾、人魚珍珠宮殿、繽紛珊瑚礁海藻與巨型發光珍珠貝
 *       15. 夢幻樂園（carnival） — 跑跑薑餅人嘉年華風：高空三角旗與雲霄飛車軌道、動態摩天輪支架、馬戲團大帳篷與旋轉木馬
 * ============================================================================= */
(() => {
  const FK = window.__FK__;
  const {
    TILE,
    layers,
    candyFalls,
    carnivalWheels,
    makeLayer,
    paintHills,
    pine,
    paintFluffyCluster,
    paintBalloon,
    mulberry32,
    roundRect,
  } = FK;

  // 輔助：繪製精緻傳統中式大紅燈籠（含金箍、紅穗與暖黃光芯）
  function paintRedLantern(c, lx, ly, rx, ry) {
    c.strokeStyle = '#ffd166';
    c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(lx, ly - ry - 5);
    c.lineTo(lx, ly - ry);
    c.moveTo(lx, ly + ry);
    c.lineTo(lx, ly + ry + 7);
    c.stroke();
    const g = c.createRadialGradient(lx, ly, 1, lx, ly, rx * 1.15);
    g.addColorStop(0, '#fff3bf');
    g.addColorStop(0.45, '#ff4d36');
    g.addColorStop(1, '#b81414');
    c.fillStyle = g;
    c.beginPath();
    c.ellipse(lx, ly, rx, ry, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(255, 209, 102, 0.55)';
    c.lineWidth = 1;
    c.beginPath();
    c.ellipse(lx, ly, rx * 0.52, ry, 0, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = '#ffd166';
    c.fillRect(lx - rx * 0.48, ly - ry - 1.5, rx * 0.96, 2.5);
    c.fillRect(lx - rx * 0.44, ly + ry - 1, rx * 0.88, 2.5);
  }

  // 輔助：繪製螺旋棒棒糖樹
  function paintLollipopTree(c, tx, baseY, stemH, r, colA, colB) {
    c.fillStyle = '#fff9f2';
    c.fillRect(tx - 3, baseY - stemH, 6, stemH);
    c.fillStyle = '#e6ccb2';
    c.fillRect(tx + 1, baseY - stemH, 2, stemH);
    const cy = baseY - stemH - r + 2;
    c.fillStyle = colA;
    c.beginPath();
    c.arc(tx, cy, r, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = colB;
    for (let k = 0; k < 6; k++) {
      const a0 = (k * Math.PI) / 3;
      c.beginPath();
      c.moveTo(tx, cy);
      c.arc(tx, cy, r, a0, a0 + Math.PI / 6);
      c.closePath();
      c.fill();
    }
    c.strokeStyle = '#ffffff';
    c.lineWidth = 2.2;
    c.beginPath();
    c.arc(tx, cy, r * 0.56, 0.3, Math.PI * 1.85);
    c.stroke();
    c.fillStyle = 'rgba(255, 255, 255, 0.45)';
    c.beginPath();
    c.arc(tx - r * 0.32, cy - r * 0.32, r * 0.24, 0, Math.PI * 2);
    c.fill();
  }

  function buildSceneLayersC() {
    // =========================================================================
    // 11. 聖誕小鎮（xmas）
    // =========================================================================
    layers.xmasSky = makeLayer(220, 110, (c) => {
      // 頂部松枝彩燈金鈴花環與懸掛伯利恆金星（讓畫面上緣充滿節慶感）
      for (let gx = 0; gx < TILE; gx += 160) {
        c.strokeStyle = '#1b5e3a';
        c.lineWidth = 7;
        c.beginPath();
        c.moveTo(gx, 4);
        c.quadraticCurveTo(gx + 80, 34, gx + 160, 4);
        c.stroke();
        c.strokeStyle = '#2f855a';
        c.lineWidth = 3.5;
        c.stroke();
        // 蝴蝶結與金鈴鐺
        const bx = gx + 80;
        c.fillStyle = '#e03131';
        c.beginPath();
        c.moveTo(bx, 20);
        c.lineTo(bx - 10, 14);
        c.lineTo(bx - 8, 25);
        c.moveTo(bx, 20);
        c.lineTo(bx + 10, 14);
        c.lineTo(bx + 8, 25);
        c.fill();
        c.fillStyle = '#ffd43b';
        c.beginPath();
        c.arc(bx - 3, 27, 4, 0, Math.PI * 2);
        c.arc(bx + 3, 27, 4, 0, Math.PI * 2);
        c.fill();
        // 垂掛金星吊飾
        const sx = gx + 160;
        c.strokeStyle = 'rgba(255, 212, 59, 0.6)';
        c.lineWidth = 1.2;
        c.beginPath();
        c.moveTo(sx, 4);
        c.lineTo(sx, 36);
        c.stroke();
        c.fillStyle = '#ffe066';
        c.beginPath();
        c.moveTo(sx, 29);
        c.lineTo(sx + 4, 36);
        c.lineTo(sx, 43);
        c.lineTo(sx - 4, 36);
        c.closePath();
        c.fill();
        // 花環彩燈泡
        const bulbCols = ['#ff4d6d', '#ffd43b', '#38d9a9', '#4dabf7'];
        for (let t = 1; t <= 4; t++) {
          const u = t / 5;
          const lx = gx + u * 160;
          const ly = 4 + 4 * u * (1 - u) * 16;
          c.fillStyle = bulbCols[(t + gx) % 4];
          c.beginPath();
          c.arc(lx, ly + 3, 2.8, 0, Math.PI * 2);
          c.fill();
        }
      }
      // 上空銀藍雪夜蓬鬆雲層與聖誕紅綠熱氣球
      for (const [ux, uy, rx, ry] of [
        [110, 74, 72, 24],
        [395, 62, 80, 26],
        [680, 82, 74, 24],
        [890, 68, 64, 22],
        [245, 142, 62, 20],
        [555, 134, 68, 22],
      ]) {
        paintFluffyCluster(c, ux, uy, rx, ry, 'rgba(18, 46, 78, 0.78)', 'rgba(54, 104, 148, 0.72)', 'rgba(196, 232, 255, 0.62)');
      }
      paintBalloon(c, 285, 108, 0.86, '#e03131', '#2b8a3e', '#ffd43b', '#7f4f24');
      paintBalloon(c, 775, 122, 0.74, '#2b8a3e', '#fff3bf', '#e03131', '#7f4f24');
    });

    layers.xmasPeaks = makeLayer(265, 111, (c, rnd, h) => {
      // 遠方月光覆雪山脈與歐風教堂鐘樓
      const peaks = [
        [75, 195, 175],
        [255, 228, 205],
        [465, 185, 180],
        [665, 235, 210],
        [865, 202, 185],
      ];
      for (const [px, ph, pw] of peaks) {
        c.fillStyle = '#183854';
        c.beginPath();
        c.moveTo(px - pw, h);
        c.lineTo(px, h - ph);
        c.lineTo(px + 18, h);
        c.closePath();
        c.fill();
        c.fillStyle = '#0f253a';
        c.beginPath();
        c.moveTo(px, h - ph);
        c.lineTo(px + pw, h);
        c.lineTo(px + 18, h);
        c.closePath();
        c.fill();
        // 山頂白雪冠
        c.fillStyle = '#d8f3ff';
        c.beginPath();
        c.moveTo(px, h - ph);
        c.lineTo(px - pw * 0.32, h - ph * 0.68);
        c.lineTo(px - pw * 0.14, h - ph * 0.73);
        c.lineTo(px + 4, h - ph * 0.65);
        c.lineTo(px + pw * 0.28, h - ph * 0.7);
        c.closePath();
        c.fill();
      }
      paintHills('#14334a', 7, 135, 205, 62, 95)(c, rnd, h);
      // 遠景暖光聖誕鐘樓教堂
      for (const tx of [355, 835]) {
        const by = h - 52;
        c.fillStyle = '#1c3b57';
        c.fillRect(tx - 16, by - 58, 32, 62);
        c.fillStyle = '#c92a2a';
        c.beginPath();
        c.moveTo(tx - 20, by - 58);
        c.lineTo(tx, by - 96);
        c.lineTo(tx + 20, by - 58);
        c.closePath();
        c.fill();
        c.fillStyle = '#ffd43b';
        c.beginPath();
        c.arc(tx, by - 44, 6.5, 0, Math.PI * 2);
        c.fill();
        c.fillRect(tx - 5, by - 26, 10, 16);
      }
    });

    layers.xmasTown = makeLayer(210, 112, (c, rnd, h) => {
      // 背景覆雪松樹林
      for (let tx = 20; tx < TILE; tx += 52) {
        const th = 74 + ((tx * 17) % 44);
        c.fillStyle = '#134035';
        pine(c, tx, h - 18, th * 0.56, th);
        c.fillStyle = 'rgba(226, 246, 255, 0.75)';
        c.beginPath();
        c.moveTo(tx, h - 18 - th);
        c.lineTo(tx - 10, h - 18 - th + 16);
        c.lineTo(tx + 10, h - 18 - th + 16);
        c.closePath();
        c.fill();
      }
      // 屋簷間串聯的彩色聖誕燈串
      const houseXs = [105, 365, 635, 875];
      for (let i = 0; i < houseXs.length; i++) {
        const x1 = houseXs[i];
        const x2 = i + 1 < houseXs.length ? houseXs[i + 1] : houseXs[0] + TILE;
        c.strokeStyle = 'rgba(255, 243, 191, 0.45)';
        c.lineWidth = 1.3;
        c.beginPath();
        c.moveTo(x1 + 36, h - 68);
        c.quadraticCurveTo((x1 + x2) * 0.5, h - 42, x2 - 36, h - 68);
        c.stroke();
        const cols = ['#ff4d6d', '#ffd43b', '#38d9a9', '#4dabf7'];
        for (let k = 1; k <= 6; k++) {
          const u = k / 7;
          const bx = x1 + 36 + (x2 - 72 - x1) * u;
          const by = h - 68 + 4 * u * (1 - u) * 26;
          c.fillStyle = cols[(k + i) % 4];
          c.beginPath();
          c.arc(bx, by, 2.5, 0, Math.PI * 2);
          c.fill();
        }
      }
      // 溫馨積雪歐風木屋（含暖黃格窗、磚紅煙囪、聖誕花圈）
      for (const [hx, roofCol, wallCol] of [
        [105, '#c92a2a', '#6c3d22'],
        [365, '#2b8a3e', '#7f4f24'],
        [635, '#b02525', '#5c341d'],
        [875, '#1f6f54', '#6c3d22'],
      ]) {
        const by = h - 16;
        // 煙囪
        c.fillStyle = '#8a2be2';
        c.fillStyle = '#9e2a2b';
        c.fillRect(hx + 18, by - 82, 11, 26);
        c.fillStyle = '#ffffff';
        c.fillRect(hx + 16, by - 84, 15, 4);
        // 木屋牆體
        c.fillStyle = wallCol;
        c.fillRect(hx - 36, by - 50, 72, 50);
        // 屋頂與厚白積雪簷邊
        c.fillStyle = roofCol;
        c.beginPath();
        c.moveTo(hx - 45, by - 48);
        c.lineTo(hx, by - 86);
        c.lineTo(hx + 45, by - 48);
        c.closePath();
        c.fill();
        c.strokeStyle = '#ffffff';
        c.lineWidth = 5.5;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(hx - 45, by - 48);
        c.lineTo(hx, by - 86);
        c.lineTo(hx + 45, by - 48);
        c.stroke();
        // 暖光窗戶與木門聖誕花圈
        c.fillStyle = '#ffe066';
        c.fillRect(hx - 27, by - 36, 15, 15);
        c.fillRect(hx + 12, by - 36, 15, 15);
        c.strokeStyle = wallCol;
        c.lineWidth = 1.6;
        c.strokeRect(hx - 27, by - 36, 15, 15);
        c.strokeRect(hx + 12, by - 36, 15, 15);
        c.fillStyle = '#432818';
        c.fillRect(hx - 7, by - 28, 14, 28);
        // 門上聖誕綠花圈與紅蝴蝶結
        c.strokeStyle = '#2b8a3e';
        c.lineWidth = 3.2;
        c.beginPath();
        c.arc(hx, by - 17, 5, 0, Math.PI * 2);
        c.stroke();
        c.fillStyle = '#ff4d6d';
        c.fillRect(hx - 2, by - 23, 4, 3);
      }
      // 兩棵華麗巨型聖誕樹（掛滿彩球、金色緞帶與樹頂大金星）
      for (const tx of [235, 755]) {
        const by = h - 14;
        c.fillStyle = '#5c3a21';
        c.fillRect(tx - 6, by - 16, 12, 16);
        for (let tier = 0; tier < 4; tier++) {
          const ty = by - 14 - tier * 24;
          const tw = 76 - tier * 14;
          c.fillStyle = tier % 2 === 0 ? '#1b6e3e' : '#23854c';
          c.beginPath();
          c.moveTo(tx - tw * 0.5, ty);
          c.lineTo(tx + tw * 0.5, ty);
          c.lineTo(tx, ty - 34);
          c.closePath();
          c.fill();
          // 金色螺旋彩帶
          c.strokeStyle = '#ffd43b';
          c.lineWidth = 2.2;
          c.beginPath();
          c.moveTo(tx - tw * 0.34, ty - 6);
          c.quadraticCurveTo(tx, ty + 2, tx + tw * 0.32, ty - 10);
          c.stroke();
          // 彩球裝飾
          for (const [ox, oy, ocol] of [[-tw * 0.24, -8, '#ff4d6d'], [0, -16, '#4dabf7'], [tw * 0.22, -7, '#ffd43b']]) {
            c.fillStyle = ocol;
            c.beginPath();
            c.arc(tx + ox, ty + oy, 3.3, 0, Math.PI * 2);
            c.fill();
          }
        }
        // 樹頂閃耀八角星
        const sy = by - 122;
        const sg = c.createRadialGradient(tx, sy, 1, tx, sy, 16);
        sg.addColorStop(0, 'rgba(255, 249, 219, 0.95)');
        sg.addColorStop(1, 'rgba(255, 212, 59, 0)');
        c.fillStyle = sg;
        c.fillRect(tx - 16, sy - 16, 32, 32);
        c.fillStyle = '#fff3bf';
        c.beginPath();
        for (let k = 0; k < 10; k++) {
          const r = k % 2 === 0 ? 10 : 4.2;
          const a = (k * Math.PI) / 5 - Math.PI / 2;
          if (k === 0) c.moveTo(tx + Math.cos(a) * r, sy + Math.sin(a) * r);
          else c.lineTo(tx + Math.cos(a) * r, sy + Math.sin(a) * r);
        }
        c.closePath();
        c.fill();
      }
      // 積雪底坡
      c.fillStyle = '#e3f4ff';
      c.fillRect(-10, h - 16, TILE + 20, 16);
    });

    layers.xmasNear = makeLayer(96, 113, (c, rnd, h) => {
      paintHills('#d0ecff', 7, 130, 195, 28, 52)(c, rnd, h);
      paintHills('#f2faff', 8, 110, 175, 18, 36)(c, mulberry32(1130), h);
      // 聖誕帽雪人、紅白拐杖糖路標與彩色禮物盒堆
      for (const sx of [165, 525, 845]) {
        const by = h - 10;
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.arc(sx, by - 12, 13, 0, Math.PI * 2);
        c.arc(sx, by - 29, 9.5, 0, Math.PI * 2);
        c.fill();
        // 紅圍巾與聖誕帽
        c.fillStyle = '#e03131';
        c.fillRect(sx - 9, by - 22, 18, 4);
        c.fillRect(sx + 3, by - 20, 4, 9);
        c.beginPath();
        c.moveTo(sx - 10, by - 35);
        c.lineTo(sx + 10, by - 35);
        c.lineTo(sx + 4, by - 50);
        c.closePath();
        c.fill();
        c.fillStyle = '#ffffff';
        c.fillRect(sx - 11, by - 37, 22, 3.5);
        c.beginPath();
        c.arc(sx + 5, by - 50, 3.2, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#ff922b';
        c.beginPath();
        c.moveTo(sx, by - 29);
        c.lineTo(sx + 8, by - 27);
        c.lineTo(sx, by - 26);
        c.fill();
      }
      for (const [gx, boxCol, ribCol] of [[65, '#e03131', '#ffd43b'], [310, '#2b8a3e', '#ff6b6b'], [685, '#3b5bdb', '#ffd43b']]) {
        const by = h - 8;
        c.fillStyle = boxCol;
        c.fillRect(gx - 10, by - 18, 20, 18);
        c.fillStyle = ribCol;
        c.fillRect(gx - 2, by - 18, 4, 18);
        c.fillRect(gx - 10, by - 11, 20, 3.5);
        // 旁側拐杖糖
        c.strokeStyle = '#ffffff';
        c.lineWidth = 4.5;
        c.beginPath();
        c.moveTo(gx + 22, by);
        c.lineTo(gx + 22, by - 24);
        c.arc(gx + 28, by - 24, 6, Math.PI, 0);
        c.stroke();
        c.strokeStyle = '#e03131';
        c.setLineDash([4, 4]);
        c.stroke();
        c.setLineDash([]);
      }
      c.fillStyle = '#ffffff';
      c.fillRect(-10, h - 8, TILE + 20, 8);
    });

    // =========================================================================
    // 12. 農曆新年（lunar）
    // =========================================================================
    layers.lunarSky = makeLayer(220, 120, (c) => {
      // 上緣宮廷紅金燈籠掛繩與金色祥雲紋（豐富上空視覺）
      for (let gx = 0; gx < TILE; gx += 192) {
        c.strokeStyle = 'rgba(255, 209, 102, 0.65)';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(gx, 6);
        c.quadraticCurveTo(gx + 96, 36, gx + 192, 6);
        c.stroke();
        paintRedLantern(c, gx + 48, 28, 9, 11);
        paintRedLantern(c, gx + 96, 35, 11, 13);
        paintRedLantern(c, gx + 144, 28, 9, 11);
      }
      // 金色祥雲捲雲層
      for (const [ux, uy, rx, ry] of [
        [120, 82, 74, 22],
        [415, 70, 84, 24],
        [710, 92, 76, 22],
        [265, 144, 64, 19],
        [585, 136, 68, 20],
        [885, 126, 60, 18],
      ]) {
        paintFluffyCluster(c, ux, uy, rx, ry, 'rgba(138, 20, 34, 0.55)', 'rgba(217, 72, 43, 0.55)', 'rgba(255, 212, 102, 0.52)');
        c.strokeStyle = 'rgba(255, 224, 130, 0.55)';
        c.lineWidth = 1.6;
        c.beginPath();
        c.arc(ux - rx * 0.25, uy + 4, 11, 0.2, Math.PI * 1.45);
        c.arc(ux + rx * 0.22, uy + 2, 13, Math.PI * 0.8, Math.PI * 2.1);
        c.stroke();
      }
    });

    layers.lunarFar = makeLayer(260, 121, (c, rnd, h) => {
      // 遠方金霞群山與五層迎春發光寶塔
      paintHills('#540d1e', 6, 155, 235, 95, 148)(c, rnd, h);
      paintHills('#6e1426', 7, 130, 195, 58, 96)(c, mulberry32(1210), h);
      for (const px of [265, 765]) {
        let py = h - 48;
        for (let tier = 0; tier < 5; tier++) {
          const w = 56 - tier * 8;
          c.fillStyle = '#4a0a18';
          c.fillRect(px - w * 0.36, py - 24, w * 0.72, 24);
          // 飛簷金頂
          c.fillStyle = '#d9822b';
          c.beginPath();
          c.moveTo(px - w * 0.62, py - 22);
          c.quadraticCurveTo(px, py - 34, px + w * 0.62, py - 22);
          c.lineTo(px + w * 0.45, py - 18);
          c.lineTo(px - w * 0.45, py - 18);
          c.closePath();
          c.fill();
          // 寶塔暖光窗
          c.fillStyle = '#ffe066';
          c.fillRect(px - 4, py - 15, 8, 10);
          py -= 24;
        }
        // 塔頂金剎
        c.fillStyle = '#ffd43b';
        c.fillRect(px - 1.5, py - 18, 3, 18);
        c.beginPath();
        c.arc(px, py - 10, 4, 0, Math.PI * 2);
        c.fill();
      }
    });

    layers.lunarTown = makeLayer(215, 122, (c, rnd, h) => {
      const by = h - 16;
      // 迎春飛簷大牌樓與雕樑畫棟閣樓
      for (const [ax, isPavilion] of [[185, false], [515, true], [835, false]]) {
        const w = isPavilion ? 128 : 104;
        // 朱紅立柱
        c.fillStyle = '#b81414';
        for (const cx of isPavilion ? [-48, -18, 18, 48] : [-38, 38]) {
          c.fillRect(ax + cx - 5, by - 92, 10, 92);
          c.fillStyle = '#ffd166';
          c.fillRect(ax + cx - 6, by - 6, 12, 6);
          c.fillStyle = '#b81414';
        }
        if (isPavilion) {
          c.fillStyle = '#7a0d18';
          c.fillRect(ax - 44, by - 76, 88, 76);
          // 花窗暖光
          c.fillStyle = '#ffe066';
          for (const wx of [-28, 0, 28]) c.fillRect(ax + wx - 8, by - 54, 16, 24);
        }
        // 金邊匾額與春聯菱形福字
        c.fillStyle = '#4a0812';
        c.fillRect(ax - 24, by - 88, 48, 16);
        c.strokeStyle = '#ffd43b';
        c.lineWidth = 2;
        c.strokeRect(ax - 24, by - 88, 48, 16);
        // 菱形紅底金福牌
        c.save();
        c.translate(ax, by - 80);
        c.rotate(Math.PI / 4);
        c.fillStyle = '#e03131';
        c.fillRect(-6, -6, 12, 12);
        c.fillStyle = '#ffd43b';
        c.fillRect(-3, -3, 6, 6);
        c.restore();

        // 雙層飛簷琉璃金瓦屋頂
        for (const [ry, rw, rh] of [[by - 92, w, 24], [by - 114, w * 0.72, 20]]) {
          c.fillStyle = '#f59f00';
          c.beginPath();
          c.moveTo(ax - rw * 0.62, ry + 4);
          c.quadraticCurveTo(ax - rw * 0.35, ry - rh * 0.3, ax, ry - rh);
          c.quadraticCurveTo(ax + rw * 0.35, ry - rh * 0.3, ax + rw * 0.62, ry + 4);
          c.quadraticCurveTo(ax, ry - 4, ax - rw * 0.62, ry + 4);
          c.closePath();
          c.fill();
          c.strokeStyle = '#fff3bf';
          c.lineWidth = 1.8;
          c.stroke();
          // 簷角懸掛大紅燈籠與鞭炮串
          paintRedLantern(c, ax - rw * 0.52, ry + 17, 7.5, 9.5);
          paintRedLantern(c, ax + rw * 0.52, ry + 17, 7.5, 9.5);
        }
      }
      // 盛開迎春紅梅／桃花樹與金蕊花瓣
      for (const tx of [55, 345, 685]) {
        c.strokeStyle = '#3b1718';
        c.lineWidth = 6;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(tx, by);
        c.quadraticCurveTo(tx - 6, by - 36, tx + 10, by - 64);
        c.moveTo(tx - 2, by - 34);
        c.lineTo(tx - 28, by - 58);
        c.moveTo(tx + 4, by - 46);
        c.lineTo(tx + 32, by - 68);
        c.stroke();
        for (const [bx, by2, r, col] of [
          [-28, -58, 16, '#ff6b8b'],
          [-10, -70, 18, '#ff8fab'],
          [12, -68, 20, '#ff4d6d'],
          [32, -68, 15, '#ff8fab'],
          [0, -52, 14, '#ffa8c5'],
        ]) {
          c.fillStyle = col;
          c.beginPath();
          c.arc(tx + bx, by + by2, r, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = '#ffd43b';
          c.fillRect(tx + bx - 2, by + by2 - 2, 3, 3);
          c.fillRect(tx + bx + 4, by + by2 + 3, 2.5, 2.5);
        }
        // 樹枝掛小紅包與鞭炮串
        c.fillStyle = '#e03131';
        for (let fy = 0; fy < 22; fy += 5) {
          c.fillRect(tx - 30 + (fy % 2) * 3, by - 44 + fy, 4, 3.5);
        }
        c.fillStyle = '#ffd43b';
        c.fillRect(tx - 29, by - 46, 4, 2);
      }
      c.fillStyle = '#590d16';
      c.fillRect(-10, h - 16, TILE + 20, 16);
    });

    layers.lunarNear = makeLayer(92, 123, (c, rnd, h) => {
      const by = h - 8;
      // 宮廷朱紅雕欄玉砌護欄、賀歲金桔盆栽與招財金元寶
      c.fillStyle = '#7c101c';
      c.fillRect(-10, by - 18, TILE + 20, 18);
      c.fillStyle = '#ffd166';
      c.fillRect(-10, by - 20, TILE + 20, 3);
      for (let rx = 20; rx < TILE; rx += 48) {
        c.fillStyle = '#f8f0e3';
        c.fillRect(rx - 3, by - 30, 6, 12);
        c.fillStyle = '#ffd43b';
        c.beginPath();
        c.arc(rx, by - 32, 3.8, 0, Math.PI * 2);
        c.fill();
      }
      // 金桔盆栽與金元寶
      for (const kx of [115, 435, 755]) {
        // 朱紅花盆
        c.fillStyle = '#c92a2a';
        c.beginPath();
        c.moveTo(kx - 14, by - 22);
        c.lineTo(kx + 14, by - 22);
        c.lineTo(kx + 10, by - 6);
        c.lineTo(kx - 10, by - 6);
        c.closePath();
        c.fill();
        c.fillStyle = '#ffd43b';
        c.fillRect(kx - 15, by - 24, 30, 3);
        // 翠綠樹冠與滿滿金桔果實
        c.fillStyle = '#1e7a3e';
        c.beginPath();
        c.arc(kx, by - 38, 17, 0, Math.PI * 2);
        c.arc(kx - 10, by - 33, 12, 0, Math.PI * 2);
        c.arc(kx + 10, by - 33, 12, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#ff922b';
        for (const [ox, oy] of [[-11, -35], [-3, -45], [7, -42], [12, -31], [-2, -31], [5, -35]]) {
          c.beginPath();
          c.arc(kx + ox, by + oy, 3.2, 0, Math.PI * 2);
          c.fill();
        }
        // 旁側招財大金元寶
        const ix = kx + 34;
        c.fillStyle = '#ffd43b';
        c.beginPath();
        c.arc(ix, by - 14, 6, Math.PI, 0);
        c.fill();
        c.fillStyle = '#f59f00';
        c.beginPath();
        c.moveTo(ix - 13, by - 15);
        c.quadraticCurveTo(ix, by - 10, ix + 13, by - 15);
        c.lineTo(ix + 9, by - 7);
        c.lineTo(ix - 9, by - 7);
        c.closePath();
        c.fill();
      }
      c.fillStyle = '#8f1522';
      c.fillRect(-10, h - 8, TILE + 20, 8);
    });

    // =========================================================================
    // 13. 糖果王國（candy — 跑跑薑餅人甜點糖果屋靈感）
    // =========================================================================
    layers.candySky = makeLayer(225, 130, (c) => {
      // 上空棉花糖蓬鬆粉彩雲、草莓甜甜圈雲與馬卡龍熱氣球
      for (const [ux, uy, rx, ry, c1, c2] of [
        [95, 52, 74, 26, '#ffafcc', '#fff0f6'],
        [375, 42, 82, 28, '#bde0fe', '#f8f9fa'],
        [655, 58, 76, 26, '#ffc8dd', '#fff5f8'],
        [895, 46, 66, 24, '#caffbf', '#f8fff4'],
        [225, 132, 62, 22, '#ffd6a5', '#fff9ec'],
        [525, 124, 68, 23, '#ffafcc', '#fff0f6'],
      ]) {
        paintFluffyCluster(c, ux, uy, rx, ry, c1, c2, '#ffffff');
      }
      // 馬卡龍雙層夾心熱氣球
      for (const [bx, by, sc, shellCol, creamCol] of [
        [235, 78, 0.92, '#ff70a6', '#fff3bf'],
        [745, 92, 0.82, '#70d6ff', '#fff0f6'],
      ]) {
        c.save();
        c.translate(bx, by);
        c.scale(sc, sc);
        c.fillStyle = shellCol;
        c.beginPath();
        c.ellipse(0, -6, 18, 10, 0, Math.PI, 0);
        c.ellipse(0, 4, 18, 9, 0, 0, Math.PI);
        c.fill();
        c.fillStyle = creamCol;
        roundRect(c, -19, -5, 38, 7, 3.5);
        c.fill();
        c.strokeStyle = '#ffffff';
        c.lineWidth = 1.2;
        c.beginPath();
        c.moveTo(-8, 11);
        c.lineTo(-5, 20);
        c.moveTo(8, 11);
        c.lineTo(5, 20);
        c.stroke();
        c.fillStyle = '#d4a373';
        c.fillRect(-6, 20, 12, 7);
        c.restore();
      }
      // 高空漂浮的包裝糖果與草莓糖霜甜甜圈
      for (const [dx, dy] of [[485, 86], [855, 132]]) {
        c.fillStyle = '#e59866';
        c.beginPath();
        c.arc(dx, dy, 13, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#ff70a6';
        c.beginPath();
        c.arc(dx, dy, 11, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#ffe5ec';
        c.beginPath();
        c.arc(dx, dy, 4.5, 0, Math.PI * 2);
        c.fill();
        // 彩色糖珠
        for (const [sx, sy, scol] of [[-6, -5, '#ffd43b'], [5, -6, '#4cc9f0'], [6, 4, '#fff'], [-5, 5, '#80ed99']]) {
          c.fillStyle = scol;
          c.fillRect(dx + sx, dy + sy, 2.5, 1.8);
        }
      }
    });

    layers.candyCastle = makeLayer(265, 131, (c, rnd, h) => {
      // 遠景草莓鮮奶油山丘、薄荷冰淇淋山與薑餅巧克力威化城堡
      const hills = [
        [120, 165, 145, '#ff9ebb'],
        [330, 185, 168, '#9bf6ff'],
        [560, 175, 152, '#ffc6ff'],
        [800, 190, 165, '#ffd6a5'],
      ];
      for (const [hx, rw, rh, col] of hills) {
        c.fillStyle = col;
        c.beginPath();
        c.ellipse(hx, h, rw, rh, 0, Math.PI, 0);
        c.fill();
        // 山頂淋面鮮奶油與大紅櫻桃
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.ellipse(hx, h - rh + 24, rw * 0.56, 26, 0, Math.PI, 0);
        c.fill();
        for (let wx = -rw * 0.45; wx <= rw * 0.45; wx += 24) {
          c.beginPath();
          c.arc(hx + wx, h - rh + 24, 12, 0, Math.PI);
          c.fill();
        }
        c.fillStyle = '#ff2a5f';
        c.beginPath();
        c.arc(hx, h - rh - 5, 8, 0, Math.PI * 2);
        c.fill();
      }
      // 遠方薑餅巧克力奶油大城堡
      for (const cx of [245, 715]) {
        const by = h - 42;
        c.fillStyle = '#b5653b';
        c.fillRect(cx - 42, by - 76, 84, 76);
        c.fillRect(cx - 18, by - 122, 36, 48);
        c.fillRect(cx - 52, by - 92, 20, 92);
        c.fillRect(cx + 32, by - 92, 20, 92);
        // 威化餅乾格紋
        c.strokeStyle = 'rgba(92, 42, 18, 0.35)';
        c.lineWidth = 1.2;
        for (let gx = cx - 36; gx <= cx + 36; gx += 12) {
          c.beginPath();
          c.moveTo(gx, by - 74);
          c.lineTo(gx, by);
          c.stroke();
        }
        // 粉紅草莓鮮奶油尖塔頂
        for (const [tx, ty, tw, th] of [[cx, by - 122, 23, 36], [cx - 42, by - 92, 15, 26], [cx + 42, by - 92, 15, 26]]) {
          c.fillStyle = '#ff5d8f';
          c.beginPath();
          c.moveTo(tx - tw, ty);
          c.quadraticCurveTo(tx, ty - th * 1.15, tx, ty - th);
          c.quadraticCurveTo(tx, ty - th * 1.15, tx + tw, ty);
          c.closePath();
          c.fill();
          c.fillStyle = '#ffffff';
          c.fillRect(tx - tw, ty - 3, tw * 2, 5);
        }
        c.fillStyle = '#fff3bf';
        c.beginPath();
        c.arc(cx, by - 98, 7, 0, Math.PI * 2);
        c.fill();
      }
    });

    candyFalls.length = 0;
    layers.candyMid = makeLayer(195, 132, (c, rnd, h, primary) => {
      // 中景酥脆威化餅乾斷崖平台 + 動態傾瀉的熱巧克力＆草莓糖漿瀑布 + 拐杖糖拱橋
      const cliffs = [
        [45, 205, 122, 'choco'],
        [365, 215, 114, 'berry'],
        [685, 220, 130, 'choco'],
      ];
      for (const [px, pw, ph, flavor] of cliffs) {
        const topY = h - ph;
        c.fillStyle = '#e09f5a';
        roundRect(c, px, topY, pw, ph + 10, 10);
        c.fill();
        // 威化斜向烤紋
        c.strokeStyle = 'rgba(145, 82, 32, 0.35)';
        c.lineWidth = 1.4;
        for (let wx = px + 12; wx < px + pw - 8; wx += 18) {
          c.beginPath();
          c.moveTo(wx, topY + 12);
          c.lineTo(wx, h);
          c.stroke();
        }
        // 崖頂厚白鮮奶油糖霜垂滴
        c.fillStyle = '#ffffff';
        c.fillRect(px - 2, topY - 3, pw + 4, 10);
        for (let dx = px + 6; dx < px + pw - 4; dx += 16) {
          c.beginPath();
          c.arc(dx, topY + 7, 6.5, 0, Math.PI);
          c.fill();
        }
        // 巧克力／草莓糖漿瀑布底層（動態流淌高光於 drawCandyScene 即時繪製）
        const fx = Math.round(px + pw * 0.45);
        const fw = 24;
        const wy = topY + 4;
        const fh = h - wy;
        if (primary) candyFalls.push({ x: fx, y: wy, w: fw, h: fh, flavor });
        c.fillStyle = flavor === 'choco' ? '#5c2c16' : '#d6336c';
        c.fillRect(fx, wy, fw, fh);
        c.fillStyle = flavor === 'choco' ? '#7f4224' : '#ff6b9d';
        c.fillRect(fx + 4, wy, fw - 8, fh);
      }
      // 紅白拐杖糖彩虹拱橋
      for (const ax of [295, 625]) {
        c.strokeStyle = '#ffffff';
        c.lineWidth = 12;
        c.beginPath();
        c.arc(ax, h - 10, 52, Math.PI, 0);
        c.stroke();
        c.strokeStyle = '#ff4d6d';
        c.lineWidth = 12;
        c.setLineDash([10, 10]);
        c.beginPath();
        c.arc(ax, h - 10, 52, Math.PI, 0);
        c.stroke();
        c.setLineDash([]);
      }
    });

    layers.candyNear = makeLayer(125, 133, (c, rnd, h) => {
      const by = h - 8;
      // 近景糖霜薑餅屋、螺旋大棒棒糖樹與杯子蛋糕
      for (const [gx, roofIcing] of [[115, '#ff70a6'], [475, '#4cc9f0'], [815, '#ff922b']]) {
        c.fillStyle = '#b86b35';
        c.fillRect(gx - 30, by - 46, 60, 46);
        c.beginPath();
        c.moveTo(gx - 38, by - 44);
        c.lineTo(gx, by - 78);
        c.lineTo(gx + 38, by - 44);
        c.closePath();
        c.fill();
        // 屋頂白糖霜邊與彩色軟糖瓦片
        c.strokeStyle = '#ffffff';
        c.lineWidth = 5;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(gx - 38, by - 44);
        c.lineTo(gx, by - 78);
        c.lineTo(gx + 38, by - 44);
        c.stroke();
        for (const [dx, col] of [[-14, roofIcing], [0, '#ffd43b'], [14, '#72efdd']]) {
          c.fillStyle = col;
          c.beginPath();
          c.arc(gx + dx, by - 56, 4.5, Math.PI, 0);
          c.fill();
        }
        // 餅乾圓窗與棒棒糖門柱
        c.fillStyle = '#fff3bf';
        c.beginPath();
        c.arc(gx - 15, by - 25, 7, 0, Math.PI * 2);
        c.arc(gx + 15, by - 25, 7, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = roofIcing;
        roundRect(c, gx - 6, by - 26, 12, 26, 5);
        c.fill();
      }
      // 螺旋棒棒糖樹群
      paintLollipopTree(c, 255, by, 42, 21, '#ff5d8f', '#fff0f6');
      paintLollipopTree(c, 305, by, 30, 16, '#4cc9f0', '#ffffff');
      paintLollipopTree(c, 615, by, 46, 22, '#ff922b', '#fff9db');
      paintLollipopTree(c, 668, by, 32, 16, '#70e000', '#ffffff');
      // 奶油杯子蛋糕
      for (const cx of [38, 390, 735]) {
        c.fillStyle = '#f4a261';
        c.beginPath();
        c.moveTo(cx - 12, by - 16);
        c.lineTo(cx + 12, by - 16);
        c.lineTo(cx + 9, by);
        c.lineTo(cx - 9, by);
        c.closePath();
        c.fill();
        c.fillStyle = '#ffc8dd';
        c.beginPath();
        c.arc(cx, by - 19, 13, Math.PI, 0);
        c.fill();
        c.fillStyle = '#ff2a5f';
        c.beginPath();
        c.arc(cx, by - 33, 3.5, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = '#fff0f6';
      c.fillRect(-10, h - 8, TILE + 20, 8);
    });

    // =========================================================================
    // 14. 珊瑚海宮（ocean — 跑跑薑餅人海底淚光珍珠神殿靈感）
    // =========================================================================
    layers.oceanSky = makeLayer(215, 140, (c) => {
      // 最上緣海面折射波浪亮帶與懸垂珍珠貝殼吊鍊
      c.fillStyle = 'rgba(202, 240, 248, 0.35)';
      c.beginPath();
      c.moveTo(-10, 0);
      for (let wx = -10; wx <= TILE + 20; wx += 40) {
        c.quadraticCurveTo(wx + 20, 18 + (wx % 80 === 0 ? 6 : -4), wx + 40, 10);
      }
      c.lineTo(TILE + 20, 0);
      c.closePath();
      c.fill();
      // 上層海水波光浮雲與珍珠拱鍊
      for (const [ux, uy, rx, ry] of [
        [105, 62, 74, 20],
        [395, 48, 86, 22],
        [685, 68, 78, 20],
        [245, 128, 66, 18],
        [565, 118, 70, 19],
        [875, 108, 64, 18],
      ]) {
        paintFluffyCluster(c, ux, uy, rx, ry, 'rgba(12, 92, 138, 0.45)', 'rgba(56, 188, 224, 0.38)', 'rgba(202, 248, 255, 0.42)');
      }
      for (let px = 40; px < TILE; px += 240) {
        for (let k = 0; k <= 8; k++) {
          const u = k / 8;
          const bx = px + u * 150;
          const by = 12 + 4 * u * (1 - u) * 34;
          c.fillStyle = k === 4 ? '#ffd6ff' : 'rgba(240, 252, 255, 0.78)';
          c.beginPath();
          c.arc(bx, by, k === 4 ? 4.5 : 2.4, 0, Math.PI * 2);
          c.fill();
        }
      }
    });

    layers.oceanPalace = makeLayer(270, 141, (c, rnd, h) => {
      // 遠景深海海溝山脊與人魚淚光珍珠宮殿（Sugarteara 貝殼穹頂與水道長廊）
      paintHills('#073b66', 6, 155, 230, 88, 138)(c, rnd, h);
      for (const cx of [250, 735]) {
        const by = h - 38;
        // 水晶拱廊基座
        c.fillStyle = 'rgba(114, 221, 247, 0.38)';
        c.fillRect(cx - 72, by - 52, 144, 52);
        c.fillStyle = '#073b66';
        for (const ax of [-48, -16, 16, 48]) {
          c.beginPath();
          c.arc(cx + ax, by, 10, Math.PI, 0);
          c.fillRect(cx + ax - 10, by - 22, 20, 22);
          c.fill();
        }
        // 宮殿主體與左右螺旋海螺尖塔
        c.fillStyle = 'rgba(202, 240, 248, 0.72)';
        c.fillRect(cx - 42, by - 96, 84, 46);
        c.fillRect(cx - 64, by - 86, 18, 36);
        c.fillRect(cx + 46, by - 86, 18, 36);
        // 珍珠貝殼圓穹頂
        const dg = c.createRadialGradient(cx - 8, by - 114, 3, cx, by - 104, 36);
        dg.addColorStop(0, '#ffffff');
        dg.addColorStop(0.55, '#90e0ef');
        dg.addColorStop(1, '#48cae4');
        c.fillStyle = dg;
        c.beginPath();
        c.arc(cx, by - 96, 32, Math.PI, 0);
        c.fill();
        for (const sx of [-55, 55]) {
          c.fillStyle = '#ffafcc';
          c.beginPath();
          c.arc(cx + sx, by - 86, 12, Math.PI, 0);
          c.fill();
        }
        // 殿頂發光大寶珠
        c.fillStyle = '#fff9db';
        c.beginPath();
        c.arc(cx, by - 134, 6, 0, Math.PI * 2);
        c.fill();
        // 宮殿暖青光窗
        c.fillStyle = '#caf0f8';
        for (const wx of [-24, 0, 24]) {
          c.beginPath();
          c.arc(cx + wx, by - 72, 6, Math.PI, 0);
          c.fillRect(cx + wx - 6, by - 72, 12, 14);
          c.fill();
        }
      }
    });

    layers.oceanReef = makeLayer(200, 142, (c, rnd, h) => {
      // 中景珊瑚礁岩層、搖曳海藻森林、鹿角珊瑚與海底古希臘斷柱
      paintHills('#0a4f7c', 7, 130, 200, 56, 94)(c, rnd, h);
      const by = h - 14;
      // 翠綠海藻森林
      for (let kx = 24; kx < TILE; kx += 58) {
        const kh = 58 + ((kx * 13) % 52);
        c.strokeStyle = kx % 116 === 0 ? '#2ec4b6' : '#1b9aaa';
        c.lineWidth = 6.5;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(kx, by);
        c.quadraticCurveTo(kx - 14, by - kh * 0.35, kx + 8, by - kh * 0.68);
        c.quadraticCurveTo(kx + 16, by - kh * 0.85, kx - 4, by - kh);
        c.stroke();
      }
      // 繽紛鹿角珊瑚與扇形珊瑚
      for (const [cx, col, sc] of [
        [95, '#ff6b9d', 1],
        [285, '#ff9f1c', 0.9],
        [485, '#e07be0', 1.05],
        [675, '#ff5d8f', 0.95],
        [875, '#ffd166', 0.88],
      ]) {
        c.strokeStyle = col;
        c.lineWidth = 6 * sc;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(cx, by);
        c.lineTo(cx, by - 46 * sc);
        c.moveTo(cx, by - 22 * sc);
        c.quadraticCurveTo(cx - 22 * sc, by - 28 * sc, cx - 20 * sc, by - 48 * sc);
        c.moveTo(cx, by - 28 * sc);
        c.quadraticCurveTo(cx + 22 * sc, by - 34 * sc, cx + 18 * sc, by - 52 * sc);
        c.stroke();
      }
      // 海底遺跡白玉石柱
      for (const [rx, rh] of [[185, 82], [585, 68]]) {
        c.fillStyle = '#a9d6e5';
        c.fillRect(rx - 9, by - rh, 18, rh);
        c.fillStyle = '#e2f4fa';
        c.fillRect(rx - 13, by - rh - 6, 26, 7);
        c.fillRect(rx - 13, by - 6, 26, 6);
      }
      c.fillStyle = '#083a5e';
      c.fillRect(-10, h - 14, TILE + 20, 14);
    });

    layers.oceanFloor = makeLayer(105, 143, (c, rnd, h) => {
      paintHills('#126782', 8, 115, 180, 22, 42)(c, rnd, h);
      const by = h - 8;
      // 近景開啟的巨型發光珍珠硨磲貝、海星與黃金寶箱
      for (const px of [145, 515, 835]) {
        // 下貝殼
        c.fillStyle = '#ffafcc';
        c.beginPath();
        c.ellipse(px, by - 8, 24, 10, 0, 0, Math.PI);
        c.fill();
        // 上貝殼（斜開）
        c.fillStyle = '#ffc8dd';
        c.beginPath();
        c.ellipse(px - 6, by - 22, 23, 11, -0.45, Math.PI, 0);
        c.fill();
        // 珍珠柔光暈與璀璨大珍珠
        const pg = c.createRadialGradient(px + 2, by - 14, 1, px + 2, by - 14, 18);
        pg.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
        pg.addColorStop(0.5, 'rgba(144, 224, 239, 0.45)');
        pg.addColorStop(1, 'rgba(144, 224, 239, 0)');
        c.fillStyle = pg;
        c.fillRect(px - 18, by - 32, 38, 34);
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.arc(px + 2, by - 14, 7.5, 0, Math.PI * 2);
        c.fill();
      }
      // 沉船黃金寶箱
      for (const tx of [335, 685]) {
        c.fillStyle = '#7f4f24';
        c.fillRect(tx - 15, by - 18, 30, 16);
        c.strokeStyle = '#ffd43b';
        c.lineWidth = 2.5;
        c.strokeRect(tx - 15, by - 18, 30, 16);
        c.fillStyle = '#ffd43b';
        for (const gx of [-8, -2, 4, 9]) {
          c.beginPath();
          c.arc(tx + gx, by - 19, 3.2, 0, Math.PI * 2);
          c.fill();
        }
      }
      c.fillStyle = '#e9c46a';
      c.fillRect(-10, h - 8, TILE + 20, 8);
    });

    // =========================================================================
    // 15. 夢幻樂園（carnival — 跑跑薑餅人星光摩天輪與馬戲團嘉年華靈感）
    // =========================================================================
    layers.carnivalSky = makeLayer(225, 150, (c) => {
      // 上緣嘉年華彩色三角旗串（Bunting Pennants）
      const flagCols = ['#ff4d6d', '#ffd43b', '#4cc9f0', '#72efdd', '#ff922b'];
      for (let gx = 0; gx < TILE; gx += 160) {
        c.strokeStyle = 'rgba(255, 243, 191, 0.72)';
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(gx, 6);
        c.quadraticCurveTo(gx + 80, 34, gx + 160, 6);
        c.stroke();
        for (let k = 1; k <= 7; k++) {
          const u = k / 8;
          const fx = gx + u * 160;
          const fy = 6 + 4 * u * (1 - u) * 14;
          c.fillStyle = flagCols[(k + gx) % flagCols.length];
          c.beginPath();
          c.moveTo(fx - 5, fy);
          c.lineTo(fx + 5, fy);
          c.lineTo(fx, fy + 12);
          c.closePath();
          c.fill();
        }
      }
      // 紫粉暮色蓬鬆雲朵與彩色熱氣球
      for (const [ux, uy, rx, ry] of [
        [115, 68, 72, 23],
        [405, 56, 80, 25],
        [695, 72, 74, 23],
        [895, 62, 62, 20],
      ]) {
        paintFluffyCluster(c, ux, uy, rx, ry, 'rgba(90, 34, 139, 0.55)', 'rgba(199, 92, 172, 0.52)', 'rgba(255, 214, 235, 0.6)');
      }
      // 高空雲霄飛車波浪軌道與大迴圈（動態發光飛車列車於 drawCarnivalScene 奔馳！）
      c.strokeStyle = 'rgba(255, 192, 120, 0.42)';
      c.lineWidth = 2.5;
      c.beginPath();
      for (let rx = -20; rx <= TILE + 20; rx += 16) {
        const ry = 148 + Math.sin((rx / TILE) * Math.PI * 4) * 22;
        if (rx === -20) c.moveTo(rx, ry);
        else c.lineTo(rx, ry);
      }
      c.stroke();
      // 雲霄飛車垂直支架與高空 360 度圓形迴圈環
      c.strokeStyle = 'rgba(255, 192, 120, 0.22)';
      c.lineWidth = 1.4;
      for (let rx = 0; rx < TILE; rx += 48) {
        const ry = 148 + Math.sin((rx / TILE) * Math.PI * 4) * 22;
        c.beginPath();
        c.moveTo(rx, ry);
        c.lineTo(rx, 222);
        c.stroke();
      }
      for (const lx of [240, 720]) {
        c.strokeStyle = 'rgba(255, 212, 59, 0.52)';
        c.lineWidth = 3;
        c.beginPath();
        c.arc(lx, 114, 32, 0, Math.PI * 2);
        c.stroke();
      }
      paintBalloon(c, 535, 96, 0.88, '#ff4d6d', '#ffd43b', '#4cc9f0', '#6c3d22');
    });

    carnivalWheels.length = 0;
    layers.carnivalFar = makeLayer(295, 151, (c, rnd, h, primary) => {
      paintHills('#3b185f', 6, 155, 230, 78, 122)(c, rnd, h);
      // 遠景童話尖塔剪影
      for (const cx of [145, 625]) {
        const by = h - 46;
        c.fillStyle = '#4c1d75';
        c.fillRect(cx - 28, by - 58, 56, 58);
        c.fillRect(cx - 12, by - 98, 24, 42);
        c.fillStyle = '#e0569c';
        c.beginPath();
        c.moveTo(cx - 17, by - 98);
        c.lineTo(cx, by - 128);
        c.lineTo(cx + 17, by - 98);
        c.closePath();
        c.fill();
        c.fillStyle = '#ffe066';
        c.fillRect(cx - 5, by - 84, 10, 14);
      }
      // 巨型摩天輪 A 字鋼鐵支撐塔架（動態旋轉霓虹大輪盤與彩色車廂於 drawCarnivalScene 即時繪製）
      for (const [wx, r] of [[375, 86], [855, 78]]) {
        const hubY = h - 148;
        if (primary) carnivalWheels.push({ x: wx, hubY, r });
        c.strokeStyle = '#ff922b';
        c.lineWidth = 5;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(wx - 46, h - 18);
        c.lineTo(wx, hubY);
        c.lineTo(wx + 46, h - 18);
        c.stroke();
        c.fillStyle = '#ffd43b';
        c.fillRect(wx - 54, h - 24, 108, 10);
      }
    });

    layers.carnivalMid = makeLayer(195, 152, (c, rnd, h) => {
      const by = h - 14;
      // 紅白條紋馬戲團大帳篷（Big Top Circus Tents）
      for (const tx of [155, 655]) {
        const tw = 96;
        // 帳篷牆體紅白直條紋
        for (let i = -4; i < 4; i++) {
          c.fillStyle = i % 2 === 0 ? '#e03131' : '#fff3db';
          c.fillRect(tx + i * 12, by - 48, 12, 48);
        }
        // 帳篷圓錐尖頂條紋
        for (let i = -4; i < 4; i++) {
          c.fillStyle = i % 2 === 0 ? '#ff3b5c' : '#fff9ec';
          c.beginPath();
          c.moveTo(tx + i * 13.5, by - 48);
          c.lineTo(tx + (i + 1) * 13.5, by - 48);
          c.lineTo(tx, by - 102);
          c.closePath();
          c.fill();
        }
        // 黃金帳簷花邊與頂端飄揚小旗
        c.fillStyle = '#ffd43b';
        c.fillRect(tx - tw * 0.56, by - 51, tw * 1.12, 5);
        c.fillRect(tx - 1, by - 118, 2.5, 17);
        c.fillStyle = '#4cc9f0';
        c.beginPath();
        c.moveTo(tx + 1, by - 118);
        c.lineTo(tx + 17, by - 112);
        c.lineTo(tx + 1, by - 106);
        c.closePath();
        c.fill();
        // 帳篷紫紅迎賓門簾
        c.fillStyle = '#3c096c';
        c.beginPath();
        c.moveTo(tx - 14, by);
        c.lineTo(tx, by - 32);
        c.lineTo(tx + 14, by);
        c.closePath();
        c.fill();
      }
      // 華麗黃金旋轉木馬涼亭（Carousel）
      for (const cx of [415, 895]) {
        c.fillStyle = '#ffd166';
        c.fillRect(cx - 44, by - 8, 88, 8);
        c.fillRect(cx - 3, by - 56, 6, 48);
        // 木馬立柱與小馬剪影
        for (const [hx, col] of [[-24, '#ff8fab'], [0, '#ffffff'], [24, '#72efdd']]) {
          c.strokeStyle = '#ffe066';
          c.lineWidth = 1.6;
          c.beginPath();
          c.moveTo(cx + hx, by - 8);
          c.lineTo(cx + hx, by - 52);
          c.stroke();
          c.fillStyle = col;
          c.beginPath();
          c.ellipse(cx + hx, by - 24, 8, 4.5, 0, 0, Math.PI * 2);
          c.arc(cx + hx - 6, by - 30, 3.5, 0, Math.PI * 2);
          c.fill();
        }
        // 旋轉木馬圓頂華蓋
        c.fillStyle = '#f72585';
        c.beginPath();
        c.moveTo(cx - 48, by - 52);
        c.quadraticCurveTo(cx, by - 92, cx + 48, by - 52);
        c.closePath();
        c.fill();
        c.fillStyle = '#ffd43b';
        for (let sx = -40; sx <= 40; sx += 16) {
          c.beginPath();
          c.arc(cx + sx, by - 52, 7, 0, Math.PI);
          c.fill();
        }
      }
      c.fillStyle = '#2b0f4c';
      c.fillRect(-10, h - 14, TILE + 20, 14);
    });

    layers.carnivalNear = makeLayer(96, 153, (c, rnd, h) => {
      const by = h - 8;
      // 近景繽紛氣球拱門、爆米花甜品攤車與跑馬燈圍欄
      c.fillStyle = '#3c1361';
      c.fillRect(-10, by - 16, TILE + 20, 16);
      for (let lx = 12; lx < TILE; lx += 24) {
        c.fillStyle = (lx / 24) % 2 === 0 ? '#ffd43b' : '#4cc9f0';
        c.beginPath();
        c.arc(lx, by - 10, 2.4, 0, Math.PI * 2);
        c.fill();
      }
      // 彩虹氣球拱門
      const bCols = ['#ff4d6d', '#ffd43b', '#4cc9f0', '#80ed99', '#c77dff'];
      for (const ax of [285, 775]) {
        for (let k = 0; k <= 10; k++) {
          const a = Math.PI + (k / 10) * Math.PI;
          const bx = ax + Math.cos(a) * 32;
          const by2 = by - 8 + Math.sin(a) * 38;
          c.fillStyle = bCols[k % bCols.length];
          c.beginPath();
          c.arc(bx, by2, 6.5, 0, Math.PI * 2);
          c.fill();
        }
      }
      // 爆米花與棉花糖小攤車
      for (const sx of [75, 535]) {
        c.fillStyle = '#ff4d6d';
        c.fillRect(sx - 18, by - 24, 36, 18);
        c.fillStyle = '#fff9ec';
        c.fillRect(sx - 16, by - 40, 32, 16);
        c.fillStyle = '#ffd43b';
        c.beginPath();
        c.arc(sx - 10, by - 6, 5, 0, Math.PI * 2);
        c.arc(sx + 10, by - 6, 5, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#ff5d8f';
        c.fillRect(sx - 20, by - 45, 40, 6);
      }
      c.fillStyle = '#4a1570';
      c.fillRect(-10, h - 8, TILE + 20, 8);
    });
  }

  Object.assign(FK, { buildSceneLayersC });
})();
