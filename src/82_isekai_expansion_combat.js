/* ==== 82_isekai_expansion_combat.js ====
 * 大型拡張コンバット＆演出＆新敵/ボス3Dモデル：
 *  - 3D斬撃アークエフェクト（武器種・属性ごとの光の軌跡）
 *  - 3段近接コンボ（右薙ぎ→左返し→回転フィニッシュ1.45倍範囲）＋コンボカウンタ
 *  - 右クリック：ガード＆ジャストパリィ（弾き返し＋敵スタン＋スタミナ回復）
 *  - ［C］キー：高速回避ステップ（無敵時間＋ダッシュブースト）
 *  - 3D投影フローティングダメージ数値（通常・会心・魔法・炎上・回復・パリィ）
 *  - 専用ボスHPバー（画面上部）＋新敵・ボス7種のカスタム3Dモデル＋ボス特殊攻撃
 *  - 新奥義4種の3Dエフェクト（メテオストライク／裁きの雷嵐／月牙天衝／閃光ステップ）
 */
(function (S) {
  const { D, IK, K, W, damageEnemy, eye, rand, snd, ui, vdir } = S._ikm;
  if (!D || !IK) return;

  const EX = IK.ex = IK.ex || {};
  const fxList = EX.vfx = [];
  const dmgPopups = [];
  const combo = EX.combo = { count: 0, timer: 0, step: 0 };
  const guard = EX.guard = { active: false, downAt: -9 };
  const dodge = EX.dodge = { cd: 0, invuln: 0, vx: 0, vz: 0, t: 0 };
  const projV = typeof THREE !== 'undefined' ? new THREE.Vector3() : null;

  // ---- 右クリックガード入力リスナー ----
  if (typeof window !== 'undefined') {
    window.addEventListener('mousedown', e => {
      if (e.button === 2 && S.main && S.main.mode === 'isekai' && !S.uiBlocking) {
        guard.active = true;
        guard.downAt = IK.rt ? IK.rt.t : 0;
      }
    });
    window.addEventListener('mouseup', e => {
      if (e.button === 2) guard.active = false;
    });
    window.addEventListener('blur', () => { guard.active = false; });
  }

  // ---- フローティングダメージ数値（3Dワールド座標→画面投影） ----
  EX.spawnDmgNum = function (wx, wy, wz, text, kind) {
    if (typeof document === 'undefined') return;
    const layer = document.getElementById('exDmgLayer');
    if (!layer) return;
    const el = document.createElement('div');
    el.className = 'ex-dmg ' + (kind || '');
    el.textContent = text;
    layer.appendChild(el);
    dmgPopups.push({
      el, x: wx + (rand() - 0.5) * 0.6, y: wy + 0.3, z: wz + (rand() - 0.5) * 0.6,
      vy: 1.8 + rand() * 0.6, life: 0.95, max: 0.95
    });
  };

  function updateDmgPopups(dt) {
    if (!IK.camera || !projV) return;
    const w = window.innerWidth || 1280, h = window.innerHeight || 720;
    for (let i = dmgPopups.length - 1; i >= 0; i--) {
      const p = dmgPopups[i];
      p.life -= dt;
      p.y += p.vy * dt;
      p.vy *= 0.94;
      if (p.life <= 0) {
        if (p.el.parentNode) p.el.parentNode.removeChild(p.el);
        dmgPopups.splice(i, 1);
        continue;
      }
      projV.set(p.x, p.y, p.z).project(IK.camera);
      if (projV.z > 1) { p.el.style.display = 'none'; continue; }
      p.el.style.display = '';
      const sx = (projV.x * 0.5 + 0.5) * w;
      const sy = (-projV.y * 0.5 + 0.5) * h;
      p.el.style.transform = 'translate(-50%,-50%) translate(' + sx.toFixed(1) + 'px,' + sy.toFixed(1) + 'px)';
      p.el.style.opacity = String(Math.min(1, p.life / (p.max * 0.45)));
    }
  }

  // ---- 3D斬撃アークエフェクト ----
  EX.spawnSlashArc = function (wid, comboStep) {
    if (!IK.scene || !IK.camera) return;
    const w = D.WEAPONS[wid] || {};
    const col = w.slashCol || (wid === 'mithril' ? 0x6ce8ff : wid === 'greatsword' ? 0xffe098 : 0xe8f0ff);
    const radius = w.range ? Math.min(2.6, w.range * 0.58) : 1.5;
    const thick = wid === 'greatsword' || wid === 'scythe' || comboStep === 3 ? 0.36 : 0.22;
    const arcLen = comboStep === 3 ? Math.PI * 1.45 : Math.PI * 0.85;
    const geo = new THREE.RingGeometry(radius - thick, radius, 20, 1, -arcLen / 2, arcLen);
    const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.92, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);

    const e = eye(), d = vdir();
    mesh.position.set(e.x + d.x * 1.35, e.y + d.y * 1.15 - 0.15, e.z + d.z * 1.35);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = IK.p.yaw;
    mesh.rotation.x = Math.PI / 2 + IK.p.pitch * 0.65;
    if (comboStep === 1) mesh.rotation.z = -0.35;
    else if (comboStep === 2) mesh.rotation.z = 0.45;
    else mesh.rotation.z = 0;

    IK.scene.add(mesh);
    fxList.push({
      mesh, mat, geo, life: 0.22, max: 0.22, kind: 'slash',
      spin: comboStep === 2 ? -9.5 : comboStep === 3 ? 13 : 9.5
    });
  };

  // ---- 3D新奥義・特殊エフェクト（メテオ／雷嵐／月牙天衝／閃光ステップ） ----
  EX.castExtraSkill = function (sk) {
    const ik = K(), rt = IK.rt, p = IK.p;
    const e = eye(), d = vdir();
    const mMul = (1 + IK.stat(ik, 'mag') * 0.04) * (IK.weapon().magic || 1);
    const pMul = (1 + IK.stat(ik, 'str') * 0.045);

    if (sk.kind === 'ex_meteor') {
      // メテオストライク：視線先12m付近に空から5発の巨大隕石が降り注ぐ！
      const tx = p.x + d.x * 14, tz = p.z + d.z * 14;
      snd('flare');
      ui('msg', '奥義【メテオストライク】発動！', 'good');
      for (let i = 0; i < 5; i++) {
        const ox = tx + (rand() - 0.5) * 10, oz = tz + (rand() - 0.5) * 10;
        const geo = new THREE.DodecahedronGeometry(1.4 + rand() * 0.6, 0);
        const mat = new THREE.MeshPhongMaterial({ color: 0xff5a18, emissive: 0xff3200, emissiveIntensity: 1.2, flatShading: true });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(ox + 8, 28 + i * 5.5, oz - 6);
        IK.scene.add(mesh);
        fxList.push({
          mesh, mat, geo, kind: 'meteor', life: 2.5, max: 2.5,
          vx: -10, vy: -34, vz: 7.5,
          dmg: sk.power * mMul, radius: sk.radius || 10
        });
      }
      return true;
    }

    if (sk.kind === 'ex_thunder') {
      // 裁きの雷嵐：周囲18m以内の敵すべてに天から極太雷柱を落とす！
      snd('zap');
      ui('msg', '奥義【裁きの雷嵐】発動！', 'good');
      const hits = rt.enemies.filter(en => !en.dead && Math.hypot(en.x - p.x, en.z - p.z) < (sk.radius || 18));
      const targets = hits.length ? hits : [{ x: p.x + d.x * 10, y: W.groundAt(p.x + d.x * 10, p.z + d.z * 10), z: p.z + d.z * 10, dummy: true }];
      for (const en of targets) {
        const geo = new THREE.CylinderGeometry(0.45, 0.75, 36, 8);
        const mat = new THREE.MeshBasicMaterial({ color: 0x8ef0ff, transparent: true, opacity: 0.95 });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(en.x, en.y + 18, en.z);
        IK.scene.add(mesh);
        fxList.push({ mesh, mat, geo, kind: 'pillar', life: 0.48, max: 0.48 });
        if (!en.dummy) {
          const dmg = sk.power * mMul;
          damageEnemy(en, dmg, { stun: 1.6 });
          EX.spawnDmgNum(en.x, en.y + en.def.height + 0.4, en.z, Math.round(dmg) + '⚡', 'magic');
        }
      }
      rt.shake = Math.max(rt.shake || 0, 0.55);
      return true;
    }

    if (sk.kind === 'ex_wave') {
      // 月牙天衝：巨大な光の三日月斬撃波を前方へ飛ばし貫通！
      snd('swing');
      const col = IK.weapon().slashCol || 0xffe478;
      const geo = new THREE.RingGeometry(1.1, 2.2, 22, 1, -Math.PI * 0.45, Math.PI * 0.9);
      const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.95, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(e.x + d.x * 1.8, e.y + d.y * 1.2 - 0.1, e.z + d.z * 1.8);
      mesh.rotation.order = 'YXZ';
      mesh.rotation.y = p.yaw;
      mesh.rotation.x = Math.PI / 2 + p.pitch * 0.7;
      IK.scene.add(mesh);
      fxList.push({
        mesh, mat, geo, kind: 'wave', life: 0.95, max: 0.95,
        vx: d.x * 32, vy: d.y * 22, vz: d.z * 32,
        dmg: sk.power * pMul, hitIds: {}
      });
      return true;
    }

    if (sk.kind === 'ex_blink') {
      // 閃光ステップ：視線方向へ瞬間移動＋通過上の敵を斬り抜ける！
      snd('swing');
      const sx = p.x, sz = p.z;
      const dist = 13;
      const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
      const nx = S.clamp(p.x + fx * dist, -120, 120);
      const nz = S.clamp(p.z + fz * dist, -120, 120);
      p.x = nx; p.z = nz; p.y = W.groundAt(nx, nz);
      dodge.invuln = Math.max(dodge.invuln, 0.45);
      EX.spawnSlashArc(K().weapon, 3);
      for (const en of rt.enemies) {
        if (en.dead) continue;
        // 線分 (sx,sz)-(nx,nz) との距離チェック
        const vx = nx - sx, vz = nz - sz, l2 = vx * vx + vz * vz || 1;
        const t = S.clamp(((en.x - sx) * vx + (en.z - sz) * vz) / l2, 0, 1);
        const cx = sx + vx * t, cz = sz + vz * t;
        if (Math.hypot(en.x - cx, en.z - cz) < 3.2 + en.def.radius) {
          const dmg = sk.power * pMul;
          damageEnemy(en, dmg, { kx: fx, kz: fz, stun: 0.6 });
          EX.spawnDmgNum(en.x, en.y + en.def.height + 0.5, en.z, Math.round(dmg) + '!', 'crit');
        }
      }
      return true;
    }

    return false;
  };

  // ---- VFX＆回避＆コンボ＆ボス特殊攻撃＆HUDの毎フレーム更新 ----
  EX.updateCombatTick = function (dt) {
    const rt = IK.rt, p = IK.p, I = S.input;
    if (!rt || !p) return;

    // コンボタイマー減衰
    if (combo.timer > 0) {
      combo.timer -= dt;
      if (combo.timer <= 0) { combo.count = 0; combo.step = 0; }
    }
    if (dodge.cd > 0) dodge.cd -= dt;
    if (dodge.invuln > 0) dodge.invuln -= dt;

    // ［C］キーで高速回避ステップ
    if (I.pressed && I.pressed.KeyC && dodge.cd <= 0 && !rt.collapseT && !S.uiBlocking) {
      delete I.pressed.KeyC;
      if (p.stamina >= 15) {
        p.stamina -= 15; rt.staminaDelay = 0.5;
        let mx = 0, mz = 0;
        if (I.keys.KeyW) mz -= 1; if (I.keys.KeyS) mz += 1;
        if (I.keys.KeyA) mx -= 1; if (I.keys.KeyD) mx += 1;
        if (!mx && !mz) mz = -1;
        const ln = Math.hypot(mx, mz) || 1; mx /= ln; mz /= ln;
        const cy = Math.cos(p.yaw), sy = Math.sin(p.yaw);
        dodge.vx = (mx * cy + mz * sy) * 24;
        dodge.vz = (-mx * sy + mz * cy) * 24;
        dodge.t = 0.22; dodge.invuln = 0.38; dodge.cd = 0.75;
        snd('swing', { vol: 0.6 });
      }
    }
    if (dodge.t > 0) {
      dodge.t -= dt;
      p.x += dodge.vx * dt;
      p.z += dodge.vz * dt;
      const b = (D.EX_STAGES[rt.area] && D.EX_STAGES[rt.area].bound) || W.BOUND || 130;
      p.x = S.clamp(p.x, -b, b); p.z = S.clamp(p.z, -b, b);
    }

    // 3D VFX 更新（斬撃アーク・メテオ・雷柱・斬撃波・爆発リング）
    for (let i = fxList.length - 1; i >= 0; i--) {
      const f = fxList[i];
      f.life -= dt;
      if (f.kind === 'slash') {
        f.mesh.rotation.z += f.spin * dt;
        f.mesh.scale.setScalar(1 + (1 - f.life / f.max) * 0.45);
        f.mat.opacity = Math.max(0, (f.life / f.max) * 0.92);
      } else if (f.kind === 'pillar') {
        const k = f.life / f.max;
        f.mesh.scale.set(k * 1.4, 1, k * 1.4);
        f.mat.opacity = k;
      } else if (f.kind === 'ring') {
        const u = 1 - f.life / f.max;
        f.mesh.scale.setScalar(1 + u * (f.expand || 8));
        f.mat.opacity = Math.max(0, 1 - u);
      } else if (f.kind === 'wave') {
        f.mesh.position.x += f.vx * dt;
        f.mesh.position.y += f.vy * dt;
        f.mesh.position.z += f.vz * dt;
        f.mat.opacity = Math.min(1, f.life / 0.25);
        for (const en of rt.enemies) {
          if (en.dead || f.hitIds[en.id]) continue;
          if (Math.hypot(en.x - f.mesh.position.x, en.z - f.mesh.position.z) < 2.6 + en.def.radius) {
            f.hitIds[en.id] = 1;
            damageEnemy(en, f.dmg, { kx: f.vx * 0.15, kz: f.vz * 0.15 });
            EX.spawnDmgNum(en.x, en.y + en.def.height + 0.4, en.z, Math.round(f.dmg), 'magic');
          }
        }
      } else if (f.kind === 'meteor') {
        f.mesh.position.x += f.vx * dt;
        f.mesh.position.y += f.vy * dt;
        f.mesh.position.z += f.vz * dt;
        f.mesh.rotation.x += dt * 4; f.mesh.rotation.y += dt * 3;
        const gy = W.groundAt(f.mesh.position.x, f.mesh.position.z);
        if (f.mesh.position.y <= gy + 0.8) {
          f.life = 0;
          snd('die', { vol: 0.9 });
          rt.shake = Math.max(rt.shake || 0, 0.7);
          // 着弾衝撃波リング
          const rGeo = new THREE.RingGeometry(0.8, 2.2, 24);
          const rMat = new THREE.MeshBasicMaterial({ color: 0xff6a18, transparent: true, opacity: 0.95, side: THREE.DoubleSide });
          const rMesh = new THREE.Mesh(rGeo, rMat);
          rMesh.rotation.x = -Math.PI / 2;
          rMesh.position.set(f.mesh.position.x, gy + 0.2, f.mesh.position.z);
          IK.scene.add(rMesh);
          fxList.push({ mesh: rMesh, mat: rMat, geo: rGeo, kind: 'ring', life: 0.55, max: 0.55, expand: f.radius * 0.7 });
          for (const en of rt.enemies) {
            if (en.dead) continue;
            if (Math.hypot(en.x - f.mesh.position.x, en.z - f.mesh.position.z) < f.radius + en.def.radius) {
              damageEnemy(en, f.dmg, { stun: 0.8 });
              EX.spawnDmgNum(en.x, en.y + en.def.height + 0.5, en.z, Math.round(f.dmg) + '🔥', 'fire');
            }
          }
        }
      }
      if (f.life <= 0) {
        if (f.mesh.parent) f.mesh.parent.remove(f.mesh);
        if (f.geo) f.geo.dispose();
        if (f.mat) f.mat.dispose();
        fxList.splice(i, 1);
      }
    }

    // ボス特殊攻撃（衝撃波リング）
    for (const en of rt.enemies) {
      if (en.dead || !en.def.boss) continue;
      if (en.model && en.type === 'boss_dragon') {
        // 焔竜の翼アニメーション
        const wl = en.model.getObjectByName('WingL'), wr = en.model.getObjectByName('WingR');
        if (wl && wr) {
          const fl = Math.sin(rt.t * 5.2) * 0.45;
          wl.rotation.z = 0.25 + fl; wr.rotation.z = -0.25 - fl;
        }
      }
      if (en.model && en.type === 'boss_guardian') {
        const ring = en.model.getObjectByName('GuardRing');
        if (ring) ring.rotation.y += dt * 2.2;
      }
      if (en.model && en.type === 'boss_demon') {
        const halo = en.model.getObjectByName('DemonHalo');
        if (halo) halo.rotation.z += dt * 1.8;
      }
      en.exSpCd = (en.exSpCd == null ? 3.5 : en.exSpCd) - dt;
      const dist = Math.hypot(en.x - p.x, en.z - p.z);
      if (en.exSpCd <= 0 && dist < 24 && !(S.dev && S.dev.peaceful)) {
        en.exSpCd = en.def.specialCd || 4.2;
        const col = en.type === 'boss_dragon' ? 0xff4810 : en.type === 'boss_demon' ? 0xb84aff : 0x48d0ff;
        const rGeo = new THREE.RingGeometry(1.0, 2.0, 28);
        const rMat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
        const rMesh = new THREE.Mesh(rGeo, rMat);
        rMesh.rotation.x = -Math.PI / 2;
        rMesh.position.set(en.x, en.y + 0.35, en.z);
        IK.scene.add(rMesh);
        fxList.push({ mesh: rMesh, mat: rMat, geo: rGeo, kind: 'ring', life: 0.65, max: 0.65, expand: 7.5 });
        snd('flare', { vol: 0.7 });
        if (dist < 11 && p.y < en.y + 1.5 && IK.hurtPlayer) {
          IK.hurtPlayer(en.def.dmg * 0.75, en.def.name + 'の衝撃波');
        }
      }
    }

    updateDmgPopups(dt);
    updateExpansionHUD();
  };

  // ---- ボスHPバー・コンボ表示・ガード表示HUD ----
  function updateExpansionHUD() {
    if (typeof document === 'undefined') return;
    const rt = IK.rt;
    // ボスHPバー
    const bBar = document.getElementById('exBossBar');
    if (bBar && rt) {
      const boss = rt.enemies.find(e => !e.dead && e.def && e.def.boss);
      if (boss) {
        bBar.classList.add('on');
        const tEl = document.getElementById('exBossTitle');
        const nEl = document.getElementById('exBossName');
        const fEl = document.getElementById('exBossFill');
        const hEl = document.getElementById('exBossHp');
        if (tEl) tEl.textContent = boss.def.title || 'BOSS';
        if (nEl) nEl.textContent = boss.def.name;
        if (fEl) fEl.style.width = Math.max(0, Math.min(100, (boss.hp / boss.def.hp) * 100)).toFixed(1) + '%';
        if (hEl) hEl.textContent = Math.max(0, Math.ceil(boss.hp)) + ' / ' + boss.def.hp;
      } else {
        bBar.classList.remove('on');
      }
    }
    // コンボ表示
    const cEl = document.getElementById('exCombo');
    if (cEl) {
      if (combo.count >= 2) {
        cEl.classList.add('on');
        cEl.innerHTML = '<b>' + combo.count + '</b><span>HIT COMBO!</span>';
      } else {
        cEl.classList.remove('on');
      }
    }
    // ガード表示
    const gEl = document.getElementById('exGuardBadge');
    if (gEl) gEl.classList.toggle('on', !!guard.active);
  }

  // ---- 新敵＆ボス7種のカスタム3Dモデル生成フック ----
  const origMakeEnemy = IK.makeEnemyModel;
  IK.makeEnemyModel = function (type) {
    const g = new THREE.Group();
    g.userData.legs = [];
    const M = (c, o) => new THREE.MeshPhongMaterial(Object.assign({ color: c, flatShading: true }, o || {}));
    const add = (geo, mat, x, y, z, rx, ry, rz, name) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x || 0, y || 0, z || 0);
      if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
      if (name) m.name = name;
      g.add(m); return m;
    };

    if (type === 'golem') {
      const st = M(0x6b778a), core = M(0x52dcff, { emissive: 0x20a0ff, emissiveIntensity: 0.9 });
      add(new THREE.BoxGeometry(1.5, 1.4, 1.0), st, 0, 1.7, 0);
      add(new THREE.OctahedronGeometry(0.35, 0), core, 0, 1.7, 0.55);
      add(new THREE.BoxGeometry(0.7, 0.65, 0.7), st, 0, 2.7, 0);
      for (const sx of [-1.05, 1.05]) add(new THREE.BoxGeometry(0.55, 1.45, 0.55), st, sx, 1.5, 0);
      for (const sx of [-0.45, 0.45]) add(new THREE.BoxGeometry(0.5, 1.0, 0.55), st, sx, 0.5, 0);
      return g;
    }
    if (type === 'wisp') {
      const glow = M(0x70e8ff, { emissive: 0x38b8ff, emissiveIntensity: 1.0 });
      add(new THREE.OctahedronGeometry(0.55, 0), glow, 0, 0, 0);
      add(new THREE.TorusGeometry(0.85, 0.06, 6, 16), glow, 0, 0, 0, Math.PI / 2, 0, 0);
      return g;
    }
    if (type === 'boss_guardian') {
      const armor = M(0x4b6488, { shininess: 80 }), gold = M(0xe0b648, { shininess: 110 });
      const core = M(0x62f0ff, { emissive: 0x20c8ff, emissiveIntensity: 1.2 });
      add(new THREE.BoxGeometry(2.6, 2.4, 1.7), armor, 0, 2.9, 0);
      add(new THREE.OctahedronGeometry(0.72, 0), core, 0, 2.9, 0.92);
      add(new THREE.BoxGeometry(1.2, 1.1, 1.2), gold, 0, 4.7, 0);
      add(new THREE.TorusGeometry(2.8, 0.14, 8, 24), core, 0, 3.0, 0, Math.PI / 2, 0, 0, 'GuardRing');
      for (const sx of [-1.95, 1.95]) add(new THREE.BoxGeometry(0.95, 2.6, 0.95), armor, sx, 2.7, 0);
      for (const sx of [-0.8, 0.8]) add(new THREE.BoxGeometry(0.85, 1.8, 0.9), armor, sx, 0.9, 0);
      return g;
    }
    if (type === 'magma_slime') {
      const m = M(0xff5218, { emissive: 0xc82400, emissiveIntensity: 0.7 });
      const body = add(new THREE.DodecahedronGeometry(0.85, 1), m, 0, 0.75, 0);
      body.scale.set(1.15, 0.85, 1.15);
      add(new THREE.SphereGeometry(0.14, 6, 6), M(0xfff080, { emissive: 0xffe040, emissiveIntensity: 1.0 }), -0.32, 0.95, 0.72);
      add(new THREE.SphereGeometry(0.14, 6, 6), M(0xfff080, { emissive: 0xffe040, emissiveIntensity: 1.0 }), 0.32, 0.95, 0.72);
      return g;
    }
    if (type === 'flame_knight') {
      const dark = M(0x2d1a1c, { shininess: 90 }), fire = M(0xff5a14, { emissive: 0xff3800, emissiveIntensity: 1.0 });
      add(new THREE.BoxGeometry(1.0, 1.25, 0.65), dark, 0, 1.45, 0);
      add(new THREE.BoxGeometry(0.6, 0.65, 0.6), dark, 0, 2.4, 0);
      add(new THREE.BoxGeometry(0.45, 0.12, 0.1), fire, 0, 2.45, 0.32);
      add(new THREE.BoxGeometry(0.18, 1.9, 0.12), fire, 0.88, 1.65, 0.55, 0.45, 0, 0);
      for (const sx of [-0.3, 0.3]) add(new THREE.BoxGeometry(0.32, 0.85, 0.35), dark, sx, 0.42, 0);
      return g;
    }
    if (type === 'boss_dragon') {
      const scale = M(0xb82418, { shininess: 70 }), belly = M(0xe08040), fire = M(0xff9820, { emissive: 0xff4800, emissiveIntensity: 1.2 });
      // 胴体＋首＋頭部＋燃える顎
      add(new THREE.BoxGeometry(2.2, 1.7, 4.2), scale, 0, 2.3, 0);
      add(new THREE.BoxGeometry(1.4, 0.6, 3.6), belly, 0, 1.5, 0);
      add(new THREE.BoxGeometry(1.1, 1.4, 1.5), scale, 0, 3.3, 2.4, -0.3, 0, 0);
      add(new THREE.BoxGeometry(1.2, 0.9, 1.7), scale, 0, 3.9, 3.4);
      add(new THREE.BoxGeometry(0.9, 0.35, 1.2), fire, 0, 3.45, 3.6);
      // 尻尾
      add(new THREE.ConeGeometry(0.7, 4.2, 5), scale, 0, 1.8, -3.8, -Math.PI / 2.3, 0, 0);
      // 左右の巨大な翼（羽ばたく）
      const wl = new THREE.Group(); wl.name = 'WingL'; wl.position.set(-1.1, 2.9, 0.2);
      wl.add(new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.14, 2.3), scale)).position.set(-2.2, 0, 0);
      g.add(wl);
      const wr = new THREE.Group(); wr.name = 'WingR'; wr.position.set(1.1, 2.9, 0.2);
      wr.add(new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.14, 2.3), scale)).position.set(2.2, 0, 0);
      g.add(wr);
      return g;
    }
    if (type === 'boss_demon') {
      const robe = M(0x1f1238, { shininess: 80 }), neon = M(0xc858ff, { emissive: 0x9020ff, emissiveIntensity: 1.2 }), horn = M(0xf0c850);
      add(new THREE.ConeGeometry(1.4, 3.4, 8), robe, 0, 1.9, 0);
      add(new THREE.OctahedronGeometry(0.75, 0), robe, 0, 3.95, 0);
      add(new THREE.ConeGeometry(0.22, 1.0, 5), horn, -0.55, 4.75, 0, 0, 0, 0.45);
      add(new THREE.ConeGeometry(0.22, 1.0, 5), horn, 0.55, 4.75, 0, 0, 0, -0.45);
      add(new THREE.TorusGeometry(2.1, 0.12, 8, 28), neon, 0, 3.8, -0.7, 0, 0, 0, 'DemonHalo');
      add(new THREE.BoxGeometry(0.18, 2.8, 0.14), neon, -1.65, 2.6, 0.6, 0.3, 0, 0.25);
      add(new THREE.BoxGeometry(0.18, 2.8, 0.14), neon, 1.65, 2.6, 0.6, 0.3, 0, -0.25);
      return g;
    }
    return origMakeEnemy(type);
  };

  // ---- 攻撃・ダメージ・撃破報酬・ガードパリィの強化フック ----
  EX.onPlayerSwing = function () {
    const ik = K(), w = IK.weapon();
    combo.step = combo.timer > 0 ? (combo.step % 3) + 1 : 1;
    combo.timer = 1.6;
    if (w && w.kind === 'blade') {
      EX.spawnSlashArc(ik.weapon, combo.step);
      // 聖剣・アストラルカリバーは通常振りでも光の斬撃波が飛ぶ！
      if (w.wave) EX.castExtraSkill({ kind: 'ex_wave', power: w.dmg * 0.65 });
    }
    return combo.step === 3 ? { mult: 1.45, radius: w.range + 0.6 } : { mult: 1 + (combo.step - 1) * 0.12 };
  };

  EX.onEnemyDamaged = function (en, dmg, crit) {
    combo.count++;
    combo.timer = 2.6;
    const w = IK.weapon();
    if (w && w.burn && !en.dead) {
      en.hp -= dmg * 0.18;
      EX.spawnDmgNum(en.x, en.y + en.def.height + 0.6, en.z, Math.round(dmg) + '🔥', 'fire');
    } else {
      EX.spawnDmgNum(en.x, en.y + en.def.height + 0.4, en.z, crit ? Math.round(dmg) + ' CRIT!' : String(Math.round(dmg)), crit ? 'crit' : '');
    }
    if (w && w.drain) {
      const ik = K();
      ik.hp = Math.min(IK.maxHp(ik), ik.hp + dmg * w.drain);
    }
  };

  EX.onEnemyKilled = function (en) {
    if (en && en.def && en.def.boss) {
      const ik = K();
      ui('banner', en.def.name + ' 撃破！', '莫大な報酬を手に入れた！', true, 'BOSS DEFEATED');
      snd('upgrade');
      if (en.def.rewardWeapon && !ik.owned[en.def.rewardWeapon]) {
        ik.owned[en.def.rewardWeapon] = 1;
        const rw = D.WEAPONS[en.def.rewardWeapon];
        if (rw) ui('msg', 'ボス討伐報酬！ 伝説武器【' + rw.name + '】を獲得した（［Tab］冒険者カードから装備可能）！', 'good');
      }
    }
  };

  EX.filterIncomingDamage = function (dmg, cause) {
    const rt = IK.rt, p = IK.p;
    if (dodge.invuln > 0) {
      EX.spawnDmgNum(p.x, p.y + 1.4, p.z, 'DODGE!', 'magic');
      return 0;
    }
    if (guard.active) {
      const dtSince = (rt ? rt.t : 0) - guard.downAt;
      if (dtSince <= 0.30) {
        // ジャストパリィ成功！
        p.stamina = Math.min(S.STAMINA_MAX || 150, p.stamina + 35);
        snd('upgrade');
        ui('msg', '★ ジャストパリィ！ 攻撃を弾き返した！', 'good');
        EX.spawnDmgNum(p.x, p.y + 1.5, p.z, 'JUST PARRY!', 'crit');
        // 周囲の敵をスタン
        for (const en of rt.enemies) {
          if (!en.dead && Math.hypot(en.x - p.x, en.z - p.z) < 5.5) en.stunT = Math.max(en.stunT, 1.8);
        }
        return 0;
      }
      // 通常ガード（75%カット）
      snd('hit', { vol: 0.5 });
      return dmg * 0.25;
    }
    return dmg;
  };
})(SKY);
