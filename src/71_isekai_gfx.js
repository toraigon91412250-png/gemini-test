/* ==== 71_isekai_gfx.js ====
 * 隠しエリア：描画と地形（天界・町・人物・敵の模型）
 * build.py が番号順につないで 灰空の航路.html を作る。どこに何があるかは README.md を参照。
 */
/* 灰空の航路 — 隠しエリア 描画と地形（天界・駆け出しの町） */
(function (S) {
  const D = S.IKD;
  const IK = S.isekai = S.isekai || {};
  const W = IK.W = {}; // 世界（地形・建物・当たり判定）

  // ---- 地形 ----
  W.BOUND = 370;
  W.TOWN = 80;            // 町の城壁（正方形の半分の長さ）
  W.HILL = { x: 250, z: -60, h: 22, r: 55 };
  W.TARGET = { x: 312, z: -96 };   // 爆裂魔法の的になる岩
  W.PLAZA = { x: 0, z: 6 };
  W.STAIRS = { x: 0, z: -100 };
  W.ZONES = [
    { id: 'farm', name: 'キャベツ畑', x: -60, z: 170, r: 42, type: 'cabbage', n: 10, questN: 18, quest: 'q_cabbage' },
    { id: 'grass', name: '南の草原', x: 95, z: 185, r: 70, type: 'frog', n: 4, quests: { q_frog: 6, q_frog2: 9 } },
    { id: 'woods', name: '街道の林', x: 205, z: 95, r: 34, type: 'goblin', n: 5, quests: { q_goblin: 7, q_goblin2: 12, q_fang: 9 } },
    { id: 'grave', name: '古い墓地', x: -170, z: 70, r: 22, type: 'skeleton', n: 4, night: true, quests: { q_skeleton: 6, q_skeleton2: 10, q_bone: 7 } },
    { id: 'rocks', name: '西の岩場', x: -255, z: -150, r: 34, type: 'lynx', n: 2, minLv: 5, quest: 'q_lynx', questN: 3 },
    { id: 'marsh', name: '湿った草原の奥', x: 150, z: 300, r: 22, type: 'frogking', n: 1, onlyQuest: 'q_boss' }
  ];
  W.HERBS = [[40, 140], [130, 140], [170, 220], [60, 245], [10, 205], [140, 260], [-20, 120], [190, 165], [100, 110], [-110, 125]];
  let noise = null;
  W.groundAt = function (x, z) {
    if (IK.rt && IK.rt.area === 'heaven') return 0;
    return W.townGround(x, z);
  };
  W.townGround = function (x, z) {
    if (!noise) noise = S.makeSimplex(4242);
    const ax = Math.abs(x), az = Math.abs(z);
    const dTown = Math.max(ax, az);
    let h = 0;
    const k = S.smoothstep(W.TOWN + 4, W.TOWN + 40, dTown);
    if (k > 0) h += (noise(x * 0.011, z * 0.011) * 2.2 + noise(x * 0.03, z * 0.03) * 0.6) * k;
    const hx = x - W.HILL.x, hz = z - W.HILL.z;
    h += W.HILL.h * Math.exp(-(hx * hx + hz * hz) / (W.HILL.r * W.HILL.r));
    // 道は少し平らに
    return h;
  };

  // ---- 道の判定（地面の色分け用） ----
  function roadK(x, z) {
    // 南門から畑・草原へ
    let k = 0;
    if (z > W.TOWN - 2 && z < 230) { const cx = Math.sin(z * 0.02) * 8; k = Math.max(k, 1 - S.smoothstep(2.5, 4, Math.abs(x - cx))); }
    if (z > 120 && z < 135 && x > -90 && x < 140) k = Math.max(k, 1 - S.smoothstep(2.2, 3.5, Math.abs(z - 128 - Math.sin(x * 0.03) * 3)));
    // 東門から丘へ
    if (x > W.TOWN - 2 && x < 250) { const cz = -60 * S.smoothstep(100, 240, x) + Math.sin(x * 0.03) * 3; k = Math.max(k, 1 - S.smoothstep(2.5, 4, Math.abs(z - cz))); }
    // 北門から光の階段へ
    if (z < -W.TOWN + 2 && z > W.STAIRS.z - 4 && Math.abs(x) < 4) k = 1;
    return k;
  }

  IK.mat = function (c, o) { return new THREE.MeshLambertMaterial(Object.assign({ color: c, flatShading: true }, o || {})); };
  const MC = {};
  function M(c) { return MC[c] || (MC[c] = IK.mat(c)); }
  function box(parent, w, h, d, c, x, y, z, ry) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof c === 'number' ? M(c) : c);
    m.position.set(x, y, z); if (ry) m.rotation.y = ry;
    parent.add(m); return m;
  }
  function cyl(parent, rt, rb, h, c, x, y, z, seg) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 8), typeof c === 'number' ? M(c) : c);
    m.position.set(x, y, z); parent.add(m); return m;
  }
  function sph(parent, r, c, x, y, z, seg) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg || 8, Math.max(4, (seg || 8) - 2)), typeof c === 'number' ? M(c) : c);
    m.position.set(x, y, z); parent.add(m); return m;
  }
  IK.box = box; IK.cyl = cyl; IK.sph = sph; IK.M = M;

  // 切妻屋根
  function gableRoof(w, d, h, over) {
    const hw = w / 2 + over, hd = d / 2 + over;
    const p = [
      // 左の斜面
      -hw, 0, -hd, 0, h, -hd, 0, h, hd, -hw, 0, -hd, 0, h, hd, -hw, 0, hd,
      // 右の斜面
      hw, 0, -hd, hw, 0, hd, 0, h, hd, hw, 0, -hd, 0, h, hd, 0, h, -hd,
      // 妻側
      -hw, 0, hd, 0, h, hd, hw, 0, hd, -hw, 0, -hd, hw, 0, -hd, 0, h, -hd,
      // 底
      -hw, 0, -hd, -hw, 0, hd, hw, 0, hd, -hw, 0, -hd, hw, 0, hd, hw, 0, -hd
    ];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.computeVertexNormals();
    return g;
  }

  // ---- 当たり判定 ----
  W.cols = { heaven: [], town: [] };
  function addBox(area, x, z, hw, hd, y0, y1, tag) { W.cols[area].push({ t: 'b', x, z, hw, hd, y0, y1, tag }); }
  function addCirc(area, x, z, r, y0, y1) { W.cols[area].push({ t: 'c', x, z, r, y0, y1 }); }
  W.addBox = addBox;
  W.collide = function (pos, r, h, cols, stepUp) {
    let floor = W.groundAt(pos.x, pos.z);
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < cols.length; i++) {
        const c = cols[i];
        if (c.off) continue;
        const feet = pos.y, head = pos.y + h;
        if (c.t === 'b') {
          const dx = pos.x - c.x, dz = pos.z - c.z, ex = c.hw + r, ez = c.hd + r;
          if (Math.abs(dx) >= ex || Math.abs(dz) >= ez) continue;
          if (feet >= c.y1 - stepUp) { if (Math.abs(dx) < c.hw + r * 0.6 && Math.abs(dz) < c.hd + r * 0.6 && c.y1 > floor) floor = c.y1; continue; }
          if (head <= c.y0 || feet >= c.y1) continue;
          const px = ex - Math.abs(dx), pz = ez - Math.abs(dz);
          if (px < pz) pos.x = c.x + (dx < 0 ? -1 : 1) * ex; else pos.z = c.z + (dz < 0 ? -1 : 1) * ez;
        } else {
          const dx = pos.x - c.x, dz = pos.z - c.z, d2 = dx * dx + dz * dz, rr = c.r + r;
          if (d2 >= rr * rr) continue;
          if (feet >= c.y1 - stepUp) { if (d2 < (c.r + r * 0.4) ** 2 && c.y1 > floor) floor = c.y1; continue; }
          if (head <= c.y0 || feet >= c.y1) continue;
          const d = Math.sqrt(d2) || 0.001;
          pos.x = c.x + dx / d * rr; pos.z = c.z + dz / d * rr;
        }
      }
    }
    return floor;
  };

  // ---- 名札 ----
  function nameTag(text, color) {
    if (typeof document === 'undefined') return null;
    const cv = document.createElement('canvas');
    const ctx = cv.getContext && cv.getContext('2d');
    if (!ctx || !ctx.fillText) return null;
    cv.width = 256; cv.height = 64;
    ctx.font = 'bold 30px "Zen Kaku Gothic New", "Yu Gothic", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(20,18,14,0.55)';
    const w = Math.min(250, ctx.measureText(text).width + 28);
    ctx.fillRect(128 - w / 2, 10, w, 44);
    ctx.fillStyle = color || '#f4ecd8';
    ctx.fillText(text, 128, 33);
    const tex = new THREE.CanvasTexture(cv);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true, fog: false }));
    sp.scale.set(2.4, 0.6, 1);
    return sp;
  }
  IK.nameTag = nameTag;

  // ---- 人物 ----
  IK.makePerson = function (o) {
    const g = new THREE.Group();
    const s = o.scale || 1;
    const body = new THREE.Group(); g.add(body);
    const skin = o.skin || 0xf0c8a0, cloth = o.cloth || 0x6a5a48, cloth2 = o.cloth2 || 0x3a3028;
    const legL = box(body, 0.2, 0.8, 0.22, cloth2, -0.13, 0.4, 0), legR = box(body, 0.2, 0.8, 0.22, cloth2, 0.13, 0.4, 0);
    if (o.dress) { const sk = cyl(body, 0.24, 0.48, 0.95, cloth, 0, 0.5, 0, 10); sk.userData.skirt = true; }
    box(body, 0.5, 0.62, 0.3, cloth, 0, 1.12, 0);
    const armL = new THREE.Group(), armR = new THREE.Group();
    armL.position.set(-0.32, 1.4, 0); armR.position.set(0.32, 1.4, 0);
    box(armL, 0.14, 0.6, 0.16, o.sleeve || cloth, 0, -0.28, 0); box(armR, 0.14, 0.6, 0.16, o.sleeve || cloth, 0, -0.28, 0);
    sph(armL, 0.07, skin, 0, -0.6, 0, 6); sph(armR, 0.07, skin, 0, -0.6, 0, 6);
    body.add(armL); body.add(armR);
    const head = new THREE.Group(); head.position.set(0, 1.62, 0); body.add(head);
    sph(head, 0.2, skin, 0, 0, 0, 10);
    box(head, 0.05, 0.05, 0.02, 0x201810, -0.07, 0.02, 0.19); box(head, 0.05, 0.05, 0.02, 0x201810, 0.07, 0.02, 0.19);
    if (o.eye) { box(head, 0.05, 0.05, 0.025, o.eye, -0.07, 0.02, 0.192); box(head, 0.05, 0.05, 0.025, o.eye, 0.07, 0.02, 0.192); }
    const hair = o.hair || 0x4a3020;
    if (o.hairStyle !== 'bald') {
      const cap = sph(head, 0.215, hair, 0, 0.05, -0.02, 10); cap.scale.set(1.02, 0.85, 1.02);
      box(head, 0.4, 0.12, 0.1, hair, 0, 0.13, 0.15);
    }
    if (o.hairStyle === 'long') { box(head, 0.4, 0.62, 0.12, hair, 0, -0.28, -0.14); }
    if (o.hairStyle === 'twin') { const a = sph(head, 0.11, hair, -0.24, -0.1, -0.05, 6); a.scale.y = 2.2; const b = sph(head, 0.11, hair, 0.24, -0.1, -0.05, 6); b.scale.y = 2.2; }
    if (o.hairStyle === 'bun') { sph(head, 0.11, hair, 0, 0.18, -0.16, 6); }
    if (o.hairStyle === 'short') { box(head, 0.38, 0.22, 0.1, hair, 0, -0.02, -0.16); }
    if (o.beard) { const bd = box(head, 0.32, 0.26, 0.12, o.beard, 0, -0.2, 0.15); bd.rotation.x = -0.15; }
    if (o.hat === 'witch') {
      cyl(head, 0.42, 0.42, 0.03, o.hatCol || 0x3a2050, 0, 0.18, 0, 14);
      const c = cyl(head, 0.0, 0.2, 0.55, o.hatCol || 0x3a2050, 0, 0.45, -0.04, 10); c.rotation.x = -0.25;
      if (o.hatBand) cyl(head, 0.205, 0.205, 0.06, o.hatBand, 0, 0.21, 0, 10);
    } else if (o.hat === 'cap') {
      const c = sph(head, 0.23, o.hatCol || 0x705030, 0, 0.1, 0, 8); c.scale.set(1, 0.55, 1);
    } else if (o.hat === 'veil') {
      const c = sph(head, 0.24, o.hatCol || 0xf4f0e8, 0, 0.04, -0.03, 10); c.scale.set(1, 1, 1.05);
      box(head, 0.46, 0.6, 0.08, o.hatCol || 0xf4f0e8, 0, -0.25, -0.18);
    }
    if (o.halo) {
      const h = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 6, 20), new THREE.MeshBasicMaterial({ color: 0xffe9a0 }));
      h.rotation.x = Math.PI / 2; h.position.set(0, 0.42, 0); head.add(h); g.userData.halo = h;
    }
    if (o.apron) box(body, 0.44, 0.6, 0.02, o.apron, 0, 0.95, 0.165);
    if (o.staff) {
      // 木の杖の3Dモデル（68_weapon_models.js）を、右手に持たせる。作れない環境（テストなど）では前の「棒と玉」
      const NS = S.NPC_STAFF, WMd = S.WEAPON_MODELS;
      let api = null;
      if (WMd && WMd.ok()) { try { api = WMd.createStaff(NS.quality); } catch (e) { if (typeof console !== 'undefined') console.warn('ニーナの杖を作れなかった', e); api = null; } }
      if (api) {
        const hold = new THREE.Group(); hold.name = 'npcStaff';
        hold.position.set(NS.x, NS.y, NS.z); hold.rotation.set(NS.rx, NS.ry, NS.rz); hold.scale.setScalar(NS.scale);
        hold.add(api.group); armR.add(hold);
        if (o.staffGem != null) { api.setColor(o.staffGem); api.baseGem = o.staffGem; }
        g.userData.staffApi = api;
      } else { const st = cyl(armR, 0.03, 0.03, 1.7, 0x6a4a2a, 0.02, -0.4, 0.1, 6); st.rotation.x = 0.15; sph(armR, 0.08, o.staffGem || 0xd04020, 0.02, 0.45, 0.22, 6); }
    }
    if (o.cape) { const c = box(body, 0.54, 1.1, 0.04, o.cape, 0, 0.95, -0.18); c.rotation.x = 0.08; }
    if (o.wings) {
      const wm = IK.mat(0xfffaf0, { side: THREE.DoubleSide });
      const w1 = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.0), wm); w1.position.set(-0.35, 1.3, -0.25); w1.rotation.set(0, 0.6, 0.25); body.add(w1);
      const w2 = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.0), wm); w2.position.set(0.35, 1.3, -0.25); w2.rotation.set(0, -0.6, -0.25); body.add(w2);
    }
    g.scale.setScalar(s);
    g.userData.armL = armL; g.userData.armR = armR; g.userData.body = body; g.userData.head = head; g.userData.legs = [legL, legR];
    if (o.name) { const tag = nameTag(o.name, o.tagCol); if (tag) { tag.position.set(0, 2.25, 0); g.add(tag); g.userData.tag = tag; } }
    return g;
  };

  // ---- 敵の模型 ----
  IK.makeEnemyModel = function (type) {
    const g = new THREE.Group();
    const legs = [];
    if (type === 'cabbage') {
      const c = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 1), M(0x8fcf5a)); g.add(c);
      for (let i = 0; i < 5; i++) { const l = sph(g, 0.3, 0x6fb040, Math.cos(i * 1.26) * 0.3, -0.05, Math.sin(i * 1.26) * 0.3, 6); l.scale.set(1, 0.5, 1); legs.push(l); }
      box(g, 0.06, 0.08, 0.02, 0x101010, -0.12, 0.08, 0.43); box(g, 0.06, 0.08, 0.02, 0x101010, 0.12, 0.08, 0.43);
    } else if (type === 'frog' || type === 'frogking' || type === 'summonfrog') {
      const col = type === 'frogking' ? 0x6a7a3a : type === 'summonfrog' ? 0x8a6aa0 : 0x7a9050;
      const b = sph(g, 1, col, 0, 1.0, 0, 10); b.scale.set(1.3, 0.9, 1.6);
      const belly = sph(g, 0.9, 0xd8d0a0, 0, 0.85, 0.35, 8); belly.scale.set(1.05, 0.7, 1.2);
      sph(g, 0.3, col, -0.55, 1.75, 0.8, 8); sph(g, 0.3, col, 0.55, 1.75, 0.8, 8);
      sph(g, 0.16, 0x101010, -0.6, 1.85, 1.0, 6); sph(g, 0.16, 0x101010, 0.6, 1.85, 1.0, 6);
      const mouth = box(g, 1.4, 0.06, 0.05, 0x3a2020, 0, 1.05, 1.55); g.userData.mouth = mouth;
      for (const sx of [-1, 1]) { const l = box(g, 0.4, 0.4, 1.3, col, sx * 1.1, 0.35, -0.6); legs.push(l); const f = box(g, 0.3, 0.5, 0.3, col, sx * 0.8, 0.3, 1.0); legs.push(f); }
      if (type === 'frogking') {
        const cr = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.55, 0.4, 8, 1, true), IK.mat(0xe0b030, { side: THREE.DoubleSide }));
        cr.position.set(0, 2.0, 0.2); g.add(cr);
      }
      if (type === 'frogking') g.scale.setScalar(2.0); else if (type === 'summonfrog') g.scale.setScalar(1.4); else g.scale.setScalar(1.0);
    } else if (type === 'lynx') {
      // H: 牙ひげの山猫（四つ足。体の前後の足を legs に入れて、歩くと揺れる）
      const fur = 0xa88a58, dark = 0x5a4630;
      const b = box(g, 0.7, 0.62, 1.5, fur, 0, 0.8, 0); sph(g, 0.34, fur, 0, 0.82, 0.78, 8).scale.set(1, 0.9, 1.1);
      const head = sph(g, 0.34, fur, 0, 1.05, 1.15, 8); head.scale.set(1.1, 0.9, 1);
      box(g, 0.1, 0.22, 0.08, dark, -0.2, 1.34, 1.1); box(g, 0.1, 0.22, 0.08, dark, 0.2, 1.34, 1.1);
      box(g, 0.05, 0.05, 0.03, 0xffd040, -0.14, 1.1, 1.46); box(g, 0.05, 0.05, 0.03, 0xffd040, 0.14, 1.1, 1.46);
      box(g, 0.05, 0.38, 0.04, 0xf0e8d0, -0.1, 0.78, 1.46); box(g, 0.05, 0.38, 0.04, 0xf0e8d0, 0.1, 0.78, 1.46);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) legs.push(box(g, 0.16, 0.7, 0.18, dark, sx * 0.26, 0.35, sz * 0.55));
      const tl = box(g, 0.1, 0.1, 0.9, fur, 0, 1.0, -1.1); tl.rotation.x = 0.5;
      box(g, 0.72, 0.1, 1.4, dark, 0, 1.12, 0);   // 背中の縞
    } else if (type === 'goblin') {
      const p = IK.makePerson({ skin: 0x7a9a4a, cloth: 0x5a4030, cloth2: 0x4a3020, hairStyle: 'bald', scale: 0.62 });
      g.add(p); legs.push(...p.userData.legs);
      const club = cyl(p.userData.armR, 0.06, 0.1, 0.8, 0x6a4a2a, 0, -0.75, 0.15, 6); club.rotation.x = 1.2;
      const ear1 = box(p.userData.head, 0.2, 0.06, 0.06, 0x7a9a4a, -0.25, 0.05, 0); ear1.rotation.z = 0.4;
      const ear2 = box(p.userData.head, 0.2, 0.06, 0.06, 0x7a9a4a, 0.25, 0.05, 0); ear2.rotation.z = -0.4;
      g.userData.person = p;
    } else if (type === 'skeleton' || type === 'ally') {
      const col = type === 'ally' ? 0xc8b8e0 : 0xe8e2d0;
      const p = IK.makePerson({ skin: col, cloth: col, cloth2: col, hairStyle: 'bald', scale: 0.95, eye: type === 'ally' ? 0x9a40ff : 0xff4020 });
      g.add(p); legs.push(...p.userData.legs);
      const sw = box(p.userData.armR, 0.06, 0.9, 0.04, 0x8a8a90, 0, -0.9, 0.12); sw.rotation.x = 0.4;
      g.userData.person = p;
      if (type === 'ally') {
        const glow = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.75, 16), new THREE.MeshBasicMaterial({ color: 0x8a40e0, transparent: true, opacity: 0.6, side: THREE.DoubleSide }));
        glow.rotation.x = -Math.PI / 2; glow.position.y = 0.05; g.add(glow);
      }
    }
    g.userData.legs = legs;
    return g;
  };

  // ---- 天界 ----
  function buildHeaven(root) {
    const g = new THREE.Group(); root.add(g);
    const white = IK.mat(0xf7f4ec), gold = IK.mat(0xe8cf8a);
    const floor = cyl(g, 28, 27, 1.2, white, 0, -0.6, 0, 40);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(27.6, 0.25, 6, 60), gold); ring.rotation.x = Math.PI / 2; ring.position.y = 0.02; g.add(ring);
    // 床の模様
    const inner = new THREE.Mesh(new THREE.RingGeometry(9, 9.4, 40), new THREE.MeshBasicMaterial({ color: 0xe8d8a8, side: THREE.DoubleSide }));
    inner.rotation.x = -Math.PI / 2; inner.position.y = 0.02; g.add(inner);
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2, x = Math.cos(a) * 24, z = Math.sin(a) * 24;
      if (z > 10 && Math.abs(x) < 8) continue;
      cyl(g, 0.7, 0.8, 9, white, x, 4.5, z, 12); cyl(g, 1.0, 1.0, 0.5, gold, x, 9.1, z, 12); cyl(g, 1.0, 1.0, 0.4, white, x, 0.2, z, 12);
      addCirc('heaven', x, z, 0.85, -1, 9.5);
    }
    // 雲の海
    const cloudM = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 });
    const rnd = S.mulberry32(77);
    for (let i = 0; i < 70; i++) {
      const a = rnd() * Math.PI * 2, d = 34 + rnd() * 200;
      const c = new THREE.Mesh(new THREE.SphereGeometry(6 + rnd() * 14, 8, 6), cloudM);
      c.position.set(Math.cos(a) * d, -10 - rnd() * 12, Math.sin(a) * d); c.scale.y = 0.45; g.add(c);
    }
    // 机と椅子
    box(g, 4.2, 1.0, 1.6, IK.mat(0xe9dcc0), 0, 0.5, -10); box(g, 4.4, 0.12, 1.8, gold, 0, 1.06, -10);
    for (let i = 0; i < 6; i++) box(g, 0.5, 0.06 + i * 0.05, 0.7, 0xfffdf6, -1.3 + (i % 3) * 0.15, 1.15 + i * 0.03, -10 + (i % 2) * 0.1);
    box(g, 0.12, 0.3, 0.12, 0x8a5a3a, 1.4, 1.27, -10.2); // 酒瓶（女神の）
    sph(g, 0.1, 0x8a5a3a, 1.4, 1.48, -10.2, 6);
    box(g, 1.2, 0.2, 1.2, gold, 0, 1.1, -12.5); box(g, 1.2, 2.4, 0.2, gold, 0, 2.2, -13.1);
    addBox('heaven', 0, -10, 2.2, 0.9, 0, 1.1);
    // 異世界への門
    const portal = new THREE.Group(); portal.position.set(-11, 0, -4); g.add(portal);
    const tor = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.22, 8, 30), gold); tor.position.y = 2.8; portal.add(tor);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(2.3, 30), new THREE.MeshBasicMaterial({ color: 0x9ad0ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
    disc.position.y = 2.8; portal.add(disc); portal.rotation.y = 0.7;
    cyl(portal, 0.8, 1.0, 0.4, gold, 0, 0.2, 0, 12);
    W.portalDisc = disc;
    // 下界（飛行艇）への光の柱
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 40, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
    pillar.position.set(11, 18, -4); g.add(pillar); W.pillar = pillar;
    cyl(g, 1.8, 1.8, 0.15, gold, 11, 0.07, -4, 20);
    const hl = new THREE.PointLight(0xfff2d0, 0.8, 40, 1.5); hl.position.set(0, 8, -4); g.add(hl);
    return g;
  }

  // ---- 町 ----
  function buildTown(root) {
    const g = new THREE.Group(); root.add(g);
    // 地面
    const SIZE = W.BOUND * 2 + 60, SEG = 120;
    const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG); geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const h = W.townGround(x, z); pos.setY(i, h);
      let r = 0.42, gg = 0.62, b = 0.28;
      const n = noise(x * 0.05, z * 0.05) * 0.04;
      r += n; gg += n * 1.5;
      const inTown = Math.abs(x) < W.TOWN && Math.abs(z) < W.TOWN;
      if (inTown) { r = 0.58 + n; gg = 0.55 + n; b = 0.48 + n; }
      const rk = roadK(x, z); if (rk > 0 && !inTown) { r = S.lerp(r, 0.6, rk); gg = S.lerp(gg, 0.5, rk); b = S.lerp(b, 0.34, rk); }
      // 畑
      const fx = x - (-60), fz = z - 170;
      if (Math.abs(fx) < 40 && Math.abs(fz) < 34) { r = 0.45 + n; gg = 0.34 + n; b = 0.22; }
      // 墓地
      if (Math.hypot(x + 170, z - 70) < 24) { r = 0.36; gg = 0.42; b = 0.28; }
      // 湿った草原
      if (Math.hypot(x - 150, z - 300) < 40) { r = 0.32; gg = 0.44; b = 0.3; }
      cols[i * 3] = r; cols[i * 3 + 1] = gg; cols[i * 3 + 2] = b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.computeVertexNormals();
    const ground = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    g.add(ground);
    // 町の石畳（少し上）
    const stone = IK.mat(0x9a9488);
    const plaza = cyl(g, 16, 16, 0.08, stone, W.PLAZA.x, 0.04, W.PLAZA.z, 28);
    box(g, 8, 0.06, W.TOWN * 2, 0x8e887c, 0, 0.03, 0); box(g, W.TOWN * 2, 0.06, 7, 0x8e887c, 0, 0.03, 6);
    // 噴水
    cyl(g, 3.2, 3.4, 0.8, 0xb0aa9c, 0, 0.4, 6, 20);
    const water = cyl(g, 2.9, 2.9, 0.1, new THREE.MeshLambertMaterial({ color: 0x5a9ad0, transparent: true, opacity: 0.85 }), 0, 0.75, 6, 20);
    cyl(g, 0.4, 0.5, 2.2, 0xb0aa9c, 0, 1.1, 6, 10); cyl(g, 1.0, 0.6, 0.3, 0xb0aa9c, 0, 2.2, 6, 12);
    addCirc('town', 0, 6, 3.4, 0, 0.8);
    W.fountainWater = water;

    // 城壁
    const wallM = IK.mat(0x8a8478), T = W.TOWN, WH = 6;
    const gates = { s: [-6, 6], e: [-6, 6], n: [-5, 5] };
    const wallSeg = (x0, z0, x1, z1) => {
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = Math.abs(x1 - x0) || 2, d = Math.abs(z1 - z0) || 2;
      box(g, w, WH, d, wallM, cx, WH / 2, cz);
      addBox('town', cx, cz, w / 2, d / 2, 0, WH);
      // 胸壁
      const len = Math.max(w, d), n = Math.floor(len / 3);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        box(g, w > d ? 1.4 : 2.2, 1, w > d ? 2.2 : 1.4, wallM, x0 + (x1 - x0) * t, WH + 0.5, z0 + (z1 - z0) * t);
      }
    };
    wallSeg(-T, -T, -T, T); // 西
    wallSeg(-T, -T, gates.n[0], -T); wallSeg(gates.n[1], -T, T, -T); // 北
    wallSeg(-T, T, gates.s[0], T); wallSeg(gates.s[1], T, T, T); // 南
    wallSeg(T, -T, T, gates.e[0]); wallSeg(T, gates.e[1], T, T); // 東
    const tower = (x, z) => { box(g, 5, 10, 5, wallM, x, 5, z); box(g, 5.6, 0.8, 5.6, 0x6a645a, x, 10.4, z); const r = new THREE.Mesh(new THREE.ConeGeometry(3.8, 4, 4), M(0x8a3a2a)); r.position.set(x, 12.8, z); r.rotation.y = Math.PI / 4; g.add(r); addBox('town', x, z, 2.5, 2.5, 0, 10); };
    tower(-9, T); tower(9, T); tower(T, -9); tower(T, 9); tower(-8, -T); tower(8, -T); tower(-T, -T); tower(T, -T); tower(-T, T); tower(T, T);

    // 建物
    W.houses = [];
    const winM = W.winMat = new THREE.MeshLambertMaterial({ color: 0x6a5a40, emissive: 0xffc060, emissiveIntensity: 0 });
    const house = (x, z, w, d, h, wallC, roofC, opt) => {
      opt = opt || {};
      const hg = new THREE.Group(); hg.position.set(x, 0, z); g.add(hg);
      if (opt.ry) hg.rotation.y = opt.ry;
      if (!opt.hollow) {
        box(hg, w, h, d, wallC, 0, h / 2, 0);
        // 木組み
        const beam = 0x4a3424;
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(hg, 0.3, h, 0.3, beam, sx * (w / 2 - 0.1), h / 2, sz * (d / 2 - 0.1));
        box(hg, w + 0.1, 0.25, d + 0.1, beam, 0, h * 0.5, 0);
        box(hg, w + 0.1, 0.25, d + 0.1, beam, 0, h - 0.1, 0);
        // 窓
        const nx = Math.max(1, Math.floor(w / 3.2));
        for (let i = 0; i < nx; i++) {
          const wx = -w / 2 + (i + 0.5) * w / nx;
          for (const side of [-1, 1]) { box(hg, 0.9, 1.0, 0.1, winM, wx, h * 0.72, side * (d / 2 + 0.03)); if (h > 5) box(hg, 0.9, 1.0, 0.1, winM, wx, h * 0.25 + 0.4, side * (d / 2 + 0.03)); }
        }
        if (!opt.noDoor) box(hg, 1.3, 2.2, 0.12, 0x5a3a22, opt.doorX || 0, 1.1, (opt.doorSide || 1) * (d / 2 + 0.04));
      }
      const roof = new THREE.Mesh(gableRoof(w, d, opt.roofH || Math.min(w, d) * 0.45, 0.5), M(roofC));
      roof.position.y = h; hg.add(roof);
      if (opt.chimney) box(hg, 0.8, 2.4, 0.8, 0x7a6a5a, w * 0.25, h + 1.5, d * 0.2);
      const rot = opt.ry && Math.abs(Math.sin(opt.ry)) > 0.5;
      const H = { x, z, w, d, g: hg, deco: !!opt.deco };
      if (!opt.hollow) { addBox('town', x, z, (rot ? d : w) / 2, (rot ? w : d) / 2, 0, h + 2, opt.tag); H.col = W.cols.town[W.cols.town.length - 1]; H.col.y1o = H.col.y1; }
      W.houses.push(H);
      return H;
    };
    W.house = house;
    // 冒険者ギルド（中に入れる）
    buildGuild(g, house);
    // 武器屋と魔道具店（西向きの店先）
    const shopFront = (x, z, sign, awnC, label) => {
      const cx = x - 8;
      box(g, 0.9, 1.1, 6, 0x6a4a30, cx, 0.55, z); box(g, 1.1, 0.1, 6.2, 0x8a6a48, cx, 1.12, z);
      addBox('town', cx, z, 0.45, 3, 0, 1.1);
      const aw = box(g, 3.2, 0.12, 7, awnC, x - 7.4, 3.3, z); aw.rotation.z = -0.3;
      box(g, 0.12, 3.2, 0.12, 0x4a3424, x - 8.8, 1.6, z - 3.4); box(g, 0.12, 3.2, 0.12, 0x4a3424, x - 8.8, 1.6, z + 3.4);
      addCirc('town', x - 8.8, z - 3.4, 0.15, 0, 3.2); addCirc('town', x - 8.8, z + 3.4, 0.15, 0, 3.2);
      const sg = box(g, 0.1, 1.0, 2.6, 0x5a3a22, x - 6.08, 4.3, z);
      const tag = nameTag(label, '#ffe0a0'); if (tag) { tag.position.set(x - 6.4, 4.6, z); tag.scale.set(3.2, 0.8, 1); g.add(tag); }
      return sg;
    };
    house(30, -12, 12, 10, 5.5, 0xd8ccb0, 0x7a3a2a, { doorSide: 1, chimney: true, noDoor: true });
    shopFront(30, -12, 1, 0x9a3020, '武器と防具 ガンツ');
    box(g, 0.6, 0.6, 0.6, 0x5a5a60, 20.6, 0.3, -16.6); box(g, 0.2, 1.4, 0.2, 0x7a7a80, 20.4, 0.7, -7.6); // 鉄床と剣
    house(30, 14, 12, 10, 5.5, 0xcfc4d8, 0x3a3a6a, { noDoor: true });
    shopFront(30, 14, 1, 0x4a3a8a, '魔道具店');
    // 宿屋（東向きの受付）
    house(-31, -6, 14, 14, 7, 0xe0d4b8, 0x5a3a2a, { chimney: true, noDoor: true });
    { const cx = -22, z = -6; box(g, 0.9, 1.1, 6, 0x6a4a30, cx, 0.55, z); box(g, 1.1, 0.1, 6.2, 0x8a6a48, cx, 1.12, z); addBox('town', cx, z, 0.45, 3, 0, 1.1);
      const aw = box(g, 3.2, 0.12, 7, 0x3a6a3a, -22.6, 3.3, z); aw.rotation.z = 0.3;
      const tag = nameTag('宿屋 こもれび亭', '#ffe0a0'); if (tag) { tag.position.set(-23.6, 4.8, z); tag.scale.set(3.2, 0.8, 1); g.add(tag); } }
    // 馬小屋
    { const sx = -31, sz = 16;
      for (const [px, pz] of [[-4, -3], [4, -3], [-4, 3], [4, 3]]) { box(g, 0.25, 3, 0.25, 0x5a3a22, sx + px, 1.5, sz + pz); }
      const r = new THREE.Mesh(gableRoof(9, 7, 1.8, 0.4), M(0x8a6a3a)); r.position.set(sx, 3, sz); g.add(r);
      box(g, 8, 1.2, 0.15, 0x6a4a2a, sx, 0.6, sz - 3.5); addBox('town', sx, sz - 3.5, 4, 0.1, 0, 1.2);
      box(g, 0.15, 1.2, 7, 0x6a4a2a, sx - 4.1, 0.6, sz); addBox('town', sx - 4.1, sz, 0.1, 3.5, 0, 1.2);
      for (let i = 0; i < 4; i++) { const h = box(g, 1.4, 0.7, 1.0, 0xd8c070, sx - 2 + i * 1.2, 0.35, sz + 1.5 - (i % 2)); h.rotation.y = i * 0.4; }
      const horse = new THREE.Group(); horse.position.set(sx + 2, 0, sz - 1); g.add(horse);
      box(horse, 0.8, 0.8, 2, 0x7a5030, 0, 1.3, 0); const nk = box(horse, 0.4, 0.9, 0.4, 0x7a5030, 0, 1.9, 0.9); nk.rotation.x = 0.4; box(horse, 0.35, 0.35, 0.8, 0x7a5030, 0, 2.3, 1.25);
      for (const [lx, lz] of [[-0.3, -0.8], [0.3, -0.8], [-0.3, 0.8], [0.3, 0.8]]) box(horse, 0.18, 1, 0.18, 0x5a3820, lx, 0.5, lz);
      const tag = nameTag('馬小屋', '#e0d0a0'); if (tag) { tag.position.set(sx, 4.4, sz); g.add(tag); } }
    // 町の家（飾り）
    const deco = [
      [-55, -55, 10, 9, 5, 0xe4d8c0, 0x8a3a2a], [-55, -30, 9, 10, 6, 0xd8ccb0, 0x3a4a6a], [-58, 30, 10, 10, 5, 0xe0d0b8, 0x6a3a2a],
      [-55, 55, 11, 9, 5.5, 0xd4c8ac, 0x8a4a2a], [-28, 50, 10, 9, 5, 0xe4dcc4, 0x4a5a3a], [28, 50, 10, 10, 6, 0xdcd0b4, 0x8a3a2a],
      [55, 55, 10, 9, 5, 0xe0d4bc, 0x3a3a5a], [58, 30, 9, 10, 5, 0xd8ccb4, 0x7a3a2a], [55, -35, 10, 10, 6, 0xe4d8c0, 0x5a3a3a],
      [55, -60, 11, 9, 5, 0xd0c4a8, 0x8a4a2a], [-28, 30, 9, 9, 5, 0xe8dcc8, 0x7a2a2a], [28, -40, 9, 8, 5, 0xe0d4bc, 0x4a4a6a],
      [-30, -55, 10, 9, 5.5, 0xdcd0b8, 0x6a3a2a], [30, -62, 9, 9, 5, 0xe4d8c0, 0x3a5a4a]
    ];
    deco.forEach(([x, z, w, d, h, c, r], i) => house(x, z, w, d, h, c, r, { deco: true, chimney: i % 3 === 0, doorSide: x < 0 ? 1 : 1 }));
    // 街灯
    W.lamps = [];
    const lampM = new THREE.MeshBasicMaterial({ color: 0x6a5a40 }); W.lampMat = lampM;
    for (const [x, z] of [[-6, -14], [6, -14], [-14, 6], [14, 6], [-6, 26], [6, 26], [-6, 50], [6, 50], [40, 6], [-40, 6], [-6, -60], [6, -60]]) {
      cyl(g, 0.08, 0.1, 3.6, 0x3a3a3a, x, 1.8, z, 6); const b = box(g, 0.4, 0.5, 0.4, lampM, x, 3.8, z); W.lamps.push(b);
    }
    W.plazaLight = new THREE.PointLight(0xffc070, 0, 45, 1.6); W.plazaLight.position.set(0, 6, 6); g.add(W.plazaLight);
    // 木
    const rnd = S.mulberry32(123);
    const tree = (x, z, s) => {
      const y = W.townGround(x, z);
      cyl(g, 0.25 * s, 0.35 * s, 2.4 * s, 0x5a3a22, x, y + 1.2 * s, z, 6);
      const c = new THREE.Mesh(new THREE.ConeGeometry(1.8 * s, 4.2 * s, 7), M(rnd() < 0.5 ? 0x3a6a2a : 0x4a7a30)); c.position.set(x, y + 4.2 * s, z); g.add(c);
      addCirc('town', x, z, 0.4 * s, y - 1, y + 6 * s);
    };
    for (let i = 0; i < 140; i++) {
      const x = (rnd() * 2 - 1) * W.BOUND, z = (rnd() * 2 - 1) * W.BOUND;
      if (Math.max(Math.abs(x), Math.abs(z)) < W.TOWN + 12) continue;
      if (roadK(x, z) > 0.1) continue;
      if (Math.abs(x + 60) < 46 && Math.abs(z - 170) < 40) continue;
      if (Math.hypot(x - W.HILL.x, z - W.HILL.z) < 70) continue;
      if (Math.hypot(x - 95, z - 185) < 60) continue;
      tree(x, z, 0.8 + rnd() * 0.7);
    }
    for (let i = 0; i < 16; i++) { const a = rnd() * Math.PI * 2, d = rnd() * 30; tree(205 + Math.cos(a) * d, 95 + Math.sin(a) * d, 0.9 + rnd() * 0.5); }
    // 畑
    for (let r = 0; r < 9; r++) {
      box(g, 74, 0.25, 1.2, 0x5a4028, -60, 0.12, 140 + r * 7.5);
      for (let c = 0; c < 18; c++) { const cb = sph(g, 0.38, 0x8fcf5a, -96 + c * 4.2, 0.4, 140 + r * 7.5, 6); cb.scale.y = 0.75; }
    }
    for (let i = -1; i <= 1; i += 2) box(g, 82, 0.9, 0.12, 0x7a5a3a, -60, 0.45, 170 + i * 36);
    box(g, 0.12, 0.9, 72, 0x7a5a3a, -101, 0.45, 170);
    { const sc = new THREE.Group(); sc.position.set(-25, 0, 168); g.add(sc); cyl(sc, 0.08, 0.08, 2.6, 0x6a4a2a, 0, 1.3, 0); box(sc, 1.8, 0.1, 0.1, 0x6a4a2a, 0, 2.0, 0); sph(sc, 0.3, 0xd8c070, 0, 2.6, 0); cyl(sc, 0.5, 0.5, 0.1, 0x9a7a3a, 0, 2.85, 0); }
    // 墓地
    for (let i = 0; i < 12; i++) {
      const a = i * 0.9, d = 5 + (i % 4) * 4, x = -170 + Math.cos(a) * d, z = 70 + Math.sin(a) * d;
      if (i % 3 === 0) { box(g, 0.2, 1.6, 0.2, 0x7a7a72, x, 0.8, z); box(g, 1.0, 0.2, 0.2, 0x7a7a72, x, 1.2, z); }
      else { const t = box(g, 0.9, 1.1, 0.3, 0x8a8a80, x, 0.5, z); t.rotation.y = a; t.rotation.z = (i % 2 ? 0.1 : -0.06); }
    }
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; if (Math.abs(a - 0.2) < 0.25) continue; box(g, 0.12, 1.2, 2.5, 0x3a3a3a, -170 + Math.cos(a) * 24, 0.6, 70 + Math.sin(a) * 24, -a); }
    // 丘と的の岩
    { const y = W.townGround(W.TARGET.x, W.TARGET.z); const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(5, 0), M(0x7a7468)); rk.position.set(W.TARGET.x, y + 3, W.TARGET.z); g.add(rk); W.targetRock = rk;
      const crater = new THREE.Mesh(new THREE.CircleGeometry(14, 20), new THREE.MeshBasicMaterial({ color: 0x3a3028, transparent: true, opacity: 0.5 })); crater.rotation.x = -Math.PI / 2; crater.position.set(W.TARGET.x, y + 0.15, W.TARGET.z); g.add(crater); }
    { const y = W.townGround(W.HILL.x, W.HILL.z); const b = box(g, 2.4, 0.5, 0.6, 0x6a4a2a, W.HILL.x - 4, y + 0.5, W.HILL.z + 3); b.rotation.y = 0.5; }
    // 光の階段（天界へ戻る道）
    { const sx = W.STAIRS.x, sz = W.STAIRS.z;
      const sm = new THREE.MeshBasicMaterial({ color: 0xfff6d8, transparent: true, opacity: 0.85 });
      for (let i = 0; i < 14; i++) box(g, 4, 0.25, 1.4, sm, sx, 0.2 + i * 0.7, sz - i * 1.3);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 80, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
      beam.position.set(sx, 40, sz - 9); g.add(beam); W.stairBeam = beam;
      const tag = nameTag('天界への光の階段', '#fff0b0'); if (tag) { tag.position.set(sx, 3.4, sz + 1); tag.scale.set(3.6, 0.9, 1); g.add(tag); }
      const sign = new THREE.Group(); sign.position.set(sx - 3.5, 0, sz + 2); g.add(sign); cyl(sign, 0.06, 0.06, 1.4, 0x6a4a2a, 0, 0.7, 0); box(sign, 1.1, 0.6, 0.08, 0xd8c8a0, 0, 1.4, 0); W.luminaSign = sign; sign.visible = false;
      addBox('town', sx, sz - 10, 2, 9, 0, 12); }
    // 薬草
    W.herbMeshes = [];
    const herbM = new THREE.MeshBasicMaterial({ color: 0x9aff7a });
    for (const [hx, hz] of W.HERBS) {
      const hg = new THREE.Group(); const y = W.townGround(hx, hz); hg.position.set(hx, y, hz); g.add(hg);
      for (let i = 0; i < 4; i++) { const l = box(hg, 0.08, 0.5, 0.25, herbM, Math.cos(i * 1.6) * 0.15, 0.25, Math.sin(i * 1.6) * 0.15); l.rotation.y = i * 1.6; l.rotation.z = 0.3; }
      sph(hg, 0.07, 0xfff2a0, 0, 0.55, 0, 6);
      W.herbMeshes.push(hg);
    }
    return g;
  }

  function buildGuild(g, house) {
    const x = 0, z = -46, w = 30, d = 22, h = 9;
    const hg = new THREE.Group(); hg.position.set(x, 0, z); g.add(hg);
    const wallC = IK.mat(0xd8c8a8), beam = 0x4a3424, inner = IK.mat(0xb89a70);
    const T = 0.6, doorW = 4.4;
    // 壁（入口は南側の中央）
    const seg = (cx, cz, sw, sd) => { box(hg, sw, h, sd, wallC, cx, h / 2, cz); W.addBox('town', x + cx, z + cz, sw / 2, sd / 2, 0, h); };
    seg(0, -d / 2, w, T); seg(-w / 2, 0, T, d); seg(w / 2, 0, T, d);
    seg(-(w / 2 + doorW / 2) / 2, d / 2, w / 2 - doorW / 2, T); seg((w / 2 + doorW / 2) / 2, d / 2, w / 2 - doorW / 2, T);
    box(hg, doorW, h - 3.4, T, wallC, 0, 3.4 + (h - 3.4) / 2, d / 2);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(hg, 0.5, h, 0.5, beam, sx * w / 2, h / 2, sz * d / 2);
    box(hg, w + 0.3, 0.35, d + 0.3, beam, 0, h * 0.55, 0); box(hg, w + 0.3, 0.35, d + 0.3, beam, 0, h - 0.15, 0);
    // 内側の床と天井
    box(hg, w - 0.6, 0.12, d - 0.6, inner, 0, 0.06, 0);
    box(hg, w, 0.3, d, IK.mat(0x6a4a30), 0, h - 0.15, 0);
    const roof = new THREE.Mesh(gableRoof(w, d, 6, 0.7), M(0x7a2a22)); roof.position.y = h; hg.add(roof);
    box(hg, 2, 4, 2, 0x7a6a5a, 8, h + 3, -4);
    // 看板
    box(hg, 7, 1.4, 0.2, 0x5a3a22, 0, 6.6, d / 2 + 0.4);
    const tag = IK.nameTag('冒険者ギルド', '#ffd890'); if (tag) { tag.position.set(x, 6.6, z + d / 2 + 0.7); tag.scale.set(5, 1.25, 1); g.add(tag); }
    // 窓
    for (let i = 0; i < 5; i++) for (const sd of [-1, 1]) box(hg, 1.2, 1.6, 0.12, W.winMat, -12 + i * 6, 5.6, sd * (d / 2 + 0.04));
    // 受付カウンター
    box(hg, 12, 1.15, 1.2, 0x6a4a30, 0, 0.58, -5.4); box(hg, 12.4, 0.1, 1.4, 0x8a6a48, 0, 1.18, -5.4);
    W.addBox('town', x, z - 5.4, 6, 0.6, 0, 1.15);
    box(hg, 12, 3, 0.3, 0x5a3a22, 0, 2.5, -d / 2 + 0.5); // 奥の棚
    for (let i = 0; i < 10; i++) box(hg, 0.8, 0.5, 0.4, [0x8a5a3a, 0x5a6a8a, 0xa08a50][i % 3], -5 + i * 1.1, 2.8, -d / 2 + 0.8);
    // 掲示板（西の壁）
    box(hg, 0.2, 2.4, 4.6, 0x6a4a2a, -w / 2 + 0.5, 2.2, -1);
    for (let i = 0; i < 7; i++) box(hg, 0.05, 0.6, 0.5, 0xf0e8d0, -w / 2 + 0.62, 1.6 + (i % 2) * 0.9, -2.6 + i * 0.55);
    // 酒場（東側）
    box(hg, 1.2, 1.15, 9, 0x6a4a30, 9.5, 0.58, 0); box(hg, 1.4, 0.1, 9.2, 0x8a6a48, 9.5, 1.18, 0);
    W.addBox('town', x + 9.5, z, 0.6, 4.5, 0, 1.15);
    box(hg, 0.4, 3, 8, 0x5a3a22, 14.3, 2.2, 0);
    for (let i = 0; i < 8; i++) box(hg, 0.6, 0.8, 0.6, 0x8a6a40, 14, 0.6 + (i % 2) * 1.2, -3 + i * 0.8); // 樽
    // テーブル
    W.tables = [[-6, 4], [2, 5], [-9, -1], [5, -1]];
    for (const [tx, tz] of W.tables) {
      cyl(hg, 1.2, 1.2, 0.12, 0x8a6a48, tx, 1.0, tz, 12); cyl(hg, 0.15, 0.2, 1.0, 0x5a3a22, tx, 0.5, tz, 6);
      W.addBox('town', x + tx, z + tz, 1.0, 1.0, 0, 1.05);
      for (const a of [0, 2.1, 4.2]) box(hg, 0.5, 0.5, 0.5, 0x6a4a30, tx + Math.cos(a) * 1.7, 0.25, tz + Math.sin(a) * 1.7);
      box(hg, 0.15, 0.25, 0.15, 0xd0a040, tx + 0.3, 1.2, tz);
    }
    W.guildLight = new THREE.PointLight(0xffc888, 1.0, 30, 1.4); W.guildLight.position.set(0, 7, 0); hg.add(W.guildLight);
    W.guild = { x, z, w, d };
    W.houses.push({ x, z, w, d, g: hg, deco: false, guild: true });
  }

  // ---- 組み立て ----
  IK.build = function () {
    if (IK.built) return;
    IK.built = true;
    const scene = IK.scene = new THREE.Scene();
    IK.camera = new THREE.PerspectiveCamera(75, (typeof window !== 'undefined' && window.innerWidth ? window.innerWidth / window.innerHeight : 16 / 9), 0.1, 2000);
    IK.camera.rotation.order = 'YXZ';
    scene.add(IK.camera);
    scene.fog = new THREE.Fog(0xf2efe6, 40, 260);
    scene.background = new THREE.Color(0xf2efe6);
    IK.hemi = new THREE.HemisphereLight(0xffffff, 0x8a8070, 0.75); scene.add(IK.hemi);
    IK.sun = new THREE.DirectionalLight(0xfff4e0, 0.8); IK.sun.position.set(80, 120, 40); scene.add(IK.sun); scene.add(IK.sun.target);
    IK.heaven = buildHeaven(scene);
    IK.town = buildTown(scene);
    IK.town.visible = false;
    IK.enemyGroup = new THREE.Group(); scene.add(IK.enemyGroup);
    IK.fxGroup = new THREE.Group(); scene.add(IK.fxGroup);
    IK.buildNPCs();
    IK.buildViewmodel();
  };

  // ---- 人物の配置 ----
  IK.buildNPCs = function () {
    const N = IK.npc = {};
    const add = (id, area, o, x, z, yaw) => {
      const m = IK.makePerson(o);
      m.position.set(x, area === 'town' ? W.townGround(x, z) : 0, z); m.rotation.y = yaw || 0;
      (area === 'town' ? IK.town : IK.heaven).add(m);
      N[id] = { id, area, model: m, x, z, yaw: yaw || 0, name: o.name };
      return N[id];
    };
    const lumina = { name: '女神ルミナ', skin: 0xf6dcc8, hair: 0xe8d8a0, hairStyle: 'long', cloth: 0xf4e8f0, cloth2: 0xf0e0e8, dress: true, sleeve: 0xffffff, eye: 0x3a8ac0, halo: true, wings: true, tagCol: '#fff0b0' };
    add('luminaH', 'heaven', lumina, 0, -12.2, 0);
    add('luminaT', 'town', lumina, 4, W.STAIRS.z + 4, Math.PI * 0.85);
    add('luminaBar', 'town', lumina, W.guild.x + 5 + 1.6, W.guild.z - 1 + 0.6, -Math.PI / 2);
    add('serena', 'town', { name: '受付嬢セレナ', skin: 0xf0d0b0, hair: 0x8a5a3a, hairStyle: 'bun', cloth: 0x2a3a5a, cloth2: 0x2a2a3a, dress: true, apron: 0xf4f0e8, eye: 0x4a6a3a }, 0, W.guild.z - 7.2, 0);
    add('master', 'town', { name: '酒場のマスター', skin: 0xe0b890, hair: 0x3a3a3a, hairStyle: 'short', beard: 0x3a3a3a, cloth: 0xe8e0d0, cloth2: 0x3a2a20, apron: 0x6a4a30 }, W.guild.x + 12.2, W.guild.z, -Math.PI / 2);
    add('gantz', 'town', { name: 'ガンツ親方', skin: 0xd8a080, hair: 0xa04a20, hairStyle: 'short', beard: 0xa04a20, cloth: 0x6a4a30, cloth2: 0x3a2a20, apron: 0x3a3030, scale: 0.85 }, 23.2, -12, -Math.PI / 2);
    add('liese', 'town', { name: '店主リーゼ', skin: 0xf2dcd0, hair: 0x9a7ab0, hairStyle: 'long', cloth: 0x4a3a6a, cloth2: 0x3a2a4a, dress: true, eye: 0x8a6ab0 }, 23.2, 14, -Math.PI / 2);
    add('martha', 'town', { name: '女将マーサ', skin: 0xe8c0a0, hair: 0x6a4a3a, hairStyle: 'bun', cloth: 0x8a4a3a, cloth2: 0x4a3028, dress: true, apron: 0xf0e8d8, scale: 1.05 }, -23.2, -6, Math.PI / 2);
    add('nina', 'town', { name: '爆裂少女ニーナ', skin: 0xf4d8c0, hair: 0x2a1a20, hairStyle: 'short', cloth: 0x5a2a3a, cloth2: 0x2a1a20, dress: true, cape: 0x3a1a2a, hat: 'witch', hatCol: 0x3a2a1a, hatBand: 0xc87a2a, eye: 0xc04020, staff: true, staffGem: 0xe05a20, scale: 0.86 }, W.HILL.x, W.HILL.z, 0);
    // 町の人（飾り）
    const folk = [
      [{ name: '', skin: 0xe8c0a0, hair: 0x4a3020, cloth: 0x4a6a3a, cloth2: 0x3a2a20 }, -10, 14], [{ skin: 0xf0d0b0, hair: 0xc09040, hairStyle: 'long', cloth: 0xa05a5a, dress: true }, 12, -4],
      [{ skin: 0xd8a888, hair: 0x2a2a2a, cloth: 0x3a4a7a, cloth2: 0x2a2a3a, cape: 0x6a2a2a }, -4, 30], [{ skin: 0xf0d0b0, hair: 0x8a3a2a, hairStyle: 'twin', cloth: 0x5a7aa0, dress: true }, 8, 40],
      [{ skin: 0xe0b890, hair: 0x6a6a6a, hairStyle: 'short', beard: 0x8a8a8a, cloth: 0x6a5a40 }, -40, 4],
      [{ skin: 0xf0d0b0, hair: 0x3a2a1a, cloth: 0x7a6a4a, cloth2: 0x4a3a2a, hat: 'cap' }, W.guild.x - 6, W.guild.z + 6.4],
      [{ skin: 0xe8c0a0, hair: 0xd0b060, hairStyle: 'long', cloth: 0x8a8a9a, cloth2: 0x5a5a6a, cape: 0x3a5a8a }, W.guild.x + 2.2, W.guild.z + 6.6],
      [{ skin: 0xd0a080, hair: 0x2a1a10, cloth: 0x8a3a2a, cloth2: 0x3a2a20 }, W.guild.x - 9, W.guild.z + 0.8]
    ];
    IK.folk = [];
    folk.forEach(([o, x, z], i) => { const f = add('folk' + i, 'town', o, x, z, (i * 1.7) % 6.28); f.folk = true; f.hx = x; f.hz = z; f.indoor = i >= 5; IK.folk.push(f); });
  };

  // ---- 手に持つ武器 ----
  IK.buildViewmodel = function () {
    const vm = IK.vm = new THREE.Group();
    IK.camera.add(vm);
    vm.position.set(0, 0, 0);
    IK.vmHand = new THREE.Group(); vm.add(IK.vmHand);
    IK.vmCast = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0x9ad0ff, transparent: true, opacity: 0 }));
    IK.vmCast.position.set(-0.28, -0.25, -0.5); vm.add(IK.vmCast);
    IK.vmKind = null;
  };
  // ---- 手に持つ杖の3Dモデル（68_weapon_models.js） ----
  // 木の杖（staff）と魔導の杖（wand）だけ。作ったモデルは覚えておき、持ち替えても作り直さない（異世界から出るときに片付ける）
  IK.vmModels = {};
  IK.vmModel = null;
  function wmQuality() { return (S.dev && S.dev.wandQ === 'lite') ? 'lite' : 'high'; }
  IK.weaponModel = function (kind) {
    const WMd = S.WEAPON_MODELS;
    if (!WMd || !WMd.ok()) return null;
    const q = wmQuality();
    let m = IK.vmModels[kind];
    if (m && m.q !== q) { m.api.dispose(); m = null; }
    if (!m) {
      let api = null;
      try { api = kind === 'wand' ? WMd.createWand(q) : kind === 'staff' ? WMd.createStaff(q) : WMd.createSword(kind); }
      catch (e) { if (typeof console !== 'undefined') console.warn('杖のモデルを作れなかった', e); return null; }
      const v = WMd.CFG.view[kind];
      const holder = new THREE.Group(); holder.name = 'vmWeapon_' + kind;
      holder.position.set(v.x, v.y, v.z); holder.rotation.set(v.rx, v.ry, v.rz); holder.scale.setScalar(v.scale);
      holder.add(api.group);
      holder.userData.wm = true;
      m = IK.vmModels[kind] = { kind, q, api, holder, colorT: 0 };
    }
    return m;
  };
  // 持ち替えの前に作っておく（異世界に入るときの白い画面のあいだに呼ぶ。最初の木の杖は木目の絵を作るので少し時間がかかる）
  IK.prepWeaponModels = function () {
    const ik = S.state && S.state.isekai, w = ik && D.WEAPONS[ik.weapon];
    if (w && w.kind === 'staff') IK.weaponModel(ik.weapon === 'wand' ? 'wand' : 'staff');
    else if (w && w.kind === 'blade' && S.WEAPON_MODELS && S.WEAPON_MODELS.isSword && S.WEAPON_MODELS.isSword(ik.weapon)) IK.weaponModel(ik.weapon);
  };
  IK.disposeWeaponModels = function () {
    for (const k in IK.vmModels) { const m = IK.vmModels[k]; if (m.holder.parent) m.holder.parent.remove(m.holder); m.api.dispose(); }
    IK.vmModels = {}; IK.vmModel = null; IK.vmKind = null;
  };
  // 撃った魔法の属性の色に、魔石の色を変える（回復・バフなど属性の色がないものは変えない）
  IK.wmCastColor = function (sk) {
    const m = IK.vmModel;
    if (!m || !sk || sk.kind === 'heal' || sk.kind === 'buff') return;
    const col = D.ELEM_COL[sk.elem];
    if (col == null) return;
    m.api.setColor(col);
    const hold = S.WEAPON_MODELS.CFG.colorHold;
    m.colorT = sk.kind === 'explosion' ? (S.IK_EXPLOSION_CHANT || 3.5) + hold : hold;
  };
  // 魔石の世界での位置（撃つ瞬間の光と、爆裂の青い魔力・弾の見た目の出どころ）。杖を持っていないときは null
  let gemV = null;
  IK.castPoint = function () {
    const m = IK.vmModel;
    if (!m || !IK.vm || !IK.vm.visible || typeof THREE === 'undefined') return null;
    gemV = gemV || new THREE.Vector3();
    m.api.gem.updateWorldMatrix(true, false); m.api.gem.getWorldPosition(gemV);
    return isFinite(gemV.x + gemV.y + gemV.z) ? { x: gemV.x, y: gemV.y, z: gemV.z } : null;
  };
  // 毎フレーム（75_isekai_enemy.js の IK.updateCamera から）。光の強さと色の戻り
  IK.updateWeaponModel = function (dt) {
    const m = IK.vmModel, rt = IK.rt;
    if (!m || !rt) return;
    const C = S.WEAPON_MODELS.CFG;
    let g;
    const c = rt.chant;
    if (c) {
      // 爆裂の詠唱中: 始めは弱く、爆発の瞬間に向けてだんだん強く
      const T = S.IK_EXPLOSION_CHANT || 3.5, k = Math.max(0, Math.min(1, 1 - c.t / T));
      g = C.chantGlow0 + (1 - C.chantGlow0) * k * k;
    } else g = Math.min(1, rt.castGlow || 0);
    if (rt.wmBlast > 0) { g = Math.max(g, Math.min(1, rt.wmBlast)); rt.wmBlast = Math.max(0, rt.wmBlast - dt * C.blastFade); }
    if (IK.devWandGlow != null) g = Math.max(g, IK.devWandGlow);
    m.api.setGlow(g);
    if (m.colorT > 0 && IK.devWandColor == null) { m.colorT -= dt; if (m.colorT <= 0) m.api.resetColor(); }
    m.api.update(dt, rt.t);
  };
  // エリアを移ったとき: 光と色を元に戻す
  IK.resetWeaponModel = function () {
    if (IK.rt) { IK.rt.wmBlast = 0; IK.rt.castGlow = 0; }
    for (const k in IK.vmModels) { const m = IK.vmModels[k]; m.colorT = 0; m.api.setGlow(0); if (IK.devWandColor == null) m.api.resetColor(); }
  };

  function disposePrim(o) {   // 前の「棒と玉」の武器を片付ける（共有の材質は残す）
    o.traverse(c => {
      if (c.geometry) c.geometry.dispose();
      if (c.material && c.userData.ownMat) c.material.dispose();
    });
  }
  IK.setViewWeapon = function (wid) {
    if (!IK.vmHand || IK.vmKind === wid) return;
    IK.vmKind = wid;
    const h = IK.vmHand;
    while (h.children.length) { const c = h.children[0]; h.remove(c); if (!c.userData.wm) disposePrim(c); }
    IK.vmModel = null;
    const w = D.WEAPONS[wid] || D.WEAPONS.shortsword;
    // 木の杖・魔導の杖・剣各種は3Dモデル（作れない環境ではフォールバック）
    if (w.kind === 'staff' || (w.kind === 'blade' && S.WEAPON_MODELS && S.WEAPON_MODELS.isSword && S.WEAPON_MODELS.isSword(wid))) {
      const mk = w.kind === 'staff' ? (wid === 'wand' ? 'wand' : 'staff') : wid;
      const m = IK.weaponModel(mk);
      if (m) {
        h.add(m.holder); IK.vmModel = m;
        m.colorT = 0; m.api.setGlow(0); if (IK.devWandColor != null) m.api.setColor(IK.devWandColor); else m.api.resetColor();
        h.position.set(0.3, -0.34, -0.55); h.rotation.set(-0.35, 0, -0.25);
        return;
      }
    }
    const mine = [], own = c => { const m = IK.mat(c); mine.push(m); return m; };   // この武器のために作った材質（持ち替えで片付ける）
    const metal = own(0xc8ccd0), grip = own(0x5a3a22), gold = own(0xc8a040);
    if (w.kind === 'staff') {
      cyl(h, 0.022, 0.028, 0.95, grip, 0, 0.25, 0, 6);
      sph(h, 0.07, wid === 'wand' ? 0x9a5aff : 0x4ab0ff, 0, 0.75, 0, 8);
    } else if (w.kind === 'mace') {
      cyl(h, 0.022, 0.025, 0.6, grip, 0, 0.1, 0, 6); const hd = sph(h, 0.09, 0x9a9aa0, 0, 0.45, 0, 6); hd.scale.set(1, 1.3, 1);
    } else {
      const len = wid === 'dagger' ? 0.35 : wid === 'greatsword' ? 1.0 : wid === 'shortsword' ? 0.55 : 0.8;
      const wd = wid === 'greatsword' ? 0.1 : 0.05;
      box(h, wd, len, 0.015, wid === 'mithril' ? own(0xbfe8ff) : metal, 0, 0.12 + len / 2, 0);
      box(h, 0.2, 0.03, 0.04, gold, 0, 0.12, 0);
      box(h, 0.035, 0.16, 0.035, grip, 0, 0.03, 0);
    }
    h.traverse(c => { if (c.material && mine.indexOf(c.material) >= 0) c.userData.ownMat = true; });
    for (const m of mine) { let used = false; h.traverse(c => { if (c.material === m) used = true; }); if (!used) m.dispose(); }
    h.position.set(0.3, -0.34, -0.55);
    h.rotation.set(-0.35, 0, -0.25);
  };

  IK.resize = function (w, h) {
    if (!IK.camera) return;
    IK.camera.aspect = w / h; IK.camera.updateProjectionMatrix();
    if (IK.mfxViewport) IK.mfxViewport();   // 魔法の粒の大きさを画面の高さに合わせる（73_isekai_combat.js）
  };
  IK.applySettings = function (s) {
    if (!IK.camera) return;
    IK.camera.fov = s.fov; IK.camera.updateProjectionMatrix();
    if (IK.mfxViewport) IK.mfxViewport();
  };
  IK.render = function () {
    const G = S.gfx;
    if (!G || !G.renderer || !IK.scene) return;
    G.renderer.render(IK.scene, IK.camera);
  };
})(SKY);
