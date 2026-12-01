/* ==== 50_ui.js ====
 * 異世界単体版：HUD・メッセージ・パネル（異世界パネル＋設定＋セーブ＋開発者ツール）
 */
(function (S) {
  const devHTML = (...args) => S._ui.devHTML(...args);
  const ui = S.ui = {};
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const snd = (n, o) => S.audio && S.audio.play && S.audio.play(n, o);
  ui.panel = null;

  ui.init = function () {
    ui.el = {
      hud: $('hud'), region: $('regionName'), clock: $('clock'), weather: $('weatherName'), compass: $('compassStrip'),
      prompt: $('prompt'), msgs: $('msgs'), tip: $('tip'), banner: $('banner'), bannerTitle: $('bannerTitle'), bannerSub: $('bannerSub'), bannerKick: $('bannerKick'),
      hp: $('hpBar'), hpNum: $('hpNum'), st: $('stBar'), hazard: $('hazard'), flight: $('flight'),
      vignette: $('vignette'), fade: $('fade'), fadeText: $('fadeText'), panel: $('panel'), panelBody: $('panelBody'), panelTitle: $('panelTitle'),
      title: $('title'), cross: $('cross'), waypoint: $('wpInfo'), lockHint: $('lockHint'), vitals: $('vitals'), pack: $('pack'),
      hpWarn: $('hpWarn'), stNum: $('stNum'), stWarn: $('stWarn'), farInfo: $('farInfo'), bikeInfo: $('bikeInfo'), keyHint: $('keyHint')
    };
    ui.el.panel.addEventListener('click', ev => {
      const b = ev.target.closest ? ev.target.closest('[data-act]') : null;
      if (!b) return;
      ev.preventDefault();
      ui.action(b.getAttribute('data-act'), b.getAttribute('data-arg'));
    });
    ui.el.panel.addEventListener('input', ev => {
      const t = ev.target;
      if (t && t.getAttribute && t.getAttribute('data-set')) ui.setSetting(t.getAttribute('data-set'), t.type === 'checkbox' ? t.checked : t.value);
      if (t && t.getAttribute && t.getAttribute('data-dev')) ui.devInput(t, false);
    });
    ui.el.panel.addEventListener('change', ev => {
      const t = ev.target;
      if (t && t.getAttribute && t.getAttribute('data-set')) ui.setSetting(t.getAttribute('data-set'), t.type === 'checkbox' ? t.checked : t.value);
      if (t && t.getAttribute && t.getAttribute('data-dev')) ui.devInput(t, true);
    });
    ui.msgList = [];
  };

  ui.msg = function (text, kind) {
    if (!text) return;
    const last = ui.msgList[ui.msgList.length - 1];
    if (last && last.text === text && S.now() - last.t < 1500) return;
    ui.msgList.push({ text, kind: kind || '', t: S.now() });
    if (ui.msgList.length > 5) ui.msgList.shift();
    ui.renderMsgs();
  };
  ui.renderMsgs = function () {
    const now = S.now();
    ui.msgList = ui.msgList.filter(m => now - m.t < 6000);
    ui.el.msgs.innerHTML = ui.msgList.map(m => '<div class="msg ' + m.kind + (now - m.t > 4800 ? ' old' : '') + '">' + esc(m.text) + '</div>').join('');
  };
  ui.tip = function (text) {
    if (!text) return;
    ui.el.tip.innerHTML = '<span class="tipk">ヒント</span>' + esc(text);
    ui.el.tip.classList.add('show');
    clearTimeout(ui.tipTimer);
    ui.tipTimer = setTimeout(() => ui.el.tip.classList.remove('show'), 9000);
  };
  ui.banner = function (title, sub, big, kick) {
    ui.el.bannerKick.textContent = kick || (big ? 'はじめて訪れる土地' : '');
    ui.el.bannerTitle.textContent = title;
    ui.el.bannerSub.textContent = sub || '';
    ui.el.banner.className = 'show' + (big ? ' big' : '');
    clearTimeout(ui.bannerTimer);
    ui.bannerTimer = setTimeout(() => { ui.el.banner.className = ''; }, big ? 6500 : 3500);
  };
  ui.fade = function (on, html) {
    if (html !== undefined) ui.el.fadeText.innerHTML = html;
    ui.el.fade.classList.toggle('on', !!on);
  };

  ui.gaugeFrac = (cur, max) => { const f = (+cur) / (+max); return isFinite(f) ? Math.max(0, Math.min(1, f)) : 0; };
  ui.setGauge = function (bar, num, cur, max, o) {
    o = o || {};
    const f = ui.gaugeFrac(cur, max);
    if (bar && bar.style) bar.style.width = (f * 100).toFixed(1) + '%';
    if (num) {
      const c = isFinite(+cur) ? Math.max(0, +cur) : 0, m = isFinite(+max) ? Math.max(0, +max) : 0;
      num.textContent = o.text != null ? o.text : (o.floor ? Math.floor(c) : Math.ceil(c)) + ' / ' + Math.round(m);
    }
    const out = o.out != null && f <= o.out, low = !out && o.low != null && f <= o.low;
    const g = bar && bar.parentNode && bar.parentNode.parentNode;
    if (g && g.classList) { g.classList.toggle('low', low); g.classList.toggle('out', out); }
    if (o.warn) o.warn.textContent = out ? (o.outText || '') : low ? (o.lowText || '') : '';
    return f;
  };
  ui.setKeyHint = function (items) {
    const el = ui.el && ui.el.keyHint;
    if (!el) return;
    const html = items && items.length ? items.map(([k, lbl]) => '<span class="kh"><kbd>' + esc(k) + '</kbd>' + esc(lbl) + '</span>').join('') : '';
    if (ui._lastKeyHint === html) return;
    ui._lastKeyHint = html;
    el.innerHTML = html;
  };

  ui.openPanel = function (name, keepLock) {
    ui.panel = name;
    S.uiBlocking = true;
    ui.el.panel.classList.remove('hidden');
    ui.el.panel.setAttribute('data-kind', name);
    ui.renderPanel();
    if (!keepLock && S.main && S.main.releaseLock) S.main.releaseLock();
  };
  ui.closePanel = function (silent) {
    if (!ui.panel) return;
    const was = ui.panel;
    ui.panel = null;
    S.uiBlocking = false;
    ui.el.panel.classList.add('hidden');
    if (!silent && S.main && S.main.requestLock && S.main.mode === 'isekai' && was !== 'title-settings') S.main.requestLock();
    if (S.main && S.main.mode === 'title') ui.showTitle();
  };

  function settingsHTML() {
    const s = (S.main.mode === 'title' ? ui.titleSettings : S.state.settings) || S.defaultSettings();
    const row = (k, lbl, min, max, step, val, txt) =>
      '<label>' + lbl + '<span class="num" data-snum="' + k + '">' + txt + '</span><input type="range" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '" data-set="' + k + '"></label>';
    return '<div class="form">' +
      row('sens', 'マウス感度', 0.2, 3.0, 0.1, s.sens, s.sens.toFixed(1)) +
      row('fov', '視野角（FOV）', 55, 100, 1, s.fov, s.fov + '°') +
      row('vol', '効果音の音量', 0, 1, 0.05, s.vol, Math.round(s.vol * 100) + '%') +
      row('music', '環境音・音楽の音量', 0, 1, 0.05, s.music, Math.round(s.music * 100) + '%') +
      '<label>描画品質<select data-set="quality">' +
      [['high', '高'], ['mid', '中'], ['low', '低']].map(([v, n]) => '<option value="' + v + '"' + (s.quality === v ? ' selected' : '') + '>' + n + '</option>').join('') +
      '</select></label>' +
      '<label class="chk"><input type="checkbox" data-set="invertY"' + (s.invertY ? ' checked' : '') + '>上下の視点を反転する</label>' +
      '</div>';
  }

  function saveHTML() {
    if (S.isekai && S.main.mode === 'isekai') S.isekai.save();
    const code = S.exportCode(S.state);
    return '<p class="small dim">現在の冒険データを文字列として書き出せます。別ブラウザへの引っ越しやバックアップに使えます。</p>' +
      '<textarea id="saveOut" rows="6" readonly>' + esc(code) + '</textarea>' +
      '<div class="rowbtns"><button data-act="copy">コピーする</button></div>';
  }

  function loadHTML() {
    return '<p class="small dim">書き出したセーブコードを貼り付けて読み込めます。</p>' +
      '<textarea id="saveIn" rows="6" placeholder="IK1:..."></textarea>' +
      '<div class="rowbtns"><button data-act="import">読み込んで始める</button></div>';
  }

  ui.renderPanel = function () {
    const n = ui.panel;
    const T = { dev: '開発者ツール', settings: '設定', save: 'セーブコード', 'title-settings': '設定', 'title-help': '操作方法', 'title-load': 'セーブコードを読み込む' };
    if (n && n.indexOf('ik-') === 0 && S.isekai) {
      ui.el.panelTitle.textContent = S.isekai.panelTitle(n);
      ui.el.panelBody.innerHTML = S.isekai.panelHTML(n) + '<div class="pfoot"><button data-act="close" class="ghost">閉じる <kbd>' + S.isekai.panelKey(n) + '</kbd></button></div>';
      S.isekai.afterRender(n);
      return;
    }
    ui.el.panelTitle.textContent = T[n] || '';
    let html = '';
    if (n === 'settings' || n === 'title-settings') html = settingsHTML();
    else if (n === 'title-help' && S.isekai) html = S.isekai.panelHTML('ik-help');
    else if (n === 'save') html = saveHTML();
    else if (n === 'title-load') html = loadHTML();
    else if (n === 'dev') html = devHTML();
    ui.el.panelBody.innerHTML = html + '<div class="pfoot"><button data-act="close" class="ghost">閉じる <kbd>Esc</kbd></button></div>';
  };

  ui.setSetting = function (k, val) {
    const s = S.main.mode === 'title' ? ui.titleSettings : S.state.settings;
    if (!s) return;
    if (k === 'invertY') s[k] = !!val;
    else if (k === 'quality') s[k] = val;
    else s[k] = parseFloat(val);
    S.main.applySettings(s);
    const numEl = ui.el.panelBody.querySelector && ui.el.panelBody.querySelector('[data-snum="' + k + '"]');
    if (numEl) {
      if (k === 'sens') numEl.textContent = s.sens.toFixed(1);
      else if (k === 'fov') numEl.textContent = s.fov + '°';
      else numEl.textContent = Math.round(s[k] * 100) + '%';
    }
    if (S.state && S.main.mode === 'isekai') S.saveGame(S.state);
  };

  ui.action = function (act, arg) {
    const st = S.state;
    snd('click');
    switch (act) {
      case 'close': case 'resume': ui.closePanel(); break;
      case 'open': ui.openPanel(arg, true); break;
      case 'totitle': if (S.isekai && S.main.mode === 'isekai') S.isekai.save(); else S.saveGame(st); ui.closePanel(true); S.main.toTitle(); break;
      case 'copy': {
        const t = $('saveOut');
        if (t) {
          t.select();
          try { document.execCommand('copy'); ui.msg('コピーした', 'good'); }
          catch (e) { ui.msg('自動コピーできない環境です。手動で選択してコピーしてください', 'warn'); }
        }
        break;
      }
      case 'import': {
        const t = $('saveIn');
        try { const ns = S.importCode(t ? t.value : ''); ui.closePanel(true); S.main.startGame(ns); ui.msg('セーブコードを読み込んだ', 'good'); }
        catch (e) { ui.msg(e.message || '読み込めなかった', 'bad'); }
        break;
      }
      case 'dev': ui.devAction(arg || ''); break;
      default: if (act && act.indexOf('ik-') === 0 && S.isekai) S.isekai.action(act, arg);
    }
  };

  ui.showTitle = function () {
    ui.el.title.classList.remove('hidden');
    ui.el.hud.classList.add('hidden');
    const has = S.hasSave();
    const b = $('btnContinue');
    if (b) { b.disabled = !has; b.style.display = has ? '' : 'none'; }
    const note = $('saveNote');
    if (note) note.textContent = S.storageOK ? '' : 'この表示環境ではブラウザへの保存ができません。遊んだあとは一時停止メニューの「セーブコード」で進行を書き出してください。';
  };
  ui.hideTitle = function () {
    ui.el.title.classList.add('hidden');
    ui.el.hud.classList.remove('hidden');
  };

  Object.assign(S._ui = S._ui || {}, { esc, ui });
})(SKY);
