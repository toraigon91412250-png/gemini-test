/* ==== 68b_sword_models.js ====
 * 異世界単体版：剣・刀・魔剣・聖剣・大鎌の3Dモデリング（全9種）
 * shortsword / dagger / longsword / greatsword / mithril / katana / flamesword / excalibur / scythe
 */
(function (S) {
  function makeDiamondBladeGeo(THREE, opts) {
    const len = opts.len || 0.65;
    const baseW = opts.baseW || 0.048;
    const tipStart = opts.tipStart || 0.76;
    const thick = opts.thick || 0.016;
    const segs = opts.segs || 8;
    const widen = opts.widen || 0;
    const curve = opts.curve || 0; // 日本刀の反り（X方向オフセット）

    const rings = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const y = t * len;
      const cx = curve ? curve * t * t : 0;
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
        [cx + w, y, 0],
        [cx, y, th],
        [cx - w, y, 0],
        [cx, y, -th]
      ]);
    }

    const pos = [];
    const pushTri = (a, b, c) => pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    for (let i = 0; i < segs; i++) {
      const r0 = rings[i], r1 = rings[i + 1];
      for (let k = 0; k < 4; k++) {
        const kn = (k + 1) % 4;
        if (i === segs - 1) pushTri(r0[k], r1[0], r0[kn]);
        else { pushTri(r0[k], r1[k], r1[kn]); pushTri(r0[k], r1[kn], r0[kn]); }
      }
    }
    const b0 = rings[0];
    pushTri(b0[0], b0[2], b0[1]);
    pushTri(b0[0], b0[3], b0[2]);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    return geo;
  }

  function createScytheModel(THREE) {
    const group = new THREE.Group();
    group.name = 'SwordModel_scythe';
    const geos = [], mats = [];
    const tg = g => { geos.push(g); return g; };
    const tm = m => { mats.push(m); return m; };
    const add = (g, m, x, y, z, rx, ry, rz, sx, sy, sz) => {
      const o = new THREE.Mesh(tg(g), m);
      o.position.set(x || 0, y || 0, z || 0);
      if (rx || ry || rz) o.rotation.set(rx || 0, ry || 0, rz || 0);
      if (sx != null) o.scale.set(sx, sy != null ? sy : sx, sz != null ? sz : sx);
      group.add(o);
      return o;
    };

    const shaftMat = tm(new THREE.MeshPhongMaterial({ color: 0x201828, specular: 0x6a5088, shininess: 45, flatShading: true }));
    const steelMat = tm(new THREE.MeshPhongMaterial({ color: 0x2c2838, specular: 0xd0a8ff, shininess: 110, flatShading: true }));
    const edgeMat = tm(new THREE.MeshPhongMaterial({ color: 0xb870ff, emissive: 0x7c2aff, emissiveIntensity: 0.9, specular: 0xffffff, shininess: 140, flatShading: true }));
    const goldMat = tm(new THREE.MeshPhongMaterial({ color: 0x9c82c4, specular: 0xffffff, shininess: 90, flatShading: true }));

    // 長柄シャフト
    add(new THREE.CylinderGeometry(0.018, 0.022, 1.18, 8), shaftMat, 0, 0.45, 0);
    // シャフトの金属バンド
    for (const by of [0.12, 0.42, 0.88, 0.98]) {
      add(new THREE.TorusGeometry(0.023, 0.005, 5, 10), goldMat, 0, by, 0, Math.PI / 2, 0, 0);
    }
    // 先端の死神ソケット＋宝玉
    add(new THREE.ConeGeometry(0.045, 0.14, 6), steelMat, 0, 1.06, 0);
    const gem = add(new THREE.OctahedronGeometry(0.036, 0), edgeMat, 0, 0.97, 0.026);
    // 三日月型の巨大ブレード（3セグメントで鋭く弧を描く）
    add(new THREE.BoxGeometry(0.28, 0.085, 0.018), steelMat, -0.14, 0.98, 0, 0, 0, 0.22);
    add(new THREE.BoxGeometry(0.26, 0.068, 0.015), steelMat, -0.35, 0.90, 0, 0, 0, 0.62);
    add(new THREE.ConeGeometry(0.042, 0.24, 4), steelMat, -0.49, 0.72, 0, 0, 0, 2.35);
    // 内側の紫光エネルギー刃
    add(new THREE.BoxGeometry(0.26, 0.022, 0.022), edgeMat, -0.15, 0.94, 0, 0, 0, 0.22);
    add(new THREE.BoxGeometry(0.24, 0.020, 0.020), edgeMat, -0.34, 0.86, 0, 0, 0, 0.62);
    add(new THREE.ConeGeometry(0.022, 0.18, 4), edgeMat, -0.46, 0.72, 0, 0, 0, 2.35);
    // 後方のカウンタースパイク
    add(new THREE.ConeGeometry(0.022, 0.14, 4), goldMat, 0.09, 0.99, 0, 0, 0, -1.4);

    let curGlow = 0;
    return {
      group, gem, kind: 'scythe',
      setGlow(g) { curGlow = Math.max(0, Math.min(1, +g || 0)); edgeMat.emissiveIntensity = 0.85 + curGlow * 1.4; },
      setColor(hex) { if (hex != null) { edgeMat.color.setHex(hex); edgeMat.emissive.setHex(hex); } },
      resetColor() { edgeMat.color.setHex(0xb870ff); edgeMat.emissive.setHex(0x7c2aff); },
      update(dt, t) { if (t != null) edgeMat.emissiveIntensity = 0.85 + curGlow * 1.4 + 0.18 * Math.sin(t * 4.0); },
      dispose() { for (const g of geos) g.dispose(); for (const m of mats) m.dispose(); }
    };
  }

  function createSwordModel(THREE, wid) {
    if (wid === 'scythe') return createScytheModel(THREE);

    const group = new THREE.Group();
    group.name = 'SwordModel_' + wid;

    const geos = [], mats = [];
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
        pommelCol: 0xd8e8f8, accentCol: 0x5ee6ff, style: 'mithril', glowBase: 0.55
      },
      katana: {
        bladeLen: 0.86, baseW: 0.026, thick: 0.011, tipStart: 0.86, widen: 0, curve: -0.055,
        bladeCol: 0xf2f6ff, bladeSpec: 0xffffff, fullerCol: 0x9cb8e8,
        guardCol: 0x262630, guardW: 0.11, gripLen: 0.24, gripCol: 0xe8e4dc,
        pommelCol: 0xd4a848, accentCol: 0x90d0ff, style: 'katana', glowBase: 0.35
      },
      flamesword: {
        bladeLen: 0.92, baseW: 0.064, thick: 0.020, tipStart: 0.75, widen: 0.008,
        bladeCol: 0x342424, bladeSpec: 0xffa060, fullerCol: 0xff5a18,
        guardCol: 0x2a1c1c, guardW: 0.32, gripLen: 0.22, gripCol: 0x421814,
        pommelCol: 0xff8020, accentCol: 0xff4810, style: 'flame', glowBase: 0.95
      },
      frostblade: {
        bladeLen: 0.92, baseW: 0.032, thick: 0.013, tipStart: 0.84, widen: 0, curve: -0.06,
        bladeCol: 0xdff8ff, bladeSpec: 0xffffff, fullerCol: 0x62e8ff,
        guardCol: 0xa8d8f0, guardW: 0.14, gripLen: 0.24, gripCol: 0x1a3258,
        pommelCol: 0x80dcff, accentCol: 0x70f0ff, style: 'katana', glowBase: 0.9
      },
      excalibur: {
        bladeLen: 0.96, baseW: 0.058, thick: 0.019, tipStart: 0.77, widen: 0.004,
        bladeCol: 0xfffdf2, bladeSpec: 0xffffff, fullerCol: 0xffd858,
        guardCol: 0xf2c648, guardW: 0.34, gripLen: 0.22, gripCol: 0x1a3878,
        pommelCol: 0xf2c648, accentCol: 0x6ce8ff, style: 'excalibur', glowBase: 0.8
      }
    };
    const sp = SPEC[wid] || SPEC.shortsword;
    const isGlowing = sp.style === 'mithril' || sp.style === 'flame' || sp.style === 'excalibur';

    const bladeMat = trackMat(new THREE.MeshPhongMaterial({
      color: sp.bladeCol,
      specular: sp.bladeSpec,
      shininess: isGlowing ? 140 : 100,
      emissive: sp.style === 'mithril' ? 0x104a68 : sp.style === 'flame' ? 0x521204 : sp.style === 'excalibur' ? 0x302810 : 0x090b0f,
      emissiveIntensity: isGlowing ? 0.65 : 0.2,
      flatShading: true
    }));
    const fullerMat = trackMat(new THREE.MeshPhongMaterial({
      color: sp.fullerCol,
      specular: 0xffffff,
      shininess: 80,
      emissive: sp.style === 'mithril' ? 0x38d0ff : sp.style === 'flame' ? 0xff4400 : sp.style === 'excalibur' ? 0xffd040 : 0x000000,
      emissiveIntensity: isGlowing ? 0.95 : 0,
      flatShading: true
    }));
    const guardMat = trackMat(new THREE.MeshPhongMaterial({ color: sp.guardCol, specular: 0xfff0d0, shininess: 90, flatShading: true }));
    const goldMat = trackMat(new THREE.MeshPhongMaterial({ color: 0xe8bc52, specular: 0xfff6cc, shininess: 110, flatShading: true }));
    const gripMat = trackMat(new THREE.MeshLambertMaterial({ color: sp.gripCol, flatShading: true }));
    const pommelMat = trackMat(new THREE.MeshPhongMaterial({ color: sp.pommelCol, specular: 0xffffff, shininess: 85, flatShading: true }));
    const gemMat = trackMat(new THREE.MeshPhongMaterial({
      color: sp.accentCol, emissive: sp.accentCol, emissiveIntensity: sp.glowBase || 0.25,
      specular: 0xffffff, shininess: 130, flatShading: true
    }));

    const guardY = 0.13;

    // 1. 剣身
    const bladeGeo = makeDiamondBladeGeo(THREE, {
      len: sp.bladeLen, baseW: sp.baseW, thick: sp.thick, tipStart: sp.tipStart,
      widen: sp.widen, curve: sp.curve || 0, segs: sp.style === 'katana' ? 12 : sp.style === 'dagger' ? 6 : 8
    });
    addMesh(bladeGeo, bladeMat, 0, guardY + 0.012, 0);

    // 樋／発光ルーンライン
    if (sp.style !== 'katana') {
      const fullerLen = sp.bladeLen * (sp.style === 'great' || sp.style === 'excalibur' ? 0.65 : 0.56);
      const fullerW = sp.baseW * (isGlowing ? 0.24 : 0.26);
      addMesh(new THREE.BoxGeometry(fullerW, fullerLen, sp.thick * (isGlowing ? 2.15 : 1.92)), fullerMat, 0, guardY + 0.03 + fullerLen * 0.5, 0);
    }

    // 武器ごとの独自装飾
    if (sp.style === 'great') {
      addMesh(new THREE.BoxGeometry(sp.baseW * 2.1, 0.11, sp.thick * 1.65), guardMat, 0, guardY + 0.065, 0);
      addMesh(new THREE.BoxGeometry(sp.baseW * 2.35, 0.022, sp.thick * 1.75), goldMat, 0, guardY + 0.125, 0);
      addMesh(new THREE.ConeGeometry(0.024, 0.06, 4), guardMat, sp.baseW * 1.05, guardY + 0.18, 0, 0, 0, -Math.PI / 2.2);
      addMesh(new THREE.ConeGeometry(0.024, 0.06, 4), guardMat, -sp.baseW * 1.05, guardY + 0.18, 0, 0, 0, Math.PI / 2.2);
    } else if (sp.style === 'mithril') {
      for (let i = 0; i < 3; i++) addMesh(new THREE.OctahedronGeometry(0.014, 0), gemMat, 0, guardY + 0.12 + i * 0.14, 0, 0, 0, 0, 0.9, 1.8, 1.35);
      addMesh(new THREE.ConeGeometry(0.026, 0.12, 4), guardMat, sp.baseW * 1.15, guardY + 0.08, 0, 0, 0, -0.35);
      addMesh(new THREE.ConeGeometry(0.026, 0.12, 4), guardMat, -sp.baseW * 1.15, guardY + 0.08, 0, 0, 0, 0.35);
    } else if (sp.style === 'flame') {
      // 紅蓮魔剣の鋸歯フレイムスパイク（左右3対）
      for (let i = 0; i < 3; i++) {
        const sy = guardY + 0.18 + i * 0.19;
        addMesh(new THREE.ConeGeometry(0.024, 0.08, 4), fullerMat, sp.baseW * 1.02, sy, 0, 0, 0, -1.15);
        addMesh(new THREE.ConeGeometry(0.024, 0.08, 4), fullerMat, -sp.baseW * 1.02, sy, 0, 0, 0, 1.15);
      }
    } else if (sp.style === 'excalibur') {
      // 聖剣の黄金双翼装飾
      addMesh(new THREE.ConeGeometry(0.032, 0.16, 4), goldMat, sp.baseW * 1.25, guardY + 0.11, 0, 0, 0, -0.45);
      addMesh(new THREE.ConeGeometry(0.032, 0.16, 4), goldMat, -sp.baseW * 1.25, guardY + 0.11, 0, 0, 0, 0.45);
      for (let i = 0; i < 4; i++) addMesh(new THREE.OctahedronGeometry(0.013, 0), gemMat, 0, guardY + 0.16 + i * 0.15, 0, 0, 0, 0, 1.0, 1.6, 1.45);
    }

    // 2. 鍔（日本刀は丸鍔、それ以外はクロスガード）
    const coreH = sp.style === 'great' || sp.style === 'excalibur' ? 0.046 : 0.034;
    const coreD = sp.style === 'great' || sp.style === 'excalibur' ? 0.048 : 0.036;
    let gemMesh;
    if (sp.style === 'katana') {
      // 鎺（はばき）＋丸鍔（つば）
      addMesh(new THREE.BoxGeometry(sp.baseW * 2.2, 0.032, sp.thick * 2.2), goldMat, 0, guardY + 0.02, 0);
      addMesh(new THREE.CylinderGeometry(0.056, 0.056, 0.014, 14), guardMat, 0, guardY, 0);
      addMesh(new THREE.TorusGeometry(0.055, 0.005, 6, 14), goldMat, 0, guardY, 0, Math.PI / 2, 0, 0);
      gemMesh = addMesh(new THREE.OctahedronGeometry(0.012, 0), gemMat, 0, guardY, 0.048);
    } else {
      addMesh(new THREE.BoxGeometry(sp.baseW * 2.2, coreH, coreD), guardMat, 0, guardY, 0);
      const armLen = sp.guardW * 0.5;
      const tilt = sp.style === 'dagger' ? -0.25 : sp.style === 'mithril' || sp.style === 'excalibur' ? 0.36 : sp.style === 'flame' ? 0.42 : sp.style === 'great' ? 0.24 : 0.16;
      const armH = sp.style === 'great' || sp.style === 'excalibur' ? 0.032 : 0.022;
      const armD = sp.style === 'great' || sp.style === 'excalibur' ? 0.034 : 0.024;
      addMesh(new THREE.BoxGeometry(armLen, armH, armD), guardMat, armLen * 0.48, guardY + Math.sin(tilt) * armLen * 0.32, 0, 0, 0, tilt);
      addMesh(new THREE.BoxGeometry(armLen, armH, armD), guardMat, -armLen * 0.48, guardY + Math.sin(tilt) * armLen * 0.32, 0, 0, 0, -tilt);

      const tipX = armLen * 0.96, tipY = guardY + Math.sin(tilt) * armLen * 0.65;
      if (sp.style === 'long' || sp.style === 'short') {
        addMesh(new THREE.OctahedronGeometry(0.022, 0), goldMat, tipX, tipY, 0);
        addMesh(new THREE.OctahedronGeometry(0.022, 0), goldMat, -tipX, tipY, 0);
      } else {
        const tipMat = sp.style === 'flame' ? fullerMat : (sp.style === 'mithril' || sp.style === 'excalibur' ? goldMat : guardMat);
        addMesh(new THREE.ConeGeometry(0.024, 0.07, 4), tipMat, tipX + 0.015, tipY + 0.015, 0, 0, 0, -Math.PI / 2 + tilt);
        addMesh(new THREE.ConeGeometry(0.024, 0.07, 4), tipMat, -tipX - 0.015, tipY + 0.015, 0, 0, 0, Math.PI / 2 - tilt);
      }
      const gemR = sp.style === 'great' || sp.style === 'flame' || sp.style === 'excalibur' ? 0.024 : sp.style === 'mithril' ? 0.02 : 0.014;
      gemMesh = addMesh(new THREE.OctahedronGeometry(gemR, 0), gemMat, 0, guardY, coreD * 0.48, 0, 0, 0, 0.9, 1.15, 0.65);
      addMesh(new THREE.OctahedronGeometry(gemR, 0), gemMat, 0, guardY, -coreD * 0.48, 0, 0, 0, 0.9, 1.15, 0.65);
    }

    // 3. 柄
    const gripTop = guardY - (sp.style === 'katana' ? 0.008 : coreH * 0.5);
    const gripBot = gripTop - sp.gripLen;
    const gripRTop = sp.style === 'great' ? 0.022 : 0.017;
    const gripRBot = sp.style === 'great' ? 0.019 : 0.015;
    addMesh(new THREE.CylinderGeometry(gripRTop, gripRBot, sp.gripLen, 8), gripMat, 0, (gripTop + gripBot) * 0.5, 0, 0, 0, 0, 1.15, 1, 0.85);
    const ringsN = sp.style === 'katana' ? 6 : sp.style === 'great' ? 5 : 3;
    for (let i = 1; i <= ringsN; i++) {
      const ry = gripBot + (sp.gripLen * i) / (ringsN + 1);
      addMesh(new THREE.TorusGeometry(gripRTop * 1.02, 0.004, 5, 10), i === Math.ceil(ringsN / 2) ? goldMat : pommelMat, 0, ry, 0, Math.PI / 2, 0, 0);
    }

    // 4. 柄頭
    const pomR = sp.style === 'great' ? 0.032 : 0.024;
    addMesh(new THREE.OctahedronGeometry(pomR, 0), pommelMat, 0, gripBot - pomR * 0.65, 0, 0, 0, 0, 1, 1.15, 0.9);
    if (isGlowing) addMesh(new THREE.OctahedronGeometry(0.016, 0), gemMat, 0, gripBot - pomR * 1.3, 0);

    const baseColor = sp.accentCol;
    const baseEmissive = sp.glowBase || 0.25;
    let curGlow = 0;

    return {
      group, gem: gemMesh, kind: wid,
      setGlow(g) {
        curGlow = Math.max(0, Math.min(1, +g || 0));
        gemMat.emissiveIntensity = baseEmissive + curGlow * 1.3;
        if (isGlowing) {
          fullerMat.emissiveIntensity = 0.85 + curGlow * 1.3;
          bladeMat.emissiveIntensity = 0.5 + curGlow * 0.65;
        }
      },
      setColor(hex) {
        if (hex == null) return;
        gemMat.color.setHex(hex); gemMat.emissive.setHex(hex);
        if (isGlowing) fullerMat.emissive.setHex(hex);
      },
      resetColor() {
        gemMat.color.setHex(baseColor); gemMat.emissive.setHex(baseColor);
        if (sp.style === 'mithril') fullerMat.emissive.setHex(0x38d0ff);
        else if (sp.style === 'flame') fullerMat.emissive.setHex(0xff4400);
        else if (sp.style === 'excalibur') fullerMat.emissive.setHex(0xffd040);
      },
      update(dt, t) {
        if (isGlowing && t != null) {
          const pulse = 0.18 * Math.sin(t * (sp.style === 'flame' ? 5.2 : 3.4));
          fullerMat.emissiveIntensity = Math.max(0.45, 0.92 + curGlow * 1.3 + pulse);
        }
      },
      dispose() { for (const g of geos) g.dispose(); for (const m of mats) m.dispose(); }
    };
  }

  if (S.WEAPON_MODELS) {
    S.WEAPON_MODELS.SWORD_IDS = ['shortsword', 'dagger', 'longsword', 'greatsword', 'mithril', 'katana', 'flamesword', 'excalibur', 'scythe', 'frostblade'];
    S.WEAPON_MODELS.isSword = id => S.WEAPON_MODELS.SWORD_IDS.indexOf(id) >= 0;
    S.WEAPON_MODELS.createSword = wid => createSwordModel(THREE, wid);
    S.WEAPON_MODELS.CFG.view = Object.assign(S.WEAPON_MODELS.CFG.view || {}, {
      shortsword: { x: -0.02, y: -0.11, z: 0.14, rx: 0.06, ry: -0.32, rz: 0.14, scale: 1.06 },
      dagger:     { x: -0.02, y: -0.08, z: 0.17, rx: 0.08, ry: -0.35, rz: 0.16, scale: 1.08 },
      longsword:  { x: -0.02, y: -0.14, z: 0.12, rx: 0.05, ry: -0.30, rz: 0.13, scale: 1.01 },
      greatsword: { x:  0.00, y: -0.18, z: 0.09, rx: 0.04, ry: -0.28, rz: 0.15, scale: 0.98 },
      mithril:    { x: -0.02, y: -0.14, z: 0.12, rx: 0.05, ry: -0.30, rz: 0.13, scale: 1.02 },
      katana:     { x: -0.02, y: -0.14, z: 0.13, rx: 0.08, ry: -0.22, rz: 0.16, scale: 1.04 },
      frostblade: { x: -0.02, y: -0.15, z: 0.12, rx: 0.08, ry: -0.22, rz: 0.16, scale: 1.06 },
      flamesword: { x: -0.01, y: -0.16, z: 0.11, rx: 0.05, ry: -0.30, rz: 0.14, scale: 1.00 },
      excalibur:  { x: -0.01, y: -0.16, z: 0.11, rx: 0.05, ry: -0.30, rz: 0.13, scale: 1.00 },
      scythe:     { x:  0.03, y: -0.24, z: 0.08, rx: 0.05, ry: -0.18, rz: 0.10, scale: 0.92 }
    });
  }
})(SKY);
