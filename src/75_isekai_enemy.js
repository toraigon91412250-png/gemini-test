/* ==== 75_isekai_enemy.js ====
 * 隠しエリア：敵・仲間のアンデッド・調べる・カメラと環境・元の世界で使う初級魔法
 * build.py が番号順につないで 灰空の航路.html を作る。どこに何があるかは README.md を参照。
 */
(function (S) {
  const { D, EYE, IK, K, W, damageEnemy, eye, rand } = S._ikm;  // ← ファイル間の共有（README「ファイルをまたぐ名前」参照）
  const { snd, trySwallow, ui, vdir } = S._ikm;  // ← ファイル間の共有（README「ファイルをまたぐ名前」参照）
  // ================= 敵 =================
  function spawnEnemy(type, x, z, zone) {
    const def = D.ENEMIES[type];
    const y = W.groundAt(x, z) + (def.fly ? def.height : 0);
    const en = { id: Math.random().toString(36).slice(2), type, def, x, z, y, hx: x, hz: z, hp: def.hp, state: 'idle', t: rand() * 3, cd: 1, yaw: rand() * 6, wx: x, wz: z, alert: 0, kx: 0, kz: 0, stunT: 0, slowT: 0, weakT: 0, tauntT: 0, zone, hop: rand() * 3 };
    en.model = IK.makeEnemyModel(type);
    en.model.position.set(x, y, z);
    IK.enemyGroup.add(en.model);
    IK.rt.enemies.push(en);
    return en;
  }
  IK.spawnEnemy = spawnEnemy;
  function zoneWant(z) {
    const ik = K();
    if (z.night && !IK.isNight()) return 0;
    if (z.onlyQuest) { const a = ik.quests.active[z.onlyQuest]; return a && a.prog < 1 ? z.n : 0; }
    const qa = id => ik.quests.active[id] && !IK.questReady(id);
    // H: 低いレベルでは出ない湧き場所（minLv）。そこを狙う依頼を受けているときは出る
    if (z.minLv && !(ik.registered && ik.lv >= z.minLv) && !(z.quest && qa(z.quest))) return 0;
    let n = z.n;
    if (z.quest && ik.quests.active[z.quest]) n = Math.max(n, z.questN);
    if (z.quests) for (const id in z.quests) if (qa(id)) n = Math.max(n, z.quests[id]);   // H: 依頼ごとの数（受けている依頼のうち最大）
    return n;
  }
  function randIn(z) { const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * z.r; return { x: z.x + Math.cos(a) * d, z: z.z + Math.sin(a) * d }; }
  IK.fillZones = function () {
    for (const z of W.ZONES) {
      const want = zoneWant(z);
      let have = IK.rt.enemies.filter(e => e.zone === z.id && !e.dead).length;
      while (have < want) { const q = randIn(z); spawnEnemy(z.type, q.x, q.z, z.id); have++; }
    }
  };
  function updateSpawns(dt) {
    const rt = IK.rt, p = IK.p;
    rt.spawnT -= dt;
    if (rt.spawnT > 0) return;
    rt.spawnT = 2;
    for (const z of W.ZONES) {
      const want = zoneWant(z);
      const list = rt.enemies.filter(e => e.zone === z.id && !e.dead);
      if (want === 0 && list.length && z.night) { for (const e of list) { e.dead = true; e.deadT = 1; } ui('msg', '朝日を浴びて、骸骨たちが崩れていった'); continue; }
      if (list.length >= want) { rt.zoneT[z.id] = 0; continue; }
      rt.zoneT[z.id] = (rt.zoneT[z.id] || 0) + 2;
      if (rt.zoneT[z.id] < (z.type === 'cabbage' || z.night || want > z.n ? 6 : 14)) continue;   // H: 依頼で数が増えているときは早く湧く
      rt.zoneT[z.id] = 0;
      const q = randIn(z);
      if (Math.hypot(q.x - p.x, q.z - p.z) < 14) continue;
      spawnEnemy(z.type, q.x, q.z, z.id);
    }
  }
  function updateEnemies(dt) {
    const ik = K(), rt = IK.rt, p = IK.p;
    const hidden = rt.buffs.hide > 0;
    let nearHostile = false, warn = null;
    for (let i = rt.enemies.length - 1; i >= 0; i--) {
      const en = rt.enemies[i], def = en.def;
      if (en.dead) {
        en.deadT -= dt;
        if (en.model) { en.model.rotation.z = Math.min(1.5, (1 - en.deadT) * 3); en.model.position.y -= dt * (def.fly ? 2 : 0.4); }
        if (en.deadT <= 0) { if (en.model && en.model.parent) en.model.parent.remove(en.model); rt.enemies.splice(i, 1); }
        continue;
      }
      en.t += dt; en.cd -= dt; en.hitT = Math.max(0, (en.hitT || 0) - dt);
      en.stunT = Math.max(0, en.stunT - dt); en.slowT = Math.max(0, en.slowT - dt); en.weakT = Math.max(0, en.weakT - dt); en.tauntT = Math.max(0, en.tauntT - dt);
      const dx = p.x - en.x, dz = p.z - en.z, dist = Math.hypot(dx, dz);
      const swallowing = rt.swallow && rt.swallow.en === en;
      const aggro = ik.skills.a_devotion || en.tauntT > 0;
      const canSee = rt.deadT <= 0 && (!hidden || aggro) && !IK.transit;
      // 状態
      if (def.flee) {
        if (canSee && dist < def.sight * (ik.skills.s_cabbage ? 0.8 : 1)) {
          if (en.state !== 'dash' && en.cd <= 0 && dist < 5 && rand() < dt * 0.8) { en.state = 'dash'; en.dashT = 0.8; }
          else if (en.state !== 'dash') en.state = 'flee';
        } else if (en.state !== 'dash') en.state = 'idle';
      } else {
        if (en.state === 'idle' && canSee && dist < def.sight) { en.state = 'chase'; en.alert = 8; snd(en.type === 'goblin' ? 'growl' : 'hiss', { vol: S.clamp(1 - dist / 40, 0.2, 0.8) }); }
        if (en.state === 'chase') {
          if (!canSee) en.alert -= dt * 3;
          if (dist > def.sight * 2) en.alert -= dt;
          if (Math.hypot(en.x - en.hx, en.z - en.hz) > 90 && en.zone !== 'summon') en.alert -= dt * 4;
          if (en.alert <= 0) en.state = 'idle';
          if (dist < def.sight && canSee) en.alert = Math.max(en.alert, 3);
        }
      }
      let tx = en.wx, tz = en.wz, sp = def.speed * 0.35;
      if (en.state === 'idle') {
        if (Math.hypot(en.wx - en.x, en.wz - en.z) < 1.5 || en.t > 6) { en.t = 0; const zn = W.ZONES.find(z => z.id === en.zone); const r = zn ? zn.r : 20; en.wx = en.hx + (rand() - 0.5) * r; en.wz = en.hz + (rand() - 0.5) * r; }
      } else if (en.state === 'chase') {
        nearHostile = nearHostile || dist < 30;
        if ((en.wind > 0 || en.slamWind > 0) && dist < 14 && (!warn || dist < warn.d)) warn = { en, d: dist, slam: en.slamWind > 0 };
        tx = p.x; tz = p.z; sp = def.speed;
        if (dist < def.range * 0.7) sp = 0;
        // H: 攻撃の前に「ため」（構え）がある。構えのあいだに範囲の外へ下がれば空振りになる。ひるませる（気絶）と構えは中断する
        if (en.wind > 0) {
          sp *= 0.25;
          if (en.stunT > 0 || rt.deadT > 0) { en.wind = 0; }
          else {
            en.wind -= dt;
            if (en.wind <= 0) {
              en.wind = 0;
              const reach = def.range + 0.3 + (def.windReach !== undefined ? def.windReach : 0.9);
              if (dist < reach && canSee && !rt.swallow && Math.abs(p.y - en.y) < 3) {
                if (def.swallow) trySwallow(en);
                else IK.hurt(def.dmg * (en.weakT > 0 ? 0.5 : 1) * (en.enraged ? 1.2 : 1), def.name);
              } else { rt.dodges = (rt.dodges || 0) + 1; if (rt.t - (rt.msgCool.dodge || -9) > 4) { rt.msgCool.dodge = rt.t; ui('msg', '攻撃をかわした！', 'good'); } }
              en.cd = def.cd * (en.enraged ? (def.enrageCd || 1) : 1);
            }
          }
        } else if (dist < def.range + 0.3 && en.cd <= 0 && en.stunT <= 0 && canSee && !rt.swallow && Math.abs(p.y - en.y) < 3) {
          if (def.windup) { en.wind = en.windMax = def.windup; snd(def.swallow ? 'hiss' : 'growl', { vol: S.clamp(1 - dist / 20, 0.25, 0.7) }); }
          else { if (def.swallow) trySwallow(en); else IK.hurt(def.dmg * (en.weakT > 0 ? 0.5 : 1), def.name); en.cd = def.cd; }
        }
        // H: ボスの怒りと地ならし（体力が半分を切ると速くなり、ためてから範囲攻撃。ジャンプでかわせる）
        if (def.enrage && !en.enraged && en.hp < def.hp * def.enrage) { en.enraged = true; ui('msg', def.name + 'が怒った！ 動きが速くなった', 'bad'); snd('growl', { vol: 0.8 }); rt.shake = Math.max(rt.shake, 0.4); }
        if (en.enraged) sp *= def.enrageSpeed || 1;
        if (def.slam && !en.slamWind) {
          en.slamCd = (en.slamCd === undefined ? def.slam.cd * 0.5 : en.slamCd) - dt;
          if (en.slamCd <= 0 && en.enraged && dist < def.slam.r + 4 && canSee && !rt.swallow && !en.wind) { en.slamWind = def.slam.wind; en.slamMax = def.slam.wind; ui('msg', '親分が大きく身を沈めた！ 跳んでかわせ！', 'warn'); snd('hiss', { vol: 0.8 }); }
        }
        if (en.slamWind > 0) {
          sp = 0; en.slamWind -= dt;
          if (en.stunT > 0) en.slamWind = 0;
          if (en.slamWind <= 0 && en.stunT <= 0) {
            en.slamWind = 0; en.slamCd = def.slam.cd;
            const d2 = Math.hypot(p.x - en.x, p.z - en.z);
            rt.shake = Math.max(rt.shake, 0.9); snd('crash', { vol: 0.8 });
            if (IK._mfx) IK._mfx.impact('blast', en.x, en.y + 0.2, en.z, 3); else IK.fxSphere(en.x, en.y + 0.3, en.z, 0xb09060, 1, def.slam.r, 0.6, 0.5);
            if (d2 < def.slam.r + 0.5 && p.y - W.groundAt(p.x, p.z) < def.slam.jump && !rt.swallow) IK.hurt(def.slam.dmg, def.name + 'の地ならし');
            else { rt.dodges = (rt.dodges || 0) + 1; if (d2 < def.slam.r + 0.5) ui('msg', '跳んで地ならしをかわした！', 'good'); }
          }
        }
      } else if (en.state === 'flee') {
        tx = en.x - dx; tz = en.z - dz; sp = def.speed * (ik.skills.s_cabbage ? 0.75 : 1);
      } else if (en.state === 'dash') {
        tx = p.x; tz = p.z; sp = def.speed * 1.4; en.dashT -= dt;
        if (dist < 1.3) { IK.hurt(def.dmg, 'キャベツの体当たり'); if (rt.t - (rt.msgCool.cab || -9) > 3) { rt.msgCool.cab = rt.t; ui('msg', 'キャベツが体当たりしてきた！', 'warn'); } en.cd = def.cd; en.state = 'flee'; }
        if (en.dashT <= 0) { en.state = 'flee'; en.cd = def.cd; }
      }
      if (swallowing) sp = 0;
      if (en.stunT > 0) sp = 0;
      if (en.slowT > 0) sp *= 0.45;
      if (en.weakT > 0) sp *= 0.6;
      if (def.swallow && sp > 0) { en.hop += dt * 2.2; sp *= Math.sin(en.hop * Math.PI) > 0 ? 1.8 : 0.05; }
      let mx = tx - en.x, mz = tz - en.z;
      const ml = Math.hypot(mx, mz);
      if (ml > 0.01) { mx /= ml; mz /= ml; } else { mx = 0; mz = 0; }
      en.x += (mx * sp + en.kx) * dt; en.z += (mz * sp + en.kz) * dt;
      en.kx *= Math.max(0, 1 - dt * 6); en.kz *= Math.max(0, 1 - dt * 6);
      // 町の中には入らない・遠くへは行かない
      const T = W.TOWN + 3;
      if (Math.abs(en.x) < T && Math.abs(en.z) < T) { if (T - Math.abs(en.x) < T - Math.abs(en.z)) en.x = Math.sign(en.x || 1) * T; else en.z = Math.sign(en.z || 1) * T; if (en.state === 'chase') { en.state = 'idle'; en.alert = 0; } }
      const B = W.BOUND - 5; en.x = S.clamp(en.x, -B, B); en.z = S.clamp(en.z, -B, B);
      const g = W.townGround(en.x, en.z);
      if (def.fly) en.y += (g + def.height + Math.sin(en.t * 3 + en.hx) * 0.35 - en.y) * Math.min(1, dt * 4);
      else { const hopY = def.swallow && sp > 0.5 ? Math.abs(Math.sin(en.hop * Math.PI)) * 1.2 : 0; en.y += (g + hopY - en.y) * Math.min(1, dt * 10); }
      if (sp > 0.1) en.yaw = Math.atan2(mx, mz);
      if (en.model) {
        const m = en.model;
        m.position.set(en.x, en.y, en.z);
        const face = en.state === 'chase' && dist < 10 ? Math.atan2(dx, dz) : en.yaw;
        m.rotation.y += S.angDiff(m.rotation.y, face) * Math.min(1, dt * 8);
        if (en.type === 'cabbage') m.rotation.x = Math.sin(en.t * 8) * 0.3;
        else { const wk = en.wind > 0 ? 1 - en.wind / (en.windMax || 1) : en.slamWind > 0 ? 1 - en.slamWind / (en.slamMax || 1) : 0; m.rotation.x += ((en.slamWind > 0 || def.swallow ? 0 : -0.45 * wk) - m.rotation.x) * Math.min(1, dt * 12); en.tele = wk; }
        const legs = m.userData.legs, ph = en.t * (sp > 0.1 ? 8 : 0);
        legs.forEach((l, k) => { l.rotation.x = Math.sin(ph + k * 1.7) * 0.5; });
        if (m.userData.mouth) m.userData.mouth.scale.y = swallowing ? 6 : 1;
        const base = 1;
        const wkS = en.tele || 0;   // H: ためているあいだは体が一回り縮んで（かがんで）見える。蛙は押しつぶされたように低くなる
        const sc = (en.hitT > 0 ? 1.1 : 1) * base * (en.type === 'frogking' ? 2 : en.type === 'summonfrog' ? 1.4 : 1);
        m.scale.set(sc * (1 + wkS * (def.swallow ? 0.12 : 0)), sc * (1 - wkS * (def.swallow ? 0.28 : 0.1)), sc * (1 + wkS * (def.swallow ? 0.12 : 0)));
      }
    }
    rt.nearHostile = nearHostile; rt.warn = warn;
  }
  // ---- 仲間のアンデッド ----
  function spawnAlly(x, z, dur, legion) {
    const rt = IK.rt;
    const m = IK.makeEnemyModel('ally');
    m.position.set(x, W.townGround(x, z), z);
    IK.enemyGroup.add(m);
    rt.allies.push({ x, z, t: dur, model: m, cd: 0, legion, ph: rand() * 6 });
  }
  function updateAllies(dt) {
    const ik = K(), rt = IK.rt, p = IK.p;
    for (let i = rt.allies.length - 1; i >= 0; i--) {
      const a = rt.allies[i];
      a.t -= dt; a.cd -= dt; a.ph += dt;
      if (a.t <= 0) { if (a.model.parent) a.model.parent.remove(a.model); rt.allies.splice(i, 1); ui('msg', 'アンデッドの仲間が土に還った'); continue; }
      let target = null, bd = 16;
      for (const en of rt.enemies) { if (en.dead) continue; const d = Math.hypot(en.x - a.x, en.z - a.z); if (d < bd) { bd = d; target = en; } }
      let tx, tz, sp = 5.5;
      if (target) { tx = target.x; tz = target.z; if (bd < target.def.radius + 1.4) { sp = 0; if (a.cd <= 0) { a.cd = 1.1; damageEnemy(target, 7 + ik.lv * 1.4, {}); } } }
      else { const k = i - (rt.allies.length - 1) / 2; tx = p.x + Math.sin(p.yaw) * 2.5 + Math.cos(p.yaw) * k * 1.6; tz = p.z + Math.cos(p.yaw) * 2.5 - Math.sin(p.yaw) * k * 1.6; if (Math.hypot(tx - a.x, tz - a.z) < 1.2) sp = 0; }
      const dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz) || 1;
      if (Math.hypot(p.x - a.x, p.z - a.z) > 40) { a.x = p.x; a.z = p.z; }
      a.x += dx / d * sp * dt; a.z += dz / d * sp * dt;
      const m = a.model; m.position.set(a.x, W.townGround(a.x, a.z), a.z);
      if (sp > 0) m.rotation.y = Math.atan2(dx, dz);
      m.userData.legs.forEach((l, k) => { l.rotation.x = sp > 0 ? Math.sin(a.ph * 8 + k * 3) * 0.5 : 0; });
    }
  }

  // ================= 調べる =================
  IK.updateInteract = function () {
    const rt = IK.rt, p = IK.p, ik = K();
    rt.interact = null; rt.target = null;
    if (rt.swallow || rt.collapseT > 0 || rt.deadT > 0) return;
    const e = eye(), d = vdir();
    let best = null, bs = -1;
    const consider = (obj, x, y, z, maxD) => {
      const dx = x - e.x, dy = y - e.y, dz = z - e.z, dist = Math.hypot(dx, dy, dz);
      if (dist > maxD) return;
      const dot = (dx * d.x + dy * d.y + dz * d.z) / (dist || 1);
      if (dot < 0.6 && dist > 1.4) return;
      const sc = dot * 2 - dist * 0.2;
      if (sc > bs) { bs = sc; best = obj; }
    };
    const N = IK.npc;
    const npcAt = (id, label, act, h) => { const n = N[id]; if (!n || !n.model.visible || n.area !== rt.area) return; consider({ label, act, id }, n.model.position.x, n.model.position.y + (h || 1.5), n.model.position.z, 4.2); };
    const exSpot = IK.ex && IK.ex.checkInteract ? IK.ex.checkInteract() : null;
    if (exSpot) consider({ label: exSpot.label, act: exSpot.act }, exSpot.x, W.groundAt(exSpot.x, exSpot.z) + 1.5, exSpot.z, 5.5);
    if (rt.area === 'heaven') {
      npcAt('luminaH', '女神ルミナと話す', 'lumina');
      consider({ label: '異世界への門をくぐる', act: 'portal' }, -11, 2.5, -4, 4.5);
      consider({ label: '光の柱で飛行艇へ戻る', act: 'pillar' }, 11, 1.5, -4, 4);
    } else {
      npcAt('serena', '受付嬢セレナと話す', 'serena');
      npcAt('master', '酒場のマスターと話す', 'master');
      npcAt('luminaBar', '酔っぱらった女神ルミナと話す', 'luminaTown');
      npcAt('luminaT', '女神ルミナと話す', 'luminaTown');
      npcAt('gantz', 'ガンツ親方（武器と防具）', 'gantz');
      npcAt('liese', '店主リーゼ（魔道具店）', 'liese');
      npcAt('martha', '女将マーサ（宿屋）', 'martha');
      const ns = IK.ninaState();
      if (ns !== 'away' && ns !== 'carried') npcAt('nina', ns === 'down' ? '倒れているニーナに話しかける' : 'ニーナと話す', 'nina', ns === 'down' ? 0.3 : 1.4);
      for (const f of IK.folk) npcAt(f.id, '町の人と話す', 'folk');
      for (const x of IK.extraNpc || []) npcAt(x.id, x.label, x.act, x.h);   // H: 79_isekai_more.js で足す人物
      consider({ label: 'クエスト掲示板を見る', act: 'board' }, W.guild.x - W.guild.w / 2 + 0.6, 2.2, W.guild.z - 1, 3.4);
      consider({ label: '光の階段をのぼって天界へ戻る', act: 'stairs' }, W.STAIRS.x, 0.8, W.STAIRS.z, 4.5);
      if (W.herbMeshes) W.HERBS.forEach(([x, z], i) => { if (!ik.herbs[i]) consider({ label: '薬草を摘む', act: 'herb', idx: i }, x, W.townGround(x, z) + 0.3, z, 2.8); });
      // 狙っている敵
      let tb = null, tsc = -1;
      for (const en of rt.enemies) {
        if (en.dead) continue;
        const ex = en.x - e.x, ey = en.y + en.def.height * 0.5 - e.y, ez = en.z - e.z, dist = Math.hypot(ex, ey, ez);
        if (dist > 35) continue;
        const dot = (ex * d.x + ey * d.y + ez * d.z) / (dist || 1);
        if (dot < 0.97) continue;
        if (dot > tsc) { tsc = dot; tb = en; }
      }
      rt.target = tb;
    }
    rt.interact = best;
  };
  IK.doInteract = function () {
    const it = IK.rt.interact, ik = K();
    if (!it) return;
    snd('click');
    if (it.act === 'portal') { IK.talkPortal(); return; }
    if (it.act === 'pillar') { IK.talkPillar(); return; }
    if (it.act === 'stairs') { IK.talkStairs(); return; }
    if (it.act === 'board') { if (!ik.registered) { IK.say('クエスト掲示板', ['依頼の紙がたくさん貼ってある。「受注は冒険者カードをお持ちの方に限ります」と書いてある。']); return; } S.ui.openPanel('ik-board'); return; }
    if (it.act === 'herb') { ik.herbs[it.idx] = 1; ik.items.herb = (ik.items.herb || 0) + 1; IK.applyBroken(); ui('msg', '薬草を摘んだ（' + ik.items.herb + '）', 'good'); snd('pickup'); return; }
    const fn = IK.TALK && IK.TALK[it.act];
    if (fn) fn(it);
  };

  // ================= カメラと環境 =================
  IK.updateCamera = function (dt) {
    const cam = IK.camera, rt = IK.rt, p = IK.p, ik = K();
    if (!cam) return;
    const sh = rt.shake > 0 ? (rand() - 0.5) * rt.shake * 0.5 : 0;
    if (rt.swallow) {
      const en = rt.swallow.en;
      cam.position.set(en.x, en.y + en.def.height * 0.7 * (en.type === 'frogking' ? 2 : 1), en.z);
      cam.rotation.set(p.pitch * 0.3 + Math.sin(rt.t * 3) * 0.1, p.yaw, Math.sin(rt.t * 2) * 0.2);
    } else if (rt.collapseT > 0 || rt.deadT > 0) {
      cam.position.set(p.x, p.y + 0.35, p.z);
      cam.rotation.set(Math.max(p.pitch, 0.6) + sh, p.yaw, 0.35);
    } else {
      const bob = Math.sin(rt.bob * 3.2) * 0.045 * (rt.onGround ? 1 : 0);
      cam.position.set(p.x + sh, p.y + EYE + bob, p.z + sh);
      const hs = rt.hurtT > 0 ? (rand() - 0.5) * rt.hurtT * 0.05 : 0;
      cam.rotation.set(p.pitch + hs + sh * 0.2, p.yaw, Math.sin(rt.bob * 1.6) * 0.004);
    }
    rt.hurtT = Math.max(0, rt.hurtT - dt);
    // 手元
    const vw = IK.devVmWeapon || ik.weapon;   // 開発者ツールで見た目だけ持ち替えられる（71_isekai_gfx.js）
    IK.setViewWeapon(vw);
    if (IK.vm) {
      IK.vm.visible = !rt.swallow && rt.collapseT <= 0 && rt.deadT <= 0;
      const sw = rt.swingT > 0 ? Math.sin((1 - rt.swingT / 0.3) * Math.PI) * rt.swingK : 0;
      // 視点（左右・上下）と連動する武器スウェイ＆ピッチ追従
      if (rt._vmYaw == null) { rt._vmYaw = p.yaw; rt._vmPitch = p.pitch; rt._swayX = 0; rt._swayY = 0; }
      const dYaw = S.angDiff(rt._vmYaw, p.yaw);
      const dPitch = p.pitch - rt._vmPitch;
      rt._vmYaw = p.yaw; rt._vmPitch = p.pitch;
      const kDecay = dt > 0 ? Math.exp(-dt * 11) : 1;
      rt._swayX = S.clamp(rt._swayX * kDecay + dYaw * 0.55, -0.26, 0.26);
      rt._swayY = S.clamp(rt._swayY * kDecay + dPitch * 0.55, -0.22, 0.22);
      const sx = rt._swayX, sy = rt._swayY;
      const bobX = Math.cos(rt.bob * 1.6) * 0.010;
      const bobY = Math.sin(rt.bob * 3.2) * 0.012;
      const pitchTilt = S.clamp(p.pitch * 0.18, -0.22, 0.22);
      const h = IK.vmHand, w = D.WEAPONS[vw] || {};
      if (w.kind === 'staff') {
        h.rotation.set(-0.3 - sw * 0.8 - sy * 0.45 + pitchTilt * 0.5, 0.1 + sx * 0.55, -0.15 + sx * 0.25);
        h.position.set(0.32 + bobX + sx * 0.09, -0.42 + bobY - sy * 0.08 - pitchTilt * 0.05, -0.6 - sw * 0.2);
      } else {
        h.rotation.set(-0.35 - sw * 1.4 - sy * 0.65 + pitchTilt, sw * 0.6 + sx * 0.75, -0.25 + sw * 1.0 + sx * 0.35);
        h.position.set(0.3 - sw * 0.2 + bobX + sx * 0.12, -0.34 + bobY - sy * 0.10 - pitchTilt * 0.07, -0.55 - sw * 0.1);
      }
      IK.vmCast.material.opacity = Math.min(0.9, rt.castGlow * 0.8);
      IK.vmCast.scale.setScalar(1 + rt.castGlow * 1.5);
      IK.vmCast.visible = !IK.vmModel;             // 杖のモデルを持っているときは、魔石が光るので小さな球は出さない
      if (IK.updateWeaponModel) IK.updateWeaponModel(dt);   // 杖の魔石の光と色（71_isekai_gfx.js）
    }
  };
  const C = (r, g, b) => new THREE.Color(r, g, b);
  IK.updateEnv = function () {
    const rt = IK.rt, sc = IK.scene;
    if (!sc) return;
    const exSpot = IK.ex && IK.ex.checkInteract ? IK.ex.checkInteract() : null;
    if (exSpot) consider({ label: exSpot.label, act: exSpot.act }, exSpot.x, W.groundAt(exSpot.x, exSpot.z) + 1.5, exSpot.z, 5.5);
    if (rt.area === 'heaven') {
      sc.background.setRGB(0.95, 0.94, 0.9); sc.fog.color.setRGB(0.95, 0.94, 0.9); sc.fog.near = 40; sc.fog.far = 260;
      IK.hemi.intensity = 0.95; IK.sun.intensity = 0.55; IK.sun.position.set(30, 80, 40);
      if (W.pillar) W.pillar.material.opacity = 0.3 + Math.sin(rt.t * 1.5) * 0.08;
      return;
    }
    const h = S.state.hour;
    const k = S.smoothstep(5, 7.2, h) * (1 - S.smoothstep(17.8, 19.8, h));
    const dusk = Math.max(0, 1 - Math.abs(h - 18.6) / 1.4) + Math.max(0, 1 - Math.abs(h - 6) / 1.2) * 0.6;
    const day = C(0.62, 0.77, 0.94), night = C(0.05, 0.06, 0.14), duskC = C(0.95, 0.6, 0.4);
    const col = night.clone().lerp(day, k).lerp(duskC, Math.min(0.6, dusk * 0.5));
    sc.background.copy(col); sc.fog.color.copy(col); sc.fog.near = 80; sc.fog.far = 520;
    IK.hemi.intensity = 0.22 + 0.55 * k; IK.sun.intensity = 0.06 + 0.85 * k;
    const a = (h - 6) / 12 * Math.PI;
    IK.sun.position.set(Math.cos(a) * 150, Math.max(20, Math.sin(a) * 160), 60);
    if (W.winMat) W.winMat.emissiveIntensity = (1 - k) * 0.9;
    if (W.lampMat) W.lampMat.color.setRGB(S.lerp(1, 0.42, k), S.lerp(0.8, 0.35, k), S.lerp(0.45, 0.25, k));
    if (W.plazaLight) W.plazaLight.intensity = (1 - k) * 1.4;
    if (W.stairBeam) W.stairBeam.material.opacity = 0.18 + Math.sin(rt.t * 1.3) * 0.05;
  };

  // ================= 元の世界で使う初級魔法 =================
  IK.homeSpells = function (st) {
    const ik = st && st.isekai;
    if (!ik || !ik.skills) return [];
    return ['m_water', 'm_fire', 'm_wind'].filter(id => ik.skills[id]);
  };
  IK.homeSpellName = function (st) {
    const hs = IK.homeSpells(st);
    if (!hs.length) return '';
    const ik = st.isekai;
    if (hs.indexOf(ik.homeSel) < 0) ik.homeSel = hs[0];
    return D.SKILL[ik.homeSel].name;
  };
  IK.mainSwitch = function () {
    const st = S.state, hs = IK.homeSpells(st);
    if (hs.length < 2) return;
    const ik = st.isekai;
    const i = hs.indexOf(ik.homeSel);
    ik.homeSel = hs[(i + 1) % hs.length];
    ui('msg', '魔法: ' + D.SKILL[ik.homeSel].name); snd('click');
  };
  IK.mrt = { bolts: [], cd: 0, waterCd: 0 };
  // ---- 元の世界の魔法の演出（69_magicfx.js の MAGICFX を、飛行艇の世界の G.fxGroup に1つだけ作る） ----
  // 異世界の演出（IK._mfx）とは別の入れ物。描画できない環境では null で、そのときは前の球（火）だけ出す
  IK._hfx = undefined;
  IK.homeFx = function () {
    if (IK._hfx !== undefined) return IK._hfx;
    IK._hfx = null;
    try {
      const Wn = typeof window !== 'undefined' ? window : null, G = S.gfx;
      if (typeof THREE !== 'undefined' && G && G.fxGroup && typeof document !== 'undefined' && document.createElement && Wn && Wn.MAGICFX && !(S.main && S.main.headless)) {
        const fx = IK._hfx = Wn.MAGICFX.create(G.fxGroup, { quality: S.dev && S.dev.magicQ != null ? S.dev.magicQ : 1 });
        // 命中の輪を出す地面の高さ（屋根や甲板の上では足元の少し下）
        fx.groundAt = (x, z, y) => { const g = Math.max(S.WATER, S.groundAt(x, z)); return y - g > 2.5 ? y - 0.8 : g; };
      }
    } catch (e) { if (typeof console !== 'undefined') console.warn('元の世界の魔法の演出を作れなかった', e); IK._hfx = null; }
    return IK._hfx;
  };
  let hfxView = '';
  function homeFxViewport(fx) {   // 粒の大きさを画面の高さと視野角に合わせる（変わったときだけ）
    const G = S.gfx;
    if (!fx.setViewport || !G || !G.camera) return;
    let h = (typeof window !== 'undefined' && window.innerHeight) || 720;
    if (G.renderer && G.renderer.getPixelRatio) h *= G.renderer.getPixelRatio();
    const key = Math.round(h) + ':' + G.camera.fov;
    if (key !== hfxView) { hfxView = key; fx.setViewport(h, G.camera.fov); }
  }
  IK.clearHomeFx = function () { const mrt = IK.mrt; for (const b of mrt.bolts) { if (b.fxh) b.fxh.end(b.x, b.y, b.z, false); if (b.mesh && b.mesh.parent) b.mesh.parent.remove(b.mesh); } mrt.bolts = []; if (IK._hfx) IK._hfx.clear(); };
  IK.mainCast = function () {
    const st = S.state, Gm = S.game, grt = Gm.rt, p = st.player, mrt = IK.mrt;
    const hs = IK.homeSpells(st);
    if (!hs.length) { ui('msg', '使える魔法がない', 'warn'); return; }
    IK.homeSpellName(st);
    const id = st.isekai.homeSel;
    if (mrt.cd > 0) return;
    const e = Gm.eyePos(), d = Gm.viewDir();
    const fx = IK.homeFx();
    const hx = e.x + d.x * 0.8, hy = e.y + d.y * 0.8 - 0.1, hz = e.z + d.z * 0.8;   // 手元（撃つ瞬間の光の位置）
    if (id === 'm_water') {
      if (mrt.waterCd > 0) { ui('msg', '水の魔法はまだ使えない（あと' + Math.ceil(mrt.waterCd) + '秒）'); snd('deny'); return; }
      mrt.waterCd = 15; mrt.cd = 0.8;
      p.hp = Math.min(100, p.hp + 10); p.stamina = S.STAMINA_MAX;
      if (fx) { fx.cast('water', hx, hy, hz); fx.impact('water', hx, hy, hz, 0.8); fx.nova('heal', p.x, p.y, p.z, 1.6); }
      ui('msg', '指先から澄んだ水が湧き出した。ごくごく……体力とスタミナが回復した', 'good'); snd('splash', { vol: 0.6 });
      return;
    }
    if (p.stamina < 15) { ui('msg', '息が切れていて、集中できない', 'warn'); snd('deny'); return; }
    p.stamina -= id === 'm_fire' ? 18 : 14; grt.staminaDelay = 0.8;
    if (id === 'm_fire') {
      mrt.cd = 0.9;
      const x = hx, y = hy, z = hz;
      let m = null, fh = null;
      if (fx) { fx.cast('fire', x, y, z); fh = fx.projectile('fire', { x, y, z }, { x: d.x, y: d.y, z: d.z }); }   // 見た目は部品、当たり判定はここ（IK.mainUpdate）
      else if (typeof THREE !== 'undefined') {
        m = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff7a2a }));
        m.position.set(x, y, z);
        if (S.gfx && S.gfx.fxGroup) S.gfx.fxGroup.add(m);
      }
      mrt.bolts.push({ x, y, z, vx: d.x * 32, vy: d.y * 32, vz: d.z * 32, t: 0, mesh: m, fxh: fh });
      snd('flare', { vol: 0.7 });
    } else if (id === 'm_wind') {
      mrt.cd = 1.2;
      let n = 0;
      if (fx) {
        fx.cast('wind', hx, hy, hz);
        // 突風の見た目: 手元から前へ 4m・7m に風の渦（当たり判定は下の 8m・前方の扇形のまま）
        fx.impact('wind', e.x + d.x * 4, e.y - 0.6 + d.y * 4, e.z + d.z * 4, 1.6);
        fx.impact('wind', e.x + d.x * 7, e.y - 0.8 + d.y * 7, e.z + d.z * 7, 2.2);
      }
      for (const [, en] of grt.enemies) {
        if (en.dead) continue;
        const ex = en.x - e.x, ez = en.z - e.z, dist = Math.hypot(ex, ez);
        if (dist > 8) continue;
        if ((ex * d.x + ez * d.z) / (dist || 1) < 0.45) continue;
        Gm.damageEnemy(en, 9, d.x, d.z); en.kx = d.x * 18; en.kz = d.z * 18; n++;
        if (fx) fx.impact('wind', en.x, en.y + (en.def.height || 0.6), en.z, 1.2);
      }
      ui('msg', n ? '突風が敵を吹き飛ばした' : '突風が吹き抜けた'); snd('zap', { vol: 0.5 });
    }
  };
  IK.mainUpdate = function (dt) {
    const mrt = IK.mrt, Gm = S.game, grt = Gm.rt;
    mrt.cd = Math.max(0, mrt.cd - dt); mrt.waterCd = Math.max(0, mrt.waterCd - dt);
    const fx = IK._hfx;
    if (fx) { homeFxViewport(fx); fx.update(dt); }
    for (let i = mrt.bolts.length - 1; i >= 0; i--) {
      const b = mrt.bolts[i];
      b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vy -= 3 * dt;
      if (b.mesh) b.mesh.position.set(b.x, b.y, b.z);
      if (b.fxh) b.fxh.setPos(b.x, b.y, b.z);
      let done = b.t > 2.5 || b.y <= Math.max(S.WATER, S.groundAt(b.x, b.z));
      let hitAt = done && b.t <= 2.5;   // 地面に当たったら、そこで火の粉を散らす
      for (const [, en] of grt.enemies) {
        if (en.dead || done) continue;
        if (Math.hypot(en.x - b.x, en.y + en.def.height - b.y, en.z - b.z) < en.def.radius + 0.7) {
          Gm.damageEnemy(en, 22, b.vx / 32, b.vz / 32);
          if (en.type === 'dog' && !en.dead) { en.state = 'flee'; en.fleeT = 4; }
          snd('hit'); done = true; hitAt = true;
        }
      }
      if (done) {
        if (b.fxh) b.fxh.end(b.x, b.y, b.z, hitAt);
        if (b.mesh) { if (b.mesh.parent) b.mesh.parent.remove(b.mesh); if (b.mesh.geometry) b.mesh.geometry.dispose(); if (b.mesh.material) b.mesh.material.dispose(); }
        mrt.bolts.splice(i, 1);
      }
    }
  };
  Object.assign(S._ikm = S._ikm || {}, {  // ← ファイル間の共有（README「ファイルをまたぐ名前」参照）
    spawnAlly, spawnEnemy, updateAllies, updateEnemies, updateSpawns
  });
})(SKY);
