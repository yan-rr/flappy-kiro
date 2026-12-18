'use strict';

/* =============================================================================
 * 檔案：docs/js/scenes-layers-b.js
 * 職責：後 5 大場景的離屏背景圖層建構，並匯出統一入口 buildSceneLayers()：
 *       6. 沙漠金字塔（desert） 7. 雪山冰原（snow）     8. 萬聖墓園（graveyard）
 *       9. 火山熔岩（volcano）  10. 天空之城（sky）
 * ============================================================================= */
(() => {
  const FK = window.__FK__;
  const {
    TILE,
    layers,
    skyWaterfalls,
    volcanoConesList,
    volcanoFalls,
    makeLayer,
    paintHills,
    paintFluffyCluster,
    paintBalloon,
    mulberry32,
    roundRect,
    buildSceneLayersA,
  } = FK;

  function buildSceneLayers() {
    buildSceneLayersA();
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
    volcanoConesList.length = 0;
    layers.volcanoCones = makeLayer(335, 91, (c, rnd, h, primary) => {
      // 遠景暗紅連峰
      paintHills('#360d13', 6, 150, 230, 95, 145)(c, rnd, h);
      const cones = [
        [165, 225, 225],
        [485, 182, 190],
        [790, 242, 245],
      ];
      for (const [cx, ch, bw] of cones) {
        const topY = h - ch;
        if (primary) volcanoConesList.push({ cx, topY, ch, h });
        // 火山口向上噴發的煙柱與火光
        const plume = c.createRadialGradient(cx, topY - 12, 6, cx, topY - 12, 74);
        plume.addColorStop(0, 'rgba(255, 224, 115, 0.82)');
        plume.addColorStop(0.5, 'rgba(255, 84, 0, 0.42)');
        plume.addColorStop(1, 'rgba(255, 84, 0, 0)');
        c.fillStyle = plume;
        c.fillRect(cx - 74, Math.max(0, topY - 86), 148, 118);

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

        // 火山口沸騰岩漿與分岔熔岩河道底槽（即時向下流動的亮橘金白岩漿浪潮於 drawVolcanoScene 疊加繪製）
        c.fillStyle = '#a82000';
        c.fillRect(cx - 27, topY - 2, 54, 10);
        c.fillStyle = '#ff6000';
        c.fillRect(cx - 23, topY - 1, 46, 7);
        c.fillStyle = '#ffe066';
        c.fillRect(cx - 14, topY, 28, 4);
        for (const [lw, col] of [[10, '#4f0c10'], [6.5, '#cc3300'], [3.2, '#ff7b00']]) {
          c.strokeStyle = col;
          c.lineWidth = lw;
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(cx - 10, topY + 5);
          c.quadraticCurveTo(cx - 34, topY + ch * 0.45, cx - 20, h - 14);
          c.moveTo(cx + 8, topY + 5);
          c.quadraticCurveTo(cx + 32, topY + ch * 0.42, cx + 58, h - 10);
          c.moveTo(cx + 21, topY + ch * 0.36);
          c.quadraticCurveTo(cx + 7, topY + ch * 0.65, cx + 14, h - 8);
          c.stroke();
        }
      }
    });
    volcanoFalls.length = 0;
    layers.volcanoMid = makeLayer(195, 93, (c, rnd, h, primary) => {
      // 中景玄武岩斷崖平台與動態傾瀉熔岩瀑布底層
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
        // 傾瀉而下的熾熱熔岩瀑布河道與火光暈（動態岩漿流絲與飛濺火池於 drawVolcanoScene 即時繪製）
        const fx = Math.round(px + pw * 0.45);
        const fw = 24;
        const wy = h - ph + 2;
        const fh = ph - 2;
        if (primary) volcanoFalls.push({ x: fx, y: wy, w: fw, h: fh });
        c.fillStyle = '#140306';
        c.fillRect(fx - 3, wy - 2, fw + 6, 8);
        const g = c.createRadialGradient(fx + fw * 0.5, h - 12, 4, fx + fw * 0.5, h - 12, 48);
        g.addColorStop(0, 'rgba(255, 214, 102, 0.78)');
        g.addColorStop(0.55, 'rgba(255, 94, 0, 0.36)');
        g.addColorStop(1, 'rgba(255, 84, 0, 0)');
        c.fillStyle = g;
        c.fillRect(fx - 36, h - 60, fw + 72, 60);
        const lg = c.createLinearGradient(fx, wy, fx, h);
        lg.addColorStop(0, '#ff8800');
        lg.addColorStop(0.45, '#e84100');
        lg.addColorStop(1, '#b82500');
        c.fillStyle = lg;
        c.beginPath();
        c.moveTo(fx + 1, wy);
        c.lineTo(fx + fw - 1, wy);
        c.lineTo(fx + fw + 4, h);
        c.lineTo(fx - 4, h);
        c.closePath();
        c.fill();
        c.fillStyle = 'rgba(255, 196, 77, 0.65)';
        c.fillRect(fx + 4, wy, fw - 8, fh);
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
    if (FK.buildSceneLayersC) FK.buildSceneLayersC();
  }


  Object.assign(FK, { buildSceneLayers });
})();
