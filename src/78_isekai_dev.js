/* ==== 78_isekai_dev.js ====
 * 隠しエリア：開発者ツールから使う処理（v5。所持金・レベル・職業・スキル・持ち物・装備・進行・移動・敵）
 * build.py が番号順につないで 灰空の航路.html を作る。どこに何があるかは README.md を参照。
 * パネルは 55_devtools.js。ここの関数は、飛行艇の世界にいるときも「状態を書きかえるだけ」のものは使える（S.state.isekai を直す）。
 * 異世界の中でしか使えないもの（移動・敵）は IK.inWorld() を見て、使えないときは理由の文字列を返す。
 */
(function (S) {
  const { D, IK, W, rand, snd, ui } = S._ikm;  // ← ファイル間の共有（README「ファイルをまたぐ名前」参照）
  const K = () => IK.ensure(S.state);
  IK.inWorld = () => !!(S.main && S.main.mode === 'isekai' && IK.rt);
  const fixHpMp = ik => { ik.hp = Math.min(Math.max(ik.hp, 1), IK.maxHp(ik)); ik.mp = Math.min(Math.max(0, ik.mp), IK.maxMp(ik)); };
  IK.dev = {};
  const X = IK.dev;
  // ---- お金・借金 ----
  X.setGold = n => { const ik = K(); ik.gold = Math.max(0, Math.min(999999999, Math.round(+n || 0))); };
  X.addGold = n => { const ik = K(); X.setGold(ik.gold + (+n || 0)); };
  // ---- レベル・経験値・スキルポイント ----
  X.setLv = lv => {
    const ik = K(), old = ik.lv;
    ik.lv = S.clamp(Math.round(+lv || 1), 1, D.MAX_LV); ik.exp = 0;
    if (ik.lv > old) ik.sp += (ik.lv - old) * D.SP_PER_LV;   // ふつうに上がったときと同じだけスキルポイントをもらう
    ik.hp = IK.maxHp(ik); ik.mp = IK.maxMp(ik);
  };
  X.expToNext = () => { const ik = K(); if (ik.lv < D.MAX_LV) ik.exp = D.needExp(ik.lv) - 1; };
  X.addSp = n => { const ik = K(); ik.sp = Math.max(0, (ik.sp || 0) + (+n || 0)); };
  // ---- 職業（登録料なし。ステータスが無ければ振り直す） ----
  X.setJob = id => {
    const ik = K();
    if (id === 'none') { ik.registered = false; ik.job = null; ik.adv = false; fixHpMp(ik); return; }
    let job = id, adv = false;
    if (D.ADV[id]) { job = D.ADV[id].base; adv = true; }
    if (!D.JOBS[job]) return;
    if (!ik.stats) ik.stats = IK.rollStats();
    const was = ik.registered;
    ik.registered = true; ik.job = job; ik.adv = adv;
    if (!was) { ik.sp = Math.max(ik.sp || 0, D.START_SP); }
    if (adv) { const u = D.ADV[id].unique; ik.skills[u] = 1; IK.autoSlot(ik, u); }
    const wpn = D.JOBS[job].weapon; ik.owned[wpn] = 1;
    ik.hp = IK.maxHp(ik); ik.mp = IK.maxMp(ik);
  };
  X.rollStats = () => { const ik = K(); ik.stats = IK.rollStats(); fixHpMp(ik); };
  X.maxStats = () => { const ik = K(); ik.stats = ik.stats || IK.rollStats(); for (const [k] of D.STATS) ik.stats[k] = 20; fixHpMp(ik); };
  // ---- スキル（覚える条件を無視する。爆裂魔法に要る「覚え方のヒント」の印も立てる） ----
  X.learn = (id, on) => {
    const ik = K(), sk = D.SKILL[id]; if (!sk) return;
    if (on) { ik.skills[id] = 1; IK.autoSlot(ik, id); if (sk.needFlag) ik.flags[sk.needFlag] = 1; }
    else { delete ik.skills[id]; const i = ik.slots.indexOf(id); if (i >= 0) ik.slots[i] = null; }
    fixHpMp(ik);
  };
  // which: 'magic' 魔法だけ / 'home' 元の世界で使える初級魔法 / 'all' 全部（上級職だけのスキルも）
  X.learnAll = which => {
    const ik = K(); let n = 0;
    for (const sk of D.SKILLS) {
      if (which === 'magic' && sk.cat !== 'magic') continue;
      if (which === 'home' && !sk.home) continue;
      if (!ik.skills[sk.id]) { X.learn(sk.id, true); n++; }
    }
    // 空いているキーに、攻撃魔法を強い順に入れる
    return n;
  };
  X.forgetAll = () => { const ik = K(); ik.skills = {}; ik.slots = [null, null, null, null, null]; fixHpMp(ik); };
  X.slot = (id, i) => { const ik = K(); if (!ik.skills[id]) X.learn(id, true); IK.setSlot(id, i); };
  // ---- 体力・魔力 ----
  X.heal = () => {
    const ik = K(); ik.hp = IK.maxHp(ik); ik.mp = IK.maxMp(ik); ik.reviveUsed = false;
    const rt = IK.rt; if (rt) { rt.collapseT = 0; rt.sealT = 0; rt.cds = {}; if (rt.deadT > 0) rt.deadT = 0.01; }
    if (IK.p) IK.p.stamina = 100;
  };
  // ---- 持ち物 ----
  X.item = (k, n) => { const ik = K(); if (!D.ITEMS[k]) return; ik.items[k] = Math.max(0, Math.min(9999, (ik.items[k] || 0) + (+n || 0))); if (!ik.items[k]) delete ik.items[k]; };
  X.itemSet = (k, n) => { const ik = K(); if (!D.ITEMS[k]) return; if (n > 0) ik.items[k] = n; else delete ik.items[k]; };
  X.itemsAll = n => { for (const k of D.ITEM_ORDER) if (k !== 'parcel' && k !== 'undies') X.item(k, n); };
  X.itemsClear = () => { K().items = {}; };
  // ---- 武器・防具 ----
  X.ownAll = () => { const ik = K(); for (const k in D.WEAPONS) ik.owned[k] = 1; for (const k in D.ARMORS) ik.owned[k] = 1; };
  X.equip = id => {
    const ik = K();
    if (D.WEAPONS[id]) { ik.owned[id] = 1; ik.weapon = id; if (IK.inWorld() && IK.prepWeaponModels) IK.prepWeaponModels(); }
    else if (D.ARMORS[id]) { ik.owned[id] = 1; ik.armor = id; }
    fixHpMp(ik);
  };
  // ---- 進行（借金・ニーナ・印・依頼） ----
  X.PROGRESS_FLAGS = [['visitedTown', '町に来たことがある'], ['explosionHint', '爆裂魔法の覚え方を知っている（ニーナ）'], ['sawExplosion', 'ニーナの爆裂を見た（騒音の依頼が出る）'], ['boomTip', '爆裂の案内を見た'], ['letterKnown', '祈りの手紙を知っている（ロイドの依頼が出る）']];
  X.flag = (k, on) => { const ik = K(); if (on) ik.flags[k] = 1; else delete ik.flags[k]; };
  X.reset = what => {
    const ik = K();
    if (what === 'debt') ik.debt = 0;
    else if (what === 'nina') ik.nina = { aff: 0, boomDay: -1, delivered: -1, carried: false };
    else if (what === 'flags') ik.flags = {};
    else if (what === 'flagsAll') for (const [k] of X.PROGRESS_FLAGS) ik.flags[k] = 1;
    else if (what === 'quests') ik.quests = { active: {}, done: {} };
    else if (what === 'broken') { ik.broken = { day: -1, ids: [] }; if (IK.inWorld() && IK.applyBroken) IK.applyBroken(); }
    else if (what === 'herbs') { ik.herbs = {}; ik.herbDay = -1; if (IK.inWorld() && IK.applyBroken) IK.applyBroken(); }
  };
  // 受けている依頼のうち、倒す依頼と集める依頼を「条件を満たした（報告待ち）」にする
  X.questsReady = () => {
    const ik = K(); let n = 0;
    for (const id in ik.quests.active) {
      const q = D.QUEST[id], a = ik.quests.active[id]; if (!q) continue;
      if (q.type === 'kill' || q.type === 'boss') { a.prog = q.n; n++; }
      else if (q.type === 'gather') { ik.items[q.item] = Math.max(ik.items[q.item] || 0, q.n); n++; }
      else if (q.type === 'talk' || q.type === 'watch' || q.type === 'noise') { a.prog = 1; if (a.stage === 'royd' || a.stage === 'lumina') a.stage = 'done'; n++; }
      else if (q.type === 'deliver') { a.stage = 'done'; delete ik.items.parcel; n++; }
    }
    return n;
  };
  // ---- 移動（異世界の中だけ） ----
  X.SPOTS = [
    ['heaven', '天界（ルミナの前）', 'heaven', 0, -6, Math.PI],
    ['plaza', '町の広場', 'town', 0, 14, 0],
    ['guild', '冒険者ギルドの前', 'town', null, null, Math.PI],
    ['stairs', '光の階段（天界へ）', 'town', 0, -92, Math.PI],
    ['hill', '東の丘（ニーナ）', 'town', 236, -52, -1.2],
    ['farm', 'キャベツ畑', 'town', -60, 140, Math.PI],
    ['grass', '南の草原（巨大カエル）', 'town', 95, 150, Math.PI],
    ['woods', '街道の林（ゴブリン）', 'town', 180, 95, -Math.PI / 2],
    ['grave', '古い墓地（夜に骸骨）', 'town', -150, 70, Math.PI / 2],
    ['marsh', '湿った草原の奥（親分）', 'town', 150, 270, Math.PI],
    ['gate', '町の東の門の外', 'town', 118, -12, -Math.PI / 2],
    ['rocks', '西の岩場（山猫）', 'town', -215, -130, 2.3],
    ['tavern', '酒場の隅（ロイド）', 'town', -3, -37, 0],
    ['ruins', '★新ステージ：蒼穹の古代遺跡', 'ruins', 0, 46, 0],
    ['volcano', '★新ステージ：紅蓮の火山渓谷', 'volcano', 0, 52, 0],
    ['abyss', '★新ステージ：星天の無限闘技場', 'abyss', 0, 36, 0],
    ['snowfield', '★新ステージ：白銀の吹雪雪原', 'snowfield', 0, 48, 0],
    ['onsen', '★新ステージ：湯けむり温泉郷', 'onsen', 0, 46, 0],
    ['mansion', '★新ステージ：呪われた洋館（マイホーム）', 'mansion', 0, 24, 0]
  ];
  X.warp = id => {
    if (!IK.inWorld()) return '異世界にいるときだけ使える';
    const s = X.SPOTS.find(q => q[0] === id); if (!s) return '場所がない';
    let x = s[3], z = s[4];
    if (id === 'guild') { x = W.guild.x; z = W.guild.z + W.guild.d / 2 + 4; }
    const yaw = s[5];
    const pos = { x, y: 0, z, yaw };
    if (IK.rt.area !== s[2]) { IK.setArea(s[2], pos); }
    else { const p = IK.p; p.x = x; p.z = z; p.y = W.groundAt(x, z); p.yaw = yaw; p.pitch = 0; IK.rt.vx = IK.rt.vy = IK.rt.vz = 0; }
    IK.save();
    return null;
  };
  X.spawn = (type, n) => {
    if (!IK.inWorld()) return '異世界にいるときだけ使える';
    if (IK.rt.area === 'heaven') return '天界では敵を出せない（町・遺跡・火山・闘技場で出せます）';
    const def = D.ENEMIES[type]; if (!def) return '敵の種類がない';
    const p = IK.p, fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    for (let i = 0; i < n; i++) {
      const a = (i - (n - 1) / 2) * 0.4, d = 10 + (def.radius || 1) * 2 + (i % 3) * 2;
      const x = p.x + (fx * Math.cos(a) - fz * Math.sin(a)) * d, z = p.z + (fz * Math.cos(a) + fx * Math.sin(a)) * d;
      const en = IK.spawnEnemy(type, x, z, 'dev');
      if (!def.flee && !(S.dev && S.dev.peaceful)) { en.state = 'chase'; en.alert = 8; }
    }
    return null;
  };
  X.summonBossEvent = which => {
    if (!IK.inWorld()) return '異世界にいるときだけ使える';
    if (IK.ex && IK.ex.summonBossEvent) return IK.ex.summonBossEvent(which);
    return 'イベントモジュールが見つからない';
  };
  X.killAll = () => {
    if (!IK.inWorld()) return 0;
    let n = 0;
    for (const e of IK.rt.enemies) if (!e.dead) { e.dead = true; e.deadT = 0.6; n++; }
    return n;
  };
  X.enemyCount = () => IK.rt ? IK.rt.enemies.filter(e => !e.dead).length : 0;
  // ---- 状態の要約（パネルに出す） ----
  X.summary = () => {
    const ik = K();
    return { gold: ik.gold, debt: ik.debt, lv: ik.lv, exp: ik.exp, need: ik.lv < D.MAX_LV ? D.needExp(ik.lv) : 0, sp: ik.sp, job: IK.jobName(ik), hp: Math.round(ik.hp), mhp: IK.maxHp(ik), mp: Math.round(ik.mp), mmp: IK.maxMp(ik), skills: Object.keys(ik.skills).length, weapon: D.WEAPONS[ik.weapon].name, armor: D.ARMORS[ik.armor].name, where: ik.where, nina: ik.nina };
  };
})(SKY);
