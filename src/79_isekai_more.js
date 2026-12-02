/* ==== 79_isekai_more.js ====
 * 町の人の噂話・セレーナのひと言・マスターの噂話
 */
(function (S) {
  const D = S.IKD, IK = S.isekai;
  const K = () => S.state.isekai;
  const pick = a => a[Math.floor(Math.random() * a.length)];

  const baseSay = IK.say;
  IK.say = function (name, lines, choices) {
    const ik = K();
    if (name === '受付嬢セレーナ' && choices && choices.some(c => c[0] === 'クエスト掲示板を見る')) {
      const add = serenaNews(ik);
      if (add) lines = lines.concat([add]);
    } else if (name === '酒場のマスター' && choices && choices.some(c => c[0].indexOf('安い酒') === 0)) {
      const ex = choices.slice();
      ex.splice(ex.length - 1, 0, ['最近の噂を聞く', gossip]);
      choices = ex;
    }
    return baseSay(name, lines, choices);
  };

  function serenaNews(ik) {
    const c = [];
    if (IK.canPromote(ik)) c.push('レベル' + ik.lv + 'ですね。転職の条件を満たしていますよ。いつでもお声がけください。');
    if (ik.flags.sawExplosion && !ik.quests.done.q_noise && !ik.quests.active.q_noise) c.push('東の丘の爆発騒ぎ、掲示板に依頼が出ていますよ。');
    if (ik.debt > 0) c.push('借金が残っていますが……無理のない範囲で返してくださいね。');
    return c.length ? pick(c) : null;
  }

  function gossip() {
    const night = IK.isNight();
    const c = [
      '東の丘に、毎日お昼に爆裂魔法を撃ちに行く娘がいるんだ。撃ったあと歩けなくなるらしい。',
      '広場の転移門からいろんな異界へ行けるようになったらしいな。伝説の武器が眠ってるって噂だぞ。',
      '温泉郷アルカンの露天風呂は効くぞ！ ……ただ、変な勧誘には気をつけな。'
    ];
    if (night) c.push('夜になると南門の外に首なし騎士が出るって噂だ。水魔法が効くらしいぞ。');
    IK.say('酒場のマスター', [pick(c)], [['戻る', () => IK.TALK.master()], ['やめる', null, true]]);
  }

  const FOLK = [
    [() => true, 'この町は駆け出しの冒険者が多くて賑やかだね。'],
    [() => true, '広場の転移門、見ているだけでワクワクするよな！'],
    [() => IK.isNight(), '夜の町は静かでいいけど、南門の外や墓地には気をつけてね……。'],
    [ik => !!ik.flags.mansionCleared, '町外れの呪われた洋館を浄化したんだって？ すごい冒険者だ！']
  ];
  IK.TALK.folk = function () {
    const ik = K(), st = S.state;
    const pool = FOLK.filter(x => x[0](ik, st)).map(x => x[1]);
    IK.say('町の人', [pick(pool)]);
  };
  IK.FOLK_LINES = FOLK.length;
})(SKY);
