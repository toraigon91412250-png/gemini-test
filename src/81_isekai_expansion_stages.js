/* ==== 81_isekai_expansion_stages.js ====
 * 大型拡張ステージ：
 *  1) 蒼穹の古代遺跡（ruins）: 夕紫の空・古代神殿柱廊・浮遊クリスタル・星紋祭壇・守護巨兵ボス
 *  2) 紅蓮の火山渓谷（volcano）: 溶岩湖・黒曜石尖塔・火の粉パーティクル・石橋・焔竜ボス
 *  3) 星天の無限闘技場（abyss）: 星空＆オーロラ・円形コロシアム・蒼炎篝火・ウェーブ制ボスラッシュ＆魔王
 *  + 町の広場に3色の異界転移門ハブを設置
 */
(function (S) {
  const { D, IK, K, W, rand, snd, ui } = S._ikm;
  if (!D || !IK || !W) return;

  const EX = IK.ex = IK.ex || { built: false, stages: {}, anims: [], portals: [], wave: { active: false, num: 0, best: 0, waitT: 0 } };

  // 簡易看板スプライト作成（ポータルや祭壇の上に浮かべる）
  function makeSign(text, bgCol, borderCol) {
    if (typeof document === 'undefined') return null;
    const cv = document.createElement('canvas');
    cv.width = 384; cv.height = 96;
    const ctx = cv.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = bgCol || 'rgba(12,14,22,0.84)';
    ctx.fillRect(4, 4, 376, 88);
    ctx.strokeStyle = borderCol || '#7cc8ff';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 376, 88);
    ctx.fillStyle = '#fff8e8';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 192, 48);
    const tex = new THREE.CanvasTexture(cv);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
    sp.scale.set(4.6, 1.15, 1);
    return sp;
  }

  // 光る異界転移門メッシュ作成
  function makePortalGate(parent, x, y, z, col, label, ry) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    if (ry) g.rotation.y = ry;

    const stoneMat = new THREE.MeshLambertMaterial({ color: 0x3b3f4a, flatShading: true });
    const glowMat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
    const ringMat = new THREE.MeshPhongMaterial({ color: col, emissive: col, emissiveIntensity: 0.9, shininess: 120, flatShading: true });

    // 左右の石柱＋上部アーチ＋台座
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.6, 0.35, 8), stoneMat);
    base.position.y = 0.17; g.add(base);
    for (const sx of [-1.75, 1.75]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.55, 4.4, 0.55), stoneMat);
      pil.position.set(sx, 2.35, 0); g.add(pil);
      const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), ringMat);
      cap.position.set(sx, 4.75, 0); g.add(cap);
    }
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.5, 0.65), stoneMat);
    topBar.position.set(0, 4.5, 0); g.add(topBar);

    // 回転するエネルギーリング＆渦膜
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.08, 8, 24), ringMat);
    ring.position.set(0, 2.35, 0); g.add(ring);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.36, 20), glowMat);
    disc.position.set(0, 2.35, 0); g.add(disc);

    const sign = makeSign(label, 'rgba(12,14,22,0.86)', '#' + col.toString(16).padStart(6, '0'));
    if (sign) { sign.position.set(0, 5.7, 0); g.add(sign); }

    parent.add(g);
    EX.anims.push({ kind: 'portal', ring, disc, t0: rand() * 6 });
    return g;
  }

  // ---- 地形高さ（ステージ別） ----
  const origGroundAt = W.groundAt;
  W.groundAt = function (x, z) {
    const area = IK.rt && IK.rt.area;
    if (area === 'ruins') {
      const r = Math.hypot(x, z);
      if (r < 26) return 0.2;
      if (r < 55) return Math.sin(x * 0.06) * 0.6 + Math.cos(z * 0.06) * 0.6;
      return 0.5 + (r - 55) * 0.04 + Math.sin(x * 0.08) * 1.1;
    }
    if (area === 'volcano') {
      // 中央の黒曜石道路＆ボス闘技場プラットフォームは平ら、外周は険しい火山岩丘
      const r = Math.hypot(x, z);
      if (r < 28 || (Math.abs(x) < 10 && z > 0 && z < 60)) return 0.3;
      return 0.4 + Math.sin(x * 0.07) * 1.8 + Math.cos(z * 0.07) * 1.8 + Math.max(0, r - 60) * 0.14;
    }
    if (area === 'abyss') return 0;
    return origGroundAt(x, z);
  };

  // ---- 1. 蒼穹の古代遺跡 (ruins) ----
  function buildRuins() {
    const g = new THREE.Group(); g.visible = false;
    const floorMat = new THREE.MeshLambertMaterial({ color: 0x525a6e, flatShading: true });
    const stoneMat = new THREE.MeshLambertMaterial({ color: 0x808aa0, flatShading: true });
    const marbleMat = new THREE.MeshLambertMaterial({ color: 0xb8c2d8, flatShading: true });
    const crysMat = new THREE.MeshPhongMaterial({ color: 0x62dcff, emissive: 0x2090e0, emissiveIntensity: 0.9, shininess: 140, flatShading: true });
    const runeMat = new THREE.MeshBasicMaterial({ color: 0x70e0ff, transparent: true, opacity: 0.45, side: THREE.DoubleSide });

    // 大地（石畳の遺跡台地）
    const ground = new THREE.Mesh(new THREE.CylinderGeometry(135, 145, 4, 24), floorMat);
    ground.position.y = -1.9; g.add(ground);

    // 中央の古代星紋祭壇
    const dais = new THREE.Mesh(new THREE.CylinderGeometry(18, 20, 0.5, 16), marbleMat);
    dais.position.y = 0.25; g.add(dais);
    const rune = new THREE.Mesh(new THREE.RingGeometry(11, 14.5, 32), runeMat);
    rune.rotation.x = -Math.PI / 2; rune.position.y = 0.54; g.add(rune);
    const runeIn = new THREE.Mesh(new THREE.RingGeometry(4.5, 6.2, 24), runeMat);
    runeIn.rotation.x = -Math.PI / 2; runeIn.position.y = 0.55; g.add(runeIn);
    EX.anims.push({ kind: 'spin', obj: rune, spd: 0.22 });
    EX.anims.push({ kind: 'spin', obj: runeIn, spd: -0.35 });

    // 周囲の神殿列柱（16本、一部は崩れた遺跡感）
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const rad = 28;
      const px = Math.cos(a) * rad, pz = Math.sin(a) * rad;
      const broken = i % 3 === 1;
      const h = broken ? 5 + (i % 4) * 1.4 : 13;
      const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, h, 8), stoneMat);
      pil.position.set(px, h / 2, pz); g.add(pil);
      if (!broken) {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.7, 2.6), marbleMat);
        cap.position.set(px, h + 0.35, pz); g.add(cap);
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), crysMat);
        orb.position.set(px, h + 1.8, pz); g.add(orb);
        EX.anims.push({ kind: 'float', obj: orb, baseY: h + 1.8, amp: 0.55, spd: 2.0, ph: i });
      }
    }

    // 空に浮かぶ巨大浮遊クリスタル＆遺跡ブロック群
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + 0.2;
      const rad = 42 + (i % 3) * 18;
      const y = 10 + (i % 5) * 4.5;
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(2.2 + (i % 3) * 0.9, 0), crysMat);
      c.scale.set(0.65, 1.8, 0.65);
      c.position.set(Math.cos(a) * rad, y, Math.sin(a) * rad);
      g.add(c);
      EX.anims.push({ kind: 'float', obj: c, baseY: y, amp: 1.4, spd: 1.1 + (i % 3) * 0.3, ph: i * 0.9 });
    }

    // 外周の遺跡壁アーチ
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const w = new THREE.Mesh(new THREE.BoxGeometry(14, 7 + (i % 3) * 3, 2.5), stoneMat);
      w.position.set(Math.cos(a) * 86, 3.5, Math.sin(a) * 86);
      w.rotation.y = -a + Math.PI / 2;
      g.add(w);
    }

    // 帰還ポータル（南側）
    makePortalGate(g, 0, 0, 56, 0x70e890, '駆け出しの町へ戻る', 0);

    IK.scene.add(g);
    EX.stages.ruins = g;
  }

  // ---- 2. 紅蓮の火山渓谷 (volcano) ----
  function buildVolcano() {
    const g = new THREE.Group(); g.visible = false;
    const rockMat = new THREE.MeshLambertMaterial({ color: 0x2d2428, flatShading: true });
    const darkRock = new THREE.MeshLambertMaterial({ color: 0x1d171c, flatShading: true });
    const lavaMat = new THREE.MeshBasicMaterial({ color: 0xff4c12 });
    const glowMat = new THREE.MeshPhongMaterial({ color: 0xff7a20, emissive: 0xff3b08, emissiveIntensity: 1.0, flatShading: true });

    // 溶岩の海（下層）
    const lava = new THREE.Mesh(new THREE.CircleGeometry(155, 28), lavaMat);
    lava.rotation.x = -Math.PI / 2; lava.position.y = -0.35; g.add(lava);
    EX.anims.push({ kind: 'lava', mat: lavaMat });

    // 中央の黒曜石ボス闘技場プラットフォーム
    const arena = new THREE.Mesh(new THREE.CylinderGeometry(30, 34, 1.4, 14), rockMat);
    arena.position.y = -0.35; g.add(arena);

    // 入口から闘技場へ渡る溶岩上の石橋
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(16, 1.2, 68), rockMat);
    bridge.position.set(0, -0.3, 34); g.add(bridge);
    for (let z = 22; z <= 58; z += 9) {
      for (const sx of [-7.5, 7.5]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.2, 1.1), darkRock);
        post.position.set(sx, 1.6, z); g.add(post);
        const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), glowMat);
        flame.position.set(sx, 3.7, z); g.add(flame);
        EX.anims.push({ kind: 'float', obj: flame, baseY: 3.7, amp: 0.25, spd: 4.5, ph: z });
      }
    }

    // 周囲の黒曜石スパイク＆火山峰
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const rad = 46 + (i % 4) * 16;
      const h = 16 + (i % 5) * 9;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(6 + (i % 3) * 3, h, 6), i % 2 ? rockMat : darkRock);
      spire.position.set(Math.cos(a) * rad, h / 2 - 1, Math.sin(a) * rad);
      spire.rotation.z = ((i % 3) - 1) * 0.14;
      g.add(spire);
    }

    // 舞い上がる火の粉パーティクル（軽量Points）
    const pCount = 260;
    const pos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      pos[i * 3] = (rand() - 0.5) * 140;
      pos[i * 3 + 1] = rand() * 34;
      pos[i * 3 + 2] = (rand() - 0.5) * 140;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const embers = new THREE.Points(pGeo, new THREE.PointsMaterial({ color: 0xff8a30, size: 0.55, transparent: true, opacity: 0.85 }));
    g.add(embers);
    EX.anims.push({ kind: 'embers', pts: embers });

    // 帰還ポータル（石橋の南端）
    makePortalGate(g, 0, 0.3, 62, 0x70e890, '駆け出しの町へ戻る', 0);

    IK.scene.add(g);
    EX.stages.volcano = g;
  }

  // ---- 3. 星天の無限闘技場 (abyss) ----
  function buildAbyss() {
    const g = new THREE.Group(); g.visible = false;
    const floorMat = new THREE.MeshPhongMaterial({ color: 0x16142a, specular: 0x6048a8, shininess: 60, flatShading: true });
    const pillarMat = new THREE.MeshLambertMaterial({ color: 0x2a2448, flatShading: true });
    const neonMat = new THREE.MeshPhongMaterial({ color: 0xc070ff, emissive: 0x8030ff, emissiveIntensity: 1.0, flatShading: true });
    const cyanMat = new THREE.MeshBasicMaterial({ color: 0x62e8ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide });

    // 円形コロシアム床
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(72, 74, 2, 32), floorMat);
    floor.position.y = -1.0; g.add(floor);

    // 床の巨大星辰魔法陣（二重リング）
    const r1 = new THREE.Mesh(new THREE.RingGeometry(24, 25.4, 48), cyanMat);
    r1.rotation.x = -Math.PI / 2; r1.position.y = 0.05; g.add(r1);
    const r2 = new THREE.Mesh(new THREE.RingGeometry(48, 49.6, 48), new THREE.MeshBasicMaterial({ color: 0xc070ff, transparent: true, opacity: 0.45, side: THREE.DoubleSide }));
    r2.rotation.x = -Math.PI / 2; r2.position.y = 0.05; g.add(r2);
    EX.anims.push({ kind: 'spin', obj: r1, spd: 0.18 });
    EX.anims.push({ kind: 'spin', obj: r2, spd: -0.12 });

    // 外周12本の星天柱＋蒼炎の篝火
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const rad = 64;
      const pil = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.5, 18, 8), pillarMat);
      pil.position.set(Math.cos(a) * rad, 9, Math.sin(a) * rad); g.add(pil);
      const fire = new THREE.Mesh(new THREE.OctahedronGeometry(1.3, 0), neonMat);
      fire.position.set(Math.cos(a) * rad, 19.6, Math.sin(a) * rad); g.add(fire);
      EX.anims.push({ kind: 'float', obj: fire, baseY: 19.6, amp: 0.7, spd: 2.5, ph: i });
    }

    // 星空＆オーロラリング（頭上高く）
    const sCount = 500;
    const sPos = new Float32Array(sCount * 3);
    for (let i = 0; i < sCount; i++) {
      const th = rand() * Math.PI * 2, ph = rand() * Math.PI * 0.45;
      const R = 180 + rand() * 60;
      sPos[i * 3] = Math.cos(th) * Math.cos(ph) * R;
      sPos[i * 3 + 1] = 18 + Math.sin(ph) * R;
      sPos[i * 3 + 2] = Math.sin(th) * Math.cos(ph) * R;
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    g.add(new THREE.Points(sGeo, new THREE.PointsMaterial({ color: 0xe8f0ff, size: 1.3 })));

    const aurora = new THREE.Mesh(
      new THREE.TorusGeometry(110, 5.5, 6, 48),
      new THREE.MeshBasicMaterial({ color: 0x56f0d0, transparent: true, opacity: 0.24, side: THREE.DoubleSide })
    );
    aurora.position.y = 65; aurora.rotation.x = Math.PI / 2 + 0.16; g.add(aurora);
    EX.anims.push({ kind: 'spin', obj: aurora, spd: 0.08 });

    // 中央のウェーブ開始祭壇
    const altar = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.4, 1.3, 8), pillarMat);
    altar.position.set(0, 0.65, 0); g.add(altar);
    const altarCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.1, 0), neonMat);
    altarCrystal.position.set(0, 2.8, 0); g.add(altarCrystal);
    EX.anims.push({ kind: 'float', obj: altarCrystal, baseY: 2.8, amp: 0.4, spd: 2.8, ph: 0 });
    const aSign = makeSign('［E］ウェーブ挑戦を開始', 'rgba(18,12,32,0.88)', '#d088ff');
    if (aSign) { aSign.position.set(0, 4.7, 0); g.add(aSign); }

    // 帰還ポータル（南側）
    makePortalGate(g, 0, 0, 52, 0x70e890, '駆け出しの町へ戻る', 0);

    IK.scene.add(g);
    EX.stages.abyss = g;
  }

  // ---- 駆け出しの町の広場に3色の異界転移門ハブを設置 ----
  function buildTownPortals() {
    if (!IK.town) return;
    makePortalGate(IK.town, -15, 0, -14, 0x48b8ff, '蒼穹の古代遺跡', 0.25);
    makePortalGate(IK.town, 0, 0, -18, 0xff5220, '紅蓮の火山渓谷', 0);
    makePortalGate(IK.town, 15, 0, -14, 0xb866ff, '星天の無限闘技場', -0.25);
  }

  EX.ensureBuilt = function () {
    if (EX.built || !IK.scene) return;
    EX.built = true;
    if (W.cols) { W.cols.ruins = W.cols.ruins || []; W.cols.volcano = W.cols.volcano || []; W.cols.abyss = W.cols.abyss || []; }
    buildTownPortals();
    buildRuins();
    buildVolcano();
    buildAbyss();
  };

  // ---- ステージ入場時の敵配置 ----
  EX.populateStage = function (area) {
    if (area === 'ruins') {
      IK.spawnEnemy('golem', -20, 10, 'ruins');
      IK.spawnEnemy('golem', 20, 10, 'ruins');
      IK.spawnEnemy('wisp', -14, -8, 'ruins');
      IK.spawnEnemy('wisp', 14, -8, 'ruins');
      IK.spawnEnemy('wisp', 0, 16, 'ruins');
      IK.spawnEnemy('boss_guardian', 0, -16, 'ruins_boss');
    } else if (area === 'volcano') {
      IK.spawnEnemy('magma_slime', -12, 18, 'volcano');
      IK.spawnEnemy('magma_slime', 12, 18, 'volcano');
      IK.spawnEnemy('flame_knight', -15, -4, 'volcano');
      IK.spawnEnemy('flame_knight', 15, -4, 'volcano');
      IK.spawnEnemy('boss_dragon', 0, -18, 'volcano_boss');
    } else if (area === 'abyss') {
      EX.wave.active = false;
      EX.wave.num = 0;
      EX.wave.waitT = 0;
    }
  };

  // ---- 闘技場ウェーブシステム ----
  const WAVES = [
    { name: 'Wave 1: 魔物襲来', list: [['goblin', 3], ['cabbage', 3], ['wisp', 2]] },
    { name: 'Wave 2: 古代と炎の混成軍', list: [['golem', 2], ['magma_slime', 2], ['skeleton', 3]] },
    { name: 'Wave 3: 精鋭騎士団', list: [['flame_knight', 3], ['lynx', 2], ['wisp', 3]] },
    { name: 'Wave 4: 遺跡＆火山ボス同時降臨！', list: [['boss_guardian', 1], ['boss_dragon', 1]] },
    { name: 'FINAL WAVE 5: 星界の魔王 降臨！', list: [['boss_demon', 1], ['wisp', 3]] }
  ];

  EX.startArenaWave = function (nextNum) {
    const wv = EX.wave;
    const num = nextNum || 1;
    wv.active = true;
    wv.num = num;
    wv.waitT = 0;
    const def = WAVES[Math.min(num - 1, WAVES.length - 1)];
    const extra = num > WAVES.length ? num - WAVES.length : 0;
    ui('banner', def.name + (extra ? ' +' + extra : ''), 'すべての敵を倒せ！', true, '星天の無限闘技場');
    snd('upgrade');
    let idx = 0;
    for (const [type, cnt] of def.list) {
      const total = cnt + (extra && !D.ENEMIES[type].boss ? extra : 0);
      for (let i = 0; i < total; i++) {
        const a = (idx++ / 9) * Math.PI * 2 + rand() * 0.4;
        const r = D.ENEMIES[type].boss ? 22 : 16 + rand() * 14;
        const en = IK.spawnEnemy(type, Math.cos(a) * r, Math.sin(a) * r, 'abyss_wave');
        en.state = 'chase'; en.alert = 99;
      }
    }
  };

  EX.updateStageTick = function (dt) {
    const rt = IK.rt;
    if (!rt) return;
    const t = rt.t || 0;
    // ステージ内アニメーション
    for (const a of EX.anims) {
      if (a.kind === 'portal') {
        a.ring.rotation.z = t * 1.4 + a.t0;
        a.disc.material.opacity = 0.55 + Math.sin(t * 3 + a.t0) * 0.2;
      } else if (a.kind === 'spin') {
        a.obj.rotation.z = t * a.spd;
      } else if (a.kind === 'float') {
        a.obj.position.y = a.baseY + Math.sin(t * a.spd + a.ph) * a.amp;
        a.obj.rotation.y = t * 0.8 + a.ph;
      } else if (a.kind === 'lava') {
        const k = 0.5 + 0.5 * Math.sin(t * 2.2);
        a.mat.color.setRGB(1.0, 0.24 + k * 0.16, 0.04 + k * 0.05);
      } else if (a.kind === 'embers' && rt.area === 'volcano') {
        const attr = a.pts.geometry.attributes.position;
        for (let i = 0; i < attr.count; i++) {
          let y = attr.getY(i) + dt * (2.5 + (i % 4) * 0.7);
          if (y > 34) y = 0.5;
          attr.setY(i, y);
        }
        attr.needsUpdate = true;
      }
    }
    // 闘技場ウェーブ進行チェック
    if (rt.area === 'abyss' && EX.wave.active) {
      const alive = rt.enemies.filter(e => !e.dead).length;
      if (alive === 0) {
        if (EX.wave.waitT <= 0) {
          const ik = K();
          const rewardG = 250 * EX.wave.num;
          const rewardExp = 150 * EX.wave.num;
          ik.gold += rewardG;
          IK.gainExp(rewardExp);
          ik.hp = IK.maxHp(ik);
          ik.mp = IK.maxMp(ik);
          EX.wave.best = Math.max(EX.wave.best, EX.wave.num);
          ui('msg', 'Wave ' + EX.wave.num + ' クリア！ 報酬 ' + rewardG + 'G・HP/MP全回復！（次のウェーブまで3秒）', 'good');
          snd('upgrade');
          EX.wave.waitT = 3.2;
        } else {
          EX.wave.waitT -= dt;
          if (EX.wave.waitT <= 0) EX.startArenaWave(EX.wave.num + 1);
        }
      }
    }
  };

  // ---- ステージ移動トランジション ----
  EX.goStage = function (targetArea) {
    if (IK.transit) return;
    const stInfo = D.EX_STAGES[targetArea];
    const title = stInfo ? stInfo.name : D.TOWN_NAME;
    const sub = stInfo ? stInfo.sub : '駆け出しの町へ帰還する';
    IK.transit = true;
    IK.whiteFade('<div class="fbig">' + title + '</div><div class="fsub">' + sub + '</div>', 900, () => {
      IK.transit = false;
      IK.setArea(targetArea);
      ui('banner', title, sub, true, stInfo ? '新領域' : '帰還');
      if (targetArea === 'abyss') ui('tip', '中央の紫の祭壇を［E］で調べるとウェーブ挑戦（全5Wave＋無限）が始まります！');
      IK.save();
    });
  };

  // ---- IK.spawnPoint / IK.setArea フック ----
  const origSpawnPoint = IK.spawnPoint;
  IK.spawnPoint = function (area, misplace) {
    if (D.EX_STAGES[area]) return Object.assign({}, D.EX_STAGES[area].spawn);
    return origSpawnPoint(area, misplace);
  };

  const origSetArea = IK.setArea;
  IK.setArea = function (area, pos) {
    origSetArea(area, pos);
    EX.ensureBuilt();
    for (const k in EX.stages) EX.stages[k].visible = (area === k);
    if (D.EX_STAGES[area]) {
      EX.populateStage(area);
    }
  };

  // ---- 環境光・空色フック ----
  const origUpdateEnv = IK.updateEnv;
  IK.updateEnv = function () {
    const rt = IK.rt, sc = IK.scene;
    if (!sc || !rt) return origUpdateEnv();
    if (rt.area === 'ruins') {
      sc.background.setRGB(0.18, 0.16, 0.34);
      sc.fog.color.setRGB(0.24, 0.20, 0.42);
      sc.fog.near = 45; sc.fog.far = 230;
      IK.hemi.intensity = 0.72; IK.sun.intensity = 0.85;
      IK.sun.position.set(-70, 90, 50);
      return;
    }
    if (rt.area === 'volcano') {
      sc.background.setRGB(0.24, 0.06, 0.04);
      sc.fog.color.setRGB(0.32, 0.09, 0.05);
      sc.fog.near = 35; sc.fog.far = 210;
      IK.hemi.intensity = 0.65; IK.sun.intensity = 0.95;
      IK.sun.position.set(40, 80, -30);
      return;
    }
    if (rt.area === 'abyss') {
      sc.background.setRGB(0.03, 0.03, 0.09);
      sc.fog.color.setRGB(0.06, 0.04, 0.16);
      sc.fog.near = 50; sc.fog.far = 260;
      IK.hemi.intensity = 0.68; IK.sun.intensity = 0.75;
      IK.sun.position.set(20, 100, 30);
      return;
    }
    return origUpdateEnv();
  };

  // ---- ポータル＆闘技場祭壇の［E］インタラクト ----
  EX.checkInteract = function () {
    const rt = IK.rt, p = IK.p;
    if (!rt || !p) return null;
    const spots = [];
    if (rt.area === 'town') {
      spots.push({ x: -15, z: -14, label: '蒼穹の古代遺跡へ転移', act: () => EX.goStage('ruins') });
      spots.push({ x: 0, z: -18, label: '紅蓮の火山渓谷へ転移', act: () => EX.goStage('volcano') });
      spots.push({ x: 15, z: -14, label: '星天の無限闘技場へ転移', act: () => EX.goStage('abyss') });
    } else if (rt.area === 'ruins') {
      spots.push({ x: 0, z: 56, label: '駆け出しの町へ戻る', act: () => EX.goStage('town') });
    } else if (rt.area === 'volcano') {
      spots.push({ x: 0, z: 62, label: '駆け出しの町へ戻る', act: () => EX.goStage('town') });
    } else if (rt.area === 'abyss') {
      spots.push({ x: 0, z: 52, label: '駆け出しの町へ戻る', act: () => EX.goStage('town') });
      if (!EX.wave.active) {
        spots.push({ x: 0, z: 0, label: '星天の闘技場ウェーブ挑戦を開始する', act: () => EX.startArenaWave(1) });
      }
    }
    let best = null, bd = 5.2;
    for (const s of spots) {
      const d = Math.hypot(s.x - p.x, s.z - p.z);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  };
})(SKY);
