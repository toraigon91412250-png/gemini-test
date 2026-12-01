/* ==== 60_main.js ====
 * 異世界単体版：メインループ・入力・タイトル背景（駆け出しの町3Dカメラ）・起動
 */
(function (S) {
  const M = S.main = { mode: 'boot', locked: false, dragLook: false, paused: false };
  const I = S.input;

  M.boot = function (opts) {
    opts = opts || {};
    M.headless = !!opts.headless;
    S.ui.init();
    M.canvas = document.getElementById('view');
    S.gfx.init({ canvas: M.canvas, headless: M.headless, aspect: (window.innerWidth || 16) / (window.innerHeight || 9) });
    M.resize();
    if (!M.headless) {
      window.addEventListener('resize', M.resize);
      bindInput();
    }
    S.ui.titleSettings = S.defaultSettings();
    try { const saved = S.loadSaved(); if (saved) S.ui.titleSettings = Object.assign(S.defaultSettings(), saved.settings); } catch (e) { /* ignore */ }
    M.applySettings(S.ui.titleSettings);
    M.toTitle();
    M.last = S.now();
    if (!M.headless) requestAnimationFrame(M.frame);
  };

  M.resize = function () {
    const w = window.innerWidth || 1280, h = window.innerHeight || 720;
    S.gfx.resize(w, h);
    if (S.isekai && S.isekai.resize) S.isekai.resize(w, h);
  };

  M.inGame = () => M.mode === 'isekai';

  M.applySettings = function (s) {
    const G = S.gfx;
    if (G.camera) { G.camera.fov = s.fov; G.camera.updateProjectionMatrix(); }
    if (G.quality !== s.quality) G.setQuality(s.quality);
    if (S.audio) S.audio.setVolume(s.vol, s.music);
    if (S.isekai && S.isekai.applySettings) S.isekai.applySettings(s);
  };

  const PREVENT = { Tab: 1, Space: 1, ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1 };
  function bindInput() {
    const cv = M.canvas;
    document.addEventListener('keydown', e => {
      if (e.target && (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) {
        if (e.code === 'Escape') S.ui.closePanel(true);
        return;
      }
      if (PREVENT[e.code]) e.preventDefault();
      if (M.mode === 'title') {
        if (e.code === 'Escape' && S.ui.panel) S.ui.closePanel(true);
        return;
      }
      if (!M.inGame()) return;
      if (!I.keys[e.code]) I.pressed[e.code] = true;
      I.keys[e.code] = true;
      const ui = S.ui, IK = S.isekai;
      const toggle = name => { if (ui.panel === name) ui.closePanel(); else ui.openPanel(name); };
      if (e.code === 'F8' || e.code === 'F9') e.preventDefault();
      if (IK.rt.deadT > 0 || IK.transit) return;
      if (ui.panel === 'ik-talk' && !e.repeat && (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter')) {
        IK.talkNext(); delete I.pressed[e.code]; return;
      }
      if (ui.panel === 'ik-talk' && !e.repeat && /^Digit[1-9]$/.test(e.code) && IK.dlg && IK.dlg.i >= IK.dlg.lines.length - 1) {
        S.audio.play('click'); IK.choose(+e.code.slice(5) - 1); delete I.pressed[e.code]; return;
      }
      if (e.code === 'Escape') {
        if (S.now() - (M.pauseAt || 0) < 400) { /* ロック解除直後 */ }
        else if (ui.panel) ui.closePanel();
        else { ui.openPanel('ik-pause'); IK.save(); M.pauseAt = S.now(); }
      }
      else if (e.code === 'Tab') toggle('ik-card');
      else if (e.code === 'KeyM') toggle('ik-map');
      else if (e.code === 'KeyJ') toggle('ik-quests');
      if (ui.panel) delete I.pressed[e.code];
    });
    document.addEventListener('keyup', e => { I.keys[e.code] = false; });
    window.addEventListener('blur', () => { I.keys = {}; S.input.keys = I.keys; });

    cv.addEventListener('mousedown', e => {
      S.audio.init();
      if (!M.inGame() || S.ui.panel) return;
      if (!M.locked && !M.dragLook) { M.requestLock(); return; }
      if (M.locked) { if (e.button === 0) I.click = true; return; }
      M.drag = { x: e.clientX, y: e.clientY, moved: 0, button: e.button };
    });
    window.addEventListener('mouseup', () => {
      if (M.drag && M.drag.moved < 6 && M.drag.button === 0 && M.inGame() && !S.ui.panel) I.click = true;
      M.drag = null;
    });
    document.addEventListener('mousemove', e => {
      if (!M.inGame() || S.ui.panel) return;
      if (M.locked) { I.dx += e.movementX || 0; I.dy += e.movementY || 0; }
      else if (M.drag) {
        const mx = e.movementX || 0, my = e.movementY || 0;
        M.drag.moved += Math.abs(mx) + Math.abs(my);
        if (M.drag.moved >= 6) { I.dx += mx * 1.2; I.dy += my * 1.2; }
      }
    });
    cv.addEventListener('contextmenu', e => e.preventDefault());

    document.addEventListener('pointerlockchange', () => {
      M.locked = document.pointerLockElement === cv;
      if (M.locked) { M.everLocked = true; M.lockFails = 0; }
      if (!M.locked && M.inGame() && !S.ui.panel && S.isekai.rt.deadT <= 0 && !S.isekai.transit && !M.dragLook) {
        S.ui.openPanel('ik-pause', true);
        S.isekai.save();
        M.pauseAt = S.now();
      }
    });
    document.addEventListener('pointerlockerror', () => M.lockFailed());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && M.inGame()) {
        if (!S.ui.panel) S.ui.openPanel('ik-pause');
        if (S.state) S.isekai.save();
      }
    });
    window.addEventListener('beforeunload', () => {
      if (M.inGame() && S.state) S.isekai.save();
    });

    const on = (id, fn) => {
      const b = document.getElementById(id);
      if (b) b.addEventListener('click', () => { S.audio.init(); S.audio.play('click'); fn(); });
    };
    on('btnNew', () => {
      const b = document.getElementById('btnNew');
      if (S.hasSave() && !M.newArmed) {
        M.newArmed = true;
        b.textContent = 'セーブを上書きして天界から始める（もう一度押す）';
        clearTimeout(M.newTimer);
        M.newTimer = setTimeout(() => { M.newArmed = false; b.textContent = 'はじめから（天界の転生から）'; }, 5000);
        return;
      }
      M.newArmed = false;
      b.textContent = 'はじめから（天界の転生から）';
      const st = S.newState();
      st.settings = Object.assign(S.defaultSettings(), S.ui.titleSettings);
      M.startGame(st, 'heaven');
    });
    on('btnQuickTown', () => {
      const st = S.newState();
      st.settings = Object.assign(S.defaultSettings(), S.ui.titleSettings);
      M.startGame(st, 'town');
    });
    on('btnContinue', () => {
      const st = S.loadSaved();
      if (st) M.startGame(st);
    });
    on('btnHelp', () => S.ui.openPanel('title-help', true));
    on('btnSettings', () => S.ui.openPanel('title-settings', true));
    on('btnLoad', () => S.ui.openPanel('title-load', true));
    on('lockHint', () => M.requestLock());
  }

  M.enableDragLook = function () {
    if (M.dragLook) return;
    M.dragLook = true;
    const hint = S.ui.el.lockHint;
    if (hint) hint.classList.remove('show');
    S.ui.msg('マウスを固定できない環境です。左ドラッグで見回せます', 'warn');
    if (S.ui.panel === 'ik-pause') S.ui.closePanel(true);
  };
  M.lockFailed = function () {
    M.lockFails = (M.lockFails || 0) + 1;
    if (!M.everLocked) M.enableDragLook();
  };
  M.requestLock = function () {
    if (M.headless || M.dragLook) return;
    const cv = M.canvas;
    if (!cv.requestPointerLock) { M.enableDragLook(); return; }
    try {
      const r = cv.requestPointerLock();
      if (r && r.catch) r.catch(() => M.lockFailed());
    } catch (e) { M.lockFailed(); }
  };
  M.releaseLock = function () {
    if (M.headless) return;
    try { if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock(); } catch (e) { /* ignore */ }
  };

  // ---- 状態遷移 ----
  M.startGame = function (st, startArea) {
    S.audio.init();
    S.state = st;
    const ik = S.isekai.ensure(st);
    S.ui.hideTitle();
    M.applySettings(st.settings);
    const area = startArea || ik.where || 'heaven';
    const pos = startArea ? S.isekai.spawnPoint(area) : (ik.pos || S.isekai.spawnPoint(area));
    S.isekai.reset();
    S.isekai.enterMode(area, pos);
    if (area === 'heaven') {
      S.ui.banner('天界', '白い光の向こうに、女神ルミナが立っている', true, '異世界への入口');
      if (!ik.flags.metLumina) S.ui.tip('前にいる女神ルミナに近づいて［E］で話しかけよう');
    } else {
      const first = !ik.flags.visitedTown;
      ik.flags.visitedTown = 1;
      S.ui.banner(S.IKD.TOWN_NAME, '剣と魔法の世界の、駆け出し冒険者が集まる町', first, first ? '冒険のはじまり' : '');
      if (first) S.ui.tip('まずは町の北にある冒険者ギルドで登録しよう（登録料' + S.IKD.REG_FEE + 'G）。［M］で地図、［J］で依頼、［Tab］で冒険者カード。');
    }
    S.isekai.save();
    M.requestLock();
  };

  M.toTitle = function () {
    if (S.isekai) {
      if (M.mode === 'isekai') S.isekai.save();
      S.isekai.hudOn(false);
      S.isekai.transit = false;
    }
    M.mode = 'title';
    M.titleT = 0;
    M.releaseLock();
    S.ui.closePanel(true);
    S.ui.showTitle();
    // タイトル背景用に「駆け出しの町」の3Dシーンを準備
    if (!S.state) S.state = S.newState();
    S.isekai.ensure(S.state);
    S.isekai.reset();
    S.isekai.setArea('town', { x: 0, y: 0, z: 24, yaw: 0 });
    S.isekai.hudOn(false);
    M.mode = 'title';
  };

  M.frame = function () {
    if (M.crashed) return;
    const now = S.now();
    const dt = Math.min(0.1, (now - M.last) / 1000);
    M.last = now;
    try {
      M.tick(dt);
      if (!M.headless && !M.crashed) requestAnimationFrame(M.frame);
    } catch (err) {
      M.crashed = true;
      console.error(err);
    }
  };

  M.tick = function (dt) {
    if (M.mode === 'title') {
      M.titleT += dt;
      const IK = S.isekai;
      if (IK && IK.camera) {
        const t = M.titleT * 0.14;
        const r = 34;
        IK.camera.position.set(Math.sin(t) * r, 13 + Math.sin(t * 0.7) * 2.2, 10 + Math.cos(t) * r);
        IK.camera.lookAt(-6, 4.5, -10);
        if (IK.vmRoot) IK.vmRoot.visible = false;
        IK.render();
      }
    } else if (M.mode === 'isekai') {
      if (S.isekai.vmRoot) S.isekai.vmRoot.visible = true;
      S.isekai.tick(dt);
      S.isekai.render();
    }
  };
})(SKY);
