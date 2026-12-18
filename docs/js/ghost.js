'use strict';

/* =============================================================================
 * 檔案：docs/js/ghost.js
 * 職責：載入與快取小幽靈圖片素材、立體漸層上色（getSprite）、備援幽靈繪製，
 *       以及全部 18 種角色背飾／頭飾／表情／特效與遊戲中幽靈本體繪製（drawGhost）。
 * 修改提示：想幫幽靈角色新增帽子、翅膀、披風或美化角色外觀，請編輯此檔案。
 * ============================================================================= */
(() => {
  const FK = window.__FK__;
  const {
    GROUND_Y,
    CONFIG,
    CHARACTERS,
    CHAR_MAP,
    LITE,
    clamp,
    roundRect,
    save,
    mainCtx: ctx,
    ui,
    game,
    effects,
    ghost,
  } = FK;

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
    if (FK.game && FK.game.state === 'shop' && FK.renderShop) FK.renderShop();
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
    } else if (back === 'candyCaneBack') {
      // 跑跑薑餅人經典背掛紅白拐杖糖
      c.save();
      c.translate(-w * 0.3, -h * 0.02);
      c.rotate(-0.42);
      c.lineCap = 'round';
      c.strokeStyle = '#ffffff';
      c.lineWidth = 6.2;
      c.beginPath();
      c.moveTo(0, h * 0.32);
      c.lineTo(0, -h * 0.24);
      c.arc(w * 0.13, -h * 0.24, w * 0.13, Math.PI, 0, false);
      c.stroke();
      c.strokeStyle = '#e03131';
      c.setLineDash([4.2, 4.2]);
      c.lineWidth = 5.4;
      c.stroke();
      c.setLineDash([]);
      c.restore();
    } else if (back === 'giftSack') {
      // 聖誕老公公背後的金色束口禮物大布袋與探出的綠禮物盒
      c.save();
      c.translate(-w * 0.36, h * 0.06);
      c.rotate(-0.18);
      c.fillStyle = '#2f9e44';
      c.fillRect(-5, -h * 0.27, 10, 9);
      c.fillStyle = '#ffd43b';
      c.fillRect(-1.2, -h * 0.27, 2.4, 9);
      c.fillStyle = '#b07d4f';
      c.strokeStyle = '#6c4726';
      c.lineWidth = 1.4;
      c.beginPath();
      c.ellipse(0, 2, w * 0.25, h * 0.23, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = '#c99364';
      c.beginPath();
      c.moveTo(-6, -h * 0.16);
      c.lineTo(-9, -h * 0.24);
      c.lineTo(8, -h * 0.23);
      c.lineTo(5, -h * 0.15);
      c.closePath();
      c.fill();
      c.fillStyle = '#ffd43b';
      c.fillRect(-6, -h * 0.16, 12, 3.2);
      c.restore();
    } else if (back === 'hollyScarf') {
      // 聖誕馴鹿隨風飄揚的紅綠格紋針織圍巾
      const wave = Math.sin(t * 8) * 3.5;
      c.lineCap = 'round';
      c.strokeStyle = '#e03131';
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(-w * 0.26, h * 0.14);
      c.quadraticCurveTo(-w * 0.52, h * 0.1 + wave * 0.5, -w * 0.72, h * 0.22 + wave);
      c.stroke();
      c.strokeStyle = '#2f9e44';
      c.setLineDash([3.5, 4.5]);
      c.lineWidth = 5.4;
      c.stroke();
      c.setLineDash([]);
    } else if (back === 'lionCloak') {
      // 醒獅賀歲朱紅滾白毛金鱗披風
      const wave = Math.sin(t * 6) * 3;
      c.fillStyle = '#d90429';
      c.beginPath();
      c.moveTo(-w * 0.28, -h * 0.06);
      c.quadraticCurveTo(-w * 0.6, h * 0.18, -w * 0.5 + wave, h * 0.43);
      c.lineTo(w * 0.38 + wave * 0.5, h * 0.41);
      c.quadraticCurveTo(w * 0.44, h * 0.14, w * 0.26, -h * 0.06);
      c.closePath();
      c.fill();
      c.strokeStyle = '#ffd43b';
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = '#ffffff';
      for (let i = -2; i <= 2; i++) {
        c.beginPath();
        c.arc(i * w * 0.17 + wave * 0.4 - w * 0.05, h * 0.41, 3.6, 0, Math.PI * 2);
        c.fill();
      }
    } else if (back === 'creamCape') {
      // 奶油泡芙魔法師的鮮奶油草莓淋醬波浪斗篷
      const wave = Math.sin(t * 5.5) * 2.5;
      c.fillStyle = '#fff9db';
      c.strokeStyle = '#ff70a6';
      c.lineWidth = 1.8;
      c.beginPath();
      c.moveTo(-w * 0.28, -h * 0.06);
      c.quadraticCurveTo(-w * 0.56, h * 0.2, -w * 0.46 + wave, h * 0.41);
      c.quadraticCurveTo(-w * 0.2, h * 0.47, 0, h * 0.41);
      c.quadraticCurveTo(w * 0.2, h * 0.47, w * 0.42 + wave * 0.5, h * 0.4);
      c.quadraticCurveTo(w * 0.48, h * 0.16, w * 0.26, -h * 0.06);
      c.closePath();
      c.fill();
      c.stroke();
    } else if (back === 'fortuneRibbon') {
      // 招財福神環繞雙肩的祥雲紅金飛天披帛
      const wave = Math.sin(t * 5) * 2.5;
      c.strokeStyle = '#ffd43b';
      c.lineWidth = 5.5;
      c.lineCap = 'round';
      c.beginPath();
      c.arc(0, -h * 0.02 + wave * 0.3, w * 0.56, Math.PI * 0.85, Math.PI * 0.15, false);
      c.stroke();
      c.strokeStyle = '#e03131';
      c.lineWidth = 3.2;
      c.stroke();
    } else if (back === 'waterWings') {
      // 滄海仙子半透明流動碧海羽翼與水珠
      for (const s of [-1, 1]) {
        c.save();
        c.translate(s * w * 0.24, -h * 0.04);
        c.scale(s, 1);
        c.rotate(-0.14 + flap * 1.15);
        c.fillStyle = 'rgba(114, 239, 221, 0.72)';
        c.strokeStyle = '#caf0f8';
        c.lineWidth = 1.3;
        c.beginPath();
        c.moveTo(0, -2);
        c.quadraticCurveTo(w * 0.46, -h * 0.34, w * 0.58, -h * 0.06);
        c.quadraticCurveTo(w * 0.44, h * 0.1, w * 0.24, h * 0.12);
        c.quadraticCurveTo(w * 0.34, h * 0.24, 0, h * 0.16);
        c.closePath();
        c.fill();
        c.stroke();
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.arc(w * 0.4, -h * 0.08, 2, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
    } else if (back === 'cacaoCape') {
      // 黑巧騎士皇家深可可披風與背後大劍劍柄
      const wave = Math.sin(t * 5) * 2.5;
      c.save();
      c.translate(w * 0.28, -h * 0.18);
      c.rotate(0.45);
      c.fillStyle = '#ced4da';
      c.fillRect(-1.8, -14, 3.6, 14);
      c.fillStyle = '#ffd43b';
      c.fillRect(-6, -4, 12, 3);
      c.fillStyle = '#9775fa';
      c.beginPath();
      c.arc(0, -15, 3, 0, Math.PI * 2);
      c.fill();
      c.restore();
      c.fillStyle = '#3b1f2b';
      c.beginPath();
      c.moveTo(-w * 0.3, -h * 0.08);
      c.quadraticCurveTo(-w * 0.58, h * 0.2, -w * 0.48 + wave, h * 0.44);
      c.lineTo(w * 0.38 + wave * 0.5, h * 0.42);
      c.quadraticCurveTo(w * 0.46, h * 0.14, w * 0.28, -h * 0.08);
      c.closePath();
      c.fill();
      c.strokeStyle = '#c084fc';
      c.lineWidth = 1.8;
      c.stroke();
    } else if (back === 'circusCape') {
      // 星光馬戲團長紅紫燕尾禮服披風與金色肩章
      const wave = Math.sin(t * 5.5) * 2.5;
      c.fillStyle = '#701a75';
      c.beginPath();
      c.moveTo(-w * 0.3, -h * 0.07);
      c.lineTo(-w * 0.52 + wave, h * 0.42);
      c.lineTo(-w * 0.08, h * 0.28);
      c.lineTo(w * 0.08, h * 0.28);
      c.lineTo(w * 0.48 + wave * 0.5, h * 0.42);
      c.lineTo(w * 0.3, -h * 0.07);
      c.closePath();
      c.fill();
      c.strokeStyle = '#ffd43b';
      c.lineWidth = 1.8;
      c.stroke();
    } else if (back === 'moonVeil') {
      // 星月魔女流淌的午夜星河長披紗與閃爍星點
      const wave = Math.sin(t * 4.5) * 3;
      c.fillStyle = '#1e1b4b';
      c.beginPath();
      c.moveTo(-w * 0.32, -h * 0.12);
      c.quadraticCurveTo(-w * 0.62, h * 0.18, -w * 0.52 + wave, h * 0.45);
      c.quadraticCurveTo(-w * 0.05, h * 0.5, w * 0.44 + wave * 0.5, h * 0.42);
      c.quadraticCurveTo(w * 0.5, h * 0.12, w * 0.3, -h * 0.12);
      c.closePath();
      c.fill();
      c.strokeStyle = '#ffd43b';
      c.lineWidth = 1.6;
      c.stroke();
      c.fillStyle = '#fff3bf';
      for (const [sx, sy, sr] of [[-w * 0.38, h * 0.16, 1.8], [-w * 0.34, h * 0.33, 2.1], [w * 0.33, h * 0.26, 1.7]]) {
        c.beginPath();
        c.arc(sx + wave * 0.3, sy, sr, 0, Math.PI * 2);
        c.fill();
      }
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
    } else if (type === 'gingerIcing') {
      // 勇敢薑餅：白色糖霜捲髮、糖霜眉與雙色糖果鈕扣
      const by = top + h * 0.07;
      c.fillStyle = '#ffffff';
      c.strokeStyle = '#e9ecef';
      c.lineWidth = 1.2;
      for (const [dx, dy, r] of [[-7, -1, 4.8], [0, -4, 5.8], [7, -1, 4.4]]) {
        c.beginPath();
        c.arc(dx, by + dy, r, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
      c.strokeStyle = '#ffffff';
      c.lineWidth = 2.2;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(-w * 0.18, top + h * 0.21);
      c.quadraticCurveTo(-w * 0.07, top + h * 0.16, -w * 0.01, top + h * 0.2);
      c.moveTo(w * 0.07, top + h * 0.2);
      c.quadraticCurveTo(w * 0.16, top + h * 0.16, w * 0.24, top + h * 0.22);
      c.stroke();
      for (const [cy, col] of [[h * 0.13, '#38d9a9'], [h * 0.27, '#ff4d6d']]) {
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.arc(w * 0.04, cy, 4.2, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = col;
        c.beginPath();
        c.arc(w * 0.04, cy, 3.1, 0, Math.PI * 2);
        c.fill();
      }
    } else if (type === 'santaHat') {
      // 聖誕老公公：蓬鬆白毛邊紅絨聖誕帽、白絨球、可愛白鬍鬚與金扣腰帶
      const by = top + h * 0.1;
      const bob = Math.sin(t * 5) * 1.2;
      c.fillStyle = '#e03131';
      c.strokeStyle = '#a51111';
      c.lineWidth = 1.3;
      c.beginPath();
      c.moveTo(-w * 0.36, by);
      c.quadraticCurveTo(-w * 0.1, by - h * 0.34, w * 0.38, by - h * 0.08 + bob);
      c.lineTo(w * 0.34, by + 2);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = '#ffffff';
      for (const dx of [-0.28, -0.14, 0, 0.14, 0.28]) {
        c.beginPath();
        c.arc(dx * w, by, 4.4, 0, Math.PI * 2);
        c.fill();
      }
      c.beginPath();
      c.arc(w * 0.4, by - h * 0.06 + bob, 4.8, 0, Math.PI * 2);
      c.fill();
      // 雙頰下方蓬鬆小巧白鬍子（不遮擋黑眼睛）
      c.fillStyle = '#ffffff';
      c.strokeStyle = '#dee2e6';
      c.lineWidth = 1;
      c.beginPath();
      c.ellipse(-w * 0.07, h * 0.06, 6.2, 3.6, -0.2, 0, Math.PI * 2);
      c.ellipse(w * 0.13, h * 0.06, 6.2, 3.6, 0.2, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      // 聖誕金扣腰帶
      c.fillStyle = '#212529';
      c.fillRect(-w * 0.34, h * 0.23, w * 0.68, 4.2);
      c.strokeStyle = '#ffd43b';
      c.lineWidth = 1.8;
      c.strokeRect(-3, h * 0.22, 8, 6.2);
    } else if (type === 'antlers') {
      // 聖誕馴鹿：分岔鹿角、可愛鹿耳、發光紅鼻子與金鈴項圈
      const by = top + h * 0.1;
      for (const s of [-1, 1]) {
        c.fillStyle = '#b06d3b';
        c.beginPath();
        c.ellipse(s * w * 0.38, by + 3, 5.5, 3, s * 0.35, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#ffc9c9';
        c.beginPath();
        c.ellipse(s * w * 0.38, by + 3, 3.2, 1.5, s * 0.35, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = '#7f4f24';
        c.lineWidth = 2.6;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(s * w * 0.18, by);
        c.quadraticCurveTo(s * w * 0.32, by - 9, s * w * 0.34, by - 17);
        c.moveTo(s * w * 0.28, by - 9);
        c.lineTo(s * w * 0.42, by - 12);
        c.moveTo(s * w * 0.3, by - 12);
        c.lineTo(s * w * 0.2, by - 16);
        c.stroke();
      }
      // 魯道夫發光紅鼻頭
      c.fillStyle = '#ff2a2a';
      c.beginPath();
      c.arc(w * 0.04, -h * 0.05, 3.8, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(w * 0.01, -h * 0.07, 1.3, 0, Math.PI * 2);
      c.fill();
      // 紅項圈與金鈴鐺
      c.fillStyle = '#c92a2a';
      c.fillRect(-w * 0.28, h * 0.17, w * 0.56, 3.8);
      c.fillStyle = '#ffd43b';
      c.strokeStyle = '#b45309';
      c.lineWidth = 1.1;
      c.beginPath();
      c.arc(w * 0.02, h * 0.22, 4.4, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = '#5c3c00';
      c.fillRect(w * 0.02 - 0.8, h * 0.22, 1.6, 3);
    } else if (type === 'lionHead') {
      // 醒獅賀歲：廣東醒獅絨毛頭冠、額鏡獨角與胸前中國結
      const by = top + h * 0.11;
      c.fillStyle = '#d90429';
      c.strokeStyle = '#ffd43b';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(-w * 0.42, by + 4);
      c.quadraticCurveTo(0, by - 18, w * 0.42, by + 4);
      c.closePath();
      c.fill();
      c.stroke();
      // 醒獅金角
      c.fillStyle = '#ffd43b';
      c.beginPath();
      c.moveTo(-3.5, by - 9);
      c.lineTo(0, by - 18);
      c.lineTo(3.5, by - 9);
      c.closePath();
      c.fill();
      // 蓬鬆白毛球滾邊與耳球
      c.fillStyle = '#ffffff';
      for (const [dx, dy, r] of [[-0.4, 4, 4.5], [-0.24, 1, 4.2], [0, -1, 4.4], [0.24, 1, 4.2], [0.4, 4, 4.5]]) {
        c.beginPath();
        c.arc(dx * w, by + dy, r, 0, Math.PI * 2);
        c.fill();
      }
      // 額前寶鏡
      c.fillStyle = '#4de8ff';
      c.strokeStyle = '#ffd43b';
      c.lineWidth = 1.4;
      c.beginPath();
      c.arc(0, by - 6, 3.6, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      // 胸前迎春紅金中國結
      c.fillStyle = '#d90429';
      c.strokeStyle = '#ffd43b';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(w * 0.02, h * 0.16);
      c.lineTo(w * 0.02 + 5, h * 0.22);
      c.lineTo(w * 0.02, h * 0.28);
      c.lineTo(w * 0.02 - 5, h * 0.22);
      c.closePath();
      c.fill();
      c.stroke();
    } else if (type === 'creamBeret') {
      // 奶油泡芙：擠花鮮奶油貝雷帽、草莓醬櫻桃與漂浮星芒甜點魔杖
      const by = top + h * 0.1;
      c.fillStyle = '#fffdf7';
      c.strokeStyle = '#f3d9b1';
      c.lineWidth = 1.3;
      for (const [dx, dy, r] of [[-9, -2, 6.2], [9, -2, 6.2], [-5, -7, 6.5], [5, -7, 6.5], [0, -9, 7.5]]) {
        c.beginPath();
        c.arc(dx, by + dy, r, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
      // 櫻桃與薄荷葉
      c.fillStyle = '#40c057';
      c.beginPath();
      c.ellipse(5, by - 15, 4.5, 2.2, -0.4, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#e03131';
      c.beginPath();
      c.arc(0, by - 15, 4.2, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(-1.3, by - 16.2, 1.3, 0, Math.PI * 2);
      c.fill();
      // 身旁漂浮星芒甜點魔杖
      const wy = h * 0.05 + Math.sin(t * 5) * 2;
      c.strokeStyle = '#e67700';
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(w * 0.44, wy + 10);
      c.lineTo(w * 0.54, wy - 5);
      c.stroke();
      c.fillStyle = '#ffd43b';
      c.beginPath();
      c.arc(w * 0.55, wy - 7, 4.2, 0, Math.PI * 2);
      c.fill();
    } else if (type === 'fortuneHat') {
      // 招財福神：金翅展角財神官帽、翡翠帽正與胸前金元寶
      const by = top + h * 0.1;
      // 左右水平金邊紅展角與流蘇
      c.fillStyle = '#c92a2a';
      c.strokeStyle = '#ffd43b';
      c.lineWidth = 1.5;
      for (const s of [-1, 1]) {
        roundRect(c, s > 0 ? w * 0.24 : -w * 0.62, by - 7, w * 0.38, 5.5, 2.5);
        c.fill();
        c.stroke();
        c.fillStyle = '#ffd43b';
        c.beginPath();
        c.arc(s * w * 0.58, by + 2, 2, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#c92a2a';
      }
      // 官帽主體
      roundRect(c, -w * 0.3, by - 10, w * 0.6, 10, 3);
      c.fill();
      c.stroke();
      c.fillStyle = '#b91c1c';
      roundRect(c, -w * 0.2, by - 17, w * 0.4, 8, 3);
      c.fill();
      c.stroke();
      // 翡翠寶玉
      c.fillStyle = '#2ec4b6';
      c.beginPath();
      c.arc(0, by - 5, 3.2, 0, Math.PI * 2);
      c.fill();
      // 胸前招財大金元寶
      const iy = h * 0.23;
      c.fillStyle = '#fff3bf';
      c.beginPath();
      c.arc(w * 0.02, iy - 2, 4.5, Math.PI, 0);
      c.fill();
      c.fillStyle = '#fcc419';
      c.strokeStyle = '#b45309';
      c.lineWidth = 1.1;
      c.beginPath();
      c.moveTo(w * 0.02 - 9, iy - 2);
      c.lineTo(w * 0.02 + 9, iy - 2);
      c.lineTo(w * 0.02 + 6, iy + 4.5);
      c.lineTo(w * 0.02 - 6, iy + 4.5);
      c.closePath();
      c.fill();
      c.stroke();
    } else if (type === 'pearlTiara') {
      // 滄海仙子：珊瑚粉金貝殼珍珠冠、透明人魚耳鰭與環繞海藍淚滴寶石
      const by = top + h * 0.09;
      // 兩側半透明人魚耳鰭
      for (const s of [-1, 1]) {
        c.fillStyle = 'rgba(114, 239, 221, 0.8)';
        c.strokeStyle = '#caf0f8';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(s * w * 0.34, -h * 0.12);
        c.lineTo(s * w * 0.54, -h * 0.2);
        c.lineTo(s * w * 0.5, -h * 0.05);
        c.closePath();
        c.fill();
        c.stroke();
      }
      // 貝殼皇冠
      c.fillStyle = '#ffafcc';
      c.strokeStyle = '#ffd166';
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(0, by, 10, Math.PI, 0);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = '#ffffff';
      for (const [px, py, pr] of [[-11, by - 1, 2.3], [0, by - 4, 3.4], [11, by - 1, 2.3]]) {
        c.beginPath();
        c.arc(px, py, pr, 0, Math.PI * 2);
        c.fill();
      }
      // 胸前海藍水滴寶石
      c.fillStyle = '#00bbf9';
      c.strokeStyle = '#caf0f8';
      c.lineWidth = 1.1;
      c.beginPath();
      c.moveTo(w * 0.03, h * 0.15);
      c.quadraticCurveTo(w * 0.03 + 5, h * 0.22, w * 0.03, h * 0.27);
      c.quadraticCurveTo(w * 0.03 - 5, h * 0.22, w * 0.03, h * 0.15);
      c.fill();
      c.stroke();
    } else if (type === 'cacaoHelm') {
      // 黑巧騎士：白巧雙翼聖騎頭冠、紫晶額徽與深可可肩甲
      const by = top + h * 0.11;
      // 銀邊深可可肩甲
      for (const s of [-1, 1]) {
        c.fillStyle = '#3b1f2b';
        c.strokeStyle = '#e9ecef';
        c.lineWidth = 1.4;
        c.beginPath();
        c.ellipse(s * w * 0.34, h * 0.15, 6.5, 4.2, s * 0.3, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
      // 騎士雙翼頭冠
      c.fillStyle = '#f8f9fa';
      c.strokeStyle = '#495057';
      c.lineWidth = 1.3;
      for (const s of [-1, 1]) {
        c.beginPath();
        c.moveTo(s * w * 0.2, by - 2);
        c.lineTo(s * w * 0.48, by - 14);
        c.lineTo(s * w * 0.42, by + 1);
        c.closePath();
        c.fill();
        c.stroke();
      }
      c.fillStyle = '#3b1f2b';
      c.strokeStyle = '#ffd43b';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(-w * 0.28, by + 1);
      c.lineTo(-w * 0.22, by - 9);
      c.lineTo(0, by - 15);
      c.lineTo(w * 0.22, by - 9);
      c.lineTo(w * 0.28, by + 1);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = '#c084fc';
      c.beginPath();
      c.moveTo(0, by - 11);
      c.lineTo(3.5, by - 5.5);
      c.lineTo(0, by);
      c.lineTo(-3.5, by - 5.5);
      c.closePath();
      c.fill();
    } else if (type === 'topHat') {
      // 星光馬戲團長：微斜紫金高禮帽、星芒帽徽與荷葉邊紅領結
      const by = top + h * 0.09;
      c.save();
      c.translate(0, by);
      c.rotate(-0.08);
      c.fillStyle = '#581c87';
      c.strokeStyle = '#ffd43b';
      c.lineWidth = 1.4;
      c.beginPath();
      c.ellipse(0, 0, w * 0.44, 4.2, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      roundRect(c, -w * 0.25, -16, w * 0.5, 16, 2.5);
      c.fill();
      c.stroke();
      c.fillStyle = '#ff4d6d';
      c.fillRect(-w * 0.24, -6, w * 0.48, 4.2);
      c.fillStyle = '#ffd43b';
      c.beginPath();
      c.arc(0, -9, 3.2, 0, Math.PI * 2);
      c.fill();
      c.restore();
      // 白色荷葉領與紅蝴蝶領結
      c.fillStyle = '#ffffff';
      for (const dx of [-8, -3, 3, 8]) {
        c.beginPath();
        c.arc(w * 0.02 + dx, h * 0.19, 3.4, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = '#e03131';
      c.beginPath();
      c.ellipse(w * 0.02 - 4.5, h * 0.19, 4.5, 2.8, -0.2, 0, Math.PI * 2);
      c.ellipse(w * 0.02 + 4.5, h * 0.19, 4.5, 2.8, 0.2, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#ffd43b';
      c.beginPath();
      c.arc(w * 0.02, h * 0.19, 2, 0, Math.PI * 2);
      c.fill();
    } else if (type === 'crescentHat') {
      // 星月魔女：彎月星辰夜空魔導帽與搖曳垂星吊墜
      const by = top + h * 0.1;
      const sway = Math.sin(t * 4) * 1.8;
      c.fillStyle = '#1e1b4b';
      c.strokeStyle = '#ffd43b';
      c.lineWidth = 1.5;
      c.beginPath();
      c.ellipse(0, by, w * 0.48, 4.8, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = '#312e81';
      c.beginPath();
      c.moveTo(-w * 0.28, by);
      c.quadraticCurveTo(-w * 0.12, by - 19, w * 0.28, by - 15);
      c.quadraticCurveTo(w * 0.14, by - 7, w * 0.28, by);
      c.closePath();
      c.fill();
      c.stroke();
      // 帽尖垂墜搖曳金星與額前小彎月
      c.strokeStyle = '#ffd43b';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(w * 0.28, by - 15);
      c.lineTo(w * 0.34 + sway, by - 7);
      c.stroke();
      c.fillStyle = '#fff3bf';
      c.beginPath();
      c.arc(w * 0.34 + sway, by - 6, 3, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#ffd43b';
      c.beginPath();
      c.arc(-2, by - 7, 3.8, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#312e81';
      c.beginPath();
      c.arc(0, by - 8, 3.2, 0, Math.PI * 2);
      c.fill();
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

  Object.assign(FK, {
    drawCharacter,
    drawGhost,
    drawPreview,
    renderTitleGhost,
  });
})();
