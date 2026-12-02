/* ==== 73_isekai_combat.js ====
 * 隠しエリア：1フレーム・歩く・戦闘・被ダメージ
 * build.py が番号順につないで 灰空の航路.html を作る。どこに何があるかは README.md を参照。
 */
(function (S) {
  const { D, DASH, EYE, GRAV, I, IK, JUMP, K } = S._ikm;  // ← ファイル間の共有（README「ファイルをまたぐ名前」参照）
  const { RAD, W, WALK, down, hit, ninaUpdate, rand, snd } = S._ikm;  // ← ファイル間の共有（README「ファイルをまたぐ名前」参照）
  const { ui } = S._ikm;  // ← ファイル間の共有（README「ファイルをまたぐ名前」参照）
  const doCast = (...args) => S._ikm.doCast(...args);  // ← ファイル間の共有（README「ファイルをまたぐ名前」参照）
  const fireExplosion = (...args) => S._ikm.fireExplosion(...args);  // ← ファイル間の共有（README「ファイルをまたぐ名前」参照）
  const spawnAlly = (...args) => S._ikm.spawnAlly(...args);  // ← ファイル間の共有（README「ファイルをまたぐ名前」参照）
  const updateAllies = (...args) => S._ikm.updateAllies(...args);  // ← ファイル間の共有（README「ファイルをまたぐ名前」参照）
  const updateBolts = (...args) => S._ikm.updateBolts(...args);  // ← ファイル間の共有（README「ファイルをまたぐ名前」参照）
  const updateEnemies = (...args) => S._ikm.updateEnemies(...args);  // ← ファイル間の共有（README「ファイルをまたぐ名前」参照）
  const updateSpawns = (...args) => S._ikm.updateSpawns(...args);  // ← ファイル間の共有（README「ファイルをまたぐ名前」参照）
  const updateSummons = (...args) => S._ikm.updateSummons(...args);  // ← ファイル間の共有（README「ファイルをまたぐ名前」参照）
  // ================= 1フレーム =================
  IK.tick = function (dt) {
    const paused = !!S.uiBlocking || S.main.paused || IK.transit;
    if (!paused) IK.update(dt);
    else { I.dx = 0; I.dy = 0; for (const k in I.pressed) delete I.pressed[k]; I.click = false; }
    IK.updateCamera(paused ? 0 : dt);
    IK.updateEnv();
    if (S.audio && S.audio.ok) S.audio.update({ wind: IK.rt.area === 'heaven' ? 0.08 : 0.14, rain: 0, engine: { on: false, throttle: 0 }, musicK: IK.rt.nearHostile ? 0.5 : 1 });
    IK.updateHUD(dt);
    const hint = S.ui.el && S.ui.el.lockHint, M = S.main;
    if (hint && !M.headless) hint.classList.toggle('show', !M.locked && !M.dragLook && !S.ui.panel && IK.rt.deadT <= 0 && !IK.transit);
  };
  IK.update = function (dt) {
    const st = S.state, ik = K(), rt = IK.rt, p = IK.p;
    dt = Math.min(dt, 0.05);
    rt.t += dt;
    st.stats.playTime += dt;
    st.hour += dt * 24 / S.DAY_SECONDS;
    if (st.hour >= 24) { st.hour -= 24; st.day++; if (rt.area === 'town') IK.dailyCheck(); rt.prevHour = st.hour - 0.001; }
    if (rt.deadT > 0) { rt.deadT -= dt; if (rt.deadT <= 0) revive(); clearEdges(); return; }
    // 見回し
    const sens = 0.0022 * st.settings.sens, inv = st.settings.invertY ? -1 : 1;
    let ldx = I.dx, ldy = I.dy;
    if (down('ArrowLeft')) ldx -= 600 * dt; if (down('ArrowRight')) ldx += 600 * dt;
    if (down('ArrowUp')) ldy -= 400 * dt; if (down('ArrowDown')) ldy += 400 * dt;
    p.yaw -= ldx * sens; p.pitch = S.clamp(p.pitch - ldy * sens * inv, -1.5, 1.5);
    I.dx = 0; I.dy = 0;
    // テスト用キー
    if (ik.debug && hit('F8')) { IK.gainExp(D.needExp(ik.lv) - ik.exp); ik.gold += 300; ui('msg', '［テスト］経験値とお金を足した', 'warn'); }
    if (ik.debug && hit('F9')) { st.hour += 3; if (st.hour >= 24) { st.hour -= 24; st.day++; IK.dailyCheck(); } ui('msg', '［テスト］時間を3時間進めた', 'warn'); }
    if (rt.area === 'town') ninaUpdate(dt);
    // 状態の時間
    for (const k in rt.cds) { rt.cds[k] -= dt; if (rt.cds[k] <= 0) delete rt.cds[k]; }
    if (rt.gcd > 0) rt.gcd = Math.max(0, rt.gcd - dt);
    for (const k in rt.buffs) { rt.buffs[k] -= dt; if (rt.buffs[k] <= 0) { delete rt.buffs[k]; if (k === 'rage') ui('msg', '狂化が解けた'); if (k === 'hide') ui('msg', '潜伏が解けた'); } }
    if (rt.sealT > 0) { rt.sealT -= dt; if (rt.sealT <= 0) ui('msg', '魔法の封印が解けた', 'good'); }
    if (rt.collapseT > 0) { rt.collapseT -= dt; if (rt.collapseT <= 0) ui('msg', 'なんとか起き上がれた', 'good'); }
    updateFoot(dt);
    // スキルと道具
    if (!rt.collapseT) {
      for (let i = 0; i < 5; i++) if (hit('Digit' + (i + 1))) IK.cast(i);
      if (hit('KeyR')) IK.useItem('potion');
      if (hit('KeyT')) IK.useItem('ether');
    } else if (hit('KeyT') && (ik.items.ether || 0) > 0) {
      IK.useItem('ether'); rt.collapseT = 0; ui('msg', '魔力ポーションで即座に起き上がった！', 'good');
    }
    if (I.click && !S.uiBlocking) attack();
    if (rt.pendingMelee) { rt.pendingMelee.t -= dt; if (rt.pendingMelee.t <= 0) { const pm = rt.pendingMelee; rt.pendingMelee = null; meleeHit(pm); } }
    for (let i = rt.pendingCasts.length - 1; i >= 0; i--) { const c = rt.pendingCasts[i]; c.t -= dt; if (c.t <= 0) { rt.pendingCasts.splice(i, 1); doCast(c.sk, c.pm, true); } }
    // 魔法の演出（69_magicfx.js）。爆裂の 'blast' の知らせもここで来る
    if (IK._mfx) IK._mfx.update(dt);
    // 爆裂魔法: 演出があるときは演出の「爆発した」の知らせで、ないときは時間で発動する
    if (rt.chant) {
      const c = rt.chant; c.t -= dt;
      if (c.ex ? (c.blastNow || c.ex.done || c.t <= -0.3) : c.t <= 0) { rt.chant = null; rt.wmBlast = 1.4; fireExplosion(c); }   // wmBlast: 爆発の瞬間に杖の魔石がいちばん明るく光る（71_isekai_gfx.js）
    }
    updateBolts(dt);
    updateFx(dt);
    IK.updateScreenFx();
    if (rt.area === 'town') { updateSpawns(dt); updateEnemies(dt); updateAllies(dt); updateSummons(dt); }
    else if (rt.area !== 'heaven') { updateEnemies(dt); updateAllies(dt); updateSummons(dt); }
    if (IK.ex) { if (IK.ex.updateStageTick) IK.ex.updateStageTick(dt); if (IK.ex.updateCombatTick) IK.ex.updateCombatTick(dt); }
    IK.updateNPCs(dt);
    // 回復
    const mhp = IK.maxHp(ik), mmp = IK.maxMp(ik);
    if (rt.t - rt.lastHurt > 6 && !rt.swallow) ik.hp = Math.min(mhp, ik.hp + 0.5 * dt);
    if (rt.collapseT <= 0) ik.mp = Math.min(mmp, ik.mp + (0.45 + IK.stat(ik, 'mag') * 0.03) * dt);
    if (ik.hp > mhp) ik.hp = mhp;
    // 開発者ツール: 魔力無限・クールダウンなし（大召喚の封印も解く）
    if (S.dev && S.dev.ikInfMp) ik.mp = mmp;
    if (S.dev && S.dev.ikNoCd) { for (const k in rt.cds) delete rt.cds[k]; rt.sealT = 0; rt.gcd = 0; }
    if (W.portalDisc) W.portalDisc.material.opacity = 0.45 + Math.sin(rt.t * 2) * 0.12;
    IK.updateInteract();
    if (hit('KeyE')) IK.doInteract();
    rt.saveT += dt;
    if (rt.saveT > 45) { rt.saveT = 0; IK.save(); }
    rt.prevHour = st.hour;
    clearEdges();
  };
  function clearEdges() { for (const k in I.pressed) delete I.pressed[k]; I.click = false; I.rclick = false; I.wheel = 0; }

  // ---- 歩く ----
  const posTmp = { x: 0, y: 0, z: 0 };
  function updateFoot(dt) {
    const st = S.state, ik = K(), rt = IK.rt, p = IK.p;
    // 飲み込まれている
    if (rt.swallow) {
      const en = rt.swallow.en;
      if (hit('Space')) { rt.swallow.t -= 0.35; snd('hit', { vol: 0.4 }); }
      rt.swallow.t -= dt * 0.2;
      IK.hurt(3 * dt, '巨大カエルの胃袋', true);
      p.x = en.x; p.z = en.z; p.y = en.y + 0.4;
      if (rt.swallow && (rt.swallow.t <= 0 || en.dead)) releaseSwallow();
      return;
    }
    if (rt.collapseT > 0) { rt.vx = rt.vz = 0; p.y = Math.max(W.groundAt(p.x, p.z), p.y - 5 * dt); return; }
    const f = (down('KeyW') ? 1 : 0) - (down('KeyS') ? 1 : 0);
    const s = (down('KeyD') ? 1 : 0) - (down('KeyA') ? 1 : 0);
    const moving = f !== 0 || s !== 0;
    const cy = Math.cos(p.yaw), sy = Math.sin(p.yaw);
    let mx = -sy * f + cy * s, mz = -cy * f - sy * s;
    const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
    const runSk = !!ik.skills.s_run;
    const wantDash = (down('ShiftLeft') || down('ShiftRight')) && moving;
    let dashing = false;
    if (wantDash && p.stamina > 0 && !rt.dashLock) { dashing = true; p.stamina = Math.max(0, p.stamina - (runSk ? 12 : 20) * dt); rt.staminaDelay = 0.8; if (p.stamina <= 0) rt.dashLock = true; }
    if (!dashing) { rt.staminaDelay -= dt; if (rt.staminaDelay <= 0) p.stamina = Math.min(100, p.stamina + 24 * dt); if (p.stamina > 25) rt.dashLock = false; }
    let sp = dashing ? DASH * (runSk ? 1.25 : 1) : WALK;
    if (D.ARMORS[ik.armor].heavy) sp *= 0.9;
    if (rt.buffs.guard > 0) sp *= 0.6;
    if (ik.nina.carried) sp *= 0.8;
    const acc = rt.onGround ? 14 : 3;
    rt.vx += ((moving ? mx * sp : 0) - rt.vx) * Math.min(1, acc * dt);
    rt.vz += ((moving ? mz * sp : 0) - rt.vz) * Math.min(1, acc * dt);
    rt.vy -= GRAV * dt;
    if (hit('Space') && rt.onGround) { rt.vy = JUMP; rt.onGround = false; snd('jump', { vol: 0.6 }); }
    posTmp.x = p.x + rt.vx * dt; posTmp.z = p.z + rt.vz * dt; posTmp.y = p.y;
    if (rt.area === 'heaven') {
      if (W.clampHeaven) { W.clampHeaven(posTmp, rt); }
      else {
        const d = Math.hypot(posTmp.x, posTmp.z);
        if (d > 26.5) { posTmp.x *= 26.5 / d; posTmp.z *= 26.5 / d; if (!rt.msgCool.edgeH) { rt.msgCool.edgeH = 1; ui('msg', '足元は雲の海だ。これ以上は進めない'); } }
      }
    } else {
      const B = W.BOUND - 5;
      if (Math.abs(posTmp.x) > B || Math.abs(posTmp.z) > B) { posTmp.x = S.clamp(posTmp.x, -B, B); posTmp.z = S.clamp(posTmp.z, -B, B); if (rt.t - (rt.msgCool.edge || -9) > 5) { rt.msgCool.edge = rt.t; ui('msg', 'この先は深い森で、迷子になりそうだ。引き返そう'); } }
    }
    const floor = W.collide(posTmp, RAD, 1.75, W.cols[rt.area], 0.5);
    let ny = p.y + rt.vy * dt;
    const wasGround = rt.onGround;
    if (ny <= floor + 0.001) { if (!wasGround && rt.vy < -9) snd('land', { vol: 0.7 }); ny = floor; rt.vy = Math.max(0, rt.vy); rt.onGround = true; }
    else if (wasGround && rt.vy <= 0 && ny - floor < 0.55) { ny = floor; rt.vy = 0; rt.onGround = true; }
    else rt.onGround = false;
    p.x = posTmp.x; p.z = posTmp.z; p.y = ny;
    const hsp = Math.hypot(rt.vx, rt.vz);
    if (rt.onGround && hsp > 0.5) {
      rt.bob += hsp * dt * 1.9; rt.stepT -= hsp * dt;
      if (rt.stepT <= 0) { rt.stepT = dashing ? 2.0 : 1.6; snd('step', { surface: p.y > W.groundAt(p.x, p.z) + 0.05 || rt.area === 'heaven' ? 'wood' : 'dirt', vol: 0.5 }); }
    } else rt.bob *= 0.9;
    rt.attackCd -= dt; rt.swingT = Math.max(0, rt.swingT - dt);
  }

  // ================= 戦闘 =================
  IK.weapon = () => D.WEAPONS[K().weapon] || D.WEAPONS.shortsword;
  function buffMul(magic) {
    const ik = K(), rt = IK.rt;
    let m = 1;
    if (rt.buffs.rage > 0 && !magic) m *= 1.6;
    if (rt.buffs.bless > 0) m *= 1.15;
    if (ik.skills.a_frenzy && !magic) m *= 1 + 1.5 * (1 - S.clamp(ik.hp / IK.maxHp(ik), 0, 1));
    return m;
  }
  function physMul() { const ik = K(); return (1 + IK.stat(ik, 'str') * 0.04) * (ik.registered ? D.JOBS[ik.job].atk : 1) * buffMul(false); }
  function magicMul() { const ik = K(); return (1 + IK.stat(ik, 'mag') * 0.035) * (IK.weapon().magic || 1) * buffMul(true); }
  function eye() { const p = IK.p; return { x: p.x, y: p.y + (IK.rt.collapseT > 0 ? 0.35 : EYE), z: p.z }; }
  function vdir() { const p = IK.p; return { x: -Math.sin(p.yaw) * Math.cos(p.pitch), y: Math.sin(p.pitch), z: -Math.cos(p.yaw) * Math.cos(p.pitch) }; }
  IK.eye = eye; IK.vdir = vdir;
  function attack() {
    const ik = K(), rt = IK.rt, p = IK.p;
    if (rt.attackCd > 0 || rt.collapseT > 0) return;
    const w = IK.weapon();
    if (rt.swallow) { rt.swallow.t -= 0.4; rt.attackCd = 0.25; rt.swingT = 0.3; snd('hit'); damageEnemy(rt.swallow.en, w.dmg * physMul() * 0.5, {}); return; }
    if (p.stamina < 3) { ui('msg', '息が切れている', 'warn'); return; }
    p.stamina -= 6; rt.staminaDelay = 0.6;
    rt.attackCd = w.cd; rt.swingT = 0.3; rt.swingK = 1;
    snd('swing');
    delete rt.buffs.hide;
    const exSwing = IK.ex && IK.ex.onPlayerSwing ? IK.ex.onPlayerSwing() : { mult: 1 };
    rt.pendingMelee = Object.assign({ t: 0.09, mult: 1 }, exSwing);
  }
  function meleeHit(o) {
    const ik = K(), rt = IK.rt, w = IK.weapon();
    const e = eye(), d = vdir();
    const targets = [];
    for (const en of rt.enemies) {
      if (en.dead) continue;
      const ty = S.clamp(e.y, en.y + 0.4, en.y + en.def.height);
      const ex = en.x - e.x, ey = ty - e.y, ez = en.z - e.z;
      const dist = Math.hypot(ex, ey, ez);
      if (o.radius) { if (Math.hypot(ex, ez) < o.radius + en.def.radius) targets.push(en); continue; }
      if (dist > w.range + en.def.radius + 0.4) continue;
      if ((ex * d.x + ey * d.y + ez * d.z) / (dist || 1) < 0.35) continue;
      targets.push({ en, dist });
    }
    let list = o.radius ? targets : targets.sort((a, b) => a.dist - b.dist).slice(0, 1).map(t => t.en);
    if (!list.length) return;
    for (const en of list) {
      if (ik.skills.a_devotion && rand() < 0.35) { if (rt.t - (rt.msgCool.miss || -9) > 2) { rt.msgCool.miss = rt.t; ui('msg', '攻撃がぜんぜん当たらない！', 'warn'); } snd('swing', { vol: 0.4 }); continue; }
      const crit = rand() < (IK.stat(ik, 'dex') * 0.012 + (w.critBonus || 0));
      const dmg = w.dmg * physMul() * (o.mult || 1) * (o.pm || 1) * (crit ? 1.8 : 1);
      damageEnemy(en, dmg, { kx: d.x, kz: d.z, stun: o.stun, drain: o.drain, mpDrain: o.mpDrain, crit });
      if (crit && rt.t - (rt.msgCool.crit || -9) > 1.5) { rt.msgCool.crit = rt.t; ui('msg', '会心の一撃！', 'good'); }
    }
    snd('hit');
  }
  function damageEnemy(en, dmg, o) {
    const ik = K(), rt = IK.rt;
    if (en.dead) return;
    o = o || {};
    en.hp -= dmg;
    en.hitT = 0.25;
    if (o.kx !== undefined) { const kb = o.knock || 4; en.kx = (o.kx || 0) * kb; en.kz = (o.kz || 0) * kb; }
    if (o.stun) en.stunT = Math.max(en.stunT, o.stun);
    if (o.slow) en.slowT = Math.max(en.slowT, o.slow);
    if (o.weaken) en.weakT = Math.max(en.weakT, o.weaken);
    if (o.drain) ik.hp = Math.min(IK.maxHp(ik), ik.hp + dmg * o.drain * (ik.items.bone_ring ? 1.5 : 1));
    if (o.mpDrain) ik.mp = Math.min(IK.maxMp(ik), ik.mp + o.mpDrain * (ik.items.bone_ring ? 1.5 : 1));
    if (en.def.flee) en.state = 'flee'; else { en.state = 'chase'; en.alert = 8; }
    spark(en.x, en.y + en.def.height, en.z, en.def.undead ? 0xe0e0ff : en.type === 'cabbage' ? 0x9fe060 : 0xb04020);
    if (IK.ex && IK.ex.onEnemyDamaged) IK.ex.onEnemyDamaged(en, dmg, !!o.crit);
    if (en.hp <= 0) killEnemy(en, true);
  }
  IK.damageEnemy = damageEnemy;
  function killEnemy(en, byPlayer) {
    const st = S.state, ik = K(), rt = IK.rt;
    if (en.dead) return;
    en.dead = true; en.deadT = 1.0;
    snd('die', { vol: 0.7 });
    if (rt.swallow && rt.swallow.en === en) releaseSwallow();
    ik.kills[en.type] = (ik.kills[en.type] || 0) + 1;
    st.stats.kills++;
    IK.gainExp(en.def.exp);
    if (IK.ex && IK.ex.onEnemyKilled) IK.ex.onEnemyKilled(en);
    // 落とし物
    const got = [];
    const luk = IK.stat(ik, 'luk');
    for (const k in en.def.drops) {
      const [a, b] = en.def.drops[k];
      let n = a + Math.floor(rand() * (b - a + 1));
      if (k === 'cabbage' && ik.skills.s_cabbage) n *= 2;
      if (rand() < luk * 0.01) n++;
      if (n > 0) { ik.items[k] = (ik.items[k] || 0) + n; got.push(D.ITEMS[k].name + (n > 1 ? '×' + n : '')); }
    }
    if (en.def.gold) { const [a, b] = en.def.gold; const g = Math.round((a + rand() * (b - a)) * (1 + luk * 0.02)); if (g > 0) { ik.gold += g; got.push(g + 'G'); } }
    ui('msg', en.def.name + 'を倒した' + (got.length ? '　' + got.join('、') : '') + (ik.registered ? '　EXP +' + en.def.exp : ''), 'good');
    // 依頼
    const qt = en.type === 'summonfrog' ? 'frog' : en.type;
    for (const id in ik.quests.active) {
      const q = D.QUEST[id], a = ik.quests.active[id];
      if (q && q.type === 'kill' && q.target === qt && a.prog < q.n) { a.prog++; if (a.prog >= q.n) ui('msg', '依頼「' + q.name + '」の条件を満たした。ギルドに報告しよう', 'good'); }
    }
    // 死者の行進
    if (byPlayer !== false && ik.skills.a_legion && en.type !== 'cabbage' && !en.def.boss) {
      const n = rt.allies.filter(a => a.legion).length;
      if (n < 3) { spawnAlly(en.x, en.z, 90, true); ui('msg', en.def.name + 'がアンデッドとして起き上がった。仲間になった', ''); }
    }
  }
  function spark(x, y, z, color) {
    const rt = IK.rt;
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), new THREE.MeshBasicMaterial({ color }));
      m.position.set(x, y, z); IK.fxGroup.add(m);
      rt.fx.push({ mesh: m, t: 0, dur: 0.5, vx: (rand() - 0.5) * 6, vy: rand() * 5, vz: (rand() - 0.5) * 6, grav: true });
    }
  }
  IK.fxSphere = function (x, y, z, color, r0, r1, dur, op) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op || 0.6, depthWrite: false }));
    m.position.set(x, y, z); m.scale.setScalar(r0); IK.fxGroup.add(m);
    IK.rt.fx.push({ mesh: m, t: 0, dur, r0, r1, op: op || 0.6 });
    return m;
  };
  function fxBolt(x, y, z, color) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 40, 6, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false }));
    m.position.set(x, y + 20, z); IK.fxGroup.add(m);
    IK.rt.fx.push({ mesh: m, t: 0, dur: 0.35, op: 0.9 });
  }
  function updateFx(dt) {
    const rt = IK.rt;
    for (let i = rt.fx.length - 1; i >= 0; i--) {
      const f = rt.fx[i];
      f.t += dt;
      const k = f.t / f.dur;
      if (f.grav) { f.vy -= 14 * dt; f.mesh.position.x += f.vx * dt; f.mesh.position.y += f.vy * dt; f.mesh.position.z += f.vz * dt; }
      if (f.r1 !== undefined) f.mesh.scale.setScalar(S.lerp(f.r0, f.r1, Math.min(1, k * 1.6)));
      if (f.op !== undefined && f.mesh.material) f.mesh.material.opacity = f.op * (1 - k);
      if (k >= 1) { if (f.mesh.parent) f.mesh.parent.remove(f.mesh); if (f.mesh.geometry) f.mesh.geometry.dispose(); rt.fx.splice(i, 1); }
    }
    rt.shake = Math.max(0, rt.shake - dt * 1.5);
    rt.castGlow = Math.max(0, rt.castGlow - dt * 2.5);
  }

  // ---- 魔法の演出の部品（69_magicfx.js の MAGICFX）----
  // 描画できる環境でだけ作る（テストや THREE がないときは null。そのときは見た目なしで動く）
  IK._mfx = undefined;
  IK.mfx = function () {
    if (IK._mfx !== undefined) return IK._mfx;
    IK._mfx = null;
    try {
      const Wn = typeof window !== 'undefined' ? window : null;
      if (typeof THREE !== 'undefined' && IK.fxGroup && typeof document !== 'undefined' && document.createElement && Wn && Wn.MAGICFX && !(S.main && S.main.headless)) {
        IK._mfx = Wn.MAGICFX.create(IK.fxGroup, { quality: S.dev && S.dev.magicQ != null ? S.dev.magicQ : 1 });
        IK._mfx.groundAt = (x, z, y) => { const g = W.groundAt(x, z); return y - g > 2.5 ? y - 0.8 : g; };   // 命中の輪や魔法陣を出す地面の高さ（屋根の上などでは足元の少し下）
        IK.mfxViewport();
        // 爆裂の魔法陣の模様は作るのが重いので、少しあとで先に作っておく
        if (Wn.MAGICFX_EXPLOSION && typeof setTimeout !== 'undefined') setTimeout(() => { try { Wn.MAGICFX_EXPLOSION.warm(); } catch (e) { /* ignore */ } }, 700);
      }
    } catch (e) { if (typeof console !== 'undefined') console.warn('魔法の演出を作れなかった', e); IK._mfx = null; }
    return IK._mfx;
  };
  // 粒の大きさを、実際に描く画面の高さ（画素）と視野角に合わせる
  IK.mfxViewport = function () {
    const fx = IK._mfx;
    if (!fx || !fx.setViewport) return;
    const G = S.gfx;
    let h = (typeof window !== 'undefined' && window.innerHeight) || 720;
    if (G && G.renderer && G.renderer.getPixelRatio) h *= G.renderer.getPixelRatio();
    fx.setViewport(h, IK.camera ? IK.camera.fov : 75);
  };
  // 爆裂の暗さ（fx.screen）と白さ（fx.flash）を、画面の #ikdark・#ikflash に出す
  IK.updateScreenFx = function () {
    if (typeof document === 'undefined' || !document.getElementById) return;
    const fx = IK._mfx, dk = document.getElementById('ikdark'), fl = document.getElementById('ikflash');
    const sv = fx ? fx.screen || 0 : 0;
    if (dk && dk.style) { const v = sv.toFixed(3); if (dk._v !== v) { dk.style.opacity = v; dk._v = v; } }
    if (fl && fl.style) {
      if (fx && fx.explosionCount) { fl.style.transition = 'none'; fl.style.opacity = ((fx.flash || 0) * 0.85).toFixed(3); fl._mfx = 1; }
      else if (fl._mfx) { fl._mfx = 0; fl.style.transition = ''; fl.style.opacity = '0'; }
    }
  };
  // 爆裂魔法の詠唱が途切れる（強い攻撃を受けたとき）
  IK.breakChant = function () {
    const rt = IK.rt, c = rt.chant;
    if (!c) return;
    rt.chant = null;
    if (c.ex) c.ex.cancel();                      // 魔法陣が割れて散る（69_magicfx.js）
    rt.cds[c.sk.id] = S.IK_EXPLOSION_BREAK_CD;    // すぐには撃ち直せない
    rt.castGlow = 0;
    ui('msg', '詠唱が途切れた……！', 'warn'); snd('deny');
  };

  // ---- 被ダメージ ----
  // self: 自分の行動によるダメージ（自分の爆裂魔法・竜の置き土産など）。爆裂の詠唱を止めない
  IK.hurt = function (dmg, cause, silent, self) {
    const ik = K(), rt = IK.rt;
    if (rt.deadT > 0 || rt.area === 'heaven' || IK.transit) return;
    if (IK.ex && IK.ex.filterIncomingDamage) { dmg = IK.ex.filterIncomingDamage(dmg, cause); if (dmg <= 0) return; }
    if (S.dev && S.dev.god) return;   // 開発者ツールの「無敵」（飛行艇の世界と共通）
    let m = 1 - D.ARMORS[ik.armor].def;
    if (ik.skills.k_iron) m *= 0.8;
    if (rt.buffs.guard > 0) m *= 0.4;
    if (ik.skills.a_devotion) m *= 0.55;
    if (rt.buffs.bless > 0) m *= 0.85;
    const real = dmg * m;                         // 鎧などで減ったあとの、実際に受けた量
    ik.hp -= real;
    rt.lastHurt = rt.t;
    if (!silent) { rt.hurtT = 0.5; snd('hurt'); } else rt.hurtT = Math.max(rt.hurtT, 0.12);
    if (ik.hp <= 0) { die(cause); return; }
    // 爆裂の詠唱中に、1回で最大体力の S.IK_EXPLOSION_BREAK 以上を受けたら途切れる（開発者ツールの「敵が攻撃してこない」のときは止めない）
    if (rt.chant && !self && real >= IK.maxHp(ik) * S.IK_EXPLOSION_BREAK && !(S.dev && S.dev.peaceful)) IK.breakChant();
  };
  function die(cause) {
    const ik = K(), rt = IK.rt;
    if (ik.skills.a_revive && !ik.reviveUsed) {
      ik.reviveUsed = true; ik.hp = Math.round(IK.maxHp(ik) * 0.5);
      const p = IK.p; if (IK._mfx) IK._mfx.nova('holy', p.x, p.y, p.z, 5); else IK.fxSphere(p.x, p.y + 1, p.z, 0xfff2b0, 0.5, 5, 1.2, 0.7);   // 天の加護（見た目だけ。聖の魔法陣と光）
      ui('msg', '天の加護が発動した！ 光に包まれて立ち上がった（眠ると加護が戻る）', 'good'); snd('discover');
      return;
    }
    ik.hp = 0; rt.deadT = 3.6;
    if (rt.swallow) releaseSwallow(true);
    rt.collapseT = 0; rt.chant = null;
    if (IK._mfx) IK._mfx.clear();                 // 詠唱中の爆裂も含めて、魔法の演出を片付ける
    IK.updateScreenFx();
    if (ik.nina.carried) { ik.nina.carried = false; ik.nina.delivered = S.state.day; }
    S.state.stats.deaths++;
    S.ui.closePanel(true);
    IK.whiteFade('<div class="fbig">' + (cause ? cause + 'で倒れた' : '倒れた') + '</div><div class="fsub">ルミナ「ちょっと！ 死ぬの早すぎない！？ ……しょうがないわね、生き返らせてあげる。女神に感謝しなさいよね！」</div>', 3200);
  }
  function revive() {
    const ik = K(), rt = IK.rt;
    const lose = Math.floor(ik.gold * 0.2);
    ik.gold -= lose;
    ik.hp = Math.round(IK.maxHp(ik) * 0.6); ik.mp = Math.round(IK.maxMp(ik) * 0.5);
    rt.buffs = {}; rt.sealT = 0;
    const sp = IK.spawnPoint('town');
    const p = IK.p; p.x = sp.x; p.y = 0; p.z = sp.z; p.yaw = 0; p.pitch = 0; p.stamina = 100;
    for (const e of rt.enemies) { if (!e.dead && e.state === 'chase') { e.state = 'idle'; e.alert = 0; } }
    ui('msg', 'ルミナに生き返らせてもらった。' + (lose > 0 ? 'お布施として ' + lose + 'G 持っていかれた…' : ''), 'warn');
    IK.save();
  }
  function trySwallow(en) {
    const ik = K(), rt = IK.rt;
    if (D.ARMORS[ik.armor].metal && rand() < 0.75) {
      ui('msg', '巨大カエルは金属の味が嫌いらしい。ぺっと吐き出された！', 'good'); IK.hurt(4, en.def.name);
      en.cd = en.def.cd; return;
    }
    if (ik.nina.carried) ui('msg', 'ニーナ「ちょ、ちょっと！ 私まで食べられてます！」', 'warn');
    rt.swallow = { en, t: en.def.boss ? 6 : 4.5 };
    rt.vx = rt.vz = 0;
    ui('msg', en.def.name + 'に飲み込まれた！［Space］連打か攻撃で抜け出せ！', 'bad'); snd('hurt');
    if (!ik.flags.swallowTip) { ik.flags.swallowTip = 1; ui('tip', '飲み込まれている間は、［Space］連打・クリック・攻撃魔法で抜け出せる。金属の鎧を着ていると飲み込まれにくい。'); }
  }
  function releaseSwallow(silent) {
    const rt = IK.rt, p = IK.p, s = rt.swallow;
    if (!s) return;
    rt.swallow = null;
    const en = s.en;
    const a = en.model ? en.model.rotation.y : 0;
    p.x = en.x + Math.sin(a) * (en.def.radius + 1.5); p.z = en.z + Math.cos(a) * (en.def.radius + 1.5);
    p.y = W.groundAt(p.x, p.z) + 0.2; rt.vy = 3;
    en.cd = 5; en.stunT = Math.max(en.stunT, 1.5);
    if (!silent) ui('msg', 'ぬるぬるになりながら抜け出した…', '');
  }

  Object.assign(S._ikm = S._ikm || {}, {  // ← ファイル間の共有（README「ファイルをまたぐ名前」参照）
    damageEnemy, eye, fxBolt, killEnemy, magicMul, physMul, trySwallow, vdir
  });
})(SKY);
