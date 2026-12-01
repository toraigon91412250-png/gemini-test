/* ==== 83_isekai_konosuba_events.js ====
 * ソロ『このすば』名物2大ボスイベント：
 *  1) 首なし騎士・デュラハンの夜襲イベント（毎晩町の南門外へ襲来・水弱点・黒炎斬撃・デスカウント）
 *  2) 超巨大移動要塞・デストロイヤー戦（4脚歩行アニメ・4部位パーツ破壊・レーザー砲撃・炉心大爆発）
 */
(function (S) {
  const { D, IK, K, W, rand, snd, ui } = S._ikm;
  if (!D || !IK) return;

  const EX = IK.ex = IK.ex || {};

  // ---- カスタム3Dモデル拡張（デュラハン & デストロイヤー） ----
  const prevMakeEnemy = IK.makeEnemyModel;
  IK.makeEnemyModel = function (type) {
    if (type === 'boss_dullahan') {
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

      const darkPlate = M(0x1f1d28, { shininess: 95 });
      const trim = M(0x7c7490, { shininess: 110 });
      const curse = M(0x9a3aff, { emissive: 0x7a18ff, emissiveIntensity: 1.25 });
      const cape = M(0x3a1028);

      // 胴体・肩鎧・マント
      add(new THREE.BoxGeometry(1.4, 1.5, 0.85), darkPlate, 0, 2.0, 0);
      add(new THREE.BoxGeometry(1.75, 0.35, 0.95), trim, 0, 2.75, 0);
      // 首元の紫炎（首が無い！）
      add(new THREE.ConeGeometry(0.28, 0.65, 6), curse, 0, 3.15, 0, 0, 0, 0, 'NeckFlame');
      // 巨大な肩当て＋トゲ
      for (const sx of [-1.05, 1.05]) {
        add(new THREE.BoxGeometry(0.65, 0.65, 0.9), darkPlate, sx, 2.7, 0);
        add(new THREE.ConeGeometry(0.18, 0.65, 4), trim, sx * 1.15, 3.15, 0, 0, 0, sx < 0 ? 0.45 : -0.45);
      }
      // 背中マント
      add(new THREE.BoxGeometry(1.5, 2.1, 0.12), cape, 0, 1.75, -0.55, 0.16, 0, 0);
      // 左腕に抱えた自分の兜（赤い目が光る！）
      const headGrp = new THREE.Group(); headGrp.name = 'HeldHead'; headGrp.position.set(-1.1, 1.85, 0.55);
      headGrp.add(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.66, 0.66), darkPlate));
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.12), M(0xff2848, { emissive: 0xff1030, emissiveIntensity: 1.4 }));
      visor.position.set(0, 0.05, 0.32); headGrp.add(visor);
      g.add(headGrp);
      // 右手の漆黒の大剣（紫炎の刃）
      const sw = new THREE.Group(); sw.name = 'DullahanSword'; sw.position.set(1.15, 1.9, 0.35);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.6, 0.09), M(0x282436, { shininess: 120 }));
      blade.position.set(0, 1.15, 0.5); blade.rotation.x = 0.65; sw.add(blade);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.5, 0.12), curse);
      edge.position.set(0, 1.15, 0.5); edge.rotation.x = 0.65; sw.add(edge);
      g.add(sw);
      // 足
      for (const sx of [-0.42, 0.42]) {
        const leg = add(new THREE.BoxGeometry(0.45, 1.25, 0.5), darkPlate, sx, 0.62, 0);
        g.userData.legs.push(leg);
      }
      // 足元の呪炎魔法陣
      add(new THREE.RingGeometry(1.4, 1.75, 24), new THREE.MeshBasicMaterial({ color: 0xa040ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide }), 0, 0.08, 0, -Math.PI / 2, 0, 0, 'DullahanRing');
      return g;
    }

    if (type === 'boss_destroyer') {
      const g = new THREE.Group();
      g.userData.legs = [];
      const M = (c, o) => new THREE.MeshPhongMaterial(Object.assign({ color: c, flatShading: true }, o || {}));
      const add = (parent, geo, mat, x, y, z, rx, ry, rz, name) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x || 0, y || 0, z || 0);
        if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
        if (name) m.name = name;
        parent.add(m); return m;
      };

      const hullMat = M(0x3a404c, { shininess: 65 });
      const darkSteel = M(0x22262e, { shininess: 85 });
      const brass = M(0xc49a42, { shininess: 100 });
      const coreGlow = M(0x52f2ff, { emissive: 0x18c8ff, emissiveIntensity: 1.4 });
      const barrierGlow = new THREE.MeshBasicMaterial({ color: 0x48d8ff, transparent: true, opacity: 0.24, wireframe: true });

      // 巨大メイン要塞ボディ（高さ6〜13m）
      const body = new THREE.Group(); body.name = 'DestroyerBody';
      add(body, new THREE.BoxGeometry(10.5, 5.2, 11.5), hullMat, 0, 7.6, 0);
      add(body, new THREE.CylinderGeometry(3.8, 5.2, 3.2, 8), darkSteel, 0, 11.4, -0.5);
      // 正面の巨大モノアイ装甲スリット
      add(body, new THREE.BoxGeometry(6.4, 1.1, 0.5), brass, 0, 7.8, 5.85);
      add(body, new THREE.BoxGeometry(5.6, 0.55, 0.6), M(0xff4220, { emissive: 0xff2800, emissiveIntensity: 1.3 }), 0, 7.8, 5.95);
      // 冠状のコロナタイト炉心（上部に輝く巨大クリスタル）
      add(body, new THREE.OctahedronGeometry(2.1, 0), coreGlow, 0, 14.3, -0.5, 0, 0, 0, 'DestroyerCore');
      g.add(body);

      // 破壊可能パーツ1 & 2: 左右の巨大歩行脚（各2本組）
      for (const side of [-1, 1]) {
        const legGrp = new THREE.Group();
        legGrp.name = side < 0 ? 'Part_LegL' : 'Part_LegR';
        for (const zOff of [-3.4, 3.4]) {
          add(legGrp, new THREE.BoxGeometry(2.2, 5.5, 2.2), darkSteel, side * 6.4, 3.6, zOff, 0, 0, side * -0.22);
          add(legGrp, new THREE.BoxGeometry(2.8, 1.8, 2.8), brass, side * 7.2, 0.9, zOff);
        }
        g.add(legGrp);
      }

      // 破壊可能パーツ3: レーザー砲塔（左右上部タレット）
      const turGrp = new THREE.Group(); turGrp.name = 'Part_Turrets';
      for (const side of [-1, 1]) {
        add(turGrp, new THREE.BoxGeometry(2.4, 1.8, 2.6), brass, side * 4.4, 11.0, 2.2);
        add(turGrp, new THREE.CylinderGeometry(0.45, 0.55, 4.2, 8), darkSteel, side * 4.4, 11.0, 4.8, Math.PI / 2, 0, 0);
        add(turGrp, new THREE.SphereGeometry(0.55, 8, 8), M(0xff5220, { emissive: 0xff3000, emissiveIntensity: 1.4 }), side * 4.4, 11.0, 6.9);
      }
      g.add(turGrp);

      // 破壊可能パーツ4: 前面障壁ジェネレーター＋半透明ワイヤーフレームバリア
      const barGrp = new THREE.Group(); barGrp.name = 'Part_Barrier';
      add(barGrp, new THREE.OctahedronGeometry(1.6, 0), coreGlow, 0, 5.0, 6.4);
      add(barGrp, new THREE.SphereGeometry(9.6, 16, 12), barrierGlow, 0, 7.6, 0);
      g.add(barGrp);

      return g;
    }
    return prevMakeEnemy(type);
  };

  // ---- パーツ状態の初期化 & 部位破壊ロジック ----
  function ensureDestroyerParts(en) {
    if (!en.parts) {
      en.parts = {
        legL: { name: '左脚ユニット', hp: 520, max: 520, broken: false, node: 'Part_LegL' },
        legR: { name: '右脚ユニット', hp: 520, max: 520, broken: false, node: 'Part_LegR' },
        turrets: { name: 'レーザー砲塔', hp: 480, max: 480, broken: false, node: 'Part_Turrets' },
        barrier: { name: '障壁コア', hp: 560, max: 560, broken: false, node: 'Part_Barrier' }
      };
    }
    return en.parts;
  }

  function applyDestroyerPartDamage(en, dmg) {
    const parts = ensureDestroyerParts(en);
    const p = IK.p;
    // まだ残っているパーツのうち、プレイヤーの向き/位置に応じてターゲット決定
    const alive = Object.values(parts).filter(pt => !pt.broken);
    if (!alive.length) return dmg * 1.45; // 全パーツ破壊後は露出ボーナス1.45倍！

    // 障壁コアが生きている間はまず障壁 or 左右脚を狙いやすくする
    let target = parts.barrier;
    if (target.broken) {
      const relX = p.x - en.x;
      if (!parts.legL.broken && relX < -1.5) target = parts.legL;
      else if (!parts.legR.broken && relX > 1.5) target = parts.legR;
      else target = alive[0];
    }

    target.hp -= dmg;
    if (target.hp <= 0 && !target.broken) {
      target.broken = true;
      snd('die', { vol: 0.9 });
      if (IK.rt) IK.rt.shake = Math.max(IK.rt.shake || 0, 0.85);
      if (en.model) {
        const obj = en.model.getObjectByName(target.node);
        if (obj) obj.visible = false;
      }
      ui('banner', '部位破壊！ ' + target.name, target === parts.barrier ? '障壁が消滅し本体へのダメージが通りやすくなった！' : target === parts.turrets ? 'レーザー砲撃が停止した！' : '移動速度が大きく低下した！', true, 'PART BREAK');
      EX.spawnDmgNum(en.x, en.y + 8, en.z, target.name + ' 破壊!', 'crit');
    }

    // 障壁がある間は本体ダメージ少し軽減（ただし爆裂・奥義・聖剣は貫通！）
    const w = IK.weapon();
    const pierce = w && (w.wave || w.burn);
    return (!parts.barrier.broken && !pierce) ? dmg * 0.55 : dmg;
  }

  // ---- ダメージ・水弱点・部位破壊フックをラップ ----
  const prevDamaged = EX.onEnemyDamaged;
  EX.onEnemyDamaged = function (en, dmg, crit) {
    if (en && en.type === 'boss_destroyer' && !en.dead) {
      const actual = applyDestroyerPartDamage(en, dmg);
      // 軽減/ボーナス分の差分を補正
      en.hp += (dmg - actual);
    }
    if (en && en.type === 'boss_dullahan' && !en.dead && en.slowT > 0) {
      // 水魔法（slowTが付与される）でアンデッド特効追加ダメージ＆怯み
      const bonus = dmg * 0.65;
      en.hp -= bonus;
      en.stunT = Math.max(en.stunT, 1.0);
      EX.spawnDmgNum(en.x, en.y + 4.2, en.z, '水弱点 +' + Math.round(bonus) + '!', 'magic');
    }
    if (prevDamaged) prevDamaged(en, dmg, crit);
  };

  // ---- 夜襲トリガー＆ボス独自アニメ＆レーザー砲撃 ----
  let nightDullahanDay = -1;
  const prevStageTick = EX.updateStageTick;
  EX.updateStageTick = function (dt) {
    if (prevStageTick) prevStageTick(dt);
    const rt = IK.rt, p = IK.p, st = S.state;
    if (!rt || !p || !st) return;

    // 毎晩19:30〜翌5:00、町の南門外（x: 0, z: 108）に首なし騎士デュラハンが自動出現！
    if (rt.area === 'town' && IK.isNight && IK.isNight() && nightDullahanDay !== st.day) {
      const already = rt.enemies.some(e => !e.dead && e.type === 'boss_dullahan');
      if (!already) {
        nightDullahanDay = st.day;
        EX.summonBossEvent('dullahan', true);
      }
    }

    // デュラハン & デストロイヤーの毎フレーム演出と特殊攻撃
    for (const en of rt.enemies) {
      if (en.dead) continue;
      if (en.type === 'boss_dullahan') {
        if (en.model) {
          const ring = en.model.getObjectByName('DullahanRing');
          if (ring) ring.rotation.z += dt * 1.8;
          const flame = en.model.getObjectByName('NeckFlame');
          if (flame) flame.scale.y = 0.85 + Math.sin(rt.t * 9) * 0.25;
        }
        // 夜が明けたら朝日を浴びて撤退
        if (rt.area === 'town' && IK.isNight && !IK.isNight() && !en.devSummoned) {
          en.dead = true; en.deadT = 0.8;
          ui('msg', '朝日を浴びて、首なし騎士デュラハンは闇に退いていった…', 'warn');
        }
      }

      if (en.type === 'boss_destroyer') {
        const parts = ensureDestroyerParts(en);
        const legBreaks = (parts.legL.broken ? 1 : 0) + (parts.legR.broken ? 1 : 0);
        // 歩行揺れ＋脚壊れによる減速・傾き
        if (en.model) {
          const core = en.model.getObjectByName('DestroyerCore');
          if (core) core.rotation.y += dt * 1.8;
          const lLeg = en.model.getObjectByName('Part_LegL');
          const rLeg = en.model.getObjectByName('Part_LegR');
          if (lLeg && !parts.legL.broken) lLeg.position.y = Math.max(0, Math.sin(rt.t * 3.2) * 0.65);
          if (rLeg && !parts.legR.broken) rLeg.position.y = Math.max(0, Math.sin(rt.t * 3.2 + Math.PI) * 0.65);
          en.model.rotation.z = parts.legL.broken && !parts.legR.broken ? 0.14 : parts.legR.broken && !parts.legL.broken ? -0.14 : 0;
        }
        // 両脚破壊なら移動停止、片脚なら半減
        if (legBreaks >= 2) { en.stunT = Math.max(en.stunT, 0.2); }
        else if (legBreaks === 1) { en.slowT = Math.max(en.slowT, 0.3); }

        // タレットが生きている間は定期的に赤いレーザー砲撃！
        if (!parts.turrets.broken && !(S.dev && S.dev.peaceful)) {
          en.laserCd = (en.laserCd == null ? 3.2 : en.laserCd) - dt;
          const dist = Math.hypot(en.x - p.x, en.z - p.z);
          if (en.laserCd <= 0 && dist < 85) {
            en.laserCd = 3.6;
            snd('zap', { vol: 0.8 });
            const dx = p.x - en.x, dz = p.z - en.z, len = Math.hypot(dx, dz) || 1;
            const geo = new THREE.CylinderGeometry(0.28, 0.28, Math.min(len, 65), 6);
            const mat = new THREE.MeshBasicMaterial({ color: 0xff3b18, transparent: true, opacity: 0.92 });
            const beam = new THREE.Mesh(geo, mat);
            beam.position.set(en.x + dx * 0.5, en.y + 8.5, en.z + dz * 0.5);
            beam.rotation.order = 'YXZ';
            beam.rotation.y = Math.atan2(dx, dz);
            beam.rotation.x = Math.PI / 2 + 0.12;
            IK.scene.add(beam);
            EX.vfx.push({ mesh: beam, mat, geo, kind: 'pillar', life: 0.36, max: 0.36 });
            if (dist < 42 && rand() < 0.65 && IK.hurtPlayer) {
              IK.hurtPlayer(28, 'デストロイヤーのレーザー砲撃');
            }
          }
        }
      }
    }
  };

  // ---- 召喚API（自動夜襲・開発ツール共通） ----
  EX.summonBossEvent = function (which, silentNight) {
    const rt = IK.rt, p = IK.p;
    if (!rt || rt.area === 'heaven') return '天界では呼び出せない';
    if (which === 'dullahan') {
      const sx = silentNight ? 0 : p.x - Math.sin(p.yaw) * 22;
      const sz = silentNight ? 108 : p.z - Math.cos(p.yaw) * 22;
      const en = IK.spawnEnemy('boss_dullahan', sx, sz, 'event_dullahan');
      en.devSummoned = !silentNight;
      en.state = 'chase'; en.alert = 99;
      ui('banner', '漆黒の首なし騎士・デュラハン 襲来！', '「毎日毎日爆裂魔法を撃ち込みおって！ 表に出ろ！！」', true, '魔王軍幹部');
      snd('growl', { vol: 0.9 });
      return null;
    }
    if (which === 'destroyer') {
      const sx = rt.area === 'town' ? 0 : p.x - Math.sin(p.yaw) * 42;
      const sz = rt.area === 'town' ? 165 : p.z - Math.cos(p.yaw) * 42;
      const en = IK.spawnEnemy('boss_destroyer', sx, sz, 'event_destroyer');
      en.state = 'chase'; en.alert = 99;
      ensureDestroyerParts(en);
      ui('banner', '超巨大移動要塞・デストロイヤー 接近中！', '左右の脚・砲塔・障壁コアを部位破壊して撃破せよ！', true, '超緊急警報');
      rt.shake = Math.max(rt.shake || 0, 1.0);
      snd('crash', { vol: 0.9 });
      return null;
    }
    return '不明なイベント';
  };
})(SKY);
