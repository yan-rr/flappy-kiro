'use strict';

/* =============================================================================
 * 檔案：docs/game.js（遊戲啟動總入口）
 * 職責：建立 requestAnimationFrame 固定子步長主迴圈、綁定鍵盤／滑鼠／觸控與介面按鈕事件、
 *       依序啟動畫布與 15 大場景圖層，並對外公開 window.FlappyKiro 介面供雲端會員
 *       （cloud.js）與任務成長系統（progress.js）串接。
 *
 * 模組化目錄導覽：
 *   - docs/js/config.js          常數設定、角色／場景／道具／成就表、通用數學工具
 *   - docs/js/save-audio.js      存檔讀寫、外部事件橋接、Web Audio 音效與背景音樂
 *   - docs/js/state.js           DOM 參照、畫布自適應縮放、世界狀態、障礙物與粒子生成
 *   - docs/js/ghost.js           小幽靈圖片上色快取與 18 種角色造型配件繪製
 *   - docs/js/scenes-layers-a.js 視差圖層引擎與第 1～5 場景背景圖層建構
 *   - docs/js/scenes-layers-b.js 第 6～10 場景背景圖層建構（含火山熔岩動態河道）
 *   - docs/js/scenes-layers-c.js 第 11～15 場景背景圖層建構（聖誕、新年、跑跑薑餅人三主題）
 *   - docs/js/scenes-draw.js     15 大場景即時動態背景、地面、淡入轉場與縮圖繪製
 *   - docs/js/pipes-decor.js     24 種水管 3D 圓柱材質調色盤、浮雕零件與管身裝飾
 *   - docs/js/pipes-draw.js      華麗管口柱頭、管外立體浮雕、特殊機關管與雷射繪製
 *   - docs/js/hud.js             小怪、金幣、道具徽章、特效濾鏡、HUD 與總繪製 render()
 *   - docs/js/ui.js              主選單、商店、成就、設定、紀錄排行榜與畫面切換
 *   - docs/js/gameplay.js        跳躍、重力物理、9 種道具技能、碰撞偵測與 update(dt)
 * ============================================================================= */
(() => {
  const FK = window.__FK__;
  const {
    CONFIG,
    DIFFICULTIES,
    DIFF_IDS,
    MODE_IDS,
    CHARACTERS,
    CHAR_MAP,
    clamp,
    hasKey,
    save,
    persist,
    hooks,
    exportData,
    sanitizeData,
    applyData,
    audio,
    sfx,
    music,
    canvas,
    ui,
    resizeCanvas,
    game,
    initClouds,
    drawPreview,
    buildSceneLayers,
    initAmbient,
    renderSceneThumbs,
    render,
    SUBSCREENS,
    updateScoreUI,
    goMenu,
    startGame,
    pauseGame,
    resumeGame,
    togglePause,
    renderShop,
    openSub,
    goBack,
    setMode,
    setStartScene,
    updateSetting,
    recView,
    renderRecords,
    flap,
    update,
  } = FK;

  FK.isLoopStarted = () => loopStarted;

  // ---------------------------------------------------------------------------
  // 主迴圈（只建立一次）
  // ---------------------------------------------------------------------------
  let lastTime = 0;
  let loopStarted = false;

  function frame(now) {
    if (!lastTime) lastTime = now;
    let dt = Math.min((now - lastTime) / 1000, CONFIG.maxFrameDt);
    lastTime = now;
    // 以固定子步更新，讓不同 FPS 下速度一致，也避免穿透
    while (dt > 0) {
      const step = Math.min(dt, CONFIG.maxStep);
      update(step);
      dt -= step;
    }
    render();
    music.tick();
    requestAnimationFrame(frame);
  }

  function startLoop() {
    if (loopStarted) return;
    loopStarted = true;
    requestAnimationFrame(frame);
  }

  // ---------------------------------------------------------------------------
  // 輸入
  // ---------------------------------------------------------------------------
  function primaryAction() {
    if (game.state === 'menu') startGame();
    else if (game.state === 'playing') flap();
    else if (game.state === 'over' && game.overShown) startGame();
  }

  const JUMP_KEYS = new Set(['Space', 'ArrowUp', 'KeyW']);

  // 第一次互動時啟用 Web Audio（瀏覽器自動播放限制）
  window.addEventListener('pointerdown', sfx.unlock, { capture: true });
  window.addEventListener('keydown', sfx.unlock, { capture: true });
  // iOS Safari 有時只在 touchend 時允許恢復 AudioContext
  window.addEventListener('touchend', sfx.unlock, { capture: true, passive: true });

  window.addEventListener('keydown', (e) => {
    // 在輸入框打字時（例如登入表單），只保留 Esc 返回，其他快捷鍵不作用
    const t = e.target;
    const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
    if (typing && e.code !== 'Escape') return;
    const inSub = SUBSCREENS.includes(game.state);
    if (JUMP_KEYS.has(e.code)) {
      if (inSub) return; // 子畫面中保留原生鍵盤操作（例如切換開關、調整音量）
      e.preventDefault(); // 防止頁面捲動或觸發聚焦中的按鈕
      if (e.repeat) return;
      primaryAction();
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      e.preventDefault();
      if (inSub) goBack();
      else togglePause();
    }
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    primaryAction();
  });
  // 避免手機上的雙擊縮放、長按選單
  canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  ui.pauseBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    togglePause();
  });

  const actions = {
    start: startGame,
    resume: resumeGame,
    restart: startGame,
    menu: goMenu,
    shop: () => openSub('shop'),
    achievements: () => openSub('achievements'),
    settings: () => openSub('settings'),
    records: () => openSub('records'),
    account: () => openSub('account'),
    quests: () => openSub('quests'),
    back: goBack,
  };

  document.querySelectorAll('#rec-mode [data-rec-mode]').forEach((b) =>
    b.addEventListener('click', () => {
      b.blur();
      if (MODE_IDS.includes(b.dataset.recMode)) recView.mode = b.dataset.recMode;
      renderRecords();
    }),
  );
  document.querySelectorAll('#rec-diff [data-rec-diff]').forEach((b) =>
    b.addEventListener('click', () => {
      b.blur();
      if (DIFF_IDS.includes(b.dataset.recDiff)) recView.diff = b.dataset.recDiff;
      renderRecords();
    }),
  );
  document.querySelectorAll('#rec-grid [data-cell]').forEach((cell) =>
    cell.addEventListener('click', () => {
      cell.blur();
      const [m, d] = cell.dataset.cell.split(':');
      if (MODE_IDS.includes(m) && DIFF_IDS.includes(d)) {
        recView.mode = m;
        recView.diff = d;
        renderRecords();
      }
    }),
  );

  document.querySelectorAll('#mode-picker [data-mode]').forEach((b) =>
    b.addEventListener('click', () => {
      b.blur();
      setMode(b.dataset.mode);
    }),
  );
  document.querySelectorAll('#scene-picker [data-scene]').forEach((b) =>
    b.addEventListener('click', () => {
      b.blur();
      setStartScene(Number(b.dataset.scene));
    }),
  );
  document.querySelectorAll('#diff-picker [data-diff]').forEach((b) =>
    b.addEventListener('click', () => {
      b.blur();
      if (hasKey(DIFFICULTIES, b.dataset.diff)) {
        updateSetting('difficulty', b.dataset.diff);
        sfx.click();
      }
    }),
  );
  ui.setMusic.addEventListener('change', () => updateSetting('music', ui.setMusic.checked));
  ui.setSfx.addEventListener('change', () => {
    updateSetting('sfx', ui.setSfx.checked);
    sfx.click();
  });
  ui.setVolume.addEventListener('input', () => updateSetting('volume', clamp(Number(ui.setVolume.value) / 100, 0, 1)));
  ui.setVolume.addEventListener('change', () => sfx.coin()); // 放開滑桿時播放試聽音效

  document.querySelectorAll('[data-action]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      btn.blur(); // 避免之後按空白鍵重複觸發按鈕
      const fn = actions[btn.dataset.action];
      if (fn) fn();
    });
  });

  // 切換分頁或視窗失焦時自動暫停
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      pauseGame();
      audio.suspend(); // 背景分頁不播放音樂
    } else if (audio.ctx) {
      audio.ensure();
    }
  });
  window.addEventListener('blur', pauseGame);
  window.addEventListener('resize', resizeCanvas);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resizeCanvas);
  if (typeof ResizeObserver === 'function' && canvas.parentElement) {
    new ResizeObserver(() => resizeCanvas()).observe(canvas.parentElement);
  }

  // ---------------------------------------------------------------------------
  // 啟動
  // ---------------------------------------------------------------------------
  resizeCanvas();
  initClouds();
  initAmbient();
  buildSceneLayers();
  renderSceneThumbs();
  // 預先載入像素字型，讓畫布上的 HUD 一開始就使用正確字型（載入失敗時沿用系統字型）
  if (document.fonts && document.fonts.load) {
    Promise.all([document.fonts.load('16px "FK Arcade"'), document.fonts.load('16px "FK Cubic"', '分數')]).catch(() => {});
  }
  goMenu();
  startLoop();

  // 提供給 cloud.js 的最小介面。遊戲本身不依賴它，cloud.js 不存在或失敗也能正常遊玩
  window.FlappyKiro = Object.freeze({
    on(event, fn) {
      if (hooks[event] && typeof fn === 'function') hooks[event].push(fn);
    },
    exportData: () => exportData(),
    sanitizeData,
    applyData,
    defaultData: () => sanitizeData({}),
    isIdle: () => game.state !== 'playing' && game.state !== 'paused',
    isAccountOpen: () => game.state === 'account',
    isQuestsOpen: () => game.state === 'quests',
    playSfx(name) {
      if (['achievement', 'coin', 'powerup', 'scene', 'buy', 'click', 'error'].includes(name)) sfx[name]();
    },
    isMenu: () => game.state === 'menu',
    // 訪客的任務 / 登入獎勵金幣（會員的獎勵由伺服器直接加到雲端存檔，不使用這個函式）
    grantCoins(n) {
      const v = Math.floor(Number(n));
      if (!Number.isFinite(v) || v <= 0 || v > 100000) return false;
      save.coins += v;
      persist.coins();
      updateScoreUI();
      if (game.state === 'shop') renderShop();
      return true;
    },
    // 等級造型解鎖
    grantCharacter(id) {
      const ch = CHAR_MAP.get(id);
      if (!ch || save.unlocked.has(id)) return false;
      save.unlocked.add(id);
      persist.characters();
      if (game.state === 'shop') renderShop();
      return true;
    },
    characters: () => CHARACTERS.map((c) => ({ id: c.id, name: c.name, level: c.level || 0, price: c.price })),
    drawCharacterPreview(canvas, id, size) {
      if (CHAR_MAP.has(id)) drawPreview(canvas, id, size);
    },
    cosmetics: () => ({ title: save.prefs.title, badge: save.prefs.badge }),
    setCosmetics({ title, badge }) {
      const ok = (v) => typeof v === 'string' && /^[a-z0-9_]{0,24}$/.test(v);
      if (title !== undefined && ok(title)) save.prefs.title = title;
      if (badge !== undefined && ok(badge)) save.prefs.badge = badge;
      persist.prefs();
    },
    openAccount() {
      if (game.state === 'account') return true;
      if (SUBSCREENS.includes(game.state)) goBack();
      if (game.state === 'over') goMenu();
      if (game.state !== 'menu') return false;
      openSub('account');
      return true;
    },
  });

  // 所有內部模組皆已完成閉包綁定，移除暫存橋接物件，保持全域環境乾淨
  delete window.__FK__;
})();
