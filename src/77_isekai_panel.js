/* ==== 77_isekai_panel.js ====
 * 隠しエリア：パネル・ボタンの処理・HUD
 * build.py が番号順につないで 灰空の航路.html を作る。どこに何があるかは README.md を参照。
 */
(function (S) {
  const { $, D, IK, K, W, choose, esc, registerHTML } = S._ikt;  // ← ファイル間の共有（README「ファイルをまたぐ名前」参照）
  const { snd, talkHTML, ui } = S._ikt;  // ← ファイル間の共有（README「ファイルをまたぐ名前」参照）
  // ================= パネル =================
  IK.panelTitle = function (n) {
    const T = { 'ik-talk': IK.dlg ? IK.dlg.name : '', 'ik-register': '冒険者登録', 'ik-card': '冒険者カード', 'ik-quests': '受けている依頼', 'ik-board': 'クエスト掲示板', 'ik-shop-w': '武器と防具 ガンツ', 'ik-shop-m': '魔道具店', 'ik-pause': '一時停止', 'ik-help': '操作方法（異世界）', 'ik-map': '地図（' + D.TOWN_NAME + 'と周辺）' };
    return T[n] || '';
  };
  IK.panelHTML = function (n) {
    if (n === 'ik-talk') return talkHTML();
    if (n === 'ik-register') return registerHTML();
    if (n === 'ik-card') return cardHTML();
    if (n === 'ik-quests') return questsHTML();
    if (n === 'ik-board') return boardHTML();
    if (n === 'ik-shop-w') return shopWHTML();
    if (n === 'ik-shop-m') return shopMHTML();
    if (n === 'ik-pause') return pauseHTML();
    if (n === 'ik-help') return helpHTML();
    if (n === 'ik-map') return '<div class="mapwrap"><canvas id="ikMap" width="900" height="620"></canvas><div class="maplegend"><span><i class="lg me"></i>あなた</span><span class="dim">建物・狩り場・墓地・丘の位置</span></div></div>';
    return '';
  };
  IK.afterRender = function (n) { if (n === 'ik-map') drawMap(); };
  IK.panelKey = n => n === 'ik-card' ? 'Tab' : n === 'ik-quests' ? 'J' : n === 'ik-map' ? 'M' : 'Esc';
  const bar = (v, max, cls) => '<div class="pbar ' + (cls || '') + '"><i style="width:' + Math.max(0, Math.min(100, v / max * 100)).toFixed(1) + '%"></i></div>';
  function cardHTML() {
    const ik = K(), rt = IK.rt;
    const mhp = IK.maxHp(ik), mmp = IK.maxMp(ik);
    let h = '<div class="cols"><div>';
    h += '<div class="ikcardhead"><div class="ikjobname">' + esc(IK.jobName(ik)) + '</div><div>Lv <b>' + ik.lv + '</b></div></div>';
    if (ik.registered) h += '<div class="lbl"><span>経験値</span><span class="num">' + ik.exp + ' / ' + D.needExp(ik.lv) + '</span></div>' + bar(ik.exp, D.needExp(ik.lv));
    else h += '<p class="small warn">まだ冒険者登録をしていない。町の冒険者ギルドの受付で登録しよう（' + D.REG_FEE + 'G）。</p>';
    h += '<div class="lbl"><span>体力</span><span class="num">' + Math.ceil(ik.hp) + ' / ' + mhp + '</span></div>' + bar(ik.hp, mhp);
    h += '<div class="lbl"><span>魔力</span><span class="num">' + Math.floor(ik.mp) + ' / ' + mmp + '</span></div>' + bar(ik.mp, mmp, 'mp');
    if (ik.stats) { h += '<table class="ikstats">'; for (const [k, nm] of D.STATS) h += '<tr><td>' + nm + '</td><td class="num"><b>' + IK.stat(ik, k) + '</b></td></tr>'; h += '</table>'; }
    h += '<p>所持金 <b>' + ik.gold + 'G</b>' + (ik.debt > 0 ? '　<span class="warn">借金 ' + ik.debt + 'G</span>' : '') + '</p>';
    h += '<div class="sub">装備</div><div class="rowbtns">';
    for (const id in ik.owned) if (D.WEAPONS[id]) h += '<button ' + (ik.weapon === id ? '' : 'class="ghost" ') + 'data-act="ik-eqw" data-arg="' + id + '">' + esc(D.WEAPONS[id].name) + '</button>';
    h += '</div><div class="rowbtns">';
    for (const id in ik.owned) if (D.ARMORS[id]) h += '<button ' + (ik.armor === id ? '' : 'class="ghost" ') + 'data-act="ik-eqa" data-arg="' + id + '">' + esc(D.ARMORS[id].name) + '</button>';
    h += '</div><div class="sub">持ち物</div><table class="items">';
    let any = false;
    for (const k of D.ITEM_ORDER) {
      const n = ik.items[k] || 0;
      if (n <= 0) continue; any = true;
      h += '<tr><td class="iname" title="' + esc(D.ITEMS[k].desc) + '">' + esc(D.ITEMS[k].name) + '</td><td class="num">×' + n + '</td><td class="acts">' + (k === 'potion' || k === 'ether' ? '<button data-act="ik-use" data-arg="' + k + '">使う</button>' : '') + '</td></tr>';
    }
    if (!any) h += '<tr><td class="dim">何も持っていない</td></tr>';
    h += '</table>';
    const kk = Object.keys(ik.kills);
    if (kk.length) h += '<div class="sub">討伐記録</div><p class="small">' + kk.map(k => esc(D.ENEMIES[k] ? D.ENEMIES[k].name : k) + ' ' + ik.kills[k]).join('　') + '</p>';
    h += '</div><div><div class="ikcardhead"><div class="sub" style="margin:0">スキル</div><div>スキルポイント <b>' + ik.sp + '</b></div></div>';
    h += '<p class="dim small">得意な職業のスキルは安く、強く、魔力の消費も少ない。反対の職業のスキルは覚えられない。覚えたスキルは［1］〜［5］に割り当てて使う。</p><div class="ikskills">';
    for (const cat of D.CAT_ORDER) {
      const list = D.SKILLS.filter(s => s.cat === cat);
      if (cat === 'unique' && !list.some(s => ik.skills[s.id])) continue;
      h += '<div class="rgname">' + D.CATS[cat] + '</div>';
      for (const sk of list) {
        if (cat === 'unique' && !ik.skills[sk.id]) continue;
        const s = IK.skillStatus(ik, sk), fav = IK.favored(ik, sk);
        const cost = sk.mp ? '魔力' + IK.mpCost(ik, sk) : sk.st ? 'スタミナ' + IK.stCost(ik, sk) : sk.kind === 'explosion' ? '魔力すべて' : sk.kind === 'passive' ? '常に効果' : '';
        h += '<div class="ikskill ' + s.state + '"><div class="ikskn"><b>' + esc(sk.name) + '</b>' + (sk.tier ? '<span class="tier">' + sk.tier + '</span>' : '') + (fav ? '<span class="fav">得意</span>' : '') + (sk.home ? '<span class="home">持ち帰れる</span>' : '') + '<span class="dim small">　' + cost + (sk.owner && D.JOBS[sk.owner] ? '・' + D.JOBS[sk.owner].name : '') + '</span>' +
          '<p class="small">' + esc(sk.desc) + '</p>' + (s.reason ? '<p class="small ' + (s.state === 'forbid' ? 'bad' : 'dim') + '">' + esc(s.reason) + '</p>' : '') + '</div><div class="acts">';
        if (s.state === 'ok' || s.state === 'nosp') h += '<button data-act="ik-learn" data-arg="' + sk.id + '"' + (s.state === 'nosp' ? ' disabled' : '') + '>覚える（SP ' + s.cost + '）</button>';
        else if (s.state === 'learned' && sk.kind !== 'passive') {
          for (let i = 0; i < 5; i++) h += '<button class="slot' + (ik.slots[i] === sk.id ? ' on' : ' ghost') + '" data-act="ik-slot" data-arg="' + sk.id + ':' + i + '">' + (i + 1) + '</button>';
        } else if (s.state === 'learned') h += '<span class="good small">習得済み</span>';
        h += '</div></div>';
      }
    }
    return h + '</div></div></div>';
  }
  function questsHTML() {
    const ik = K();
    const ids = Object.keys(ik.quests.active);
    if (!ids.length) return '<p>受けている依頼はない。冒険者ギルドのクエスト掲示板で受けられる（同時に3つまで）。</p>';
    let h = '';
    for (const id of ids) {
      const q = D.QUEST[id], ready = IK.questReady(id);
      h += '<div class="poi"><b>' + esc(q.name) + '</b><span class="' + (ready ? 'good' : 'dim') + '">' + esc(IK.questProgText(id)) + (ready ? '　報告できる' : '') + '</span><span class="dim small">　報酬 ' + q.reward + 'G・EXP ' + q.exp + '</span><p>' + esc(q.desc) + '</p><div class="rowbtns"><button class="ghost" data-act="ik-abandon" data-arg="' + id + '">あきらめる</button></div></div>';
    }
    return h;
  }
  function boardHTML() {
    const ik = K(), list = IK.boardList();
    const n = Object.keys(ik.quests.active).length;
    let h = '<p class="small dim">受けている依頼 ' + n + ' / 3。終わったらギルドの受付で報告すると報酬がもらえる。討伐の経験値は倒したときにもらえる。</p>';
    if (!list.length) h += '<p>今日の依頼はもうない。また明日来よう。</p>';
    for (const q of list) h += '<div class="poi"><b>' + esc(q.name) + '</b><span class="dim small">報酬 ' + q.reward + 'G・EXP ' + q.exp + (q.minLv ? '・Lv' + q.minLv + '以上' : '') + '</span><p>' + esc(q.desc) + '</p><div class="rowbtns"><button data-act="ik-accept" data-arg="' + q.id + '"' + (n >= 3 ? ' disabled' : '') + '>受ける</button></div></div>';
    const act = Object.keys(ik.quests.active);
    if (act.length) h += '<div class="sub">受けている依頼</div>' + act.map(id => '<p class="small">' + esc(D.QUEST[id].name) + '　' + esc(IK.questProgText(id)) + '</p>').join('');
    return h;
  }
  function shopWHTML() {
    const ik = K();
    let h = '<p class="small">所持金 <b>' + ik.gold + 'G</b>' + (ik.skills.s_haggle ? '　<span class="good">値切り: 15%引き</span>' : '') + '</p><div class="cols"><div><div class="sub">武器</div><table class="items">';
    for (const id of D.SHOP_WEAPONS) {
      const w = D.WEAPONS[id], own = ik.owned[id];
      h += '<tr><td class="iname">' + esc(w.name) + '<div class="dim small">攻撃 ' + w.dmg + (w.magic ? '・魔法 ×' + w.magic : '') + '</div></td><td class="num">' + (own ? '' : IK.price(w.price) + 'G') + '</td><td class="acts"><button ' + (own && ik.weapon === id ? 'disabled ' : '') + 'data-act="ik-buy" data-arg="w:' + id + '">' + (own ? (ik.weapon === id ? '装備中' : '装備する') : '買う') + '</button></td></tr>';
    }
    h += '</table></div><div><div class="sub">防具</div><table class="items">';
    for (const id of D.SHOP_ARMORS) {
      const a = D.ARMORS[id], own = ik.owned[id];
      h += '<tr><td class="iname">' + esc(a.name) + '<div class="dim small">ダメージ -' + Math.round(a.def * 100) + '%' + (a.metal ? '・金属（カエルが嫌う）' : '') + (a.heavy ? '・少し重い' : '') + '</div></td><td class="num">' + (own ? '' : IK.price(a.price) + 'G') + '</td><td class="acts"><button ' + (own && ik.armor === id ? 'disabled ' : '') + 'data-act="ik-buy" data-arg="a:' + id + '">' + (own ? (ik.armor === id ? '装備中' : '装備する') : '買う') + '</button></td></tr>';
    }
    return h + '</table></div></div>';
  }
  function shopMHTML() {
    const ik = K();
    const list = D.MAGIC_SHOP.slice();
    if (ik.registered && ik.job === 'necro') D.NECRO_SHOP.forEach(id => list.push(id));
    let h = '<p class="small">所持金 <b>' + ik.gold + 'G</b>' + (ik.skills.s_haggle ? '　<span class="good">値切り: 15%引き</span>' : '') + '</p><table class="items">';
    for (const id of list) {
      const it = D.ITEMS[id], have = ik.items[id] || 0, once = it.necro && have > 0;
      h += '<tr><td class="iname">' + esc(it.name) + (it.necro ? '<span class="fav">死霊術師向け</span>' : '') + '<div class="dim small">' + esc(it.desc) + '</div></td><td class="num">' + IK.price(it.price) + 'G</td><td class="num dim">' + (have ? '所持 ' + have : '') + '</td><td class="acts"><button ' + (once ? 'disabled ' : '') + 'data-act="ik-buy" data-arg="i:' + id + '">' + (once ? '所持' : '買う') + '</button></td></tr>';
    }
    return h + '</table>';
  }
  function pauseHTML() {
    return '<div class="menu"><button data-act="resume">冒険を続ける</button><button data-act="open" data-arg="ik-card">冒険者カード</button><button data-act="open" data-arg="ik-quests">受けている依頼</button>' +
      '<button data-act="open" data-arg="ik-map">地図</button><button data-act="open" data-arg="ik-help">操作方法</button><button data-act="open" data-arg="settings">設定</button>' +
      '<button data-act="open" data-arg="save">セーブコード</button><button data-act="open" data-arg="dev" class="devbtn">開発者ツール</button><button class="ghost" data-act="totitle">タイトルへ戻る（自動セーブ）</button></div>' +
      '<p class="dim small center">異世界では、宿屋・馬小屋で寝たときと、ときどき自動でセーブされます。</p>';
  }
  function helpHTML() {
    const row = (k, t) => '<tr><td><kbd>' + k.split('+').join('</kbd> <kbd>') + '</kbd></td><td>' + t + '</td></tr>';
    return '<div class="cols"><div><div class="sub">動く・戦う</div><table class="keys">' + row('W+A+S+D', '移動') + row('マウス', '見回す') + row('Space', 'ジャンプ（飲み込まれたら連打）') + row('Shift', '走る') + row('E', '話す・調べる') + row('左クリック', '武器で攻撃') +
      row('1+2+3+4+5', 'スキルを使う（冒険者カードで割り当て）') + row('R', '回復ポーション') + row('T', '魔力ポーション') + '</table></div><div><div class="sub">いつでも</div><table class="keys">' + row('Tab', '冒険者カード（能力値・スキル・装備）') + row('J', '受けている依頼') + row('M', '地図') + row('Esc', '一時停止') + '</table>' +
      '<p class="small">流れ: ギルドで登録 → 掲示板で依頼を受ける → 町の外で魔物を倒してレベルを上げる → スキルポイントでスキルを覚える → 受付で報告して報酬をもらう。宿屋で寝ると回復とセーブ。天界へは町の北の光の階段から戻れる。</p>' +
      '<p class="small dim">ここで覚えた初級魔法（水・火・風）は、飛行艇の世界でも使える。</p></div></div>';
  }
  function drawMap() {
    const cv = $('ikMap');
    if (!cv || !cv.getContext) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const Wc = cv.width, Hc = cv.height, sc = Math.min(Wc, Hc) / (W.BOUND * 2 + 40);
    const toS = (x, z) => [Wc / 2 + x * sc, Hc / 2 + z * sc];
    ctx.fillStyle = '#3d5a2e'; ctx.fillRect(0, 0, Wc, Hc);
    ctx.fillStyle = '#4a6a36';
    const [hx, hy] = toS(W.HILL.x, W.HILL.z); ctx.beginPath(); ctx.arc(hx, hy, W.HILL.r * sc, 0, Math.PI * 2); ctx.fill();
    // 道
    ctx.strokeStyle = '#a08a5a'; ctx.lineWidth = 5;
    ctx.beginPath(); let a = toS(0, W.TOWN); ctx.moveTo(a[0], a[1]); a = toS(0, 230); ctx.lineTo(a[0], a[1]); ctx.stroke();
    ctx.beginPath(); a = toS(-90, 128); ctx.moveTo(a[0], a[1]); a = toS(140, 128); ctx.lineTo(a[0], a[1]); ctx.stroke();
    ctx.beginPath(); a = toS(W.TOWN, 0); ctx.moveTo(a[0], a[1]); a = toS(160, -20); ctx.lineTo(a[0], a[1]); a = toS(W.HILL.x, W.HILL.z); ctx.lineTo(a[0], a[1]); ctx.stroke();
    ctx.beginPath(); a = toS(0, -W.TOWN); ctx.moveTo(a[0], a[1]); a = toS(0, W.STAIRS.z); ctx.lineTo(a[0], a[1]); ctx.stroke();
    // 町
    const [tx, ty] = toS(-W.TOWN, -W.TOWN);
    ctx.fillStyle = '#9a9488'; ctx.fillRect(tx, ty, W.TOWN * 2 * sc, W.TOWN * 2 * sc);
    ctx.strokeStyle = '#5a5448'; ctx.lineWidth = 3; ctx.strokeRect(tx, ty, W.TOWN * 2 * sc, W.TOWN * 2 * sc);
    ctx.fillStyle = '#6a5040';
    for (const h of W.houses) { const [x, y] = toS(h.x - h.w / 2, h.z - h.d / 2); ctx.fillRect(x, y, h.w * sc, h.d * sc); }
    ctx.font = 'bold 13px "Zen Kaku Gothic New", sans-serif'; ctx.textAlign = 'center';
    const label = (x, z, t, c) => { const [sx, sy] = toS(x, z); ctx.fillStyle = 'rgba(0,0,0,0.55)'; const w = ctx.measureText(t).width + 8; ctx.fillRect(sx - w / 2, sy - 9, w, 18); ctx.fillStyle = c || '#f4ecd8'; ctx.fillText(t, sx, sy + 5); };
    label(W.guild.x, W.guild.z, '冒険者ギルド', '#ffd890'); label(30, -12, '武器屋'); label(30, 14, '魔道具店'); label(-31, -6, '宿屋'); label(-31, 16, '馬小屋'); label(0, 6, '広場');
    label(W.STAIRS.x, W.STAIRS.z - 6, '光の階段（天界へ）', '#fff0b0');
    label(W.HILL.x, W.HILL.z - 12, '東の丘（正午に爆発）', '#ffb080');
    const ik = K();
    for (const z of W.ZONES) {
      const active = Object.keys(ik.quests.active).some(id => D.QUEST[id].target === z.type);
      if (z.onlyQuest && !ik.quests.active[z.onlyQuest]) continue;
      const [zx, zy] = toS(z.x, z.z);
      ctx.strokeStyle = active ? '#ffb040' : 'rgba(244,236,216,0.5)'; ctx.lineWidth = active ? 3 : 1.5; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.arc(zx, zy, z.r * sc, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      label(z.x, z.z, z.name + '（' + D.ENEMIES[z.type].name + (z.night ? '・夜' : '') + '）', active ? '#ffcf80' : '#e8e0c8');
    }
    // 自分
    const p = IK.p, [px, py] = toS(p.x, p.z);
    ctx.save(); ctx.translate(px, py); ctx.rotate(-p.yaw); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#f4ecd8'; ctx.font = '12px sans-serif'; ctx.textAlign = 'left'; ctx.fillText('北 ↑', 12, 20);
  }

  // ---- ボタンの処理 ----
  IK.action = function (act, arg) {
    const ik = K();
    switch (act) {
      case 'ik-next': IK.talkNext(); break;
      case 'ik-ch': choose(+arg); break;
      case 'ik-reg': {
        if (IK.register(arg)) {
          snd('discover');
          const name = IK.jobName(ik);
          IK.say('受付嬢セレナ', ['……はい、登録完了です。職業は「' + name + '」ですね。', 'これが冒険者カードです。倒した魔物や経験値は自動で記録されます。レベルが上がるとスキルポイントがもらえるので、カードからスキルを覚えてくださいね。', 'あちらの掲示板に依頼が貼ってあります。冒険者ギルドへようこそ！ これからの活躍を期待しています！']);
          ui('tip', '冒険者になった！ ［Tab］で冒険者カードを開いてスキルを覚えよう（今はSP ' + ik.sp + '）。依頼は西の壁の掲示板で受けられる。');
          IK.save();
        }
        break;
      }
      case 'ik-learn': IK.learn(arg); S.ui.renderPanel(); break;
      case 'ik-slot': { const [id, i] = arg.split(':'); IK.setSlot(id, +i); S.ui.renderPanel(); break; }
      case 'ik-eqw': if (ik.owned[arg]) ik.weapon = arg; S.ui.renderPanel(); break;
      case 'ik-eqa': if (ik.owned[arg]) ik.armor = arg; S.ui.renderPanel(); break;
      case 'ik-use': IK.useItem(arg); S.ui.renderPanel(); break;
      case 'ik-accept': IK.acceptQuest(arg); S.ui.renderPanel(); break;
      case 'ik-abandon': IK.abandonQuest(arg); S.ui.renderPanel(); break;
      case 'ik-buy': { const [k, id] = arg.split(':'); IK.buy(k, id); S.ui.renderPanel(); break; }
    }
  };

  // ================= HUD =================
  IK.hudOn = function (on) {
    const h = $('ikhud');
    if (h && h.classList) h.classList.toggle('hidden', !on);
    const el = S.ui.el;
    if (!el) return;
    el.flight.classList.toggle('on', false);
    el.pack.classList.toggle('dim', !!on);
    if (el.vitals && el.vitals.classList) el.vitals.classList.toggle('ik', !!on);  // v5g: 魔力・経験値・Lv の行を出す
    if (el.keyHint && el.keyHint.classList) el.keyHint.classList.toggle('ik', !!on);
    if (!on && S.ui.setKeyHint) S.ui.setKeyHint([]);
    el.waypoint.textContent = '';
    const tg = $('iktarget'); if (tg && tg.classList && !on) tg.classList.remove('on');
    if (!on) { el.compass.innerHTML = ''; el.vignette.style.opacity = '0'; }
  };
  const pct = (a, b) => { const v = a / b * 100; return (isFinite(v) ? Math.max(0, Math.min(100, v)) : 0).toFixed(1) + '%'; };
  IK.hudT = 0;
  IK.updateHUD = function (dt) {
    const st = S.state, ik = K(), rt = IK.rt, p = IK.p, el = S.ui.el;
    if (!el || !ik) return;
    const mhp = IK.maxHp(ik), mmp = IK.maxMp(ik);
    const low = ik.hp < mhp * 0.3;
    el.vignette.style.opacity = String(Math.min(0.85, rt.hurtT * 1.4 + (low ? 0.25 + Math.sin(rt.t * 5) * 0.1 : 0) + (rt.swallow ? 0.6 : 0)));
    el.vignette.className = rt.swallow ? 'toxic' : '';
    IK.hudT -= dt;
    if (IK.hudT > 0) return;
    IK.hudT = 0.1;
    // 場所
    let place = '天界';
    if (rt.area === 'town') {
      if (Math.max(Math.abs(p.x), Math.abs(p.z)) < W.TOWN) place = Math.abs(p.x - W.guild.x) < W.guild.w / 2 && Math.abs(p.z - W.guild.z) < W.guild.d / 2 ? '冒険者ギルド' : D.TOWN_NAME;
      else {
        place = 'フリュールの郊外';
        for (const z of W.ZONES) if (Math.hypot(p.x - z.x, p.z - z.z) < z.r + 15) place = z.name;
        if (Math.hypot(p.x - W.HILL.x, p.z - W.HILL.z) < W.HILL.r + 10) place = '東の丘';
      }
    }
    el.region.textContent = place;
    const hh = Math.floor(st.hour), mm = Math.floor((st.hour - hh) * 60);
    el.clock.textContent = st.day + '日目 ' + String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
    const exSt = D.EX_STAGES && D.EX_STAGES[rt.area];
    if (exSt) { el.region.textContent = exSt.name; el.weather.textContent = exSt.weather; }
    else el.weather.textContent = rt.area === 'heaven' ? '雲の上' : IK.isNight() ? '夜' : '晴れ';
    S.ui.setGauge(el.hp, el.hpNum, ik.hp, mhp, { low: 0.3, warn: el.hpWarn, lowText: '危険' });
    S.ui.setGauge(el.st, el.stNum, p.stamina, 100, { low: 0.25, out: 0.02, warn: el.stWarn, lowText: '残りわずか', outText: '息切れ' });
    el.vitals.classList.toggle('low', low);
    const stt = [];
    if (rt.swallow) stt.push('飲み込まれている！ ［Space］連打で脱出');
    else if (rt.warn && rt.warn.en && !rt.warn.en.dead) stt.push('◆ ' + rt.warn.en.def.name + (rt.warn.slam ? 'が地ならしの構え！ ジャンプでかわせ' : 'が攻撃の構え！ 下がってかわせ'));
    if (rt.collapseT > 0) stt.push('魔力切れで動けない（あと' + Math.ceil(rt.collapseT) + '秒）');
    if (rt.sealT > 0) stt.push('魔法封印 ' + Math.ceil(rt.sealT) + '秒');
    if (ik.nina.carried) stt.push('ニーナをおぶっている（広場へ）');
    const bn = { bless: '祝福', rage: '狂化', guard: '防御姿勢', hide: '潜伏' };
    for (const k in rt.buffs) stt.push(bn[k] + ' ' + Math.ceil(rt.buffs[k]) + '秒');
    if (rt.allies.length) stt.push('アンデッドの仲間 ' + rt.allies.length);
    el.hazard.textContent = stt.join('　');
    el.flight.classList.toggle('on', false);
    el.pack.classList.toggle('dim', true);
    // 魔力・レベル・お金
    S.ui.setGauge($('ikMpBar'), $('ikMpNum'), ik.mp, mmp, { floor: true, low: 0.2, warn: $('ikMpWarn'), lowText: '残りわずか' });
    const lv = $('ikLv'); if (lv) lv.textContent = IK.jobName(ik) + '　Lv ' + ik.lv + (ik.sp > 0 && ik.registered ? '　SP ' + ik.sp : '');
    const need = D.needExp(ik.lv);
    S.ui.setGauge($('ikExpBar'), $('ikExpNum'), ik.registered ? ik.exp : 0, need, { floor: true, text: !ik.registered ? 'ギルド登録で使える' : ik.lv >= D.MAX_LV ? '最大' : undefined });
    const gd = $('ikGold'); if (gd) gd.textContent = ik.gold + 'G' + (ik.debt > 0 ? '（借金 ' + ik.debt + 'G）' : '');
    const it = $('ikItems'); if (it) it.innerHTML = '<kbd>R</kbd>回復 <b>' + (ik.items.potion || 0) + '</b>　<kbd>T</kbd>魔力 <b>' + (ik.items.ether || 0) + '</b>　' + esc(IK.weapon().name) + '・' + esc(D.ARMORS[ik.armor].name);
    // スキル欄
    const hb = $('ikBar');
    if (hb) {
      let h = '';
      for (let i = 0; i < 5; i++) {
        const id = ik.slots[i], sk = id && D.SKILL[id];
        const cd = id && rt.cds[id] > 0 ? rt.cds[id] : 0;
        const blocked = sk && sk.cat === 'magic' && (rt.sealT > 0 || rt.buffs.rage > 0);
        const cost = sk ? (sk.kind === 'explosion' ? '全' : sk.mp ? IK.mpCost(ik, sk) : sk.st ? 'ス' + IK.stCost(ik, sk) : '') : '';
        const short = sk && (sk.kind === 'explosion' ? ik.mp < mmp * 0.7 : IK.mpCost(ik, sk) > ik.mp);
        h += '<div class="iks' + (sk ? '' : ' empty') + (cd || blocked || short ? ' cool' : '') + '"><kbd>' + (i + 1) + '</kbd><span>' + (sk ? esc(sk.name) : '―') + '</span>' + (cost !== '' && sk ? '<i>' + cost + '</i>' : '') + (cd ? '<b>' + Math.ceil(cd) + '</b>' : '') + '</div>';
      }
      hb.innerHTML = h;
    }
    // 狙っている敵
    const tg = $('iktarget');
    if (tg) {
      const en = rt.target;
      if (en && !en.dead) { tg.classList.add('on'); tg.innerHTML = '<span>' + esc(en.def.name) + '</span><div class="bar"><i style="width:' + pct(en.hp, en.def.hp) + '"></i></div>'; }
      else tg.classList.remove('on');
    }
    // 操作ヒント
    const itx = rt.interact;
    el.prompt.innerHTML = itx ? '<kbd>E</kbd>' + esc(itx.label) : '';
    el.prompt.classList.remove('empty');
    el.cross.style.opacity = '1';
    el.waypoint.textContent = '';
    renderCompass();
    S.ui.renderMsgs();
    if (S.ui.setKeyHint) {
      const kh = [['Tab', 'カード'], ['M', '地図'], ['J', '依頼']];
      if (ik.skills && ik.skills.m_teleport) kh.push(['G', '転移先']);
      S.ui.setKeyHint(kh);
    }
  };
  const DIRS = [['北', 0], ['北東', -Math.PI / 4], ['東', -Math.PI / 2], ['南東', -Math.PI * 3 / 4], ['南', Math.PI], ['南西', Math.PI * 3 / 4], ['西', Math.PI / 2], ['北西', Math.PI / 4]];
  function renderCompass() {
    const p = IK.p, rt = IK.rt, ik = K(), el = S.ui.el;
    const span = 1.35;
    let html = '';
    const put = (b, cls, label) => { const rel = S.angDiff(p.yaw, b); if (Math.abs(rel) > span) return; html += '<span class="' + cls + '" style="left:' + (50 - rel / span * 50).toFixed(2) + '%">' + label + '</span>'; };
    for (const [n, b] of DIRS) put(b, n.length === 1 ? 'cd main' : 'cd', n);
    for (let i = 0; i < 24; i++) { const b = i / 24 * Math.PI * 2; if (i % 3) put(b, 'tick', ''); }
    const bear = (x, z) => Math.atan2(-(x - p.x), -(z - p.z));
    const dtxt = d => d > 1000 ? (d / 1000).toFixed(1) + 'km' : Math.round(d) + 'm';
    if (rt.area === 'town') {
      const mark = (x, z, label, cls, min) => { const d = Math.hypot(x - p.x, z - p.z); if (d > (min || 12)) put(bear(x, z), 'cm ' + (cls || 'poi'), label + ' ' + dtxt(d)); };
      mark(W.guild.x, W.guild.z + 11, 'ギルド', 'ship');
      if (ik.nina.carried) mark(W.PLAZA.x, W.PLAZA.z, '広場', 'wp');
      else mark(W.STAIRS.x, W.STAIRS.z, '光', 'poi', 30);
      const ns = IK.ninaState();
      if (ns === 'down' || ns === 'hill') mark(W.HILL.x, W.HILL.z, '丘', 'wp', 20);
      for (const id in ik.quests.active) {
        const q = D.QUEST[id];
        const z = q.target && W.ZONES.find(zz => zz.type === q.target);
        if (z && !IK.questReady(id)) mark(z.x, z.z, '◆', 'wp', z.r);
        if (q.type === 'deliver') { const a = ik.quests.active[id]; if (a.stage === 'pickup') mark(23, -12, '◆武器屋', 'wp', 5); if (a.stage === 'carry') mark(-23, -6, '◆宿屋', 'wp', 5); }
        if (q.type === 'talk' && !IK.questReady(id)) { const a = ik.quests.active[id]; if (a.stage === 'royd') mark(-11.5, W.guild.z + 4.5, '◆ロイド', 'wp', 4); else if (IK.luminaAtBar()) mark(W.guild.x + 6.6, W.guild.z - 0.4, '◆ルミナ', 'wp', 4); else mark(4, W.STAIRS.z + 4, '◆ルミナ', 'wp', 4); }
        if (q.type === 'watch' && !IK.questReady(id)) mark(W.HILL.x, W.HILL.z, '◆丘', 'wp', 40);
        if (IK.questReady(id)) mark(W.guild.x, W.guild.z, '◆報告', 'wp', 8);
      }
      if (ik.skills.t_sense) for (const en of rt.enemies) { if (en.dead) continue; const d = Math.hypot(en.x - p.x, en.z - p.z); if (d < 60 && d > 3) put(bear(en.x, en.z), 'cm enemy', '●'); }
    }
    el.compass.innerHTML = html;
  }
  Object.assign(S._ikt = S._ikt || {}, {  // ← ファイル間の共有（README「ファイルをまたぐ名前」参照）
    bar
  });
})(SKY);
