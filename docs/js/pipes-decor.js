'use strict';

/* =============================================================================
 * 檔案：docs/js/pipes-decor.js
 * 職責：定義全部 19 種水管／石柱／神殿廊柱的 3D 圓柱光影材質調色盤（PIPE_PALETTES）、
 *       高質感立體圓柱漸層填色（fillPipeCylinder）、小花／葉片／發光蘑菇／寶石／
 *       海星／扇貝／雪花／六角鉚釘／機械齒輪／蜘蛛網／月桂冠等浮雕零件，
 *       以及管身主體裝飾（drawShaftDecor）。
 * 修改提示：想調整水管顏色材質或管身上的花紋雕刻，請編輯此檔案。
 * ============================================================================= */
(() => {
  const FK = window.__FK__;
  const {
    CONFIG,
    SCENES,
    LITE,
    clamp,
    roundRect,
    cachedGradient,
    mainCtx: ctx,
    game,
    scene,
  } = FK;

  // ---------------------------------------------------------------------------
  // 繪製：障礙物
  // ---------------------------------------------------------------------------
  const PIPE_PALETTES = {
    // 10 大場景專屬華麗立體材質配色（含高光 spec、亮面 light、主色 mid、暗面 dark、深邊 edge、反光 bounce）
    day: { spec: '#c8f7c5', light: '#6ee06e', mid: '#2f9e44', dark: '#217331', edge: '#11421b', bounce: '#37b24d', cap: '#2b8a3e', rim: '#071c0c' },
    night: { spec: '#a8f5e8', light: '#4ecdc4', mid: '#1b6b66', dark: '#124745', edge: '#092829', bounce: '#2ca69f', cap: '#165955', rim: '#041618' },
    city: { spec: '#9fa8ff', light: '#5a52c4', mid: '#2a236e', dark: '#1a154a', edge: '#0d092b', bounce: '#4c3ec2', cap: '#251e66', rim: '#060417' },
    space: { spec: '#dbe4ff', light: '#7e92d6', mid: '#3b4878', dark: '#252e52', edge: '#131930', bounce: '#5c7cfa', cap: '#33406e', rim: '#080b18' },
    sunset: { spec: '#ffe0b2', light: '#ff965e', mid: '#d6532b', dark: '#9c3316', edge: '#5e1a08', bounce: '#ff7b47', cap: '#c24621', rim: '#290a03' },
    desert: { spec: '#fff3bf', light: '#f7ca6d', mid: '#cf8a29', dark: '#995f13', edge: '#5e3606', bounce: '#e6a845', cap: '#ba771e', rim: '#301903' },
    snow: { spec: '#ffffff', light: '#b5f2ff', mid: '#4aa3c7', dark: '#286c8c', edge: '#154259', bounce: '#8ce9f8', cap: '#378aad', rim: '#0a2330' },
    graveyard: { spec: '#d0bfff', light: '#8c63bd', mid: '#4b2d73', dark: '#311b4f', edge: '#1c0e30', bounce: '#6d469c', cap: '#3f2463', rim: '#0d051a' },
    volcano: { spec: '#8a4a52', light: '#59282f', mid: '#2e1317', dark: '#1c0a0d', edge: '#0f0406', bounce: '#7a2519', cap: '#3b181d', rim: '#080203' },
    sky: { spec: '#ffffff', light: '#f4f9ff', mid: '#cdddf0', dark: '#9ab3cf', edge: '#6882a1', bounce: '#e6f2ff', cap: '#dceafa', rim: '#354b66' },
    xmas: { spec: '#fff0f0', light: '#ff6b6b', mid: '#c92a2a', dark: '#8a161c', edge: '#4a080c', bounce: '#e03131', cap: '#b02020', rim: '#240305' },
    lunar: { spec: '#ffe8cc', light: '#f24938', mid: '#b81414', dark: '#78090e', edge: '#3d0306', bounce: '#d9381e', cap: '#9e1111', rim: '#210103' },
    candy: { spec: '#ffffff', light: '#ffb8d2', mid: '#eb5e94', dark: '#b03568', edge: '#661638', bounce: '#ff8cb8', cap: '#d94882', rim: '#36081b' },
    ocean: { spec: '#e6fcff', light: '#66e0f0', mid: '#1296b0', dark: '#0a5e75', edge: '#043242', bounce: '#38c6de', cap: '#0e7c94', rim: '#021a24' },
    carnival: { spec: '#ffe3ff', light: '#d670ff', mid: '#842ea3', dark: '#52186b', edge: '#2a083b', bounce: '#ae47cf', cap: '#6e238c', rim: '#160321' },
    // 3 種隨機穿插的稀有華麗造型
    sakura: { spec: '#fff0f6', light: '#ffa8c5', mid: '#d94882', dark: '#9e2657', edge: '#631234', bounce: '#ff7aa8', cap: '#c73872', rim: '#330619' },
    amethyst: { spec: '#f3d9fa', light: '#c79eff', mid: '#7946e3', dark: '#4f27a8', edge: '#2b1269', bounce: '#9d6bff', cap: '#6837cf', rim: '#16073b' },
    royal: { spec: '#b2f2dd', light: '#42e3b4', mid: '#0b8a66', dark: '#065c43', edge: '#033828', bounce: '#20c997', cap: '#097556', rim: '#021f15' },
    // 特殊與獎勵型水管配色
    pipe: { spec: '#c8f7c5', light: '#6ee06e', mid: '#2f9e44', dark: '#217331', edge: '#11421b', bounce: '#37b24d', cap: '#2b8a3e', rim: '#071c0c' },
    gold: { spec: '#ffffff', light: '#fef08a', mid: '#eab308', dark: '#b45309', edge: '#78350f', bounce: '#fde047', cap: '#ca8a04', rim: '#361402' },
    ring: { spec: '#dbe4ff', light: '#91a7ff', mid: '#3b5bdb', dark: '#253996', edge: '#14205c', bounce: '#5c7cfa', cap: '#364fc7', rim: '#0a1036' },
    crystal: { spec: '#e3fafc', light: '#74f2ff', mid: '#2b6cb0', dark: '#1e3a8a', edge: '#111d4a', bounce: '#38d9ff', cap: '#2563eb', rim: '#090f2b' },
    moving: { spec: '#c3fae8', light: '#5ee6c0', mid: '#0ca678', dark: '#087554', edge: '#044733', bounce: '#20c997', cap: '#099268', rim: '#032117' },
    spike: { spec: '#ffffff', light: '#e9ecef', mid: '#868e96', dark: '#555c63', edge: '#2b3035', bounce: '#adb5bd', cap: '#6c757d', rim: '#16191c' },
  };

  function getPipePalette(p) {
    return PIPE_PALETTES[p.style] || PIPE_PALETTES[p.kind] || PIPE_PALETTES.pipe;
  }

  // 快取 8 階圓柱高光水平漸層（轉移座標後以 0..w 繪製，零每幀配置成本）
  function fillPipeCylinder(x, y, w, h, pal, styleKey) {
    if (h <= 0 || w <= 0) return;
    const grad = cachedGradient(`pCyl:${styleKey}:${Math.round(w)}`, () => {
      const gr = ctx.createLinearGradient(0, 0, w, 0);
      gr.addColorStop(0, pal.edge);
      gr.addColorStop(0.08, pal.dark);
      gr.addColorStop(0.21, pal.light);
      gr.addColorStop(0.3, pal.spec || '#ffffff');
      gr.addColorStop(0.42, pal.light);
      gr.addColorStop(0.64, pal.mid || pal.dark);
      gr.addColorStop(0.84, pal.edge);
      gr.addColorStop(0.94, pal.bounce || pal.dark);
      gr.addColorStop(1, pal.edge);
      return gr;
    });
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    // 高質感圓柱雙高光細條
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.fillRect(Math.round(w * 0.25), 0, Math.max(3, Math.round(w * 0.085)), h);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.fillRect(Math.round(w * 0.37), 0, 2, h);
    ctx.restore();
  }

  function drawSparkleStar(cx, cy, r, col = '#ffffff', glowCol = null) {
    if (glowCol) {
      ctx.fillStyle = glowCol;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.15, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.24, cy - r * 0.24);
    ctx.lineTo(cx + r, cy);
    ctx.lineTo(cx + r * 0.24, cy + r * 0.24);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r * 0.24, cy + r * 0.24);
    ctx.lineTo(cx - r, cy);
    ctx.lineTo(cx - r * 0.24, cy - r * 0.24);
    ctx.closePath();
    ctx.fill();
  }

  function drawMiniFlower(x, y, petalCol, centerCol = '#fff3bf', r = 6.8, isSakura = false) {
    // 醒目大尺寸 5 瓣立體花朵（含底影、深色外輪廓、雙層花瓣高光與立體花蕊）
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.beginPath();
    ctx.arc(x + 0.9, y + 1.4, r * 1.08, 0, Math.PI * 2);
    ctx.fill();
    // 深色描邊墊底讓花朵在亮色管身上也超清楚
    ctx.fillStyle = isSakura ? '#691033' : '#1b4332';
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r * 0.56, y + Math.sin(a) * r * 0.56, r * 0.56 + 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = petalCol;
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
      const px = x + Math.cos(a) * r * 0.56;
      const py = y + Math.sin(a) * r * 0.56;
      ctx.beginPath();
      ctx.arc(px, py, r * 0.53, 0, Math.PI * 2);
      ctx.fill();
      if (isSakura) {
        // 櫻花瓣尖微凹刻痕
        ctx.fillStyle = '#8c1d48';
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * r * 1.08, y + Math.sin(a) * r * 1.08, r * 0.16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = petalCol;
      }
    }
    // 花瓣內圈亮澤
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r * 0.46 - 0.4, y + Math.sin(a) * r * 0.46 - 0.5, r * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = isSakura ? '#c9184a' : '#d9480f';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = centerCol;
    ctx.beginPath();
    ctx.arc(x - 0.3, y - 0.3, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawMiniLeaf(x, y, angle, col, veinCol, scale = 1) {
    // 尖尾雙色立體嫩葉（附深色葉緣與清晰中脈）
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.moveTo(-7.5, 1.2);
    ctx.quadraticCurveTo(-1, -5.8, 8.5, 1.2);
    ctx.quadraticCurveTo(-1, 7.8, -7.5, 1.2);
    ctx.fill();

    ctx.fillStyle = veinCol;
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.quadraticCurveTo(-1, -6.2, 8.8, 0);
    ctx.quadraticCurveTo(-1, 6.2, -8, 0);
    ctx.fill();

    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(-6.8, 0);
    ctx.quadraticCurveTo(-1, -4.8, 7.4, 0);
    ctx.quadraticCurveTo(-1, 4.8, -6.8, 0);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.beginPath();
    ctx.moveTo(-6, -0.2);
    ctx.quadraticCurveTo(-1, -4.4, 6.6, -0.2);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = veinCol;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-5.8, 0);
    ctx.lineTo(5.8, 0);
    ctx.stroke();
    ctx.restore();
  }

  function drawGlowingMushroom(x, y, r, capDark, capLight, glowCol, tilt = 0) {
    // 奇幻夜光斑點小蘑菇（含柔光暈、奶油菌柄、暗色菌褶與亮白圓斑）
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.fillStyle = glowCol;
    ctx.beginPath();
    ctx.arc(0, -r * 0.2, r * 1.65, 0, Math.PI * 2);
    ctx.fill();
    // 菌柄
    ctx.fillStyle = '#071f21';
    roundRect(ctx, -r * 0.34 - 0.8, -1, r * 0.68 + 1.6, r * 1.05 + 1.6, 2);
    ctx.fill();
    ctx.fillStyle = '#f4fce3';
    roundRect(ctx, -r * 0.28, 0, r * 0.56, r * 0.98, 1.8);
    ctx.fill();
    // 菌傘底盤與立體傘面
    ctx.fillStyle = '#061a1c';
    ctx.beginPath();
    ctx.arc(0, 1, r + 1.2, Math.PI * 1.04, -Math.PI * 0.04);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = capDark;
    ctx.beginPath();
    ctx.arc(0, 0.8, r, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = capLight;
    ctx.beginPath();
    ctx.arc(-r * 0.12, 0.5, r * 0.78, Math.PI * 1.06, -Math.PI * 0.18);
    ctx.closePath();
    ctx.fill();
    // 發光菌斑
    ctx.fillStyle = '#ffffff';
    for (const [sx, sy, sr] of [[-r * 0.42, -r * 0.32, r * 0.18], [r * 0.08, -r * 0.58, r * 0.2], [r * 0.45, -r * 0.26, r * 0.15]]) {
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(1.1, sr), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawMiniGem(x, y, r, fillCol, hiCol = '#ffffff', bezelCol = '#ffd43b') {
    // 皇家八角立體切面寶石（含金屬鑲座、明暗切面與星芒反光）
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.arc(x + 0.8, y + 1.4, r + 2.6, 0, Math.PI * 2);
    ctx.fill();
    if (bezelCol) {
      ctx.fillStyle = '#1f1300';
      ctx.beginPath();
      ctx.moveTo(x, y - r - 3);
      ctx.lineTo(x + r + 3, y);
      ctx.lineTo(x, y + r + 3);
      ctx.lineTo(x - r - 3, y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = bezelCol;
      ctx.beginPath();
      ctx.moveTo(x, y - r - 2.1);
      ctx.lineTo(x + r + 2.1, y);
      ctx.lineTo(x, y + r + 2.1);
      ctx.lineTo(x - r - 2.1, y);
      ctx.closePath();
      ctx.fill();
    }
    // 寶石本體與明暗切面
    ctx.fillStyle = fillCol;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r, y);
    ctx.lineTo(x, y + r);
    ctx.lineTo(x - r, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x, y + r);
    ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r * 0.52, y - r * 0.12);
    ctx.lineTo(x, y + r * 0.12);
    ctx.lineTo(x - r * 0.72, y - r * 0.1);
    ctx.closePath();
    ctx.fill();
    // 檯面中心切面與星芒亮點
    ctx.fillStyle = fillCol;
    ctx.fillRect(x - r * 0.32, y - r * 0.32, r * 0.64, r * 0.64);
    ctx.fillStyle = hiCol;
    ctx.fillRect(x - r * 0.44, y - r * 0.56, Math.max(2, r * 0.42), Math.max(2, r * 0.42));
  }

  function drawStarfish(cx, cy, r, col, dotCol = '#fff3bf', rot = 0.16) {
    // 飽滿五腕立體珊瑚海星（含深色描邊、腕脊亮面與珍珠顆粒）
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    const traceStar = (rad, ox = 0, oy = 0) => {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rr = i % 2 === 0 ? rad : rad * 0.46;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const px = Math.cos(a) * rr + ox;
        const py = Math.sin(a) * rr + oy;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    traceStar(r + 1.2, 1, 1.4);
    ctx.fill();
    ctx.fillStyle = '#3d1308';
    traceStar(r + 1.1);
    ctx.fill();
    ctx.fillStyle = col;
    traceStar(r);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    traceStar(r * 0.58, -0.4, -0.4);
    ctx.fill();
    // 五腕珍珠棘點
    ctx.fillStyle = dotCol;
    ctx.beginPath();
    ctx.arc(0, 0, 1.7, 0, Math.PI * 2);
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
      ctx.moveTo(Math.cos(a) * r * 0.52 + 1.1, Math.sin(a) * r * 0.52);
      ctx.arc(Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52, 1.1, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.restore();
  }

  function drawScallopShell(cx, cy, r, col, ridgeCol) {
    // 立體扇形珍珠貝殼（含深色輪廓、五道放射肋紋與底部貝耳）
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.arc(0.8, 2.2, r + 1, Math.PI * 1.06, -Math.PI * 0.06);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = ridgeCol;
    ctx.beginPath();
    ctx.arc(0, 1.5, r + 1.1, Math.PI * 1.08, -Math.PI * 0.08);
    ctx.lineTo(3.2, r * 0.72);
    ctx.lineTo(-3.2, r * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(0, 1.5, r, Math.PI * 1.07, -Math.PI * 0.07);
    ctx.lineTo(2.4, r * 0.64);
    ctx.lineTo(-2.4, r * 0.64);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ridgeCol;
    ctx.lineWidth = 1.15;
    for (const dx of [-r * 0.68, -r * 0.34, 0, r * 0.34, r * 0.68]) {
      ctx.beginPath();
      ctx.moveTo(0, r * 0.58);
      ctx.lineTo(dx, -r * 0.62);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSnowflake(cx, cy, r) {
    // 六角雙分枝冰晶雪花徽章
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(15, 56, 84, 0.35)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.65;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-r, 0);
      ctx.lineTo(r, 0);
      for (const s of [-1, 1]) {
        ctx.moveTo(s * r * 0.66, -2.8);
        ctx.lineTo(s * r * 0.4, 0);
        ctx.lineTo(s * r * 0.66, 2.8);
      }
      ctx.stroke();
      ctx.rotate(Math.PI / 3);
    }
    ctx.fillStyle = '#e3fafc';
    ctx.beginPath();
    ctx.arc(0, 0, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawHexBolt(cx, cy, r, faceCol = '#dee2e6', rimCol = '#1b1f22') {
    // 真實六角鋼釘（含底影、六角金屬切面、墊圈與一字螺槽）
    ctx.save();
    ctx.translate(cx, cy);
    const hex = (rad, ox = 0, oy = 0) => {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 - Math.PI / 6;
        const px = Math.cos(a) * rad + ox;
        const py = Math.sin(a) * rad + oy;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    hex(r + 0.9, 0.8, 1.1);
    ctx.fill();
    ctx.fillStyle = rimCol;
    hex(r + 0.9);
    ctx.fill();
    ctx.fillStyle = faceCol;
    hex(r * 0.86);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.beginPath();
    ctx.arc(-r * 0.16, -r * 0.18, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#343a40';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.42, -r * 0.2);
    ctx.lineTo(r * 0.42, r * 0.2);
    ctx.stroke();
    ctx.restore();
  }

  function drawMiniGear(cx, cy, r, angle, col, rimCol, holeCol, teeth = 8) {
    // 蒸氣龐克鏤空輻條大黃銅齒輪
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.arc(1, 1.5, r + 3.2, 0, Math.PI * 2);
    ctx.fill();
    // 外齒圈描邊 + 金屬齒
    ctx.fillStyle = '#1f1200';
    for (let i = 0; i < teeth; i++) {
      ctx.rotate((Math.PI * 2) / teeth);
      ctx.fillRect(-2.7, -r - 3.6, 5.4, r * 2 + 7.2);
    }
    ctx.fillStyle = rimCol;
    for (let i = 0; i < teeth; i++) {
      ctx.rotate((Math.PI * 2) / teeth);
      ctx.fillRect(-2.1, -r - 2.9, 4.2, r * 2 + 5.8);
    }
    ctx.fillStyle = '#1f1200';
    ctx.beginPath();
    ctx.arc(0, 0, r + 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    // 內凹鏤空槽與十字輻條
    ctx.fillStyle = holeCol;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.66, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = col;
    ctx.fillRect(-r * 0.72, -1.5, r * 1.44, 3);
    ctx.fillRect(-1.5, -r * 0.72, 3, r * 1.44);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
    ctx.stroke();
    // 軸心鉚釘
    ctx.fillStyle = '#fff3bf';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCornerCobweb(ax, ay, dirX, dirY, size, withSpider = false, phase = 0) {
    // 哥德石柱管角大型多圈銀白蜘蛛網（跨接於突出的管口與管身轉角處，極度醒目）
    ctx.save();
    ctx.strokeStyle = 'rgba(243, 236, 255, 0.82)';
    ctx.lineWidth = 1.3;
    const angles = [0.06, 0.36, 0.72, 1.12, 1.48];
    ctx.beginPath();
    for (const a of angles) {
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax + dirX * Math.cos(a) * size, ay + dirY * Math.sin(a) * size);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(225, 212, 255, 0.72)';
    ctx.lineWidth = 1.15;
    for (const ring of [0.34, 0.62, 0.9]) {
      const rr = size * ring;
      ctx.beginPath();
      for (let i = 0; i < angles.length - 1; i++) {
        const a0 = angles[i];
        const a1 = angles[i + 1];
        const x0 = ax + dirX * Math.cos(a0) * rr;
        const y0 = ay + dirY * Math.sin(a0) * rr;
        const x1 = ax + dirX * Math.cos(a1) * rr;
        const y1 = ay + dirY * Math.sin(a1) * rr;
        const am = (a0 + a1) * 0.5;
        const xm = ax + dirX * Math.cos(am) * rr * 0.82;
        const ym = ay + dirY * Math.sin(am) * rr * 0.82;
        if (i === 0) ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(xm, ym, x1, y1);
      }
      ctx.stroke();
    }
    if (withSpider) {
      const drop = 11 + Math.sin(game.time * 2.6 + phase) * 3.5;
      const sx = ax + dirX * size * 0.52;
      const sy = ay + dirY * (size * 0.42 + drop);
      ctx.strokeStyle = 'rgba(240, 235, 255, 0.65)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx, ay + dirY * size * 0.3);
      ctx.lineTo(sx, sy);
      ctx.stroke();
      ctx.fillStyle = '#120724';
      ctx.beginPath();
      ctx.arc(sx, sy, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff922b';
      ctx.fillRect(sx - 1.5, sy - 0.8, 1.1, 1.1);
      ctx.fillRect(sx + 0.5, sy - 0.8, 1.1, 1.1);
    }
    ctx.restore();
  }

  function drawLaurelBranch(cx, cy, dir) {
    // 古希臘黃金桂冠枝葉（dir = -1 左翼 / +1 右翼）
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(dir, 1);
    ctx.strokeStyle = '#8c5e00';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(4, 3);
    ctx.quadraticCurveTo(15, 5, 27, -2);
    ctx.stroke();
    ctx.strokeStyle = '#ffd43b';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    for (const [lx, ly, ang] of [[8, 1.5, -0.52], [15, 1, -0.4], [22, -0.8, -0.28], [11, 5.2, 0.48], [18.5, 4.2, 0.38]]) {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(ang);
      ctx.fillStyle = '#7a5200';
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.8, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.ellipse(0, -0.35, 4.9, 2.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // 管身主題立體浮雕裝飾（自動裁切在管身內部，並搭配 drawPipeExteriorDecor 延伸外輪廓）
  function drawShaftDecor(p, x, y, w, h, style, isTop) {
    if (h < 14) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 2.5, y, w - 5, h);
    ctx.clip();

    if (style === 'day' || style === 'sakura') {
      // 粗壯立體雙股纏繞花藤、捲鬚、對生嫩葉與大朵五瓣粉黃花／櫻花
      const isSak = style === 'sakura';
      const vineShadow = isSak ? '#4a0a23' : '#082910';
      const vineMain = isSak ? '#7d193f' : '#185c26';
      const vineHi = isSak ? '#ff85a8' : '#74e38a';
      const leafCol = isSak ? '#ffd6e4' : '#94f2a2';
      const veinCol = isSak ? '#9e1c4e' : '#134f20';
      const flwA = isSak ? '#fff0f6' : '#ff6b9d';
      const flwB = isSak ? '#ff85a9' : '#ffd43b';

      if (isSak) {
        // 粉晶斜向晶透折射光帶
        ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        for (let yy = y - 20; yy < y + h + 20; yy += 48) {
          ctx.beginPath();
          ctx.moveTo(x, yy + 22);
          ctx.lineTo(x + w, yy - 4);
          ctx.lineTo(x + w, yy + 9);
          ctx.lineTo(x, yy + 35);
          ctx.closePath();
          ctx.fill();
        }
      }

      // 副藤蔓與小捲鬚
      ctx.strokeStyle = isSak ? 'rgba(255, 209, 224, 0.58)' : 'rgba(163, 247, 181, 0.52)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let yy = y - 8; yy <= y + h + 8; yy += 7) {
        const vx2 = x + w * 0.5 - Math.sin((yy + p.decoSeed) * 0.052 + 0.85) * (w * 0.3);
        if (yy === y - 8) ctx.moveTo(vx2, yy);
        else ctx.lineTo(vx2, yy);
      }
      ctx.stroke();

      // 主藤蔓（深色立體底影 + 藤莖 + 受光亮邊）
      const traceVine = (dx, dy) => {
        ctx.beginPath();
        for (let yy = y - 8; yy <= y + h + 8; yy += 6) {
          const vx = x + w * 0.5 + Math.sin((yy + p.decoSeed) * 0.052) * (w * 0.32) + dx;
          if (yy === y - 8) ctx.moveTo(vx, yy + dy);
          else ctx.lineTo(vx, yy + dy);
        }
      };
      ctx.lineCap = 'round';
      ctx.strokeStyle = vineShadow;
      ctx.lineWidth = 6.2;
      traceVine(1, 1.4);
      ctx.stroke();
      ctx.strokeStyle = vineMain;
      ctx.lineWidth = 4.2;
      traceVine(0, 0);
      ctx.stroke();
      ctx.strokeStyle = vineHi;
      ctx.lineWidth = 1.4;
      traceVine(-0.8, -0.5);
      ctx.stroke();

      // 沿藤蔓綻放的大朵五瓣繁花、雙向嫩葉與含苞小花蕾
      for (let yy = y + 18, idx = 0; yy < y + h - 10; yy += 30, idx++) {
        const vx = x + w * 0.5 + Math.sin((yy + p.decoSeed) * 0.052) * (w * 0.32);
        const side = Math.cos((yy + p.decoSeed) * 0.052) >= 0 ? 1 : -1;
        drawMiniLeaf(vx + side * 9.5, yy - 6, side * -0.45, leafCol, veinCol, 1.05);
        drawMiniLeaf(vx - side * 8.5, yy + 7, side * 0.55 + Math.PI, leafCol, veinCol, 0.96);
        drawMiniFlower(vx, yy, (idx + p.decoSeed) % 2 === 0 ? flwA : flwB, '#fff3bf', 7.1, isSak);
        // 副藤上的小花苞
        const bx = x + w * 0.5 - Math.sin((yy + 14 + p.decoSeed) * 0.052 + 0.85) * (w * 0.28);
        if (yy + 15 < y + h - 8) {
          ctx.fillStyle = veinCol;
          ctx.beginPath();
          ctx.arc(bx, yy + 14, 3.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = (idx + 1) % 2 === 0 ? flwA : flwB;
          ctx.beginPath();
          ctx.arc(bx, yy + 13.5, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (style === 'night') {
      // 盤繞古樹黑根、發光青綠靈脈、雙色斑點夜光蘑菇群與漂浮螢光孢子
      ctx.strokeStyle = 'rgba(6, 26, 28, 0.85)';
      ctx.lineWidth = 5.4;
      ctx.beginPath();
      for (let yy = y - 6; yy <= y + h + 6; yy += 8) {
        const vx = x + w * 0.5 + Math.cos((yy + p.decoSeed) * 0.05) * (w * 0.31);
        if (yy === y - 6) ctx.moveTo(vx, yy);
        else ctx.lineTo(vx, yy);
      }
      ctx.stroke();
      ctx.strokeStyle = '#38d9a9';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = '#c3fae8';
      ctx.lineWidth = 0.8;
      ctx.stroke();

      for (let yy = y + 22, idx = 0; yy < y + h - 12; yy += 34, idx++) {
        const rightSide = (idx + p.decoSeed) % 2 === 1;
        const mx = rightSide ? x + w - 21 : x + 21;
        const isViolet = idx % 3 === 1;
        drawGlowingMushroom(
          mx,
          yy,
          8.4,
          isViolet ? '#ae3ec9' : '#0ca678',
          isViolet ? '#e599f7' : '#63e6be',
          isViolet ? 'rgba(218, 119, 242, 0.3)' : 'rgba(99, 230, 190, 0.32)',
          rightSide ? -0.12 : 0.12
        );
        drawGlowingMushroom(
          mx + (rightSide ? -10 : 10),
          yy + 4,
          5.2,
          '#12b886',
          '#96f2d7',
          'rgba(99, 230, 190, 0.22)',
          rightSide ? -0.22 : 0.22
        );
        // 漂浮發光孢子光珠
        const sx = x + w * 0.5 + (rightSide ? -12 : 12);
        ctx.fillStyle = 'rgba(99, 230, 190, 0.32)';
        ctx.beginPath();
        ctx.arc(sx, yy - 10, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e6fcf5';
        ctx.beginPath();
        ctx.arc(sx, yy - 10, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (style === 'city') {
      // 重裝賽博裝甲凹槽、高亮度青／粉雙色寬版霓虹燈軌、金青 PCB 電路晶片與動態閃爍指示燈
      for (let yy = y + 20; yy < y + h - 10; yy += 36) {
        ctx.fillStyle = 'rgba(5, 3, 18, 0.72)';
        ctx.fillRect(x + 4, yy, w - 8, 4);
        ctx.fillStyle = 'rgba(145, 167, 255, 0.25)';
        ctx.fillRect(x + 4, yy + 4, w - 8, 1.4);
      }
      // 左側青色賽博 LED 燈槽（深色燈匣 + 霓虹光暈 + 青光管 + 白熱光芯）
      ctx.fillStyle = '#07051a';
      ctx.fillRect(x + 6, y, 10, h);
      ctx.fillStyle = 'rgba(34, 211, 238, 0.32)';
      ctx.fillRect(x + 4, y, 14, h);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(x + 8, y, 6, h);
      ctx.fillStyle = '#e0fbfc';
      ctx.fillRect(x + 10, y, 2, h);

      // 右側桃粉賽博 LED 燈槽
      ctx.fillStyle = '#07051a';
      ctx.fillRect(x + w - 16, y, 10, h);
      ctx.fillStyle = 'rgba(255, 79, 216, 0.32)';
      ctx.fillRect(x + w - 18, y, 14, h);
      ctx.fillStyle = '#ff4fd8';
      ctx.fillRect(x + w - 14, y, 6, h);
      ctx.fillStyle = '#ffe3fa';
      ctx.fillRect(x + w - 12, y, 2, h);

      // 中央 45° 電路走線、IC 晶片模組與動態閃爍指示燈
      const blinkStep = Math.floor(game.time * 6 + p.phase);
      for (let yy = y + 8, idx = 0; yy < y + h - 22; yy += 36, idx++) {
        ctx.strokeStyle = idx % 2 === 0 ? '#4de8ff' : '#ffd43b';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(x + 16, yy + 6);
        ctx.lineTo(x + 26, yy + 6);
        ctx.lineTo(x + 32, yy + 12);
        ctx.lineTo(x + w - 22, yy + 12);
        ctx.stroke();

        // IC 晶片與閃爍指示燈座
        const icX = Math.round(x + w * 0.5 - 8);
        ctx.fillStyle = '#08061c';
        roundRect(ctx, icX, yy + 15, 16, 11, 2.5);
        ctx.fill();
        ctx.strokeStyle = 'rgba(145, 167, 255, 0.55)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
        const on = (blinkStep + idx) % 2 === 0;
        const ledCol = idx % 3 === 0 ? '#38f8b2' : idx % 3 === 1 ? '#ff4fd8' : '#ffd43b';
        ctx.fillStyle = on ? ledCol : 'rgba(255, 255, 255, 0.2)';
        ctx.beginPath();
        ctx.arc(icX + 5, yy + 20.5, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = !on ? '#22d3ee' : '#ffffff';
        ctx.beginPath();
        ctx.arc(icX + 11, yy + 20.5, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (style === 'space') {
      // 星際重裝艙壁裝甲接縫、六角鉚釘、橘白航太識別條與大型八角電漿藍能量視窗
      for (let yy = y + 32; yy < y + h - 6; yy += 42) {
        // 交錯裝甲咬合接縫
        ctx.fillStyle = '#090d1f';
        ctx.fillRect(x + 3, yy, w - 6, 4.5);
        ctx.fillRect(x + w * 0.5 - 10, yy - 3, 20, 4);
        ctx.fillStyle = 'rgba(219, 228, 255, 0.36)';
        ctx.fillRect(x + 4, yy + 4.5, w - 8, 1.6);
        // 橘白航太塗裝識別色帶
        ctx.fillStyle = '#ff922b';
        ctx.fillRect(x + 6, yy - 5, 10, 3);
        ctx.fillStyle = '#f8f9fa';
        ctx.fillRect(x + w - 16, yy - 5, 10, 3);
      }
      for (let yy = y + 6, idx = 0; yy < y + h - 28; yy += 42, idx++) {
        const wx = Math.round(x + w * 0.5 - 15);
        const wy = yy;
        const ww = 30;
        const wh = 22;
        // 八角裝甲金屬窗框
        const oct = (pad) => {
          const c = 5;
          ctx.beginPath();
          ctx.moveTo(wx + c - pad, wy - pad);
          ctx.lineTo(wx + ww - c + pad, wy - pad);
          ctx.lineTo(wx + ww + pad, wy + c - pad);
          ctx.lineTo(wx + ww + pad, wy + wh - c + pad);
          ctx.lineTo(wx + ww - c + pad, wy + wh + pad);
          ctx.lineTo(wx + c - pad, wy + wh + pad);
          ctx.lineTo(wx - pad, wy + wh - c + pad);
          ctx.lineTo(wx - pad, wy + c - pad);
          ctx.closePath();
        };
        ctx.fillStyle = '#0a0e24';
        oct(2);
        ctx.fill();
        ctx.fillStyle = '#5c6f9e';
        oct(0.6);
        ctx.fill();
        ctx.fillStyle = '#0b7285';
        oct(-2.4);
        ctx.fill();
        // 電漿藍能量核心與動態電弧光束
        const pulse = 0.72 + 0.28 * Math.sin(game.time * 7 + p.phase + idx);
        ctx.fillStyle = `rgba(34, 211, 238, ${pulse})`;
        oct(-4.2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(wx + 7, wy + wh * 0.52);
        ctx.lineTo(wx + ww * 0.45, wy + wh * 0.34 + Math.sin(game.time * 12 + idx) * 2.5);
        ctx.lineTo(wx + ww - 7, wy + wh * 0.52);
        ctx.stroke();
        // 斜向強化玻璃反光與兩側艙壁螺釘
        ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
        ctx.beginPath();
        ctx.moveTo(wx + 6, wy + 3);
        ctx.lineTo(wx + 13, wy + 3);
        ctx.lineTo(wx + 7, wy + 13);
        ctx.lineTo(wx + 4, wy + 13);
        ctx.closePath();
        ctx.fill();
        drawHexBolt(x + 11, wy + wh * 0.5, 3.2, '#ced4da', '#10162e');
        drawHexBolt(x + w - 11, wy + wh * 0.5, 3.2, '#ced4da', '#10162e');
      }
    } else if (style === 'sunset') {
      // 珊瑚縱向自然紋理 + 雙脊黃金竹節環、深棕十字藤編綁繩、大尺寸立體海星與珍珠扇貝
      ctx.fillStyle = 'rgba(255, 240, 200, 0.12)';
      for (const gx of [17, 32, 48, 60]) ctx.fillRect(x + gx, y, 2, h);

      let idx = 0;
      for (let yy = y + 20; yy < y + h - 8; yy += 40, idx++) {
        // 雙脊立體黃金竹節環
        ctx.fillStyle = '#4a1507';
        ctx.fillRect(x + 2, yy - 2, w - 4, 13);
        ctx.fillStyle = '#f59f00';
        ctx.fillRect(x + 2, yy - 0.5, w - 4, 4.5);
        ctx.fillRect(x + 2, yy + 5, w - 4, 4.5);
        ctx.fillStyle = '#fff3bf';
        ctx.fillRect(x + 6, yy + 0.5, w * 0.48, 2);
        ctx.fillRect(x + 6, yy + 6, w * 0.48, 2);
        // 十字交叉深棕藤繩結
        ctx.strokeStyle = '#5c1908';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let lx = x + 11; lx < x + w - 13; lx += 15) {
          ctx.moveTo(lx, yy - 1);
          ctx.lineTo(lx + 7, yy + 9.5);
          ctx.moveTo(lx + 7, yy - 1);
          ctx.lineTo(lx, yy + 9.5);
        }
        ctx.stroke();

        // 節間醒目立體海星與珍珠扇貝
        if (yy + 27 < y + h - 5) {
          if ((idx + p.decoSeed) % 2 === 0) {
            drawStarfish(x + w * 0.56, yy + 24, 8.8, '#38d9ff', '#fff9db', 0.22);
            drawScallopShell(x + 19, yy + 26, 5.6, '#fff3bf', '#c92a2a');
          } else {
            drawScallopShell(x + w * 0.44, yy + 24, 7.6, '#fff3bf', '#d9480f');
            drawStarfish(x + w - 19, yy + 25, 6.8, '#ffd43b', '#ffffff', -0.25);
          }
        }
      }
    } else if (style === 'desert') {
      // 古埃及砂岩巨石磚縫、青金石綠松石金邊寶石橫帶與大型荷魯斯之眼／生命之符聖書體浮雕
      ctx.fillStyle = 'rgba(74, 40, 5, 0.28)';
      for (let sy = y + 26; sy < y + h; sy += 26) ctx.fillRect(x + 3, sy, w - 6, 1.5);

      let idx = 0;
      for (let yy = y + 14; yy < y + h - 12; yy += 52, idx++) {
        // 華麗青金石金邊橫帶
        ctx.fillStyle = '#3b1e04';
        ctx.fillRect(x + 2, yy - 3, w - 4, 17);
        ctx.fillStyle = '#ffd43b';
        ctx.fillRect(x + 2, yy - 1.8, w - 4, 3);
        ctx.fillRect(x + 2, yy + 9.8, w - 4, 3);
        ctx.fillStyle = '#184e87';
        ctx.fillRect(x + 2, yy + 1.2, w - 4, 8.6);
        // 綠松石、紅玉髓與黃金菱塊鑲嵌
        for (let bx = x + 6, bi = 0; bx < x + w - 10; bx += 11, bi++) {
          ctx.fillStyle = bi % 3 === 0 ? '#2ec4b6' : bi % 3 === 1 ? '#ff6b35' : '#ffe066';
          ctx.fillRect(bx, yy + 3, 7, 5);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
          ctx.fillRect(bx + 1, yy + 3.5, 3, 1.8);
        }

        // 大型王室橢圓聖書體護符碑框（交替刻畫荷魯斯之眼與生命之符 Ankh）
        if (yy + 44 < y + h - 4) {
          const cx = Math.round(x + w * 0.5);
          const cy = yy + 32;
          ctx.fillStyle = 'rgba(66, 34, 4, 0.55)';
          roundRect(ctx, cx - 17, cy - 14, 34, 28, 9);
          ctx.fill();
          ctx.strokeStyle = '#ffe066';
          ctx.lineWidth = 2;
          ctx.stroke();

          if ((idx + p.decoSeed) % 2 === 0) {
            // 聖書體：生命之符 Ankh + 兩側權杖刻紋
            ctx.strokeStyle = '#fff3bf';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.ellipse(cx, cy - 5.5, 3.6, 4.5, 0, 0, Math.PI * 2);
            ctx.moveTo(cx - 6.5, cy);
            ctx.lineTo(cx + 6.5, cy);
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx, cy + 9.5);
            ctx.stroke();
            ctx.fillStyle = '#2ec4b6';
            ctx.fillRect(cx - 12, cy - 7, 2.4, 15);
            ctx.fillRect(cx + 9.6, cy - 7, 2.4, 15);
          } else {
            // 聖書體：黃金荷魯斯之眼（Eye of Horus）
            ctx.strokeStyle = '#fff3bf';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(cx - 11, cy - 1);
            ctx.quadraticCurveTo(cx, cy - 9, cx + 11, cy - 1);
            ctx.quadraticCurveTo(cx, cy + 5, cx - 11, cy - 1);
            ctx.moveTo(cx - 10, cy - 5);
            ctx.quadraticCurveTo(cx, cy - 11, cx + 11, cy - 5);
            ctx.moveTo(cx + 2, cy + 2);
            ctx.quadraticCurveTo(cx + 5, cy + 9, cx + 9, cy + 7);
            ctx.moveTo(cx - 2, cy + 2);
            ctx.lineTo(cx - 4, cy + 9);
            ctx.stroke();
            ctx.fillStyle = '#2ec4b6';
            ctx.beginPath();
            ctx.arc(cx, cy - 1.5, 3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    } else if (style === 'snow') {
      // 立體冰川鑽石切面折射光帶、晶裂亮線與大尺寸六角雪花結晶
      for (let yy = y - 10; yy < y + h + 20; yy += 40) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
        ctx.beginPath();
        ctx.moveTo(x + 3, yy + 22);
        ctx.lineTo(x + w * 0.54, yy + 2);
        ctx.lineTo(x + w - 3, yy + 16);
        ctx.lineTo(x + w * 0.46, yy + 34);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(x + 5, yy + 21);
        ctx.lineTo(x + w * 0.54, yy + 2);
        ctx.lineTo(x + w - 5, yy + 15);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(227, 250, 252, 0.52)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x + 8, yy + 32);
        ctx.lineTo(x + w - 8, yy + 10);
        ctx.stroke();
      }
      for (let yy = y + 22; yy < y + h - 14; yy += 42) {
        drawSnowflake(x + w * 0.52, yy, 8.2);
        drawSparkleStar(x + 17, yy - 11, 3.8, '#ffffff');
      }
    } else if (style === 'graveyard') {
      // 深邃哥德立體石磚倒角磚縫、風化裂痕與脈動發光橘色神秘符文碑
      let row = 0;
      for (let yy = y + 20; yy < y + h + 20; yy += 22, row++) {
        ctx.fillStyle = 'rgba(8, 2, 18, 0.76)';
        ctx.fillRect(x + 3, yy, w - 6, 3.2);
        ctx.fillStyle = 'rgba(224, 198, 255, 0.3)';
        ctx.fillRect(x + 4, yy + 3.2, w - 8, 1.8);
        const jx = x + (row % 2 === 0 ? 23 : 47);
        ctx.fillStyle = 'rgba(8, 2, 18, 0.72)';
        ctx.fillRect(jx, yy - 22, 3, 22);
        ctx.fillStyle = 'rgba(224, 198, 255, 0.24)';
        ctx.fillRect(jx + 3, yy - 20, 1.6, 18);
      }
      // 發光橘色符文石龕
      const runePulse = 0.78 + 0.22 * Math.sin(game.time * 5 + p.phase);
      for (let yy = y + 24, idx = 0; yy < y + h - 18; yy += 46, idx++) {
        const cx = x + w * 0.5;
        ctx.fillStyle = `rgba(255, 136, 0, ${0.32 * runePulse})`;
        ctx.beginPath();
        ctx.arc(cx, yy, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#180a2e';
        roundRect(ctx, cx - 10, yy - 12, 20, 24, 5);
        ctx.fill();
        ctx.strokeStyle = '#ff922b';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // 雙層橘金神秘古符文刻線
        ctx.strokeStyle = '#ff6b00';
        ctx.lineWidth = 3.6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        if (idx % 2 === 0) {
          ctx.moveTo(cx, yy - 8);
          ctx.lineTo(cx + 6, yy - 2);
          ctx.lineTo(cx, yy + 4);
          ctx.lineTo(cx - 6, yy - 2);
          ctx.closePath();
          ctx.moveTo(cx - 5, yy + 3);
          ctx.lineTo(cx - 6, yy + 8);
          ctx.moveTo(cx + 5, yy + 3);
          ctx.lineTo(cx + 6, yy + 8);
        } else {
          ctx.moveTo(cx, yy - 8);
          ctx.lineTo(cx, yy + 8);
          ctx.moveTo(cx - 6, yy - 5);
          ctx.lineTo(cx, yy - 1);
          ctx.lineTo(cx + 6, yy - 5);
          ctx.moveTo(cx - 5, yy + 4);
          ctx.lineTo(cx + 5, yy - 2);
        }
        ctx.stroke();
        ctx.strokeStyle = '#fff3bf';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    } else if (style === 'volcano') {
      // 熾熱脈動分岔岩漿裂脈、火光散溢與赤金鍛鐵鉚釘箍環
      const heat = 0.82 + 0.18 * Math.sin(game.time * 5.5 + p.phase);
      for (let yy = y + 6, idx = 0; yy < y + h - 8; yy += 36, idx++) {
        const flip = idx % 2 === 0 ? 1 : -1;
        const traceCrack = () => {
          ctx.beginPath();
          ctx.moveTo(x + (flip > 0 ? 6 : w - 6), yy);
          ctx.lineTo(x + w * 0.36, yy + 10);
          ctx.lineTo(x + w * 0.62, yy + 7);
          ctx.lineTo(x + (flip > 0 ? w - 6 : 6), yy + 19);
          ctx.moveTo(x + w * 0.36, yy + 10);
          ctx.lineTo(x + w * 0.24, yy + 24);
          ctx.moveTo(x + w * 0.62, yy + 7);
          ctx.lineTo(x + w * 0.74, yy - 3);
        };
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = `rgba(255, 69, 0, ${0.34 * heat})`;
        ctx.lineWidth = 10;
        traceCrack();
        ctx.stroke();
        ctx.strokeStyle = '#120305';
        ctx.lineWidth = 6.5;
        traceCrack();
        ctx.stroke();
        ctx.strokeStyle = '#ff4800';
        ctx.lineWidth = 4.2;
        traceCrack();
        ctx.stroke();
        ctx.strokeStyle = '#ffd43b';
        ctx.lineWidth = 2;
        traceCrack();
        ctx.stroke();
        ctx.strokeStyle = '#fff9db';
        ctx.lineWidth = 0.9;
        traceCrack();
        ctx.stroke();
      }
      // 赤金鍛鐵箍環（內圈本體；外側凸耳於 drawPipeExteriorDecor 延伸）
      for (let yy = y + 28; yy < y + h - 14; yy += 54) {
        ctx.fillStyle = '#140608';
        ctx.fillRect(x + 2, yy - 1.5, w - 4, 13);
        ctx.fillStyle = '#d9480f';
        ctx.fillRect(x + 2, yy, w - 4, 2.5);
        ctx.fillRect(x + 2, yy + 7.5, w - 4, 2.5);
        ctx.fillStyle = '#2b1216';
        ctx.fillRect(x + 2, yy + 2.5, w - 4, 5);
        ctx.fillStyle = '#ffd43b';
        ctx.fillRect(x + 6, yy + 0.5, w * 0.44, 1.4);
        ctx.fillRect(x + 6, yy + 8, w * 0.44, 1.4);
        for (const rx of [x + 12, x + w * 0.5, x + w - 12]) {
          drawHexBolt(rx, yy + 5, 3, '#ffd43b', '#140608');
        }
      }
    } else if (style === 'sky') {
      // 古希臘神殿深雕半圓凹槽柱紋（左暗右亮立體陰影 + 圓拱收邊）與黃金桂冠浮雕頸環
      const fTop = isTop ? y + 4 : y + 16;
      const fBot = isTop ? y + h - 16 : y + h - 4;
      if (fBot > fTop + 8) {
        for (const gx of [9, 20.5, 32, 43.5, 55]) {
          const fw = 7.5;
          ctx.fillStyle = 'rgba(74, 102, 138, 0.52)';
          roundRect(ctx, x + gx, fTop, fw, fBot - fTop, 3.6);
          ctx.fill();
          ctx.fillStyle = 'rgba(218, 234, 250, 0.82)';
          roundRect(ctx, x + gx + 2.4, fTop + 1.5, fw - 2.8, Math.max(2, fBot - fTop - 3), 2.5);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x + gx + fw - 1.6, fTop + 2.5, 1.6, Math.max(0, fBot - fTop - 5));
        }
      }
      // 黃金回紋飾帶頸環 + 長柱中段黃金天藍寶石束環
      if (h > 24) {
        const gy = isTop ? y + h - 13 : y + 4;
        ctx.fillStyle = '#7a5200';
        ctx.fillRect(x + 2, gy - 1.5, w - 4, 10);
        ctx.fillStyle = '#ffd43b';
        ctx.fillRect(x + 2, gy, w - 4, 7);
        ctx.fillStyle = '#fff9db';
        ctx.fillRect(x + 5, gy + 1, w - 10, 2);
        ctx.fillStyle = '#9c6b00';
        for (let lx = x + 7; lx < x + w - 9; lx += 9) ctx.fillRect(lx, gy + 3, 5, 2.5);
      }
      if (h > 110) {
        const my = Math.round(y + h * 0.5);
        ctx.fillStyle = '#7a5200';
        ctx.fillRect(x + 2, my - 4.5, w - 4, 9);
        ctx.fillStyle = '#ffd43b';
        ctx.fillRect(x + 2, my - 3, w - 4, 6);
        drawMiniGem(x + w * 0.5, my, 5.2, '#22d3ee', '#ffffff', '#fff9db');
      }
    } else if (style === 'amethyst' || style === 'crystal') {
      // 大切面立體紫水晶／奧術冰晶稜鏡網格、璀璨八芒星芒與鑲嵌寶石
      const isAm = style === 'amethyst';
      for (let yy = y + 4, idx = 0; yy < y + h - 6; yy += 36, idx++) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.beginPath();
        ctx.moveTo(x + 5, yy);
        ctx.lineTo(x + w * 0.5, yy + 18);
        ctx.lineTo(x + 5, yy + 36);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = isAm ? 'rgba(255, 175, 240, 0.25)' : 'rgba(116, 242, 255, 0.26)';
        ctx.beginPath();
        ctx.moveTo(x + w - 5, yy);
        ctx.lineTo(x + w * 0.5, yy + 18);
        ctx.lineTo(x + w - 5, yy + 36);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = isAm ? 'rgba(255, 236, 179, 0.72)' : 'rgba(227, 250, 252, 0.75)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(x + 5, yy);
        ctx.lineTo(x + w * 0.5, yy + 18);
        ctx.lineTo(x + w - 5, yy);
        ctx.moveTo(x + 5, yy + 36);
        ctx.lineTo(x + w * 0.5, yy + 18);
        ctx.lineTo(x + w - 5, yy + 36);
        ctx.stroke();

        if (isAm) {
          // 紫水晶專屬黃金八芒星斜射光芒
          const gx = x + w * 0.5;
          const gy = yy + 18;
          ctx.strokeStyle = 'rgba(255, 224, 102, 0.75)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(gx - 11, gy - 11);
          ctx.lineTo(gx + 11, gy + 11);
          ctx.moveTo(gx + 11, gy - 11);
          ctx.lineTo(gx - 11, gy + 11);
          ctx.stroke();
        }

        drawMiniGem(
          x + w * 0.5,
          yy + 18,
          6.4,
          isAm ? (idx % 2 === 0 ? '#e599f7' : '#ff6b9d') : '#4de8ff',
          '#ffffff',
          isAm ? '#ffd43b' : '#e3fafc'
        );
        drawSparkleStar(
          x + (idx % 2 === 0 ? 17 : w - 17),
          yy + 9,
          5.6,
          '#ffffff',
          isAm ? 'rgba(255, 212, 59, 0.36)' : 'rgba(116, 242, 255, 0.38)'
        );
      }
    } else if (style === 'gold' || style === 'royal') {
      // 皇室巴洛克菱格金紋雕花、流光金屬斜帶與大型紅／藍／綠皇家寶石箍帶
      const isGold = style === 'gold';
      // 鏡面金屬斜向流光
      ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
      for (let yy = y - 24; yy < y + h + 24; yy += 54) {
        ctx.beginPath();
        ctx.moveTo(x + 3, yy + 22);
        ctx.lineTo(x + w - 3, yy - 6);
        ctx.lineTo(x + w - 3, yy + 7);
        ctx.lineTo(x + 3, yy + 35);
        ctx.closePath();
        ctx.fill();
      }
      // 皇家巴洛克雙線菱格金雕花紋
      ctx.strokeStyle = isGold ? 'rgba(120, 53, 15, 0.45)' : 'rgba(255, 218, 106, 0.62)';
      ctx.lineWidth = 1.8;
      for (let yy = y + 4; yy < y + h - 8; yy += 42) {
        ctx.beginPath();
        ctx.moveTo(x + 10, yy + 13);
        ctx.lineTo(x + w * 0.5, yy + 2);
        ctx.lineTo(x + w - 10, yy + 13);
        ctx.lineTo(x + w * 0.5, yy + 24);
        ctx.closePath();
        ctx.stroke();
        // 渦卷金葉點綴
        ctx.fillStyle = isGold ? '#fff9db' : '#ffd43b';
        ctx.beginPath();
        ctx.arc(x + 14, yy + 13, 2.2, 0, Math.PI * 2);
        ctx.arc(x + w - 14, yy + 13, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      // 寶石鑲嵌金箍帶
      const gems = ['#ff2a5f', '#22d3ee', '#40c057'];
      for (let yy = y + 26, idx = 0; yy < y + h - 14; yy += 42, idx++) {
        ctx.fillStyle = isGold ? '#78350f' : '#032b1e';
        ctx.fillRect(x + 3, yy - 2, w - 6, 10);
        ctx.fillStyle = isGold ? '#fff3bf' : '#ffd43b';
        ctx.fillRect(x + 3, yy - 0.5, w - 6, 7);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x + 6, yy + 0.8, w * 0.45, 2);
        drawMiniGem(x + w * 0.5, yy + 3, 6.8, gems[idx % gems.length], '#ffffff', isGold ? '#fff9db' : '#ffd43b');
      }
    } else if (style === 'ring') {
      // 霓虹星門三色電漿導光線圈與能量核心節點
      ctx.fillStyle = 'rgba(77, 232, 255, 0.25)';
      ctx.fillRect(x + 9, y, 4, h);
      ctx.fillRect(x + w - 13, y, 4, h);
      const cols = ['#ff5ec8', '#ffd43b', '#4de8ff'];
      for (let yy = y + 18, i = 0; yy < y + h - 10; yy += 32, i++) {
        const c = cols[i % cols.length];
        ctx.fillStyle = '#080d2e';
        ctx.fillRect(x + 3, yy - 2, w - 6, 9.5);
        ctx.fillStyle = c;
        ctx.fillRect(x + 3, yy, w - 6, 5.5);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x + 8, yy + 1.4, w * 0.45, 2);
        drawMiniGem(x + w * 0.5, yy + 2.8, 5.2, '#fff9db', '#ffffff', c);
      }
    } else if (style === 'moving') {
      // 蒸氣龐克雙側黃銅液壓活塞桿、紅銅扣環與裝甲鉚縫
      for (const rx of [x + 6, x + w - 13]) {
        ctx.fillStyle = '#032b1f';
        ctx.fillRect(rx, y, 7, h);
        ctx.fillStyle = '#f59f00';
        ctx.fillRect(rx + 1, y, 5, h);
        ctx.fillStyle = '#fff3bf';
        ctx.fillRect(rx + 2, y, 2, h);
      }
      for (let yy = y + 20; yy < y + h - 8; yy += 30) {
        ctx.fillStyle = 'rgba(2, 26, 19, 0.55)';
        ctx.fillRect(x + 13, yy, w - 26, 3.5);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
        ctx.fillRect(x + 13, yy + 3.5, w - 26, 1.5);
        // 活塞紅銅套環
        ctx.fillStyle = '#d9480f';
        ctx.fillRect(x + 5, yy - 2, 9, 7);
        ctx.fillRect(x + w - 14, yy - 2, 9, 7);
      }
    } else if (style === 'spike') {
      // 重裝鋼鐵交叉防爆桁架（立體雙層鋼樑）與大尺寸六角鋼釘列
      for (let yy = y + 6; yy < y + h - 24; yy += 34) {
        ctx.strokeStyle = '#1b1f22';
        ctx.lineWidth = 5.2;
        ctx.beginPath();
        ctx.moveTo(x + 14, yy + 4);
        ctx.lineTo(x + w - 14, yy + 26);
        ctx.moveTo(x + w - 14, yy + 4);
        ctx.lineTo(x + 14, yy + 26);
        ctx.stroke();
        ctx.strokeStyle = '#ced4da';
        ctx.lineWidth = 2.4;
        ctx.stroke();

        // 重裝甲橫向接縫
        ctx.fillStyle = '#1b1f22';
        ctx.fillRect(x + 3, yy + 29, w - 6, 3.5);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.fillRect(x + 4, yy + 32.5, w - 8, 1.5);
        drawHexBolt(x + w * 0.5, yy + 15, 3.8, '#f1f3f5', '#1b1f22');
      }
      for (let yy = y + 14; yy < y + h - 8; yy += 22) {
        drawHexBolt(x + 9.5, yy, 3.8, '#e9ecef', '#1b1f22');
        drawHexBolt(x + w - 9.5, yy, 3.8, '#e9ecef', '#1b1f22');
      }
    } else if (style === 'xmas') {
      // 聖誕拐杖糖斜紋緞帶 ＋ 松針冬青葉與紅莓果串
      ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
      for (let sy = y - w; sy < y + h + w; sy += 34) {
        ctx.beginPath();
        ctx.moveTo(x, sy);
        ctx.lineTo(x + w, sy + w * 0.55);
        ctx.lineTo(x + w, sy + w * 0.55 + 12);
        ctx.lineTo(x, sy + 12);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffd43b';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x, sy + 13.5);
        ctx.lineTo(x + w, sy + w * 0.55 + 13.5);
        ctx.stroke();
      }
      for (let yy = y + 26; yy < y + h - 18; yy += 54) {
        drawMiniLeaf(x + w * 0.5 - 7, yy, -0.55, '#2b8a3e', '#0b3d18', 1.05);
        drawMiniLeaf(x + w * 0.5 + 7, yy, 0.55, '#2f9e44', '#0b3d18', 1.05);
        for (const [bx, by] of [[-2.5, 1], [2.5, 1], [0, -3]]) {
          ctx.fillStyle = '#ff2a5f';
          ctx.beginPath();
          ctx.arc(x + w * 0.5 + bx, yy + by, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (style === 'lunar') {
      // 宮廷朱紅雕金祥雲箍環 ＋ 菱形紅底金「福」字牌浮雕
      for (let yy = y + 24; yy < y + h - 16; yy += 52) {
        ctx.fillStyle = '#5c080c';
        ctx.fillRect(x + 3, yy - 5, w - 6, 10);
        ctx.fillStyle = '#ffd43b';
        ctx.fillRect(x + 3, yy - 3.5, w - 6, 7);
        ctx.fillStyle = '#fff3bf';
        ctx.fillRect(x + 8, yy - 2, w - 16, 2);
        // 菱形春聯金福徽章
        ctx.save();
        ctx.translate(x + w * 0.5, yy + 22);
        if (yy + 32 < y + h) {
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = '#ffd43b';
          ctx.fillRect(-10, -10, 20, 20);
          ctx.fillStyle = '#c92a2a';
          ctx.fillRect(-7.5, -7.5, 15, 15);
          ctx.fillStyle = '#ffe066';
          ctx.fillRect(-3.5, -3.5, 7, 7);
        }
        ctx.restore();
      }
    } else if (style === 'candy') {
      // 酥脆威化餅乾夾心橫帶 ＋ 繽紛軟糖寶石與彩色糖珠（Sprinkles）
      const spCols = ['#ffd43b', '#4cc9f0', '#ffffff', '#80ed99', '#c77dff'];
      for (let yy = y + 20, idx = 0; yy < y + h - 14; yy += 44, idx++) {
        ctx.fillStyle = '#e09f5a';
        ctx.fillRect(x + 3, yy, w - 6, 11);
        ctx.fillStyle = '#fff5f8';
        ctx.fillRect(x + 3, yy + 3.5, w - 6, 4);
        drawMiniGem(x + w * 0.5, yy + 5.5, 5.8, idx % 2 === 0 ? '#4cc9f0' : '#ffd43b', '#ffffff', '#fff0f6');
        for (let s = 0; s < 4; s++) {
          ctx.fillStyle = spCols[(idx + s) % spCols.length];
          roundRect(ctx, x + 12 + s * 14, yy + 22, 6, 2.8, 1.4);
          ctx.fill();
        }
      }
    } else if (style === 'ocean') {
      // 海神波浪凹槽紋 ＋ 黃金扇貝、珊瑚枝與發光夜明珠
      ctx.fillStyle = 'rgba(3, 35, 52, 0.32)';
      for (const fx of [0.2, 0.4, 0.6, 0.8]) {
        ctx.fillRect(Math.round(x + w * fx) - 2, y + 6, 4, Math.max(0, h - 12));
      }
      for (let yy = y + 28, idx = 0; yy < y + h - 18; yy += 54, idx++) {
        if (idx % 2 === 0) {
          drawScallopShell(x + w * 0.5, yy, 8.5, '#ffd6e0', '#ad2856');
        } else {
          drawMiniGem(x + w * 0.5, yy, 6.2, '#e3fafc', '#ffffff', '#90e0ef');
        }
      }
    } else if (style === 'carnival') {
      // 嘉年華馬戲菱格金邊彩帶 ＋ 霓虹星芒徽章
      for (let yy = y + 22, idx = 0; yy < y + h - 16; yy += 46, idx++) {
        ctx.fillStyle = '#3b0a52';
        ctx.fillRect(x + 3, yy - 5, w - 6, 12);
        for (let dx = 6, k = 0; dx < w - 12; dx += 12, k++) {
          ctx.fillStyle = (k + idx) % 2 === 0 ? '#ffd43b' : '#ff4d6d';
          ctx.beginPath();
          ctx.moveTo(x + dx + 6, yy - 4);
          ctx.lineTo(x + dx + 12, yy + 1);
          ctx.lineTo(x + dx + 6, yy + 6);
          ctx.lineTo(x + dx, yy + 1);
          ctx.closePath();
          ctx.fill();
        }
        if (yy + 24 < y + h - 10) {
          drawSparkleStar(x + w * 0.5, yy + 23, 6, '#fff3bf', 'rgba(255, 212, 59, 0.35)');
        }
      }
    }

    ctx.restore();
  }

  Object.assign(FK, {
    PIPE_PALETTES,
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
  });
})();
