/* ==== 74_isekai_skills.js ====
 * 隠しエリア：スキル・弾・爆裂魔法・大召喚
 * build.py が番号順につないで 灰空の航路.html を作る。どこに何があるかは README.md を参照。
 */
(function (S) {
  const { D, IK, K, W, damageEnemy, eye, fxBolt, magicMul } = S._ikm;  // ← ファイル間の共有（README「ファイルをまたぐ名前」参照）
  const { physMul, rand, snd, ui, vdir } = S._ikm;  // ← ファイル間の共有（README「ファイルをまたぐ名前」参照）
  const spawnAlly = (...args) => S._ikm.spawnAlly(...args);  // ← ファイル間の共有（README「ファイルをまたぐ名前」参照）
  const spawnEnemy = (...args) => S._ikm.spawnEnemy(...args);  // ← ファイル間の共有（README「ファイルをまたぐ名前」参照）
  // ---- スキルを使う ----
  IK.useItem = function (k) {
    const ik = K();
    if ((ik.items[k] || 0) <= 0) { ui('msg', D.ITEMS[k].name + 'を持っていない', 'warn'); snd('deny'); return; }
    if (k === 'potion') { if (ik.hp >= IK.maxHp(ik)) { ui('msg', '体力は満タンだ'); return; } ik.hp = Math.min(IK.maxHp(ik), ik.hp + 50); }
    else if (k === 'ether') { if (ik.mp >= IK.maxMp(ik)) { ui('msg', '魔力は満タンだ'); return; } ik.mp = Math.min(IK.maxMp(ik), ik.mp + 40); }
    else return;
    ik.items[k]--;
    ui('msg', D.ITEMS[k].name + 'を飲んだ', 'good'); snd('pickup', { vol: 0.5 });
  };
  IK.cast = function (slot) {
    const ik = K(), rt = IK.rt, p = IK.p;
    const id = ik.slots[slot];
    if (!id) { ui('msg', 'キー［' + (slot + 1) + '］にはスキルがない（［Tab］の冒険者カードで設定）'); return; }
    const sk = D.SKILL[id];
    if (!sk || !ik.skills[id] || sk.kind === 'passive') return;
    if (rt.area === 'heaven' && sk.kind !== 'party' && sk.kind !== 'heal' && sk.kind !== 'buff') { ui('msg', 'ルミナ「ちょっと、天界で魔法を撃たないでくれる！？」', 'warn'); snd('deny'); return; }
    if (rt.gcd > 0) return;   // H: どのスキルを使っても約0.45秒は次を使えない（前は5つのスキルを同時に撃てて、序盤の敵が一瞬で溶けた）
    if (rt.cds[id] > 0) { ui('msg', '「' + sk.name + '」はまだ使えない（あと' + Math.ceil(rt.cds[id]) + '秒）'); snd('deny'); return; }
    const magic = sk.cat === 'magic';
    if (magic && rt.sealT > 0) { ui('msg', '大召喚の反動で魔法が使えない（あと' + Math.ceil(rt.sealT) + '秒）', 'warn'); snd('deny'); return; }
    if (magic && rt.buffs.rage > 0) { ui('msg', '狂化中は魔法が使えない', 'warn'); snd('deny'); return; }
    const mpc = IK.mpCost(ik, sk), stc = IK.stCost(ik, sk);
    if (sk.kind && sk.kind.indexOf('ex_') === 0 && IK.ex && IK.ex.castExtraSkill) { IK.ex.castExtraSkill(sk); return; }
    if (sk.kind === 'explosion') {
      if (ik.mp < IK.maxMp(ik) * 0.7) { ui('msg', '魔力が足りない。爆裂魔法には最大魔力の7割以上が必要だ', 'warn'); snd('deny'); return; }
      if (rt.chant) return;
    } else if (ik.mp < mpc) { ui('msg', '魔力が足りない（' + mpc + '必要）', 'warn'); snd('deny'); return; }
    if (p.stamina < stc) { ui('msg', 'スタミナが足りない', 'warn'); snd('deny'); return; }
    if (sk.kind === 'steal' && !stealTarget()) { ui('msg', '盗める相手が目の前にいない'); snd('deny'); return; }
    ik.mp -= sk.kind === 'explosion' ? 0 : mpc; p.stamina -= stc; rt.staminaDelay = 0.6;
    const cdK = magic ? Math.max(0.6, 1 - IK.stat(ik, 'int') * 0.012) : 1;
    rt.cds[id] = (sk.cd || 0.5) * cdK;
    rt.gcd = S.IK_GCD;
    if (sk.kind !== 'buff' || sk.buff !== 'hide') delete rt.buffs.hide;
    const pm = IK.powMul(ik, sk) * (sk.phys || sk.kind === 'melee' ? physMul() : magicMul());
    doCast(sk, pm, false);
    if (ik.skills.a_double && magic && sk.tier !== '超級' && ['bolt', 'beam', 'aoe', 'nova'].indexOf(sk.kind) >= 0) rt.pendingCasts.push({ t: 0.18, sk, pm });
  };
  function groundPoint(maxD) {
    const e = eye(), d = vdir();
    let x = e.x, y = e.y, z = e.z;
    for (let t = 0; t < maxD; t += 1) {
      x = e.x + d.x * t; y = e.y + d.y * t; z = e.z + d.z * t;
      if (y <= W.groundAt(x, z)) break;
    }
    return { x, y: W.groundAt(x, z), z };
  }
  function enemiesIn(x, z, r) { return IK.rt.enemies.filter(en => !en.dead && Math.hypot(en.x - x, en.z - z) < r + en.def.radius); }
  function stealTarget() {
    const e = eye(), d = vdir();
    let best = null, bd = 4;
    for (const en of IK.rt.enemies) {
      if (en.dead) continue;
      const ex = en.x - e.x, ez = en.z - e.z, dist = Math.hypot(ex, ez);
      if (dist > 3.5 + en.def.radius) continue;
      if ((ex * d.x + ez * d.z) / (dist || 1) < 0.4) continue;
      if (dist < bd) { bd = dist; best = en; }
    }
    return best;
  }
  // 魔法の演出の部品で使う属性の名前（浄化だけは聖とは別の見た目）
  function fxElem(sk) { return sk.id === 'p_purify' ? 'purify' : sk.elem; }
  // 杖の先（画面左下前の光）の世界での位置。撃つ瞬間の光と、爆裂の青い魔力の出どころ
  let handV = null;
  function handPos() {
    const cp = IK.castPoint && IK.castPoint();   // 杖のモデルを持っているときは、その魔石（71_isekai_gfx.js）
    if (cp) return cp;
    if (IK.vmCast && IK.vmCast.getWorldPosition && typeof THREE !== 'undefined') {
      handV = handV || new THREE.Vector3();
      IK.vmCast.updateWorldMatrix(true, false); IK.vmCast.getWorldPosition(handV);
      if (isFinite(handV.x)) return { x: handV.x, y: handV.y, z: handV.z };
    }
    const e = eye(), d = vdir();
    return { x: e.x + d.x * 0.6, y: e.y - 0.25, z: e.z + d.z * 0.6 };
  }
  // dev: 開発者ツールの試し撃ち（見た目だけ。ダメージ・回復・バフは起きない）
  function doCast(sk, pm, second, dev) {
    const ik = K(), rt = IK.rt, p = IK.p, e = eye(), d = vdir();
    const col = D.ELEM_COL[sk.elem] || 0xffffff;
    const mf = IK.mfx(), fe = fxElem(sk);
    rt.castGlow = 1;
    if (IK.vmCast) IK.vmCast.material.color.setHex(col);
    if (IK.wmCastColor) IK.wmCastColor(sk);   // 杖の魔石を、撃った魔法の属性の色に（約1秒で戻る）
    // 撃つ瞬間の手元の光（攻撃・回復・バフの魔法）
    if (mf && ['bolt', 'beam', 'aoe', 'nova', 'heal', 'buff'].indexOf(sk.kind) >= 0) { const h = handPos(); mf.cast(sk.kind === 'heal' ? 'heal' : sk.kind === 'buff' ? 'buff' : fe, h.x, h.y, h.z); }
    // 飲み込まれているときの攻撃魔法は、そのカエルに当たる
    if (!dev && rt.swallow && ['bolt', 'beam', 'aoe', 'nova'].indexOf(sk.kind) >= 0 && sk.pow > 0) {
      const en = rt.swallow.en;
      if (mf) mf.impact(fe, en.x, en.y + (en.def.height || 1.4) * 0.6, en.z, 1.4);
      damageEnemy(en, sk.pow * pm, {}); if (rt.swallow) rt.swallow.t -= 1.5; snd('hit'); return;   // H: 倒すと rt.swallow が null になる（前はここで落ちた）
    }
    switch (sk.kind) {
      case 'bolt': {
        const off = second ? 0.35 : 0;
        const sx = e.x + d.x * 0.8 + Math.cos(p.yaw) * off, sy = e.y + d.y * 0.8 - 0.15, sz = e.z + d.z * 0.8 - Math.sin(p.yaw) * off;
        let m = null, fh = null, vo = null;
        // 見た目だけ、杖の魔石から出て、0.15秒で本当の弾の位置に重なる（当たり判定の位置と動きは前のまま）
        const cp = !second && IK.castPoint && IK.castPoint();
        if (cp) vo = { x: cp.x - sx, y: cp.y - sy, z: cp.z - sz };
        if (mf) fh = mf.projectile(fe, vo ? cp : { x: sx, y: sy, z: sz }, { x: d.x, y: d.y, z: d.z });   // 見た目は部品、当たり判定はここ（updateBolts）
        else { m = new THREE.Mesh(new THREE.SphereGeometry(sk.elem === 'knife' ? 0.12 : 0.28, 8, 6), new THREE.MeshBasicMaterial({ color: col })); m.position.set(sx, sy, sz); IK.fxGroup.add(m); }
        rt.bolts.push({ x: sx, y: sy, z: sz, vx: d.x * sk.speed, vy: d.y * sk.speed, vz: d.z * sk.speed, t: 0, sk, pm, mesh: m, fxh: fh, fe, dev: !!dev, vo });
        snd(sk.elem === 'knife' ? 'swing' : sk.elem === 'fire' || sk.elem === 'flame' ? 'flare' : 'zap', { vol: 0.6 });
        break;
      }
      case 'beam': {
        let best = null, bs = -1;
        for (const en of rt.enemies) {
          if (en.dead) continue;
          const ty = S.clamp(e.y, en.y + 0.5, en.y + en.def.height);
          const ex = en.x - e.x, ey = ty - e.y, ez = en.z - e.z, dist = Math.hypot(ex, ey, ez);
          if (dist > sk.range) continue;
          const dot = (ex * d.x + ey * d.y + ez * d.z) / (dist || 1);
          if (dot < 0.8) continue;
          const sc = dot * 3 - dist * 0.05;
          if (sc > bs) { bs = sc; best = en; }
        }
        const pt = best ? { x: best.x, y: best.y, z: best.z } : groundPoint(sk.range);
        if (mf) mf.thunder(pt.x, pt.y, pt.z);
        else { fxBolt(pt.x, pt.y, pt.z, col); IK.fxSphere(pt.x, pt.y + 0.5, pt.z, col, 0.5, 2.5, 0.4, 0.7); }
        if (best && !dev) damageEnemy(best, sk.pow * pm, { stun: 0.6 });
        snd('zap'); rt.shake = Math.max(rt.shake, 0.15);
        break;
      }
      case 'aoe': {
        const pt = groundPoint(sk.dist);
        if (mf) mf.area(fe, pt.x, pt.y, pt.z, sk.r);
        else IK.fxSphere(pt.x, pt.y + 0.5, pt.z, col, 1, sk.r, 0.9, 0.55);
        if (!dev) for (const en of enemiesIn(pt.x, pt.z, sk.r)) { const dx = en.x - pt.x, dz = en.z - pt.z, dl = Math.hypot(dx, dz) || 1; damageEnemy(en, sk.pow * pm, { kx: dx / dl, kz: dz / dl, knock: sk.knock || 2, slow: sk.slow }); }
        snd(sk.elem === 'blast' || sk.elem === 'lava' ? 'crash' : 'zap', { vol: 0.8 }); rt.shake = Math.max(rt.shake, 0.3);
        break;
      }
      case 'nova': {
        if (mf) mf.nova(fe, p.x, p.y, p.z, sk.r);
        else IK.fxSphere(p.x, p.y + 1, p.z, col, 0.5, sk.r, 0.8, 0.5);
        if (dev) { snd('discover', { vol: 0.5 }); break; }
        let hitUndead = 0;
        for (const en of enemiesIn(p.x, p.z, sk.r)) {
          const und = !!en.def.undead;
          const dmg = und ? (sk.undead >= 999 ? 999 : sk.pow * pm * (sk.undead || 1)) : sk.pow * pm;
          if (dmg > 0) { damageEnemy(en, dmg, {}); if (und) hitUndead++; }
        }
        if (sk.heal) ik.hp = Math.min(IK.maxHp(ik), ik.hp + sk.heal * IK.powMul(ik, sk));
        if (sk.id === 'p_purify') ui('msg', hitUndead ? 'アンデッドを浄化した' : '浄化の光が広がった。……アンデッドはいなかった');
        snd('discover', { vol: 0.5 });
        break;
      }
      case 'melee': {
        rt.swingT = 0.32; rt.swingK = 1.5; snd('swing');
        rt.pendingMelee = { t: 0.1, mult: sk.mult, radius: sk.radius, stun: sk.stun, drain: sk.drain, mpDrain: sk.mpDrain, pm: IK.powMul(ik, sk) };
        // 旋風斬りは風の渦、吸魔の手は闇の粒（演出の部品がないときは前の半透明の球）
        if (sk.radius) { if (mf) mf.impact('wind', p.x, p.y + 1, p.z, sk.radius); else IK.fxSphere(p.x, p.y + 1, p.z, 0xffffff, 0.5, sk.radius, 0.35, 0.3); }
        if (sk.drain) { if (mf) mf.impact('dark', e.x + d.x * 1.5, e.y + d.y * 1.5, e.z + d.z * 1.5, 0.9); else IK.fxSphere(e.x + d.x * 1.5, e.y + d.y * 1.5, e.z + d.z * 1.5, 0x8a40e0, 0.2, 1, 0.4, 0.6); }
        break;
      }
      case 'heal': {
        if (mf) mf.nova('heal', p.x, p.y, p.z);
        else IK.fxSphere(p.x, p.y + 1, p.z, 0x9affb0, 0.5, 2.2, 0.6, 0.5);
        if (dev) { snd('pickup', { vol: 0.6 }); break; }
        const before = ik.hp; ik.hp = Math.min(IK.maxHp(ik), ik.hp + sk.pow * pm);
        ui('msg', '体力が' + Math.round(ik.hp - before) + '回復した', 'good'); snd('pickup', { vol: 0.6 });
        break;
      }
      case 'buff': {
        if (mf) mf.nova('buff', p.x, p.y, p.z);
        if (dev) { snd('upgrade', { vol: 0.5 }); break; }
        rt.buffs[sk.buff] = sk.dur * (IK.favored(ik, sk) ? 1.25 : 1);
        const names = { bless: '祝福を受けた', rage: '狂化した！ 力がみなぎる', guard: '防御の構えをとった', hide: '気配を消した（潜伏）' };
        ui('msg', names[sk.buff] || sk.name, 'good'); snd('upgrade', { vol: 0.5 });
        if (sk.buff === 'hide') for (const en of rt.enemies) if (en.state === 'chase' && !en.def.flee) { en.state = 'idle'; en.alert = 0; }
        break;
      }
      case 'raise': {
        const dur = sk.dur * (ik.items.catalyst ? 2 : 1) * (IK.favored(ik, sk) ? 1.2 : 1);
        if (rt.allies.length >= 5) { const old = rt.allies.shift(); if (old.model.parent) old.model.parent.remove(old.model); }
        spawnAlly(p.x + d.x * 2, p.z + d.z * 2, dur, false);
        ui('msg', '地面から骸骨の兵士が這い出してきた', ''); snd('hiss');
        break;
      }
      case 'taunt': {
        let n = 0;
        for (const en of enemiesIn(p.x, p.z, sk.r)) { if (en.def.flee) continue; en.state = 'chase'; en.alert = 10; en.tauntT = 8; n++; }
        ui('msg', n ? '「かかってこい！」 ' + n + '体の敵を引きつけた' : '「かかってこい！」 ……誰も来なかった');
        snd('growl', { vol: 0.6 });
        break;
      }
      case 'steal': {
        const en = stealTarget();
        if (en) doSteal(en);
        break;
      }
      case 'party': {
        if (mf) { mf.cast('water', e.x + d.x * 1.2, e.y - 0.2, e.z + d.z * 1.2); mf.impact('water', e.x + d.x * 1.2, e.y - 0.2, e.z + d.z * 1.2, 1.0); }   // 指先の噴水
        else IK.fxSphere(e.x + d.x * 1.2, e.y - 0.2, e.z + d.z * 1.2, 0x8ad0ff, 0.2, 1.6, 0.9, 0.6);
        IK.partyTrick();
        break;
      }
      case 'explosion': {
        // 詠唱を始める。発動（ダメージ・倒れる・借金・採点）は、演出の 'blast' の知らせが来たとき（73_isekai_combat.js）
        const pt = groundPoint(sk.dist), C = S.IK_EXPLOSION_CHANT;
        const c = rt.chant = { t: C, sk, pm, pt, ex: null, blastNow: false };
        if (mf) { c.ex = mf.explosion(pt.x, pt.y, pt.z, sk.r, { chant: C, from: handPos(), near: 1 }); c.ex.onPhase = n => chantPhase(c, n); }
        ui('msg', '「紅蓮の果てに眠る力よ……我が全魔力をもって、ここに顕現せよ——」', '');
        snd('charge'); rt.castGlow = 3;
        break;
      }
      case 'grand': grandSummon(pm); break;
    }
  }
  // 爆裂の演出の段階ごとの音と揺れ（カメラは動かさない）
  function chantPhase(c, n) {
    const rt = IK.rt;
    if (rt.chant !== c) return;
    if (n === 'dark') { rt.castGlow = 3; snd('charge', { vol: 0.5 }); }
    else if (n === 'pillar') { rt.shake = Math.max(rt.shake, 0.35); snd('zap', { vol: 0.8 }); }
    else if (n === 'blast') c.blastNow = true;
  }
  // 開発者ツールの試し撃ち（魔力・習得・クールダウンを無視して、見た目だけ）
  IK.devMagic = function (id) {
    const sk = D.SKILL[id], rt = IK.rt, p = IK.p;
    if (!sk) return;
    const mf = IK.mfx();
    if (!mf) { ui('msg', '開発者ツール: この環境では魔法の演出が使えない', 'warn'); return; }
    if (sk.kind && sk.kind.indexOf('ex_') === 0 && IK.ex && IK.ex.castExtraSkill) { IK.ex.castExtraSkill(sk); return; }
    if (sk.kind === 'explosion') {
      const pt = groundPoint(sk.dist), dist = Math.hypot(pt.x - p.x, pt.z - p.z);
      const ex = mf.explosion(pt.x, pt.y, pt.z, sk.r, { chant: S.IK_EXPLOSION_CHANT, from: handPos(), near: 1 });
      ex.onPhase = n => { if (n === 'pillar') { rt.shake = Math.max(rt.shake, 0.35); snd('zap', { vol: 0.8 }); } else if (n === 'blast') IK.explosionImpact(dist); };
      snd('charge'); rt.castGlow = 3;
      ui('msg', '開発者ツール: 爆裂魔法の演出（詠唱 ' + S.IK_EXPLOSION_CHANT.toFixed(1) + '秒・ダメージなし）', 'warn');
      return;
    }
    doCast(sk, 1, false, true);
  };
  IK.devMagicAll = function () {
    const seen = {};
    for (const id in D.SKILL) {
      const sk = D.SKILL[id];
      if (['bolt', 'beam', 'aoe', 'nova'].indexOf(sk.kind) < 0) continue;
      const k = fxElem(sk);
      if (seen[k]) continue; seen[k] = 1;
      doCast(sk, 1, false, true);
    }
    ui('msg', '開発者ツール: 全属性を同時に撃った', 'warn');
  };
  function doSteal(en) {
    const ik = K(), luk = IK.stat(ik, 'luk'), dex = IK.stat(ik, 'dex');
    if (en.stolen) { ui('msg', 'もう何も持っていないようだ'); return; }
    if (rand() > Math.min(0.95, 0.55 + dex * 0.015 + luk * 0.01)) {   // H: 器用・幸運が高くても 95% まで（前は必ず成功する値があった）
     ui('msg', '盗むのに失敗した'); snd('deny'); return; }
    en.stolen = true;
    const r = rand();
    if (r < 0.12 + luk * 0.004) { ik.items.undies = (ik.items.undies || 0) + 1; ui('msg', '盗んだ: ……誰かの下着。どうしてこうなった', 'warn'); snd('pickup'); return; }
    if (r < 0.5) { const g = Math.round((5 + rand() * 20) * (1 + luk * 0.05) * (en.def.boss ? 5 : 1)); ik.gold += g; ui('msg', '盗んだ: ' + g + 'G', 'good'); snd('pickup'); return; }
    if (r < 0.65) { ik.items.potion = (ik.items.potion || 0) + 1; ui('msg', '盗んだ: 回復ポーション', 'good'); snd('pickup'); return; }
    const ks = Object.keys(en.def.drops);
    if (ks.length) { const k = ks[Math.floor(rand() * ks.length)]; ik.items[k] = (ik.items[k] || 0) + 1; ui('msg', '盗んだ: ' + D.ITEMS[k].name, 'good'); snd('pickup'); return; }
    ui('msg', '盗んだ: ……何もなかった');
  }
  IK.partyTrick = function () {
    const st = S.state, ik = K(), rt = IK.rt, p = IK.p, G = W.guild;
    const inGuild = rt.area === 'town' && Math.abs(p.x - G.x) < G.w / 2 && Math.abs(p.z - G.z) < G.d / 2;
    const now = st.day * 24 + st.hour;
    const tricks = ['指先から噴水を出した', '扇子からきれいな花を咲かせた', '頭の上で水の玉をくるくる回した', 'コップの水を虹色に光らせた'];
    const trick = tricks[Math.floor(rand() * tricks.length)];
    if (rt.area === 'heaven') { ui('msg', trick + '。ルミナ「やるじゃない！ でも私の方がうまいけどね！」', ''); return; }
    if (!inGuild) { ui('msg', trick + '。……誰も見ていなかった'); return; }
    if (now - ik.partyT < 2) { ui('msg', trick + '。酒場の客「さっきも見たよ」'); return; }
    ik.partyT = now;
    const tip = Math.round(5 + IK.stat(ik, 'luk') * 1.5 + ik.lv * 2 + rand() * 15);
    ik.gold += tip;
    ui('msg', trick + '！ 酒場が大喝采だ。チップを' + tip + 'Gもらった', 'good'); snd('discover', { vol: 0.6 });
  };

  // ---- 弾 ----
  function updateBolts(dt) {
    const rt = IK.rt, mf = IK._mfx;
    for (let i = rt.bolts.length - 1; i >= 0; i--) {
      const b = rt.bolts[i];
      b.t += dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (b.sk.elem === 'knife') b.vy -= 4 * dt;
      if (b.mesh) b.mesh.position.set(b.x, b.y, b.z);
      if (b.fxh) {
        const vk = b.vo ? Math.max(0, 1 - b.t / 0.15) : 0;
        if (vk > 0) b.fxh.setPos(b.x + b.vo.x * vk, b.y + b.vo.y * vk, b.z + b.vo.z * vk); else b.fxh.setPos(b.x, b.y, b.z);
      }
      let done = false, hitEn = null;
      for (const en of rt.enemies) {
        if (en.dead) continue;
        if (b.y >= en.y - 0.6 && b.y <= en.y + en.def.height + 0.8 && Math.hypot(en.x - b.x, en.z - b.z) < en.def.radius + 0.7) { hitEn = en; done = true; break; }
      }
      const g = W.groundAt(b.x, b.z);
      const timeout = b.t > 2.5;
      if (b.y <= g || timeout) done = true;
      if (!done && rt.area === 'town') { const pos = { x: b.x, y: b.y, z: b.z }; W.collide(pos, 0.1, 0.1, W.cols.town, 0); if (Math.abs(pos.x - b.x) + Math.abs(pos.z - b.z) > 0.001) done = true; }
      if (done) {
        const sk = b.sk, col = D.ELEM_COL[sk.elem] || 0xffffff;
        const dl = Math.hypot(b.vx, b.vz) || 1;
        // 見た目: 敵・地面・壁に当たったら命中の演出、空中で時間切れなら小さく消える
        if (b.fxh) b.fxh.end(b.x, b.y, b.z, !!hitEn || !timeout);
        if (hitEn && !b.dev) damageEnemy(hitEn, sk.pow * b.pm, { kx: b.vx / dl, kz: b.vz / dl, knock: sk.knock || 3, slow: sk.slow, weaken: sk.weaken, drain: sk.drain });
        if (sk.splash) {
          if (b.fxh && mf) mf.impact(b.fe, b.x, b.y, b.z, sk.splash); else IK.fxSphere(b.x, b.y, b.z, col, 0.5, sk.splash, 0.4, 0.6);
          if (!b.dev) for (const en of enemiesIn(b.x, b.z, sk.splash)) if (en !== hitEn) damageEnemy(en, sk.pow * b.pm * 0.5, {});
        } else if (!b.fxh) IK.fxSphere(b.x, b.y, b.z, col, 0.3, 1.0, 0.25, 0.6);
        if (hitEn) snd('hit', { vol: 0.7 });
        if (b.mesh && b.mesh.parent) b.mesh.parent.remove(b.mesh);
        rt.bolts.splice(i, 1);
      }
    }
  }

  // ---- 爆裂魔法 ----
  // 爆発の瞬間の揺れと音（遠いほど弱い。600m まで届く）
  IK.explosionImpact = function (dist) {
    const rt = IK.rt;
    const near = dist === undefined ? 1 : S.clamp(1 - dist / 600, 0.15, 1);
    rt.shake = Math.max(rt.shake, 1.4 * near);
    snd('crash', { vol: near }); setTimeout(() => snd('crash', { vol: near * 0.8 }), 180); setTimeout(() => snd('alarm', { vol: near * 0.15 }), 60);
    return near;
  };
  // 詠唱なしの爆裂（ニーナの正午の爆裂など）。演出の部品があれば、短い詠唱つきの本物の演出を出す
  IK.explosionFx = function (x, y, z, r, dist, from) {   // from: 撃った人の魔石の位置（ニーナの杖。なければ演出の既定の位置）
    const near = dist === undefined ? 1 : S.clamp(1 - dist / 600, 0.15, 1);
    const mf = IK.mfx();
    if (mf) {
      const ex = mf.explosion(x, y, z, r, from ? { chant: 0.45, near, from } : { chant: 0.45, near });
      ex.onPhase = n => { if (n === 'blast') IK.explosionImpact(dist); };
      return ex;
    }
    // 部品が使えないとき（テストなど）は前の簡単な演出
    IK.fxSphere(x, y + 2, z, 0xfff4d0, 2, r * 0.8, 0.6, 0.95);
    IK.fxSphere(x, y + 2, z, 0xff6a20, 3, r * 1.3, 1.8, 0.75);
    IK.fxSphere(x, y + r * 0.8, z, 0x6a4a3a, r * 0.5, r * 1.6, 4.0, 0.5);
    IK.explosionImpact(dist);
    const fl = typeof document !== 'undefined' && document.getElementById && document.getElementById('ikflash');
    if (fl && fl.classList) { fl.style.opacity = String(0.85 * near); setTimeout(() => { fl.style.opacity = '0'; }, 120); }
    return null;
  };
  function fireExplosion(c) {
    const st = S.state, ik = K(), rt = IK.rt, p = IK.p, sk = c.sk, pt = c.pt;
    ik.mp = 0;
    // 演出はもう詠唱から動いているので、揺れと音だけ。演出がないときは前の簡単な演出
    if (c.ex) IK.explosionImpact(Math.hypot(pt.x - p.x, pt.z - p.z));
    else IK.explosionFx(pt.x, pt.y, pt.z, sk.r, Math.hypot(pt.x - p.x, pt.z - p.z));
    let n = 0;
    for (const en of enemiesIn(pt.x, pt.z, sk.r)) { damageEnemy(en, sk.pow * c.pm, {}); n++; }
    // 自分も巻き込まれる
    if (Math.hypot(pt.x - p.x, pt.z - p.z) < sk.r * 0.6) IK.hurt(IK.maxHp(ik) * 0.5, '自分の爆裂魔法', false, true);
    rt.collapseT = 6;
    ui('msg', '「エクス——……爆裂ッ！！」 ' + (n ? n + '体の敵を巻き込んだ。' : '') + '魔力を使い果たして倒れこんだ（6秒で回復／［T］魔力ポーションで即復活！）', 'warn');
    ik.flags.castExplosion = (ik.flags.castExplosion || 0) + 1;
    // 町の中で撃った
    if (rt.area === 'town' && Math.max(Math.abs(pt.x), Math.abs(pt.z)) < W.TOWN + 6) {
      ik.debt += 300; ui('msg', '町の中で爆裂魔法を撃ったので、ギルドから修理代300Gを請求された（借金）', 'bad');
    }
    // ニーナの採点
    const nina = IK.npc && IK.npc.nina;
    const ns = IK.ninaState();
    if (nina && ns !== 'away' && ns !== 'carried' && Math.hypot(nina.x - pt.x, nina.z - pt.z) < 320 && Math.hypot(nina.x - p.x, nina.z - p.z) < 320) {
      const score = sk.pow * c.pm + rand() * 160;
      const line = D.NINA_RATINGS.find(r => score < r[0]) || D.NINA_RATINGS[D.NINA_RATINGS.length - 1];
      setTimeout(() => ui('msg', 'ニーナ「' + line[1].replace(/^「|」$/g, '') + '」', ''), 1800);
    }
  }

  // ---- 大召喚 ----
  function grandSummon(pm) {
    const ik = K(), rt = IK.rt, p = IK.p, d = vdir();
    rt.sealT = 90;
    const luk = IK.stat(ik, 'luk');
    const r = rand() + luk * 0.004;
    { const mf = IK._mfx; if (mf) mf.nova('purify', p.x + d.x * 6, W.groundAt(p.x + d.x * 6, p.z + d.z * 6), p.z + d.z * 6, 6); else IK.fxSphere(p.x + d.x * 6, p.y + 1, p.z + d.z * 6, 0xd0a0ff, 0.5, 6, 1.2, 0.6); }   // 召喚の魔法陣
    snd('discover');
    if (r > 0.78) {
      // 竜
      const m = makeDragon();
      IK.town.add(m);
      rt.dragon = { t: 0, model: m, sx: p.x - d.x * 120, sz: p.z - d.z * 120, ex: p.x + d.x * 160, ez: p.z + d.z * 160, done1: false, done2: false };
      ui('msg', '大召喚！ 空が裂け、巨大な竜が現れた！', 'good');
    } else if (r > 0.55) {
      const m = makeGolem(); IK.town.add(m);
      rt.golem = { t: 0, x: p.x + d.x * 5, z: p.z + d.z * 5, dx: d.x / (Math.hypot(d.x, d.z) || 1), dz: d.z / (Math.hypot(d.x, d.z) || 1), model: m, broke: 0 };
      ui('msg', '大召喚！ 地響きとともに、鉄の巨人が現れた！ ……ゆっくり歩いていく', 'good');
    } else if (r > 0.3) {
      const x = p.x + d.x * 7, z = p.z + d.z * 7;
      const en = spawnEnemy('summonfrog', x, z, 'summon');
      en.state = 'chase'; en.alert = 99; en.cd = 0.8;
      ui('msg', '大召喚！ ……現れたのは、紫色の巨大カエルだった。こっちを見ている', 'warn');
    } else {
      for (let i = 0; i < 26; i++) { const a = rand() * Math.PI * 2, dd = 3 + rand() * 10; const en = spawnEnemy('cabbage', p.x + Math.cos(a) * dd, p.z + Math.sin(a) * dd, 'summon'); en.state = 'flee'; }
      ui('msg', '大召喚！ ……空からキャベツが大量に降ってきて、いっせいに逃げ出した！ 捕まえよう', 'good');
    }
    ui('msg', '反動で、しばらく魔法が使えない（90秒）', 'warn');
  }
  function makeDragon() {
    const g = new THREE.Group();
    const c = 0x7a2a2a;
    const b = IK.sph(g, 3, c, 0, 0, 0, 10); b.scale.set(1, 0.8, 2.6);
    const nk = IK.box(g, 1.4, 1.4, 6, c, 0, 1.5, 9); nk.rotation.x = -0.4;
    IK.box(g, 2.2, 1.6, 3, c, 0, 3, 12.5);
    IK.box(g, 0.4, 1.2, 0.4, 0xe0d0a0, -0.7, 4.2, 12); IK.box(g, 0.4, 1.2, 0.4, 0xe0d0a0, 0.7, 4.2, 12);
    const wm = IK.mat(0x5a1a1a, { side: THREE.DoubleSide });
    const w1 = new THREE.Mesh(new THREE.PlaneGeometry(16, 7), wm); w1.position.set(-9, 1, 0); w1.rotation.x = -Math.PI / 2; g.add(w1); g.userData.w1 = w1;
    const w2 = new THREE.Mesh(new THREE.PlaneGeometry(16, 7), wm); w2.position.set(9, 1, 0); w2.rotation.x = -Math.PI / 2; g.add(w2); g.userData.w2 = w2;
    const tl = IK.box(g, 1, 1, 9, c, 0, 0, -10); tl.rotation.x = 0.2;
    return g;
  }
  function makeGolem() {
    const g = new THREE.Group(), c = 0x6a6a72, c2 = 0x4a4a52;
    IK.box(g, 5, 6, 3.4, c, 0, 9, 0); IK.box(g, 2.6, 2.4, 2.4, c2, 0, 13.4, 0);
    IK.box(g, 0.6, 0.3, 0.1, 0xff6a20, -0.6, 13.6, 1.22); IK.box(g, 0.6, 0.3, 0.1, 0xff6a20, 0.6, 13.6, 1.22);
    const la = IK.box(g, 1.6, 6, 1.6, c2, -3.4, 8, 0), ra = IK.box(g, 1.6, 6, 1.6, c2, 3.4, 8, 0);
    const ll = IK.box(g, 1.8, 6, 1.8, c2, -1.4, 3, 0), rl = IK.box(g, 1.8, 6, 1.8, c2, 1.4, 3, 0);
    g.userData.limbs = [la, ra, ll, rl];
    return g;
  }
  function updateSummons(dt) {
    const ik = K(), rt = IK.rt, p = IK.p;
    const dr = rt.dragon;
    if (dr) {
      dr.t += dt;
      const k = dr.t / 7;
      const x = S.lerp(dr.sx, dr.ex, k), z = S.lerp(dr.sz, dr.ez, k);
      dr.model.position.set(x, 40 + Math.sin(k * Math.PI) * 10, z);
      dr.model.rotation.y = Math.atan2(dr.ex - dr.sx, dr.ez - dr.sz);
      dr.model.userData.w1.rotation.z = Math.sin(dr.t * 6) * 0.5; dr.model.userData.w2.rotation.z = -Math.sin(dr.t * 6) * 0.5;
      if (!dr.done1 && dr.t > 2.6) {
        dr.done1 = true; let n = 0;
        for (const en of enemiesIn(p.x, p.z, 80)) { if (IK._mfx) IK._mfx.impact('flame', en.x, en.y + 1, en.z, 4); else IK.fxSphere(en.x, en.y + 1, en.z, 0xff5a10, 0.5, 4, 0.8, 0.7); damageEnemy(en, 9999, {}); n++; }
        rt.shake = 0.8; snd('crash');
        ui('msg', '竜の炎が辺りを焼き払った！ ' + (n ? n + '体の敵が消し飛んだ' : ''), 'good');
      }
      if (!dr.done2 && dr.t > 4.6) {
        dr.done2 = true;
        if (IK._mfx) IK._mfx.impact('flame', p.x, p.y + 1, p.z, 3.5); else IK.fxSphere(p.x, p.y + 1, p.z, 0xff5a10, 0.5, 3.5, 0.7, 0.7);
        const dmg = Math.min(ik.hp - 1, IK.maxHp(ik) * 0.45);
        if (dmg > 0) IK.hurt(dmg / Math.max(0.1, (1 - D.ARMORS[ik.armor].def)), '竜の置き土産', false, true);
        ui('msg', '……去り際に、竜がこっちにも火を吹いていった！', 'bad');
      }
      if (dr.t > 7) { if (dr.model.parent) dr.model.parent.remove(dr.model); rt.dragon = null; }
    }
    const gm = rt.golem;
    if (gm) {
      gm.t += dt;
      gm.x += gm.dx * 2.4 * dt; gm.z += gm.dz * 2.4 * dt;
      const y = W.townGround(gm.x, gm.z);
      gm.model.position.set(gm.x, y, gm.z); gm.model.rotation.y = Math.atan2(gm.dx, gm.dz);
      const L = gm.model.userData.limbs, ph = gm.t * 3;
      L[0].rotation.x = Math.sin(ph) * 0.5; L[1].rotation.x = -Math.sin(ph) * 0.5; L[2].rotation.x = -Math.sin(ph) * 0.4; L[3].rotation.x = Math.sin(ph) * 0.4;
      if (Math.floor(gm.t * 1.5) !== Math.floor((gm.t - dt) * 1.5)) { snd('land', { vol: 0.8 }); rt.shake = Math.max(rt.shake, 0.2); }
      for (const en of enemiesIn(gm.x, gm.z, 5)) damageEnemy(en, 300, { kx: gm.dx, kz: gm.dz, knock: 10 });
      W.houses.forEach((h, i) => {
        if (!h.deco || ik.broken.ids.indexOf(i) >= 0) return;
        if (Math.abs(gm.x - h.x) < h.w / 2 + 3 && Math.abs(gm.z - h.z) < h.d / 2 + 3) {
          ik.broken.ids.push(i); ik.broken.day = S.state.day; ik.debt += 150; gm.broke++;
          IK.applyBroken(); IK.fxSphere(h.x, 3, h.z, 0x9a8a70, 2, 9, 1.4, 0.6); snd('crash');
          ui('msg', '鉄の巨人が民家を踏みつぶした！ ギルドに修理代150Gを請求された（借金）', 'bad');
        }
      });
      if (gm.t > 16) { if (gm.model.parent) gm.model.parent.remove(gm.model); rt.golem = null; ui('msg', '鉄の巨人は満足したように消えていった'); }
    }
  }

  Object.assign(S._ikm = S._ikm || {}, {  // ← ファイル間の共有（README「ファイルをまたぐ名前」参照）
    doCast, fireExplosion, updateBolts, updateSummons
  });
})(SKY);
