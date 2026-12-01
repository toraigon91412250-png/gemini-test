/* ==== 80_isekai_expansion_data.js ====
 * 大型拡張データ：伝説武器4種・奥義/上級魔法4種・新モンスター＆ボス7種・新クエスト
 */
(function (S) {
  const D = S.IKD;
  if (!D) return;

  // ---- 新武器 4種（すべて専用3Dモデル＆固有特性つき） ----
  Object.assign(D.WEAPONS, {
    katana: {
      name: '白銀の日本刀・月影', dmg: 34, cd: 0.36, range: 3.1, price: 850, kind: 'blade',
      critBonus: 0.25, slashCol: 0xb8ecff, desc: '居合の超高速連撃と高い会心率を誇る白銀の業物'
    },
    flamesword: {
      name: '紅蓮の魔剣・イグニス', dmg: 44, cd: 0.56, range: 3.3, price: 1400, kind: 'blade',
      burn: true, slashCol: 0xff5a18, desc: '溶岩の核を宿す魔剣。斬りつけた敵を炎上させ追加ダメージ'
    },
    excalibur: {
      name: '聖剣・アストラルカリバー', dmg: 56, cd: 0.50, range: 3.5, price: 2400, kind: 'blade',
      wave: true, magic: 1.35, slashCol: 0xffe478, desc: '星光を放つ伝説の聖剣。振るたびに光の斬撃波が飛ぶ'
    },
    scythe: {
      name: '冥界の大鎌・リーパー', dmg: 48, cd: 0.68, range: 3.9, price: 1800, kind: 'blade',
      drain: 0.22, slashCol: 0xc068ff, desc: '超リーチの死神の大鎌。与えたダメージの22%を体力として吸収'
    }
  });
  for (const id of ['katana', 'flamesword', 'excalibur', 'scythe']) {
    if (D.SHOP_WEAPONS.indexOf(id) < 0) D.SHOP_WEAPONS.push(id);
  }

  // ---- 新スキル・奥義 4種 ----
  const NEW_SKILLS = [
    {
      id: 'm_meteor', name: 'メテオストライク', cat: 'magic', tier: '奥義', kind: 'ex_meteor',
      mp: 38, cd: 7, cost: 3, elem: 'fire', power: 92, radius: 11,
      desc: '空から巨大な隕石群を降り注がせ、広範囲の敵を焼き尽くす禁呪級の星落とし魔法。'
    },
    {
      id: 'm_thunderstorm', name: '裁きの雷嵐', cat: 'magic', tier: '奥義', kind: 'ex_thunder',
      mp: 32, cd: 5.5, cost: 3, elem: 'thunder', power: 78, radius: 18,
      desc: '周囲の敵すべてに天から極太の雷柱を連続落雷させ、感電・スタンさせる。'
    },
    {
      id: 's_bladewave', name: '月牙天衝', cat: 'melee', tier: '奥義', kind: 'ex_wave',
      mp: 14, cd: 2.2, cost: 2, elem: 'light', power: 58,
      desc: '巨大な三日月状の光の斬撃波を前方へ放ち、直線上の敵をまとめて貫通する。'
    },
    {
      id: 's_blink', name: '閃光ステップ', cat: 'melee', tier: '奥義', kind: 'ex_blink',
      mp: 10, cd: 2.0, cost: 2, elem: 'wind', power: 42,
      desc: '視線方向へ一瞬で14mワープしつつ、通過した敵すべてを閃光の一撃で斬り抜ける。'
    }
  ];
  for (const sk of NEW_SKILLS) {
    if (!D.SKILL[sk.id]) {
      D.SKILLS.push(sk);
      D.SKILL[sk.id] = sk;
    }
  }
  D.ELEM_COL = Object.assign(D.ELEM_COL || {}, { light: 0xffe680, thunder: 0x7ce8ff });

  // ---- 新モンスター＆ステージボス 7種 ----
  Object.assign(D.ENEMIES, {
    golem: {
      name: '古代ゴーレム', hp: 160, dmg: 22, speed: 3.2, range: 2.8, sight: 28, cd: 1.7, radius: 1.3, height: 2.8,
      exp: 55, gold: [40, 55], col: 0x7a8899, drops: { potion: [1, 1] }
    },
    wisp: {
      name: 'ルーンウィスプ', hp: 85, dmg: 16, speed: 5.4, range: 2.4, sight: 32, cd: 1.5, radius: 0.7, height: 2.0, fly: true,
      exp: 42, gold: [32, 43], col: 0x60d8ff, drops: { ether: [1, 1] }
    },
    boss_guardian: {
      name: '遺跡の守護巨兵・アークガーディアン', title: '蒼穹の古代遺跡 BOSS', boss: true,
      hp: 950, dmg: 34, speed: 3.8, range: 4.2, sight: 45, cd: 2.1, radius: 2.2, height: 5.2,
      exp: 360, gold: [382, 517], col: 0x5c80b8, rewardWeapon: 'katana', specialCd: 4.5
    },
    magma_slime: {
      name: 'マグマスライム', hp: 145, dmg: 24, speed: 4.1, range: 2.3, sight: 26, cd: 1.6, radius: 1.0, height: 1.3,
      exp: 60, gold: [44, 59], col: 0xff5a18, drops: { potion: [1, 1] }
    },
    flame_knight: {
      name: 'フレイムナイト', hp: 230, dmg: 30, speed: 4.8, range: 2.9, sight: 30, cd: 1.4, radius: 1.0, height: 2.5,
      exp: 88, gold: [64, 87], col: 0xb82e18, drops: { ether: [1, 1] }
    },
    boss_dragon: {
      name: '焔竜・イグニスドレイク', title: '紅蓮の火山渓谷 BOSS', boss: true,
      hp: 1500, dmg: 44, speed: 5.2, range: 5.2, sight: 50, cd: 2.0, radius: 2.8, height: 4.6,
      exp: 620, gold: [680, 919], col: 0xd93018, rewardWeapon: 'flamesword', specialCd: 4.0
    },
    boss_dullahan: {
      name: '漆黒の首なし騎士・デュラハン', title: '魔王軍幹部 襲来', boss: true, undead: true,
      hp: 1350, dmg: 38, speed: 5.0, range: 3.8, sight: 55, cd: 1.7, radius: 1.5, height: 3.8,
      exp: 550, gold: [650, 900], rewardWeapon: 'scythe', specialCd: 4.5
    },
    boss_destroyer: {
      name: '超巨大移動要塞・デストロイヤー', title: '古代の歩く破壊兵器', boss: true,
      hp: 3600, dmg: 46, speed: 2.2, range: 7.5, sight: 140, cd: 2.6, radius: 7.2, height: 15.0,
      exp: 1600, gold: [2200, 3000], rewardWeapon: 'excalibur', specialCd: 4.2
    },
    boss_demon: {
      name: '星界の魔王・アストラルロード', title: '星天の無限闘技場 FINAL BOSS', boss: true,
      hp: 2400, dmg: 54, speed: 5.8, range: 4.5, sight: 55, cd: 1.7, radius: 2.0, height: 4.8,
      exp: 1200, gold: [1530, 2070], col: 0x5c24a8, rewardWeapon: 'excalibur', specialCd: 3.4
    }
  });

  // ---- 新クエスト ----
  const NEW_QUESTS = [
    { id: 'q_dullahan', name: '【緊急】城門前の首なし騎士を討伐せよ', type: 'boss', target: 'boss_dullahan', n: 1, reward: 1000, exp: 500, minLv: 1, desc: '夜になると町の南門外に魔王軍幹部デュラハンが現れる。水魔法やジャストパリィを駆使してタイマンで撃破せよ！' },
    { id: 'q_destroyer', name: '【超緊急】移動要塞デストロイヤー迎撃戦', type: 'boss', target: 'boss_destroyer', n: 1, reward: 2500, exp: 1400, minLv: 1, desc: '町の外の平地に巨大な歩く要塞が迫っている！左右の脚・砲塔・障壁コアを部位破壊して中枢を叩き潰せ！' },
    { id: 'q_ruins_boss', name: '【蒼穹の遺跡】守護巨兵の討伐', type: 'boss', target: 'boss_guardian', n: 1, reward: 600, exp: 300, minLv: 1, desc: '町の広場にある青い転移門から「蒼穹の古代遺跡」へ向かい、守護巨兵アークガーディアンを倒せ。' },
    { id: 'q_volcano_boss', name: '【紅蓮の火山】焔竜イグニス討伐', type: 'boss', target: 'boss_dragon', n: 1, reward: 1200, exp: 600, minLv: 1, desc: '赤い転移門から「紅蓮の火山渓谷」へ向かい、焔竜イグニスドレイクを打ち倒せ。' },
    { id: 'q_abyss_boss', name: '【星天の闘技場】星界の魔王を撃破せよ', type: 'boss', target: 'boss_demon', n: 1, reward: 2500, exp: 1200, minLv: 1, desc: '紫の転移門から「星天の無限闘技場」へ挑み、Wave 5 に降臨する魔王アストラルロードを討伐せよ。' }
  ];
  for (const q of NEW_QUESTS) {
    if (!D.QUEST[q.id]) {
      D.QUESTS.push(q);
      D.QUEST[q.id] = q;
    }
  }

  // ---- 拡張ステージ定義 ----
  D.EX_STAGES = {
    ruins: {
      id: 'ruins', name: '蒼穹の古代遺跡', sub: '空に浮かぶ星紋神殿と浮遊クリスタル',
      weather: '星霧の夕暮れ', bound: 130, portalCol: 0x48b8ff,
      spawn: { x: 0, y: 0, z: 46, yaw: 0 }
    },
    volcano: {
      id: 'volcano', name: '紅蓮の火山渓谷', sub: '溶岩の川と黒曜石の尖塔がそびえる灼熱の地',
      weather: '火の粉舞う灼熱', bound: 130, portalCol: 0xff5220,
      spawn: { x: 0, y: 0, z: 52, yaw: 0 }
    },
    abyss: {
      id: 'abyss', name: '星天の無限闘技場', sub: '星空とオーロラの下で挑むウェーブ制コロシアム',
      weather: '星天・オーロラ', bound: 72, portalCol: 0xb866ff,
      spawn: { x: 0, y: 0, z: 36, yaw: 0 }
    }
  };
})(SKY);
