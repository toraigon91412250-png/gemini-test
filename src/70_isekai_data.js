/* ==== 70_isekai_data.js ====
 * 隠しエリア（天界と駆け出しの町）：データ（職業・スキル・敵・店・依頼）
 * build.py が番号順につないで 灰空の航路.html を作る。どこに何があるかは README.md を参照。
 */
/* 灰空の航路 — 隠しエリア「天界と駆け出しの町」 データ */
(function (S) {
  const D = S.IKD = {};
  // 爆裂魔法の詠唱（演出は 69_magicfx.js、流れは 74_isekai_skills.js）
  S.IK_EXPLOSION_CHANT_DEF = 3.5;   // 詠唱の長さ（秒）の初期値。開発者ツールの「魔法」タブで 1〜7 秒に変えられる
  S.IK_EXPLOSION_CHANT = S.IK_EXPLOSION_CHANT_DEF;
  S.IK_GCD = 0.45;                   // H: スキルを1つ使ったあと、次のスキルを使えるまでの秒数
  S.IK_EXPLOSION_BREAK = 0.2;       // 詠唱中に、1回で最大体力のこの割合以上のダメージを受けると詠唱が途切れる（鎧で減ったあとの量）
  S.IK_EXPLOSION_BREAK_CD = 3;      // 途切れたあと、撃ち直せるまでの秒数
  // 爆裂少女ニーナが持つ木の杖（71_isekai_gfx.js の makePerson）。右腕（肩が原点、手は y=-0.6）の中での置き方
  // 杖は握りが原点・全長1.0（68_weapon_models.js）。scale 1.7 で前の棒（長さ1.7）と同じ長さ。
  // glowChant: 正午前の詠唱（11:51〜12:00）のあいだの魔石の光、glowBlast: 爆発の瞬間の光（そこから blastFade で消える）
  S.NPC_STAFF = { quality: 'lite', x: 0.02, y: -0.6, z: 0.1, rx: 0.15, ry: 0, rz: 0, scale: 1.7, glowChant0: 0.25, glowBlast: 1.0, blastFade: 0.8 };

  D.TOWN_NAME = '駆け出しの町 フリュール';
  D.START_GOLD = 15;
  D.REG_FEE = 10;
  D.PROMOTE_LV = 15;
  D.MAX_LV = 40;
  D.SP_PER_LV = 3;
  D.START_SP = 3;
  D.needExp = lv => 24 + Math.round(lv * lv * 3.4);   // H: 前は 30+5lv²（Lv15 まで約 5500）→ 約 3800。Lv40 の曲線も同じ比で緩める

  D.STATS = [
    ['str', '筋力'], ['vit', '体力'], ['mag', '魔力'], ['int', '知力'], ['dex', '器用'], ['luk', '幸運']
  ];
  D.STAT_NAME = {}; D.STATS.forEach(([k, n]) => { D.STAT_NAME[k] = n; });

  // 基本職。opp は反対の職業（その職業のスキルは覚えられない）
  D.JOBS = {
    mage: { name: '魔法使い', opp: 'berserker', adv: 'archmage', hp: 70, mp: 60, atk: 0.8, weapon: 'staff', desc: '属性魔法が得意。爆裂魔法を覚えられるのはこの系統だけ。' },
    berserker: { name: '狂戦士', opp: 'mage', adv: 'warlord', hp: 130, mp: 10, atk: 1.35, weapon: 'longsword', desc: '力まかせの近接戦闘が得意。魔法使いのスキルは覚えられない。' },
    priest: { name: '聖職者', opp: 'necro', adv: 'archpriest', hp: 90, mp: 55, atk: 0.9, weapon: 'mace', desc: '回復と聖なる魔法が得意。アンデッドに強い。' },
    necro: { name: '死霊術師', opp: 'priest', adv: 'necrolord', hp: 80, mp: 60, atk: 0.85, weapon: 'staff', desc: '闇の魔法、アンデッドを呼ぶ術、敵から吸い取る術が得意。女神には嫌われる。' },
    knight: { name: '騎士', opp: 'thief', adv: 'paladin', hp: 140, mp: 15, atk: 1.05, weapon: 'longsword', desc: '守りに強く、敵の注意を引きつける。盗賊のスキルは覚えられない。' },
    thief: { name: '盗賊', opp: 'knight', adv: 'phantom', hp: 95, mp: 25, atk: 1.0, weapon: 'dagger', desc: '素早く、隠れる・感知する・投げるのが得意。騎士のスキルは覚えられない。' },
    adventurer: { name: '冒険者', opp: null, adv: null, hp: 100, mp: 35, atk: 1.0, weapon: 'shortsword', desc: '最弱の基本職。得意なものはないが、どの職業のスキルも覚えられる（上級職はない）。' }
  };
  D.JOB_ORDER = ['mage', 'berserker', 'priest', 'necro', 'knight', 'thief', 'adventurer'];
  // 上級職。req を満たせば登録時に選べる。満たさなくても Lv15 で転職できる
  D.ADV = {
    archmage: { name: '大魔導士', base: 'mage', req: { mag: 14, int: 11 }, unique: 'a_double', hp: 10, mp: 40 },
    warlord: { name: '狂戦鬼', base: 'berserker', req: { str: 14, vit: 11 }, unique: 'a_frenzy', hp: 50, mp: 5 },
    archpriest: { name: '大司祭', base: 'priest', req: { mag: 13, luk: 11 }, unique: 'a_revive', hp: 20, mp: 35 },
    necrolord: { name: '冥術師', base: 'necro', req: { mag: 13, int: 12 }, unique: 'a_legion', hp: 15, mp: 40 },
    paladin: { name: '聖騎士', base: 'knight', req: { vit: 14, str: 11 }, unique: 'a_devotion', hp: 60, mp: 15 },
    phantom: { name: '義賊', base: 'thief', req: { dex: 14, luk: 11 }, unique: 'a_steal', hp: 25, mp: 20 }
  };

  D.CATS = { combat: '戦闘', magic: '魔法', thief: '盗賊系', silly: 'しょうもない系', unique: '上級職' };
  D.CAT_ORDER = ['magic', 'combat', 'thief', 'silly', 'unique'];
  D.ELEM_COL = { water: 0x4aa8ff, fire: 0xff7a2a, wind: 0xbff0d0, ice: 0xbfe8ff, flame: 0xff4a10, thunder: 0xfff27a, blizzard: 0xe0f4ff, lava: 0xff5a00, storm: 0x9fd8c8, holy: 0xfff6c0, dark: 0x6a2a9a, blast: 0xffa040, explosion: 0xff6a20, knife: 0xd0d0d0, curse: 0x8a3ab0 };

  // スキル。owner はその職業の得意スキル（反対職は覚えられない）。owner なしは全職同じ値段
  // kind: bolt(弾) / beam(即着) / aoe(前方の地点) / nova(自分の周り) / melee(強い近接) / buff / heal / passive / 特殊
  D.SKILLS = [
    // ---- 魔法（初級）----
    { id: 'm_water', name: '水', tier: '初級', cat: 'magic', owner: 'mage', sp: 1, mp: 4, cd: 0.6, kind: 'bolt', elem: 'water', pow: 10, speed: 30, desc: '水の玉を飛ばす。元の世界でも使える（水を生み出して体力とスタミナを回復）。', home: true },
    { id: 'm_fire', name: '火', tier: '初級', cat: 'magic', owner: 'mage', sp: 1, mp: 4, cd: 0.6, kind: 'bolt', elem: 'fire', pow: 13, speed: 30, desc: '小さな火の玉を飛ばす。元の世界でも使える。', home: true },
    { id: 'm_wind', name: '風', tier: '初級', cat: 'magic', owner: 'mage', sp: 1, mp: 4, cd: 0.6, kind: 'bolt', elem: 'wind', pow: 7, speed: 36, knock: 9, desc: '突風で敵を吹き飛ばす。元の世界でも使える。', home: true },
    // ---- 中級 ----
    { id: 'm_ice', name: '氷', tier: '中級', cat: 'magic', owner: 'mage', sp: 3, mp: 10, cd: 1.0, kind: 'bolt', elem: 'ice', pow: 24, speed: 34, slow: 3, req: 'm_water', desc: '氷の槍。当たった敵の動きを遅くする。' },
    { id: 'm_flame', name: '炎', tier: '中級', cat: 'magic', owner: 'mage', sp: 3, mp: 10, cd: 1.0, kind: 'bolt', elem: 'flame', pow: 28, speed: 32, splash: 2.5, req: 'm_fire', desc: '燃え上がる炎の弾。当たった周りも焼く。' },
    { id: 'm_thunder', name: '雷', tier: '中級', cat: 'magic', owner: 'mage', sp: 3, mp: 12, cd: 1.2, kind: 'beam', elem: 'thunder', pow: 26, range: 26, req: 'm_wind', desc: '狙った先の敵に雷を落とす。外れない。' },
    // ---- 上級 ----
    { id: 'm_blizzard', name: '吹雪', tier: '上級', cat: 'magic', owner: 'mage', sp: 6, mp: 26, cd: 3, kind: 'aoe', elem: 'blizzard', pow: 45, r: 7, dist: 14, slow: 5, req: 'm_ice', desc: '前方を吹雪で包む。敵の動きが鈍る。' },
    { id: 'm_lava', name: '溶岩', tier: '上級', cat: 'magic', owner: 'mage', sp: 6, mp: 26, cd: 3, kind: 'aoe', elem: 'lava', pow: 55, r: 6, dist: 14, req: 'm_flame', desc: '地面から溶岩を噴き上げる。' },
    { id: 'm_storm', name: '嵐', tier: '上級', cat: 'magic', owner: 'mage', sp: 6, mp: 26, cd: 3, kind: 'aoe', elem: 'storm', pow: 40, r: 8, dist: 14, knock: 14, req: 'm_thunder', desc: '雷を伴う嵐で、敵をまとめて吹き飛ばす。' },
    { id: 'm_holy', name: '聖', tier: '上級', cat: 'magic', owner: 'priest', sp: 6, mp: 24, cd: 3, kind: 'nova', elem: 'holy', pow: 40, r: 8, undead: 3, heal: 20, desc: '聖なる光で周りの敵を焼く。アンデッドには3倍。自分も少し回復。' },
    { id: 'm_dark', name: '闇', tier: '上級', cat: 'magic', owner: 'necro', sp: 6, mp: 24, cd: 2.5, kind: 'bolt', elem: 'dark', pow: 50, speed: 24, drain: 0.3, desc: '闇の塊をぶつけ、与えた傷の一部を体力として吸い取る。' },
    { id: 'm_blast', name: '爆発', tier: '上級', cat: 'magic', owner: 'mage', sp: 7, mp: 32, cd: 4, kind: 'aoe', elem: 'blast', pow: 70, r: 9, dist: 18, knock: 10, req: 'm_flame', desc: '前方を大きく爆発させる。上級魔法でいちばん派手。' },
    // ---- 超級 ----
    { id: 'm_explosion', name: '爆裂魔法', tier: '超級', cat: 'magic', owner: 'mage', only: ['mage'], sp: 15, mp: 0, cd: 5, kind: 'explosion', elem: 'explosion', pow: 420, r: 22, dist: 34, req: 'm_blast', needFlag: 'explosionHint',
      desc: '最強の攻撃魔法。魔力をすべて使って、遠くの一帯を消し飛ばす。撃ったあとは倒れて動けなくなる。魔力が7割以上ないと撃てない。魔法使いの系統だけが覚えられる。' },
    { id: 'm_summon', name: '大召喚', tier: '超級', cat: 'magic', owner: 'mage', sp: 12, mp: 50, cd: 8, kind: 'grand', req: 'm_blast',
      desc: '何かを呼び出す。竜・鉄の巨人・巨大カエル・キャベツの群れのどれが来るかは運次第。反動でしばらく魔法が使えなくなる。' },
    // ---- 聖職者 ----
    { id: 'p_heal', name: 'ヒール', cat: 'magic', owner: 'priest', sp: 2, mp: 8, cd: 1.5, kind: 'heal', pow: 35, desc: '自分の体力を回復する。' },
    { id: 'p_purify', name: '浄化', cat: 'magic', owner: 'priest', sp: 3, mp: 12, cd: 3, kind: 'nova', elem: 'holy', pow: 0, r: 9, undead: 999, desc: '周りのアンデッドを浄化して消し去る。アンデッド以外には効かない。' },
    { id: 'p_bless', name: '祝福', cat: 'magic', owner: 'priest', sp: 3, mp: 14, cd: 10, kind: 'buff', buff: 'bless', dur: 40, desc: '40秒間、攻撃力と守りが少し上がる。幸運も上がる。' },
    // ---- 死霊術師 ----
    { id: 'n_drain', name: '吸魔の手', cat: 'magic', owner: 'necro', sp: 2, mp: 0, cd: 1.2, kind: 'melee', mult: 0.8, drain: 0.6, mpDrain: 6, desc: '触れた敵から体力と魔力を吸い取る（近接）。' },
    { id: 'n_raise', name: 'アンデッド召喚', cat: 'magic', owner: 'necro', sp: 4, mp: 20, cd: 6, kind: 'raise', dur: 45, desc: '骸骨の兵士を呼び出し、45秒間いっしょに戦わせる。' },
    { id: 'n_curse', name: '呪い', cat: 'magic', owner: 'necro', sp: 3, mp: 10, cd: 2, kind: 'bolt', elem: 'curse', pow: 8, speed: 26, weaken: 8, desc: '当たった敵を弱らせる（動きが遅く、攻撃が半分になる）。' },
    // ---- 狂戦士 ----
    { id: 'b_smash', name: '強撃', cat: 'combat', owner: 'berserker', sp: 1, st: 22, cd: 1.2, kind: 'melee', mult: 2.5, desc: '渾身の一撃。通常の2.5倍のダメージ。' },
    { id: 'b_whirl', name: '旋風斬り', cat: 'combat', owner: 'berserker', sp: 3, st: 35, cd: 3, kind: 'melee', mult: 1.6, radius: 3.8, desc: '回転して周りの敵をまとめて斬る。' },
    { id: 'b_rage', name: '狂化', cat: 'combat', owner: 'berserker', sp: 3, st: 10, cd: 25, kind: 'buff', buff: 'rage', dur: 20, desc: '20秒間、攻撃力が1.6倍になる。その間は魔法が使えない。' },
    { id: 'b_tough', name: '不屈', cat: 'combat', owner: 'berserker', sp: 2, kind: 'passive', desc: '最大体力が20%増える。' },
    // ---- 騎士 ----
    { id: 'k_guard', name: '防御姿勢', cat: 'combat', owner: 'knight', sp: 1, st: 15, cd: 8, kind: 'buff', buff: 'guard', dur: 10, desc: '10秒間、受けるダメージが60%減る。そのかわり動きが遅くなる。' },
    { id: 'k_taunt', name: '挑発', cat: 'combat', owner: 'knight', sp: 2, st: 10, cd: 6, kind: 'taunt', r: 22, desc: '周りの敵をすべて自分に引きつける。' },
    { id: 'k_bash', name: '盾撃', cat: 'combat', owner: 'knight', sp: 2, st: 20, cd: 2, kind: 'melee', mult: 1.2, stun: 3, desc: '盾で殴りつけ、敵を3秒間気絶させる。' },
    { id: 'k_iron', name: '鉄壁', cat: 'combat', owner: 'knight', sp: 2, kind: 'passive', desc: '受けるダメージがいつも20%減る。' },
    // ---- 盗賊 ----
    { id: 't_hide', name: '潜伏', cat: 'thief', owner: 'thief', sp: 2, mp: 5, cd: 10, kind: 'buff', buff: 'hide', dur: 20, desc: '20秒間、敵に気づかれなくなる。攻撃すると解ける。' },
    { id: 't_sense', name: '敵感知', cat: 'thief', owner: 'thief', sp: 1, kind: 'passive', desc: '近くの敵がコンパスに表示される。' },
    { id: 't_knife', name: 'ナイフ投げ', cat: 'thief', owner: 'thief', sp: 1, st: 10, cd: 0.7, kind: 'bolt', elem: 'knife', pow: 14, speed: 42, phys: true, desc: 'ナイフを投げる。魔力ではなくスタミナを使う。' },
    // ---- しょうもない系（全職同じ値段）----
    { id: 's_haggle', name: '値切り', cat: 'silly', owner: null, sp: 1, kind: 'passive', desc: '店での買い物が15%安くなる。' },
    { id: 's_run', name: '逃げ足', cat: 'silly', owner: null, sp: 1, kind: 'passive', desc: '走る速さが25%上がり、走ってもスタミナが減りにくい。' },
    { id: 's_cabbage', name: 'キャベツ捕獲', cat: 'silly', owner: null, sp: 1, kind: 'passive', desc: 'キャベツを倒すと2個手に入る。キャベツが逃げるのも少し遅くなる。' },
    { id: 's_party', name: '宴会芸', cat: 'silly', owner: null, sp: 1, mp: 3, cd: 4, kind: 'party', desc: '指先から噴水を出したり、扇子から花を出したりする。酒場でやるとチップがもらえる。' },
    { id: 's_luck', name: '幸運', cat: 'silly', owner: null, sp: 2, kind: 'passive', desc: '幸運が5上がる。拾える物や盗める物が良くなる。' },
    // ---- 上級職だけのスキル（転職で自動的に覚える）----
    { id: 'a_double', name: '二重詠唱', cat: 'unique', owner: 'archmage', sp: 0, kind: 'passive', desc: '魔法を2つ同時に撃つ（超級魔法は除く）。' },
    { id: 'a_frenzy', name: '血の昂り', cat: 'unique', owner: 'warlord', sp: 0, kind: 'passive', desc: '体力が少ないほど攻撃力が上がる（最大2.5倍）。' },
    { id: 'a_revive', name: '天の加護', cat: 'unique', owner: 'archpriest', sp: 0, kind: 'passive', desc: '倒れた直後に一度だけ自動で復活する。眠ると加護が戻る。' },
    { id: 'a_legion', name: '死者の行進', cat: 'unique', owner: 'necrolord', sp: 0, kind: 'passive', desc: '倒した敵がアンデッドになって、しばらくついて来て戦う（最大3体）。' },
    { id: 'a_devotion', name: '献身の盾', cat: 'unique', owner: 'paladin', sp: 0, kind: 'passive', desc: '敵はいつも自分を狙い、受けるダメージが45%減る。そのかわり攻撃がよく外れる。' },
    { id: 'a_steal', name: '窃盗', cat: 'unique', owner: 'phantom', sp: 0, st: 10, cd: 2, kind: 'steal', desc: '目の前の敵から何かを盗む。お金か、物か、なぜか誰かの下着か。' }
  ];
  D.SKILL = {}; D.SKILLS.forEach(s => { D.SKILL[s.id] = s; });

  // 道具と素材
  D.ITEMS = {
    potion: { name: '回復ポーション', price: 20, sell: 8, desc: '体力を50回復する。［R］キー' },
    ether: { name: '魔力ポーション', price: 30, sell: 12, desc: '魔力を40回復する。［T］キー' },
    ale: { name: '安い酒', price: 5, sell: 2, desc: '酒場で買える。女神ルミナが欲しがる。' },
    cabbage: { name: 'キャベツ', sell: 12, desc: 'よく跳ねる、活きのいいキャベツ。この町では高く売れる。' },
    pelt: { name: '山猫の毛皮', sell: 26, desc: '牙ひげの山猫の毛皮。ギルドが高めに買い取ってくれる。' },
    reply: { name: '返事の手紙', sell: 0, desc: '誰かから預かった、返事の手紙。濡らさないこと。' },
    frogmeat: { name: 'カエルの肉', sell: 7, desc: '巨大カエルの肉。鶏肉みたいな味がするらしい。' },
    fang: { name: 'ゴブリンの牙', sell: 5, desc: 'ゴブリンの牙。ギルドで買い取ってくれる。' },
    bone: { name: '古い骨', sell: 4, desc: 'さまよう骸骨のかけら。' },
    herb: { name: '薬草', sell: 3, desc: '草原に生えている薬草。採集の依頼に使う。' },
    parcel: { name: '預かった荷物', sell: 0, desc: '配達の依頼で預かった荷物。勝手に開けてはいけない。' },
    undies: { name: '誰かの下着', sell: 1, desc: 'なぜか盗めてしまった。持っていると受付嬢の目が冷たい。' },
    // 魔道具店の変な品物
    egg_stone: { name: '温めると爆発する石', price: 45, sell: 5, desc: '店主いわく「たぶん爆発します」。使い道は不明。', weird: true },
    quill: { name: '勝手にしゃべる羽根ペン', price: 120, sell: 3, desc: '書いた文字に文句を言う。うるさい。', weird: true },
    lamp3: { name: '三日に一度だけ光るランプ', price: 80, sell: 4, desc: '三日に一度、ほんの一瞬だけ光る。', weird: true },
    chest_x: { name: '絶対に開かない宝箱', price: 150, sell: 2, desc: '中身はだれも知らない。', weird: true },
    frog_flute: { name: 'カエル寄せの笛', price: 60, sell: 6, desc: '吹くとカエルが集まってくるらしい。危ない。', weird: true },
    // 死霊術師だけに出す品物
    catalyst: { name: '死霊術の触媒', price: 90, sell: 20, desc: '呼び出したアンデッドが倍の時間とどまる。持っているだけで効く。', necro: true },
    bone_ring: { name: '骨の指輪', price: 140, sell: 30, desc: '吸い取る力が5割増しになる。持っているだけで効く。', necro: true },
    black_cloak: { name: '黒い外套', price: 160, sell: 30, desc: '最大魔力が20増える。持っているだけで効く。', necro: true }
  };
  D.ITEM_ORDER = ['potion', 'ether', 'ale', 'cabbage', 'frogmeat', 'fang', 'bone', 'pelt', 'herb', 'parcel', 'reply', 'undies', 'egg_stone', 'quill', 'lamp3', 'chest_x', 'frog_flute', 'catalyst', 'bone_ring', 'black_cloak'];

  D.WEAPONS = {
    shortsword: { name: '短い剣', dmg: 10, cd: 0.5, range: 2.6, price: 0, kind: 'blade' },
    dagger: { name: '短剣', dmg: 8, cd: 0.35, range: 2.3, price: 30, kind: 'blade' },
    staff: { name: '木の杖', dmg: 6, cd: 0.55, range: 2.6, magic: 1.15, price: 30, kind: 'staff' },
    mace: { name: '鎚矛', dmg: 11, cd: 0.6, range: 2.5, price: 40, kind: 'mace' },
    longsword: { name: '長剣', dmg: 15, cd: 0.6, range: 2.9, price: 80, kind: 'blade' },
    greatsword: { name: '大剣', dmg: 24, cd: 0.95, range: 3.2, price: 220, kind: 'blade', big: true },
    wand: { name: '魔導の杖', dmg: 8, cd: 0.55, range: 2.6, magic: 1.4, price: 240, kind: 'staff' },
    mithril: { name: 'ミスリルの剣', dmg: 30, cd: 0.55, range: 3.0, price: 600, kind: 'blade' }
  };
  D.ARMORS = {
    clothes: { name: '旅の服', def: 0, price: 0 },
    leather: { name: '革の鎧', def: 0.12, price: 60 },
    chain: { name: '鎖帷子', def: 0.22, price: 180, metal: true },
    plate: { name: '板金鎧', def: 0.34, price: 420, metal: true, heavy: true }
  };
  D.SHOP_WEAPONS = ['dagger', 'staff', 'mace', 'longsword', 'greatsword', 'wand', 'mithril'];
  D.SHOP_ARMORS = ['leather', 'chain', 'plate'];
  D.MAGIC_SHOP = ['potion', 'ether', 'egg_stone', 'quill', 'lamp3', 'chest_x', 'frog_flute'];
  D.NECRO_SHOP = ['catalyst', 'bone_ring', 'black_cloak'];

  // 敵（H: 体力を調整。前は魔法使いのLv1が火→炎の2発で巨大カエルを倒せて、ゴブリンは1発だった。いまは序盤で数秒〜十数秒の戦い。測定は tests/t_h_bal.js）
  D.ENEMIES = {
    cabbage: { name: 'キャベツ', hp: 8, speed: 8.5, dmg: 3, range: 1.4, sight: 14, cd: 2.2, exp: 5, fly: true, height: 1.3, radius: 0.5, flee: true, drops: { cabbage: [1, 1] } },
    frog: { name: '巨大カエル', hp: 200, speed: 3.4, dmg: 5, range: 3.2, sight: 18, cd: 3.5, exp: 28, height: 1.4, radius: 1.6, swallow: true, drops: { frogmeat: [1, 2] }, gold: [0, 4] },
    goblin: { name: 'ゴブリン', hp: 80, speed: 5.4, dmg: 7, range: 1.8, sight: 20, cd: 1.3, exp: 16, height: 0.9, radius: 0.55, drops: { fang: [1, 1] }, gold: [2, 9] },
    skeleton: { name: 'さまよう骸骨', hp: 100, speed: 3.8, dmg: 9, range: 1.9, sight: 18, cd: 1.6, exp: 22, height: 1.1, radius: 0.55, undead: true, drops: { bone: [1, 2] }, gold: [1, 6] },
    frogking: { name: '大カエルの親分', hp: 1100, speed: 3.0, dmg: 10, range: 4.5, sight: 26, cd: 3.0, exp: 220, height: 2.6, radius: 3.2, swallow: true, boss: true, drops: { frogmeat: [5, 8] }, gold: [40, 60] },
    lynx: { name: '牙ひげの山猫', hp: 260, speed: 7.2, dmg: 12, range: 2.1, sight: 26, cd: 1.1, exp: 46, height: 1.0, radius: 0.75, windup: 0.38, drops: { pelt: [1, 1] }, gold: [8, 20] },
    summonfrog: { name: '召喚された巨大カエル', hp: 240, speed: 4.2, dmg: 5, range: 3.6, sight: 60, cd: 2.0, exp: 40, height: 2.0, radius: 2.2, swallow: true, drops: { frogmeat: [2, 3] }, gold: [0, 0] }
  };

  // H: 敵の「ため」（攻撃の前の構え。この間に下がれば当たらない）とボスの技。秒
  Object.assign(D.ENEMIES.frog, { windup: 0.6 });
  Object.assign(D.ENEMIES.goblin, { windup: 0.4 });
  Object.assign(D.ENEMIES.skeleton, { windup: 0.5 });
  Object.assign(D.ENEMIES.summonfrog, { windup: 0.55 });
  // 親分: 体力が半分を切ると怒って速くなり、ためてから地ならし（範囲攻撃。ジャンプでかわせる）を打つ
  Object.assign(D.ENEMIES.frogking, { windup: 0.9, enrage: 0.5, enrageSpeed: 1.25, enrageCd: 0.75, slam: { r: 9, dmg: 24, wind: 1.3, cd: 9, jump: 0.3 } });

  // 依頼。type: kill / gather / deliver / noise / talk / watch（boss は使っていない）
  D.QUESTS = [
    { id: 'q_frog', type: 'kill', target: 'frog', n: 3, name: '巨大カエル討伐', reward: 60, exp: 40, desc: '町の外の草原で巨大カエルが増えています。3匹退治してください。金属の鎧を着ている人は食べられにくいそうです。' },
    { id: 'q_frog2', type: 'kill', target: 'frog', n: 6, name: '巨大カエルの大量発生', reward: 140, exp: 90, minLv: 4, desc: '巨大カエルを6匹退治してください。繁殖期で気が立っています。' },
    { id: 'q_goblin', type: 'kill', target: 'goblin', n: 5, name: 'ゴブリンの群れ退治', reward: 80, exp: 50, desc: '東の街道沿いの林にゴブリンの群れが住みつきました。5匹退治してください。' },
    { id: 'q_cabbage', type: 'kill', target: 'cabbage', n: 10, name: 'キャベツの収穫', reward: 110, exp: 50, desc: '今年もキャベツが飛び立つ季節です！南の畑で10玉捕まえてください。1玉ごとに買い取りもします。' },
    { id: 'q_skeleton', type: 'kill', target: 'skeleton', n: 4, name: '墓地の見回り', reward: 90, exp: 60, minLv: 3, desc: '夜になると西の古い墓地に骸骨がさまよい出ます。4体倒してください。聖職者の方歓迎。' },
    { id: 'q_herb', type: 'gather', item: 'herb', n: 6, name: '薬草の採集', reward: 40, exp: 30, desc: '草原で薬草を6つ集めてきてください。光っている草が目印です。' },
    { id: 'q_deliver', type: 'deliver', name: '荷物の配達', reward: 25, exp: 20, desc: '武器屋のガンツさんから荷物を受け取って、宿屋のマーサさんに届けてください。' },
    { id: 'q_noise', type: 'noise', name: '騒音の苦情', reward: 30, exp: 30, needFlag: 'sawExplosion', desc: '毎日お昼に東の丘から爆音がします。犯人を説得してやめさせてください。……たぶん無理です。' },
    { id: 'q_boss', type: 'kill', target: 'frogking', n: 1, name: '大カエルの親分', reward: 300, exp: 260, minLv: 6, desc: '南の湿った草原の奥に、家ほどもある大カエルが現れました。腕に自信のある方のみ。' }
  ];
  // H: 追加の依頼。once: 一度きり／ needFlag: 印が立つと掲示板に出る／ type talk は npc と話す、watch は丘の爆裂を見届ける
  D.QUESTS.push(
    { id: 'q_fang', type: 'gather', item: 'fang', n: 6, name: 'ゴブリンの牙の納品', reward: 55, exp: 40, desc: '武具の素材にするゴブリンの牙を6本、ギルドまで。林のゴブリンを倒せば手に入ります。' },
    { id: 'q_frogmeat', type: 'gather', item: 'frogmeat', n: 4, name: 'カエル唐揚げの仕入れ', reward: 65, exp: 45, desc: '酒場のマスターが、カエルの肉を4つ欲しがっています。ギルドが仲介しますので、ここへ。' },
    { id: 'q_bone', type: 'gather', item: 'bone', n: 5, name: '骨の標本づくり', reward: 70, exp: 50, minLv: 3, desc: '墓地の骸骨の骨を5つ。学者さんが標本にするそうです。夜の墓地は危ないのでお気をつけて。' },
    { id: 'q_ale', type: 'gather', item: 'ale', n: 3, name: '女神様への差し入れ', reward: 45, exp: 25, desc: '酒場のツケが膨らんでいます。ルミナさまの代わりに、安い酒を3本ギルドへ納めてください（酒場で買えます）。……利息のかわりだそうです。' },
    { id: 'q_herb2', type: 'gather', item: 'herb', n: 12, name: '薬草の大口注文', reward: 90, exp: 55, minLv: 4, desc: '宿屋と薬屋から、薬草を12本まとめて頼まれました。光っている草は朝になると生え直します。' },
    { id: 'q_goblin2', type: 'kill', target: 'goblin', n: 10, name: 'ゴブリン砦の掃討', reward: 190, exp: 120, minLv: 6, desc: '街道の林のゴブリンが数を増やしています。10匹ほど減らしてください。' },
    { id: 'q_skeleton2', type: 'kill', target: 'skeleton', n: 8, name: '墓地の大掃除', reward: 230, exp: 150, minLv: 7, desc: '夜の墓地の骸骨を8体。聖職者の浄化ならあっという間だそうです。' },
    { id: 'q_lynx', type: 'kill', target: 'lynx', n: 2, name: '牙ひげの山猫', reward: 320, exp: 240, minLv: 8, desc: '町の西の岩場に、家畜を襲う大きな山猫がいます。素早いので、飛びかかる前の構えを見て下がってください。' },
    { id: 'q_watch', type: 'watch', name: '爆裂の観察記録', reward: 35, exp: 40, minLv: 2, desc: '東の丘の爆音の「記録」を取りたい、と学者さんが言っています。正午に丘の近くで、爆発を見届けてきてください（丘から150m以内）。' },
    { id: 'q_letter', type: 'talk', npc: 'royd', once: true, needFlag: 'letterKnown', name: '届かなかった祈りの返事', reward: 150, exp: 120, desc: '空の下の誰かが、行方知れずの人を想って手紙を書いたらしい。酒場の隅にいる元・飛行艇乗りのロイドさんと話してきてください。' }
  );
  D.QUEST = {}; D.QUESTS.forEach(q => { D.QUEST[q.id] = q; });

  // ルミナのヒント（お酒やお金をあげるとたまに教えてくれる）
  D.HINTS = [
    '東の丘でね、毎日お昼ちょうどに爆発する子がいるのよ。撃ったあと倒れてるから、おぶって町まで連れて帰ってあげると喜ぶわよ。',
    'レベルが15になったら、ギルドで上級職に転職できるの。冒険者は……ごめんね、上級職ないのよ。',
    '巨大カエルはね、金属が嫌いなの。鎖帷子とか板金鎧を着てると、食べられにくいわ。',
    '飲み込まれたら、［Space］を連打するか殴りまくるの！ 私はいつもそうしてるわ。',
    'キャベツ狩りの依頼はおいしいわよ。キャベツ自体も高く売れるし。',
    '夜の墓地には骸骨が出るわ。浄化してあげたいけど、私は今日は休みなの。',
    '宿屋はちゃんと高いお金を払えば全回復するわよ。馬小屋は……まあ、慣れよ慣れ。',
    'スキルポイントはレベルが上がるともらえるの。冒険者カード（［Tab］）でスキルを覚えなさい。',
    '魔道具店の店主さん、いい人なんだけど、変な物ばっかり仕入れて毎月赤字なのよね。',
    '爆裂魔法？ あんなの魔力を全部使うのよ。撃ったら倒れるの。ロマンよね〜。',
    '大召喚は運しだい。竜が来たらラッキー……かと思ったら、帰りぎわに撃ってくるから気をつけてね。',
    '天界に帰りたくなったら、町の北にある光の階段に来て。私、たいていそこにいるから。'
  ];
  D.LUMINA_IDLE = [
    'ふふん、この偉大な女神ルミナ様に何か用？',
    'ねぇ、ちょっとだけお金貸してくれない？ ちゃんと返すから。たぶん。',
    '天界の上司がね、また送り出した人数が足りないって言うのよ……ひどくない！？',
    '宴会芸なら任せて！ 女神の宴会芸は神の領域よ！',
    'お酒……お酒のにおいがするわ……あなた、持ってない？',
    'べ、別に借金なんてしてないわよ！ ちょっと天界に前借りしてるだけ！',
    '浄化と宴会芸なら、だれにも負けないわ！ ……それ以外？ 聞かないで。'
  ];
  D.NECRO_COMPLAINTS = [
    'ちょっと！ 死霊術師なんて、よく女神の前に顔を出せるわね！？ 浄化するわよ！？',
    '……なんか骨くさいんだけど。あなたでしょ。',
    'アンデッドを連れ歩くとか、ほんっとに信じられない！ 女神への冒涜よ！'
  ];
  D.NINA_RATINGS = [
    [380, '……ふむ。今日の爆裂は、魔力の乗りがいまひとつですね。45点。'],
    [520, 'いい音です。地面の揺れも合格。72点をあげましょう。'],
    [99999, '…………最高です。全身がしびれました。今日の爆裂は、100点です！']
  ];
})(SKY);
