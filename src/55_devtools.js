/* ==== 55_devtools.js ====
 * 異世界単体版：開発者ツール（能力・職業・スキル・道具・装備・ワープ・時刻・敵・魔法演出・HUD）
 */
(function (S) {
  const { esc, ui } = S._ui;

  S.devDefaults = () => ({
    tab: 'ikstate',
    god: false,
    peaceful: false,
    ikInfMp: false,
    ikNoCd: false,
    magicQ: 1,
    magicChant: null,
    wandQ: 'high',
    addN: 10,
    spawnN: 3,
    ikSpawnType: 'goblin',
    hudScale: 1
  });
  S.dev = S.devDefaults();

  S.devSave = function () {
    try { localStorage.setItem(S.DEV_KEY, JSON.stringify(S.dev)); } catch (e) { /* ignore */ }
  };
  S.devLoad = function () {
    let o = null;
    try { const raw = localStorage.getItem(S.DEV_KEY); if (raw) o = JSON.parse(raw); } catch (e) { /* ignore */ }
    S.dev = Object.assign(S.devDefaults(), o || {});
    S.dev.magicQ = S.clamp(Math.round(+S.dev.magicQ), 0, 2);
    if (!isFinite(S.dev.magicQ)) S.dev.magicQ = 1;
    if (S.dev.magicChant != null && isFinite(+S.dev.magicChant)) S.IK_EXPLOSION_CHANT = S.clamp(+S.dev.magicChant, 1, 7);
    if (S.dev.wandQ !== 'lite') S.dev.wandQ = 'high';
    for (const k of ['god', 'peaceful', 'ikInfMp', 'ikNoCd']) S.dev[k] = !!S.dev[k];
    S.dev.addN = [1, 10, 99, 999].indexOf(+S.dev.addN) >= 0 ? +S.dev.addN : 10;
    if (typeof S.dev.tab !== 'string') S.dev.tab = 'ikstate';
    S.dev.hudScale = S.clamp(+S.dev.hudScale || 1, S.HUD_SCALE_MIN, S.HUD_SCALE_MAX);
    S.applyHudScale(S.dev.hudScale);
  };
  S.applyHudScale = function (v) {
    if (v != null) S.dev.hudScale = S.clamp(+v || 1, S.HUD_SCALE_MIN, S.HUD_SCALE_MAX);
    const r = typeof document !== 'undefined' && document.documentElement;
    if (r && r.style && r.style.setProperty) r.style.setProperty('--hud', String(S.dev.hudScale));
    return S.dev.hudScale;
  };

  const IKD = () => S.isekai && S.isekai.dev;
  const inIk = () => !!(S.main && S.main.mode === 'isekai' && S.isekai);
  const DEV_TABS = [
    ['ikstate', '能力・職業・お金'],
    ['ikskill', 'スキル'],
    ['ikitems', '道具・装備'],
    ['ikworld', '移動・時刻・敵'],
    ['magic', '魔法の演出・杖']
  ];
  const TAB_BY_ID = Object.fromEntries(DEV_TABS.map(t => [t[0], t]));

  const sub = t => '<div class="sub">' + t + '</div>';
  const row = h => '<div class="rowbtns">' + h + '</div>';
  const note = t => '<p class="dim small">' + t + '</p>';
  const dbtn = (arg, label, cls, dis) => '<button data-act="dev" data-arg="' + esc(arg) + '"' + (cls ? ' class="' + cls + '"' : '') + (dis ? ' disabled' : '') + '>' + label + '</button>';
  const chk = (k, lbl) => '<label class="devchk"><input type="checkbox" data-dev="' + k + '"' + (S.dev[k] ? ' checked' : '') + '>' + lbl + '</label>';
  const numIn = (id, v, min, max, w) => '<input class="devnum" id="' + id + '" type="number" min="' + min + '" max="' + max + '" value="' + v + '" style="width:' + (w || 100) + 'px">';
  const hh = h => String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor((h % 1) * 60)).padStart(2, '0');
  const hit = name => !ui.devQ || String(name).toLowerCase().indexOf(ui.devQ.toLowerCase()) >= 0;
  const nrow = (name, inner, cls) => '<div class="devitem' + (cls ? ' ' + cls : '') + '" data-devname="' + esc(name) + '"' + (hit(name) ? '' : ' style="display:none"') + '>' + inner + '</div>';
  const searchBox = ph => '<div class="devsearch"><input type="text" data-dev="q" value="' + esc(ui.devQ || '') + '" placeholder="' + esc(ph) + '">' + (ui.devQ ? dbtn('q', '×', 'ghost small') : '') + '</div>';
  const addNRow = () => row('増やす数 ' + [1, 10, 99, 999].map(n => dbtn('addn:' + n, '+' + n, S.dev.addN === n ? 'on small' : 'ghost small')).join(''));
  const ikSpotSelect = () => {
    const X = IKD(); if (!X) return '';
    return '<select id="devIkSpot" data-dev="ikspot">' + X.SPOTS.map(s => '<option value="' + s[0] + '"' + (ui.devIkSpot === s[0] ? ' selected' : '') + '>' + esc(s[1]) + '</option>').join('') + '</select>';
  };
  const hudScaleRow = () => '<div class="devrow"><div class="devlbl">HUDゲージの大きさ<span class="num" data-devnum="hudScale">×' + S.dev.hudScale.toFixed(2) + '</span></div><input type="range" min="' + S.HUD_SCALE_MIN + '" max="' + S.HUD_SCALE_MAX + '" step="0.05" value="' + S.dev.hudScale + '" data-dev="hudScale"><div class="devpre">' + [0.8, 1, 1.3, 1.6].map(v => dbtn('hud:' + v, '×' + v, Math.abs(S.dev.hudScale - v) < 0.02 ? 'on small' : 'ghost small')).join('') + '</div></div>';

  function tabIkState() {
    const X = IKD(); if (!X) return note('異世界の部品が読み込まれていない。');
    const sm = X.summary(), KD = S.IKD;
    let h = note('いま: ' + sm.job + '・Lv ' + sm.lv + '（経験値 ' + sm.exp + (sm.need ? ' / ' + sm.need : '・最大') + '）・スキルポイント ' + sm.sp + '・体力 ' + sm.hp + ' / ' + sm.mhp + '・魔力 ' + sm.mp + ' / ' + sm.mmp + '・所持金 ' + sm.gold.toLocaleString() + 'G' + (sm.debt ? '・借金 ' + sm.debt + 'G' : '') + '・' + (sm.where === 'heaven' ? '天界' : '町') + 'にいる');
    h += sub('所持金') + row(numIn('devGoldIn', sm.gold, 0, 999999999, 140) + dbtn('ikgold:set', 'この額にする') + [[1000, '+1,000'], [100000, '+10万'], [10000000, '+1000万']].map(([n, t]) => dbtn('ikgold:add:' + n, t, 'ghost')).join('') + dbtn('ikgold:set:0', '0にする', 'ghost'));
    h += sub('レベル・経験値・スキルポイント') + row('Lv ' + numIn('devLvIn', sm.lv, 1, KD.MAX_LV, 80) + dbtn('iklv:set', 'このレベルにする') + dbtn('iklv:+1', '+1', 'ghost') + dbtn('iklv:max', '最大（' + KD.MAX_LV + '）', 'ghost') + dbtn('ikexp', '次のレベルまであと1', 'ghost') + dbtn('iksp:10', 'SP +10', 'ghost') + dbtn('iksp:100', 'SP +100', 'ghost'));
    h += sub('職業（登録料なしで変える）') + row(KD.JOB_ORDER.map(id => dbtn('ikjob:' + id, KD.JOBS[id].name, 'ghost')).join('') + dbtn('ikjob:none', '未登録に戻す', 'ghost'));
    h += row('上級職 ' + Object.keys(KD.ADV).map(id => dbtn('ikjob:' + id, KD.ADV[id].name, 'ghost')).join(''));
    h += row(dbtn('ikstats:roll', 'ステータスを振り直す', 'ghost') + dbtn('ikstats:max', 'ステータスを全部20に', 'ghost'));
    h += sub('体力・魔力・チート') + row(dbtn('ikheal', '体力・魔力を全回復') + chk('ikInfMp', '魔力無限') + chk('ikNoCd', 'クールダウンなし') + chk('god', '無敵'));
    h += sub('進行・リセット') + row(dbtn('ikreset:debt', '借金を0にする', 'ghost') + dbtn('ikreset:nina', 'ニーナの好感度リセット', 'ghost') + dbtn('ikreset:broken', '壊れた家を直す', 'ghost') + dbtn('ikreset:herbs', '薬草を生やし直す', 'ghost') + dbtn('ikquests', '受けている依頼を「報告待ち」に', 'ghost') + dbtn('ikreset:quests', '依頼を全部消す', 'ghost'));
    const ik = S.state.isekai;
    h += row(X.PROGRESS_FLAGS.map(([k, n]) => dbtn('ikflag:' + k + ':' + (ik.flags[k] ? 'off' : 'on'), (ik.flags[k] ? '✓ ' : '') + n, ik.flags[k] ? 'on' : 'ghost')).join('') + dbtn('ikreset:flagsAll', '全部立てる', 'ghost') + dbtn('ikreset:flags', '全部消す', 'ghost'));
    h += sub('画面・セーブ') + hudScaleRow() + row(dbtn('savenow', '今すぐセーブ') + dbtn('opensave', 'セーブコード', 'ghost'));
    return h;
  }

  function tabIkSkill() {
    const X = IKD(); if (!X) return note('異世界の部品が読み込まれていない。');
    const KD = S.IKD, ik = S.state.isekai;
    let h = row(dbtn('iklearn:magic', '魔法を全部覚える') + dbtn('iklearn:all', '全スキルを覚える（上級職も）', 'ghost') + dbtn('ikforget', '全部忘れる', 'ghost'));
    h += '<div class="dim small">いまのキー: ' + ik.slots.map((id, i) => '［' + (i + 1) + '］' + (id ? esc(KD.SKILL[id].name) : '―')).join('　') + '</div>';
    h += searchBox('スキルの名前で絞り込む');
    for (const c of KD.CAT_ORDER) {
      h += sub(KD.CATS[c]);
      for (const sk of KD.SKILLS.filter(s => s.cat === c)) {
        const on = !!ik.skills[sk.id];
        h += nrow(sk.name, '<span class="dname">' + (on ? '✓ ' : '') + esc(sk.name) + (sk.tier ? '<span class="dim small">（' + sk.tier + '）</span>' : '') + '</span><span class="dim small">' + esc(sk.kind === 'passive' ? '常に効く' : sk.kind) + '</span>' +
          dbtn('ikskill:' + sk.id + ':' + (on ? 'off' : 'on'), on ? '忘れる' : '覚える', on ? 'ghost small' : 'small') +
          (sk.kind !== 'passive' ? [0, 1, 2, 3, 4].map(i => dbtn('ikslot:' + sk.id + ':' + i, String(i + 1), ik.slots[i] === sk.id ? 'on small' : 'ghost small')).join('') : ''), on ? 'on' : '');
      }
    }
    return h;
  }

  function tabIkItems() {
    const X = IKD(); if (!X) return note('異世界の部品が読み込まれていない。');
    const KD = S.IKD, ik = S.state.isekai, N = S.dev.addN;
    let h = row(dbtn('ikitemsall', '全部の道具を +' + N) + dbtn('ikitemsclear', '道具を全部消す', 'ghost') + dbtn('ikownall', '武器と防具を全種類持つ', 'ghost'));
    h += addNRow() + searchBox('道具・武器・防具の名前で絞り込む');
    h += sub('道具');
    for (const k of KD.ITEM_ORDER) { const it = KD.ITEMS[k]; h += nrow(it.name, '<span class="dname">' + esc(it.name) + '</span><span class="num">' + (ik.items[k] || 0) + '</span>' + dbtn('ikitem:' + k + ':' + N, '+' + N, 'small') + dbtn('ikitem0:' + k, '0', 'ghost small')); }
    h += sub('武器（装備すると手に持つ物も変わる）');
    for (const k in KD.WEAPONS) { const w = KD.WEAPONS[k]; h += nrow(w.name, '<span class="dname">' + (ik.weapon === k ? '▶ ' : '') + esc(w.name) + '</span><span class="dim small">攻撃 ' + w.dmg + (w.magic ? '・魔法 ×' + w.magic : '') + (ik.owned[k] ? '・所持' : '') + '</span>' + dbtn('ikequip:' + k, ik.weapon === k ? '装備中' : '装備する', ik.weapon === k ? 'on small' : 'small'), ik.weapon === k ? 'on' : ''); }
    h += sub('防具');
    for (const k in KD.ARMORS) { const a = KD.ARMORS[k]; h += nrow(a.name, '<span class="dname">' + (ik.armor === k ? '▶ ' : '') + esc(a.name) + '</span><span class="dim small">守り ' + Math.round(a.def * 100) + '%' + (ik.owned[k] ? '・所持' : '') + '</span>' + dbtn('ikequip:' + k, ik.armor === k ? '装備中' : '装備する', ik.armor === k ? 'on small' : 'small'), ik.armor === k ? 'on' : ''); }
    return h;
  }

  function tabIkWorld() {
    const X = IKD(), KD = S.IKD, IKs = S.isekai, st = S.state;
    let h = sub('移動（ワープ）') + row(ikSpotSelect() + dbtn('ikwarp', 'ワープ')) + row(X.SPOTS.map(s => dbtn('ikwarp:' + s[0], s[1], 'ghost')).join(''));
    h += sub('時刻') + row(dbtn('hour:6', '朝 6:00', 'ghost') + dbtn('hour:11.9', '11:54（ニーナの爆裂直前）', 'ghost') + dbtn('hour:12', '昼 12:00', 'ghost') + dbtn('hour:19.6', '夜 19:36（墓地に骸骨）', 'ghost') + dbtn('hour:+3', '+3時間', 'ghost') + dbtn('day:+1', '次の日へ', 'ghost'));
    h += '<div class="devrow"><div class="devlbl">好きな時刻<span class="num" data-devnum="hour">' + st.day + '日目 ' + hh(st.hour) + '</span></div><input type="range" min="0" max="23.75" step="0.25" value="' + (Math.round(st.hour * 4) / 4) + '" data-dev="hour"></div>';
    h += sub('敵（町と町のまわりだけ）') + note('いま ' + X.enemyCount() + '体。' + (IKs.rt && IKs.rt.area !== 'town' ? '天界では出せない。' : ''));
    h += row(Object.keys(KD.ENEMIES).map(k => dbtn('iketype:' + k, KD.ENEMIES[k].name, S.dev.ikSpawnType === k ? 'on' : 'ghost')).join(''));
    h += row('数 ' + [1, 3, 5, 10].map(n => dbtn('en:' + n, n + '体', S.dev.spawnN === n ? 'on' : 'ghost')).join('') + dbtn('ikspawn', '目の前に出す') + dbtn('ikkill', '敵を全部倒す', 'ghost'));
    h += sub('★名物ボスイベント即呼び出し') + row(dbtn('ikboss:dullahan', '首なし騎士（デュラハン）を召喚') + dbtn('ikboss:destroyer', '超巨大移動要塞デストロイヤー出撃！') + dbtn('ikboss:shogun', '白銀の冬将軍を降臨！') + dbtn('ikboss:hans', '猛毒スライム幹部ハンス召喚'));
    h += row(chk('peaceful', '敵が攻撃してこない（詠唱中断なし）') + chk('god', '無敵'));
    return h;
  }

  function tabMagic() {
    const D = S.dev, IKs = S.isekai, KD = S.IKD, mf = IKs._mfx;
    const kinds = ['bolt', 'beam', 'aoe', 'nova', 'heal', 'buff', 'explosion', 'ex_meteor', 'ex_thunder', 'ex_wave', 'ex_blink', 'ex_steal', 'ex_freeze', 'ex_decoy', 'ex_mine'];
    const list = KD.SKILLS.filter(s => kinds.indexOf(s.kind) >= 0);
    let h = note('魔力・習得・クールダウンを無視して、見た目だけ試し撃ちします。押すとパネルが閉じて目の前に撃ちます。');
    h += sub('魔法テスト発射') + row(list.map(s => dbtn('magic:' + s.id, s.name + (s.tier ? '（' + s.tier + '）' : ''), s.kind === 'explosion' ? '' : 'ghost')).join('') + dbtn('magicall', '攻撃魔法を全部同時に'));
    const ch = S.IK_EXPLOSION_CHANT;
    h += '<div class="devrow"><div class="devlbl">爆裂魔法の詠唱の長さ<span class="num" data-devnum="magicChant">' + ch.toFixed(1) + '秒</span></div><input type="range" min="1" max="7" step="0.1" value="' + ch + '" data-dev="magicChant"><div class="devpre">' + dbtn('magicchant', '初期値（' + S.IK_EXPLOSION_CHANT_DEF + '秒）に戻す', 'ghost small') + '</div></div>';
    const q = mf ? mf.quality : D.magicQ;
    h += sub('演出の量') + row([[0, '軽い'], [1, 'ふつう'], [2, '豪華']].map(([v, n]) => dbtn('magicq:' + v, n, q === v ? 'on' : 'ghost')).join('') + dbtn('magicclear', '演出を全部消す', 'ghost'));
    const ikw = S.state && S.state.isekai ? S.state.isekai.weapon : '';
    const vcur = IKs.devVmWeapon || ikw;
    h += sub('手に持つ武器（見た目テスト）') + row([['shortsword', '短い剣'], ['dagger', '短剣'], ['longsword', '長剣'], ['greatsword', '大剣'], ['mithril', 'ミスリルの剣'], ['katana', '日本刀・月影'], ['flamesword', '紅蓮魔剣'], ['excalibur', '聖剣'], ['scythe', '死神の大鎌'], ['frostblade', '氷結刀・吹雪丸'], ['staff', '木の杖'], ['wand', '魔導の杖']].map(([k, n]) => dbtn('vmw:' + k, n, vcur === k ? 'on' : 'ghost')).join('') + dbtn('vmw:reset', '装備に戻す', 'ghost', !IKs.devVmWeapon));
    const gv = IKs.devWandGlow != null ? IKs.devWandGlow : 0;
    h += '<div class="devrow"><div class="devlbl">魔石の光（テスト）<span class="num" data-devnum="wandGlow">' + gv.toFixed(2) + '</span></div><input type="range" min="0" max="1" step="0.01" value="' + gv + '" data-dev="wandGlow"></div>';
    h += sub('魔石の色') + row([['red', '赤', 0xe02a2a], ['blue', '青', 0x4aa8ff], ['green', '緑', 0x4ade80], ['purple', '紫', 0x9a5aff], ['gold', '金', 0xffc040]].map(([k, n, c]) => dbtn('wcol:' + c, n, IKs.devWandColor === c ? 'on' : 'ghost')).join('') + dbtn('wcol:reset', '元に戻す', 'ghost', IKs.devWandColor == null));
    h += sub('杖の細かさ') + row([['high', '細かい（high）'], ['lite', '軽い（lite）']].map(([k, n]) => dbtn('wandq:' + k, n, D.wandQ === k ? 'on' : 'ghost')).join(''));
    return h;
  }

  const TAB_HTML = { ikstate: tabIkState, ikskill: tabIkSkill, ikitems: tabIkItems, ikworld: tabIkWorld, magic: tabMagic };

  function devHTML() {
    const D = S.dev;
    const t = TAB_BY_ID[D.tab] ? D.tab : 'ikstate';
    let html = '<div class="devtabs">' + DEV_TABS.map(([id, n]) => '<button class="' + (t === id ? 'on' : 'ghost') + '" data-act="dev" data-arg="tab:' + id + '">' + n + '</button>').join('') + '</div>';
    html += '<div class="devbody">';
    try { html += TAB_HTML[t](); }
    catch (e) { html += '<div class="devwarp">表示エラー: ' + esc(e && e.message ? e.message : e) + '</div>'; }
    html += '</div><p class="dim small devnote">開発者ツールの設定は通常セーブと別に保存されます。パネルを開いている間はゲーム時間が止まります。</p>';
    return html;
  }

  ui.devInput = function (t, commit) {
    const st = S.state, D = S.dev, k = t.getAttribute('data-dev');
    const numEl = key => ui.el.panelBody.querySelector && ui.el.panelBody.querySelector('[data-devnum="' + key + '"]');
    if (k === 'ikspot') { ui.devIkSpot = t.value; return; }
    if (k === 'q') {
      ui.devQ = t.value || '';
      const rows = ui.el.panelBody.querySelectorAll ? ui.el.panelBody.querySelectorAll('[data-devname]') : [];
      for (const r of rows) r.style.display = hit(r.getAttribute('data-devname')) ? '' : 'none';
      return;
    }
    if (k === 'wandGlow') {
      const v = S.clamp(parseFloat(t.value) || 0, 0, 1), IKs = S.isekai;
      if (IKs) IKs.devWandGlow = v > 0 ? v : null;
      const num = numEl('wandGlow'); if (num) num.textContent = v.toFixed(2);
      if (IKs && IKs.vmModel) { IKs.vmModel.api.setGlow(v); IKs.vmModel.api.update(0); }
      return;
    }
    if (k === 'hudScale') {
      const v = S.applyHudScale(Math.round((parseFloat(t.value) || 1) * 100) / 100);
      const num = numEl('hudScale'); if (num) num.textContent = '×' + v.toFixed(2);
      if (commit) S.devSave();
      return;
    }
    if (k === 'magicChant') {
      const v = Math.round(S.clamp(parseFloat(t.value) || S.IK_EXPLOSION_CHANT_DEF, 1, 7) * 10) / 10;
      S.IK_EXPLOSION_CHANT = v; D.magicChant = v;
      const num = numEl('magicChant'); if (num) num.textContent = v.toFixed(1) + '秒';
      if (commit) S.devSave();
      return;
    }
    if (t.type === 'checkbox') {
      D[k] = !!t.checked;
      S.devSave(); ui.renderPanel(); return;
    }
    if (k === 'hour') {
      st.hour = S.clamp(parseFloat(t.value) || 0, 0, 23.99);
      const num = numEl('hour'); if (num) num.textContent = st.day + '日目 ' + hh(st.hour);
    }
  };

  const inputVal = (id, def) => { const el = ui.el.panelBody.querySelector && ui.el.panelBody.querySelector('#' + id); const v = el ? parseFloat(el.value) : NaN; return isFinite(v) ? v : def; };

  ui.devAction = function (arg) {
    const st = S.state, D = S.dev, X = IKD();
    const parts = arg.split(':'), cmd = parts[0], a = parts[1], b = parts[2];
    let close = false;
    switch (cmd) {
      case 'tab': D.tab = TAB_BY_ID[a] ? a : 'ikstate'; ui.devQ = ''; S.devSave(); break;
      case 'q': ui.devQ = ''; break;
      case 'addn': D.addN = parseInt(a, 10) || 10; S.devSave(); break;
      case 'hud': S.applyHudScale(parseFloat(a)); S.devSave(); break;
      case 'savenow': if (S.isekai) S.isekai.save(); ui.msg('開発者ツール: セーブした', 'good'); break;
      case 'opensave': ui.openPanel('save', true); return;
      case 'hour':
        if (a === '+3') st.hour += 3; else st.hour = parseFloat(a);
        if (st.hour >= 24) { st.hour -= 24; st.day++; }
        if (S.isekai && S.isekai.rt) { S.isekai.rt.prevHour = st.hour - 0.001; if (S.isekai.dailyCheck && S.isekai.rt.area === 'town') S.isekai.dailyCheck(); }
        break;
      case 'day':
        st.day++; st.hour = 6;
        if (S.isekai && S.isekai.rt) { S.isekai.rt.prevHour = st.hour; if (S.isekai.dailyCheck && S.isekai.rt.area === 'town') S.isekai.dailyCheck(); }
        break;
      case 'ikgold': if (!X) break; if (a === 'set') X.setGold(b != null ? parseFloat(b) : inputVal('devGoldIn', 0)); else X.addGold(parseFloat(b) || 0); break;
      case 'iklv': if (!X) break; X.setLv(a === 'max' ? S.IKD.MAX_LV : a === '+1' ? st.isekai.lv + 1 : inputVal('devLvIn', st.isekai.lv)); break;
      case 'ikexp': if (X) X.expToNext(); break;
      case 'iksp': if (X) X.addSp(parseInt(a, 10) || 0); break;
      case 'ikjob': if (X) { X.setJob(a); ui.msg('開発者ツール: 職業を「' + S.isekai.jobName(st.isekai) + '」にした', 'warn'); } break;
      case 'ikstats': if (X) { if (a === 'max') X.maxStats(); else X.rollStats(); } break;
      case 'ikheal': if (X) X.heal(); break;
      case 'ikreset': if (X) X.reset(a); break;
      case 'ikquests': if (X) { const n = X.questsReady(); ui.msg('開発者ツール: 依頼 ' + n + '件を報告待ちにした', 'warn'); } break;
      case 'ikflag': if (X) X.flag(a, b === 'on'); break;
      case 'iklearn': if (X) { const n = X.learnAll(a); ui.msg('開発者ツール: ' + n + '個のスキルを覚えた', 'warn'); } break;
      case 'ikforget': if (X) X.forgetAll(); break;
      case 'ikskill': if (X) X.learn(a, b === 'on'); break;
      case 'ikslot': if (X) X.slot(a, parseInt(b, 10) || 0); break;
      case 'ikitem': if (X) X.item(a, parseInt(b, 10) || D.addN); break;
      case 'ikitem0': if (X) X.itemSet(a, 0); break;
      case 'ikitemsall': if (X) X.itemsAll(D.addN); break;
      case 'ikitemsclear': if (X) X.itemsClear(); break;
      case 'ikownall': if (X) X.ownAll(); break;
      case 'ikequip': if (X) X.equip(a); break;
      case 'ikwarp': {
        if (!X) break;
        const sel = ui.el.panelBody.querySelector && ui.el.panelBody.querySelector('#devIkSpot');
        const id = a || (sel && sel.value) || ui.devIkSpot || 'plaza'; ui.devIkSpot = id;
        const err = X.warp(id); if (err) { ui.msg(err, 'warn'); break; }
        ui.msg('開発者ツール: ' + X.SPOTS.find(s => s[0] === id)[1] + 'へワープした', 'warn'); close = true; break;
      }
      case 'iketype': D.ikSpawnType = a; break;
      case 'en': D.spawnN = parseInt(a, 10); S.devSave(); break;
      case 'ikspawn': { if (!X) break; const err = X.spawn(D.ikSpawnType || 'goblin', D.spawnN || 3); if (err) { ui.msg(err, 'warn'); break; } close = true; break; }
      case 'ikboss': { if (!X) break; const err = X.summonBossEvent(a); if (err) { ui.msg(err, 'warn'); break; } close = true; break; }
      case 'ikkill': { if (!X) break; const n = X.killAll(); ui.msg('開発者ツール: 敵を ' + n + '体 倒した', 'warn'); break; }
      case 'magic': case 'magicall': {
        const IKs = S.isekai;
        if (!(inIk() && IKs)) break;
        ui.closePanel();
        if (cmd === 'magic') IKs.devMagic(a); else IKs.devMagicAll();
        return;
      }
      case 'magicq':
        D.magicQ = S.clamp(parseInt(a, 10) || 0, 0, 2);
        if (S.isekai && S.isekai._mfx) S.isekai._mfx.quality = D.magicQ;
        S.devSave(); break;
      case 'magicclear':
        if (S.isekai && S.isekai._mfx) { S.isekai._mfx.clear(); if (S.isekai.rt && S.isekai.rt.chant) S.isekai.rt.chant = null; if (S.isekai.updateScreenFx) S.isekai.updateScreenFx(); }
        break;
      case 'magicchant': S.IK_EXPLOSION_CHANT = S.IK_EXPLOSION_CHANT_DEF; D.magicChant = null; S.devSave(); break;
      case 'vmw': if (S.isekai) S.isekai.devVmWeapon = a === 'reset' ? null : a; break;
      case 'wcol': {
        const IKs = S.isekai; if (!IKs) break;
        IKs.devWandColor = a === 'reset' ? null : (parseInt(a, 10) || 0);
        const m = IKs.vmModel;
        if (m) { if (IKs.devWandColor == null) m.api.resetColor(); else m.api.setColor(IKs.devWandColor); m.colorT = 0; }
        break;
      }
      case 'wandq': D.wandQ = a === 'lite' ? 'lite' : 'high'; S.devSave(); if (S.isekai) S.isekai.vmKind = null; break;
    }
    if (close) ui.closePanel(); else if (ui.panel) ui.renderPanel();
  };

  ui.DEV_TABS = DEV_TABS;
  Object.assign(S._ui = S._ui || {}, { devHTML });
})(SKY);
