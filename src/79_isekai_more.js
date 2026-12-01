/* ==== 79_isekai_more.js ====
 * 隠しエリア：追加の会話・人物（ロイド）・本編とのつながり（手がかり→ルミナ→手紙の依頼）・データの整合チェック
 * build.py が番号順につないで 灰空の航路.html を作る。order.json では 78_isekai_dev.js の直後・99_boot.js の前に置く。
 * 70〜78 の関数を「包む」か、IK.TALK / IK.extraNpc に足すだけで、既存の名前は壊さない。
 */
(function (S) {
  const D = S.IKD, IK = S.isekai, W = IK.W;
  const ui = (fn, ...a) => { const u = S.ui; if (u && u[fn]) return u[fn](...a); };
  const snd = (n, o) => { if (S.audio && S.audio.play) S.audio.play(n, o); };
  const K = () => S.state.isekai;
  const pick = a => a[Math.floor(Math.random() * a.length)];

  // ================= 本編とのつながり =================
  // 本編の「遺物（研究記録・観測記録・祈りの手紙）」を、異世界のどの会話が拾うか。数は S.clueCount(st)（0〜3）
  IK.bridge = {
    clues: st => (S.clueCount ? S.clueCount(st || S.state) : 0),
    has: (st, id) => !!(S.hasRelic && S.hasRelic(st || S.state, id)),
    // どの手がかりを持っているか（テスト・開発者ツール用）
    status: function (st) { st = st || S.state; return { clue1: IK.bridge.has(st, 'clue1'), clue2: IK.bridge.has(st, 'clue2'), clue3: IK.bridge.has(st, 'clue3'), count: IK.bridge.clues(st), letterKnown: !!(st.isekai && st.isekai.flags.letterKnown), letterDone: !!(st.isekai && st.isekai.flags.letterDone) }; }
  };

  // ---- 女神ルミナ: 「下の世界の話をする」「返事の手紙を渡す」（天界でも町でも出る） ----
  function worldTalk() {
    const ik = K(), st = S.state, B = IK.bridge;
    const lines = [];
    if (!B.clues(st) && !ik.flags.letterKnown) { IK.say('女神ルミナ', ['下の世界の話？ ……灰色だ、って聞いてるわ。まだ何も見つけてないの？ 錆びた建物の奥を調べてごらんなさい。'], [['戻る', () => IK.talkLumina(false)]]); return; }
    if (B.has(st, 'clue1')) lines.push('研究所の記録？ 「高度の限界付近で白い光」……あはは、それ、私の門よ！ 気球が見つけちゃったのね。照れるじゃない。');
    if (B.has(st, 'clue2')) lines.push('天文台の観測機に「いつも同じ場所の光」って？ 星じゃないわよ。あれは天界の灯り。……べ、別に誰かを待って点けてるわけじゃないんだから！');
    if (B.has(st, 'clue3') || ik.flags.letterKnown) {
      lines.push('……その手紙、見せて。教会の祭壇の下にあった祈り？ ……「あの人を返してください」。');
      if (!ik.flags.letterKnown) { ik.flags.letterKnown = 1; ui('msg', '掲示板に新しい依頼が出る（酒場の隅の人と話す依頼）', 'good'); ui('tip', '女神ルミナが祈りの手紙に心当たりがあるらしい。町のギルドの掲示板に、新しい依頼が増えた。'); }
      if (ik.flags.letterDone) lines.push('返事は祭壇の下にちゃんと置いておいたわ。女神の宅配は、ちょっと遅いけど確実なのよ。……たぶん。');
      else lines.push('あの人なら、町の酒場の隅にいるわ。船の図面ばっかり描いてて。……返事を書かせてあげて。私が責任をもって届けるから、ね。');
    }
    IK.say('女神ルミナ', lines, [['戻る', () => IK.talkLumina(false)]]);
  }
  function giveReply() {
    const ik = K(), q = ik.quests.active.q_letter;
    if (!q || q.stage !== 'lumina' || !(ik.items.reply > 0)) return;
    delete ik.items.reply; q.stage = 'done'; q.prog = 1;
    ui('msg', '依頼「届かなかった祈りの返事」: ギルドに報告できる', 'good'); snd('discover', { vol: 0.6 });
    IK.say('女神ルミナ', ['……ふーん、字、へたくそね。……ううん、いいの。ちゃんと読めるわ。', 'この手紙は、私が責任をもって地上の教会まで届けるわ。女神の宅配、ちょっと遅いけど確実なのよ！', '（ルミナは手紙を胸にしまうと、少しだけ静かに笑った）']);
  }
  const baseSay = IK.say;
  IK.say = function (name, lines, choices) {
    try {
      const ik = K();
      if (ik && choices && choices.length && choices[choices.length - 1][0] === 'やめる') {
        const ex = [];
        if (name === '女神ルミナ') {
          const q = ik.quests.active.q_letter;
          if (q && q.stage === 'lumina' && ik.items.reply > 0) ex.push(['返事の手紙を渡す', giveReply]);
          if (IK.bridge.clues(S.state) > 0 || ik.flags.letterKnown) ex.push(['下の世界の話をする', worldTalk]);
        } else if (name === '酒場のマスター') {
          ex.push(['うわさ話を聞く', gossip]);
        } else if (name === '受付嬢セレナ' && ik.registered) {
          const n = serenaNews(ik); if (n) lines = [n].concat(lines.slice(1));
        }
        if (ex.length) choices = choices.slice(0, -1).concat(ex, [choices[choices.length - 1]]);
      }
    } catch (e) { /* 追加の項目で失敗しても、元の会話は出す */ }
    return baseSay.call(IK, name, lines, choices);
  };

  // ---- 受付嬢セレナのひとこと（状況に合うものがあれば、いつもの1行目を差しかえる） ----
  function serenaNews(ik) {
    const f = ik.flags, c = [];
    if ((ik.kills.frogking || 0) > 0) c.push('大カエルの親分を倒した方、ですよね。ギルドの皆さんが、いまだにその話をしているんですよ。');
    if ((ik.kills.lynx || 0) > 0) c.push('山猫を仕留めたんですか！ 西の岩場の牧場主さんが、お礼のチーズを置いていきましたよ。……私は食べませんけど。');
    if (ik.debt >= 300) c.push('あの……ギルドの帳簿に、借金が ' + ik.debt + ' ゴールドと。爆裂魔法は、町の外で撃ってくださいね。');
    if (IK.canPromote(ik)) c.push('レベル' + ik.lv + 'ですね。転職の条件を満たしていますよ。いつでもお声がけください。');
    if (f.letterDone) c.push('ロイドさんの手紙、ルミナ様が自分で運ぶと言い張っていました。……ちゃんと届くといいですね。');
    else if (f.letterKnown) c.push('掲示板に、少し変わった依頼が出ています。酒場の隅の方に会いに行くだけの依頼です。');
    if (Object.keys(ik.quests.done).length >= 8) c.push('依頼を ' + Object.keys(ik.quests.done).length + ' 種類も。もうギルドで一番の働き者かもしれません。');
    return c.length && Math.random() < 0.7 ? pick(c) : null;
  }

  // ---- 酒場のうわさ話（いまの状況にあわせて、次に行く先のヒントになる） ----
  function gossip() {
    const ik = K(), st = S.state, c = [];
    const night = IK.isNight();
    if (ik.registered && ik.lv >= 5 && !(ik.kills.lynx > 0)) c.push('西の岩場で、牙のでかい山猫を見たって行商人がいた。飛びかかる前に低く構えるんだとよ。構えを見たら、一歩下がれ。');
    if (ik.registered && ik.lv >= 6 && !(ik.kills.frogking > 0)) c.push('南の沼の奥にな、家ほどもあるカエルがいるらしい。腹が立つと跳ねて地面を揺らすそうだ。ジャンプで避けられる、って話だぜ。');
    if (!ik.flags.explosionHint) c.push('東の丘の爆音？ 昼の時報みたいなもんだ。倒れてる子がいたら、おぶって広場まで連れてってやんな。三回運ぶと、いい話が聞けるらしい。');
    if (night) c.push('夜の墓地の骸骨は、朝日を浴びると崩れる。聖職者なら一発だが、そうじゃなきゃ囲まれないようにな。');
    else c.push('夜になると、西の墓地に骨がうろつく。骨の標本が欲しい学者がいるんだ。夜に行くやつは、ポーションを多めにな。');
    if (ik.skills.s_party) c.push('あんた、宴会芸ができるんだってな。ギルドの中でやるとチップが出る。二時間は間をあけな、客は同じ芸じゃ飽きる。');
    if (IK.bridge.has(st, 'clue3') && !ik.flags.letterKnown) c.push('隅の席の男は、昔よその世界から来たらしい。……下の世界の話をしたら、あの女神に聞いてみな。何か知ってるかもしれん。');
    if (ik.flags.letterDone) c.push('隅の男、最近よく笑うようになった。手紙が届いたとか、なんとか。');
    if (ik.debt > 0) c.push('借金は返せるときに返しな。報酬の半分は自動で借金に回るぞ。ギルドの受付で一括でも返せる。');
    c.push('女神さまのツケ？ ……もう数えるのはやめた。', '宿屋で寝ると、朝の7時になる。依頼の受け直しは翌日からだ。');
    IK.say('酒場のマスター', [pick(c)], [['戻る', () => IK.TALK.master()], ['やめる', null, true]]);
  }

  // ================= 人物: 元・飛行艇乗りのロイド（酒場の隅） =================
  IK.extraNpc = [{ id: 'royd', label: '元・飛行艇乗りのロイドと話す', act: 'royd', h: 1.5 }];
  const baseBuildNPCs = IK.buildNPCs;
  IK.buildNPCs = function () {
    baseBuildNPCs.apply(IK, arguments);
    if (IK.npc && !IK.npc.royd && IK.makePerson) {
      const m = IK.makePerson({ name: '元・飛行艇乗りのロイド', skin: 0xd0a888, hair: 0x7a7a78, hairStyle: 'short', beard: 0x8a8a88, cloth: 0x5a4a38, cloth2: 0x3a3028, hat: 'cap', hatCol: 0x4a3a2a, cape: 0x3a3a34, eye: 0x4a6a8a });
      const x = -11.5, z = W.guild.z + 4.5;
      m.position.set(x, W.townGround(x, z), z); m.rotation.y = Math.PI / 2;
      IK.town.add(m);
      IK.npc.royd = { id: 'royd', area: 'town', model: m, x, z, yaw: Math.PI / 2, name: 'ロイド' };
    }
  };
  const ROYD_MEMORY = [
    ['……ん？ 見ない顔だな。そのコートの匂い、錆と灰だ。……下から来たのか。', '俺も昔は空の上を飛んでた。天井の近くでしばらく浮かんでたら、光に包まれてな。気づいたらここだ。'],
    ['ここの鉄は錆びない。だから、船の図面を描いてるんだ。……飛ぶ船じゃない。海に浮かべる船だ。', '下の世界には、もう海がほとんど無かったからな。'],
    ['燃料？ あるさ。ルミナが毎回、タンクを満たしてくれる。……お前も、帰るたびにそうだろう？', 'あれは借金のカタだ。あの女神に貸しを作ると、あとが長い。'],
    ['灰の降る空が恋しくなることもある。ここの空は青すぎて、眠れん夜がある。', '……あの灰空の航路を、もう一度飛べたらな。'],
    ['お前の船、いい音で飛ぶな。……って、聞こえるわけないか。ただ、そういう顔をしてる。']
  ];
  IK.TALK.royd = function () {
    const ik = K(), q = ik.quests.active.q_letter, f = ik.flags;
    if (q && q.stage === 'royd') {
      q.stage = 'lumina'; ik.items.reply = 1;
      IK.say('元・飛行艇乗りのロイド', [
        '……女神の使いか？ いや、違うな。その手の錆は、下の世界のものだ。',
        '祈りの手紙？ ……そうか。まだ、あいつらは祈っていたのか。港のあの小さな教会で。',
        '俺は帰らない。……帰れないんだ。船も、燃料も、もう半分はこちらの鉄に変わっちまった。だが、返事くらいは書ける。',
        '「俺は生きてる。うまい酒と、錆びない鉄がある。心配するな」。……それだけだ。女神に渡してくれ。あいつが届ける、と言い張っていた。',
        '（ロイドは古びた紙に短い返事を書いて、折りたたんで渡してくれた）'
      ]);
      ui('msg', '返事の手紙を預かった。女神ルミナに渡そう', 'good'); snd('pickup');
      return;
    }
    if (f.letterDone && !f.roydGift) {
      f.roydGift = 1; ik.items.potion = (ik.items.potion || 0) + 3; ik.items.ether = (ik.items.ether || 0) + 2;
      IK.say('元・飛行艇乗りのロイド', ['手紙、届いたそうだ。ルミナが胸を張っていた。……ありがとうな。', '礼にもならんが、これを持っていけ。ここの薬屋の売れ残りだ。', '（回復ポーション×3・魔力ポーション×2をもらった）']);
      snd('pickup'); return;
    }
    if (f.letterDone) { IK.say('元・飛行艇乗りのロイド', [pick(['図面はもうすぐ描きあがる。……完成したら、見せに行くよ。いつかな。', '空の灰は、まだ降ってるか？ ……そうか。降ってるか。', '下の世界に、よろしくな。いや、俺の名は出さなくていい。']), ]); return; }
    f.roydTalk = (+f.roydTalk || 0) + 1;
    const lines = ROYD_MEMORY[(f.roydTalk - 1) % ROYD_MEMORY.length].slice();
    if (IK.bridge.has(S.state, 'clue3') && !f.letterKnown) lines.push('……教会の祭壇の下に何かあったか？ そうか、手紙か。……ルミナに話してみるといい。きっと、気にしている。');
    IK.say('元・飛行艇乗りのロイド', lines);
  };

  // ================= 町の人の話（状況で変わる） =================
  const FOLK = [
    [() => true, 'この町は駆け出し冒険者の町さ。みんな最初はここから始めるんだ。'],
    [() => true, 'キャベツの季節になると、町じゅうが大騒ぎだよ。キャベツが空を飛ぶからね。'],
    [() => true, '東の丘の爆音？ ……もう慣れたよ。お昼の時報みたいなもんさ。'],
    [() => true, 'ギルドの受付のセレナさん、いつも疲れた顔してるよね。'],
    [() => true, '魔道具店？ 変な物ばかり売ってるけど、店主はいい人だよ。'],
    [() => true, '南の草原のカエルには気をつけな。丸呑みにされるぞ。'],
    [() => true, '夜の墓地には近づかない方がいい。骸骨が歩いてるって話だ。'],
    [() => true, 'あの金髪の女神さま、毎晩酒場で宴会芸をやってるよ。うまいんだ、これが。'],
    [ik => !ik.registered, 'お、見ない顔だね。ギルドで登録はしたかい？ 冒険者カードがないと、倒した魔物も記録されないよ。'],
    [ik => ik.registered && ik.lv <= 3, 'レベルが低いうちは、南の草原のカエルより、畑のキャベツを追いかけた方が安全さ。逃げるだけだからね。'],
    [ik => ik.lv >= 5 && !(ik.kills.lynx > 0), '西の岩場に、牙のでかい山猫が出るらしい。レベル5を超えたら見えるようになるって、ギルドの人が言ってた。'],
    [ik => (ik.kills.frogking || 0) > 0, '親分ガエルを倒したのは、あんたかい！ 沼のほうが静かになったって、牧場の連中が喜んでたよ。'],
    [ik => (ik.kills.lynx || 0) > 0, '山猫が出なくなって、岩場の羊が増えたそうだ。ありがとうよ。'],
    [ik => ik.debt >= 150, 'ギルドの借金は、依頼の報酬から半分ずつ引かれる仕組みらしいぜ。さっさと返しちまいな。'],
    [ik => ik.flags.castExplosion, '昨日、町のはずれで大きな爆発があったよな。あれ、あんたじゃないよな……？'],
    [ik => ik.nina.aff >= 3, 'ニーナを毎日おぶってくれる人がいるって、町じゅうの噂になってるよ。'],
    [ik => ik.flags.letterDone, '酒場の隅のロイドさん、最近いい顔になったねえ。女神さまが何かしたのかな。'],
    [(ik, st) => IK.bridge.clues(st) >= 2, '雲の上に、もうひとつ世界があるって知ってるかい？ ……女神さまの話さ。あんた、その世界から来たんだろ？'],
    [() => IK.isNight(), '夜の町は静かでいいけど、墓地のほうからカタカタ音がするんだよね……。'],
    [() => S.state.hour >= 11.5 && S.state.hour < 12, 'お昼前になると、丘のほうがそわそわするんだ。ほら、もうすぐだよ。']
  ];
  IK.TALK.folk = function () {
    const ik = K(), st = S.state;
    const ok = FOLK.filter(([c]) => { try { return c(ik, st); } catch (e) { return false; } }).map(r => r[1]);
    // 状況に合う話（最初の8件以外）を多めに出す
    const special = FOLK.slice(8).filter(([c]) => { try { return c(ik, st); } catch (e) { return false; } }).map(r => r[1]);
    const pool = special.length && Math.random() < 0.65 ? special : ok;
    IK.say('町の人', [pick(pool)]);
  };
  IK.FOLK_LINES = FOLK.length;

  // ================= 天界に戻る・飛行艇に戻るとき =================
  const baseToShip = IK.toShip;
  IK.toShip = function () {
    const ik = K();
    if (ik && ik.flags.letterDone && !ik.flags.letterShip) { ik.flags.letterShip = 1; ui('tip', 'ルミナ「手紙は届けておくわ。下の教会の祭壇の下を、また覗いてごらんなさい」。……船に戻ったら、教会へ寄ってみよう。'); }
    return baseToShip.apply(IK, arguments);
  };

  // ================= データの整合チェック（テストと開発者ツール用） =================
  // 問題のある項目を文字列の配列で返す。空なら問題なし
  IK.audit = function () {
    const bad = [];
    const KINDS = ['bolt', 'beam', 'aoe', 'nova', 'melee', 'buff', 'heal', 'passive', 'explosion', 'grand', 'raise', 'taunt', 'steal', 'party', 'teleport'];   // teleport: 79b_isekai_teleport.js
    const FLAGS = ['visitedTown', 'explosionHint', 'sawExplosion', 'boomTip', 'letterKnown', 'letterDone', 'startGold', 'castExplosion', 'carryTip', 'swallowTip'];
    for (const id in D.JOBS) {
      const j = D.JOBS[id];
      if (j.opp && !D.JOBS[j.opp]) bad.push('job ' + id + ' opp');
      if (j.opp && D.JOBS[j.opp].opp !== id) bad.push('job ' + id + ' opp not mutual');
      if (j.adv && !D.ADV[j.adv]) bad.push('job ' + id + ' adv');
      if (!D.WEAPONS[j.weapon]) bad.push('job ' + id + ' weapon');
    }
    for (const id in D.ADV) { const a = D.ADV[id]; if (!D.JOBS[a.base] || D.JOBS[a.base].adv !== id) bad.push('adv ' + id + ' base'); if (!D.SKILL[a.unique] || D.SKILL[a.unique].owner !== id) bad.push('adv ' + id + ' unique'); for (const k in a.req) if (!D.STAT_NAME[k]) bad.push('adv ' + id + ' req ' + k); }
    const ids = {};
    for (const sk of D.SKILLS) {
      if (ids[sk.id]) bad.push('dup skill ' + sk.id); ids[sk.id] = 1;
      if (KINDS.indexOf(sk.kind) < 0) bad.push('skill kind ' + sk.id);
      if (sk.req && !D.SKILL[sk.req]) bad.push('skill req ' + sk.id);
      if (sk.owner && !D.JOBS[sk.owner] && !D.ADV[sk.owner]) bad.push('skill owner ' + sk.id);
      if (sk.needFlag && FLAGS.indexOf(sk.needFlag) < 0) bad.push('skill needFlag ' + sk.id);
      if (!(sk.sp >= 0)) bad.push('skill sp ' + sk.id);
      if (D.CAT_ORDER.indexOf(sk.cat) < 0) bad.push('skill cat ' + sk.id);
      if (['bolt'].indexOf(sk.kind) >= 0 && !(sk.speed > 0 && sk.pow > 0)) bad.push('skill bolt params ' + sk.id);
      if (sk.cat === 'unique' && (!sk.owner || !D.ADV[sk.owner])) bad.push('skill unique owner ' + sk.id);
      // 反対の職業の得意スキルが req の鎖に入っていない（覚える道がふさがらない）
      if (sk.req && sk.owner && D.SKILL[sk.req] && D.SKILL[sk.req].owner && D.SKILL[sk.req].owner !== sk.owner) bad.push('skill req owner mismatch ' + sk.id);
    }
    const dropOk = {};
    for (const t in D.ENEMIES) {
      const e = D.ENEMIES[t];
      for (const k in e.drops || {}) { if (!D.ITEMS[k]) bad.push('enemy drop ' + t + ':' + k); dropOk[k] = 1; }
      if (!(e.hp > 0 && e.speed > 0 && e.range > 0 && e.cd > 0)) bad.push('enemy params ' + t);
      if (!e.flee && !(e.windup > 0)) bad.push('enemy no windup ' + t);
      if (t !== 'summonfrog' && !W.ZONES.some(z => z.type === t)) bad.push('enemy no zone ' + t);
    }
    for (const z of W.ZONES) { if (!D.ENEMIES[z.type]) bad.push('zone type ' + z.id); if (z.quest && !D.QUEST[z.quest]) bad.push('zone quest ' + z.id); if (z.onlyQuest && !D.QUEST[z.onlyQuest]) bad.push('zone onlyQuest ' + z.id); for (const q in z.quests || {}) if (!D.QUEST[q]) bad.push('zone quests ' + z.id + ':' + q); }
    const qi = {}, gatherable = { herb: 1, ale: 1 };
    for (const q of D.QUESTS) {
      if (qi[q.id]) bad.push('dup quest ' + q.id); qi[q.id] = 1;
      if (['kill', 'gather', 'deliver', 'noise', 'talk', 'watch'].indexOf(q.type) < 0) bad.push('quest type ' + q.id);
      if (q.type === 'kill') { if (!D.ENEMIES[q.target] || !(q.n > 0)) bad.push('quest kill ' + q.id); else if (!W.ZONES.some(z => z.type === q.target)) bad.push('quest kill no zone ' + q.id); else { const z = W.ZONES.find(zz => zz.type === q.target); const cap = Math.max(z.n, z.questN || 0, ...Object.values(z.quests || {}), 0); if (!z.onlyQuest && q.n > cap) bad.push('quest kill n > zone cap ' + q.id + ' ' + q.n + '>' + cap); if (z.minLv && q.minLv && q.minLv < z.minLv) bad.push('quest minLv < zone minLv ' + q.id); } }
      if (q.type === 'gather') { if (!D.ITEMS[q.item] || !(q.n > 0)) bad.push('quest gather ' + q.id); else if (!gatherable[q.item] && !dropOk[q.item]) bad.push('quest gather unobtainable ' + q.id); }
      if (q.needFlag && FLAGS.indexOf(q.needFlag) < 0) bad.push('quest needFlag ' + q.id);
      if (!(q.reward > 0 && q.exp > 0) || !q.name || !q.desc) bad.push('quest reward/text ' + q.id);
    }
    for (const k of D.ITEM_ORDER) if (!D.ITEMS[k]) bad.push('ITEM_ORDER ' + k);
    for (const k in D.ITEMS) if (D.ITEM_ORDER.indexOf(k) < 0) bad.push('item not ordered ' + k);
    for (const id of D.SHOP_WEAPONS) if (!D.WEAPONS[id]) bad.push('shop weapon ' + id);
    for (const id of D.SHOP_ARMORS) if (!D.ARMORS[id]) bad.push('shop armor ' + id);
    for (const id of D.MAGIC_SHOP.concat(D.NECRO_SHOP)) if (!D.ITEMS[id] || !(D.ITEMS[id].price > 0)) bad.push('shop item ' + id);
    for (const id in D.ITEMS) if (D.ITEMS[id].sell === undefined) bad.push('item sell ' + id);
    return bad;
  };
})(SKY);
