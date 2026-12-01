/* ==== 68_weapon_models.js ====
 * 手に持つ杖の3Dモデル（木の杖・魔導の杖）。ゲームを知らない独立した部品
 * build.py が番号順につないで 灰空の航路.html を作る。どこに何があるかは README.md を参照。
 * 外から使う名前: S.WEAPON_MODELS（createStaff / createWand / stats / CFG / ok）。使うのは 71_isekai_gfx.js の手元の武器
 */
(function (S) {
  // ================= 魔導の杖（武器 'wand'） =================
  // 元: arcane-wand-staff-3d-viewer（Gemini 製）の src/magic-wand.js。中身はそのまま（export と window への登録だけ外した）。
  // three r149 で動く。原点＝握り、先端が +Y、正面が +Z。全長 約1.01、魔石の中心 y=0.805
  function createMagicWand(THREE, options = {}) {
    const group = new THREE.Group();
    group.name = 'MagicWand';

    const resources = { geometries: [], materials: [], textures: [] };
    /** @type {'high' | 'lite'} */
    let quality = options.quality === 'lite' ? 'lite' : 'high';
    let magic = !!options.magic;
    let glow = clamp01(options.glow ?? 0);
    let elapsed = 0;

    const trackGeo = (geo) => (resources.geometries.push(geo), geo);
    const trackMat = (mat) => (resources.materials.push(mat), mat);
    const trackTex = (tex) => (resources.textures.push(tex), tex);

    function clamp01(v) {
      const n = Number(v);
      if (!Number.isFinite(n)) return 0;
      return n < 0 ? 0 : n > 1 ? 1 : n;
    }

    // Internal zero-dependency geometry merger compatible with Three.js r149
    function mergeGeometries(geos) {
      const nonIndexed = [];
      let totalVerts = 0;
      for (let i = 0; i < geos.length; i++) {
        const src = geos[i];
        const g = src.index ? src.toNonIndexed() : src;
        if (!g.getAttribute('normal')) g.computeVertexNormals();
        const pos = g.getAttribute('position');
        if (pos && pos.count > 0) {
          nonIndexed.push(g);
          totalVerts += pos.count;
        }
        if (src.index && g !== src) {
          // temporary clone from toNonIndexed will be disposed after copy
        }
      }

      const positions = new Float32Array(totalVerts * 3);
      const normals = new Float32Array(totalVerts * 3);
      const uvs = new Float32Array(totalVerts * 2);

      let offset3 = 0;
      let offset2 = 0;
      for (let i = 0; i < nonIndexed.length; i++) {
        const g = nonIndexed[i];
        const pos = g.getAttribute('position');
        const norm = g.getAttribute('normal');
        const uv = g.getAttribute('uv');
        const count = pos.count;

        positions.set(pos.array, offset3);
        if (norm) normals.set(norm.array, offset3);
        if (uv) uvs.set(uv.array, offset2);

        offset3 += count * 3;
        offset2 += count * 2;
      }

      // Dispose source temporary geometries
      for (let i = 0; i < geos.length; i++) geos[i].dispose();
      for (let i = 0; i < nonIndexed.length; i++) nonIndexed[i].dispose();

      const merged = new THREE.BufferGeometry();
      merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
      merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      merged.computeBoundingSphere();
      return merged;
    }

    // Procedural Pearl-Ivory & Subtle Arcane Gold-Inlay Shaft Texture
    function makeIvoryTexture() {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 512;
      const ctx = canvas.getContext('2d');

      const baseGrad = ctx.createLinearGradient(0, 0, 0, 512);
      baseGrad.addColorStop(0.0, '#bdb4a4');
      baseGrad.addColorStop(0.22, '#d5cdbe');
      baseGrad.addColorStop(0.65, '#dfd8cb');
      baseGrad.addColorStop(1.0, '#b8ae9e');
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, 256, 512);

      // Subtle fluted pearl-marble vertical striations
      let seed = 48271;
      const rand = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      for (let i = 0; i < 42; i++) {
        const x = rand() * 256;
        const w = 1 + rand() * 3.5;
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(72,68,90,0.12)';
        ctx.fillRect(x, 0, w, 512);
      }

      // Fine recessed arcane filigree bands near the upper collar & lower grip
      ctx.strokeStyle = 'rgba(176, 134, 56, 0.55)';
      ctx.lineWidth = 2;
      [64, 72, 412, 424].forEach((y) => {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(256, y);
        ctx.stroke();
      });

      // Subtle geometric diamond wave inlay along upper-mid shaft
      ctx.strokeStyle = 'rgba(54, 60, 112, 0.42)';
      ctx.lineWidth = 1.5;
      for (let row = 0; row < 2; row++) {
        const cy = 140 + row * 120;
        ctx.beginPath();
        for (let x = 0; x <= 256; x += 16) {
          const y = cy + (x % 32 === 0 ? -8 : 8);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      const tex = trackTex(new THREE.CanvasTexture(canvas));
      tex.encoding = THREE.sRGBEncoding;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.anisotropy = 4;
      return tex;
    }

    // Soft radial glow texture (tinted cleanly by SpriteMaterial.color)
    function makeGlowTexture() {
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 128;
      const ctx = canvas.getContext('2d');
      const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 63);
      grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.85)');
      grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.48)');
      grad.addColorStop(0.60, 'rgba(255, 255, 255, 0.14)');
      grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 128);
      const tex = trackTex(new THREE.CanvasTexture(canvas));
      tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    // Colors & Materials
    const baseColor = new THREE.Color(options.color !== undefined ? options.color : 0x4f5eff);
    const emissiveColor = new THREE.Color();
    const shardColor = new THREE.Color();
    const _hsl = { h: 0, s: 0, l: 0 };

    const ivoryTexture = makeIvoryTexture();
    const shaftMat = trackMat(new THREE.MeshStandardMaterial({
      map: ivoryTexture,
      color: 0xffffff,
      roughness: 0.48,
      metalness: 0.08,
      envMapIntensity: 0.55
    }));

    const goldMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0xd9ad4a,
      roughness: 0.25,
      metalness: 0.88,
      envMapIntensity: 0.95
    }));

    const inlayMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0x171c30,
      roughness: 0.36,
      metalness: 0.62,
      envMapIntensity: 0.65
    }));

    const gemMat = trackMat(new THREE.MeshPhysicalMaterial({
      color: baseColor.clone(),
      roughness: 0.14,
      metalness: 0.08,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
      flatShading: true,
      envMapIntensity: 0.65,
      emissive: baseColor.clone(),
      emissiveIntensity: 0.18
    }));

    const ringMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0xe6bc5c,
      roughness: 0.24,
      metalness: 0.88,
      envMapIntensity: 0.95,
      emissive: baseColor.clone(),
      emissiveIntensity: 0.06
    }));

    const shardMat = trackMat(new THREE.MeshPhysicalMaterial({
      color: baseColor.clone(),
      roughness: 0.16,
      metalness: 0.12,
      clearcoat: 0.85,
      flatShading: true,
      envMapIntensity: 0.65,
      emissive: baseColor.clone(),
      emissiveIntensity: 0.22
    }));

    const auraMat = trackMat(new THREE.SpriteMaterial({
      map: makeGlowTexture(),
      color: baseColor.clone(),
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true
    }));

    const dustMat = trackMat(new THREE.PointsMaterial({
      color: baseColor.clone(),
      size: 0.0085,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    }));

    // Build High & Lite geometry variants for Shaft, Gold Filigree/Cradle, Dark Inlay, Gem, Ring
    function buildQualityGeometries(isLite) {
      const radialSegs = isLite ? 12 : 24;
      const tubeSegs = isLite ? 14 : 26;
      const tubeRadSegs = isLite ? 6 : 10;
      const ringSegs = isLite ? 24 : 44;
      const ringTubeSegs = isLite ? 5 : 7;

      // 1. Ivory/Pearl Shaft (from y = -0.11 to y = 0.655)
      const shaftPts = [
        new THREE.Vector2(0.004, -0.110),
        new THREE.Vector2(0.014, -0.100),
        new THREE.Vector2(0.012, -0.075),
        new THREE.Vector2(0.0145, -0.045),
        new THREE.Vector2(0.0155, 0.000),  // Grip center radius ~0.0155
        new THREE.Vector2(0.0145, 0.055),
        new THREE.Vector2(0.0138, 0.095),
        new THREE.Vector2(0.0132, 0.220),
        new THREE.Vector2(0.0120, 0.420),
        new THREE.Vector2(0.0106, 0.560),
        new THREE.Vector2(0.0124, 0.605),
        new THREE.Vector2(0.0185, 0.640),
        new THREE.Vector2(0.0160, 0.658),
        new THREE.Vector2(0.000, 0.660)
      ];
      const shaftGeo = trackGeo(new THREE.LatheGeometry(shaftPts, radialSegs));

      // 2. Gold Filigree, Pommel, Collar Rings & Twin-Crescent Cradle
      const goldParts = [];

      // Pommel cap (-0.138 to -0.104)
      const pommel = new THREE.LatheGeometry([
        new THREE.Vector2(0.000, -0.138),
        new THREE.Vector2(0.006, -0.128),
        new THREE.Vector2(0.016, -0.114),
        new THREE.Vector2(0.0175, -0.105),
        new THREE.Vector2(0.013, -0.098),
        new THREE.Vector2(0.000, -0.098)
      ], radialSegs);
      goldParts.push(pommel);

      // Grip bolster rings & neck chalice bands
      const ringSpecs = [
        { y: -0.078, r: 0.0175, t: 0.0032 },
        { y: 0.078, r: 0.0172, t: 0.0032 },
        { y: 0.592, r: 0.0145, t: 0.0026 },
        { y: 0.642, r: 0.0210, t: 0.0038 },
        { y: 0.665, r: 0.0180, t: 0.0030 }
      ];
      for (let i = 0; i < ringSpecs.length; i++) {
        const rs = ringSpecs[i];
        const tGeo = new THREE.TorusGeometry(rs.r, rs.t, ringTubeSegs, radialSegs);
        tGeo.rotateX(Math.PI / 2);
        tGeo.translate(0, rs.y, 0);
        goldParts.push(tGeo);
      }

      // Lotus chalice crown base
      const chalice = new THREE.LatheGeometry([
        new THREE.Vector2(0.011, 0.645),
        new THREE.Vector2(0.021, 0.672),
        new THREE.Vector2(0.023, 0.692),
        new THREE.Vector2(0.014, 0.706),
        new THREE.Vector2(0.000, 0.708)
      ], radialSegs);
      goldParts.push(chalice);

      // Symmetrical Twin Crescent Prongs cradling the gem (y = 0.67 to 0.875)
      for (let side of [-1, 1]) {
        const prongCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.016, 0.672, -0.002),
          new THREE.Vector3(side * 0.044, 0.708, -0.006),
          new THREE.Vector3(side * 0.064, 0.775, -0.007),
          new THREE.Vector3(side * 0.058, 0.838, -0.002),
          new THREE.Vector3(side * 0.037, 0.878, 0.004)
        ]);
        const prongTube = new THREE.TubeGeometry(prongCurve, tubeSegs, 0.0046, tubeRadSegs, false);
        goldParts.push(prongTube);

        // Tapered outer accent cusp wing on each side
        const wingCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.021, 0.688, -0.004),
          new THREE.Vector3(side * 0.055, 0.742, -0.010),
          new THREE.Vector3(side * 0.072, 0.798, -0.012)
        ]);
        const wingTube = new THREE.TubeGeometry(wingCurve, isLite ? 8 : 14, 0.0028, tubeRadSegs, false);
        goldParts.push(wingTube);

        // Tiny finial bead at prong tip
        const tip = new THREE.OctahedronGeometry(0.0062, 0);
        tip.scale(0.8, 1.4, 0.8);
        tip.rotateZ(side * 0.45);
        tip.translate(side * 0.036, 0.880, 0.004);
        goldParts.push(tip);
      }

      // Rear-center dorsal spire behind the gem (z = -0.048, up to y = 0.872 -> total length ~1.01)
      const dorsalCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.670, -0.014),
        new THREE.Vector3(0, 0.745, -0.046),
        new THREE.Vector3(0, 0.825, -0.052),
        new THREE.Vector3(0, 0.872, -0.038)
      ]);
      goldParts.push(new THREE.TubeGeometry(dorsalCurve, isLite ? 10 : 18, 0.0036, tubeRadSegs, false));
      const dorsalTip = new THREE.OctahedronGeometry(0.0065, 0);
      dorsalTip.scale(0.7, 1.6, 0.7);
      dorsalTip.translate(0, 0.876, -0.036);
      goldParts.push(dorsalTip);

      const goldGeo = trackGeo(mergeGeometries(goldParts));

      // 3. Dark Arcane Obsidian-Mithril Inlay (grip wrap sleeve + collar sockets + inlaid studs)
      const inlayParts = [];
      const gripSleeve = new THREE.CylinderGeometry(0.0160, 0.0156, 0.136, radialSegs, 1, false);
      gripSleeve.translate(0, 0.0, 0);
      inlayParts.push(gripSleeve);

      // Spiral or collar inlay rings
      for (let k = 0; k < 3; k++) {
        const band = new THREE.TorusGeometry(0.0163, 0.0016, 5, radialSegs);
        band.rotateX(Math.PI / 2);
        band.rotateZ(0.18 * (k - 1));
        band.translate(0, -0.034 + k * 0.034, 0);
        inlayParts.push(band);
      }

      // Upper neck dark bezel band & front/back crest diamond studs
      const neckBand = new THREE.CylinderGeometry(0.0142, 0.0130, 0.032, radialSegs, 1, false);
      neckBand.translate(0, 0.618, 0);
      inlayParts.push(neckBand);

      for (let zSign of [-1, 1]) {
        const stud = new THREE.OctahedronGeometry(0.0055, 0);
        stud.scale(0.85, 1.35, 0.55);
        stud.translate(0, 0.674, zSign * 0.022);
        inlayParts.push(stud);
      }

      const inlayGeo = trackGeo(mergeGeometries(inlayParts));

      // 4. Faceted Mana Gem (center at origin of orbGroup, which sits at y = 0.805)
      const gemGeo = trackGeo(new THREE.IcosahedronGeometry(0.042, isLite ? 0 : 1));
      gemGeo.scale(0.90, 1.18, 0.90);

      // 5. Orbiting Astrolabe Ring with 4 cardinal diamond pips
      const ringParts = [];
      const mainRing = new THREE.TorusGeometry(0.066, 0.0020, ringTubeSegs, ringSegs);
      ringParts.push(mainRing);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const pip = new THREE.OctahedronGeometry(0.0044, 0);
        pip.scale(0.8, 0.8, 1.3);
        pip.translate(Math.cos(a) * 0.066, Math.sin(a) * 0.066, 0);
        ringParts.push(pip);
      }
      const ringGeo = trackGeo(mergeGeometries(ringParts));

      return { shaftGeo, goldGeo, inlayGeo, gemGeo, ringGeo };
    }

    const highGeos = buildQualityGeometries(false);
    const liteGeos = buildQualityGeometries(true);
    const initialGeos = quality === 'lite' ? liteGeos : highGeos;

    // Meshes (strictly <= 8 draw calls total!)
    const shaftMesh = new THREE.Mesh(initialGeos.shaftGeo, shaftMat);
    shaftMesh.name = 'WandShaft';
    shaftMesh.castShadow = true;
    shaftMesh.receiveShadow = true;
    group.add(shaftMesh);

    const goldMesh = new THREE.Mesh(initialGeos.goldGeo, goldMat);
    goldMesh.name = 'WandGoldFiligree';
    goldMesh.castShadow = true;
    goldMesh.receiveShadow = true;
    group.add(goldMesh);

    const inlayMesh = new THREE.Mesh(initialGeos.inlayGeo, inlayMat);
    inlayMesh.name = 'WandArcaneInlay';
    inlayMesh.castShadow = true;
    inlayMesh.receiveShadow = true;
    group.add(inlayMesh);

    // Mana Gem Assembly at y = 0.805 (within 0.8 - 0.9 from grip)
    const orbGroup = new THREE.Group();
    orbGroup.name = 'ArcaneGemCluster';
    orbGroup.position.set(0, 0.805, 0);
    group.add(orbGroup);

    const gemMesh = new THREE.Mesh(initialGeos.gemGeo, gemMat);
    gemMesh.name = 'ManaGem';
    gemMesh.castShadow = true;
    orbGroup.add(gemMesh);

    const ringPivot = new THREE.Group();
    ringPivot.rotation.set(0.44, 0.12, -0.28);
    orbGroup.add(ringPivot);

    const ringMesh = new THREE.Mesh(initialGeos.ringGeo, ringMat);
    ringMesh.name = 'AstrolabeRing';
    ringPivot.add(ringMesh);

    // Floating Crystal Shards via InstancedMesh (5 shards = 1 draw call!)
    const shardCount = 5;
    const shardGeo = trackGeo(new THREE.OctahedronGeometry(0.0072, 0));
    shardGeo.scale(0.72, 1.55, 0.72);
    const shardMesh = new THREE.InstancedMesh(shardGeo, shardMat, shardCount);
    shardMesh.name = 'FloatingManaShards';
    shardMesh.frustumCulled = false;
    orbGroup.add(shardMesh);

    // Radial Glow Sprite
    const aura = new THREE.Sprite(auraMat);
    aura.name = 'ManaAura';
    aura.position.set(0, 0, -0.012);
    aura.scale.set(0.24, 0.24, 1);
    orbGroup.add(aura);

    // Arcane Sparkle Motes (High quality only, 40 particles = 1 draw call)
    const dustCount = 40;
    const dustPos = new Float32Array(dustCount * 3);
    const dustOrig = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      const a = i * 2.3999632297;
      const r = 0.056 + ((i * 37) % 100) / 100 * 0.042;
      dustOrig[i * 3] = Math.cos(a) * r;
      dustOrig[i * 3 + 1] = ((((i * 53) % 100) / 100) - 0.5) * 0.11;
      dustOrig[i * 3 + 2] = Math.sin(a) * r * 0.75;
      dustPos[i * 3] = dustOrig[i * 3];
      dustPos[i * 3 + 1] = dustOrig[i * 3 + 1];
      dustPos[i * 3 + 2] = dustOrig[i * 3 + 2];
    }
    const dustGeo = trackGeo(new THREE.BufferGeometry());
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dust = new THREE.Points(dustGeo, dustMat);
    dust.name = 'ManaSparkles';
    dust.frustumCulled = false;
    orbGroup.add(dust);

    // Pre-allocated math objects for zero-GC update loop
    const _dummy = new THREE.Object3D();

    function applyColor(hex) {
      if (hex && hex.isColor) {
        baseColor.copy(hex);
      } else {
        baseColor.set(hex);
      }
      baseColor.getHSL(_hsl);
      // Rich vibrant emissive tint shifted slightly brighter
      emissiveColor.setHSL(_hsl.h, Math.min(1, _hsl.s * 1.05), Math.min(0.62, Math.max(0.32, _hsl.l * 0.95)));
      shardColor.setHSL((_hsl.h + 0.04) % 1, Math.min(1, _hsl.s * 0.95), Math.min(0.72, _hsl.l + 0.10));

      gemMat.color.copy(baseColor);
      gemMat.emissive.copy(emissiveColor);
      ringMat.emissive.copy(emissiveColor);
      shardMat.color.copy(shardColor);
      shardMat.emissive.copy(emissiveColor);
      auraMat.color.copy(shardColor);
      dustMat.color.copy(shardColor);
    }

    function syncVisualState() {
      const activeLevel = Math.max(magic ? 0.55 : 0, glow);
      const pulse = magic ? 0.12 * Math.sin(elapsed * 3.6) : 0;

      // Gem emission responds immediately to both setMagic and external setGlow(0..1)
      const baseEmissive = magic ? 0.88 : 0.22;
      gemMat.emissiveIntensity = baseEmissive + glow * 1.95 + pulse;
      gemMat.roughness = Math.max(0.05, 0.12 - activeLevel * 0.05);

      ringMat.emissiveIntensity = 0.06 + (magic ? 0.28 : 0) + glow * 0.85;
      shardMat.emissiveIntensity = 0.28 + (magic ? 0.65 : 0) + glow * 1.55;

      // Glow sprite stays compact so it never washes out first-person sightline
      const showAura = magic || glow > 0.015;
      aura.visible = showAura;
      if (showAura) {
        const auraIntensity = Math.max(magic ? 0.42 + 0.08 * Math.sin(elapsed * 3.6) : 0, glow * 0.88);
        auraMat.opacity = Math.min(0.95, auraIntensity);
        const s = 0.21 + (magic ? 0.04 : 0) + glow * 0.14 + (magic ? 0.018 * Math.sin(elapsed * 3.6) : 0);
        aura.scale.set(s, s, 1);
      }

      dust.visible = (magic || glow > 0.05) && quality === 'high';
      if (dust.visible) {
        dustMat.opacity = Math.min(0.95, (magic ? 0.72 : 0.25) + glow * 0.55);
      }
    }

    function updateShardsAndMotion(dt) {
      const speedMult = 1.0 + (magic ? 2.6 : 0) + glow * 3.5;

      // Gentle hover & breathing on the main gem
      const gemPulse = 1 + (magic ? 0.025 * Math.sin(elapsed * 3.6) : 0) + glow * 0.04;
      gemMesh.scale.setScalar(gemPulse);
      gemMesh.rotation.y += dt * 0.45 * speedMult;

      // Astrolabe ring rotation
      ringMesh.rotation.z += dt * 0.65 * speedMult;
      ringPivot.rotation.y += dt * 0.35 * speedMult;

      // Orbiting small crystal shards (compact radius 0.062 - 0.075)
      for (let i = 0; i < shardCount; i++) {
        const phase = (i / shardCount) * Math.PI * 2;
        const orbitAngle = elapsed * (0.75 * speedMult) * (i % 2 === 0 ? 1 : -0.82) + phase;
        const radius = 0.064 + (i % 2) * 0.008 + glow * 0.007;
        const bob = Math.sin(elapsed * (1.8 + i * 0.25) + phase) * 0.018;
        const tiltY = Math.sin(orbitAngle + phase) * 0.016;

        _dummy.position.set(
          Math.cos(orbitAngle) * radius,
          bob + tiltY,
          Math.sin(orbitAngle) * radius * 0.88
        );
        _dummy.rotation.set(
          elapsed * 0.9 + phase,
          orbitAngle + elapsed * 1.1,
          Math.sin(elapsed + phase) * 0.4
        );
        const sc = 1 + glow * 0.25;
        _dummy.scale.setScalar(sc);
        _dummy.updateMatrix();
        shardMesh.setMatrixAt(i, _dummy.matrix);
      }
      shardMesh.instanceMatrix.needsUpdate = true;

      // Sparkle particles in high quality mode
      if (dust.visible) {
        const pos = dustGeo.getAttribute('position');
        const spinRate = 0.55 * speedMult;
        for (let i = 0; i < dustCount; i++) {
          const a = elapsed * spinRate + i * 0.18;
          const c = Math.cos(a);
          const s = Math.sin(a);
          const x = dustOrig[i * 3];
          const z = dustOrig[i * 3 + 2];
          pos.array[i * 3] = x * c - z * s;
          pos.array[i * 3 + 1] = dustOrig[i * 3 + 1] + 0.014 * Math.sin(elapsed * 2.1 + i);
          pos.array[i * 3 + 2] = x * s + z * c;
        }
        pos.needsUpdate = true;
      }
    }

    function setMagic(value) {
      magic = !!value;
      syncVisualState();
    }

    function setGlow(value) {
      glow = clamp01(value);
      syncVisualState();
    }

    function setColor(hex) {
      applyColor(hex);
      syncVisualState();
    }

    function setQuality(mode) {
      const next = mode === 'lite' ? 'lite' : 'high';
      if (next !== quality) {
        quality = next;
        const g = quality === 'lite' ? liteGeos : highGeos;
        shaftMesh.geometry = g.shaftGeo;
        goldMesh.geometry = g.goldGeo;
        inlayMesh.geometry = g.inlayGeo;
        gemMesh.geometry = g.gemGeo;
        ringMesh.geometry = g.ringGeo;
      }
      syncVisualState();
    }

    function update(dt = 0, givenElapsed) {
      const safeDt = Math.max(0, Math.min(0.1, Number(dt) || 0));
      elapsed = Number.isFinite(givenElapsed) ? givenElapsed : elapsed + safeDt;
      updateShardsAndMotion(safeDt);
      syncVisualState();
    }

    function dispose() {
      if (group.parent) group.parent.remove(group);
      for (const g of resources.geometries) g.dispose();
      for (const m of resources.materials) m.dispose();
      for (const t of resources.textures) t.dispose();
    }

    applyColor(baseColor);
    updateShardsAndMotion(0);
    syncVisualState();

    group.userData.weapon = 'MagicWand';
    group.userData.orbLocalY = 0.805;

    return {
      group,
      update,
      setMagic,
      setGlow,
      setColor,
      setQuality,
      dispose,
      get magic() { return magic; },
      get quality() { return quality; },
      get glow() { return glow; },
      get color() { return baseColor.getHex(); }
    };
  }

  // ================= 木の杖（赤い魔石の杖） =================
  const WOOD_CANVAS = {};   // 木目の絵の使い回し（high と lite で1枚ずつ）
  // 元: Megumin_Staff_ThreeJS_Source/src/megumin-staff.js（three r160・全長 約5.6）。
  // 形・色・材質の組み合わせは元のまま。ゲーム用に変えたのは次のところだけ:
  //  - 握り（布巻きの真ん中）を原点にして、全長が約 1.0 になるよう一様に縮める（options.length で変えられる）
  //  - three r149 で動くように colorSpace を外す（ゲームの描画は色の変換をしないので、テクスチャはそのまま使う）
  //  - 同じ材質の部品を1つにまとめて、描画の呼び出しを 約38回 → 10回に減らす（色の違う部品は頂点の色で残す）
  //  - quality 'lite' のときは、形の細かさ（分割の数）を減らす
  //  - setGlow(0〜1)・setColor(hex)・resetColor() を足す。魔石の光る玉の模様は白にして、色は材質の色で付ける
  function createMeguminStaff(THREE, options) {
    options = options || {};
    const group = new THREE.Group();
    group.name = 'MeguminStaff';
    const body = new THREE.Group();   // 元の座標のままの模型。group の中で縮めて、握りを原点に合わせる
    body.name = 'MeguminStaffBody';
    group.add(body);
    let quality = options.quality === 'lite' ? 'lite' : 'high';
    const lite = quality === 'lite';
    let magic = !!options.magic;
    let glow = 0;
    let elapsed = 0;
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z || 0);
    const Q = (h, l) => (lite ? l : h);   // 細かさ: high の値, lite の値

    const brown = new THREE.MeshStandardMaterial({ color: 0x73402b, roughness: 0.77, metalness: 0 });
    const darkWood = new THREE.MeshStandardMaterial({ color: 0x542b1d, roughness: 0.84 });
    const topFace = new THREE.MeshStandardMaterial({ color: 0x865235, roughness: 0.78, metalness: 0 });
    const cloth = new THREE.MeshStandardMaterial({ color: 0xd4d0c4, roughness: 0.96, side: THREE.DoubleSide });
    const clothLight = new THREE.MeshStandardMaterial({ color: 0xe6e0d1, roughness: 0.92, side: THREE.DoubleSide });
    const stitch = new THREE.MeshStandardMaterial({ color: 0x61616a, roughness: 0.98 });
    const stitchSoft = new THREE.MeshStandardMaterial({ color: 0x9c9ba0, roughness: 0.98 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xe2ac45, roughness: 0.3, metalness: 0.68 });
    const goldEdge = new THREE.MeshStandardMaterial({ color: 0x835328, roughness: 0.46, metalness: 0.65 });
    const ORB_COL = 0xb90c1c, ORB_EMI = 0x4c020b;
    const orbMat = new THREE.MeshPhysicalMaterial({
      color: ORB_COL, roughness: 0.20, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.11,
      emissive: ORB_EMI, emissiveIntensity: 0.15
    });
    brown.dispose();   // 元のコードでも使われていない

    // 木目のテクスチャ（ブラウザの中で作る）。作るのに時間がかかるので、絵（canvas）は一度作ったら使い回す
    // 元のコードと同じ乱数の順番・同じ式。木目の線から遠い所（線の太さの約6倍より先）は値がほぼ0なので計算を省いた（見た目は同じ）
    function makeWoodTexture() {
      const W = lite ? 128 : 256, H = lite ? 512 : 1024, key = W + 'x' + H;
      let canvas = WOOD_CANVAS[key];
      if (!canvas) {
        canvas = document.createElement('canvas');
        canvas.width = W; canvas.height = H;
        const ctx = canvas.getContext('2d');
        const img = ctx.createImageData(W, H);
        let seed = 17133;
        const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
        const fx = W / 256, fy = H / 1024;
        const lines = Array.from({ length: 28 }, (_, i) => ({ x: (i + random() * 0.45) * 256 / 28, a: 1.5 + random() * 2.5, wave: random() * 6.28, width: 0.25 + random() * 1.2 }));
        const grain = new Float32Array(W);
        for (let yy = 0; yy < H; yy++) {
          const y = yy / fy;
          grain.fill(0);
          for (const l of lines) {
            const cxl = l.x + Math.sin(y * 0.007 + l.wave) * l.a + Math.sin(y * 0.022 + l.wave * 2) * 0.8;
            const ww = l.width * l.width * 1.8, reach = l.width * 6;
            const x0 = Math.max(0, Math.floor((cxl - reach) * fx)), x1 = Math.min(W - 1, Math.ceil((cxl + reach) * fx));
            for (let xx = x0; xx <= x1; xx++) { const dx = xx / fx - cxl; grain[xx] += Math.exp(-(dx * dx) / ww) * -18; }
          }
          for (let xx = 0; xx < W; xx++) {
            const x = xx / fx;
            const fine = 2.2 * Math.sin(x * 0.95 + Math.sin(y * 0.014) * 2) + 2.4 * Math.sin(x * 0.20 + y * 0.004);
            const noise = (random() - 0.5) * 9;
            const light = grain[xx] + fine + noise;
            const k = (yy * W + xx) * 4;
            if (img && img.data) {
              img.data[k] = Math.max(0, 113 + light);
              img.data[k + 1] = Math.max(0, 65 + light * 0.72);
              img.data[k + 2] = Math.max(0, 41 + light * 0.63);
              img.data[k + 3] = 255;
            }
          }
        }
        if (ctx.putImageData) ctx.putImageData(img, 0, 0);
        WOOD_CANVAS[key] = canvas;
      }
      const tex = new THREE.CanvasTexture(canvas);
      // r149: colorSpace は無い。ゲームの描画は色の変換をしないので encoding も既定（Linear）のままにする
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 4;
      return tex;
    }
    const woodTexture = makeWoodTexture();
    const woodShaftMat = new THREE.MeshStandardMaterial({ map: woodTexture, roughness: 0.79, color: 0xffffff });

    const shaftX = y => -0.22 + 0.038 * Math.sin((y + 2.71) * 1.45) + 0.010 * Math.sin(y * 3.45);
    const shaftZ = y => 0.008 * Math.sin((y + 2.0) * 1.12);
    const woodRadius = y => 0.075 + 0.011 * Math.max(0, (y - 0.12) / 1.35) + 0.025 * Math.max(0, (y - 0.64) / 0.80);

    // 太さの変わる軸（円柱を積むのではなく、ひと続きの形）
    function makeRoundShaft(y0, y1, radius, nY, nA, material) {
      const p = [], uv = [], idx = [];
      for (let i = 0; i <= nY; i++) {
        const t = i / nY, y = y0 + (y1 - y0) * t, rad = radius(y);
        for (let j = 0; j <= nA; j++) {
          const a = j / nA * Math.PI * 2;
          const bark = 1 + 0.012 * Math.sin(y * 11 + a * 3) + 0.008 * Math.sin(y * 23 - a * 5);
          p.push(shaftX(y) + Math.cos(a) * rad * bark, y, shaftZ(y) + Math.sin(a) * rad * bark);
          uv.push(j / nA, t);
        }
      }
      for (let i = 0; i < nY; i++) for (let j = 0; j < nA; j++) {
        const a = i * (nA + 1) + j, b = a + nA + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, material); body.add(m);
      return m;
    }
    makeRoundShaft(-2.78, 1.43, woodRadius, Q(90, 22), Q(16, 8), woodShaftMat);
    // 丸い石突き
    const butt = new THREE.Mesh(new THREE.SphereGeometry(0.074, Q(16, 8), Q(10, 6)), darkWood);
    butt.position.set(shaftX(-2.77), -2.77, shaftZ(-2.77)); body.add(butt);

    // 布を巻いた握り
    const gripBottom = -1.94, gripTop = 0.43;
    const clothRadius = y => woodRadius(y) + 0.011;
    makeRoundShaft(gripBottom, gripTop, clothRadius, Q(110, 26), Q(20, 8), cloth);

    // 軸のわずかな曲がりに沿う、らせんの布と縫い目
    function makeHelicalRibbon(y0, y1, turns, phase, width, radExtra, material, segments) {
      const p = [], uv = [], idx = [];
      for (let i = 0; i <= segments; i++) {
        const t = i / segments, y = y0 + (y1 - y0) * t, a = t * turns * Math.PI * 2 + phase;
        for (const edge of [-1, 1]) {
          const yy = Math.min(gripTop + 0.025, Math.max(gripBottom - 0.025, y + edge * width * 0.5));
          const r = clothRadius(yy) + radExtra;
          p.push(shaftX(yy) + Math.cos(a) * r, yy, shaftZ(yy) + Math.sin(a) * r);
          uv.push(t, edge === -1 ? 0 : 1);
        }
      }
      for (let i = 0; i < segments; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, material); body.add(m); return m;
    }
    makeHelicalRibbon(gripBottom + 0.025, gripTop - 0.025, 9.25, 0.5, 0.122, 0.0035, clothLight, Q(540, 110));
    makeHelicalRibbon(gripBottom + 0.023, gripTop - 0.023, 9.25, 0.5, 0.009, 0.008, stitchSoft, Q(460, 90));
    makeHelicalRibbon(gripBottom + 0.023, gripTop - 0.023, -9.25, 2.9, 0.008, 0.009, stitch, Q(460, 90));
    // 巻きの両端の縁
    function ringAt(y, radius, thick, material) {
      const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, thick, Q(7, 4), Q(32, 14)), material);
      mesh.rotation.x = Math.PI / 2;
      mesh.position.set(shaftX(y), y, shaftZ(y)); body.add(mesh); return mesh;
    }
    ringAt(gripBottom, 0.089, 0.009, stitchSoft);
    ringAt(gripTop, 0.092, 0.009, stitchSoft);

    // 特徴の、開いたC字のフック（面取りした彫りの形）
    const ctrl = [
      V3(-0.22, 1.32), V3(-0.37, 1.54), V3(-0.53, 1.82), V3(-0.58, 2.05),
      V3(-0.52, 2.28), V3(-0.35, 2.47), V3(-0.10, 2.57), V3(0.16, 2.56),
      V3(0.33, 2.45), V3(0.45, 2.31), V3(0.51, 2.31), V3(0.75, 2.76)
    ];
    const widths = [0.24, 0.27, 0.30, 0.31, 0.30, 0.25, 0.25, 0.23, 0.22, 0.17, 0.18, 0.22];
    const hookCurve = new THREE.CatmullRomCurve3(ctrl, false, 'centripetal', 0.42);
    const HS = Q(110, 40), left = [], right = [];
    function widthAt(t) {
      const q = t * (widths.length - 1), i = Math.min(widths.length - 2, Math.floor(q)), f = q - i;
      const z = f * f * (3 - 2 * f);
      return widths[i] * (1 - z) + widths[i + 1] * z;
    }
    for (let i = 0; i <= HS; i++) {
      const t = i / HS, p = hookCurve.getPoint(t), tangent = hookCurve.getTangent(t).normalize();
      const normal = V3(-tangent.y, tangent.x);
      const w = widthAt(t) * 0.5;
      left.push([p.x + normal.x * w, p.y + normal.y * w]);
      right.push([p.x - normal.x * w, p.y - normal.y * w]);
    }
    const shape = new THREE.Shape();
    shape.moveTo(left[0][0], left[0][1]);
    for (let i = 1; i < left.length; i++) shape.lineTo(left[i][0], left[i][1]);
    for (let i = right.length - 1; i >= 0; i--) shape.lineTo(right[i][0], right[i][1]);
    shape.closePath();
    const headGeometry = new THREE.ExtrudeGeometry(shape, {
      depth: 0.205, steps: 1, bevelEnabled: true, bevelThickness: 0.029, bevelSize: 0.027,
      bevelSegments: Q(3, 1), curveSegments: 12
    });
    headGeometry.translate(0, 0, -0.1025);
    const head = new THREE.Mesh(headGeometry, [topFace, darkWood]);
    head.name = 'HandCarvedCrescentHead'; body.add(head);
    // フックの両面に沿う、細い木目の線
    const grainColors = [0x663721, 0xae754c, 0x5f3524, 0x9b6343];
    const NL = Q(75, 24);
    for (const side of [-1, 1]) {
      for (let strand = 0; strand < 4; strand++) {
        const pts = [], tStart = 0.015 + strand * 0.016, tEnd = 0.91 - strand * 0.03;
        for (let i = 0; i <= NL; i++) {
          const t = tStart + (tEnd - tStart) * i / NL;
          const c = hookCurve.getPoint(t), tg = hookCurve.getTangent(t), nx = -tg.y, ny = tg.x;
          const offset = (strand - 1.4) * 0.030 + 0.007 * Math.sin(t * 47 + strand * 1.7);
          pts.push(V3(c.x + nx * offset, c.y + ny * offset, side * 0.137));
        }
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        const mat = new THREE.LineBasicMaterial({ color: grainColors[strand], transparent: true, opacity: 0.42 });
        const l = new THREE.Line(geo, mat); l.renderOrder = 2; body.add(l);
      }
    }

    // フックの下の、2本の真鍮の帯（目立つ二重の線）
    function collar(t, width) {
      const center = hookCurve.getPoint(t), tan = hookCurve.getTangent(t).normalize();
      const normal = V3(-tan.y, tan.x);
      const length = widthAt(t) + 0.068;
      const g = new THREE.BoxGeometry(length, width, 0.30, 1, 1, 1);
      const m = new THREE.Mesh(g, [gold, gold, goldEdge, goldEdge, gold, gold]);
      m.rotation.z = Math.atan2(normal.y, normal.x);
      m.position.set(center.x, center.y, 0.001);
      body.add(m);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(length + 0.012, 0.012, 0.315), goldEdge);
      edge.rotation.z = m.rotation.z;
      edge.position.set(center.x + tan.x * width * 0.55, center.y + tan.y * width * 0.55, 0.003);
      body.add(edge);
    }
    collar(0.265, 0.062);
    collar(0.327, 0.062);

    // フックの中に浮かぶ、赤い魔石
    const orbGroup = new THREE.Group(); orbGroup.name = 'RubyManatite';
    orbGroup.position.set(-0.02, 2.015, 0.024);
    body.add(orbGroup);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.257, Q(48, 20), Q(32, 14)), orbMat);
    orb.name = 'RedManaOrb'; orbGroup.add(orb);
    // 小さなつや（2つを1つの形にまとめる）
    const HL_COL = 0xffa79e;
    const highlightMat = new THREE.MeshBasicMaterial({ color: HL_COL, transparent: true, opacity: 0.54, depthWrite: false });
    {
      const a = new THREE.SphereGeometry(0.038, Q(12, 6), Q(8, 4)); a.scale(0.74, 1.7, 0.45); a.translate(-0.082, 0.092, 0.242);
      const b = new THREE.SphereGeometry(0.016, Q(9, 6), Q(8, 4)); b.translate(-0.128, 0.034, 0.227);
      const hl = new THREE.Mesh(mergeParts([{ geo: a }, { geo: b }], false, false), highlightMat);
      a.dispose(); b.dispose();
      hl.name = 'OrbHighlights'; orbGroup.add(hl);
    }

    // 魔石のまわりの光（模様は白。色は材質の色で付ける。元の赤い光と同じ見え方になる色を既定にした）
    function makeGlowTexture() {
      const canvas = document.createElement('canvas'); canvas.width = 128; canvas.height = 128;
      const cx = canvas.getContext('2d');
      if (cx.createRadialGradient) {
        const grad = cx.createRadialGradient(64, 64, 2, 64, 64, 63);
        grad.addColorStop(0, 'rgba(255,255,255,0.9)');
        grad.addColorStop(0.25, 'rgba(255,255,255,0.54)');
        grad.addColorStop(0.54, 'rgba(255,255,255,0.15)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        cx.fillStyle = grad; cx.fillRect(0, 0, 128, 128);
      }
      return new THREE.CanvasTexture(canvas);
    }
    const AURA_COL = 0xff170a;   // 元の「赤い模様 × 0xff5335」とほぼ同じ色
    const glowMat = new THREE.SpriteMaterial({
      map: makeGlowTexture(), color: AURA_COL, transparent: true, blending: THREE.AdditiveBlending,
      opacity: 0.52, depthWrite: false, depthTest: true
    });
    const aura = new THREE.Sprite(glowMat); aura.scale.set(1.23, 1.23, 1); aura.position.z = -0.17; orbGroup.add(aura);

    // 魔石のまわりを漂う粒（high のときだけ）
    const count = 110, pp = new Float32Array(count * 3), orig = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = i * 2.3999632297, r = 0.32 + Math.sqrt((i * 53) % 101 / 101) * 0.52;
      orig[i * 3] = Math.cos(a) * r;
      orig[i * 3 + 1] = Math.sin(a * 2.37) * 0.48;
      orig[i * 3 + 2] = Math.sin(a) * 0.19;
      pp[i * 3] = orig[i * 3]; pp[i * 3 + 1] = orig[i * 3 + 1]; pp[i * 3 + 2] = orig[i * 3 + 2];
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    const DUST_COL = 0xff9b54;
    const dustMat = new THREE.PointsMaterial({
      color: DUST_COL, size: 0.027, sizeAttenuation: true, transparent: true, opacity: 0.75,
      depthWrite: false, blending: THREE.AdditiveBlending
    });
    const dust = new THREE.Points(dustGeo, dustMat); dust.frustumCulled = false; orbGroup.add(dust);

    // 回る光の輪
    const HALO_COL = 0xea5c32;
    const haloMat = new THREE.MeshBasicMaterial({
      color: HALO_COL, transparent: true, opacity: 0.32, side: THREE.DoubleSide,
      depthWrite: false, blending: THREE.AdditiveBlending
    });
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.006, Q(5, 3), Q(100, 40)), haloMat);
    halo.rotation.x = 0.38; orbGroup.add(halo);

    // ---- 同じ材質の部品を1つにまとめる（描画の呼び出しを減らす。形と色は変えない） ----
    // pieces: [{ geo, matrix?, start?, count?, color? }]
    function mergeParts(pieces, withUV, withColor) {
      const P = [], N = [], U = [], C = [];
      const v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3();
      for (const pc of pieces) {
        const g = pc.geo, idx = g.index, pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
        const m4 = pc.matrix || new THREE.Matrix4();
        nm.getNormalMatrix(m4);
        const total = idx ? idx.count : pos.count;
        const s0 = pc.start || 0, cnt = pc.count != null ? Math.min(pc.count, total - s0) : total - s0;
        const col = pc.color;
        for (let k = s0; k < s0 + cnt; k++) {
          const vi = idx ? idx.getX(k) : k;
          v.fromBufferAttribute(pos, vi).applyMatrix4(m4); P.push(v.x, v.y, v.z);
          if (nor) { n.fromBufferAttribute(nor, vi).applyMatrix3(nm).normalize(); N.push(n.x, n.y, n.z); } else N.push(0, 1, 0);
          if (withUV) { if (uv) U.push(uv.getX(vi), uv.getY(vi)); else U.push(0, 0); }
          if (withColor) C.push(col.r, col.g, col.b);
        }
      }
      const out = new THREE.BufferGeometry();
      out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      if (withUV) out.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
      if (withColor) out.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
      out.computeBoundingBox(); out.computeBoundingSphere();
      return out;
    }
    const BUCKET = new Map([
      [woodShaftMat, 'wood'],
      [darkWood, 'dark'], [topFace, 'dark'],
      [cloth, 'cloth'], [clothLight, 'cloth'], [stitch, 'cloth'], [stitchSoft, 'cloth'],
      [gold, 'gold'], [goldEdge, 'gold']
    ]);
    const buckets = { wood: [], dark: [], cloth: [], gold: [] };
    const lineSeg = [], lineCol = [];
    const oldMeshes = [];
    for (const ch of body.children.slice()) {
      if (ch === orbGroup) continue;
      ch.updateMatrix();
      if (ch.isLine) {
        const pa = ch.geometry.attributes.position, c = ch.material.color;
        for (let i = 0; i < pa.count - 1; i++) {
          lineSeg.push(pa.getX(i), pa.getY(i), pa.getZ(i), pa.getX(i + 1), pa.getY(i + 1), pa.getZ(i + 1));
          lineCol.push(c.r, c.g, c.b, c.r, c.g, c.b);
        }
        oldMeshes.push(ch); continue;
      }
      if (!ch.isMesh) continue;
      const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
      const groups = Array.isArray(ch.material) && ch.geometry.groups.length ? ch.geometry.groups : [{ start: 0, count: Infinity, materialIndex: 0 }];
      for (const gr of groups) {
        const mat = mats[gr.materialIndex || 0], key = BUCKET.get(mat);
        if (!key) continue;
        buckets[key].push({ geo: ch.geometry, matrix: ch.matrix.clone(), start: gr.start, count: gr.count === Infinity ? null : gr.count, color: mat.color.clone() });
      }
      oldMeshes.push(ch);
    }
    const merged = {};
    {
      merged.wood = new THREE.Mesh(mergeParts(buckets.wood, true, false), woodShaftMat);
      merged.dark = new THREE.Mesh(mergeParts(buckets.dark, false, true), new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.8, metalness: 0 }));
      merged.cloth = new THREE.Mesh(mergeParts(buckets.cloth, false, true), new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }));
      merged.gold = new THREE.Mesh(mergeParts(buckets.gold, false, true), new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.34, metalness: 0.67 }));
      const lg = new THREE.BufferGeometry();
      lg.setAttribute('position', new THREE.Float32BufferAttribute(lineSeg, 3));
      lg.setAttribute('color', new THREE.Float32BufferAttribute(lineCol, 3));
      merged.grain = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xffffff, vertexColors: true, transparent: true, opacity: 0.42 }));
      merged.grain.renderOrder = 2;
    }
    for (const o of oldMeshes) {
      body.remove(o);
      if (o.geometry) o.geometry.dispose();
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of ms) if (m !== woodShaftMat) m.dispose();
    }
    merged.wood.name = 'StaffWood'; merged.dark.name = 'StaffDarkWood'; merged.cloth.name = 'StaffCloth'; merged.gold.name = 'StaffBrass'; merged.grain.name = 'StaffGrain';
    for (const k of ['wood', 'dark', 'cloth', 'gold', 'grain']) body.add(merged[k]);

    // ---- 縮めて、握りを原点に ----
    const box = new THREE.Box3();
    for (const k of ['wood', 'dark', 'cloth', 'gold']) { merged[k].geometry.computeBoundingBox(); box.union(merged[k].geometry.boundingBox); }
    const rawLen = box.max.y - box.min.y;
    const gripY = options.gripY != null ? options.gripY : (gripBottom + gripTop) / 2;   // 布巻きの真ん中（元の座標で y ≒ -0.755）
    const k = (options.length || 1.0) / rawLen;
    body.scale.setScalar(k);
    body.position.set(-shaftX(gripY) * k, -gripY * k, -shaftZ(gripY) * k);
    dustMat.size = 0.027 * k;   // 粒の大きさは物の縮め方では変わらないので、ここで縮める

    // ---- 光と色 ----
    const cur = { orb: new THREE.Color(ORB_COL), emi: new THREE.Color(ORB_EMI), aura: new THREE.Color(AURA_COL), dust: new THREE.Color(DUST_COL), halo: new THREE.Color(HALO_COL), hl: new THREE.Color(HL_COL) };
    const DEF = { orb: cur.orb.clone(), emi: cur.emi.clone(), aura: cur.aura.clone(), dust: cur.dust.clone(), halo: cur.halo.clone(), hl: cur.hl.clone() };
    let colorHex = null;
    function applyColors() {
      orbMat.color.copy(cur.orb); orbMat.emissive.copy(cur.emi);
      glowMat.color.copy(cur.aura); dustMat.color.copy(cur.dust); haloMat.color.copy(cur.halo); highlightMat.color.copy(cur.hl);
    }
    function setColor(hex) {
      if (hex == null) return resetColor();
      const c = new THREE.Color(hex), w = new THREE.Color(0xffffff);
      cur.orb.copy(c).multiplyScalar(0.8);                  // 元の魔石は少し暗い赤
      cur.emi.copy(c).multiplyScalar(0.35);
      cur.aura.copy(c);
      cur.dust.copy(c).lerp(w, 0.35);
      cur.halo.copy(c).lerp(w, 0.12);
      cur.hl.copy(c).lerp(w, 0.65);
      colorHex = c.getHex();
      applyColors();
    }
    function resetColor() {
      for (const key in DEF) cur[key].copy(DEF[key]);
      colorHex = null;
      applyColors();
    }
    function syncMode() {
      // magic（いつも光らせる）と glow（撃った瞬間の光）の、大きい方を使う
      const pulse = magic ? Math.sin(elapsed * 3.25) : 0;
      const act = Math.max(magic ? 1 : 0, glow);
      aura.visible = act > 0.01;
      halo.visible = act > 0.01;
      dust.visible = quality === 'high' && (magic || glow > 0.3);
      const emiMagic = magic ? 0.83 + 0.19 * pulse : 0.13;
      orbMat.emissiveIntensity = Math.max(emiMagic, 0.13 + glow * 1.6);
      glowMat.opacity = Math.max(magic ? 0.37 + 0.13 * pulse : 0, glow * 0.75);
      const as = Math.max(magic ? 1.22 + 0.12 * pulse : 0, 1.0 + glow * 0.45);
      aura.scale.set(as, as, 1);
      haloMat.opacity = Math.max(magic ? 0.27 + 0.10 * pulse : 0, glow * 0.45);
      dustMat.opacity = 0.75 * Math.max(magic ? 1 : 0, Math.min(1, glow * 1.3));
    }
    function setMagic(value) { magic = !!value; syncMode(); }
    function setQuality(mode) { quality = mode === 'lite' ? 'lite' : 'high'; if (lite) quality = 'lite'; syncMode(); }   // 形の細かさは作るときに決まる（lite で作った物は lite のまま）
    function setGlow(x) { const n = Number(x); glow = isFinite(n) ? Math.max(0, Math.min(1, n)) : 0; syncMode(); }
    function update(dt, givenElapsed) {
      const sdt = Math.max(0, Math.min(0.1, Number(dt) || 0));
      elapsed = Number.isFinite(givenElapsed) ? givenElapsed : elapsed + sdt;
      const pulse = Math.sin(elapsed * 3.25);
      const act = Math.max(magic ? 1 : 0, glow);
      orb.scale.setScalar(magic ? 1 + 0.017 * pulse : 1 + glow * 0.03);
      if (act > 0.01) {
        halo.rotation.z = elapsed * (0.37 + glow * 0.8);
        halo.rotation.y = elapsed * (0.22 + glow * 0.5);
      }
      if (dust.visible) {
        const pos = dustGeo.getAttribute('position'), sp = 0.35 + glow * 0.6;
        for (let i = 0; i < count; i++) {
          const a = elapsed * sp + i * 0.1, c = Math.cos(a), s = Math.sin(a), x = orig[i * 3], z = orig[i * 3 + 2];
          pos.array[i * 3] = x * c - z * s;
          pos.array[i * 3 + 1] = orig[i * 3 + 1] + 0.065 * Math.sin(elapsed * 1.7 + i);
          pos.array[i * 3 + 2] = x * s + z * c;
        }
        pos.needsUpdate = true;
      }
      syncMode();
    }
    function dispose() {
      if (group.parent) group.parent.remove(group);
      const seen = new Set();
      group.traverse(o => {
        if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); }
        const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
        for (const m of ms) if (!seen.has(m)) { seen.add(m); if (m.map) m.map.dispose(); m.dispose(); }
      });
      woodTexture.dispose();
    }
    syncMode();
    group.userData.artwork = 'Fan-made geometric reinterpretation of Megumin\u2019s staff';
    group.userData.weapon = 'MeguminStaff';
    return {
      group, update, setMagic, setQuality, setGlow, setColor, resetColor, dispose, gem: orbGroup,
      get magic() { return magic; }, get quality() { return quality; }, get glow() { return glow; }, get color() { return colorHex; },
      info: { rawLength: rawLen, scale: k, gripY }
    };
  }

  // ================= ゲームから使う口 =================
  const CFG = {
    // 手元（一人称）での置き方。IK.vmHand の中での位置・向き・大きさ。
    // 75_isekai_enemy.js が毎フレーム IK.vmHand を (0.32, -0.42, -0.6)・向き (-0.3, 0.1, -0.15) に置き、振るときに動かす。
    // 木の杖は「魔石が、前の玉と同じ所（画面の右上寄り 0.71, 0.28）に来る」ように、
    // 魔導の杖は「握りが画面の下に隠れない（0.91）」ように少し上げて小さくした（魔石 0.69, 0.24）。16:9・視野角75°で計算
    view: {
      staff: { x: 0, y: 0.26, z: 0, rx: 0, ry: 0, rz: 0, scale: 1.0 },
      wand: { x: 0, y: 0.04, z: 0, rx: 0, ry: 0, rz: 0, scale: 0.95 }
    },
    metalMax: 0.5,       // 映り込み（環境マップ）がない場面では、金属らしさが強いと黒っぽくなるので、ここまでに抑える
    colorHold: 1.0,      // 魔法を撃ったあと、魔石の色が属性の色のままでいる秒数
    chantGlow0: 0.25,    // 爆裂の詠唱の始めの光の強さ（そこから爆発の瞬間に向けて 1 まで上がる）
    blastFade: 1.2,      // 爆発の瞬間の光が消える速さ（1/秒）
    wandColor: 0x4f5eff  // 魔導の杖の魔石の元の色
  };

  // 形や材質には触らずに、ゲームの描画に合わせる
  function tune(api, kind) {
    api.group.traverse(o => {
      const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      for (const m of ms) {
        // ゲームの描画は色の変換をしない（outputEncoding は既定の Linear）。sRGB のテクスチャは暗く見えるので Linear にする
        if (m.map && THREE.LinearEncoding !== undefined && m.map.encoding !== THREE.LinearEncoding) { m.map.encoding = THREE.LinearEncoding; m.map.needsUpdate = true; m.needsUpdate = true; }
        if (m.metalness !== undefined && m.metalness > CFG.metalMax && !m.envMap) m.metalness = CFG.metalMax;
      }
      o.castShadow = false; o.receiveShadow = false;
    });
    api.kind = kind;
    if (kind === 'wand') {
      api.gem = api.group.getObjectByName('ArcaneGemCluster') || api.group;
      api.resetColor = () => api.setColor(CFG.wandColor);
    }
    return api;
  }

  // 三角形の数と描画の呼び出しの数（visibleOnly: いま見えている物だけ）
  function stats(group, visibleOnly) {
    let tris = 0, calls = 0, meshes = 0;
    const walk = (o, vis) => {
      vis = vis && o.visible;
      if (!visibleOnly || vis) {
        if (o.isMesh || o.isInstancedMesh) {
          const g = o.geometry, cnt = g.index ? g.index.count : (g.attributes.position ? g.attributes.position.count : 0);
          const inst = o.isInstancedMesh ? o.count : 1;
          if (Array.isArray(o.material) && g.groups.length) { for (const gr of g.groups) { tris += Math.min(gr.count, cnt - gr.start) / 3 * inst; calls++; } }
          else { tris += cnt / 3 * inst; calls++; }
          meshes++;
        } else if (o.isPoints || o.isLine || o.isSprite) { calls++; if (o.isSprite) tris += 2; }
      }
      for (const c of o.children) walk(c, vis);
    };
    walk(group, true);
    return { triangles: Math.round(tris), drawCalls: calls, meshes };
  }

  S.WEAPON_MODELS = {
    CFG,
    createMagicWand, createMeguminStaff,   // 元の関数（THREE を引数で受け取る）
    // 魔導の杖（武器 'wand'）。B版をそのまま使う
    createWand(quality) { return tune(createMagicWand(THREE, { quality: quality === 'lite' ? 'lite' : 'high' }), 'wand'); },
    // 木の杖（武器 'staff'）。最初の赤い魔石の杖を全長 1.0 に縮めたもの
    createStaff(quality) { return tune(createMeguminStaff(THREE, { quality: quality === 'lite' ? 'lite' : 'high' }), 'staff'); },
    stats,
    // 描画できる環境か（テストでは THREE や canvas が無いことがある）
    ok() {
      return typeof THREE !== 'undefined' && !!THREE.Group && typeof document !== 'undefined' && !!document.createElement;
    }
  };
})(SKY);
