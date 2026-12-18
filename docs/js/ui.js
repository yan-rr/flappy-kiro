'use strict';

/* =============================================================================
 * 檔案：docs/js/ui.js
 * 職責：管理所有 HTML 覆蓋介面與選單互動，包含主選單、模式與起始場景選擇、
 *       暫停／繼續／重新開始、遊戲結算畫面、角色商店（購買與切換造型）、
 *       遊戲設定（音樂／音效／音量／難度）、成就解鎖檢查與彈出通知（Toast）、
 *       以及 6 組模式×難度個人紀錄排行榜。
 * ============================================================================= */
(() => {
  const FK = window.__FK__;
  const {
    CONFIG,
    MODES,
    DIFFICULTIES,
    DIFF_IDS,
    MODE_IDS,
    RECORD_TOP,
    CHARACTERS,
    CHAR_MAP,
    SCENES,
    ACHIEVEMENTS,
    inRun,
    runScenes,
    clamp,
    hasKey,
    save,
    persist,
    emit,
    audio,
    sounds,
    sfx,
    ui,
    game,
    ghost,
    resetEffects,
    resetWorld,
    setScene,
    burst,
    floatText,
    drawPreview,
    renderTitleGhost,
  } = FK;

  // ---------------------------------------------------------------------------
  // 畫面切換
  // ---------------------------------------------------------------------------
  const SUBSCREENS = ['shop', 'achievements', 'settings', 'records', 'account', 'quests'];

  function showOnly(screen) {
    if (screen === ui.start) emit('menu-open');
    for (const el of [ui.start, ui.pause, ui.over, ui.shop, ui.achieve, ui.settings, ui.records, ui.account, ui.quests]) {
      el.classList.toggle('hidden', el !== screen);
    }
    // 遊戲進行中：通知改到畫面下方，避免擋住分數與倒數
    document.body.classList.toggle('in-run', game.state === 'playing' || game.state === 'paused');
    ui.pauseBtn.classList.toggle('hidden', !(game.state === 'playing' || game.state === 'paused'));
  }

  // 目前顯示的模式：遊戲中用本局模式，選單中用玩家選擇的模式
  const shownMode = () => (inRun() ? game.mode : save.prefs.mode);
  const shownDiff = () => (inRun() ? game.diff.id : save.settings.difficulty);
  const recordOf = (mode, diffId) => save.records[mode][diffId];
  const comboLabel = (mode, diffId) => `${mode === 'timed' ? '限時' : '普通'}·${DIFFICULTIES[diffId].name}`;

  function updateScoreUI() {
    const mode = shownMode();
    const diffId = shownDiff();
    ui.score.textContent = game.score;
    ui.high.textContent = recordOf(mode, diffId).best;
    ui.highLabel.textContent = '最高';
    ui.modeTag.textContent = comboLabel(mode, diffId);
    ui.startHigh.textContent = recordOf(save.prefs.mode, save.settings.difficulty).best;
    ui.startHighLabel.textContent = `${comboLabel(save.prefs.mode, save.settings.difficulty)} 最高分`;
    setCount(ui.totalCoins, save.coins);
    setCount(ui.startCoins, save.coins);
    setCount(ui.shopCoins, save.coins);
  }

  // 更新數字；數值增加時播放彈跳動畫
  function setCount(el, value) {
    const prev = Number(el.textContent);
    el.textContent = value;
    if (Number.isFinite(prev) && value > prev && el.offsetParent !== null) {
      el.classList.remove('bump');
      void el.offsetWidth;
      el.classList.add('bump');
    }
  }

  function goMenu() {
    abandonRunIfActive();
    game.state = 'menu';
    game.mode = save.prefs.mode;
    resetWorld();
    renderTitleGhost();
    renderMenu();
    showOnly(ui.start);
  }

  function startGame() {
    abandonRunIfActive();
    game.mode = save.prefs.mode;
    game.diff = DIFFICULTIES[save.settings.difficulty];
    resetWorld();
    game.state = 'playing';
    save.stats.gamesPlayed += 1;
    persist.stats();
    showOnly(null);
    FK.flap();
    checkAchievements();
  }

  function pauseGame() {
    if (game.state !== 'playing') return;
    game.state = 'paused';
    showOnly(ui.pause);
  }

  function resumeGame() {
    if (game.state !== 'paused') return;
    game.state = 'playing';
    showOnly(null);
  }

  function togglePause() {
    if (game.state === 'playing') pauseGame();
    else if (game.state === 'paused') resumeGame();
  }

  function die() {
    endRun('crash');
  }

  // 結束本局：撞到障礙物（crash）或限時模式時間到（timeup）
  function endRun(reason) {
    if (game.state !== 'playing') return;
    game.state = 'over';
    game.endReason = reason;
    if (reason === 'crash') {
      ghost.dead = true;
      ghost.vy = Math.min(ghost.vy, -200); // 死亡時輕微彈起
      sounds.gameOver.play();
    } else {
      sfx.timeUp();
      burst(ghost.x, ghost.y, '#ffd43b', 20, 240);
    }
    resetEffects();
    recordRun();
    updateScoreUI();
    ui.pauseBtn.classList.add('hidden');
  }

  // 保存本局成績與統計。結束、時間到，或從暫停畫面離開時都會呼叫
  function recordRun() {
    // 依「模式 × 難度」寫入對應的紀錄
    const rec = recordOf(game.mode, game.diff.id);
    const time = Math.round(game.runTime * 10) / 10;
    rec.plays += 1;
    if (game.score > rec.best) {
      rec.best = game.score;
      game.newRecord = true;
    }
    rec.bestCoins = Math.max(rec.bestCoins, game.runCoins);
    rec.bestTime = Math.max(rec.bestTime, time);
    rec.top.push({ score: game.score, coins: game.runCoins, time, date: Date.now(), legacy: false });
    rec.top.sort((a, b) => b.score - a.score || (a.date || 0) - (b.date || 0));
    rec.top = rec.top.slice(0, RECORD_TOP);
    persist.records();

    // 舊版欄位：各模式不分難度的最高分
    const highKey = game.mode === 'timed' ? 'highTimed' : 'high';
    if (game.score > save[highKey]) {
      save[highKey] = game.score;
      persist.high();
    }
    const st = save.stats;
    st.totalTime += game.runTime;
    st.bestScore = Math.max(st.bestScore, game.score);
    st.bestSurvival = Math.max(st.bestSurvival, Math.round(game.runTime * 10) / 10);
    st.bestScenes = Math.max(st.bestScenes, runScenes());
    if (game.mode === 'timed') st.bestTimed = Math.max(st.bestTimed, game.score);
    persist.stats();
    checkAchievements();
    emit('run', {
      mode: game.mode,
      difficulty: game.diff.id,
      score: game.score,
      coins: game.runCoins,
      duration: time,
      powerups: game.powerupsUsed,
      playedAt: Date.now(),
    });
  }

  // 從暫停畫面重新開始或返回主選單時，先保存進行中的成績
  function abandonRunIfActive() {
    if (game.state === 'playing' || game.state === 'paused') recordRun();
  }

  function showGameOver() {
    game.overShown = true;
    ui.overTitle.textContent = game.endReason === 'timeup' ? '時間到！' : '遊戲結束';
    ui.overMeta.textContent = `${MODES[game.mode].name} · 難度${game.diff.name} · 存活 ${Math.floor(game.runTime)} 秒`;
    ui.finalScore.textContent = game.score;
    ui.finalHighLabel.textContent = `${comboLabel(game.mode, game.diff.id)} 最高`;
    ui.finalHigh.textContent = recordOf(game.mode, game.diff.id).best;
    ui.finalCoins.textContent = '+' + game.runCoins;
    ui.newRecord.classList.toggle('hidden', !game.newRecord);
    showOnly(ui.over);
  }

  function renderShop() {
    updateScoreUI();
    ui.shopGrid.textContent = '';
    for (const ch of CHARACTERS) {
      const owned = save.unlocked.has(ch.id);
      const selected = save.selected === ch.id;
      const card = document.createElement('div');
      card.className = 'char-card' + (selected ? ' selected' : '') + (owned ? '' : ' locked');
      card.dataset.id = ch.id;

      const cv = document.createElement('canvas');
      cv.width = 84;
      cv.height = 76;
      cv.className = 'char-preview';
      card.appendChild(cv);

      const name = document.createElement('div');
      name.className = 'char-name';
      name.textContent = ch.name;
      card.appendChild(name);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn small' + (owned ? (selected ? ' ghost-btn' : ' primary') : ' buy');
      if (selected) {
        btn.textContent = '使用中';
        btn.disabled = true;
      } else if (owned) {
        btn.textContent = '使用';
      } else if (ch.price === null) {
        // 等級造型：只能靠等級解鎖
        btn.textContent = `🔒 Lv.${ch.level} 解鎖`;
        btn.classList.add('cant-afford', 'level-lock');
        card.classList.add('level-skin');
      } else {
        btn.innerHTML = '<span class="coin-icon"></span>';
        btn.append(' ' + ch.price);
        if (save.coins < ch.price) btn.classList.add('cant-afford');
      }
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        btn.blur();
        handleCharacter(ch.id, card);
      });
      card.appendChild(btn);
      ui.shopGrid.appendChild(card);
      drawPreview(cv, ch.id, 50);
    }
  }

  function handleCharacter(id, card) {
    const ch = CHAR_MAP.get(id);
    if (!ch) return;
    if (save.unlocked.has(id)) {
      save.selected = id;
      persist.characters();
    } else if (ch.price !== null && save.coins >= ch.price) {
      save.coins -= ch.price;
      save.unlocked.add(id);
      save.selected = id;
      persist.coins();
      persist.characters();
      sfx.buy();
    } else {
      sfx.error();
      card.classList.remove('shake');
      void card.offsetWidth; // 重新觸發動畫
      card.classList.add('shake');
      return;
    }
    renderShop();
    renderTitleGhost();
  }

  // ---------------------------------------------------------------------------
  // 子畫面：角色商店、成就、設定
  // ---------------------------------------------------------------------------
  function openSub(name) {
    if (game.state !== 'menu') return;
    game.state = name;
    if (name === 'shop') {
      renderShop();
      showOnly(ui.shop);
    } else if (name === 'achievements') {
      renderAchievements();
      showOnly(ui.achieve);
    } else if (name === 'records') {
      // 預設顯示目前選擇的模式與難度
      recView.mode = save.prefs.mode;
      recView.diff = save.settings.difficulty;
      renderRecords();
      showOnly(ui.records);
    } else if (name === 'account') {
      showOnly(ui.account); // 內容由 cloud.js 繪製
      emit('account-open');
    } else if (name === 'quests') {
      showOnly(ui.quests); // 內容由 progress.js 繪製
      emit('quests-open');
    } else {
      renderSettings();
      showOnly(ui.settings);
    }
  }

  function goBack() {
    if (!SUBSCREENS.includes(game.state)) return;
    game.state = 'menu';
    renderTitleGhost();
    renderMenu();
    showOnly(ui.start);
  }

  // ---------------------------------------------------------------------------
  // 主選單：模式與起始場景
  // ---------------------------------------------------------------------------
  function renderMenu() {
    document.querySelectorAll('#mode-picker [data-mode]').forEach((b) => {
      const on = b.dataset.mode === save.prefs.mode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    document.querySelectorAll('#scene-picker [data-scene]').forEach((b) => {
      const on = Number(b.dataset.scene) === save.prefs.startScene;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    ui.menuAchCount.textContent = `${save.achievements.size}/${ACHIEVEMENTS.length}`;
    ui.startDiff.textContent = DIFFICULTIES[save.settings.difficulty].name;
    updateScoreUI();
  }

  function setMode(mode) {
    if (game.state !== 'menu' || !hasKey(MODES, mode)) return;
    save.prefs.mode = mode;
    game.mode = mode;
    persist.prefs();
    sfx.click();
    renderMenu();
  }

  function setStartScene(idx) {
    if (game.state !== 'menu' || !(idx >= 0 && idx < SCENES.length)) return;
    save.prefs.startScene = idx;
    persist.prefs();
    setScene(idx, true); // 主選單背景立即換成選擇的場景
    sfx.click();
    renderMenu();
    const activeBtn = document.querySelector(`#scene-picker [data-scene="${idx}"]`);
    if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
      try {
        activeBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      } catch {
        /* 舊版瀏覽器忽略 */
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 設定
  // ---------------------------------------------------------------------------
  function renderSettings() {
    const s = save.settings;
    ui.setMusic.checked = s.music;
    ui.setSfx.checked = s.sfx;
    ui.setVolume.value = Math.round(s.volume * 100);
    ui.volumeLabel.textContent = Math.round(s.volume * 100) + '%';
    document.querySelectorAll('#diff-picker [data-diff]').forEach((b) => {
      const on = b.dataset.diff === s.difficulty;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    ui.diffDesc.textContent = DIFFICULTIES[s.difficulty].desc;
  }

  function updateSetting(key, value) {
    save.settings[key] = value;
    persist.settings();
    audio.ensure();
    audio.applySettings();
    renderSettings();
  }

  // ---------------------------------------------------------------------------
  // 成就
  // ---------------------------------------------------------------------------
  function checkAchievements() {
    for (const a of ACHIEVEMENTS) {
      if (!save.achievements.has(a.id) && a.value() >= a.target) unlockAchievement(a);
    }
  }

  function unlockAchievement(a) {
    save.achievements.add(a.id);
    save.coins += a.reward;
    persist.achievements();
    persist.coins();
    updateScoreUI();
    showToast(a);
    sfx.achievement();
    if (game.state === 'playing') floatText(ghost.x, ghost.y - 40, `🏆 +${a.reward}`, '#ffd43b', 22);
    if (game.state === 'menu') renderMenu();
  }

  function showToast(a) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    const icon = document.createElement('div');
    icon.className = 'toast-icon';
    icon.textContent = a.icon;
    const body = document.createElement('div');
    const head = document.createElement('div');
    head.className = 'toast-head';
    head.textContent = '成就解鎖！';
    const name = document.createElement('div');
    name.className = 'toast-name';
    name.textContent = a.name;
    const reward = document.createElement('div');
    reward.className = 'toast-reward';
    reward.innerHTML = '<span class="coin-icon"></span>';
    reward.append(` +${a.reward} 金幣`);
    body.append(head, name, reward);
    el.append(icon, body);
    // 從圖示噴出的像素碎片
    for (let i = 0; i < 14; i++) {
      const s = document.createElement('span');
      s.className = 'toast-spark';
      const a = (i / 14) * Math.PI * 2;
      const d = 40 + Math.random() * 40;
      s.style.left = '38px';
      s.style.top = '50%';
      s.style.setProperty('--dx', `${Math.cos(a) * d}px`);
      s.style.setProperty('--dy', `${Math.sin(a) * d}px`);
      s.style.animationDelay = `${0.15 + Math.random() * 0.15}s`;
      if (i % 3 === 0) s.style.background = '#4de8ff';
      el.appendChild(s);
    }
    ui.toastArea.appendChild(el);
    setTimeout(() => el.classList.add('leaving'), 3000);
    setTimeout(() => el.remove(), 3500);
  }

  // ---------------------------------------------------------------------------
  // 個人紀錄與統計
  // ---------------------------------------------------------------------------
  const recView = { mode: 'normal', diff: 'normal' };

  function formatDuration(sec) {
    const s = Math.floor(sec);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    if (h > 0) return `${h} 小時 ${m} 分`;
    if (m > 0) return `${m} 分 ${r} 秒`;
    return `${r} 秒`;
  }

  function formatDate(ts) {
    if (!ts) return '舊版紀錄';
    const d = new Date(ts);
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  function renderRecords() {
    for (const [sel, key] of [['#rec-mode [data-rec-mode]', 'mode'], ['#rec-diff [data-rec-diff]', 'diff']]) {
      document.querySelectorAll(sel).forEach((b) => {
        const v = key === 'mode' ? b.dataset.recMode : b.dataset.recDiff;
        b.classList.toggle('active', v === recView[key]);
        b.setAttribute('aria-pressed', String(v === recView[key]));
      });
    }
    const rec = recordOf(recView.mode, recView.diff);
    ui.recCombo.textContent = `${MODES[recView.mode].name} · ${DIFFICULTIES[recView.diff].name}`;
    ui.recBest.textContent = rec.best;
    ui.recPlays.textContent = rec.plays;
    ui.recCoins.textContent = rec.bestCoins;
    ui.recTime.textContent = formatDuration(rec.bestTime);

    ui.recTop.textContent = '';
    if (!rec.top.length) {
      const li = document.createElement('li');
      li.className = 'rec-empty';
      li.textContent = '還沒有紀錄，快去挑戰吧！';
      ui.recTop.appendChild(li);
    }
    rec.top.forEach((e, i) => {
      const li = document.createElement('li');
      li.className = 'rec-row' + (i === 0 ? ' first' : '');
      const cells = [
        ['rec-rank', ['🥇', '🥈', '🥉'][i] || String(i + 1)],
        ['rec-score', `${e.score} 分`],
        ['rec-meta', e.legacy ? '' : `金幣 ${e.coins} · ${formatDuration(e.time)}`],
        ['rec-date', formatDate(e.legacy ? null : e.date)],
      ];
      for (const [cls, text] of cells) {
        const span = document.createElement('span');
        span.className = cls;
        span.textContent = text;
        li.appendChild(span);
      }
      ui.recTop.appendChild(li);
    });

    // 6 組最高分總覽，點擊可切換
    ui.recGrid.querySelectorAll('[data-cell]').forEach((cell) => {
      const [m, d] = cell.dataset.cell.split(':');
      cell.querySelector('b').textContent = recordOf(m, d).best;
      cell.classList.toggle('active', m === recView.mode && d === recView.diff);
    });

    const st = save.stats;
    const rows = [
      ['🎮', '總遊玩場次', `${st.gamesPlayed} 場`],
      ['⏱', '累積飛行時間', formatDuration(st.totalTime)],
      ['🏅', '最高單場分數', `${st.bestScore} 分`],
      ['💰', '累積收集金幣', `${st.totalCoins} 枚`],
      ['✨', '道具使用次數', `${st.totalPowerups} 次`],
      ['⏳', '最長單場存活', formatDuration(st.bestSurvival)],
    ];
    ui.statList.textContent = '';
    for (const [icon, label, value] of rows) {
      const div = document.createElement('div');
      div.className = 'stat-item';
      const i = document.createElement('span');
      i.className = 'stat-icon';
      i.textContent = icon;
      const l = document.createElement('span');
      l.className = 'stat-label';
      l.textContent = label;
      const v = document.createElement('strong');
      v.textContent = value;
      div.append(i, l, v);
      ui.statList.appendChild(div);
    }
  }

  function renderAchievements() {
    ui.achieveCount.textContent = `${save.achievements.size} / ${ACHIEVEMENTS.length}`;
    ui.achieveList.textContent = '';
    for (const a of ACHIEVEMENTS) {
      const done = save.achievements.has(a.id);
      const cur = Math.min(a.target, a.value());
      const item = document.createElement('div');
      item.className = 'ach-item' + (done ? ' done' : '');
      item.dataset.id = a.id;
      item.innerHTML = `
        <div class="ach-icon"></div>
        <div class="ach-body">
          <div class="ach-name"></div>
          <div class="ach-desc"></div>
          <div class="ach-bar"><span></span></div>
        </div>
        <div class="ach-side">
          <div class="ach-reward"><span class="coin-icon"></span> <b></b></div>
          <div class="ach-progress"></div>
        </div>`;
      item.querySelector('.ach-icon').textContent = done ? a.icon : '🔒';
      item.querySelector('.ach-name').textContent = a.name;
      item.querySelector('.ach-desc').textContent = a.desc;
      item.querySelector('.ach-bar span').style.width = `${(done ? 1 : cur / a.target) * 100}%`;
      item.querySelector('.ach-reward b').textContent = '+' + a.reward;
      item.querySelector('.ach-progress').textContent = done ? '已完成' : `${cur} / ${a.target}`;
      ui.achieveList.appendChild(item);
    }
  }

  Object.assign(FK, {
    SUBSCREENS,
    showOnly,
    updateScoreUI,
    goMenu,
    startGame,
    pauseGame,
    resumeGame,
    togglePause,
    die,
    endRun,
    abandonRunIfActive,
    showGameOver,
    renderShop,
    openSub,
    goBack,
    renderMenu,
    setMode,
    setStartScene,
    renderSettings,
    updateSetting,
    checkAchievements,
    recView,
    renderRecords,
    renderAchievements,
  });
})();
