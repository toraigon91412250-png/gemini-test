/* ==== 76_isekai_talk.js ====
 * 隠しエリア：会話（女神・受付嬢・酒場・店・宿・ニーナ）・依頼・売り買い
 * build.py が番号順につないで 灰空の航路.html を作る。どこに何があるかは README.md を参照。
 */
/* 灰空の航路 — 隠しエリア 会話・画面 */
(function (S) {
  const bar = (...args) => S._ikt.bar(...args);  // ← ファイル間の共有（README「ファイルをまたぐ名前」参照）
  const D = S.IKD, IK = S.isekai, W = IK.W;
  const ui = (fn, ...a) => { const u = S.ui; if (u && u[fn]) return u[fn](...a); };
  const snd = (n, o) => { if (S.audio && S.audio.play) S.audio.play(n, o); };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const K = () => S.state.isekai;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const $ = id => document.getElementById(id);

  // ================= 会話 =================
  IK.dlg = null;
  // choices: [[ラベル, 関数], ...]
  IK.say = function (name, lines, choices) {
    IK.dlg = { name, lines: lines.slice(), i: 0, choices: (choices || []).map(c => ({ label: c[0], fn: c[1], dim: c[2] })) };
    if (S.ui.panel === 'ik-talk') S.ui.renderPanel(); else S.ui.openPanel('ik-talk');
  };
  IK.talkNext = function () {
    const d = IK.dlg;
    if (!d) return;
    if (d.i < d.lines.length - 1) { d.i++; S.ui.renderPanel(); snd('click', { vol: 0.5 }); }
    else if (!d.choices.length) S.ui.closePanel();
  };
  function choose(idx) {
    const d = IK.dlg;
    if (!d || !d.choices[idx]) return;
    const c = d.choices[idx];
    IK.dlg = null;
    if (c.fn) c.fn();
    if (!IK.dlg && S.ui.panel === 'ik-talk') S.ui.closePanel();
  }
  IK.choose = choose;
  function talkHTML() {
    const d = IK.dlg;
    if (!d) return '';
    let h = '<div class="iktalk"><p>' + esc(d.lines[d.i]) + '</p></div><div class="ikchoices">';
    if (d.i < d.lines.length - 1) h += '<button data-act="ik-next">次へ <kbd>E</kbd></button>';
    else d.choices.forEach((c, i) => { h += '<button ' + (c.dim ? 'class="ghost" ' : '') + 'data-act="ik-ch" data-arg="' + i + '"><kbd>' + (i + 1) + '</kbd>' + esc(c.label) + '</button>'; });
    return h + '</div>';
  }

  // ---- 女神ルミナ ----
  function necroLine() { const ik = K(); return ik.registered && ik.job === 'necro' ? pick(D.NECRO_COMPLAINTS) : null; }
  function allyLine() { return IK.rt.allies.length ? 'それと！ 後ろの骸骨！ なんでアンデッドなんか連れてるのよ！ 浄化するわよ！？' : null; }
  function giveHint(chance) {
    const ik = K();
    if (Math.random() < chance) {
      const h = D.HINTS[ik.hintIdx % D.HINTS.length]; ik.hintIdx++;
      return ['ふふん、お礼に女神のありがたーいお告げを授けてあげるわ。', h];
    }
    return [pick(['ありがとー！ これで今夜も飲めるわ！', 'わーい！ ……え？ お告げ？ 今日はお休みよ。', 'ぷはーっ！ 生き返る〜！ 女神だけど！'])];
  }
  function luminaGifts(ik, after) {
    const out = [];
    if ((ik.items.ale || 0) > 0) out.push(['お酒をあげる', () => { ik.items.ale--; IK.say('女神ルミナ', ['お、お酒！？ あなた、分かってるじゃない！'].concat(giveHint(0.7)), after ? [['戻る', after]] : []); }]);
    if (ik.gold >= 10) out.push(['お金をあげる（10G）', () => { ik.gold -= 10; IK.say('女神ルミナ', ['え、くれるの！？ 返さなくていいのよね！？'].concat(giveHint(0.45)), after ? [['戻る', after]] : []); }]);
    return out;
  }
  IK.talkLumina = function (first) {
    const st = S.state, ik = K();
    if (first) {
      ik.gold += D.START_GOLD; ik.flags.startGold = 1;
      IK.say('女神ルミナ', [
        'ようこそ、迷える人の子よ。私は女神ルミナ。……って、あれ？ あなた、死んでないじゃない。どうやってここまで来たの？',
        '飛行艇？ 雲の上まで？ ……ふーん、やるじゃない。まあいいわ、せっかくだから、この偉大な女神ルミナ様が案内してあげる！',
        'この門の向こうには、剣と魔法の世界があるの。駆け出しの冒険者が集まる、すてきな町もあるわよ！',
        '向こうではギルドで冒険者登録をして、モンスターを倒して、レベルを上げて、スキルを覚えるの。あとは……えーと、なんだっけ。まあ、行けば分かるわ！',
        '支度金もあげるわね。本当は100ゴールドあったんだけど……ちょっと、ほら、天界も物価が高くて……はい、' + D.START_GOLD + 'ゴールド。',
        'あ、そうそう。向こうで覚えた初級の魔法くらいなら、こっちの世界にも持って帰れるわ。それ以上は……世界のバランスとかあるから、ダメ！',
        '飛行艇は、私がちゃーんと見ておいてあげる。……たぶん。さあ、どうする？'
      ], S.ISEKAI_STANDALONE ? [['異世界へ行く', IK.toTown], ['もう少しここにいる', null, true]] : [['異世界へ行く', IK.toTown], ['今は飛行艇に戻る', IK.toShip, true]]);
      return;
    }
    const lines = [pick(D.LUMINA_IDLE)];
    const nl = necroLine(); if (nl) lines.unshift(nl);
    const ch = S.ISEKAI_STANDALONE ? [['異世界へ行く', IK.toTown], ['タイトルへ戻る', IK.toShip]] : [['異世界へ行く', IK.toTown], ['飛行艇に戻る', IK.toShip]];
    luminaGifts(ik, () => IK.talkLumina(false)).forEach(c => ch.push(c));
    ch.push(['やめる', null, true]);
    IK.say('女神ルミナ', lines, ch);
  };
  IK.talkPortal = function () { IK.say('異世界への門', ['青く光る門だ。向こう側から、にぎやかな町の音が聞こえてくる。'], [['くぐる', IK.toTown], ['やめる', null, true]]); };
  IK.talkPillar = function () { if (S.ISEKAI_STANDALONE) { IK.say('光の柱', ['足元から暖かい光が立ちのぼっている。タイトル画面へ戻ることができそうだ。'], [['タイトルへ戻る', IK.toShip], ['やめる', null, true]]); return; } IK.say('光の柱', ['足元から暖かい光が立ちのぼっている。ここから飛行艇に戻れそうだ。'], [['飛行艇に戻る', IK.toShip], ['やめる', null, true]]); };
  function goBack() {
    if (IK.luminaAtBar()) { IK.toHeaven(); return; }
    IK.say('女神ルミナ', ['えっ、もう帰るの！？ もうちょっとゆっくりしていきなさいよ！', '……ぐすっ。ま、待ってるから。また来なさいよね！ 絶対よ！'], [['天界へ戻る', IK.toHeaven], ['やっぱりやめる', null, true]]);
  }
  IK.talkStairs = function () {
    if (IK.luminaAtBar()) { IK.say('光の階段', ['ルミナはいない。立て札に「酒場にいます　ルミナ」と書いてある……。', '光の階段をのぼれば、天界へ戻れそうだ。'], [['天界へ戻る', IK.toHeaven], ['やめる', null, true]]); return; }
    goBack();
  };
  function talkLuminaTown(it) {
    const ik = K(), bar = it.id === 'luminaBar';
    const lines = bar ? [pick(['ういっく……あら、あなたじゃない。いっしょに飲む？ おごってくれるなら！', 'ここのお酒、最高なのよ〜。ツケだけど！', 'ねぇ聞いて！ 今日ね、宴会芸で酒場じゅうが拍手してくれたの！'])] : [pick(D.LUMINA_IDLE)];
    const nl = necroLine(); if (nl) lines.unshift(nl);
    const al = allyLine(); if (al) lines.push(al);
    const ch = [];
    if (!bar) ch.push(['天界へ戻る', goBack]);
    if (bar) ch.push(['宴会芸を見せてもらう', () => { snd('discover', { vol: 0.6 }); IK.say('女神ルミナ', ['見てなさい！ 女神の宴会芸——「花鳥風月」！', '（扇子から水が噴き出し、花が咲き、鳥の形になって飛んでいった。酒場が大喝采に包まれた）', '……ふふん。チップ？ もちろん全部お酒に変わるわよ！']); }]);
    luminaGifts(ik, () => talkLuminaTown(it)).forEach(c => ch.push(c));
    ch.push(['やめる', null, true]);
    IK.say('女神ルミナ', lines, ch);
  }

  // ---- 受付嬢セレナ ----
  function readyQuests() { const ik = K(); return Object.keys(ik.quests.active).filter(id => IK.questReady(id)); }
  function talkSerena() {
    const ik = K();
    if (!ik.registered) {
      IK.say('受付嬢セレナ', ['冒険者ギルドへようこそ。ご用件は……冒険者登録ですね？', '登録料は' + D.REG_FEE + 'ゴールドになります。登録すると、能力値を測って、職業を選んでいただきます。'], [
        ['登録する（' + D.REG_FEE + 'G）', () => {
          if (ik.gold < D.REG_FEE) { IK.say('受付嬢セレナ', ['……お金が足りないようですね。登録料は' + D.REG_FEE + 'ゴールドです。', '（女神さまに支度金をもらいませんでしたか？ と、目で訴えている）']); return; }
          if (!ik.stats) ik.stats = IK.rollStats();
          S.ui.openPanel('ik-register');
        }],
        ['やめる', null, true]
      ]);
      return;
    }
    const lines = [];
    if ((ik.items.undies || 0) > 0) lines.push('……あの。その荷物から見えている布、なんですか？ いえ、聞かなかったことにします。');
    else lines.push(pick(['いらっしゃいませ。今日も依頼がたくさん来ていますよ。', 'また町の外で爆発が……あ、いえ、なんでもないです。', 'はぁ……あ、すみません。昨日も酔っぱらいの女神さまが騒いでいて……。', '討伐した魔物は、冒険者カードに自動で記録されます。便利ですよね。', 'キャベツの季節は、ギルドがいちばん忙しくなる時期なんです……。']));
    const ch = [];
    const rq = readyQuests();
    if (rq.length) ch.push(['依頼を報告する（' + rq.length + '件）', () => {
      const out = [];
      for (const id of rq) { const r = IK.reportQuest(id); if (r) out.push('「' + D.QUEST[id].name + '」の報酬: ' + r.gold + 'G・EXP ' + r.exp); }
      IK.say('受付嬢セレナ', ['お疲れさまでした！ 報酬をお渡ししますね。'].concat(out), [['戻る', talkSerena]]);
    }]);
    const sellable = IK.sellValue();
    if (sellable > 0) ch.push(['素材を買い取ってもらう（' + sellable + 'G）', () => { const r = IK.sellAll(); IK.say('受付嬢セレナ', r.undies ? ['……はい、合計' + r.gold + 'ゴールドです。', '……下着は、1ゴールドで引き取ります。何も聞きません。'] : ['ありがとうございます。合計' + r.gold + 'ゴールドで買い取りました。'], [['戻る', talkSerena]]); }]);
    if (IK.canPromote(ik)) {
      const a = D.ADV[D.JOBS[ik.job].adv];
      ch.push(['上級職「' + a.name + '」に転職する', () => IK.say('受付嬢セレナ', ['レベル' + ik.lv + '……条件を満たしていますね。「' + a.name + '」に転職しますか？', '転職すると、上級職だけのスキル「' + D.SKILL[a.unique].name + '」を覚えます。' + D.SKILL[a.unique].desc], [['転職する', () => { IK.promote(); IK.say('受付嬢セレナ', ['おめでとうございます！ 今日から' + a.name + 'ですね。ギルド一同、応援しています！']); }], ['やめる', null, true]])]);
    } else if (ik.registered && !ik.adv && D.JOBS[ik.job].adv) {
      ch.push(['転職について聞く', () => IK.say('受付嬢セレナ', ['レベル' + D.PROMOTE_LV + 'になれば、上級職の「' + D.ADV[D.JOBS[ik.job].adv].name + '」に転職できます。今はレベル' + ik.lv + 'ですね。がんばってください！'], [['戻る', talkSerena]])]);
    } else if (ik.job === 'adventurer') {
      ch.push(['転職について聞く', () => IK.say('受付嬢セレナ', ['冒険者は……その、上級職がないんです。', 'でも、どの職業のスキルも覚えられるのは冒険者だけですよ！ ……器用貧乏とも言いますけど。'], [['戻る', talkSerena]])]);
    }
    if (ik.debt > 0 && ik.gold > 0) ch.push(['借金を返す（残り' + ik.debt + 'G）', () => { const pay = Math.min(ik.debt, ik.gold); ik.debt -= pay; ik.gold -= pay; IK.say('受付嬢セレナ', [pay + 'ゴールド、確かにお預かりしました。' + (ik.debt > 0 ? '残りは' + ik.debt + 'ゴールドです。' : '借金はこれで完済です！ よかったですね……！')], [['戻る', talkSerena]]); }]);
    ch.push(['冒険者カードを見る', () => S.ui.openPanel('ik-card')]);
    ch.push(['やめる', null, true]);
    IK.say('受付嬢セレナ', lines, ch);
  }
  function serenaComment(ik) {
    const el = IK.eligibleAdv(ik);
    if (el.length) return 'こ、これは……！ 上級職になれる数値です！ すごい……！ ギルドの皆さーん！ 新人さんが上級職ですよー！';
    if (ik.stats.luk >= 15) return '幸運がとても高いですね……！ ただ、冒険者に幸運はあまり関係ないんですが……。';
    if (ik.stats.int <= 7) return '知力が、その……。あ、いえ！ 冒険者に大事なのは勇気ですから！';
    return '……平均的、ですね。あ、いえ、悪い意味じゃないですよ！？ 基本職から始めて、レベル' + D.PROMOTE_LV + 'で上級職を目指しましょう！';
  }
  function registerHTML() {
    const ik = K(), s = ik.stats;
    const el = IK.eligibleAdv(ik);
    let h = '<p class="iktalk small">受付嬢セレナ「では、この水晶に手をかざしてください。……はい、出ました」</p>';
    h += '<div class="cols"><div><div class="sub">あなたの能力値</div><table class="ikstats">';
    for (const [k, n] of D.STATS) h += '<tr><td>' + n + '</td><td class="num"><b>' + s[k] + '</b></td><td><div class="pbar"><i style="width:' + Math.min(100, s[k] / 18 * 100).toFixed(0) + '%"></i></div></td></tr>';
    h += '</table><p class="iktalk small">セレナ「' + esc(serenaComment(ik)) + '」</p><p class="dim small">登録料' + D.REG_FEE + 'G（所持金 ' + ik.gold + 'G）。職業はあとから変えられません。</p></div><div><div class="sub">職業を選ぶ</div>';
    for (const id of D.JOB_ORDER) {
      const j = D.JOBS[id];
      h += '<div class="ikjob"><div><b>' + j.name + '</b>' + (j.opp ? '<span class="dim small">　反対の職業: ' + D.JOBS[j.opp].name + '</span>' : '') + '<p class="small">' + esc(j.desc) + '</p></div><button data-act="ik-reg" data-arg="' + id + '">この職業にする</button></div>';
      if (j.adv) {
        const a = D.ADV[j.adv], ok = el.indexOf(j.adv) >= 0;
        const req = Object.keys(a.req).map(k => D.STAT_NAME[k] + a.req[k] + '以上').join('・');
        h += '<div class="ikjob adv' + (ok ? ' ok' : '') + '"><div><b>└ 上級職 ' + a.name + '</b><span class="small ' + (ok ? 'good' : 'dim') + '">　' + (ok ? '条件を満たしています！' : '条件: ' + req + '（Lv' + D.PROMOTE_LV + 'で転職も可）') + '</span><p class="small">上級職だけのスキル: ' + esc(D.SKILL[a.unique].name) + '（' + esc(D.SKILL[a.unique].desc) + '）</p></div>' + (ok ? '<button data-act="ik-reg" data-arg="' + j.adv + '">この上級職にする</button>' : '') + '</div>';
      }
    }
    return h + '</div></div>';
  }

  // ---- 酒場・店・宿 ----
  function talkMaster() {
    const ik = K();
    const ch = [
      ['食事をする（8G）体力と魔力が回復', () => {
        if (ik.gold < 8) { IK.say('酒場のマスター', ['金が足りないな。ツケは女神さまだけで手いっぱいだ。']); return; }
        ik.gold -= 8; ik.hp = Math.min(IK.maxHp(ik), ik.hp + IK.maxHp(ik) * 0.6); ik.mp = Math.min(IK.maxMp(ik), ik.mp + IK.maxMp(ik) * 0.3);
        snd('pickup'); IK.say('酒場のマスター', ['今日のおすすめは、カエル肉の唐揚げとキャベツの炒め物だ。', '（おいしい。体力と魔力が回復した）']);
      }],
      ['安い酒を買う（5G）', () => { if (ik.gold < 5) { IK.say('酒場のマスター', ['金が足りないな。']); return; } ik.gold -= 5; ik.items.ale = (ik.items.ale || 0) + 1; snd('pickup'); IK.say('酒場のマスター', ['あいよ。……それ、女神さまに渡すつもりなら、ほどほどにな。'], [['戻る', talkMaster]]); }]
    ];
    if (ik.skills.s_party) ch.push(['宴会芸を披露する', () => IK.partyTrick()]);
    ch.push(['やめる', null, true]);
    IK.say('酒場のマスター', [pick(['いらっしゃい。食事か、酒か？', '冒険の話なら、あそこの掲示板の方が詳しいぞ。', '女神さまのツケ？ ……もう数えるのはやめた。'])], ch);
  }
  function talkGantz() {
    const ik = K(), dq = ik.quests.active.q_deliver;
    if (dq && dq.stage === 'pickup') {
      dq.stage = 'carry'; ik.items.parcel = 1;
      IK.say('ガンツ親方', ['おう、ギルドの使いか。この荷物をマーサのとこに届けてくれ。', '中身？ 鍋だよ、鍋。宿屋の鍋の修理だ。落とすんじゃねえぞ。'], [['武器と防具を見る', () => S.ui.openPanel('ik-shop-w')], ['やめる', null, true]]);
      ui('msg', '預かった荷物を受け取った。宿屋のマーサに届けよう', 'good');
      return;
    }
    IK.say('ガンツ親方', [pick(['なんだ、駆け出しか。冷やかしなら帰りな。……まあ、見ていくくらいならいいぞ。', 'いい鉄が入ったんだ。高えぞ。', '金属の鎧を着とくと、カエルに食われにくいって話だ。ホントかどうかは知らん。'])], [['武器と防具を見る', () => S.ui.openPanel('ik-shop-w')], ['やめる', null, true]]);
  }
  function talkLiese() {
    const ik = K();
    const lines = [pick(['いらっしゃいませ！ 今日もすてきな品物がそろってますよ！ ……売れないんですけど。', 'この前仕入れた「絶対に開かない宝箱」、本当に開かないんですよ！ すごくないですか！？', '今月も赤字で……あ、いえ、こっちの話です！'])];
    if (ik.registered && ik.job === 'necro') lines.push('あら……死霊術師の方ですね。実は、奥にとっておきの品があるんです。ふふ。');
    IK.say('店主リーゼ', lines, [['品物を見る', () => S.ui.openPanel('ik-shop-m')], ['やめる', null, true]]);
  }
  function talkMartha() {
    const ik = K(), dq = ik.quests.active.q_deliver;
    const lines = ['いらっしゃい、こもれび亭へようこそ。泊まっていくかい？'];
    if (dq && dq.stage === 'carry' && ik.items.parcel) {
      dq.stage = 'done'; delete ik.items.parcel;
      lines.unshift('あら、ガンツからの荷物だね！ うちの鍋だよ。助かったよ、ありがとう！');
      ui('msg', '荷物を届けた。ギルドに報告しよう', 'good');
    }
    IK.say('女将マーサ', lines, [
      ['宿に泊まる（' + IK.price(30) + 'G）全回復・セーブ', () => IK.sleep('inn')],
      ['馬小屋で寝る（' + IK.price(3) + 'G）半分回復・セーブ', () => IK.sleep('stable')],
      ['やめる', null, true]
    ]);
  }
  IK.sleep = function (kind) {
    const st = S.state, ik = K();
    const cost = IK.price(kind === 'inn' ? 30 : 3);
    if (ik.gold < cost) { IK.say('女将マーサ', [kind === 'inn' ? 'お金が足りないねえ。馬小屋なら安いよ？' : '馬小屋代も払えないのかい……。今日だけだよ、タダで寝ていきな。'], kind === 'inn' ? [['馬小屋で寝る', () => IK.sleep('stable')], ['やめる', null, true]] : [['ありがたく寝る', () => doSleep('stable', 0)]]); return; }
    doSleep(kind, cost);
  };
  function doSleep(kind, cost) {
    const st = S.state, ik = K(), rt = IK.rt;
    ik.gold -= cost;
    const h = st.hour;
    if (h >= 7) st.day++;
    st.hour = 7;
    const inn = kind === 'inn';
    ik.hp = inn ? IK.maxHp(ik) : Math.max(ik.hp, IK.maxHp(ik) * 0.5);
    ik.mp = inn ? IK.maxMp(ik) : Math.max(ik.mp, IK.maxMp(ik) * 0.5);
    ik.reviveUsed = false; rt.buffs = {}; rt.sealT = 0;
    IK.dailyCheck();
    for (const e of rt.enemies) { if (e.model && e.model.parent) e.model.parent.remove(e.model); }
    rt.enemies = [];
    IK.fillZones();
    rt.prevHour = 7;
    const p = IK.p;
    if (inn) { p.x = -20; p.z = -6; } else { p.x = -31; p.z = 22; }
    p.y = 0; p.yaw = inn ? -Math.PI / 2 : 0;
    S.ui.closePanel(true);
    S.ui.fade(true, '<div class="fbig">' + (inn ? 'ぐっすり眠った' : '藁の上で眠った') + '</div><div class="fsub">' + (inn ? 'ふかふかのベッドで、体力と魔力がすっかり回復した。' : '藁がチクチクする……。体力と魔力が半分ほど回復した。') + '</div>');
    setTimeout(() => S.ui.fade(false), 2200);
    ui('msg', (inn ? '宿屋' : '馬小屋') + 'で一晩休んだ。旅の記録をセーブした', 'good');
    snd('sleep');
    IK.save();
  }
  // ---- ニーナ ----
  function noiseChoice(ch) {
    const ik = K(), q = ik.quests.active.q_noise;
    if (q && q.prog < 1) ch.unshift(['爆裂をやめてくれない？（苦情の依頼）', () => { q.prog = 1; IK.say('爆裂少女ニーナ', ['嫌です。', '……爆裂魔法は、私の生きがいなんです。一日一発。これだけは譲れません。', '（説得は失敗した。でも、話はしたので報告はできそうだ）']); ui('msg', '依頼「騒音の苦情」: ギルドに報告できる', 'good'); }]);
    return ch;
  }
  function talkNina() {
    const ik = K(), ns = IK.ninaState(), n = ik.nina;
    if (ns === 'down') {
      IK.say('爆裂少女ニーナ', ['……う、動けません。魔力を使い果たしました……。', 'あの、町まで……おぶってもらえませんか……？'], noiseChoice([
        ['おぶって町の広場まで連れて行く', () => { n.carried = true; ui('msg', 'ニーナをおぶった。町の広場まで連れて行こう（歩くのが少し遅くなる）', 'good'); if (!ik.flags.carryTip) { ik.flags.carryTip = 1; ui('tip', 'ニーナをおぶっている間は少し遅くなる。町の中央の広場まで行くと下ろせる。'); } }],
        ['そのままにしておく', () => IK.say('爆裂少女ニーナ', ['えっ……ちょ、ちょっと！？ 置いていくんですか！？']), true]
      ]));
      return;
    }
    if (ns === 'hill') { IK.say('爆裂少女ニーナ', ['今は集中しているので、話しかけないでください。……爆裂の時間なんです。', '（正午ちょうどに、あの岩に向かって撃つらしい）'], noiseChoice([['やめる', null, true]])); return; }
    const lines = [pick(['爆裂魔法こそ、最強にして至高の魔法です。', '一日一発。それが私の生き方です。', '撃ったあとに倒れるところまで含めて、爆裂魔法なんです。', '上級魔法？ 覚える気はありません。私のスキルポイントは、すべて爆裂魔法のためにあるのです。'])];
    if (n.aff >= 3 && ik.job === 'mage') lines.push('あなたも、爆裂魔法の素晴らしさが分かってきたはずです。……分かってきましたよね？');
    else if (n.aff >= 1) lines.push('この前はありがとうございました。……また、おぶってもらえると助かります。');
    else lines.push('毎日お昼に、東の丘で撃っています。見に来てもいいですよ。');
    IK.say('爆裂少女ニーナ', lines, noiseChoice([['やめる', null, true]]));
  }
  IK.ninaThanks = function () {
    const ik = K(), n = ik.nina;
    snd('discover', { vol: 0.5 });
    let lines;
    if (n.aff === 1) lines = ['……ありがとうございます。あなた、いい人ですね。', '私はニーナ。爆裂魔法を愛する魔法使いです。……覚えておいてください。'];
    else if (n.aff === 2) lines = ['今日もありがとうございました。……毎日なんですけど、いいですか？', 'あなたの背中、意外と安心します。'];
    else if (n.aff === 3) {
      ik.flags.explosionHint = 1;
      lines = ['三回も運んでもらいました。……あなたには特別に、爆裂魔法の真髄を教えてあげます！', '大切なのは、魔力をすべて注ぎこむ覚悟。それと、撃ったあとに倒れる覚悟です！'];
      if (ik.registered && ik.job === 'mage') lines.push('冒険者カードを見てください。爆裂魔法の欄が開いたはずです。……上級魔法の「爆発」を覚えたあとで、覚えられますよ。');
      else if (ik.registered && ik.job === 'berserker') lines.push('……狂戦士じゃ覚えられませんけど。残念です。本当に残念です。');
      else lines.push('……魔法使いの系統じゃないと覚えられませんけど。でも、見に来るのはいつでも歓迎です。');
      ui('msg', '爆裂魔法の手がかりを得た', 'good');
    } else lines = [pick(['今日もありがとうございました。明日もお願いします。', '……ふふ。今日の爆裂、見てくれましたか？', 'あなたがいると、安心して爆裂できます。'])];
    IK.say('爆裂少女ニーナ', lines);
    IK.save();
  };
  function talkFolk() {
    IK.say('町の人', [pick([
      'この町は駆け出し冒険者の町さ。みんな最初はここから始めるんだ。',
      'キャベツの季節になると、町じゅうが大騒ぎだよ。キャベツが空を飛ぶからね。',
      '東の丘の爆音？ ……もう慣れたよ。お昼の時報みたいなもんさ。',
      'ギルドの受付のセレナさん、いつも疲れた顔してるよね。',
      '魔道具店？ 変な物ばかり売ってるけど、店主はいい人だよ。',
      '南の草原のカエルには気をつけな。丸呑みにされるぞ。',
      '夜の墓地には近づかない方がいい。骸骨が歩いてるって話だ。',
      'あの金髪の女神さま、毎晩酒場で宴会芸をやってるよ。うまいんだ、これが。'
    ])]);
  }
  IK.TALK = {
    lumina: () => IK.talkLumina(false), luminaTown: talkLuminaTown, serena: talkSerena, master: talkMaster,
    gantz: talkGantz, liese: talkLiese, martha: talkMartha, nina: talkNina, folk: talkFolk
  };

  // ================= 依頼 =================
  IK.boardList = function () {
    const ik = K(), st = S.state;
    return D.QUESTS.filter(q => !ik.quests.active[q.id] && ik.quests.done[q.id] !== st.day && !(q.once && ik.quests.done[q.id] !== undefined) && (!q.minLv || ik.lv >= q.minLv) && (!q.needFlag || ik.flags[q.needFlag]));
  };
  IK.acceptQuest = function (id) {
    const ik = K(), q = D.QUEST[id];
    if (!q || ik.quests.active[id]) return;
    if (Object.keys(ik.quests.active).length >= 3) { ui('msg', '同時に受けられる依頼は3つまで', 'warn'); snd('deny'); return; }
    ik.quests.active[id] = { prog: 0, stage: q.type === 'deliver' ? 'pickup' : q.type === 'talk' ? 'royd' : null };
    ui('msg', '依頼「' + q.name + '」を受けた', 'good'); snd('open');
    if (q.type === 'deliver') ui('tip', '武器屋のガンツ親方（町の東側）から荷物を受け取り、宿屋のマーサ（町の西側）に届けよう。');
    if (id === 'q_watch') ui('tip', '正午（12:00）ちょうどに、東の丘の的から150m以内にいれば見届けたことになる。丘の手前の街道が見やすい。');
    if (id === 'q_lynx') ui('tip', '山猫は西の岩場に出る。飛びかかる前に低く構える。その合図で後ろに下がると、爪は空を切る。');
    if (id === 'q_cabbage') ui('tip', 'キャベツは南門を出て西にある畑に群れている。近づくと逃げるので、魔法や走って追いかけよう。');
  };
  IK.abandonQuest = function (id) {
    const ik = K();
    delete ik.quests.active[id];
    if (id === 'q_deliver') delete ik.items.parcel;
    if (id === 'q_letter') delete ik.items.reply;
  };
  IK.questProgText = function (id) {
    const ik = K(), q = D.QUEST[id], a = ik.quests.active[id];
    if (!a) return '';
    if (q.type === 'kill') return a.prog + ' / ' + q.n;
    if (q.type === 'gather') return Math.min(q.n, ik.items[q.item] || 0) + ' / ' + q.n;
    if (q.type === 'deliver') return a.stage === 'pickup' ? '武器屋で荷物を受け取る' : a.stage === 'carry' ? '宿屋に届ける' : '届けた';
    if (q.type === 'noise') return a.prog ? '話をした' : '東の丘の少女と話す';
    if (q.type === 'talk') return a.prog ? '手紙を渡した（ギルドに報告）' : a.stage === 'lumina' ? '返事の手紙を女神ルミナに渡す' : '酒場の隅のロイドと話す';
    if (q.type === 'watch') return a.prog ? '見届けた' : '正午に東の丘の近くへ（丘から150m以内）';
    return '';
  };
  IK.questReady = function (id) {
    const ik = K(), q = D.QUEST[id], a = ik.quests.active[id];
    if (!q || !a) return false;
    if (q.type === 'kill' || q.type === 'noise' || q.type === 'talk' || q.type === 'watch') return a.prog >= (q.n || 1);
    if (q.type === 'gather') return (ik.items[q.item] || 0) >= q.n;
    if (q.type === 'deliver') return a.stage === 'done';
    return false;
  };
  IK.reportQuest = function (id) {
    const ik = K(), q = D.QUEST[id];
    if (!IK.questReady(id)) return null;
    if (q.type === 'gather') { ik.items[q.item] -= q.n; if (ik.items[q.item] <= 0) delete ik.items[q.item]; }
    delete ik.quests.active[id];
    ik.quests.done[id] = S.state.day;
    let gold = q.reward;
    if (id === 'q_letter') { ik.flags.letterDone = 1; delete ik.items.reply; }
    IK.addGold(gold, true);
    IK.gainExp(q.exp);
    snd('upgrade');
    return { gold, exp: q.exp };
  };
  // ---- 売り買い ----
  const SELL_KEYS = ['cabbage', 'frogmeat', 'fang', 'bone', 'pelt', 'herb', 'undies'];
  // H: 受けている「集める依頼」に要る分は売らずに残す（前は薬草の依頼だけ。牙・骨・カエル肉の依頼が増えたので一般化）
  function reserved(ik, k) {
    let r = 0;
    for (const id in ik.quests.active) { const q = D.QUEST[id]; if (q && q.type === 'gather' && q.item === k) r = Math.max(r, q.n); }
    return r;
  }
  IK.sellCount = function (k) { const ik = K(); return Math.max(0, (ik.items[k] || 0) - reserved(ik, k)); };
  IK.sellValue = function () {
    let g = 0;
    for (const k of SELL_KEYS) g += IK.sellCount(k) * D.ITEMS[k].sell;
    return g;
  };
  IK.sellAll = function () {
    const ik = K();
    const g = IK.sellValue(), undies = (ik.items.undies || 0) > 0;
    for (const k of SELL_KEYS) { const n = IK.sellCount(k); if (n <= 0) continue; ik.items[k] -= n; if (ik.items[k] <= 0) delete ik.items[k]; }
    ik.gold += g; snd('pickup');
    return { gold: g, undies };
  };
  IK.buy = function (kind, id) {
    const ik = K();
    let base, name;
    if (kind === 'w') { const w = D.WEAPONS[id]; if (ik.owned[id]) { ik.weapon = id; ui('msg', w.name + 'を装備した'); return; } base = w.price; name = w.name; }
    else if (kind === 'a') { const a = D.ARMORS[id]; if (ik.owned[id]) { ik.armor = id; ui('msg', a.name + 'を装備した'); return; } base = a.price; name = a.name; }
    else { const it = D.ITEMS[id]; base = it.price; name = it.name; if ((it.weird || it.necro) && ik.items[id] && it.necro) { ui('msg', 'もう持っている'); return; } }
    const cost = IK.price(base);
    if (ik.gold < cost) { ui('msg', 'お金が足りない（' + cost + 'G）', 'warn'); snd('deny'); return; }
    ik.gold -= cost;
    if (kind === 'w') { ik.owned[id] = 1; ik.weapon = id; }
    else if (kind === 'a') { ik.owned[id] = 1; ik.armor = id; }
    else ik.items[id] = (ik.items[id] || 0) + 1;
    snd('upgrade', { vol: 0.6 });
    let m = name + 'を買った（' + cost + 'G）';
    if (kind === 'i' && D.ITEMS[id].weird) m += '　リーゼ「ありがとうございます！ これ、仕入れてから誰も買ってくれなくて……！」';
    if (kind === 'w' || kind === 'a') m += '　ガンツ「毎度あり。大事に使えよ」';
    ui('msg', m, 'good');
    if (id === 'black_cloak') ik.mp = Math.min(IK.maxMp(ik), ik.mp);
  };

  Object.assign(S._ikt = S._ikt || {}, {  // ← ファイル間の共有（README「ファイルをまたぐ名前」参照）
    $, D, IK, K, W, choose, esc, registerHTML, snd, talkHTML,
    ui
  });
})(SKY);
