/* ==== 68b_sword_models.js ====
 * 異世界単体版：剣の3Dモデリング（shortsword / dagger / longsword / greatsword / mithril）
 * ダイヤモンド断面・鎬（しのぎ）・樋（ひ／フラー）・鍔・革巻き柄・柄頭・ミスリル発光ルーン
 */
(function (S) {
  function makeDiamondBladeGeo(THREE, opts) {
    // Y軸方向に伸びる両刃の剣身（ダイヤモンド断面＋テーパー＋切っ先）
    const len = opts.len || 0.65;
    const baseW = opts.baseW || 0.048;
    const tipStart = opts.tipStart || 0.76; // 切っ先が始まる割合
    const thick = opts.thick || 0.016;
    const segs = opts.segs || 8;
    const widen = opts.widen || 0; // わずかな反り・膨らみ（リーフブレード等）

    // 断面リング: 4頂点 [右刃, 表鎬, 左刃, 裏鎬]
    const rings = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const y = t * len;
      let w, th;
      if (t <= tipStart) {
        const u = t / tipStart;
        const leaf = widen ? Math.sin(u * Math.PI) * widen : 0;
        w = baseW * (1 - u * 0.16) + leaf;
        th = thick * (1 - u * 0.25);
      } else {
        const u = (t - tipStart) / (1 - tipStart);
        const taper = Math.pow(1 - u, 1.35);
        w = baseW * 0.84 * taper;
        th = thick * 0.75 * taper;
      }
      rings.push([
        [w, y, 0],
        [0, y, th],
        [-w, y, 0],
        [0, y, -th]
      ]);
    }

    const pos = [];
    const pushTri = (a, b, c) => {
      pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    };

    for (let i = 0; i < segs; i++) {
      const r0 = rings[i], r1 = rings[i + 1];
      for (let k = 0; k < 4; k++) {
        const kn = (k + 1) % 4;
        if (i === segs - 1) {
          // 切っ先は1点に収束
          pushTri(r0[k], r1[0], r0[kn]);
        } else {
          pushTri(r0[k], r1[k], r1[kn]);
          pushTri(r0[k], r1[kn], r0[kn]);
        }
      }
    }
    // 根元の底面を閉じる
    const b0 = rings[0];
    pushTri(b0[0], b0[2], b0[1]);
    pushTri(b0[0], b0[3], b0[2]);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    return geo;
  }

  function createSwordModel(THREE, wid) {
    const group = new THREE.Group();
    group.name = 'SwordModel_' + wid;

    const geos = [];
    const mats = [];
    const trackGeo = g => { geos.push(g); return g; };
    const trackMat = m => { mats.push(m); return m; };
    const addMesh = (geo, mat, x, y, z, rx, ry, rz, sx, sy, sz) => {
      const m = new THREE.Mesh(trackGeo(geo), mat);
      m.position.set(x || 0, y || 0, z || 0);
      if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
      if (sx != null) m.scale.set(sx, sy != null ? sy : sx, sz != null ? sz : sx);
      group.add(m);
      return m;
    };

    // 武器ごとのスペックと配色
    const SPEC = {
      shortsword: {
        bladeLen: 0.56, baseW: 0.044, thick: 0.015, tipStart: 0.74, widen: 0.004,
        bladeCol: 0xd8dee6, bladeSpec: 0xffffff, fullerCol: 0x5c6674,
        guardCol: 0xd4a446, guardW: 0.19, gripLen: 0.16, gripCol: 0x5c361e,
        pommelCol: 0xc9963b, accentCol: 0x3b82f6, style: 'short'
      },
      dagger: {
        bladeLen: 0.36, baseW: 0.032, thick: 0.011, tipStart: 0.66, widen: 0.006,
        bladeCol: 0xc2cbd6, bladeSpec: 0xeaf2ff, fullerCol: 0x3a404a,
        guardCol: 0x525864, guardW: 0.13, gripLen: 0.13, gripCol: 0x2a2428,
        pommelCol: 0x5e6573, accentCol: 0xd93848, style: 'dagger'
      },
      longsword: {
        bladeLen: 0.78, baseW: 0.045, thick: 0.016, tipStart: 0.78, widen: 0,
        bladeCol: 0xe6ecf4, bladeSpec: 0xffffff, fullerCol: 0x627082,
        guardCol: 0xc8ccd4, guardW: 0.25, gripLen: 0.20, gripCol: 0x243452,
        pommelCol: 0xd4a848, accentCol: 0xe0b64e, style: 'long'
      },
      greatsword: {
        bladeLen: 1.02, baseW: 0.082, thick: 0.023, tipStart: 0.76, widen: -0.005,
        bladeCol: 0xcfd6de, bladeSpec: 0xffffff, fullerCol: 0x464e5a,
        guardCol: 0x4b4f59, guardW: 0.34, gripLen: 0.26, gripCol: 0x4a241b,
        pommelCol: 0xc9963b, accentCol: 0xdc3c3c, style: 'great'
      },
      mithril: {
        bladeLen: 0.84, baseW: 0.052, thick: 0.017, tipStart: 0.76, widen: 0.005,
        bladeCol: 0xd8f4ff, bladeSpec: 0xffffff, fullerCol: 0x42c8ff,
        guardCol: 0xe4eef8, guardW: 0.27, gripLen: 0.20, gripCol: 0x1d3b66,
        pommelCol: 0xd8e8f8, accentCol: 0x5ee6ff, style: 'mithril', glowBase: 0.45
      }
    };
    const sp = SPEC[wid] || SPEC.shortsword;

    const bladeMat = trackMat(new THREE.MeshPhongMaterial({
      color: sp.bladeCol,
      specular: sp.bladeSpec,
      shininess: sp.style === 'mithril' ? 140 : 95,
      emissive: sp.style === 'mithril' ? 0x104a68 : 0x090b0f,
      emissiveIntensity: sp.style === 'mithril' ? 0.55 : 0.2,
      flatShading: true
    }));
    const fullerMat = trackMat(new THREE.MeshPhongMaterial({
      color: sp.fullerCol,
      specular: 0x90a8c0,
      shininess: 60,
      emissive: sp.style === 'mithril' ? 0x38d0ff : 0x000000,
      emissiveIntensity: sp.style === 'mithril' ? 0.85 : 0,
      flatShading: true
    }));
    const guardMat = trackMat(new THREE.MeshPhongMaterial({
      color: sp.guardCol,
      specular: 0xfff0d0,
      shininess: 85,
      flatShading: true
    }));
    const goldMat = trackMat(new THREE.MeshPhongMaterial({
      color: 0xe2b652,
      specular: 0xfff6cc,
      shininess: 100,
      flatShading: true
    }));
    const gripMat = trackMat(new THREE.MeshLambertMaterial({
      color: sp.gripCol,
      flatShading: true
    }));
    const pommelMat = trackMat(new THREE.MeshPhongMaterial({
      color: sp.pommelCol,
      specular: 0xffffff,
      shininess: 85,
      flatShading: true
    }));
    const gemMat = trackMat(new THREE.MeshPhongMaterial({
      color: sp.accentCol,
      emissive: sp.accentCol,
      emissiveIntensity: sp.glowBase || 0.25,
      specular: 0xffffff,
      shininess: 120,
      flatShading: true
    }));

    const guardY = 0.13;

    // ---- 1. 剣身（ダイヤモンド断面＋切っ先） ----
    const bladeGeo = makeDiamondBladeGeo(THREE, {
      len: sp.bladeLen,
      baseW: sp.baseW,
      thick: sp.thick,
      tipStart: sp.tipStart,
      widen: sp.widen,
      segs: sp.style === 'dagger' ? 6 : 8
    });
    const bladeMesh = addMesh(bladeGeo, bladeMat, 0, guardY + 0.012, 0);

    // 樋（フラー／中央の溝またはミスリルルーンライン）
    const fullerLen = sp.bladeLen * (sp.style === 'great' ? 0.62 : 0.56);
    const fullerW = sp.baseW * (sp.style === 'mithril' ? 0.22 : 0.26);
    addMesh(
      new THREE.BoxGeometry(fullerW, fullerLen, sp.thick * (sp.style === 'mithril' ? 2.15 : 1.92)),
      fullerMat,
      0,
      guardY + 0.03 + fullerLen * 0.5,
      0
    );

    // 大剣だけの追加ディテール：リカッソ（根元の補強＆切り欠き歯）
    if (sp.style === 'great') {
      addMesh(new THREE.BoxGeometry(sp.baseW * 2.1, 0.11, sp.thick * 1.65), guardMat, 0, guardY + 0.065, 0);
      addMesh(new THREE.BoxGeometry(sp.baseW * 2.35, 0.022, sp.thick * 1.75), goldMat, 0, guardY + 0.125, 0);
      // 剣身の側面スパイク
      addMesh(new THREE.ConeGeometry(0.024, 0.06, 4), guardMat, sp.baseW * 1.05, guardY + 0.18, 0, 0, 0, -Math.PI / 2.2);
      addMesh(new THREE.ConeGeometry(0.024, 0.06, 4), guardMat, -sp.baseW * 1.05, guardY + 0.18, 0, 0, 0, Math.PI / 2.2);
    }

    // ミスリルの剣だけの追加ディテール：刃の根元の翼装飾＆ルーン節
    const glowMeshes = [];
    if (sp.style === 'mithril') {
      for (let i = 0; i < 3; i++) {
        const ry = guardY + 0.12 + i * 0.14;
        const r = addMesh(new THREE.OctahedronGeometry(0.014, 0), gemMat, 0, ry, 0, 0, 0, 0, 0.9, 1.8, 1.35);
        glowMeshes.push(r);
      }
      // 刃元を包む聖銀のウイング
      addMesh(new THREE.ConeGeometry(0.026, 0.12, 4), guardMat, sp.baseW * 1.15, guardY + 0.08, 0, 0, 0, -0.35);
      addMesh(new THREE.ConeGeometry(0.026, 0.12, 4), guardMat, -sp.baseW * 1.15, guardY + 0.08, 0, 0, 0, 0.35);
    }

    // ---- 2. 鍔（クロスガード） ----
    // 中央の台座ブロック
    const coreH = sp.style === 'great' ? 0.046 : 0.034;
    const coreD = sp.style === 'great' ? 0.048 : 0.036;
    addMesh(new THREE.BoxGeometry(sp.baseW * 2.2, coreH, coreD), guardMat, 0, guardY, 0);

    // 左右の鍔アーム（角度をつけて剣先側へ少し反らせる）
    const armLen = sp.guardW * 0.5;
    const tilt = sp.style === 'dagger' ? -0.25 : sp.style === 'mithril' ? 0.36 : sp.style === 'great' ? 0.24 : 0.16;
    const armH = sp.style === 'great' ? 0.032 : 0.022;
    const armD = sp.style === 'great' ? 0.034 : 0.024;
    addMesh(new THREE.BoxGeometry(armLen, armH, armD), guardMat, armLen * 0.48, guardY + Math.sin(tilt) * armLen * 0.32, 0, 0, 0, tilt);
    addMesh(new THREE.BoxGeometry(armLen, armH, armD), guardMat, -armLen * 0.48, guardY + Math.sin(tilt) * armLen * 0.32, 0, 0, 0, -tilt);

    // 鍔の両端の飾り（先端コーン／丸玉）
    const tipX = armLen * 0.96;
    const tipY = guardY + Math.sin(tilt) * armLen * 0.65;
    if (sp.style === 'long' || sp.style === 'short') {
      addMesh(new THREE.OctahedronGeometry(0.022, 0), goldMat, tipX, tipY, 0);
      addMesh(new THREE.OctahedronGeometry(0.022, 0), goldMat, -tipX, tipY, 0);
    } else if (sp.style === 'great' || sp.style === 'mithril') {
      addMesh(new THREE.ConeGeometry(0.022, 0.06, 4), sp.style === 'mithril' ? goldMat : guardMat, tipX + 0.015, tipY + 0.015, 0, 0, 0, -Math.PI / 2 + tilt);
      addMesh(new THREE.ConeGeometry(0.022, 0.06, 4), sp.style === 'mithril' ? goldMat : guardMat, -tipX - 0.015, tipY + 0.015, 0, 0, 0, Math.PI / 2 - tilt);
    }

    // 鍔中央の宝石／メダリオン（表裏）
    const gemR = sp.style === 'great' ? 0.022 : sp.style === 'mithril' ? 0.02 : 0.014;
    const gemMesh = addMesh(new THREE.OctahedronGeometry(gemR, 0), gemMat, 0, guardY, coreD * 0.48, 0, 0, 0, 0.9, 1.15, 0.65);
    addMesh(new THREE.OctahedronGeometry(gemR, 0), gemMat, 0, guardY, -coreD * 0.48, 0, 0, 0, 0.9, 1.15, 0.65);
    glowMeshes.push(gemMesh);

    // ---- 3. 柄（革巻きグリップ＋金属リング） ----
    const gripTop = guardY - coreH * 0.5;
    const gripBot = gripTop - sp.gripLen;
    const gripRTop = sp.style === 'great' ? 0.022 : 0.017;
    const gripRBot = sp.style === 'great' ? 0.019 : 0.015;
    addMesh(new THREE.CylinderGeometry(gripRTop, gripRBot, sp.gripLen, 8), gripMat, 0, (gripTop + gripBot) * 0.5, 0, 0, 0, 0, 1.15, 1, 0.85);

    // 革巻きのリブリング（握り感を出す）
    const ringsN = sp.style === 'great' ? 5 : 3;
    for (let i = 1; i <= ringsN; i++) {
      const ry = gripBot + (sp.gripLen * i) / (ringsN + 1);
      addMesh(new THREE.TorusGeometry(gripRTop * 1.02, 0.004, 5, 10), i === Math.ceil(ringsN / 2) ? goldMat : pommelMat, 0, ry, 0, Math.PI / 2, 0, 0);
    }

    // ---- 4. 柄頭（ポンメル） ----
    const pomR = sp.style === 'great' ? 0.032 : 0.024;
    addMesh(new THREE.OctahedronGeometry(pomR, 0), pommelMat, 0, gripBot - pomR * 0.65, 0, 0, 0, 0, 1, 1.15, 0.9);
    if (sp.style === 'mithril') {
      const pg = addMesh(new THREE.OctahedronGeometry(0.016, 0), gemMat, 0, gripBot - pomR * 1.3, 0);
      glowMeshes.push(pg);
    }


    // ---- 4.5. 剣を握る右手・ガントレット手甲・前腕（画面右下から伸びる一人称グリップ） ----
    const handGroup = new THREE.Group();
    handGroup.name = 'SwordRightHand';
    const gloveMat = trackMat(new THREE.MeshLambertMaterial({ color: 0x4b3426, flatShading: true }));
    const gloveDark = trackMat(new THREE.MeshLambertMaterial({ color: 0x35241a, flatShading: true }));
    const bracerMat = trackMat(new THREE.MeshPhongMaterial({ color: 0x6b472c, specular: 0x9a7858, shininess: 35, flatShading: true }));
    const sleeveMat = trackMat(new THREE.MeshLambertMaterial({ color: 0x2c3748, flatShading: true }));

    const addHandMesh = (geo, mat, x, y, z, rx, ry, rz) => {
      const m = new THREE.Mesh(trackGeo(geo), mat);
      m.position.set(x || 0, y || 0, z || 0);
      if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
      handGroup.add(m);
      return m;
    };

    const gripMidY = (gripTop + gripBot) * 0.5 + 0.01;
    const hr = gripRTop;

    // 手のひら・手の甲（柄の右側〜裏側を包み込む）
    addHandMesh(new THREE.BoxGeometry(0.056, 0.088, 0.068), gloveMat, hr + 0.022, gripMidY, -0.004, 0, 0, -0.08);
    // 手甲の革プロテクター＋真鍮スタッド
    addHandMesh(new THREE.BoxGeometry(0.018, 0.064, 0.052), bracerMat, hr + 0.048, gripMidY + 0.004, -0.004, 0, 0, -0.08);
    addHandMesh(new THREE.BoxGeometry(0.012, 0.014, 0.056), goldMat, hr + 0.052, gripMidY + 0.026, -0.004, 0, 0, -0.08);

    // 4本の指（柄の正面〜左側をギュッと巻き込んで握る）
    for (let i = 0; i < 4; i++) {
      const fy = gripMidY + 0.032 - i * 0.022;
      // 第一・第二関節（正面側）
      addHandMesh(new THREE.BoxGeometry(0.054, 0.018, 0.022), i % 2 ? gloveDark : gloveMat, 0.002, fy, hr + 0.018, 0, -0.14, 0.05);
      // 指先（左側に回り込む）
      addHandMesh(new THREE.BoxGeometry(0.020, 0.017, 0.032), gloveDark, -hr - 0.012, fy, 0.004, 0, 0.1, 0);
    }
    // 親指（鍔のすぐ下で柄を上から押さえる）
    addHandMesh(new THREE.BoxGeometry(0.056, 0.020, 0.024), gloveMat, 0.012, gripMidY + 0.036, -hr - 0.016, 0.18, 0.25, -0.22);

    // 手首の革リストガード（ブレーサー）＆前腕（画面右下奥へ伸びる）
    addHandMesh(new THREE.CylinderGeometry(0.042, 0.048, 0.11, 8), bracerMat, hr + 0.072, gripMidY - 0.075, -0.018, 0.18, 0, 0.68);
    addHandMesh(new THREE.TorusGeometry(0.044, 0.006, 5, 10), goldMat, hr + 0.052, gripMidY - 0.045, -0.012, Math.PI / 2 + 0.18, 0.68, 0);
    addHandMesh(new THREE.CylinderGeometry(0.050, 0.058, 0.30, 8), sleeveMat, hr + 0.195, gripMidY - 0.205, -0.055, 0.18, 0, 0.68);

    group.add(handGroup);

    // ---- 5. API（杖モデルと同じ契約で IK.updateWeaponModel から動かせる） ----
    const baseColor = sp.accentCol;
    const baseEmissive = sp.glowBase || 0.25;
    let curGlow = 0;

    return {
      group,
      gem: gemMesh,
      kind: wid,
      setGlow(g) {
        curGlow = Math.max(0, Math.min(1, +g || 0));
        gemMat.emissiveIntensity = baseEmissive + curGlow * 1.3;
        if (sp.style === 'mithril') {
          fullerMat.emissiveIntensity = 0.75 + curGlow * 1.2;
          bladeMat.emissiveIntensity = 0.45 + curGlow * 0.6;
        }
      },
      setColor(hex) {
        if (hex == null) return;
        gemMat.color.setHex(hex);
        gemMat.emissive.setHex(hex);
        if (sp.style === 'mithril') fullerMat.emissive.setHex(hex);
      },
      resetColor() {
        gemMat.color.setHex(baseColor);
        gemMat.emissive.setHex(baseColor);
        if (sp.style === 'mithril') fullerMat.emissive.setHex(0x38d0ff);
      },
      update(dt, t) {
        if (sp.style === 'mithril' && t != null) {
          const pulse = 0.14 * Math.sin(t * 3.2);
          fullerMat.emissiveIntensity = Math.max(0.4, 0.85 + curGlow * 1.2 + pulse);
        }
      },
      dispose() {
        for (const g of geos) g.dispose();
        for (const m of mats) m.dispose();
      }
    };
  }

  // S.WEAPON_MODELS に剣ファクトリを追加
  if (S.WEAPON_MODELS) {
    S.WEAPON_MODELS.SWORD_IDS = ['shortsword', 'dagger', 'longsword', 'greatsword', 'mithril'];
    S.WEAPON_MODELS.isSword = id => S.WEAPON_MODELS.SWORD_IDS.indexOf(id) >= 0;
    S.WEAPON_MODELS.createSword = function (wid) {
      return createSwordModel(THREE, wid);
    };
    // 剣のカメラ手元オフセット（右下から腕が伸びて構える自然なFPS持ち）
    S.WEAPON_MODELS.CFG.view = Object.assign(S.WEAPON_MODELS.CFG.view || {}, {
      shortsword: { x: 0.05, y: -0.05, z: 0.02, rx: -0.22, ry: -0.78, rz: 0.34, scale: 1.06 },
      dagger:     { x: 0.04, y: -0.03, z: 0.07, rx: -0.26, ry: -0.85, rz: 0.38, scale: 1.10 },
      longsword:  { x: 0.06, y: -0.07, z: 0.00, rx: -0.24, ry: -0.74, rz: 0.32, scale: 1.02 },
      greatsword: { x: 0.08, y: -0.10, z: -0.04, rx: -0.20, ry: -0.70, rz: 0.38, scale: 0.96 },
      mithril:    { x: 0.06, y: -0.07, z: 0.00, rx: -0.24, ry: -0.76, rz: 0.32, scale: 1.03 }
    });
  }
})(SKY);
