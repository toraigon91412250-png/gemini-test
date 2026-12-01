/* ==== 72_isekai_state.js ====
 * 隠しエリア：状態・冒険者登録と転職・経験値とお金・入口と出口・毎日の処理
 * build.py が番号順につないで 灰空の航路.html を作る。どこに何があるかは README.md を参照。
 */
/* 灰空の航路 — 隠しエリア ゲームの動き */
(function (S) {
  const killEnemy = (...args) => S._ikm.killEnemy(...args);  // ← ファイル間の共有（README「ファイルをまたぐ名前」参照）
  const D = S.IKD, IK = S.isekai, W = IK.W;
  const I = S.input;
  const ui = (fn, ...a) => { const u = S.ui; if (u && u[fn]) return u[fn](...a); };
  const snd = (n, o) => { if (S.audio && S.audio.play) S.audio.play(n, o); };
  const down = c => !!I.keys[c], hit = c => !!I.pressed[c];
  const EYE = 1.62, RAD = 0.35, GRAV = 20, JUMP = 6.3, WALK = 4.6, DASH = 8.0;
  const rand = () => Math.random();
  IK.EYE = EYE;

  // ================= 状態 =================
  IK.ensure = function (st) {
    if (!st.isekai || typeof st.isekai !== 'object') st.isekai = {};
    const ik = st.isekai;
    const def = {
      v: 1, where: null, seen: 0, registered: false, job: null, adv: false, stats: null, lv: 1, exp: 0, sp: 0,
      hp: 100, mp: 30, gold: 0, weapon: 'shortsword', armor: 'clothes', debt: 0, debug: false,
      herbDay: -1, partyT: -99, hintIdx: 0, ship: null, pos: null, reviveUsed: false, noExpTip: false
    };
    for (const k in def) if (ik[k] === undefined) ik[k] = def[k];
    const obj = (k, d) => { if (!ik[k] || typeof ik[k] !== 'object' || Array.isArray(ik[k])) ik[k] = Object.assign({}, d || {}); else if (d) for (const q in d) if (ik[k][q] === undefined) ik[k][q] = d[q]; };
    obj('skills'); obj('items'); obj('owned', { shortsword: 1, clothes: 1 }); obj('flags'); obj('kills'); obj('herbs');
    obj('quests'); obj('nina', { aff: 0, boomDay: -1, delivered: -1, carried: false }); obj('broken', { day: -1, ids: [] });
    if (!ik.quests.active || typeof ik.quests.active !== 'object') ik.quests.active = {};
    if (!ik.quests.done || typeof ik.quests.done !== 'object') ik.quests.done = {};
    if (!Array.isArray(ik.broken.ids)) ik.broken.ids = [];
    if (!Array.isArray(ik.slots) || ik.slots.length !== 5) ik.slots = [null, null, null, null, null];
    if (ik.registered && !D.JOBS[ik.job]) { ik.registered = false; ik.job = null; ik.adv = false; }
    if (!D.WEAPONS[ik.weapon]) ik.weapon = 'shortsword';
    if (!D.ARMORS[ik.armor]) ik.armor = 'clothes';
    if (ik.where !== 'heaven' && ik.where !== 'town') ik.where = null;
    ik.lv = S.clamp(+ik.lv || 1, 1, D.MAX_LV) | 0;
    IK.sanitize(ik);
    return ik;
  };
  // H: 壊れたセーブ・手で書きかえたセーブ・古い版のセーブで、数でない値・知らないスキル/依頼/道具が入っていても落ちないように直す。
  // 意味は変えない（正しい値はそのまま）。直した項目の数を返す
  IK.sanitize = function (ik) {
    let fixed = 0;
    const fin = (o, k, def, lo, hi) => { let v = +o[k]; if (!isFinite(v)) { v = def; fixed++; } const c = Math.min(hi, Math.max(lo, v)); if (c !== o[k]) { if (c !== v || typeof o[k] !== 'number') fixed++; } o[k] = c; };
    fin(ik, 'exp', 0, 0, 1e9); ik.exp = Math.floor(ik.exp);
    fin(ik, 'sp', 0, 0, 9999); ik.sp = Math.floor(ik.sp);
    fin(ik, 'gold', 0, 0, 999999999); ik.gold = Math.floor(ik.gold);
    fin(ik, 'debt', 0, 0, 99999999); ik.debt = Math.floor(ik.debt);
    fin(ik, 'hintIdx', 0, 0, 1e6); ik.hintIdx = Math.floor(ik.hintIdx);
    fin(ik, 'partyT', -99, -99, 1e9); fin(ik, 'herbDay', -1, -1, 1e9);
    if (ik.stats !== null && (typeof ik.stats !== 'object' || Array.isArray(ik.stats))) { ik.stats = null; fixed++; }
    if (ik.stats) for (const [k] of D.STATS) { fin(ik.stats, k, 8, 1, 60); ik.stats[k] = Math.floor(ik.stats[k]); }
    if (ik.registered && !ik.stats) { ik.stats = {}; for (const [k] of D.STATS) ik.stats[k] = 8; fixed++; }
    for (const k of Object.keys(ik.skills)) if (!D.SKILL[k] || !ik.skills[k]) { delete ik.skills[k]; fixed++; } else ik.skills[k] = 1;
    const seen = {};
    for (let i = 0; i < 5; i++) { const id = ik.slots[i]; if (id === null) continue; const sk = typeof id === 'string' && D.SKILL[id]; if (!sk || !ik.skills[id] || sk.kind === 'passive' || seen[id]) { ik.slots[i] = null; fixed++; } else seen[id] = 1; }
    for (const k of Object.keys(ik.items)) { const v = Math.floor(+ik.items[k]); if (!D.ITEMS[k] || !isFinite(v) || v <= 0) { delete ik.items[k]; fixed++; } else ik.items[k] = Math.min(9999, v); }
    for (const k of Object.keys(ik.owned)) if (!D.WEAPONS[k] && !D.ARMORS[k]) { delete ik.owned[k]; fixed++; }
    ik.owned.shortsword = 1; ik.owned.clothes = 1;
    if (!ik.owned[ik.weapon]) { ik.weapon = 'shortsword'; fixed++; }
    if (!ik.owned[ik.armor]) { ik.armor = 'clothes'; fixed++; }
    for (const k of Object.keys(ik.kills)) { const v = Math.floor(+ik.kills[k]); if (!isFinite(v) || v < 0) { delete ik.kills[k]; fixed++; } else ik.kills[k] = v; }
    for (const id of Object.keys(ik.quests.active)) {
      const a = ik.quests.active[id];
      if (!D.QUEST[id] || !a || typeof a !== 'object') { delete ik.quests.active[id]; fixed++; continue; }
      fin(a, 'prog', 0, 0, 9999);
    }
    for (const id of Object.keys(ik.quests.done)) { const v = +ik.quests.done[id]; if (!D.QUEST[id] || !isFinite(v)) { delete ik.quests.done[id]; fixed++; } }
    const n = ik.nina;
    fin(n, 'aff', 0, 0, 9999); fin(n, 'boomDay', -1, -1, 1e9); fin(n, 'delivered', -1, -1, 1e9); n.carried = !!n.carried;
    if (ik.pos) {
      const p = ik.pos;
      if (typeof p !== 'object' || !isFinite(+p.x) || !isFinite(+p.z)) { ik.pos = null; fixed++; }
      else { const B = ik.where === 'town' ? W.BOUND - 6 : 25; fin(p, 'x', 0, -B, B); fin(p, 'z', 0, -B, B); fin(p, 'y', 0, -50, 200); fin(p, 'yaw', 0, -1e3, 1e3); p.pitch = 0; }
    }
    if (ik.hp !== undefined) { fin(ik, 'hp', 100, 0, 1e5); if (ik.registered || ik.hp > 0) ik.hp = Math.max(1, ik.hp); }
    fin(ik, 'mp', 0, 0, 1e5);
    ik.sanitized = fixed;   // 直した数（テスト・開発者ツール用。保存はされるが無害）
    return fixed;
  };
  const K = () => S.state.isekai;
  IK.advId = ik => (ik.adv && ik.job && D.JOBS[ik.job].adv) || null;
  IK.jobName = ik => !ik.registered ? '未登録' : ik.adv ? D.ADV[IK.advId(ik)].name : D.JOBS[ik.job].name;
  IK.stat = function (ik, k) {
    let v = ik.stats ? ik.stats[k] : 8;
    if (k === 'luk' && ik.skills.s_luck) v += 5;
    if (k === 'luk' && IK.rt && IK.rt.buffs.bless > 0) v += 3;
    return v;
  };
  IK.maxHp = function (ik) {
    if (!ik.registered) return 100;
    const j = D.JOBS[ik.job];
    let h = j.hp + IK.stat(ik, 'vit') * 3 + (ik.lv - 1) * 8 + (ik.adv ? D.ADV[IK.advId(ik)].hp : 0);
    if (ik.skills.b_tough) h *= 1.2;
    return Math.round(h);
  };
  IK.maxMp = function (ik) {
    if (!ik.registered) return 30;
    const j = D.JOBS[ik.job];
    return Math.round(j.mp + IK.stat(ik, 'mag') * 3 + (ik.lv - 1) * 4 + (ik.adv ? D.ADV[IK.advId(ik)].mp : 0) + (ik.items.black_cloak ? 20 : 0));
  };
  IK.favored = (ik, sk) => !!(ik.registered && sk.owner && sk.owner === ik.job);
  IK.powMul = (ik, sk) => IK.favored(ik, sk) ? (ik.adv ? 1.5 : 1.3) : 1;
  IK.costMul = (ik, sk) => IK.favored(ik, sk) ? (ik.adv ? 0.55 : 0.7) : 1;
  IK.spCost = (ik, sk) => sk.owner ? Math.max(1, Math.ceil(sk.sp * (IK.favored(ik, sk) ? (ik.adv ? 0.5 : 0.6) : 1))) : sk.sp;
  IK.mpCost = (ik, sk) => Math.ceil((sk.mp || 0) * IK.costMul(ik, sk));
  IK.stCost = (ik, sk) => Math.ceil((sk.st || 0) * IK.costMul(ik, sk));
  IK.skillStatus = function (ik, sk) {
    if (ik.skills[sk.id]) return { state: 'learned' };
    if (sk.cat === 'unique') return { state: 'locked', reason: D.ADV[sk.owner].name + 'に転職すると覚える' };
    if (!ik.registered) return { state: 'locked', reason: '冒険者登録が必要' };
    const j = D.JOBS[ik.job];
    if (sk.only && sk.only.indexOf(ik.job) < 0) return { state: 'forbid', reason: '魔法使いの系統だけが覚えられる' };
    if (sk.owner && j.opp === sk.owner) return { state: 'forbid', reason: '反対の職業（' + D.JOBS[sk.owner].name + '）のスキルは覚えられない' };
    if (sk.req && !ik.skills[sk.req]) return { state: 'locked', reason: '先に「' + D.SKILL[sk.req].name + '」を覚える' };
    if (sk.needFlag && !ik.flags[sk.needFlag]) return { state: 'locked', reason: 'まだ覚え方が分からない（東の丘の少女が何か知っているらしい）' };
    const cost = IK.spCost(ik, sk);
    return { state: ik.sp >= cost ? 'ok' : 'nosp', cost, reason: ik.sp >= cost ? '' : 'スキルポイントが足りない' };
  };
  IK.autoSlot = function (ik, id) {
    const sk = D.SKILL[id];
    if (!sk || sk.kind === 'passive' || ik.slots.indexOf(id) >= 0) return;
    const i = ik.slots.indexOf(null);
    if (i >= 0) ik.slots[i] = id;
  };
  IK.learn = function (id) {
    const ik = K(), sk = D.SKILL[id];
    if (!sk) return false;
    const s = IK.skillStatus(ik, sk);
    if (s.state !== 'ok') { ui('msg', s.reason || '覚えられない', 'warn'); snd('deny'); return false; }
    ik.sp -= s.cost; ik.skills[id] = 1;
    IK.autoSlot(ik, id);
    if (id === 'b_tough' || id === 's_luck') ik.hp = Math.min(IK.maxHp(ik), ik.hp);
    ui('msg', '「' + sk.name + '」を覚えた' + (sk.kind !== 'passive' ? '（キー［' + (ik.slots.indexOf(id) + 1 || '-') + '］）' : ''), 'good');
    snd('upgrade');
    return true;
  };
  IK.setSlot = function (id, i) {
    const ik = K();
    if (!ik.skills[id]) return;
    const j = ik.slots.indexOf(id);
    if (j >= 0) ik.slots[j] = ik.slots[i];
    ik.slots[i] = id;
  };

  // ---- 冒険者登録・転職 ----
  IK.rollStats = function () {
    const st = {};
    for (const [k] of D.STATS) { let v = 5 + Math.floor(rand() * 9); if (rand() < 0.22) v += 4; st[k] = v; }
    return st;
  };
  IK.eligibleAdv = function (ik) {
    const out = [];
    if (!ik.stats) return out;
    for (const id in D.ADV) { const a = D.ADV[id]; if (Object.keys(a.req).every(k => ik.stats[k] >= a.req[k])) out.push(id); }
    return out;
  };
  IK.register = function (choice) {
    const ik = K();
    if (ik.registered) return false;
    if (ik.gold < D.REG_FEE) { ui('msg', '登録料が足りない', 'warn'); return false; }
    let job = choice, adv = false;
    if (D.ADV[choice]) { if (IK.eligibleAdv(ik).indexOf(choice) < 0) return false; job = D.ADV[choice].base; adv = true; }
    if (!D.JOBS[job]) return false;
    ik.gold -= D.REG_FEE;
    ik.registered = true; ik.job = job; ik.adv = adv; ik.sp = D.START_SP; ik.lv = 1; ik.exp = 0;
    if (adv) { const u = D.ADV[choice].unique; ik.skills[u] = 1; IK.autoSlot(ik, u); }
    const wpn = D.JOBS[job].weapon;
    ik.owned[wpn] = 1; ik.weapon = wpn;
    ik.hp = IK.maxHp(ik); ik.mp = IK.maxMp(ik);
    return true;
  };
  IK.canPromote = ik => !!(ik.registered && !ik.adv && D.JOBS[ik.job].adv && ik.lv >= D.PROMOTE_LV);
  IK.promote = function () {
    const ik = K();
    if (!IK.canPromote(ik)) return false;
    ik.adv = true;
    const a = D.ADV[IK.advId(ik)];
    ik.skills[a.unique] = 1; IK.autoSlot(ik, a.unique);
    ik.hp = IK.maxHp(ik); ik.mp = IK.maxMp(ik);
    ui('banner', a.name + 'に転職した', '上級職だけのスキル「' + D.SKILL[a.unique].name + '」を覚えた。得意スキルがさらに強く、安くなる。', true, '転職');
    snd('discover');
    return true;
  };

  // ---- 経験値とお金 ----
  IK.gainExp = function (n) {
    const ik = K();
    if (!ik.registered) {
      if (!ik.noExpTip) { ik.noExpTip = true; ui('tip', '冒険者カードがないので、経験値が記録されない。町のギルドで冒険者登録をしよう。'); }
      return;
    }
    if (ik.lv >= D.MAX_LV) return;
    ik.exp += Math.round(n);
    let up = 0;
    while (ik.lv < D.MAX_LV && ik.exp >= D.needExp(ik.lv)) { ik.exp -= D.needExp(ik.lv); ik.lv++; ik.sp += D.SP_PER_LV; up++; }
    if (up) {
      ik.hp = IK.maxHp(ik); ik.mp = IK.maxMp(ik);
      ui('banner', 'レベルアップ！', 'Lv ' + ik.lv + '　スキルポイント +' + (up * D.SP_PER_LV) + '（［Tab］の冒険者カードで使える）', false, '冒険者カード');
      snd('upgrade');
      if (IK.canPromote(ik)) ui('tip', 'レベル' + D.PROMOTE_LV + 'になった。ギルドの受付で上級職「' + D.ADV[D.JOBS[ik.job].adv].name + '」に転職できる。');
    }
  };
  IK.addGold = function (n, quest) {
    const ik = K();
    if (quest && ik.debt > 0) { const pay = Math.min(ik.debt, Math.floor(n / 2)); ik.debt -= pay; n -= pay; if (pay > 0) ui('msg', '報酬の半分（' + pay + 'G）が借金の返済にあてられた', 'warn'); }
    ik.gold += n;
  };
  IK.price = base => Math.max(1, Math.round(base * (K().skills.s_haggle ? 0.85 : 1)));

  // ================= 実行時の状態 =================
  IK.reset = function () {
    // H: 前の rt が残っているとき（タイトルへ戻って「続きから」で入り直すなど）、敵・仲間・弾の模型を先に片付ける。前は模型だけが町に居残った
    if (IK.rt && IK.rt.enemies) { try { clearArea(); } catch (e) { /* 片付けに失敗しても新しく始める */ } }
    if (IK.enemyGroup) while (IK.enemyGroup.children.length) IK.enemyGroup.remove(IK.enemyGroup.children[0]);
    IK.rt = {
      area: 'heaven', vx: 0, vy: 0, vz: 0, onGround: true, bob: 0, stepT: 0, attackCd: 0, swingT: 0, swingK: 1, hurtT: 0, staminaDelay: 0, dashLock: false,
      enemies: [], bolts: [], fx: [], allies: [], cds: {}, gcd: 0, buffs: {}, collapseT: 0, sealT: 0, swallow: null, interact: null, t: 0,
      spawnT: 0, saveT: 0, msgCool: {}, deadT: 0, zoneT: {}, pendingMelee: null, pendingCasts: [], golem: null, dragon: null, chant: null,
      shake: 0, target: null, lastHurt: -99, prevHour: null, nearHostile: false, castGlow: 0
    };
    IK.p = { x: 0, y: 0, z: 9, yaw: 0, pitch: 0, stamina: 100 };
  };
  IK.reset();

  function clearArea() {
    const rt = IK.rt;
    for (const e of rt.enemies) if (e.model && e.model.parent) e.model.parent.remove(e.model);
    for (const a of rt.allies) if (a.model && a.model.parent) a.model.parent.remove(a.model);
    for (const b of rt.bolts) if (b.mesh && b.mesh.parent) b.mesh.parent.remove(b.mesh);
    for (const f of rt.fx) if (f.mesh && f.mesh.parent) f.mesh.parent.remove(f.mesh);
    if (rt.golem && rt.golem.model.parent) rt.golem.model.parent.remove(rt.golem.model);
    if (rt.dragon && rt.dragon.model.parent) rt.dragon.model.parent.remove(rt.dragon.model);
    rt.enemies = []; rt.allies = []; rt.bolts = []; rt.fx = []; rt.golem = null; rt.dragon = null; rt.swallow = null; rt.chant = null; rt.pendingCasts = [];
    if (IK._mfx) IK._mfx.clear();             // 魔法の演出（爆裂も）を全部片付ける
    if (IK.updateScreenFx) IK.updateScreenFx();
    if (IK.resetWeaponModel) IK.resetWeaponModel();   // 杖の魔石の光と色を元に戻す（71_isekai_gfx.js）
  }
  IK.spawnPoint = function (area, misplace) {
    if (area === 'heaven') return { x: 0, y: 0, z: 9, yaw: 0 };
    if (misplace === 'farm') return { x: -62, y: 0, z: 162, yaw: Math.PI };
    if (misplace === 'outside') return { x: 118, y: W.townGround(118, -12), z: -12, yaw: -Math.PI / 2 };
    if (misplace === 'stairs') return { x: 0, y: 0, z: W.STAIRS.z + 8, yaw: Math.PI };
    return { x: 0, y: 0, z: 14, yaw: 0 };
  };
  IK.setArea = function (area, pos) {
    IK.build();
    const st = S.state, ik = IK.ensure(st), rt = IK.rt, p = IK.p;
    clearArea();
    rt.area = area; ik.where = area;
    IK.heaven.visible = area === 'heaven'; IK.town.visible = area === 'town';
    const sp = pos || IK.spawnPoint(area);
    p.x = sp.x; p.z = sp.z; p.y = Math.max(sp.y || 0, W.groundAt(sp.x, sp.z)); p.yaw = sp.yaw || 0; p.pitch = sp.pitch || 0;
    rt.vx = rt.vy = rt.vz = 0; rt.collapseT = 0; rt.prevHour = st.hour;
    if (area === 'town') { IK.dailyCheck(); IK.fillZones(); }
    IK.updateNPCs(0);
  };
  IK.save = function () {
    const st = S.state;
    if (!st || !st.isekai) return;
    const ik = st.isekai, p = IK.p;
    if (ik.where) ik.pos = { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), yaw: +p.yaw.toFixed(3), pitch: 0 };
    S.saveGame(st);
  };

  // ================= 入口と出口 =================
  IK.whiteFade = function (html, ms, cb) {
    const el = S.ui && S.ui.el && S.ui.el.fade;
    if (el) el.classList.add('white');
    ui('fade', true, html);
    const done = () => { if (cb) cb(); setTimeout(() => { ui('fade', false); setTimeout(() => { if (el) el.classList.remove('white'); }, 1000); }, 300); };
    if (S.main.headless || typeof setTimeout === 'undefined') { if (cb) cb(); ui('fade', false); if (el) el.classList.remove('white'); return; }
    setTimeout(done, ms || 1400);
  };
  IK.entryT = 0; IK.entryCool = 0;
  IK.checkEntry = function (dt) {
    const st = S.state, M = S.main;
    if (!st || M.mode !== 'play' || IK.transit) return;
    const sh = st.ship, p = st.player;
    if (IK.entryCool > 0) { IK.entryCool -= dt; IK.entryT = 0; return; }
    if (sh.landed || p.mode !== 'pilot') { IK.entryT = 0; return; }
    const ceil = S.ceiling(st);
    if (sh.y < ceil - 15) { IK.entryT = 0; return; }
    const liftMax = st.up.lift >= S.HEAVEN_LV.lift;
    const tankMax = st.up.tank >= S.HEAVEN_LV.tank;
    if (!liftMax) return;
    if (!tankMax) { S.game.tipOnce('heavenTank', '雲のさらに上に、白く光る何かが見える。……でも、この燃料タンクでは、あそこまで行って帰ってこられる気がしない。'); return; }
    if (IK.entryT === 0) ui('msg', '雲の上から、やわらかい光が差してくる。このまま高度を保とう…', 'good');
    IK.entryT += dt;
    if (IK.entryT > 5) { IK.entryT = 0; IK.fromShip(false); }
  };
  IK.fromShip = function (debug) {
    const st = S.state, ik = IK.ensure(st), Gm = S.game;
    ik.ship = { landed: st.ship.landed, mode: st.player.mode };
    if (IK.clearHomeFx) IK.clearHomeFx();   // 元の世界の魔法の演出を片付ける（75_isekai_enemy.js）
    if (Gm.rt) { Gm.rt.auto = false; Gm.rt.deckHover = false; }
    IK.transit = true;
    const first = !ik.seen;
    IK.whiteFade('<div class="fbig">光に包まれていく…</div><div class="fsub">気がつくと、飛行艇の操縦席ではなく、白く静かな場所に立っていた。</div>', debug ? 50 : 1800, () => {
      IK.transit = false;
      IK.enterMode('heaven');
      if (first) { ik.seen = 1; IK.talkLumina(true); }
      else ui('banner', '天界', '雲の上の、白く静かな場所', false);
    });
  };
  IK.enterMode = function (area, pos) {
    const M = S.main;
    M.mode = 'isekai';
    IK.setArea(area, pos);
    IK.hudOn(true);
    IK.applySettings(S.state.settings);
    if (S.gfx) { const w = window.innerWidth || 1280, h = window.innerHeight || 720; IK.resize(w, h); }
    if (IK.mfx) IK.mfx();   // 魔法の演出の部品を先に作っておく（最初の1発で止まらないように）
    if (IK.prepWeaponModels) IK.prepWeaponModels();   // 持っている杖のモデルも先に作っておく（71_isekai_gfx.js）
    IK.save();
  };
  // 天界から町へ。ルミナの転送はたまにずれる
  IK.toTown = function () {
    const r = rand();
    const mis = r < 0.15 ? 'farm' : r < 0.27 ? 'outside' : null;
    IK.transit = true;
    IK.whiteFade('<div class="fbig">異世界へ</div><div class="fsub">ルミナ「いってらっしゃーい！ ……あ、座標ちょっとずれたかも」</div>', 1500, () => {
      IK.transit = false;
      IK.setArea('town', IK.spawnPoint('town', mis));
      const ik = K();
      const first = !ik.flags.visitedTown; ik.flags.visitedTown = 1;
      ui('banner', D.TOWN_NAME, first ? '剣と魔法の世界の、駆け出し冒険者が集まる町' : '', first, first ? 'はじめて訪れる世界' : '');
      if (mis === 'farm') ui('msg', '……着いた場所は、キャベツ畑のど真ん中だった。町は北にある。', 'warn');
      else if (mis === 'outside') ui('msg', '……着いた場所は、町の城壁の外だった。西に町の門が見える。', 'warn');
      if (first) ui('tip', 'まずは町の北にある冒険者ギルドで登録しよう（登録料' + D.REG_FEE + 'G）。［M］で町の地図、［J］で依頼、［Tab］で冒険者カード。');
      IK.save();
    });
  };
  IK.toHeaven = function () {
    const ik = K();
    if (ik.nina.carried) { ik.nina.carried = false; ik.nina.delivered = S.state.day; ui('msg', 'ニーナを下ろした。自分で這って帰るそうだ', 'warn'); }
    IK.transit = true;
    IK.whiteFade('<div class="fbig">光の階段をのぼる</div>', 1200, () => {
      IK.transit = false;
      IK.setArea('heaven', { x: -8, y: 0, z: -1, yaw: 0.3 });
      ui('banner', '天界', '', false);
      IK.save();
    });
  };
  IK.toShip = function () {
    if (S.ISEKAI_STANDALONE) {
      IK.save();
      S.main.toTitle();
      return;
    }
    const st = S.state, ik = K(), Gm = S.game, grt = Gm.rt, sh = st.ship, p = st.player;
    IK.transit = true;
    IK.whiteFade('<div class="fbig">下界へ</div><div class="fsub">ルミナ「また来てね！ お土産はお酒でいいから！」</div>', 1500, () => {
      IK.transit = false;
      clearArea();
      if (IK.disposeWeaponModels) IK.disposeWeaponModels();   // 手に持つ杖のモデルを片付ける（71_isekai_gfx.js）
      ik.where = null; ik.pos = null;
      if (!sh.landed) {
        p.mode = 'pilot'; grt.speed = 0; grt.vyShip = -1; sh.throttle = 0; grt.auto = false; grt.deckHover = false; grt.hoverY = null;
        sh.y = Math.min(sh.y, S.ceiling(st) - 30);
        const e = S.SHIP.pilotEye, w = S.shipLocalToWorld(sh, e[0], S.SHIP.deckTop, e[2]); p.x = w.x; p.y = w.y; p.z = w.z;
        grt.lookYaw = 0; grt.lookPitch = -0.08;
      } else {
        p.mode = 'foot';
        const w = S.shipLocalToWorld(sh, 0, S.SHIP.deckTop, -4.4); p.x = w.x; p.y = w.y; p.z = w.z; p.yaw = sh.yaw;
      }
      const before = sh.fuel;
      sh.fuel = S.tankCap(st);
      S.main.mode = 'play';
      IK.hudOn(false);
      IK.entryCool = 40;
      Gm.updateCamera(S.gfx.camera, 0);
      S.gfx.forceChunks(S.gfx.camera.position.x, S.gfx.camera.position.z, sh.x, sh.z);
      S.gfx.updatePOIs(sh.x, sh.z, 2600);
      ui('banner', '灰空の下へ', '飛行艇に戻ってきた', false);
      if (sh.fuel - before > 1) ui('msg', 'ルミナが燃料を満タンにしておいてくれたらしい（' + Math.round(sh.fuel - before) + 'L）', 'good');
      const hs = IK.homeSpells(st);
      if (hs.length) ui('tip', '異世界で覚えた初級魔法（' + hs.map(id => D.SKILL[id].name).join('・') + '）は、この世界でも使えるようだ。［Q］で持ち替え、［Z］で魔法を切り替え、クリックで使う。');
      S.saveGame(st);
    });
  };
  IK.resume = function (st) {
    const ik = IK.ensure(st);
    if (!ik.where) return false;
    IK.reset();
    IK.enterMode(ik.where, ik.pos || IK.spawnPoint(ik.where));
    ui('banner', ik.where === 'heaven' ? '天界' : D.TOWN_NAME, '', false);
    return true;
  };
  // テスト用: タイトルで「tenkai」と打つ
  IK.debugStart = function () {
    const M = S.main;
    let st = S.loadSaved();
    if (!st) { st = S.newState(); st.settings = Object.assign(S.defaultSettings(), S.ui.titleSettings); }
    const ik = IK.ensure(st);
    ik.debug = true;
    M.startGame(st);
    if (M.mode === 'play') IK.fromShip(true);
    ui('msg', 'テスト用の入口から入った（隠しエリアで［F8］: 経験値とお金、［F9］: 時間を3時間進める）', 'warn');
  };

  // ================= 毎日の処理・予定 =================
  IK.isNight = () => { const h = S.state.hour; return h < 5.5 || h > 19.5; };
  IK.dailyCheck = function () {
    const st = S.state, ik = K();
    if (ik.herbDay !== st.day) { ik.herbDay = st.day; ik.herbs = {}; }
    if (ik.broken.day !== st.day && ik.broken.ids.length) { ik.broken.ids = []; }
    IK.applyBroken();
  };
  IK.applyBroken = function () {
    const ik = K();
    if (!W.houses) return;
    W.houses.forEach((h, i) => {
      const br = ik.broken.ids.indexOf(i) >= 0;
      h.g.scale.y = br ? 0.22 : 1;
      if (h.col) h.col.y1 = br ? 1.5 : h.col.y1o;
    });
    if (W.herbMeshes) W.herbMeshes.forEach((m, i) => { m.visible = !ik.herbs[i]; });
  };
  IK.ninaState = function () {
    const st = S.state, ik = K(), h = st.hour, d = st.day, n = ik.nina;
    if (n.carried) return 'carried';
    if (h >= 7 && h < 11) return 'bench';
    if (h >= 11 && h < 12) return 'hill';
    if (h >= 12 && h < 18) return n.delivered === d ? 'bench' : 'down';
    if (h >= 18 && h < 23) return 'tavern';
    return 'away';
  };
  IK.luminaAtBar = () => { const st = S.state; return st.day % 2 === 1 && st.hour >= 19; };
  IK.updateNPCs = function (dt) {
    const N = IK.npc, rt = IK.rt, p = IK.p;
    if (!N) return;
    const t = rt.t;
    const face = (n, yaw0) => {
      const m = n.model, dx = p.x - m.position.x, dz = p.z - m.position.z, d = Math.hypot(dx, dz);
      const want = d < 6 ? Math.atan2(dx, dz) : yaw0;
      m.rotation.y += S.angDiff(m.rotation.y, want) * Math.min(1, dt * 4);
    };
    for (const id in N) {
      const n = N[id];
      if (n.area !== rt.area) continue;
      const m = n.model;
      if (m.userData.body && !n.lying) m.userData.body.position.y = Math.sin(t * 2 + n.x) * 0.015;
      if (m.userData.halo) m.userData.halo.position.y = 0.42 + Math.sin(t * 2.4) * 0.03;
      if (n.folk && !n.indoor) {
        if (!n.tx || Math.hypot(n.tx - n.x, n.tz - n.z) < 0.4) { n.tx = n.hx + (rand() - 0.5) * 12; n.tz = n.hz + (rand() - 0.5) * 12; n.wait = 2 + rand() * 4; }
        if (n.wait > 0) n.wait -= dt;
        else { const dx = n.tx - n.x, dz = n.tz - n.z, d = Math.hypot(dx, dz) || 1; n.x += dx / d * 1.2 * dt; n.z += dz / d * 1.2 * dt; m.rotation.y = Math.atan2(dx, dz); const ph = t * 6; m.userData.legs[0].rotation.x = Math.sin(ph) * 0.4; m.userData.legs[1].rotation.x = -Math.sin(ph) * 0.4; }
        m.position.set(n.x, W.townGround(n.x, n.z), n.z);
        continue;
      }
      if (id !== 'nina') face(n, n.yaw);
    }
    if (rt.area !== 'town') return;
    // ルミナ（町）
    const bar = IK.luminaAtBar();
    N.luminaT.model.visible = !bar; N.luminaBar.model.visible = bar;
    if (W.luminaSign) W.luminaSign.visible = bar;
    // ニーナ
    const nina = N.nina, ns = IK.ninaState(), m = nina.model;
    nina.state = ns;
    m.visible = ns !== 'away' && ns !== 'carried';
    nina.lying = ns === 'down';
    let nx = nina.x, nz = nina.z, yaw = 0;
    if (ns === 'bench') { nx = -9; nz = 13; yaw = 0.6; }
    else if (ns === 'hill' || ns === 'down') { nx = W.HILL.x + 2; nz = W.HILL.z; yaw = Math.atan2(W.TARGET.x - nx, W.TARGET.z - nz); }
    else if (ns === 'tavern') { nx = W.guild.x - 6 + 1.6; nz = W.guild.z + 4 + 0.6; yaw = -1.2; }
    nina.x = nx; nina.z = nz;
    const gy = W.townGround(nx, nz) + (ns === 'tavern' ? 0.12 : 0);
    m.position.set(nx, gy + (nina.lying ? 0.25 : 0), nz);
    m.rotation.x = nina.lying ? -Math.PI / 2 : 0;
    if (nina.lying) m.rotation.y = yaw; else face(nina, yaw);
    const arm = m.userData.armR;
    if (arm) arm.rotation.x = ns === 'hill' ? -2.4 + Math.sin(t * 3) * 0.1 : 0;
    // ニーナの杖（木の杖の3Dモデル）: 正午前の詠唱で魔石がだんだん光り、爆発の瞬間にいちばん明るくなる
    const sa = m.userData.staffApi;
    if (sa) {
      const NS = S.NPC_STAFF, h = S.state.hour;
      let gl = 0;
      if (ns === 'hill' && h >= 11.85 && h < 12) { const k = S.clamp((h - 11.85) / 0.15, 0, 1); gl = NS.glowChant0 + (1 - NS.glowChant0) * k * k; }
      if (rt.ninaBlast > 0) { gl = Math.max(gl, Math.min(1, rt.ninaBlast)); rt.ninaBlast = Math.max(0, rt.ninaBlast - dt * NS.blastFade); }
      sa.setGlow(gl);
      // 丘で腕を上げているときは、杖を持ち替えて魔石を空へ向ける（下ろしているときは魔石が上の、立てた持ち方）
      const hold = sa.group.parent;
      if (hold) { const want = ns === 'hill' ? Math.PI + NS.rx : NS.rx; hold.rotation.x += (want - hold.rotation.x) * Math.min(1, dt * 6); }
      if (m.visible) sa.update(dt, t);
    }
  };
  // ニーナの杖の魔石の、世界での位置（爆裂の青い魔力の出どころ）。杖のモデルがないときは null
  IK.ninaGemPos = function () {
    const n = IK.npc && IK.npc.nina, sa = n && n.model.userData.staffApi;
    if (!sa || !sa.gem || typeof THREE === 'undefined') return null;
    const v = new THREE.Vector3();
    n.model.updateMatrixWorld(true); sa.gem.getWorldPosition(v);
    return isFinite(v.x + v.y + v.z) ? { x: v.x, y: v.y, z: v.z } : null;
  };
  function ninaUpdate(dt) {
    const st = S.state, ik = K(), rt = IK.rt, p = IK.p, n = ik.nina;
    const h = st.hour, prev = rt.prevHour === null ? h : rt.prevHour;
    const dHill = Math.hypot(p.x - W.HILL.x, p.z - W.HILL.z);
    if (h >= 11.85 && h < 12 && dHill < 90 && !rt.msgCool.chant) { rt.msgCool.chant = 1; ui('msg', 'ニーナ「……紅蓮の果てに眠る力よ、我が呼び声に応え、すべてを灰に還せ——」', ''); }
    if (prev < 12 && h >= 12 && n.boomDay !== st.day) {
      n.boomDay = st.day; rt.msgCool.chant = 0;
      const d = Math.hypot(p.x - W.TARGET.x, p.z - W.TARGET.z);
      IK.explosionFx(W.TARGET.x, W.townGround(W.TARGET.x, W.TARGET.z), W.TARGET.z, 20, d, IK.ninaGemPos());
      rt.ninaBlast = S.NPC_STAFF.glowBlast * 1.4;   // 爆発の瞬間、ニーナの杖の魔石がいちばん明るく光る
      for (const e of rt.enemies) if (!e.dead && Math.hypot(e.x - W.TARGET.x, e.z - W.TARGET.z) < 22) killEnemy(e, false);
      if (d < 150 && ik.quests.active.q_watch && !ik.quests.active.q_watch.prog) { ik.quests.active.q_watch.prog = 1; ui('msg', '依頼「爆裂の観察記録」: 見届けた。ギルドに報告しよう', 'good'); }
      if (d < 500) { ik.flags.sawExplosion = 1; ui('msg', dHill < 90 ? 'ニーナ「エクス——……爆裂ッ！！」' : '東の丘の方で、とんでもない爆発が起きた！', 'warn'); }
      else ui('msg', '遠くで、地鳴りのような爆音が響いた…', '');
      if (d < 500 && !ik.flags.boomTip) { ik.flags.boomTip = 1; ui('tip', '東の丘で誰かが爆発を起こしたようだ。行ってみよう。'); }
    }
    // おぶって広場まで
    if (n.carried && Math.hypot(p.x - W.PLAZA.x, p.z - W.PLAZA.z) < 22) {
      n.carried = false; n.delivered = st.day; n.aff++;
      IK.ninaThanks();
    }
  }

  Object.assign(S._ikm = S._ikm || {}, {  // ← ファイル間の共有（README「ファイルをまたぐ名前」参照）
    D, DASH, EYE, GRAV, I, IK, JUMP, K, RAD, W,
    WALK, down, hit, ninaUpdate, rand, snd, ui
  });
})(SKY);
