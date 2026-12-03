/* ==== 86_isekai_heaven_expand.js ====
 * 天界エリア大規模拡張モジュール（Gemini 2号機 / ミニ）
 * - 中央円盤（半径28）の外側に半径46の大理石大テラス（外周ガーデンリング）を増設
 * - 4方向へ伸びる空中回廊と4つの浮遊島エリアを追加:
 *   1) 南：雲海展望デッキ＆天界の鐘楼（[E]で鐘を鳴らして祝福＆全回復）
 *   2) 東：女神の聖泉庭園（噴水・ベンチ・白木／[E]で聖泉の水を飲んで全回復＋祝福バフ）
 *   3) 西：冒険者の記憶碑（浮遊クリスタル・光のオベリスク／[E]で現在の戦績・記録を閲覧）
 *   4) 北：ルミナの秘密書庫（本棚・浮遊魔導書・ワイン樽の山／[E]で異世界ガイド＆小ネタ閲覧）
 * - 天界専用の明るい逆光フィルライト・雲海照り返しHemisphere調整・Zファイティング防止・虹＆光粒演出
 */
(function (S) {
  const IK = S.isekai;
  if (!IK || !IK.W) return;
  const W = IK.W;
  const D = S.IKD || {};
  const K = () => IK.ensure(S.state);
  const ui = (n, ...a) => S.ui && S.ui[n] && S.ui[n](...a);
  const snd = (n, o) => S.audio && S.audio.play && S.audio.play(n, o);

  const HV = IK.heavenEx = {
    built: false,
    anims: [],
    bellRingT: 0,
    spots: []
  };

  // ---- 天界の拡張歩行可能エリア（円＆矩形の和集合） ----
  const WALK_ZONES = [
    { t: 'c', x: 0, z: 0, r: 44.5 },                          // 中央大テラス
    { t: 'r', x0: -6.2, x1: 6.2, z0: 40, z1: 76 },            // 南：雲海桟橋
    { t: 'c', x: 0, z: 86, r: 14.5 },                         // 南：展望鐘楼島
    { t: 'r', x0: 40, x1: 72, z0: -4.6, z1: 4.6 },            // 東：聖泉への橋
    { t: 'c', x: 86, z: 0, r: 18.5 },                         // 東：女神の聖泉庭園
    { t: 'r', x0: -72, x1: -40, z0: -4.6, z1: 4.6 },          // 西：記憶碑への橋
    { t: 'c', x: -86, z: 0, r: 18.5 },                        // 西：冒険者の記憶碑
    { t: 'r', x0: -4.6, x1: 4.6, z0: -72, z1: -40 },          // 北：書庫への橋
    { t: 'c', x: 0, z: -86, r: 18.5 }                         // 北：ルミナの秘密書庫
  ];

  function inZone(x, z, u) {
    if (u.t === 'c') {
      const dx = x - u.x, dz = z - u.z;
      return dx * dx + dz * dz <= u.r * u.r;
    }
    return x >= u.x0 && x <= u.x1 && z >= u.z0 && z <= u.z1;
  }

  function nearestInZone(x, z, u) {
    if (u.t === 'c') {
      const dx = x - u.x, dz = z - u.z;
      const d = Math.hypot(dx, dz) || 0.0001;
      if (d <= u.r) return { x, z, d2: 0 };
      const nx = u.x + dx / d * u.r, nz = u.z + dz / d * u.r;
      const ex = nx - x, ez = nz - z;
      return { x: nx, z: nz, d2: ex * ex + ez * ez };
    }
    const nx = S.clamp(x, u.x0, u.x1), nz = S.clamp(z, u.z0, u.z1);
    const ex = nx - x, ez = nz - z;
    return { x: nx, z: nz, d2: ex * ex + ez * ez };
  }

  W.clampHeaven = function (pos, rt) {
    for (let i = 0; i < WALK_ZONES.length; i++) {
      if (inZone(pos.x, pos.z, WALK_ZONES[i])) return;
    }
    let best = null;
    for (let i = 0; i < WALK_ZONES.length; i++) {
      const cand = nearestInZone(pos.x, pos.z, WALK_ZONES[i]);
      if (!best || cand.d2 < best.d2) best = cand;
    }
    if (best) {
      pos.x = best.x;
      pos.z = best.z;
      if (rt && rt.t - (rt.msgCool.edgeH || -9) > 4.5) {
        rt.msgCool.edgeH = rt.t;
        ui('msg', '足元は果てしない雲の海だ。回廊や浮遊島の上を進もう');
      }
    }
  };

  // ---- 天界用の明るいマテリアルヘルパー（影面が黒く潰れないよう柔らかい自発光を付与） ----
  const HMAT = {};
  function hmat(color, emissive, emissiveIntensity) {
    const key = color + ':' + (emissive || 0) + ':' + (emissiveIntensity || 0);
    if (!HMAT[key]) {
      HMAT[key] = new THREE.MeshLambertMaterial({
        color,
        emissive: emissive != null ? emissive : color,
        emissiveIntensity: emissiveIntensity != null ? emissiveIntensity : 0.22,
        flatShading: true
      });
    }
    return HMAT[key];
  }

  // ---- 3Dヘルパー ----
  function addCircCol(x, z, r, y0, y1) {
    if (W.cols && W.cols.heaven) W.cols.heaven.push({ t: 'c', x, z, r, y0, y1 });
  }
  function addBoxCol(x, z, hw, hd, y0, y1) {
    if (W.addBox) W.addBox('heaven', x, z, hw, hd, y0, y1);
  }

  function makeSkySign(text, borderHex) {
    if (typeof document === 'undefined') return null;
    const cv = document.createElement('canvas');
    cv.width = 384; cv.height = 84;
    const ctx = cv.getContext && cv.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = 'rgba(255, 253, 246, 0.94)';
    ctx.fillRect(4, 4, 376, 76);
    ctx.strokeStyle = borderHex || '#d8b460';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 376, 76);
    ctx.fillStyle = '#4a3b20';
    ctx.font = 'bold 30px "Zen Kaku Gothic New", "Yu Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 192, 42);
    const tex = new THREE.CanvasTexture(cv);
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
    sp.scale.set(4.4, 0.96, 1);
    return sp;
  }

  function makeHeavenTree(parent, x, z, scale) {
    const s = scale || 1;
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const trunk = hmat(0xf2ece0, 0xfff8ea, 0.2);
    const leaf1 = hmat(0xdcf4ff, 0xe8f8ff, 0.28);
    const leaf2 = hmat(0xfff4d0, 0xfff8dc, 0.28);
    IK.cyl(g, 0.22 * s, 0.34 * s, 3.2 * s, trunk, 0, 1.6 * s, 0, 8);
    IK.sph(g, 1.55 * s, leaf1, 0, 3.8 * s, 0, 8);
    IK.sph(g, 1.15 * s, leaf2, 0.7 * s, 3.3 * s, 0.4 * s, 7);
    IK.sph(g, 1.1 * s, leaf1, -0.7 * s, 3.4 * s, -0.3 * s, 7);
    IK.sph(g, 0.9 * s, leaf2, 0, 4.7 * s, 0, 7);
    parent.add(g);
    addCircCol(x, z, 0.55 * s, 0, 4 * s);
    return g;
  }

  function makeLampPost(parent, x, z) {
    const gold = hmat(0xf0d890, 0xffe8a0, 0.25);
    const white = hmat(0xfaf7f0, 0xffffff, 0.22);
    const orbM = new THREE.MeshBasicMaterial({ color: 0xfff6cf });
    IK.cyl(parent, 0.28, 0.36, 0.35, white, x, 0.17, z, 8);
    IK.cyl(parent, 0.09, 0.12, 3.4, gold, x, 1.9, z, 8);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 1), orbM);
    orb.position.set(x, 3.85, z);
    parent.add(orb);
    HV.anims.push({ kind: 'bob', obj: orb, baseY: 3.85, amp: 0.14, spd: 2.0, ph: (x + z) * 0.1 });
    addCircCol(x, z, 0.35, 0, 4);
  }

  function makeBridge(parent, x0, z0, x1, z1, width) {
    const white = hmat(0xfaf7f0, 0xffffff, 0.22);
    const gold = hmat(0xf0d890, 0xffe8a0, 0.24);
    const marble = hmat(0xf2ead8, 0xfff8e8, 0.22);
    const dx = x1 - x0, dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5;
    const isZ = Math.abs(dz) > Math.abs(dx);
    const w = isZ ? width : len;
    const d = isZ ? len : width;
    // 床上面を y=-0.02 にして島(y=0)とのZファイティングを防止
    IK.box(parent, w, 0.9, d, white, cx, -0.47, cz);
    // 中央の装飾カーペットライン（端は島と被らないよう少し短く）
    const cLen = Math.max(2, len - 6);
    IK.box(parent, isZ ? width * 0.34 : cLen, 0.03, isZ ? cLen : width * 0.34, marble, cx, -0.004, cz);
    // 両サイドの金縁＆低い欄干柱
    const side = width * 0.5 - 0.25;
    const posts = Math.max(3, Math.floor(len / 7));
    for (const sgn of [-1, 1]) {
      if (isZ) {
        IK.box(parent, 0.26, 0.22, len - 2, gold, cx + sgn * side, 0.09, cz);
        IK.box(parent, 0.12, 0.12, len - 2, gold, cx + sgn * side, 0.95, cz);
      } else {
        IK.box(parent, len - 2, 0.22, 0.26, gold, cx, 0.09, cz + sgn * side);
        IK.box(parent, len - 2, 0.12, 0.12, gold, cx, 0.95, cz + sgn * side);
      }
      for (let i = 0; i <= posts; i++) {
        const t = i / posts;
        const px = isZ ? cx + sgn * side : x0 + dx * t;
        const pz = isZ ? z0 + dz * t : cz + sgn * side;
        IK.cyl(parent, 0.14, 0.18, 1.0, white, px, 0.48, pz, 8);
        if (i % 2 === 1) {
          const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), new THREE.MeshBasicMaterial({ color: 0xffecaa }));
          gem.position.set(px, 1.25, pz);
          parent.add(gem);
          HV.anims.push({ kind: 'bob', obj: gem, baseY: 1.25, amp: 0.08, spd: 2.4, ph: i + sgn });
        }
      }
    }
  }

  function makeIslandBase(parent, x, z, radius, accentCol) {
    const white = hmat(0xfaf7f0, 0xffffff, 0.22);
    const gold = hmat(0xf0d890, 0xffe8a0, 0.24);
    const under = hmat(0xf0ebe0, 0xfff8ec, 0.26);
    // 上面床（y=0）
    IK.cyl(parent, radius, radius * 0.94, 1.4, white, x, -0.7, z, 36);
    // 下の逆円錐状の浮遊岩盤
    IK.cyl(parent, radius * 0.85, radius * 0.22, 6.5, under, x, -4.65, z, 18);
    // 金縁リング
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.3, 0.22, 6, 48), gold);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, 0.04, z);
    parent.add(ring);
    // 内側の模様リング
    const inner = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.55, radius * 0.59, 36),
      new THREE.MeshBasicMaterial({ color: accentCol || 0xeee0b4, side: THREE.DoubleSide })
    );
    inner.rotation.x = -Math.PI / 2;
    inner.position.set(x, 0.03, z);
    parent.add(inner);
  }

  // ---- 天界拡張ジオメトリの構築 ----
  function buildHeavenExpansion() {
    if (HV.built || !IK.heaven) return;
    HV.built = true;

    const root = new THREE.Group();
    root.name = 'heaven_expansion';
    IK.heaven.add(root);

    // 天界専用の逆光フィルライト（北西＆下側からの雲海照り返しを補い、黒潰れを防止）
    const fillLight = new THREE.DirectionalLight(0xfffaf0, 0.52);
    fillLight.position.set(-55, 75, -50);
    root.add(fillLight);

    const white = hmat(0xfaf7f0, 0xffffff, 0.22);
    const marble = hmat(0xf4efe2, 0xfffaf0, 0.22);
    const gold = hmat(0xf0d890, 0xffe8a0, 0.24);

    // === 1. 中央大テラス（外周リング：半径27〜46、上面y=-0.04で中央床y=0と非競合） ===
    IK.cyl(root, 46, 44.5, 1.1, white, 0, -0.59, 0, 56);
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(45.5, 0.28, 8, 72), gold);
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.y = 0.02;
    root.add(outerRing);

    const midRing = new THREE.Mesh(
      new THREE.RingGeometry(36.2, 36.8, 56),
      new THREE.MeshBasicMaterial({ color: 0xeee0b4, side: THREE.DoubleSide })
    );
    midRing.rotation.x = -Math.PI / 2;
    midRing.position.y = 0.01;
    root.add(midRing);

    // 外周テラスの4斜め方向に白い天界樹＆黄金の燭台
    const diagAngles = [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.25, -Math.PI * 0.75];
    diagAngles.forEach((a) => {
      makeHeavenTree(root, Math.cos(a) * 38.5, Math.sin(a) * 38.5, 1.15);
      makeLampPost(root, Math.cos(a + 0.18) * 41.5, Math.sin(a + 0.18) * 41.5);
      makeLampPost(root, Math.cos(a - 0.18) * 41.5, Math.sin(a - 0.18) * 41.5);
    });

    // 4方向の橋入口に黄金のアーチ門＋案内看板
    const gateDefs = [
      { x: 0, z: 43, ry: 0, text: '南：雲海展望＆天界の鐘', col: '#d8b460' },
      { x: 43, z: 0, ry: Math.PI / 2, text: '東：女神の聖泉庭園', col: '#58b8e8' },
      { x: -43, z: 0, ry: Math.PI / 2, text: '西：冒険者の記憶碑', col: '#a084e8' },
      { x: 0, z: -43, ry: 0, text: '北：ルミナの秘密書庫', col: '#e8a058' }
    ];
    gateDefs.forEach((gd) => {
      const ag = new THREE.Group();
      ag.position.set(gd.x, 0, gd.z);
      ag.rotation.y = gd.ry;
      for (const sx of [-4.6, 4.6]) {
        IK.cyl(ag, 0.45, 0.55, 6.2, white, sx, 3.1, 0, 10);
        IK.cyl(ag, 0.7, 0.7, 0.4, gold, sx, 6.3, 0, 10);
      }
      IK.box(ag, 10.2, 0.5, 0.9, gold, 0, 6.6, 0);
      const sp = makeSkySign(gd.text, gd.col);
      if (sp) { sp.position.set(0, 7.8, 0); ag.add(sp); }
      root.add(ag);
      const cos = Math.cos(gd.ry), sin = Math.sin(gd.ry);
      for (const sx of [-4.6, 4.6]) {
        addCircCol(gd.x + sx * cos, gd.z - sx * sin, 0.6, 0, 6.5);
      }
    });

    // === 2. 南：雲海展望デッキ＆天界の鐘楼 ===
    makeBridge(root, 0, 43, 0, 74, 12.6);
    makeIslandBase(root, 0, 86, 16, 0xffe8a8);
    const bellG = new THREE.Group();
    bellG.position.set(0, 0, 91);
    IK.cyl(bellG, 3.4, 3.8, 0.45, marble, 0, 0.22, 0, 16);
    for (const sx of [-2.4, 2.4]) {
      IK.cyl(bellG, 0.32, 0.4, 6.8, white, sx, 3.6, 0, 10);
      IK.cyl(bellG, 0.5, 0.5, 0.35, gold, sx, 7.1, 0, 10);
    }
    IK.box(bellG, 5.8, 0.45, 0.8, gold, 0, 7.4, 0);
    const bellPivot = new THREE.Group();
    bellPivot.position.set(0, 7.1, 0);
    IK.cyl(bellPivot, 0.08, 0.08, 1.4, gold, 0, -0.7, 0, 6);
    IK.cyl(bellPivot, 0.45, 1.15, 1.6, gold, 0, -2.0, 0, 16);
    IK.sph(bellPivot, 0.26, hmat(0xffe580, 0xfff0a0, 0.3), 0, -2.85, 0, 8);
    bellG.add(bellPivot);
    root.add(bellG);
    HV.bellPivot = bellPivot;
    addCircCol(-2.4, 91, 0.5, 0, 7.5);
    addCircCol(2.4, 91, 0.5, 0, 7.5);
    makeLampPost(root, -7, 81);
    makeLampPost(root, 7, 81);

    // === 3. 東：女神の聖泉庭園 ===
    makeBridge(root, 43, 0, 70, 0, 9.6);
    makeIslandBase(root, 86, 0, 20, 0x90dcff);
    const fx = 86, fz = 0;
    IK.cyl(root, 5.2, 5.6, 0.75, white, fx, 0.37, fz, 24);
    const waterM = new THREE.MeshBasicMaterial({ color: 0x72d4ff, transparent: true, opacity: 0.8 });
    const water = IK.cyl(root, 4.6, 4.6, 0.15, waterM, fx, 0.72, fz, 24);
    IK.cyl(root, 0.65, 1.1, 3.4, white, fx, 2.2, fz, 12);
    IK.cyl(root, 2.2, 1.6, 0.35, gold, fx, 3.6, fz, 16);
    const orbWater = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.75, 1),
      new THREE.MeshBasicMaterial({ color: 0xc0f0ff, transparent: true, opacity: 0.9 })
    );
    orbWater.position.set(fx, 5.2, fz);
    root.add(orbWater);
    HV.anims.push({ kind: 'bob', obj: orbWater, baseY: 5.2, amp: 0.28, spd: 2.1, ph: 0 });
    HV.anims.push({ kind: 'pulse', obj: water, baseOp: 0.78, amp: 0.1, spd: 2.5 });
    addCircCol(fx, fz, 5.2, 0, 4.5);

    makeHeavenTree(root, 96, -10, 1.25);
    makeHeavenTree(root, 96, 10, 1.25);
    makeHeavenTree(root, 77, -12, 1.0);
    makeHeavenTree(root, 77, 12, 1.0);
    for (const bz of [-11, 11]) {
      IK.box(root, 3.4, 0.55, 1.1, marble, 86, 0.28, bz);
      IK.box(root, 3.6, 0.12, 1.2, gold, 86, 0.6, bz);
      addBoxCol(86, bz, 1.8, 0.65, 0, 0.8);
    }

    // === 4. 西：冒険者の記憶碑 ===
    makeBridge(root, -43, 0, -70, 0, 9.6);
    makeIslandBase(root, -86, 0, 20, 0xc2b0ff);
    const ox = -86, oz = 0;
    IK.cyl(root, 4.0, 4.6, 0.7, marble, ox, 0.35, oz, 8);
    IK.cyl(root, 1.1, 1.7, 8.8, white, ox, 4.8, oz, 4);
    const tip = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.15, 0),
      new THREE.MeshBasicMaterial({ color: 0xd8c4ff })
    );
    tip.position.set(ox, 10.6, oz);
    root.add(tip);
    HV.anims.push({ kind: 'bob', obj: tip, baseY: 10.6, amp: 0.35, spd: 1.7, ph: 1.2 });
    addCircCol(ox, oz, 2.2, 0, 10);

    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2;
      const cx = ox + Math.cos(a) * 11.5, cz = oz + Math.sin(a) * 11.5;
      IK.cyl(root, 0.8, 1.0, 1.2, marble, cx, 0.6, cz, 8);
      const crys = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.65, 0),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xb0e0ff : 0xdec0ff })
      );
      crys.position.set(cx, 2.9, cz);
      root.add(crys);
      HV.anims.push({ kind: 'bob', obj: crys, baseY: 2.9, amp: 0.32, spd: 1.9 + (i % 3) * 0.25, ph: i });
      addCircCol(cx, cz, 1.0, 0, 3.5);
    }

    // === 5. 北：ルミナの秘密書庫 ===
    makeBridge(root, 0, -43, 0, -70, 9.6);
    makeIslandBase(root, 0, -86, 20, 0xf6d49c);
    const lx = 0, lz = -86;
    const wood = hmat(0xd4b484, 0xe8cca0, 0.22);
    const bookMats = [
      hmat(0xe07878, 0xf09090, 0.2),
      hmat(0x70a0dc, 0x90b8ec, 0.2),
      hmat(0x78be88, 0x98d4a4, 0.2),
      hmat(0xebd070, 0xffe290, 0.2),
      hmat(0xb084d8, 0xc8a4ec, 0.2)
    ];
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI * 0.82 + i * (Math.PI * 0.64 / 4);
      const bx = lx + Math.cos(a) * 13.5, bz = lz + Math.sin(a) * 13.5;
      const sh = new THREE.Group();
      sh.position.set(bx, 0, bz);
      sh.rotation.y = -a - Math.PI / 2;
      IK.box(sh, 4.4, 5.2, 1.1, wood, 0, 2.6, 0);
      IK.box(sh, 4.6, 0.2, 1.25, gold, 0, 5.25, 0);
      for (let row = 0; row < 4; row++) {
        for (let b = 0; b < 6; b++) {
          IK.box(sh, 0.55, 0.85, 0.75, bookMats[(row * 3 + b + i) % bookMats.length], -1.65 + b * 0.66, 0.9 + row * 1.15, 0.25);
        }
      }
      root.add(sh);
      addCircCol(bx, bz, 2.2, 0, 5.5);
    }
    IK.cyl(root, 1.1, 1.4, 1.2, marble, lx, 0.6, lz, 10);
    IK.box(root, 1.6, 0.14, 1.2, gold, lx, 1.25, lz);
    const tome = new THREE.Group();
    tome.position.set(lx, 2.15, lz);
    IK.box(tome, 1.1, 0.18, 0.85, hmat(0x6c90e8, 0x90b0ff, 0.28), 0, 0, 0);
    IK.box(tome, 0.98, 0.22, 0.74, hmat(0xfffcf0, 0xffffff, 0.28), 0, 0.02, 0);
    root.add(tome);
    HV.anims.push({ kind: 'bob', obj: tome, baseY: 2.15, amp: 0.22, spd: 1.8, ph: 0.6 });
    addCircCol(lx, lz, 1.4, 0, 2.5);

    const barrelM = hmat(0xc29260, 0xd8aa78, 0.2);
    [[-9, -91], [-7.6, -91], [-8.3, -89.8]].forEach(([bx, bz]) => {
      IK.cyl(root, 0.62, 0.62, 1.45, barrelM, bx, 0.72, bz, 10);
      addCircCol(bx, bz, 0.7, 0, 1.5);
    });
    IK.cyl(root, 0.62, 0.62, 1.45, barrelM, -8.3, 2.15, -90.6, 10);

    // === 6. 遠景の装飾浮遊島・虹のアーチ・金色の光粒 ===
    const rnd = S.mulberry32(2026);
    const farUnder = hmat(0xf2ede0, 0xfffaf0, 0.26);
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2 + rnd() * 0.25;
      const dist = 135 + rnd() * 95;
      const iy = 6 + (rnd() - 0.35) * 28;
      const ir = 5 + rnd() * 9;
      const ix = Math.cos(a) * dist, iz = Math.sin(a) * dist;
      const dg = new THREE.Group();
      dg.position.set(ix, iy, iz);
      IK.cyl(dg, ir, ir * 0.25, ir * 0.9, farUnder, 0, -ir * 0.45, 0, 10);
      IK.cyl(dg, ir * 1.02, ir, 0.8, white, 0, 0.4, 0, 12);
      if (i % 2 === 0) {
        IK.cyl(dg, 0.35, 0.45, 4.5, white, 0, 2.6, 0, 8);
        IK.cyl(dg, 0.55, 0.55, 0.3, gold, 0, 4.9, 0, 8);
      }
      root.add(dg);
      HV.anims.push({ kind: 'bob', obj: dg, baseY: iy, amp: 0.9 + rnd() * 0.7, spd: 0.45 + rnd() * 0.25, ph: rnd() * 6.28 });
    }

    const rainbowCols = [0xffc4c4, 0xffe4bc, 0xfff8c4, 0xc8f6d0, 0xc2e8ff, 0xdccaff];
    rainbowCols.forEach((rc, idx) => {
      const rb = new THREE.Mesh(
        new THREE.TorusGeometry(135 + idx * 1.8, 0.95, 6, 48, Math.PI),
        new THREE.MeshBasicMaterial({ color: rc, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false })
      );
      rb.position.set(0, -14, 150);
      root.add(rb);
    });

    const pCount = 180;
    const pPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      const a = rnd() * Math.PI * 2;
      const d = 8 + rnd() * 105;
      pPos[i * 3] = Math.cos(a) * d;
      pPos[i * 3 + 1] = 0.8 + rnd() * 18;
      pPos[i * 3 + 2] = Math.sin(a) * d;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const pMat = new THREE.PointsMaterial({ color: 0xffefb0, size: 0.45, transparent: true, opacity: 0.75 });
    const motes = new THREE.Points(pGeo, pMat);
    root.add(motes);
    HV.motes = motes;

    HV.spots = [
      { x: 0, z: 89.5, y: 2.0, r: 5.5, label: '天界の鐘を鳴らす', act: 'hv_bell' },
      { x: 86, z: 0, y: 1.8, r: 7.2, label: '女神の聖泉で水を飲む（全回復＆祝福）', act: 'hv_fountain' },
      { x: -86, z: 0, y: 2.2, r: 6.2, label: '冒険者の記憶碑を読む', act: 'hv_monument' },
      { x: 0, z: -86, y: 2.0, r: 5.5, label: 'ルミナの秘密書庫をのぞく', act: 'hv_library' }
    ];
  }

  // ---- インタラクト会話＆ギミック ----
  IK.TALK = IK.TALK || {};

  IK.TALK.hv_bell = function () {
    const ik = K(), rt = IK.rt;
    HV.bellRingT = 3.2;
    ik.hp = IK.maxHp(ik);
    ik.mp = IK.maxMp(ik);
    if (rt && rt.buffs) rt.buffs.bless = Math.max(rt.buffs.bless || 0, 180);
    snd('upgrade');
    ui('msg', 'ゴォォン……！ 天界の鐘が雲海に響き渡った！（HP/MP全回復＆祝福バフ）', 'good');
  };

  IK.TALK.hv_fountain = function () {
    const ik = K(), rt = IK.rt;
    ik.hp = IK.maxHp(ik);
    ik.mp = IK.maxMp(ik);
    if (IK.p) IK.p.stamina = 100;
    if (rt && rt.buffs) rt.buffs.bless = Math.max(rt.buffs.bless || 0, 300);
    snd('upgrade');
    ui('msg', '聖泉の水を飲んだ！ 体力がみなぎり、女神の祝福が宿った（HP/MP全回復）', 'good');
  };

  IK.TALK.hv_monument = function () {
    const ik = K();
    const jobName = (D.JOBS && D.JOBS[ik.job] && D.JOBS[ik.job].name) || '駆け出し冒険者';
    const doneQ = ik.quests && ik.quests.done ? Object.keys(ik.quests.done).length : 0;
    const totalKills = ik.kills ? Object.values(ik.kills).reduce((a, b) => a + (+b || 0), 0) : 0;
    const waveBest = IK.ex && IK.ex.wave ? IK.ex.wave.best || 0 : 0;
    const mansion = ik.flags && ik.flags.mansionCleared ? '解放済み（マイホーム所有）' : '未解放';
    IK.say('冒険者の記憶碑', [
      '光り輝く石碑に、あなたのこれまでの軌跡が刻まれている……',
      '職業：' + jobName + ' ／ Lv ' + ik.lv + ' ／ 所持金 ' + (ik.gold || 0).toLocaleString() + 'G',
      '累計討伐数：' + totalKills + '体 ／ 達成した依頼：' + doneQ + '件 ／ 闘技場最高記録：Wave ' + waveBest,
      '呪われた洋館：' + mansion + '。石碑の隅にルミナの落書きで「まだまだこれからよ！」と彫られている。'
    ]);
  };

  IK.TALK.hv_library = function () {
    IK.say('ルミナの秘密書庫', [
      '棚の奥に『異世界サバイバル極秘メモ（ルミナ著）』と、大量の高級ワイン樽が隠されている……！',
      'メモ①：「爆裂魔法のあと動けなくなったら、［T］の魔力ポーションを飲むと一瞬で起き上がれるわよ！」',
      'メモ②：「白銀の雪原で冬将軍が出たら、無謀に斬りかからず［K］で土下座してみなさい。意外と話が通じるから！」',
      'メモ③：「右クリックのジャストパリィや［C］回避を使いこなせば、デストロイヤーや魔王だってソロで倒せるはずよ！」'
    ]);
  };

  // ---- フック群 ----
  const origBuild = IK.build;
  if (typeof origBuild === 'function') {
    IK.build = function () {
      const r = origBuild.apply(this, arguments);
      buildHeavenExpansion();
      return r;
    };
  }

  const origSetArea = IK.setArea;
  if (typeof origSetArea === 'function') {
    IK.setArea = function (area, pos) {
      const r = origSetArea.apply(this, arguments);
      if (area === 'heaven') buildHeavenExpansion();
      return r;
    };
  }

  // 天界の照明＆フォグを明るく最適化（他エリアへ戻ったらgroundColorを元に戻す）
  const origUpdateEnv = IK.updateEnv;
  if (typeof origUpdateEnv === 'function') {
    IK.updateEnv = function () {
      const r = origUpdateEnv.apply(this, arguments);
      if (IK.rt && IK.scene) {
        if (IK.rt.area === 'heaven') {
          if (IK.scene.fog) { IK.scene.fog.near = 65; IK.scene.fog.far = 360; }
          if (IK.hemi) {
            IK.hemi.color.setHex(0xffffff);
            IK.hemi.groundColor.setHex(0xedf2fa);
            IK.hemi.intensity = 1.18;
          }
          if (IK.sun) IK.sun.intensity = 0.72;
        } else if (IK.hemi) {
          IK.hemi.groundColor.setHex(0x8a8070);
        }
      }
      return r;
    };
  }

  const origUpdateInteract = IK.updateInteract;
  if (typeof origUpdateInteract === 'function') {
    IK.updateInteract = function () {
      origUpdateInteract.apply(this, arguments);
      const rt = IK.rt, p = IK.p;
      if (!rt || !p || rt.area !== 'heaven' || rt.interact) return;
      let best = null, bd = 999;
      for (let i = 0; i < HV.spots.length; i++) {
        const s = HV.spots[i];
        const d = Math.hypot(s.x - p.x, s.z - p.z);
        if (d < s.r && d < bd) { bd = d; best = { label: s.label, act: s.act }; }
      }
      if (best) rt.interact = best;
    };
  }

  const origTick = IK.tick;
  if (typeof origTick === 'function') {
    IK.tick = function (dt) {
      origTick.apply(this, arguments);
      const rt = IK.rt;
      if (!rt || rt.area !== 'heaven' || !HV.built) return;
      const t = rt.t || 0;
      for (let i = 0; i < HV.anims.length; i++) {
        const a = HV.anims[i];
        if (a.kind === 'bob') {
          a.obj.position.y = a.baseY + Math.sin(t * a.spd + a.ph) * a.amp;
          a.obj.rotation.y = t * 0.7 + a.ph;
        } else if (a.kind === 'pulse' && a.obj.material) {
          a.obj.material.opacity = a.baseOp + Math.sin(t * a.spd) * a.amp;
        }
      }
      if (HV.bellPivot) {
        if (HV.bellRingT > 0) {
          HV.bellRingT = Math.max(0, HV.bellRingT - (dt || 0.016));
          HV.bellPivot.rotation.z = Math.sin(t * 9) * 0.38 * (HV.bellRingT / 3.2);
        } else {
          HV.bellPivot.rotation.z = Math.sin(t * 0.9) * 0.03;
        }
      }
      if (HV.motes) {
        const attr = HV.motes.geometry.attributes.position;
        const step = (dt || 0.016) * 0.9;
        for (let i = 0; i < attr.count; i++) {
          let y = attr.getY(i) + step * (0.6 + (i % 4) * 0.25);
          if (y > 20) y = 0.6;
          attr.setY(i, y);
        }
        attr.needsUpdate = true;
      }
    };
  }
})(SKY);
