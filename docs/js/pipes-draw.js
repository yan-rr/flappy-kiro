'use strict';

/* =============================================================================
 * 檔案：docs/js/pipes-draw.js
 * 職責：繪製 28px 加高華麗管口柱頭浮雕（drawCapDecor）、突破管身輪廓的立體外部裝飾
 *       （drawPipeExteriorDecor，如垂掛藤蔓、冰柱、機械齒輪、蛛網、寶石耳飾）、
 *       天地基座（drawPipePlinth）、特殊機關管（黃金管、霓虹光環管、水晶開合管、
 *       齒輪移動管、尖刺鋼管）與高能雷射閘門（drawLaserObstacle）。
 * ============================================================================= */
(() => {
  const FK = window.__FK__;
  const {
    GROUND_Y,
    CONFIG,
    SCENES,
    LITE,
    clamp,
    roundRect,
    mainCtx: ctx,
    game,
    ghost,
    pipes,
    scene,
    laserStateOf,
    spikeTriangles,
    getPipePalette,
    fillPipeCylinder,
    drawSparkleStar,
    drawMiniFlower,
    drawMiniLeaf,
    drawGlowingMushroom,
    drawMiniGem,
    drawStarfish,
    drawScallopShell,
    drawSnowflake,
    drawHexBolt,
    drawMiniGear,
    drawCornerCobweb,
    drawLaurelBranch,
    drawShaftDecor,
  } = FK;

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
    } else if (style === 'xmas') {
      // 聖誕厚雪糖霜冠頂 ＋ 紅色緞帶蝴蝶結與雙顆發光金鈴鐺
      const snowY = isTop ? y + h - 8 : y + 2;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + 3, snowY, w - 6, 6);
      for (let sx = x + 9; sx <= x + w - 9; sx += 13) {
        ctx.beginPath();
        ctx.arc(sx, isTop ? snowY : snowY + 6, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      drawMiniLeaf(x + w * 0.5 - 12, cy, -0.4, '#2b8a3e', '#0b3d18', 1.15);
      drawMiniLeaf(x + w * 0.5 + 12, cy, 0.4, '#2f9e44', '#0b3d18', 1.15);
      ctx.fillStyle = '#e03131';
      ctx.beginPath();
      ctx.moveTo(x + w * 0.5, cy);
      ctx.lineTo(x + w * 0.5 - 11, cy - 6);
      ctx.lineTo(x + w * 0.5 - 9, cy + 6);
      ctx.moveTo(x + w * 0.5, cy);
      ctx.lineTo(x + w * 0.5 + 11, cy - 6);
      ctx.lineTo(x + w * 0.5 + 9, cy + 6);
      ctx.fill();
      for (const bx of [-3.8, 3.8]) {
        ctx.fillStyle = '#ffd43b';
        ctx.beginPath();
        ctx.arc(x + w * 0.5 + bx, cy + 3.5, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#7f4f24';
        ctx.beginPath();
        ctx.arc(x + w * 0.5 + bx, cy + 5, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (style === 'lunar') {
      // 宮廷琉璃金瓦簷邊 ＋ 翠玉與黃金雙瑞獸銅釘柱頭
      ctx.fillStyle = '#ffd43b';
      ctx.fillRect(x + 3, y + 2.5, w - 6, 4.5);
      ctx.fillRect(x + 3, y + h - 7, w - 6, 4.5);
      drawMiniGem(x + 17, cy, 5.2, '#20c997', '#e6fcf5', '#ffd43b');
      drawMiniGem(x + w * 0.5, cy, 6.8, '#ffd43b', '#ffffff', '#fff3bf');
      drawMiniGem(x + w - 17, cy, 5.2, '#20c997', '#e6fcf5', '#ffd43b');
    } else if (style === 'candy') {
      // 濃郁白色皇家糖霜垂滴冠口 ＋ 櫻桃紅與薄荷藍軟糖球
      const dripBase = isTop ? y + h - 9 : y + 2;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + 3, dripBase, w - 6, 7);
      for (let dx = x + 9, k = 0; dx <= x + w - 9; dx += 12, k++) {
        const dr = k % 2 === 0 ? 5.2 : 3.6;
        ctx.beginPath();
        ctx.arc(dx, isTop ? dripBase : dripBase + 7, dr, 0, Math.PI * 2);
        ctx.fill();
      }
      drawMiniGem(x + 18, cy, 5.2, '#4cc9f0', '#ffffff', '#fff0f6');
      drawMiniGem(x + w * 0.5, cy, 6.6, '#ff2a5f', '#ffffff', '#fff3bf');
      drawMiniGem(x + w - 18, cy, 5.2, '#ffd43b', '#ffffff', '#fff0f6');
    } else if (style === 'ocean') {
      // 人魚海宮珍珠貝冠柱頭：中央粉色大扇貝 ＋ 左右發光深海珍珠
      ctx.fillStyle = 'rgba(202, 248, 255, 0.45)';
      ctx.fillRect(x + 4, y + 3, w - 8, 3);
      drawScallopShell(x + w * 0.5, cy + 2, 9.2, '#ffc8dd', '#9e1c4e');
      for (const px2 of [x + 16, x + w - 16]) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(px2, cy, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#90e0ef';
        ctx.beginPath();
        ctx.arc(px2 + 1.4, cy + 1.4, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (style === 'carnival') {
      // 嘉年華馬戲團金邊霓虹跑馬燈柱頭（燈泡隨時間交替閃爍！）
      ctx.fillStyle = '#ffd43b';
      ctx.fillRect(x + 3, y + 2.5, w - 6, 3.5);
      ctx.fillRect(x + 3, y + h - 6, w - 6, 3.5);
      const blink = Math.floor(game.time * 5);
      for (let bx = x + 11, k = 0; bx <= x + w - 11; bx += 13, k++) {
        const on = (k + blink) % 2 === 0;
        ctx.fillStyle = on ? '#fff9db' : k % 2 === 0 ? '#ff4d6d' : '#4cc9f0';
        ctx.beginPath();
        ctx.arc(bx, cy, on ? 4.2 : 3.3, 0, Math.PI * 2);
        ctx.fill();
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
    } else if (style === 'lunar') {
      // 農曆新年：上下管口飛簷兩側懸掛隨風輕擺的迷你大紅流蘇宮燈！
      const sway = Math.sin(game.time * 3.2 + p.phase) * 2.2;
      for (const [capY, ch] of [[top - topCh, topCh], [bottom, botCh]]) {
        const ly = capY + ch + 8;
        if (ly > GROUND_Y - 12) continue;
        for (const lx of [x - vco + 3, x + pw + vco - 3]) {
          ctx.strokeStyle = '#ffd43b';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(lx, capY + ch - 2);
          ctx.lineTo(lx + sway, ly - 5);
          ctx.moveTo(lx + sway, ly + 5);
          ctx.lineTo(lx + sway * 1.3, ly + 11);
          ctx.stroke();
          ctx.fillStyle = '#e03131';
          ctx.beginPath();
          ctx.ellipse(lx + sway, ly, 5.2, 6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffd43b';
          ctx.fillRect(lx + sway - 3, ly - 6.5, 6, 2);
          ctx.fillRect(lx + sway - 2.5, ly + 4.8, 5, 2);
        }
      }
    } else if (style === 'xmas') {
      // 聖誕小鎮：管身外側突出的翠綠冬青葉與紅莓果簇
      for (const [sy, sh] of segments) {
        if (sh < 44) continue;
        for (let yy = sy + 24, idx = 0; yy < sy + sh - 16; yy += 48, idx++) {
          const onRight = (idx + p.decoSeed) % 2 === 0;
          const ex = onRight ? x + pw + 1 : x - 1;
          const dir = onRight ? 1 : -1;
          drawMiniLeaf(ex + dir * 2, yy, dir * 0.55, '#2f9e44', '#0b3d18', 0.95);
          ctx.fillStyle = '#ff2a5f';
          ctx.beginPath();
          ctx.arc(ex + dir * 2, yy - 2, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (style === 'candy') {
      // 糖果王國：管口兩側鑲嵌粉藍螺旋棒棒糖圓徽章
      for (const [capY, ch] of [[top - topCh, topCh], [bottom, botCh]]) {
        const cy2 = capY + ch * 0.5;
        for (const [lx, col] of [[x - vco + 1, '#4cc9f0'], [x + pw + vco - 1, '#ffd43b']]) {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(lx, cy2, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(lx, cy2, 4.2, 0, Math.PI);
          ctx.fill();
        }
      }
    } else if (style === 'ocean') {
      // 珊瑚海宮：管身兩側探出的粉紅小珊瑚枝與海星點綴
      for (const [sy, sh] of segments) {
        if (sh < 48) continue;
        const my = sy + sh * 0.5;
        const onRight = p.decoSeed % 2 === 0;
        const ex = onRight ? x + pw : x;
        const dir = onRight ? 1 : -1;
        ctx.strokeStyle = '#ff6b9d';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ex, my + 6);
        ctx.quadraticCurveTo(ex + dir * 8, my + 2, ex + dir * 7, my - 9);
        ctx.moveTo(ex + dir * 4, my);
        ctx.lineTo(ex + dir * 9, my - 3);
        ctx.stroke();
        drawStarfish(onRight ? x - 1 : x + pw + 1, my, 6.2, '#ffd166', '#fff9db', 0.3);
      }
    } else if (style === 'carnival') {
      // 夢幻樂園：管口兩側閃耀嘉年華金星耳飾
      for (const [capY, ch] of [[top - topCh, topCh], [bottom, botCh]]) {
        const cy2 = capY + ch * 0.5;
        drawSparkleStar(x - vco + 1, cy2, 5.8, '#ffd43b', 'rgba(255, 77, 109, 0.45)');
        drawSparkleStar(x + pw + vco - 1, cy2, 5.8, '#4cc9f0', 'rgba(255, 212, 59, 0.45)');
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

  Object.assign(FK, {
    drawObstacles,
  });
})();
