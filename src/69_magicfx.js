/* ==== 69_magicfx.js ====
 * 魔法の演出の部品（ゲームを知らない独立した部品）。異世界の 73・74 が使う
 *   ・MAGICFX … Gemini 製。弾・命中・範囲・自分中心・雷・回復/バフ・手元の光（粒は1つのプールで描く）
 *   ・MAGICFX_EXPLOSION … 爆裂魔法（Megumin_Explosion のデモを部品にしたもの）。MAGICFX の fx.explosion から呼ばれる
 * 調整値: MAGICFX.CFG（属性ごとの色・大きさ・粒数）、MAGICFX_EXPLOSION.CFG（爆裂の大きさ・時間）。
 * 詠唱の秒数・途切れるダメージは 70_isekai_data.js の S.IK_EXPLOSION_CHANT など。
 * build.py が番号順につないで 灰空の航路.html を作る。どこに何があるかは README.md を参照。
 */
// ==== 爆裂魔法の演出 MAGICFX_EXPLOSION 開始 ====
// 元: Megumin_Explosion（17秒の映像デモ。three r160）を、ゲーム用の部品に作り直したもの（three r149）。
// 地面の狙った点の上に7層の魔法陣を縦に重ね、そこから光の柱を落として爆発させる。
// レンダラー・カメラ・UI・音・地形・光源は持たない（光源を足すと全部の素材が作り直されて止まるため）。
// 時刻1本（デモの時刻 T）から全部の見た目が決まる作り。
(function (global) {
  'use strict';
  if (typeof THREE === 'undefined') return;   // THREE がない環境（テスト）では読み込まない

  var EX = {
    demoRelease: 6.43,   // デモで光の柱が出始める時刻
    demoBlast: 7.28,     // デモで爆発する時刻
    demoEnd: 17.0,       // デモの終わり
    releaseGame: 0.55,   // 光の柱が出てから爆発までの、ゲームでの秒数（詠唱が短いときは縮む）
    postSpeed: 1.25,     // 爆発のあとの時間の進み方（1.25 → デモの9.7秒を約7.8秒で見せる）
    stackScale: 0.8,     // 魔法陣の積み重ねの大きさ（半径22のとき。いちばん上は約59m）
    blastScale: 0.62,    // 火球・炎・衝撃波・煙の大きさ（半径22のとき。火球は最大で約23m）
    screenDarkMax: 0.5,  // 詠唱中に画面を暗くする最大の濃さ（fx.screen）
    cancelDur: 0.45,     // 詠唱が途切れたとき、魔法陣が割れて消えるまでの秒数
    texDetail: 1024      // 魔法陣の模様の解像度
  };

  function clamp(x, a, b) { a = a == null ? 0 : a; b = b == null ? 1 : b; return Math.max(a, Math.min(b, x)); }
  function smooth(a, b, x) { var t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }
  function mix(a, b, t) { return a + (b - a) * t; }
  function seeded(seed) { return function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
  var ADD = THREE.AdditiveBlending;

  // ---- 共有の素材（最初の1回だけ作る。テクスチャ作りは重いので、先に warm() で作っておける） ----
  var SH = null;
  function glowTexture() {
    var c = document.createElement('canvas'); c.width = c.height = 128; var cx = c.getContext('2d');
    var grad = cx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.12, 'rgba(255,245,218,.98)'); grad.addColorStop(0.34, 'rgba(255,163,56,.51)'); grad.addColorStop(0.72, 'rgba(248,62,20,.11)'); grad.addColorStop(1, 'rgba(246,25,8,0)');
    cx.fillStyle = grad; cx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);   // r149: 色の変換なし（ゲームのレンダラーも変換なしなので、デモと同じ見え方になる）
  }
  function smokeTexture() {
    var c = document.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d');
    var grad = x.createRadialGradient(64, 64, 5, 64, 64, 63);
    grad.addColorStop(0, 'rgba(255,255,255,.7)'); grad.addColorStop(0.3, 'rgba(255,255,255,.52)'); grad.addColorStop(0.68, 'rgba(255,255,255,.22)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = grad; x.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }
  // 炎の曼荼羅（デモのまま。多重円・欠けた弧・星形・紋・焼けた縁）
  function magicTexture(seed, detail) {
    var rnd = seeded(seed), c = document.createElement('canvas'); c.width = c.height = detail;
    var ctx = c.getContext('2d'); var H = detail / 2; ctx.translate(H, H); ctx.scale(H, H);
    function strokeLine(path, w, alpha, shade, blur) {
      ctx.save(); ctx.globalAlpha = alpha == null ? 1 : alpha; ctx.lineWidth = w == null ? 0.003 : w; ctx.strokeStyle = shade || '#ffbe64'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (blur) { ctx.shadowColor = '#ff4718'; ctx.shadowBlur = blur; }
      ctx.beginPath(); path(ctx); ctx.stroke(); ctx.restore();
    }
    function circle(r, w, alpha, shade) { strokeLine(function (x) { x.arc(0, 0, r, 0, Math.PI * 2); }, w, alpha, shade || '#ffb55f', 0.033 * detail / 1024 * H); }
    function arc(r, a, b, w, alpha, shade) { strokeLine(function (x) { x.arc(0, 0, r, a, b); }, w, alpha, shade || '#ffb755', 0.027 * H); }
    [0.22, 0.28, 0.33, 0.46, 0.51, 0.64, 0.70, 0.78, 0.82, 0.89].forEach(function (r, i) { circle(r, [0.004, 0.002, 0.005, 0.003, 0.004, 0.002, 0.006, 0.002, 0.005, 0.009][i], 0.66 + i * 0.02, i % 2 ? '#ff713a' : '#ffd176'); });
    [0.87, 0.81, 0.73, 0.56, 0.39].forEach(function (r) {
      var n = Math.round(15 + r * 57);
      for (var j = 0; j < n; j++) { var a = j * Math.PI * 2 / n + (rnd() - 0.5) * 0.025, ex = 0.25 + rnd() * 0.75; arc(r, a, a + Math.PI * 2 / n * ex, 0.002 + rnd() * 0.004, 0.45 + rnd() * 0.54, rnd() > 0.5 ? '#ff5c2f' : '#ffe1a0'); }
    });
    function poly(n, r, offset, w, alpha) { strokeLine(function (x) { for (var i = 0; i <= n; i++) { var a = offset + i * Math.PI * 2 / n; var xx = Math.cos(a) * r, yy = Math.sin(a) * r; if (i) x.lineTo(xx, yy); else x.moveTo(xx, yy); } }, w, alpha, '#ffac61', 0.022 * H); }
    for (var i = 0; i < 3; i++) { poly(3, 0.55, i * Math.PI / 9, 0.0038, 0.82); poly(6, 0.68, i * Math.PI / 12, 0.0022, 0.45); }
    poly(12, 0.75, Math.PI / 12, 0.003, 0.75); poly(8, 0.42, 0, 0.004, 0.63);
    for (var i2 = 0; i2 < 36; i2++) { (function (a, k) { strokeLine(function (x) { x.moveTo(Math.cos(a) * 0.35, Math.sin(a) * 0.35); x.lineTo(Math.cos(a) * (0.44 + (k % 2) * 0.035), Math.sin(a) * (0.44 + (k % 2) * 0.035)); }, 0.004, 0.85); })(i2 * Math.PI / 18, i2); }
    for (var i3 = 0; i3 < 48; i3++) {
      var a3 = (i3 + 0.5) * Math.PI * 2 / 48;
      ctx.save(); ctx.rotate(a3); ctx.translate(0.75, 0); ctx.rotate(Math.PI / 2);
      strokeLine(function (x) { x.moveTo(-0.012, -0.027); x.lineTo(0.018, -0.017); x.lineTo(-0.008, 0.008); x.lineTo(0.02, 0.024); }, 0.003, 0.85, i3 % 4 ? '#ffb764' : '#fff0bb');
      if (i3 % 3 === 0) strokeLine(function (x) { x.moveTo(-0.018, 0.026); x.lineTo(0.017, 0.026); }, 0.0025, 0.7);
      ctx.restore();
    }
    for (var i4 = 0; i4 < 24; i4++) { (function (a) { strokeLine(function (x) { x.moveTo(Math.cos(a) * 0.51, Math.sin(a) * 0.51); x.lineTo(Math.cos(a + 0.095) * 0.61, Math.sin(a + 0.095) * 0.61); x.lineTo(Math.cos(a) * 0.70, Math.sin(a) * 0.70); }, 0.003, 0.7, '#ff7b35'); })(i4 * Math.PI / 12); }
    for (var i5 = 0; i5 < 12; i5++) { (function (a) { var e1 = 0.95 + rnd() * 0.04, e2 = 0.95 + rnd() * 0.04; strokeLine(function (x) { x.moveTo(Math.cos(a) * 0.89, Math.sin(a) * 0.89); x.lineTo(Math.cos(a + 0.025) * e1, Math.sin(a + 0.025) * e2); }, 0.006, 0.93, '#fff2ae', 0.04 * H); })(i5 * Math.PI / 6); }
    for (var i6 = 0; i6 < 12; i6++) { (function (a) { strokeLine(function (x) { x.moveTo(0, 0); x.lineTo(Math.cos(a) * 0.19, Math.sin(a) * 0.19); }, 0.003, 0.63, '#ffe08b'); })(i6 * Math.PI / 6); }
    circle(0.12, 0.004, 0.95, '#fff1b0'); circle(0.055, 0.009, 0.8, '#ffb663');
    for (var i7 = 0; i7 < 120; i7++) {
      var a7 = rnd() * Math.PI * 2, r7 = 0.885 + rnd() * 0.015, ext = 0.018 + rnd() * 0.06;
      arc(r7, a7, a7 + 0.004 + rnd() * 0.04, 0.002 + rnd() * 0.007, 0.3 + rnd() * 0.55, rnd() > 0.6 ? '#fff1a0' : '#ff5a20');
      if (i7 % 4 === 0) (function (a, r, e) { strokeLine(function (x) { x.moveTo(Math.cos(a) * r, Math.sin(a) * r); x.lineTo(Math.cos(a + 0.013) * (r + e), Math.sin(a + 0.013) * (r + e)); }, 0.0015 + rnd() * 0.004, 0.5); })(a7, r7, ext);
    }
    var tex = new THREE.CanvasTexture(c); tex.anisotropy = 2; return tex;
  }
  function warm() {
    if (SH) return SH;
    SH = {
      glow: glowTexture(), smoke: smokeTexture(),
      magic: [magicTexture(142, EX.texDetail), magicTexture(527, EX.texDetail), magicTexture(1019, EX.texDetail)],
      plane: new THREE.PlaneGeometry(1, 1),
      rim: new THREE.TorusGeometry(1, 0.0028, 3, 128),
      sphere: new THREE.SphereGeometry(1, 40, 26),
      cyl: new THREE.CylinderGeometry(1, 1, 1, 10, 1, true),
      shock: [new THREE.TorusGeometry(1, 0.045, 5, 160), new THREE.TorusGeometry(1, 0.13, 5, 160), new THREE.TorusGeometry(1, 0.30, 5, 160)],
      rise: [new THREE.TorusGeometry(1, 0.06, 5, 120), new THREE.TorusGeometry(1, 0.14, 5, 120), new THREE.TorusGeometry(1, 0.22, 5, 120)]
    };
    SH.list = [SH.plane, SH.rim, SH.sphere, SH.cyl].concat(SH.shock, SH.rise);
    return SH;
  }
  function isShared(g) { return SH && SH.list.indexOf(g) >= 0; }

  var LAYERS = [
    { y: 15, r: 10.5, delay: 0 }, { y: 21.4, r: 14.5, delay: 0.23 }, { y: 29.3, r: 19.5, delay: 0.45 },
    { y: 38.8, r: 24, delay: 0.63 }, { y: 49.6, r: 27.5, delay: 0.85 }, { y: 61.3, r: 30, delay: 1.06 },
    { y: 74.2, r: 33, delay: 1.27 }
  ];
  var FIRE_VS = 'varying vec3 vN;varying vec3 vP;varying vec3 vEye;void main(){vP=position;vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vEye=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}';
  var FIRE_FS = [
    'uniform float uTime;uniform float uFade;varying vec3 vN;varying vec3 vP;varying vec3 vEye;',
    'float hash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}',
    'float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}',
    'float fbm(vec3 p){float f=0.,a=.5;for(int i=0;i<4;i++){f+=noise(p)*a;p*=2.04;a*=.52;}return f;}',
    'void main(){vec3 n=normalize(vP);float t=uTime;float heat=fbm(n*4.8+vec3(.0,t*.27,t*.36))*1.3;heat+=fbm(n*11.2-vec3(t*.42,t*.65,0.))*0.43;heat=clamp(heat,0.,1.);',
    'vec3 c=mix(vec3(.79,.052,.006),vec3(1.,.34,.045),smoothstep(.23,.67,heat));c=mix(c,vec3(1.,.88,.43),smoothstep(.67,.94,heat));',
    'float fres=pow(1.-abs(dot(normalize(vN),normalize(vEye))),1.8);float a=(.62+.38*fres)*(.52+heat*.48)*uFade;gl_FragColor=vec4(c*1.8,a);}'
  ].join('\n');

  // ---- 1回ぶんの爆裂を作る ----
  // fx: MAGICFX の本体（quality・screen・flash を読む/書く）。parent: 物を足す Group
  // opts: { chant: 詠唱の秒数, from: {x,y,z} 撃った人の手元（青い魔力の流れの出どころ）, near: 0〜1 画面の暗さ・白さの強さ }
  function start(fx, parent, x, y, z, radius, opts) {
    opts = opts || {};
    var S0 = warm();
    var s = (radius || 22) / 22, sm = s * EX.stackScale, sb = s * EX.blastScale;
    var q = fx.quality == null ? 1 : fx.quality, qk = q === 0 ? 0.35 : q === 2 ? 1.25 : 1;
    var near = opts.near == null ? 1 : clamp(opts.near);
    var chant = Math.max(0.3, opts.chant == null ? 3.5 : opts.chant);
    var T0 = chant >= 1.2 ? 0 : 5.0;                       // 詠唱がとても短いときは、魔法陣が出そろったところから始める
    var relG = Math.min(EX.releaseGame, chant * 0.35), cut = chant - relG;
    var total = chant + (EX.demoEnd - EX.demoBlast) / EX.postSpeed;
    var rng = seeded(99181 + Math.floor(Math.random() * 1000));
    function random(a, b) { return mix(a, b, rng()); }
    function glowSprite(hex, scale, depthTest) {
      var m = new THREE.SpriteMaterial({ map: S0.glow, color: hex, transparent: true, opacity: 0, blending: ADD, depthWrite: false, depthTest: depthTest !== false });
      var sp = new THREE.Sprite(m); sp.scale.set(scale, scale, 1); return sp;
    }

    var root = new THREE.Group(); root.position.set(x, y, z); parent.add(root);
    // 撃った人の位置（root から見た位置）
    var from = opts.from ? { x: opts.from.x - x, y: opts.from.y - y, z: opts.from.z - z } : { x: 0, y: 1.5, z: 30 * s };

    // 魔法陣（水平のまま、世界のY軸まわりだけで回す）
    var layers = LAYERS.map(function (p) { return { y: p.y * sm, r: p.r * sm, delay: p.delay }; });
    var mandalas = [];
    for (var i = 0; i < layers.length; i++) {
      var p = layers[i], g = new THREE.Group(); g.position.set(0, p.y, 0); root.add(g);
      var dm = new THREE.MeshBasicMaterial({ map: S0.magic[i % 3], transparent: true, opacity: 0, blending: ADD, depthWrite: false, side: THREE.DoubleSide, color: [0xff6329, 0xff9b35, 0xffc468][i % 3] });
      var disc = new THREE.Mesh(S0.plane, dm); disc.rotation.x = -Math.PI / 2; disc.scale.setScalar(p.r * 2.16); g.add(disc);
      var aura = glowSprite(i % 3 ? 0xff6828 : 0xffa031, p.r * 2.7); aura.position.y = 0.08; g.add(aura);
      var rm = new THREE.MeshBasicMaterial({ color: i % 2 ? 0xff6b2b : 0xffcf61, transparent: true, opacity: 0, blending: ADD, depthWrite: false });
      var rim = new THREE.Mesh(S0.rim, rm); rim.rotation.x = Math.PI / 2; rim.scale.setScalar(p.r * 0.91); g.add(rim);
      mandalas.push({ g: g, disc: disc, aura: aura, rim: rim, p: p, base: i % 2 ? 1 : -1, crack: random(-1, 1) });
    }
    // 撃った人から魔法陣へのぼる、青い魔力の流れ
    var trails = [];
    (function () {
      var ex = 0, ey = layers[1].y, ez = 0;
      var dx = ex - from.x, dz = ez - from.z, hl = Math.hypot(dx, dz) || 1, ux = -dz / hl, uz = dx / hl;
      for (var i = 0; i < 5; i++) {
        var pts = [], count = 70;
        for (var j = 0; j < count; j++) {
          var k = j / (count - 1), a = k * Math.PI * (2.3 + i * 0.13) + i * 2.2;
          var rad = mix(1.2, 13.5 * sm, k) * (1 + Math.sin(k * 8 + i) * 0.11);
          var bx = mix(from.x, ex, k), by = mix(from.y + 0.6, ey, k * k * (3 - 2 * k)), bz = mix(from.z, ez, k);
          pts.push(new THREE.Vector3(bx + ux * Math.cos(a) * rad, by + Math.sin(a) * rad * 0.55, bz + uz * Math.cos(a) * rad));
        }
        var curve = new THREE.CatmullRomCurve3(pts);
        var tg = new THREE.TubeGeometry(curve, 120, (0.07 + i * 0.014) * Math.max(0.7, sm), 4, false);
        var tm = new THREE.MeshBasicMaterial({ color: i % 2 ? 0x398cef : 0x55c9ff, transparent: true, opacity: 0, blending: ADD, depthWrite: false });
        var tr = new THREE.Mesh(tg, tm); root.add(tr); trails.push({ mesh: tr, mat: tm });
      }
    })();
    // 手元の上に集まる光
    var orb = glowSprite(0xff5a2a, 3); orb.position.set(from.x, from.y + 2.4, from.z); root.add(orb);
    // 粒（詠唱の光・柱の光・火花）
    function particles(n, col, size) {
      n = Math.max(8, Math.round(n));
      var arr = new Float32Array(n * 3), geom = new THREE.BufferGeometry();
      var attr = new THREE.BufferAttribute(arr, 3); attr.setUsage(THREE.DynamicDrawUsage); geom.setAttribute('position', attr);
      var mat = new THREE.PointsMaterial({ size: size, color: col, map: S0.glow, sizeAttenuation: true, blending: ADD, transparent: true, opacity: 0, depthWrite: false });
      var obj = new THREE.Points(geom, mat); obj.frustumCulled = false; root.add(obj);
      return { arr: arr, geom: geom, mat: mat, obj: obj, n: n, size: size };
    }
    var castP = particles(600 * qk, 0xffb87b, 0.75 * sm), beamP = particles(120 * qk, 0xffdd90, 1.2 * sm), blastP = particles(850 * qk, 0xff8f46, 1.3 * sb);
    var casts = [];
    for (var c1 = 0; c1 < castP.n; c1++) { var ly = Math.floor(random(0, 7)); casts.push({ layer: ly, r: random(1, layers[ly].r), a: random(0, 7), vel: random(0.25, 1.1), p: random(0, 100), ox: random(-1, 1), oy: random(-0.4, 1), oz: random(-1, 1) }); }
    var dets = [];
    for (var c2 = 0; c2 < blastP.n; c2++) dets.push({ a: random(0, Math.PI * 2), h: random(-0.26, 1), speed: random(6, 45), phase: random(0, 0.3) });
    // 光の柱（いちばん上の魔法陣から、狙った地面へ）
    var beamTop = layers[layers.length - 1].y, beamBot = 4 * sb, beamLen = beamTop - beamBot;
    var beamG = new THREE.Group(); beamG.position.set(0, (beamTop + beamBot) / 2, 0); root.add(beamG);
    var beamMats = [];
    for (var b = 0; b < 4; b++) {
      var w = [0.18, 0.49, 1.2, 2.9][b] * Math.max(0.8, sm);
      var bm = new THREE.MeshBasicMaterial({ color: [0xfffbd8, 0xffc25b, 0xff631e, 0xff4219][b], transparent: true, opacity: 0, blending: ADD, depthWrite: false, side: THREE.DoubleSide });
      var cyl = new THREE.Mesh(S0.cyl, bm); cyl.scale.set(w, beamLen, w); beamG.add(cyl); beamMats.push({ m: bm, alpha: [1, 0.65, 0.25, 0.10][b] });
    }
    var beamEntry = glowSprite(0xffd45c, 10); beamEntry.position.set(0, beamTop, 0); root.add(beamEntry);
    var beamExit = glowSprite(0xffffff, 12); beamExit.position.set(0, beamBot, 0); root.add(beamExit);
    // 火球（ノイズのシェーダー）・炎の雲・煙・衝撃波・残光
    var flameU = { uTime: { value: 0 }, uFade: { value: 0 } };
    var fireMat = new THREE.ShaderMaterial({ uniforms: flameU, transparent: true, blending: ADD, depthWrite: false, side: THREE.FrontSide, vertexShader: FIRE_VS, fragmentShader: FIRE_FS });
    var fireCore = new THREE.Mesh(S0.sphere, fireMat); fireCore.visible = false; root.add(fireCore);
    var fireClumps = [], smokeClumps = [];
    var nFire = Math.round(90 * (q === 0 ? 0.5 : 1)), nSmoke = Math.round(84 * (q === 0 ? 0.34 : 1));
    for (var f1 = 0; f1 < nFire; f1++) {
      var fp = { a: random(0, Math.PI * 2), polar: random(-0.22, Math.PI * 0.56), phase: random(0.1, 1.4), radius: random(0.43, 1.06), s: random(2.6, 8.7), speed: random(0.69, 1.35) };
      var fm = new THREE.SpriteMaterial({ map: S0.glow, color: f1 % 5 === 0 ? 0xffea85 : f1 % 3 === 0 ? 0xff9b30 : 0xff4d1c, opacity: 0, transparent: true, blending: ADD, depthWrite: false });
      var fs = new THREE.Sprite(fm); fs.visible = false; root.add(fs); fireClumps.push({ sprite: fs, mat: fm, p: fp });
    }
    for (var s1 = 0; s1 < nSmoke; s1++) {
      var sp = { a: random(0, Math.PI * 2), r: random(0.1, 1), r2: random(0, 1), lag: random(0, 2.7), rise: random(0.6, 1.5), s: random(5, 13) };
      var smat = new THREE.SpriteMaterial({ map: S0.smoke, color: 0x3d2630, transparent: true, opacity: 0, depthWrite: false, blending: THREE.NormalBlending });
      var ss = new THREE.Sprite(smat); ss.visible = false; root.add(ss); smokeClumps.push({ sprite: ss, mat: smat, p: sp });
    }
    var shockRings = [];
    for (var r1 = 0; r1 < 3; r1++) {
      var shm = new THREE.MeshBasicMaterial({ color: [0xffec9d, 0xff7c29, 0x9b3b27][r1], transparent: true, opacity: 0, blending: ADD, depthWrite: false, side: THREE.DoubleSide });
      var shk = new THREE.Mesh(S0.shock[r1], shm); shk.rotation.x = Math.PI / 2; shk.position.set(0, (0.2 + r1 * 0.15) * sb, 0); shk.visible = false; root.add(shk); shockRings.push({ mesh: shk, mat: shm });
    }
    var glare = glowSprite(0xffa135, 35 * sb, false); glare.position.set(0, 12 * sb, 0); root.add(glare);   // いちばん外側の光だけは建物ごしにも見せる
    var glareIn = glowSprite(0xffffbf, 20 * sb); glareIn.position.copy(glare.position); root.add(glareIn);
    var riseG = new THREE.Group(); riseG.position.set(0, 13 * sb, 0); root.add(riseG);
    for (var r2 = 0; r2 < 3; r2++) {
      var rim2 = new THREE.MeshBasicMaterial({ color: r2 === 0 ? 0xffbf5e : 0xfe5825, transparent: true, opacity: 0, blending: ADD, depthWrite: false, side: THREE.DoubleSide });
      var rmesh = new THREE.Mesh(S0.rise[r2], rim2); rmesh.rotation.x = Math.PI / 2; rmesh.userData.ring = r2; rmesh.visible = false; riseG.add(rmesh);
    }

    // ---- 時刻の変換（ゲームの経過秒 → デモの時刻 T） ----
    function demoT(gt) {
      if (gt < cut) return T0 + (EX.demoRelease - T0) * (gt / Math.max(0.001, cut));
      if (gt < chant) return EX.demoRelease + (EX.demoBlast - EX.demoRelease) * ((gt - cut) / Math.max(0.001, relG));
      return EX.demoBlast + (gt - chant) * EX.postSpeed;
    }
    var PHASES = [['chant', -1], ['dark', 4.6], ['pillar', EX.demoRelease], ['blast', EX.demoBlast], ['smoke', 8.5]];
    var handle = { onPhase: null, t: 0, phase: null, done: false, cancelled: false, cancel: null, demoT: 0, blastAt: chant, total: total };
    var phaseIdx = 0, gt = 0, cancelT = -1, frozenT = 0;
    function emit(name) { handle.phase = name; if (typeof handle.onPhase === 'function') { try { handle.onPhase(name); } catch (e) { if (typeof console !== 'undefined') console.error(e); } } }

    // デモの update(time) をゲームの座標に合わせたもの
    function draw(T, cancelK) {
      var BL = EX.demoBlast;
      var charge = smooth(0, 2.0, T) * (1 - smooth(6.55, 7.62, T));
      var release = smooth(6.43, 6.78, T) * (1 - smooth(7.4, 7.9, T));
      var burst = clamp(T - BL, 0, 100), blastStart = smooth(BL, BL + 0.24, T);
      var hot = blastStart * (1 - smooth(10.2, 12.9, T));
      var smoke = smooth(8.5, 11, T) * (1 - smooth(15.3, 17.2, T));
      var late = smooth(10, 12, T);
      var fadeIn = T0 > 0 ? smooth(0, 0.3, gt) : 1;
      var ck = cancelK || 0, keep = 1 - ck;
      for (var i = 0; i < mandalas.length; i++) {
        var M = mandalas[i], p = M.p;
        var intro = smooth(p.delay, p.delay + 1.05, T), ext = 1 - smooth(6.6 + i * 0.07, 7.3 + i * 0.05, T);
        var a = intro * ext * fadeIn * keep;
        M.g.rotation.y = M.base * (T * 0.12 + i * 0.11) + ck * M.crack * 2.4;
        M.g.scale.setScalar((0.54 + 0.46 * intro) * (1 + 0.055 * Math.sin(T * 2.1 + i * 0.9) + 0.18 * smooth(6.25, 7, T)) * (1 + ck * 0.35));
        M.g.position.y = p.y - ck * ck * p.y * 0.25;
        M.g.rotation.z = ck * M.crack * 0.5;                 // 割れるときは傾いて落ちる
        M.disc.material.opacity = a * (0.60 + 0.20 * Math.sin(T * 2.8 + i)) * (1 + ck * 1.5 * (1 - ck));
        M.aura.material.opacity = a * (0.08 + 0.08 * Math.sin(T * 3.6 + i));
        M.rim.material.opacity = a * 0.74;
        M.g.visible = a > 0.002;
      }
      for (var t1 = 0; t1 < trails.length; t1++) { trails[t1].mat.opacity = charge * 0.45 * (0.75 + 0.25 * Math.sin(T * 3 + t1)) * fadeIn * keep; trails[t1].mesh.visible = trails[t1].mat.opacity > 0.002; }
      var coreP = smooth(1, 5, T) * (1 - smooth(6.5, 7.3, T));
      orb.material.opacity = coreP * 0.66 * keep; orb.scale.setScalar((1.2 + coreP * 4.2 + Math.sin(T * 7) * 0.3) * 0.6); orb.visible = orb.material.opacity > 0.002;
      // 詠唱の光（割れるときは外へ散る）
      var ca = castP.arr;
      for (var i2 = 0; i2 < castP.n; i2++) {
        var c = casts[i2], lp = layers[c.layer], ang = c.a + T * c.vel * (c.layer % 2 ? 1 : -1), rr = c.r * (0.92 + 0.07 * Math.sin(T * 3 + c.p));
        var px = Math.cos(ang) * rr, py = lp.y + Math.sin(T * 1.5 + c.p) * 0.55, pz = Math.sin(ang) * rr;
        if (ck > 0) { var spd = 14 * sm * ck; px += (px / (rr || 1) + c.ox * 0.4) * spd; pz += (pz / (rr || 1) + c.oz * 0.4) * spd; py += c.oy * spd - 9 * ck * ck * sm; }
        ca[3 * i2] = px; ca[3 * i2 + 1] = py; ca[3 * i2 + 2] = pz;
      }
      castP.geom.attributes.position.needsUpdate = true;
      castP.mat.opacity = ck > 0 ? 0.9 * (1 - ck) : charge * 0.78 * fadeIn; castP.obj.visible = castP.mat.opacity > 0.002;
      castP.mat.size = castP.size * (1 + ck * 0.6);
      // 光の柱
      for (var b1 = 0; b1 < beamMats.length; b1++) beamMats[b1].m.opacity = release * beamMats[b1].alpha * (0.84 + 0.16 * Math.sin(T * 45)) * keep;
      beamG.visible = release > 0.002 && keep > 0; beamG.scale.x = beamG.scale.z = 1 + 0.14 * Math.sin(T * 57);
      beamEntry.material.opacity = release * 0.85 * keep; beamExit.material.opacity = release * 0.95 * keep;
      beamEntry.scale.setScalar((12 * release + 1) * sm); beamExit.scale.setScalar((18 * release + 1) * sb);
      var ba = beamP.arr;
      for (var i3 = 0; i3 < beamP.n; i3++) {
        var k = ((i3 * 0.6180339887 + T * 1.7) % 1), a3 = i3 * 2.399 + T * 8, rad = (0.25 + 1.5 * (1 - k)) * sm;
        ba[3 * i3] = Math.cos(a3) * rad; ba[3 * i3 + 1] = mix(beamTop, beamBot, k); ba[3 * i3 + 2] = Math.sin(a3) * rad;
      }
      beamP.geom.attributes.position.needsUpdate = true; beamP.mat.opacity = release * 0.95 * keep; beamP.obj.visible = beamP.mat.opacity > 0.002;
      // 火球と炎
      var fireRad = (2 + 35 * (1 - Math.exp(-burst * 0.60))) * sb;
      fireCore.visible = hot > 0.002 && keep > 0;
      fireCore.scale.setScalar(fireRad * (0.74 + 0.05 * Math.sin(T * 6)));
      fireCore.position.set(0, 6 * sb + fireRad * 0.14, 0);
      flameU.uTime.value = T; flameU.uFade.value = hot * 0.95;
      glare.material.opacity = hot * (0.40 + 0.28 * Math.sin(T * 3)); glare.scale.setScalar(12 * sb + fireRad * 3.0); glare.position.y = 9 * sb + fireRad * 0.3; glare.visible = hot > 0.002;
      glareIn.material.opacity = hot * 0.58; glareIn.scale.setScalar(8 * sb + fireRad * 1.65); glareIn.position.y = glare.position.y; glareIn.visible = hot > 0.002;
      var early = smooth(BL, BL + 1.1, T);
      for (var f = 0; f < fireClumps.length; f++) {
        var FC = fireClumps[f], fp = FC.p, u = clamp((burst - fp.phase) * fp.speed / 3.0), rf = fireRad * fp.radius * u;
        FC.sprite.position.set(Math.cos(fp.a) * Math.sin(fp.polar + Math.PI * 0.45) * rf, 3 * sb + Math.cos(fp.polar) * rf * 0.8 + burst * 1.5 * sb, Math.sin(fp.a) * Math.sin(fp.polar + Math.PI * 0.45) * rf);
        var sc = fp.s * (1 + u * 1.4) * (1 + Math.min(burst, 2) * 0.24) * sb; FC.sprite.scale.set(sc, sc, 1);
        FC.mat.opacity = hot * early * (0.48 + 0.38 * (1 - fp.phase * 0.33)); FC.sprite.visible = FC.mat.opacity > 0.002;
      }
      // きのこ雲のような煙の柱と、広がる笠
      for (var m = 0; m < smokeClumps.length; m++) {
        var SC = smokeClumps[m], spp = SC.p, local = Math.max(0, burst - spp.lag), rise = local * (3.6 + spp.rise * 4.8) * sb;
        var spread = (spp.r * 0.5 + 0.4) * Math.min(29, 3 + local * 6.2) * (local < 2 ? 0.65 : 1) * sb;
        SC.sprite.position.set(Math.cos(spp.a) * spread, 3 * sb + rise + Math.sin(spp.a * 3) * 1.6 * sb, Math.sin(spp.a) * spread);
        var s2 = spp.s * (0.7 + 0.28 * local) * sb; SC.sprite.scale.set(s2, s2, 1);
        SC.mat.opacity = smoke * clamp(local * 0.35) * (0.14 + spp.r2 * 0.11) * (1 - smooth(13.5, 17.2, T));
        SC.mat.color.setRGB(mix(0.23, 0.12, late), mix(0.13, 0.105, late), mix(0.17, 0.14, late));
        SC.sprite.visible = SC.mat.opacity > 0.002;
      }
      for (var r = 0; r < shockRings.length; r++) {
        var R = shockRings[r], kk = Math.max(0, burst - r * 0.22);
        R.mesh.scale.setScalar((1 + Math.pow(kk, 0.9) * (24 + r * 12)) * sb);
        R.mat.opacity = smooth(0, 0.27, kk) * (1 - smooth(1.1 + r * 0.25, 3.1 + r * 0.45, kk)) * (r === 0 ? 0.8 : 0.43); R.mesh.visible = R.mat.opacity > 0.002;
      }
      for (var rr2 = 0; rr2 < riseG.children.length; rr2++) {
        var mesh = riseG.children[rr2], ri = mesh.userData.ring, k2 = Math.max(0, burst - ri * 0.4 - 1.0);
        mesh.scale.setScalar((1 + k2 * (8 + ri * 3)) * sb); mesh.position.y = k2 * (2.0 + ri) * sb;
        mesh.material.opacity = smooth(0, 0.4, k2) * (1 - smooth(1.3, 4, k2)) * 0.55; mesh.visible = mesh.material.opacity > 0.002;
      }
      // 火花の噴水
      var pa = blastP.arr;
      for (var i4 = 0; i4 < blastP.n; i4++) {
        var d = dets[i4], dt = Math.max(0, burst - d.phase), sv = d.speed * (1 - Math.exp(-dt * 0.7));
        pa[3 * i4] = Math.cos(d.a) * sv * sb; pa[3 * i4 + 1] = (2 + Math.max(0, sv * d.h * 1.6 + dt * 5.5 - dt * dt * 2.5)) * sb; pa[3 * i4 + 2] = Math.sin(d.a) * sv * sb;
      }
      blastP.geom.attributes.position.needsUpdate = true;
      blastP.mat.opacity = blastStart * (1 - smooth(9.6, 14.3, T)) * 0.85; blastP.mat.size = (1.5 + burst * 0.13) * sb; blastP.obj.visible = blastP.mat.opacity > 0.002;
      // 画面の暗さと白さ（外から fx.screen / fx.flash として読む）
      var dark = EX.screenDarkMax * smooth(1.5, 6.0, T) * (1 - smooth(7.3, 9.0, T)) * keep;
      var flash = (0.63 * smooth(7.30, 7.43, T) * (1 - smooth(7.49, 7.82, T)) + 0.18 * smooth(7.56, 7.64, T) * (1 - smooth(7.78, 8.1, T))) / 0.63;
      fx.screen = Math.max(fx.screen || 0, dark * near * fadeIn);
      if (ck <= 0) fx.flash = Math.max(fx.flash || 0, clamp(flash) * near);
    }

    var inst = {
      handle: handle,
      step: function (dt) {
        if (handle.done) return false;
        if (cancelT >= 0) {
          cancelT += dt;
          var k = clamp(cancelT / EX.cancelDur);
          draw(frozenT, k);
          if (k >= 1) { handle.done = true; return false; }
          return true;
        }
        gt += dt; handle.t = gt;
        var T = demoT(gt); handle.demoT = T;
        while (phaseIdx < PHASES.length && T >= PHASES[phaseIdx][1]) { emit(PHASES[phaseIdx][0]); phaseIdx++; if (handle.done || cancelT >= 0) return cancelT >= 0; }
        if (gt >= total) { draw(EX.demoEnd, 0); handle.done = true; emit('end'); return false; }
        draw(T, 0);
        return true;
      },
      dispose: function () {
        if (root.parent) root.parent.remove(root);
        root.traverse(function (o) {
          if (o.geometry && !isShared(o.geometry)) o.geometry.dispose();
          if (o.material) o.material.dispose();   // テクスチャは共有なので捨てない
        });
        handle.done = true;
      }
    };
    // 詠唱を途中で止める（魔法陣が割れて散り、EX.cancelDur 秒で消える）
    handle.cancel = function () {
      if (handle.done || cancelT >= 0) return;
      if (phaseIdx > 3) return;              // もう爆発したあとは止めない
      handle.cancelled = true; cancelT = 0; frozenT = demoT(gt);
      fx.flash = 0;
      emit('cancel');
    };
    if (!fx._ext) fx._ext = [];
    fx._ext.push(inst);
    draw(demoT(0), 0);
    return handle;
  }

  global.MAGICFX_EXPLOSION = { CFG: EX, start: start, warm: warm };
})(typeof window !== 'undefined' ? window : globalThis);
// ==== 爆裂魔法の演出 MAGICFX_EXPLOSION 終了 ====

// ==== MAGICFX 開始 ====
(function (global) {
  'use strict';

  /**
   * 魔法演出部品 MAGICFX
   * - ゲーム状態やDOMには一切依存せず、渡された THREE.Scene / THREE.Group 内にのみ描画物を追加・破棄する。
   * - 調整用の定数はすべて先頭の CFG に集約している。
   */
  var CFG = {
    // 品質レベル (0: 0.25倍, 1: 1.0倍, 2: 1.5倍) の粒数倍率
    qualityScale: [0.25, 1.0, 1.5],
    // プールする最大パーティクル数 (加算合成プール / 闇・呪い用通常合成プール)
    maxAdditiveParticles: 7000,
    maxDarkParticles: 800,
    // 1フレームで許容する最大経過時間 (秒) — dt > 0.1 でも破綻しないよう分割・制限する
    maxDt: 0.05,
    // 魔法陣の標準持続時間 (秒)
    circleDuration: {
      mid: 0.62,
      high: 1.65
    },
    // 仮の爆裂演出パラメータ
    explosion: {
      blastDuration: 2.1,
      screenDarkMax: 0.78,
      flashPeak: 0.95
    },
    // 属性ごとの色・大きさ・粒数・持続時間の調整値
    elements: {
      water: {
        tier: 'low',
        colorCore: 0xe0f7ff, colorMain: 0x38bdf8, colorSub: 0x0284c7,
        projSize: 0.28, trailRate: 75, impactCount: 110, impactRadius: 1.6
      },
      fire: {
        tier: 'low',
        colorCore: 0xfff3b0, colorMain: 0xff7b1c, colorSub: 0xef4444,
        projSize: 0.34, trailRate: 105, impactCount: 140, impactRadius: 2.0
      },
      wind: {
        tier: 'low',
        colorCore: 0xd1fae5, colorMain: 0x6ee7b7, colorSub: 0xa7f3d0,
        projSize: 0.42, trailRate: 85, impactCount: 110, impactRadius: 2.4
      },
      knife: {
        tier: 'low',
        colorCore: 0xffffff, colorMain: 0xe2e8f0, colorSub: 0x94a3b8,
        projSize: 0.16, trailRate: 22, impactCount: 28, impactRadius: 0.75
      },
      curse: {
        tier: 'low',
        colorCore: 0xa3e635, colorMain: 0x4ade80, colorSub: 0x1e293b,
        projSize: 0.30, trailRate: 70, impactCount: 95, impactRadius: 1.9
      },
      ice: {
        tier: 'mid',
        colorCore: 0xf0f9ff, colorMain: 0x7dd3fc, colorSub: 0x0ea5e9,
        projSize: 0.36, trailRate: 95, impactCount: 155, impactRadius: 2.2,
        circleRadius: 1.35, circleDur: 0.62
      },
      flame: {
        tier: 'mid',
        colorCore: 0xfef08a, colorMain: 0xf97316, colorSub: 0xdc2626,
        projSize: 0.48, trailRate: 150, impactCount: 210, impactRadius: 2.8,
        circleRadius: 1.6, circleDur: 0.68
      },
      dark: {
        tier: 'high',
        colorCore: 0xe9d5ff, colorMain: 0xa855f7, colorSub: 0x1e1b4b,
        projSize: 0.52, trailRate: 135, impactCount: 220, impactRadius: 3.1,
        circleRadius: 2.1, circleDur: 1.35
      },
      thunder: {
        tier: 'mid',
        colorCore: 0xffffff, colorMain: 0xfef08a, colorSub: 0x60a5fa,
        height: 40, impactCount: 190, impactRadius: 2.8,
        circleRadius: 2.4, circleDur: 0.65
      },
      blizzard: {
        tier: 'high',
        colorCore: 0xf8fafc, colorMain: 0xbae6fd, colorSub: 0x38bdf8,
        defaultRadius: 7, defaultDur: 1.85, circleDur: 1.75, rate: 260
      },
      lava: {
        tier: 'high',
        colorCore: 0xfef08a, colorMain: 0xf97316, colorSub: 0xb91c1c,
        defaultRadius: 6, defaultDur: 1.85, circleDur: 1.75, rate: 220
      },
      storm: {
        tier: 'high',
        colorCore: 0xecfdf5, colorMain: 0x34d399, colorSub: 0x60a5fa,
        defaultRadius: 8, defaultDur: 1.95, circleDur: 1.8, rate: 260
      },
      blast: {
        tier: 'high',
        colorCore: 0xffffff, colorMain: 0xfb7185, colorSub: 0xf97316,
        defaultRadius: 9, defaultDur: 2.0, circleDur: 1.9, rate: 360
      },
      holy: {
        tier: 'high',
        colorCore: 0xffffff, colorMain: 0xfef08a, colorSub: 0xfde047,
        defaultRadius: 8, dur: 1.75, circleDur: 1.65, count: 340
      },
      purify: {
        tier: 'high',
        colorCore: 0xffffff, colorMain: 0x93c5fd, colorSub: 0xfef08a,
        defaultRadius: 9, dur: 1.85, circleDur: 1.75, count: 380
      },
      heal: {
        tier: 'low',
        colorCore: 0xecfdf5, colorMain: 0x4ade80, colorSub: 0x10b981,
        defaultRadius: 2.2, dur: 1.35, count: 140
      },
      buff: {
        tier: 'low',
        colorCore: 0xffffff, colorMain: 0xfbbf24, colorSub: 0x38bdf8,
        defaultRadius: 2.2, dur: 1.2, count: 130
      }
    }
  };

  function getElemCfg(elem) {
    return CFG.elements[elem] || CFG.elements.fire;
  }

  function clamp(v, min, max) {
    return v < min ? min : (v > max ? max : v);
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  var rgbCache = {};   // 同じ色を毎フレーム計算しないように覚えておく（spawn は値を写すので共有して安全）
  function hexToRgbArray(hex) {
    var c = rgbCache[hex];
    if (c) return c;
    return (rgbCache[hex] = [
      ((hex >> 16) & 255) / 255,
      ((hex >> 8) & 255) / 255,
      (hex & 255) / 255
    ]);
  }

  // ---- テクスチャ自動生成 (Canvas 2D で実行時に描画) ----
  function createCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  // パーティクル用 4x2 スプライトアトラス
  // 0: 光球, 1: 火花線, 2: 炎揺らぎ, 3: 氷片, 4: 雪結晶, 5: 葉・羽, 6: 霧・煙, 7: 紋章星
  function buildParticleAtlas() {
    var size = 128;
    var canvas = createCanvas(size * 4, size * 2);
    var ctx = canvas.getContext('2d');
    if (!ctx) return new THREE.CanvasTexture(canvas);

    function cellCenter(col, row) {
      return { cx: col * size + size * 0.5, cy: row * size + size * 0.5 };
    }

    // 0: 柔らかい光球
    (function () {
      var p = cellCenter(0, 0);
      var g = ctx.createRadialGradient(p.cx, p.cy, 2, p.cx, p.cy, 58);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.28, 'rgba(255,255,255,0.85)');
      g.addColorStop(0.62, 'rgba(255,255,255,0.25)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.cx, p.cy, 60, 0, Math.PI * 2);
      ctx.fill();
    })();

    // 1: 鋭い火花・閃光線
    (function () {
      var p = cellCenter(1, 0);
      ctx.save();
      ctx.translate(p.cx, p.cy);
      var g = ctx.createRadialGradient(0, 0, 1, 0, 0, 56);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.4, 'rgba(255,255,255,0.75)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.scale(0.24, 1.0);
      ctx.beginPath();
      ctx.arc(0, 0, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    })();

    // 2: 炎のゆらぎ
    (function () {
      var p = cellCenter(2, 0);
      ctx.save();
      ctx.translate(p.cx, p.cy);
      var g = ctx.createRadialGradient(0, 8, 2, 0, 0, 54);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.45, 'rgba(255,255,255,0.7)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -56);
      ctx.bezierCurveTo(36, -18, 42, 24, 0, 50);
      ctx.bezierCurveTo(-42, 24, -36, -18, 0, -56);
      ctx.fill();
      ctx.restore();
    })();

    // 3: 鋭い氷のかけら
    (function () {
      var p = cellCenter(3, 0);
      ctx.save();
      ctx.translate(p.cx, p.cy);
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.beginPath();
      ctx.moveTo(0, -52);
      ctx.lineTo(22, -6);
      ctx.lineTo(10, 50);
      ctx.lineTo(-14, 34);
      ctx.lineTo(-24, -12);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    })();

    // 4: 六角の雪結晶
    (function () {
      var p = cellCenter(0, 1);
      ctx.save();
      ctx.translate(p.cx, p.cy);
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineCap = 'round';
      for (var i = 0; i < 6; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 3);
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -48);
        ctx.stroke();
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(0, -24); ctx.lineTo(12, -34);
        ctx.moveTo(0, -24); ctx.lineTo(-12, -34);
        ctx.moveTo(0, -36); ctx.lineTo(8, -44);
        ctx.moveTo(0, -36); ctx.lineTo(-8, -44);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    })();

    // 5: 葉・羽シルエット
    (function () {
      var p = cellCenter(1, 1);
      ctx.save();
      ctx.translate(p.cx, p.cy);
      ctx.rotate(-0.35);
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.moveTo(0, -48);
      ctx.quadraticCurveTo(28, -10, 0, 48);
      ctx.quadraticCurveTo(-24, -8, 0, -48);
      ctx.fill();
      ctx.restore();
    })();

    // 6: 霧・煙のふくらみ (やわらかいエッジ)
    (function () {
      var p = cellCenter(2, 1);
      var offsets = [
        [0, 0, 52], [-14, -10, 36], [16, -8, 36], [-12, 14, 34], [14, 12, 34]
      ];
      for (var i = 0; i < offsets.length; i++) {
        var ox = p.cx + offsets[i][0];
        var oy = p.cy + offsets[i][1];
        var r = offsets[i][2];
        var g = ctx.createRadialGradient(ox, oy, 0, ox, oy, r);
        g.addColorStop(0, 'rgba(255,255,255,0.22)');
        g.addColorStop(0.55, 'rgba(255,255,255,0.08)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(ox, oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    })();

    // 7: 呪い・聖の星紋
    (function () {
      var p = cellCenter(3, 1);
      ctx.save();
      ctx.translate(p.cx, p.cy);
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.beginPath();
      for (var i = 0; i < 8; i++) {
        var ang = (i * Math.PI) / 4;
        var rad = i % 2 === 0 ? 50 : 14;
        if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
        else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    })();

    var tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }

  // 魔法陣を属性別の模様で描く
  function buildMagicCircleTexture(style, mainHex, subHex) {
    var size = 512;
    var canvas = createCanvas(size, size);
    var ctx = canvas.getContext('2d');
    if (!ctx) return new THREE.CanvasTexture(canvas);

    var cMain = '#' + ('000000' + mainHex.toString(16)).slice(-6);
    var cSub = '#' + ('000000' + subHex.toString(16)).slice(-6);
    var cx = size * 0.5;
    var cy = size * 0.5;

    ctx.translate(cx, cy);

    // ベースのやわらかい発光
    var bg = ctx.createRadialGradient(0, 0, 10, 0, 0, 240);
    bg.addColorStop(0, cMain + '55');
    bg.addColorStop(0.55, cSub + '28');
    bg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(0, 0, 245, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#ffffff';
    ctx.shadowColor = cMain;
    ctx.shadowBlur = 14;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    function ring(r, w, dash) {
      ctx.save();
      ctx.lineWidth = w;
      if (dash) ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    function poly(sides, r, rot, w) {
      ctx.save();
      ctx.rotate(rot || 0);
      ctx.lineWidth = w || 4;
      ctx.beginPath();
      for (var i = 0; i <= sides; i++) {
        var a = (i / sides) * Math.PI * 2 - Math.PI * 0.5;
        var px = Math.cos(a) * r;
        var py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 共通外周リング
    ring(228, 6);
    ring(210, 2.5, [14, 10]);

    if (style === 'flame' || style === 'lava') {
      // 火・炎・溶岩: 三角形と放射光線・太陽紋
      ctx.strokeStyle = cMain;
      ring(172, 5);
      poly(3, 185, 0, 5);
      poly(3, 185, Math.PI, 5);
      ctx.strokeStyle = '#ffffff';
      poly(3, 128, Math.PI / 6, 3.5);
      for (var i = 0; i < 12; i++) {
        var a = (i * Math.PI) / 6;
        ctx.lineWidth = i % 2 === 0 ? 4 : 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 145, Math.sin(a) * 145);
        ctx.lineTo(Math.cos(a) * 226, Math.sin(a) * 226);
        ctx.stroke();
      }
      if (style === 'lava') {
        // 溶岩の亀裂模様
        ctx.strokeStyle = cSub;
        for (var j = 0; j < 8; j++) {
          var ang = (j * Math.PI) / 4;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * 45, Math.sin(ang) * 45);
          ctx.lineTo(Math.cos(ang + 0.14) * 110, Math.sin(ang + 0.14) * 110);
          ctx.lineTo(Math.cos(ang - 0.08) * 175, Math.sin(ang - 0.08) * 175);
          ctx.stroke();
        }
      }
    } else if (style === 'ice' || style === 'blizzard') {
      // 氷・吹雪: 六角結晶と雪花格子
      ctx.strokeStyle = cMain;
      poly(6, 200, 0, 5);
      poly(6, 152, Math.PI / 6, 3.5);
      ctx.strokeStyle = '#ffffff';
      for (var k = 0; k < 6; k++) {
        ctx.save();
        ctx.rotate((k * Math.PI) / 3);
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -206);
        ctx.stroke();
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, -108); ctx.lineTo(30, -138);
        ctx.moveTo(0, -108); ctx.lineTo(-30, -138);
        ctx.moveTo(0, -152); ctx.lineTo(22, -176);
        ctx.moveTo(0, -152); ctx.lineTo(-22, -176);
        ctx.stroke();
        ctx.restore();
      }
      ring(74, 3);
    } else if (style === 'thunder' || style === 'storm') {
      // 雷・嵐: ジグザグ電光と鋭角星
      ctx.strokeStyle = cMain;
      ring(178, 4);
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      var segs = 24;
      for (var s = 0; s <= segs; s++) {
        var sa = (s / segs) * Math.PI * 2;
        var sr = s % 2 === 0 ? 206 : 152;
        var sx = Math.cos(sa) * sr;
        var sy = Math.sin(sa) * sr;
        if (s === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      poly(4, 150, 0, 4);
      poly(4, 150, Math.PI / 4, 4);
      ring(68, 4);
    } else if (style === 'dark') {
      // 闇: 三日月と逆星紋・虚無の二重環
      ctx.strokeStyle = cMain;
      ring(184, 5);
      poly(5, 182, Math.PI, 4.5);
      ctx.strokeStyle = '#ffffff';
      ring(98, 4);
      // 周囲の三日月群
      for (var m = 0; m < 6; m++) {
        ctx.save();
        ctx.rotate((m * Math.PI) / 3);
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, -156, 22, 0.2 * Math.PI, 1.3 * Math.PI);
        ctx.stroke();
        ctx.restore();
      }
    } else if (style === 'blast') {
      // ブラスト: 最大級の多重星陣
      ctx.strokeStyle = cMain;
      ring(192, 6);
      ring(150, 4, [20, 8]);
      poly(6, 192, 0, 5);
      poly(6, 192, Math.PI / 6, 5);
      ctx.strokeStyle = '#ffffff';
      poly(4, 128, 0, 4);
      poly(4, 128, Math.PI / 4, 4);
      for (var b = 0; b < 16; b++) {
        var ba = (b * Math.PI) / 8;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ba) * 62, Math.sin(ba) * 62);
        ctx.lineTo(Math.cos(ba) * 224, Math.sin(ba) * 224);
        ctx.stroke();
      }
      ring(56, 5);
    } else {
      // 聖 (holy / purify): 同心円と十字・光輝
      ctx.strokeStyle = cMain;
      ring(190, 5);
      ring(156, 3.5);
      ring(112, 4);
      ctx.strokeStyle = '#ffffff';
      for (var h = 0; h < 4; h++) {
        ctx.save();
        ctx.rotate((h * Math.PI) / 2);
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(0, -32);
        ctx.lineTo(0, -218);
        ctx.stroke();
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-18, -148);
        ctx.lineTo(0, -184);
        ctx.lineTo(18, -148);
        ctx.stroke();
        ctx.restore();
      }
      poly(8, 134, 0, 2.5);
    }

    // 周囲の小さなルーン風刻み
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    for (var r = 0; r < 24; r++) {
      var ra = (r / 24) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ra) * 212, Math.sin(ra) * 212);
      ctx.lineTo(Math.cos(ra) * 224, Math.sin(ra) * 224);
      ctx.stroke();
    }

    var tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }

  // 衝撃波リング用テクスチャ
  function buildRingTexture() {
    var size = 256;
    var canvas = createCanvas(size, size);
    var ctx = canvas.getContext('2d');
    if (!ctx) return new THREE.CanvasTexture(canvas);
    var cx = size * 0.5;
    var g = ctx.createRadialGradient(cx, cx, 48, cx, cx, 124);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.22)');
    g.addColorStop(0.82, 'rgba(255,255,255,1)');
    g.addColorStop(0.93, 'rgba(255,255,255,0.6)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    var tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }

  // 地面焦げ・氷結デカール用テクスチャ
  function buildDecalTexture(mode) {
    var size = 256;
    var canvas = createCanvas(size, size);
    var ctx = canvas.getContext('2d');
    if (!ctx) return new THREE.CanvasTexture(canvas);
    ctx.translate(128, 128);
    var g = ctx.createRadialGradient(0, 0, 8, 0, 0, 120);
    if (mode === 'frost') {
      g.addColorStop(0, 'rgba(224,247,255,0.95)');
      g.addColorStop(0.45, 'rgba(125,211,252,0.55)');
      g.addColorStop(1, 'rgba(56,189,248,0)');
    } else {
      g.addColorStop(0, 'rgba(255,240,180,0.95)');
      g.addColorStop(0.45, 'rgba(249,115,22,0.55)');
      g.addColorStop(1, 'rgba(127,29,29,0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 122, 0, Math.PI * 2);
    ctx.fill();

    // 放射状の亀裂 / 結晶線
    ctx.strokeStyle = mode === 'frost' ? 'rgba(255,255,255,0.85)' : 'rgba(255,200,100,0.8)';
    ctx.lineWidth = 3;
    var rays = mode === 'frost' ? 6 : 10;
    for (var i = 0; i < rays; i++) {
      var a = (i / rays) * Math.PI * 2 + (mode === 'frost' ? 0 : (i % 2) * 0.12);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14);
      ctx.lineTo(Math.cos(a + 0.08) * 65, Math.sin(a + 0.08) * 65);
      ctx.lineTo(Math.cos(a - 0.05) * 112, Math.sin(a - 0.05) * 112);
      ctx.stroke();
    }
    var tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }

  // 光柱用グラデーションテクスチャ (左右・上下の縁をなめらかに消す)
  function buildLightBeamTexture() {
    var canvas = createCanvas(128, 256);
    var ctx = canvas.getContext('2d');
    if (!ctx) return new THREE.CanvasTexture(canvas);
    var img = ctx.createImageData(128, 256);
    var data = img.data;
    for (var y = 0; y < 256; y++) {
      var ny = y / 255;
      var vFade = Math.sin(Math.min(1, ny * 1.15) * Math.PI) * Math.pow(1 - ny, 0.45);
      for (var x = 0; x < 128; x++) {
        var nx = (x / 127) * 2 - 1;
        var hFade = Math.pow(Math.max(0, 1 - Math.abs(nx)), 2.4);
        var a = Math.min(255, Math.max(0, Math.round(vFade * hFade * 255)));
        var idx = (y * 128 + x) * 4;
        data[idx] = 255;
        data[idx + 1] = 255;
        data[idx + 2] = 255;
        data[idx + 3] = a;
      }
    }
    ctx.putImageData(img, 0, 0);
    var tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }

  // ---- プール式 THREE.Points パーティクルシステム ----
  function createParticlePool(parent, atlasTex, maxCount, blending) {
    var geom = new THREE.BufferGeometry();
    var posArr = new Float32Array(maxCount * 3);
    var colArr = new Float32Array(maxCount * 4);
    var sizeArr = new Float32Array(maxCount);
    var tileArr = new Float32Array(maxCount);
    var rotArr = new Float32Array(maxCount);

    var posAttr = new THREE.BufferAttribute(posArr, 3);
    var colAttr = new THREE.BufferAttribute(colArr, 4);
    var sizeAttr = new THREE.BufferAttribute(sizeArr, 1);
    var tileAttr = new THREE.BufferAttribute(tileArr, 1);
    var rotAttr = new THREE.BufferAttribute(rotArr, 1);

    posAttr.setUsage(THREE.DynamicDrawUsage);
    colAttr.setUsage(THREE.DynamicDrawUsage);
    sizeAttr.setUsage(THREE.DynamicDrawUsage);
    tileAttr.setUsage(THREE.DynamicDrawUsage);
    rotAttr.setUsage(THREE.DynamicDrawUsage);

    geom.setAttribute('position', posAttr);
    geom.setAttribute('aColor', colAttr);
    geom.setAttribute('aSize', sizeAttr);
    geom.setAttribute('aTile', tileAttr);
    geom.setAttribute('aRot', rotAttr);
    geom.setDrawRange(0, 0);

    var mat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: atlasTex },
        uScale: { value: 420.0 }
      },
      vertexShader: [
        'attribute vec4 aColor;',
        'attribute float aSize;',
        'attribute float aTile;',
        'attribute float aRot;',
        'uniform float uScale;',
        'varying vec4 vColor;',
        'varying float vTile;',
        'varying float vRot;',
        'void main() {',
        '  vColor = aColor;',
        '  vTile = aTile;',
        '  vRot = aRot;',
        '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
        '  gl_PointSize = clamp(aSize * (uScale / max(0.8, -mv.z)), 1.5, 220.0);',
        '  gl_Position = projectionMatrix * mv;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform sampler2D uMap;',
        'varying vec4 vColor;',
        'varying float vTile;',
        'varying float vRot;',
        'void main() {',
        '  vec2 uv = gl_PointCoord - 0.5;',
        '  float c = cos(vRot);',
        '  float s = sin(vRot);',
        '  vec2 ruv = vec2(uv.x * c - uv.y * s, uv.x * s + uv.y * c) + 0.5;',
        '  if (ruv.x < 0.0 || ruv.x > 1.0 || ruv.y < 0.0 || ruv.y > 1.0) discard;',
        '  float col = mod(floor(vTile + 0.5), 4.0);',
        '  float row = floor(floor(vTile + 0.5) / 4.0);',
        '  vec2 atlasUv = vec2((col + ruv.x) * 0.25, 1.0 - (row + ruv.y) * 0.5);',
        '  vec4 tex = texture2D(uMap, atlasUv);',
        '  float alpha = tex.a * vColor.a;',
        '  if (alpha < 0.004) discard;',
        '  gl_FragColor = vec4(tex.rgb * vColor.rgb, alpha);',
        '}'
      ].join('\n'),
      transparent: true,
      depthWrite: false,
      blending: blending
    });

    var points = new THREE.Points(geom, mat);
    points.frustumCulled = false;
    points.renderOrder = blending === THREE.AdditiveBlending ? 12 : 10;
    points.visible = false;
    parent.add(points);

    // 各パーティクルの運動状態配列 (使い回し・ゼロGC)
    var vx = new Float32Array(maxCount);
    var vy = new Float32Array(maxCount);
    var vz = new Float32Array(maxCount);
    var age = new Float32Array(maxCount);
    var life = new Float32Array(maxCount);
    var grav = new Float32Array(maxCount);
    var drag = new Float32Array(maxCount);
    var s0 = new Float32Array(maxCount);
    var s1 = new Float32Array(maxCount);
    var c0 = new Float32Array(maxCount * 3);
    var c1 = new Float32Array(maxCount * 3);
    var alp = new Float32Array(maxCount);
    var rotV = new Float32Array(maxCount);
    var swirl = new Float32Array(maxCount);
    var scx = new Float32Array(maxCount);
    var scz = new Float32Array(maxCount);

    var active = 0;

    function spawn(o) {
      if (active >= maxCount) return;
      var i = active++;
      var i3 = i * 3;
      posArr[i3] = o.x;
      posArr[i3 + 1] = o.y;
      posArr[i3 + 2] = o.z;
      vx[i] = o.vx || 0;
      vy[i] = o.vy || 0;
      vz[i] = o.vz || 0;
      age[i] = 0;
      life[i] = o.life > 0.02 ? o.life : 0.4;
      grav[i] = o.gravity || 0;
      drag[i] = o.drag || 0;
      s0[i] = o.size0 != null ? o.size0 : 0.35;
      s1[i] = o.size1 != null ? o.size1 : 0.05;

      var rgb0 = o.rgb0 || [1, 1, 1];
      var rgb1 = o.rgb1 || rgb0;
      c0[i3] = rgb0[0]; c0[i3 + 1] = rgb0[1]; c0[i3 + 2] = rgb0[2];
      c1[i3] = rgb1[0]; c1[i3 + 1] = rgb1[1]; c1[i3 + 2] = rgb1[2];

      alp[i] = o.alpha != null ? o.alpha : 0.9;
      tileArr[i] = o.tile != null ? o.tile : 0;
      rotArr[i] = o.rot != null ? o.rot : Math.random() * Math.PI * 2;
      rotV[i] = o.rotVel || 0;
      swirl[i] = o.swirl || 0;
      scx[i] = o.swirlX || o.x;
      scz[i] = o.swirlZ || o.z;
    }

    function copySlot(dst, src) {
      var d3 = dst * 3, s3 = src * 3, d4 = dst * 4, s4 = src * 4;
      posArr[d3] = posArr[s3]; posArr[d3 + 1] = posArr[s3 + 1]; posArr[d3 + 2] = posArr[s3 + 2];
      colArr[d4] = colArr[s4]; colArr[d4 + 1] = colArr[s4 + 1]; colArr[d4 + 2] = colArr[s4 + 2]; colArr[d4 + 3] = colArr[s4 + 3];
      sizeArr[dst] = sizeArr[src];
      tileArr[dst] = tileArr[src];
      rotArr[dst] = rotArr[src];
      vx[dst] = vx[src]; vy[dst] = vy[src]; vz[dst] = vz[src];
      age[dst] = age[src]; life[dst] = life[src];
      grav[dst] = grav[src]; drag[dst] = drag[src];
      s0[dst] = s0[src]; s1[dst] = s1[src];
      c0[d3] = c0[s3]; c0[d3 + 1] = c0[s3 + 1]; c0[d3 + 2] = c0[s3 + 2];
      c1[d3] = c1[s3]; c1[d3 + 1] = c1[s3 + 1]; c1[d3 + 2] = c1[s3 + 2];
      alp[dst] = alp[src]; rotV[dst] = rotV[src];
      swirl[dst] = swirl[src]; scx[dst] = scx[src]; scz[dst] = scz[src];
    }

    function update(dt) {
      var i = 0;
      while (i < active) {
        age[i] += dt;
        if (age[i] >= life[i]) {
          active--;
          if (i < active) copySlot(i, active);
          continue;
        }
        var t = age[i] / life[i];
        var i3 = i * 3;
        var i4 = i * 4;

        // 重力・空気抵抗
        vy[i] += grav[i] * dt;
        if (drag[i] > 0) {
          var d = Math.exp(-drag[i] * dt);
          vx[i] *= d;
          vy[i] *= d;
          vz[i] *= d;
        }

        // 旋回 (嵐・風・炎の渦・呪い)
        if (swirl[i] !== 0) {
          var rx = posArr[i3] - scx[i];
          var rz = posArr[i3 + 2] - scz[i];
          var ang = swirl[i] * dt;
          var ca = Math.cos(ang), sa = Math.sin(ang);
          posArr[i3] = scx[i] + rx * ca - rz * sa;
          posArr[i3 + 2] = scz[i] + rx * sa + rz * ca;
        }

        posArr[i3] += vx[i] * dt;
        posArr[i3 + 1] += vy[i] * dt;
        posArr[i3 + 2] += vz[i] * dt;
        rotArr[i] += rotV[i] * dt;

        // 大きさ・色・フェード更新
        sizeArr[i] = s0[i] + (s1[i] - s0[i]) * t;
        colArr[i4] = c0[i3] + (c1[i3] - c0[i3]) * t;
        colArr[i4 + 1] = c0[i3 + 1] + (c1[i3 + 1] - c0[i3 + 1]) * t;
        colArr[i4 + 2] = c0[i3 + 2] + (c1[i3 + 2] - c0[i3 + 2]) * t;
        var fadeIn = t < 0.12 ? t / 0.12 : 1.0;
        var fadeOut = 1.0 - t * t;
        colArr[i4 + 3] = alp[i] * fadeIn * fadeOut;

        i++;
      }

      if (active > 0) {
        points.visible = true;
        geom.setDrawRange(0, active);
        posAttr.needsUpdate = true;
        colAttr.needsUpdate = true;
        sizeAttr.needsUpdate = true;
        tileAttr.needsUpdate = true;
        rotAttr.needsUpdate = true;
      } else {
        points.visible = false;
        geom.setDrawRange(0, 0);
      }
    }

    function clear() {
      active = 0;
      points.visible = false;
      geom.setDrawRange(0, 0);
    }

    function dispose() {
      parent.remove(points);
      geom.dispose();
      mat.dispose();
    }

    return {
      spawn: spawn,
      update: update,
      clear: clear,
      dispose: dispose,
      setScale: function (v) { mat.uniforms.uScale.value = v; },
      getCount: function () { return active; }
    };
  }

  // ---- MAGICFX 本体生成 ----
  function create(parentGroup, options) {
    if (!parentGroup) throw new Error('MAGICFX.create: parentGroup が必要です');
    options = options || {};

    var quality = options.quality != null ? clamp(options.quality | 0, 0, 2) : 1;

    // 共通プロシージャルテクスチャ群
    var atlasTex = buildParticleAtlas();
    var ringTex = buildRingTexture();
    var decalScorchTex = buildDecalTexture('scorch');
    var decalFrostTex = buildDecalTexture('frost');
    var beamTex = buildLightBeamTexture();
    var circleTexCache = {};

    function getCircleTex(elem) {
      var style = elem;
      if (elem === 'purify') style = 'holy';
      if (!circleTexCache[style]) {
        var c = getElemCfg(elem);
        circleTexCache[style] = buildMagicCircleTexture(style, c.colorMain, c.colorSub);
      }
      return circleTexCache[style];
    }

    // 共有基本ジオメトリ (個別の効果メッシュで使い回し、破棄は fx.dispose または専用ジオメトリのみ)
    var sharedUnitPlane = new THREE.PlaneGeometry(1, 1);
    var sharedCoreSphere = new THREE.SphereGeometry(1, 16, 12);
    var sharedTorus = new THREE.TorusGeometry(1, 0.08, 8, 32);
    var sharedCone = new THREE.ConeGeometry(0.45, 1.4, 8);
    var sharedCylinder = new THREE.CylinderGeometry(1, 1, 1, 24, 1, true);

    var additivePool = createParticlePool(parentGroup, atlasTex, CFG.maxAdditiveParticles, THREE.AdditiveBlending);
    var darkPool = createParticlePool(parentGroup, atlasTex, CFG.maxDarkParticles, THREE.NormalBlending);

    var effects = [];       // 時間経過で更新・終了時に remove/dispose する演出群
    var projectiles = [];   // 外部から setPos / end で操作される飛翔体群

    var fx = {
      screen: 0,
      flash: 0,
      explosionHook: null,
      _ext: [],   // 外から足した演出（爆裂魔法）。step(dt) が false を返したら片付ける
      get quality() { return quality; },
      set quality(v) { quality = clamp(v | 0, 0, 2); },
      get particleCount() { return additivePool.getCount() + darkPool.getCount(); },
      get explosionCount() { return fx._ext.length; }
    };

    // 粒の大きさを画面の高さ（実際の描画の画素数）と視野角に合わせる。1080px・視野75°で元の見え方（420）になる
    fx.setViewport = function (heightPx, fovDeg) {
      var h = heightPx > 0 ? heightPx : 1080, f = fovDeg > 1 ? fovDeg : 75;
      var sc = 420 * (h / 1080) * (Math.tan(75 * Math.PI / 360) / Math.tan(f * Math.PI / 360));
      additivePool.setScale(sc); darkPool.setScale(sc);
    };
    if (global.MAGICFX_EXPLOSION) {
      fx.explosionHook = function (x, y, z, radius, opts) { return global.MAGICFX_EXPLOSION.start(fx, parentGroup, x, y, z, radius, opts); };
    }

    function qCount(n) {
      return Math.max(1, Math.round(n * CFG.qualityScale[quality]));
    }

    function disposeObject(obj) {
      if (!obj) return;
      obj.traverse(function (child) {
        if (child.geometry &&
            child.geometry !== sharedUnitPlane &&
            child.geometry !== sharedCoreSphere &&
            child.geometry !== sharedTorus &&
            child.geometry !== sharedCone &&
            child.geometry !== sharedCylinder) {
          child.geometry.dispose();
        }
        if (child.material) {
          if (Array.isArray(child.material)) {
            for (var i = 0; i < child.material.length; i++) child.material[i].dispose();
          } else {
            child.material.dispose();
          }
        }
      });
    }

    function addTimedEffect(dur, onUpdate, group) {
      if (group) parentGroup.add(group);
      var eff = {
        age: 0,
        dur: Math.max(0.05, dur),
        group: group || null,
        onUpdate: onUpdate
      };
      effects.push(eff);
      return eff;
    }

    // 地面に平置きする魔法陣 (depthWrite: false, 少し浮かせてZファイティング防止)
    function spawnMagicCircle(elem, x, y, z, radius, dur, tiltDir) {
      var cfg = getElemCfg(elem);
      var tex = getCircleTex(elem);
      var mat = new THREE.MeshBasicMaterial({
        map: tex,
        color: cfg.colorMain,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      });
      var mesh = new THREE.Mesh(sharedUnitPlane, mat);
      mesh.renderOrder = 6;
      if (tiltDir) {
        mesh.position.set(x, y, z);
        var target = new THREE.Vector3(x + tiltDir.x, y + tiltDir.y, z + tiltDir.z);
        mesh.lookAt(target);
      } else {
        mesh.position.set(x, y + 0.04, z);
        mesh.rotation.x = -Math.PI * 0.5;
      }
      mesh.scale.setScalar(0.1);

      addTimedEffect(dur, function (t) {
        var grow = t < 0.2 ? (t / 0.2) : 1.0;
        var ease = 1 - Math.pow(1 - grow, 3);
        var s = radius * 2.1 * (0.25 + 0.75 * ease);
        mesh.scale.setScalar(s);
        if (tiltDir) mesh.rotateZ(0.025);
        else mesh.rotation.z += 0.018;
        var fade = t < 0.14 ? t / 0.14 : (t > 0.72 ? (1 - t) / 0.28 : 1.0);
        mat.opacity = 0.78 * clamp(fade, 0, 1);
      }, mesh);
    }

    // 広がる衝撃波・光の輪
    function spawnShockRing(x, y, z, maxRadius, colorHex, dur, tiltX, isVertical) {
      var mat = new THREE.MeshBasicMaterial({
        map: ringTex,
        color: colorHex,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide
      });
      var mesh = new THREE.Mesh(sharedUnitPlane, mat);
      mesh.position.set(x, y + (isVertical ? 0 : 0.05), z);
      mesh.rotation.x = tiltX != null ? tiltX : -Math.PI * 0.5;
      mesh.renderOrder = 8;

      addTimedEffect(dur, function (t) {
        var ease = 1 - Math.pow(1 - t, 3);
        var s = maxRadius * 2 * (0.15 + 0.85 * ease);
        mesh.scale.setScalar(s);
        mat.opacity = 0.95 * (1 - t) * (1 - t);
      }, mesh);
    }

    // 地面の焦げ跡・氷床デカール
    function spawnGroundDecal(mode, x, y, z, radius, dur) {
      var mat = new THREE.MeshBasicMaterial({
        map: mode === 'frost' ? decalFrostTex : decalScorchTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: mode === 'frost' ? THREE.NormalBlending : THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2
      });
      var mesh = new THREE.Mesh(sharedUnitPlane, mat);
      mesh.position.set(x, y + 0.03, z);
      mesh.rotation.x = -Math.PI * 0.5;
      mesh.rotation.z = Math.random() * Math.PI * 2;
      mesh.scale.setScalar(radius * 2);
      mesh.renderOrder = 4;

      addTimedEffect(dur, function (t) {
        var fade = t < 0.1 ? t / 0.1 : (1 - t);
        mat.opacity = 0.85 * clamp(fade, 0, 1);
      }, mesh);
    }

    // 汎用パーティクルバースト補助
    function burstParticles(elem, x, y, z, count, speedMin, speedMax, opts) {
      opts = opts || {};
      var cfg = getElemCfg(elem);
      var rgbCore = hexToRgbArray(cfg.colorCore);
      var rgbMain = hexToRgbArray(cfg.colorMain);
      var rgbSub = hexToRgbArray(cfg.colorSub);
      var n = qCount(count);

      for (var i = 0; i < n; i++) {
        var theta = Math.random() * Math.PI * 2;
        var phi = opts.flat ? Math.PI * 0.5 - rand(0, 0.35) : Math.acos(rand(-0.6, 1.0));
        var spd = rand(speedMin, speedMax);
        var vx = Math.sin(phi) * Math.cos(theta) * spd;
        var vy = Math.cos(phi) * spd + (opts.upBias || 0);
        var vz = Math.sin(phi) * Math.sin(theta) * spd;

        var useDark = (elem === 'dark' && i % 3 !== 0) || (elem === 'curse' && i % 4 === 0);
        var pool = useDark ? darkPool : additivePool;

        pool.spawn({
          x: x + rand(-0.2, 0.2),
          y: y + rand(-0.1, 0.25),
          z: z + rand(-0.2, 0.2),
          vx: vx, vy: vy, vz: vz,
          life: rand(opts.lifeMin || 0.35, opts.lifeMax || 0.85),
          gravity: opts.gravity != null ? opts.gravity : -2.5,
          drag: opts.drag != null ? opts.drag : 2.2,
          size0: rand(opts.sizeMin || 0.28, opts.sizeMax || 0.65),
          size1: opts.sizeEnd != null ? opts.sizeEnd : 0.04,
          rgb0: useDark ? [0.06, 0.03, 0.12] : (i % 3 === 0 ? rgbCore : rgbMain),
          rgb1: useDark ? [0.18, 0.06, 0.32] : rgbSub,
          alpha: useDark ? 0.85 : 0.95,
          tile: opts.tile != null ? opts.tile : 0,
          rotVel: rand(-4, 4),
          swirl: opts.swirl || 0,
          swirlX: x,
          swirlZ: z
        });
      }
    }

    // ---- 1. 詠唱・手元の発動光 fx.cast(elem, x, y, z) ----
    fx.cast = function (elem, x, y, z) {
      var cfg = getElemCfg(elem);
      var tile = elem === 'ice' || elem === 'blizzard' ? 4 :
                 elem === 'wind' || elem === 'storm' ? 5 :
                 elem === 'curse' ? 7 :
                 elem === 'holy' || elem === 'purify' ? 7 : 1;

      // 手元発光スパークのみ (魔法陣は弾・着弾・範囲側で適切な位置に出す)
      burstParticles(elem, x, y, z, elem === 'knife' ? 8 : 26, 1.2, 4.5, {
        lifeMin: 0.2, lifeMax: 0.45, gravity: 0.5, drag: 4.5,
        sizeMin: 0.18, sizeMax: 0.42, tile: tile
      });
    };

    // ---- 2. 飛翔する弾 fx.projectile(elem, origin, dir) ----
    fx.projectile = function (elem, origin, dir) {
      var cfg = getElemCfg(elem);
      var group = new THREE.Group();
      group.position.set(origin.x, origin.y, origin.z);

      var dx = dir ? dir.x : 0;
      var dy = dir ? dir.y : 0;
      var dz = dir ? dir.z : -1;
      var lookV = new THREE.Vector3(origin.x + dx, origin.y + dy, origin.z + dz);

      // 弾ごとの形状メッシュ構築 (単なる球の重ねがけにしない)
      var spinParts = [];
      if (elem === 'knife') {
        // 物理ナイフ: 鋭利な金属ブレード + 鍔
        var bladeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });   // 光源に左右されないように Basic にした
        var blade = new THREE.Mesh(sharedCone, bladeMat);
        blade.rotation.x = Math.PI * 0.5;
        blade.scale.set(0.16, 0.55, 0.06);
        var guard = new THREE.Mesh(sharedUnitPlane, bladeMat);
        guard.scale.set(0.24, 0.05, 1);
        guard.position.z = -0.22;
        group.add(blade, guard);
        group.lookAt(lookV);
      } else if (elem === 'ice') {
        // 氷の槍: 細長い結晶槍 + 周囲を回る氷片リング
        var iceMat = new THREE.MeshBasicMaterial({
          color: cfg.colorCore, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false
        });
        var spear = new THREE.Mesh(sharedCone, iceMat);
        spear.rotation.x = Math.PI * 0.5;
        spear.scale.set(0.32, 1.35, 0.32);
        var fin = new THREE.Mesh(sharedTorus, new THREE.MeshBasicMaterial({
          color: cfg.colorMain, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false
        }));
        fin.scale.setScalar(0.36);
        group.add(spear, fin);
        spinParts.push(spear, fin);
        group.lookAt(lookV);
      } else if (elem === 'wind') {
        // 突風: 傾いた二重の風の輪
        var wMat1 = new THREE.MeshBasicMaterial({
          color: cfg.colorMain, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false
        });
        var wMat2 = new THREE.MeshBasicMaterial({
          color: cfg.colorCore, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false
        });
        var wr1 = new THREE.Mesh(sharedTorus, wMat1);
        wr1.scale.set(0.46, 0.46, 0.7);
        wr1.rotation.set(0.4, 0.2, 0);
        var wr2 = new THREE.Mesh(sharedTorus, wMat2);
        wr2.scale.set(0.32, 0.32, 0.7);
        wr2.rotation.set(-0.4, -0.3, 0);
        group.add(wr1, wr2);
        spinParts.push(wr1, wr2);
      } else if (elem === 'water') {
        // 水の玉: 小さな発光核 + 水の軌道リング
        var watCore = new THREE.Mesh(sharedCoreSphere, new THREE.MeshBasicMaterial({
          color: cfg.colorMain, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false
        }));
        watCore.scale.setScalar(cfg.projSize * 0.75);
        var watRing = new THREE.Mesh(sharedTorus, new THREE.MeshBasicMaterial({
          color: cfg.colorCore, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false
        }));
        watRing.scale.setScalar(cfg.projSize * 1.15);
        group.add(watCore, watRing);
        spinParts.push(watRing);
      } else if (elem === 'dark') {
        // 闇の塊: 漆黒の核 + 紫の光の縁リング
        var dCore = new THREE.Mesh(sharedCoreSphere, new THREE.MeshBasicMaterial({
          color: 0x05020a
        }));
        dCore.scale.setScalar(cfg.projSize * 0.65);
        var dRim = new THREE.Mesh(sharedTorus, new THREE.MeshBasicMaterial({
          color: cfg.colorMain, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false
        }));
        dRim.scale.setScalar(cfg.projSize * 0.9);
        group.add(dCore, dRim);
        spinParts.push(dRim);
      } else if (elem === 'curse') {
        // 呪い: 暗い緑煙の中心 + 回転する紋リング
        var cCore = new THREE.Mesh(sharedCoreSphere, new THREE.MeshBasicMaterial({
          color: 0x0b1f16
        }));
        cCore.scale.setScalar(cfg.projSize * 0.55);
        var cRing = new THREE.Mesh(sharedUnitPlane, new THREE.MeshBasicMaterial({
          map: getCircleTex('dark'), color: cfg.colorMain, transparent: true, opacity: 0.8,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
        }));
        cRing.scale.setScalar(cfg.projSize * 2.4);
        group.add(cCore, cRing);
        spinParts.push(cRing);
      } else {
        // fire / flame: 中心核 + 進行方向に伸びる炎の尾錐
        var fCore = new THREE.Mesh(sharedCoreSphere, new THREE.MeshBasicMaterial({
          color: cfg.colorCore, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false
        }));
        fCore.scale.setScalar(cfg.projSize * 0.65);
        var fTail = new THREE.Mesh(sharedCone, new THREE.MeshBasicMaterial({
          color: cfg.colorMain, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false
        }));
        fTail.rotation.x = -Math.PI * 0.5;
        fTail.position.z = -cfg.projSize * 1.4;
        fTail.scale.set(cfg.projSize * 1.2, cfg.projSize * 2.8, cfg.projSize * 1.2);
        group.add(fCore, fTail);
        group.lookAt(lookV);
      }

      parentGroup.add(group);

      // 中級・上級弾の発射時魔法陣 (初級には出さない)
      if (cfg.tier === 'mid' || cfg.tier === 'high') {
        spawnMagicCircle(elem, origin.x, origin.y, origin.z, cfg.circleRadius * 0.65, cfg.circleDur * 0.75, { x: dx, y: dy, z: dz });
      }

      var state = {
        elem: elem,
        group: group,
        spinParts: spinParts,
        pos: new THREE.Vector3(origin.x, origin.y, origin.z),
        prevPos: new THREE.Vector3(origin.x, origin.y, origin.z),
        vel: new THREE.Vector3(dx, dy, dz),
        emitAcc: 0,
        ended: false,
        age: 0
      };
      projectiles.push(state);

      return {
        setPos: function (x, y, z) {
          if (state.ended) return;
          state.prevPos.copy(state.pos);
          state.pos.set(x, y, z);
          state.group.position.set(x, y, z);
          var move = state.vel.subVectors(state.pos, state.prevPos);
          if (move.lengthSq() > 0.00001) {
            lookV.copy(state.pos).add(move);
            if (elem === 'ice' || elem === 'knife' || elem === 'fire' || elem === 'flame') {
              state.group.lookAt(lookV);
            }
          }
        },
        end: function (x, y, z, hit) {
          if (state.ended) return;
          state.ended = true;
          parentGroup.remove(state.group);
          disposeObject(state.group);
          var idx = projectiles.indexOf(state);
          if (idx >= 0) projectiles.splice(idx, 1);
          if (hit) {
            fx.impact(elem, x, y, z, cfg.impactRadius);
          } else {
            burstParticles(elem, x, y, z, 18, 0.8, 2.8, { lifeMin: 0.2, lifeMax: 0.45 });
          }
        }
      };
    };

    // 飛翔中のパーティクル排出更新
    function updateProjectile(p, dt) {
      p.age += dt;
      for (var i = 0; i < p.spinParts.length; i++) {
        p.spinParts[i].rotation.z += dt * (p.elem === 'wind' ? 14 : 8);
        p.spinParts[i].rotation.x += dt * 4.5;
      }

      var cfg = getElemCfg(p.elem);
      var rate = qCount(cfg.trailRate);
      p.emitAcc += rate * dt;
      var emitN = Math.floor(p.emitAcc);
      p.emitAcc -= emitN;
      if (emitN > 35) emitN = 35;

      var rgbCore = hexToRgbArray(cfg.colorCore);
      var rgbMain = hexToRgbArray(cfg.colorMain);
      var rgbSub = hexToRgbArray(cfg.colorSub);

      for (var j = 0; j < emitN; j++) {
        var frac = emitN > 1 ? j / emitN : 0;
        var px = p.prevPos.x + (p.pos.x - p.prevPos.x) * frac;
        var py = p.prevPos.y + (p.pos.y - p.prevPos.y) * frac;
        var pz = p.prevPos.z + (p.pos.z - p.prevPos.z) * frac;

        if (p.elem === 'knife') {
          additivePool.spawn({
            x: px, y: py, z: pz,
            vx: rand(-0.4, 0.4), vy: rand(-0.4, 0.4), vz: rand(-0.4, 0.4),
            life: 0.16, size0: 0.18, size1: 0.02,
            rgb0: rgbCore, rgb1: rgbSub, alpha: 0.65, tile: 1
          });
        } else if (p.elem === 'water') {
          var drop = j % 3 === 0;
          additivePool.spawn({
            x: px + rand(-0.18, 0.18), y: py + rand(-0.18, 0.18), z: pz + rand(-0.18, 0.18),
            vx: rand(-1.2, 1.2), vy: drop ? rand(-1.8, -0.4) : rand(-0.6, 0.8), vz: rand(-1.2, 1.2),
            life: drop ? 0.52 : 0.35, gravity: drop ? -9.0 : -1.5, drag: 1.5,
            size0: drop ? 0.22 : 0.42, size1: 0.04,
            rgb0: rgbCore, rgb1: rgbSub, alpha: 0.85, tile: 0
          });
        } else if (p.elem === 'fire' || p.elem === 'flame') {
          var isEmber = j % 4 === 0;
          var big = p.elem === 'flame';
          additivePool.spawn({
            x: px + rand(-0.22, 0.22), y: py + rand(-0.22, 0.22), z: pz + rand(-0.22, 0.22),
            vx: rand(-1.6, 1.6), vy: rand(0.6, 2.8), vz: rand(-1.6, 1.6),
            life: isEmber ? 0.65 : (big ? 0.48 : 0.34), gravity: isEmber ? 1.8 : 2.6, drag: 2.5,
            size0: isEmber ? 0.18 : (big ? 0.72 : 0.48), size1: 0.05,
            rgb0: isEmber ? rgbCore : rgbMain, rgb1: rgbSub,
            alpha: 0.92, tile: isEmber ? 1 : 2, rotVel: rand(-5, 5)
          });
        } else if (p.elem === 'ice') {
          var mist = j % 2 === 0;
          additivePool.spawn({
            x: px + rand(-0.25, 0.25), y: py + rand(-0.25, 0.25), z: pz + rand(-0.25, 0.25),
            vx: rand(-1.2, 1.2), vy: rand(-0.8, 0.6), vz: rand(-1.2, 1.2),
            life: mist ? 0.55 : 0.42, gravity: mist ? -0.3 : -3.5, drag: 2.8,
            size0: mist ? 0.62 : 0.28, size1: mist ? 0.9 : 0.05,
            rgb0: rgbCore, rgb1: rgbMain, alpha: mist ? 0.38 : 0.9,
            tile: mist ? 6 : 3, rotVel: rand(-6, 6)
          });
        } else if (p.elem === 'wind') {
          var ang = p.age * 14 + j * 0.9;
          var rad = 0.42;
          additivePool.spawn({
            x: px + Math.cos(ang) * rad, y: py + Math.sin(ang) * rad, z: pz,
            vx: Math.cos(ang + 1.5) * 2.2, vy: Math.sin(ang + 1.5) * 2.2, vz: rand(-0.8, 0.8),
            life: 0.42, drag: 2.0,
            size0: j % 3 === 0 ? 0.32 : 0.45, size1: 0.08,
            rgb0: rgbCore, rgb1: rgbMain, alpha: 0.75,
            tile: j % 3 === 0 ? 5 : 6, rotVel: rand(-8, 8)
          });
        } else if (p.elem === 'dark') {
          var darkMist = j % 3 !== 0;
          var pool = darkMist ? darkPool : additivePool;
          pool.spawn({
            x: px + rand(-0.3, 0.3), y: py + rand(-0.3, 0.3), z: pz + rand(-0.3, 0.3),
            vx: rand(-1.4, 1.4), vy: rand(-0.5, 1.4), vz: rand(-1.4, 1.4),
            life: 0.6, drag: 2.4,
            size0: darkMist ? 0.78 : 0.42, size1: darkMist ? 1.15 : 0.06,
            rgb0: darkMist ? [0.05, 0.02, 0.1] : rgbMain,
            rgb1: darkMist ? [0.16, 0.05, 0.28] : rgbCore,
            alpha: darkMist ? 0.85 : 0.92, tile: darkMist ? 6 : 2, rotVel: rand(-4, 4)
          });
        } else if (p.elem === 'curse') {
          var smoke = j % 3 !== 0;
          var cPool = smoke ? darkPool : additivePool;
          cPool.spawn({
            x: px + rand(-0.24, 0.24), y: py + rand(-0.24, 0.24), z: pz + rand(-0.24, 0.24),
            vx: rand(-1.0, 1.0), vy: rand(0.3, 1.3), vz: rand(-1.0, 1.0),
            life: 0.55, drag: 2.2,
            size0: smoke ? 0.56 : 0.28, size1: smoke ? 0.85 : 0.1,
            rgb0: smoke ? [0.06, 0.14, 0.09] : rgbCore,
            rgb1: smoke ? [0.12, 0.28, 0.18] : rgbMain,
            alpha: smoke ? 0.78 : 0.9, tile: smoke ? 6 : 7, rotVel: rand(-5, 5)
          });
        }
      }
    }

    // ---- 3. 命中・着弾演出 fx.impact(elem, x, y, z, radius) ----
    fx.impact = function (elem, x, y, z, radius) {
      var cfg = getElemCfg(elem);
      var gy = fx.groundAt ? fx.groundAt(x, z, y) : 0;   // 地面の高さ（ゲームが fx.groundAt を渡す。なければ 0）
      var r = radius || cfg.impactRadius || 2.0;

      // 初級には魔法陣を出さない。中級以上は着弾地面にも属性魔法陣を出す
      if (cfg.tier === 'mid' || cfg.tier === 'high') {
        spawnMagicCircle(elem, x, gy, z, cfg.circleRadius || r * 0.75, cfg.circleDur || 0.65);
      }

      if (elem === 'water') {
        spawnShockRing(x, gy, z, r * 1.4, cfg.colorMain, 0.55);
        spawnShockRing(x, y, z, r * 0.9, cfg.colorCore, 0.35, -Math.PI * 0.2);
        burstParticles('water', x, y, z, cfg.impactCount, 3.0, 8.5, {
          upBias: 3.5, gravity: -13.5, drag: 1.4, sizeMin: 0.22, sizeMax: 0.52, tile: 0
        });
      } else if (elem === 'fire') {
        spawnShockRing(x, y, z, r, cfg.colorMain, 0.4);
        burstParticles('fire', x, y, z, cfg.impactCount, 2.5, 9.0, {
          upBias: 2.2, gravity: 3.2, drag: 2.6, sizeMin: 0.35, sizeMax: 0.82, tile: 2
        });
        burstParticles('fire', x, y, z, 45, 5.0, 12.0, {
          upBias: 2.0, gravity: -6.0, drag: 1.5, sizeMin: 0.15, sizeMax: 0.3, tile: 1
        });
      } else if (elem === 'flame') {
        // 炎の渦が立ち上がり地面が1秒焦げて光る
        spawnGroundDecal('scorch', x, gy, z, r * 1.15, 1.15);
        spawnShockRing(x, gy, z, r * 1.5, cfg.colorMain, 0.65);
        burstParticles('flame', x, y, z, cfg.impactCount, 2.2, 8.2, {
          upBias: 4.5, gravity: 3.8, drag: 1.8, sizeMin: 0.45, sizeMax: 1.05, tile: 2, swirl: 8.5
        });
      } else if (elem === 'wind') {
        spawnShockRing(x, y, z, r * 1.45, cfg.colorCore, 0.48);
        spawnShockRing(x, gy, z, r * 1.25, cfg.colorMain, 0.55);
        burstParticles('wind', x, y, z, cfg.impactCount, 4.0, 10.5, {
          flat: true, gravity: 0.4, drag: 2.2, sizeMin: 0.28, sizeMax: 0.62, tile: 5, swirl: 10.0
        });
      } else if (elem === 'ice') {
        // 砕けて破片が飛び、足元に氷が張る
        spawnGroundDecal('frost', x, gy, z, r * 1.1, 1.4);
        spawnShockRing(x, gy, z, r * 1.2, cfg.colorMain, 0.55);
        burstParticles('ice', x, y, z, cfg.impactCount * 0.7, 3.8, 10.5, {
          upBias: 2.4, gravity: -12.0, drag: 1.2, sizeMin: 0.24, sizeMax: 0.52, tile: 3
        });
        burstParticles('ice', x, y, z, cfg.impactCount * 0.4, 1.2, 4.5, {
          gravity: -0.4, drag: 2.8, sizeMin: 0.55, sizeMax: 1.15, tile: 6
        });
      } else if (elem === 'dark') {
        // 黒い霧が吸い込まれる + 紫の衝撃輪
        spawnShockRing(x, y, z, r * 1.35, cfg.colorMain, 0.65);
        var n = qCount(cfg.impactCount);
        var rgbMain = hexToRgbArray(cfg.colorMain);
        var rgbCore = hexToRgbArray(cfg.colorCore);
        for (var i = 0; i < n; i++) {
          var a = Math.random() * Math.PI * 2;
          var dist = rand(1.4, r * 1.3);
          var px = x + Math.cos(a) * dist;
          var py = y + rand(-0.6, 1.6);
          var pz = z + Math.sin(a) * dist;
          var isDark = i % 3 !== 0;
          (isDark ? darkPool : additivePool).spawn({
            x: px, y: py, z: pz,
            vx: -Math.cos(a) * rand(2.5, 5.5),
            vy: (y - py) * 1.8,
            vz: -Math.sin(a) * rand(2.5, 5.5),
            life: rand(0.45, 0.85), drag: 1.4,
            size0: isDark ? 0.9 : 0.45, size1: 0.1,
            rgb0: isDark ? [0.04, 0.01, 0.08] : rgbCore,
            rgb1: isDark ? [0.16, 0.04, 0.28] : rgbMain,
            alpha: 0.9, tile: isDark ? 6 : 2, swirl: 5.5, swirlX: x, swirlZ: z
          });
        }
      } else if (elem === 'curse') {
        // 敵の周りに紋が回る (魔法陣は出さず小さな回転紋を周囲へ)
        burstParticles('curse', x, y, z, cfg.impactCount * 0.65, 1.5, 4.2, {
          gravity: 0.8, drag: 2.5, sizeMin: 0.4, sizeMax: 0.8, tile: 6
        });
        var runeGroup = new THREE.Group();
        runeGroup.position.set(x, y, z);
        var runeMeshes = [];
        var tex = getCircleTex('dark');
        for (var k = 0; k < 4; k++) {
          var rMat = new THREE.MeshBasicMaterial({
            map: tex, color: cfg.colorCore, transparent: true, opacity: 0.9,
            blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
          });
          var rMesh = new THREE.Mesh(sharedUnitPlane, rMat);
          rMesh.scale.setScalar(0.72);
          runeGroup.add(rMesh);
          runeMeshes.push(rMesh);
        }
        addTimedEffect(1.35, function (t) {
          var fade = t < 0.15 ? t / 0.15 : (1 - t);
          for (var m = 0; m < runeMeshes.length; m++) {
            var ang = t * 7.0 + (m * Math.PI) / 2;
            runeMeshes[m].position.set(Math.cos(ang) * 1.15, Math.sin(t * 6 + m) * 0.35, Math.sin(ang) * 1.15);
            runeMeshes[m].rotation.y = -ang + Math.PI * 0.5;
            runeMeshes[m].material.opacity = 0.88 * clamp(fade, 0, 1);
          }
        }, runeGroup);
      } else if (elem === 'knife') {
        burstParticles('knife', x, y, z, cfg.impactCount, 3.0, 8.0, {
          gravity: -9.5, drag: 2.0, sizeMin: 0.12, sizeMax: 0.28, tile: 1
        });
      } else {
        spawnShockRing(x, y, z, r, cfg.colorMain, 0.5);
        burstParticles(elem, x, y, z, cfg.impactCount || 100, 2.5, 7.5, { tile: 0 });
      }
    };

    // ---- 4. サンダー fx.thunder(x, y, z) ----
    fx.thunder = function (x, y, z) {
      var gy = fx.groundAt ? fx.groundAt(x, z, y) : 0;
      var cfg = getElemCfg('thunder');
      var h = cfg.height || 40;

      // 中級魔法陣 + 放射状焦げ跡 + 一瞬の白閃光
      spawnMagicCircle('thunder', x, gy, z, cfg.circleRadius, cfg.circleDur);
      spawnGroundDecal('scorch', x, gy, z, cfg.impactRadius * 1.1, 1.1);
      spawnShockRing(x, gy + 0.05, z, cfg.impactRadius * 1.6, cfg.colorMain, 0.42);
      fx.flash = Math.max(fx.flash, 0.18);

      // 枝分かれした高さ40mの稲妻を立体リボンメッシュで生成 (1px線より圧倒的に視認性が高い)
      var boltGroup = new THREE.Group();
      function makeBoltRibbon(pts, halfWidth, colorHex, opacity) {
        var vCount = (pts.length - 1) * 4;
        var positions = new Float32Array(vCount * 3);
        var indices = [];
        for (var k = 0; k < pts.length - 1; k++) {
          var p0 = pts[k];
          var p1 = pts[k + 1];
          var base = k * 4;
          // X方向とZ方向に交差する2面のうちメインリボン
          positions[base * 3] = p0.x - halfWidth; positions[base * 3 + 1] = p0.y; positions[base * 3 + 2] = p0.z;
          positions[(base + 1) * 3] = p0.x + halfWidth; positions[(base + 1) * 3 + 1] = p0.y; positions[(base + 1) * 3 + 2] = p0.z;
          positions[(base + 2) * 3] = p1.x - halfWidth; positions[(base + 2) * 3 + 1] = p1.y; positions[(base + 2) * 3 + 2] = p1.z;
          positions[(base + 3) * 3] = p1.x + halfWidth; positions[(base + 3) * 3 + 1] = p1.y; positions[(base + 3) * 3 + 2] = p1.z;
          indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
        }
        var g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        g.setIndex(indices);
        var m = new THREE.MeshBasicMaterial({
          color: colorHex, transparent: true, opacity: opacity,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
        });
        return new THREE.Mesh(g, m);
      }

      var mainPts = [];
      var segs = 18;
      var curX = x + rand(-1.5, 1.5), curZ = z + rand(-1.5, 1.5);
      for (var i = 0; i <= segs; i++) {
        var frac = i / segs;
        var py = y + h * (1 - frac);
        if (i === segs) {
          curX = x; curZ = z;
        } else if (i > 0) {
          curX = x + rand(-1.9, 1.9) * (1 - frac * 0.55);
          curZ = z + rand(-1.9, 1.9) * (1 - frac * 0.55);
        }
        mainPts.push(new THREE.Vector3(curX, py, curZ));

        // 枝分かれ
        if (i > 2 && i < segs - 1 && i % 3 === 0) {
          var bPts = [new THREE.Vector3(curX, py, curZ)];
          var bx = curX, by = py, bz = curZ;
          for (var b = 0; b < 4; b++) {
            bx += rand(-2.5, 2.5);
            by -= rand(1.8, 3.6);
            bz += rand(-2.5, 2.5);
            bPts.push(new THREE.Vector3(bx, Math.max(0, by), bz));
          }
          boltGroup.add(makeBoltRibbon(bPts, 0.14, cfg.colorSub, 0.88));
        }
      }

      // 芯の白電光 + 外側の金色電光リボン
      boltGroup.add(makeBoltRibbon(mainPts, 0.16, 0xffffff, 0.96));
      boltGroup.add(makeBoltRibbon(mainPts, 0.42, cfg.colorMain, 0.52));

      // やわらかいグラデーション光柱を添える
      var beamMat = new THREE.MeshBasicMaterial({
        map: beamTex, color: cfg.colorMain, transparent: true, opacity: 0.48,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      });
      for (var bp = 0; bp < 2; bp++) {
        var beamPlane = new THREE.Mesh(sharedUnitPlane, beamMat);
        beamPlane.position.set(x, y + h * 0.5, z);
        beamPlane.rotation.y = bp * Math.PI * 0.5;
        beamPlane.scale.set(2.4, h, 1);
        boltGroup.add(beamPlane);
      }

      addTimedEffect(0.42, function (t) {
        var flicker = Math.sin(t * 95) > -0.35 ? 1.0 : 0.3;
        var fade = (1 - t) * flicker;
        for (var c = 0; c < boltGroup.children.length; c++) {
          var ch = boltGroup.children[c];
          if (ch.material) ch.material.opacity = fade * (ch.material === beamMat ? 0.45 : 0.92);
        }
      }, boltGroup);

      burstParticles('thunder', x, y + 0.3, z, cfg.impactCount, 4.5, 14.0, {
        upBias: 3.5, gravity: -14.0, drag: 1.5, sizeMin: 0.16, sizeMax: 0.42, tile: 1
      });
    };

    // ---- 5. 範囲魔法 fx.area(elem, x, y, z, radius, dur) ----
    fx.area = function (elem, x, y, z, radius, dur) {
      var cfg = getElemCfg(elem);
      var r = radius || cfg.defaultRadius || 7;
      var d = dur || cfg.defaultDur || 1.85;

      // 上級範囲魔法の大きな魔法陣
      spawnMagicCircle(elem, x, y, z, r * 0.95, Math.max(d, cfg.circleDur || 1.65));

      if (elem === 'blizzard') {
        spawnGroundDecal('frost', x, y, z, r * 0.95, d + 0.4);
        var accB = 0;
        var rgbB = hexToRgbArray(cfg.colorMain);
        var rgbBCore = hexToRgbArray(cfg.colorCore);
        addTimedEffect(d, function (t, dt) {
          accB += qCount(cfg.rate) * dt;
          var n = Math.floor(accB);
          accB -= n;
          for (var i = 0; i < n; i++) {
            var a = Math.random() * Math.PI * 2;
            var dist = rand(0.4, r);
            var high = i % 3 === 0;
            additivePool.spawn({
              x: x + Math.cos(a) * dist,
              y: y + (high ? rand(4.5, 8.5) : rand(0.2, 3.2)),
              z: z + Math.sin(a) * dist,
              vx: rand(-1.5, 1.5), vy: high ? rand(-6.5, -3.5) : rand(0.4, 2.0), vz: rand(-1.5, 1.5),
              life: rand(0.65, 1.15), gravity: -1.5, drag: 0.8,
              size0: high ? 0.42 : 0.95, size1: high ? 0.25 : 1.35,
              rgb0: rgbBCore, rgb1: rgbB, alpha: high ? 0.92 : 0.34,
              tile: high ? 4 : 6, rotVel: rand(-5, 5),
              swirl: 4.8, swirlX: x, swirlZ: z
            });
          }
        });
      } else if (elem === 'lava') {
        spawnGroundDecal('scorch', x, y, z, r * 0.95, d + 0.5);
        var accL = 0;
        var rgbLCore = hexToRgbArray(cfg.colorCore);
        var rgbLMain = hexToRgbArray(cfg.colorMain);
        var rgbLSub = hexToRgbArray(cfg.colorSub);
        addTimedEffect(d, function (t, dt) {
          accL += qCount(cfg.rate) * dt;
          var n = Math.floor(accL);
          accL -= n;
          for (var i = 0; i < n; i++) {
            var a = Math.random() * Math.PI * 2;
            var dist = rand(0, r * 0.85);
            var erupt = i % 2 === 0;
            additivePool.spawn({
              x: x + Math.cos(a) * dist,
              y: y + 0.2,
              z: z + Math.sin(a) * dist,
              vx: Math.cos(a) * rand(0.6, 3.2),
              vy: erupt ? rand(6.5, 13.5) : rand(1.5, 4.2),
              vz: Math.sin(a) * rand(0.6, 3.2),
              life: erupt ? rand(0.75, 1.25) : rand(0.45, 0.8),
              gravity: erupt ? -14.5 : 2.0, drag: 1.0,
              size0: erupt ? 0.52 : 0.85, size1: erupt ? 0.14 : 0.2,
              rgb0: rgbLCore, rgb1: i % 3 === 0 ? rgbLMain : rgbLSub,
              alpha: 0.94, tile: erupt ? 0 : 2, rotVel: rand(-4, 4)
            });
          }
        });
      } else if (elem === 'storm') {
        // 嵐の回転風環 + 渦巻く葉・稲光
        var stormGrp = new THREE.Group();
        var sRings = [];
        for (var sr = 0; sr < 4; sr++) {
          var sMat = new THREE.MeshBasicMaterial({
            color: sr % 2 === 0 ? cfg.colorMain : cfg.colorCore,
            transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false
          });
          var sMesh = new THREE.Mesh(sharedTorus, sMat);
          sMesh.rotation.x = Math.PI * 0.5 + rand(-0.15, 0.15);
          sMesh.position.set(x, y + 0.8 + sr * 1.9, z);
          sMesh.scale.setScalar(r * (0.42 + sr * 0.16));
          stormGrp.add(sMesh);
          sRings.push(sMesh);
        }
        var accS = 0;
        var boltCooldown = 0.25;
        var rgbS = hexToRgbArray(cfg.colorMain);
        var rgbSCore = hexToRgbArray(cfg.colorCore);
        addTimedEffect(d, function (t, dt) {
          var fade = t < 0.15 ? t / 0.15 : (1 - t);
          for (var j = 0; j < sRings.length; j++) {
            sRings[j].rotation.z += dt * (7 + j * 2.5);
            sRings[j].material.opacity = 0.48 * clamp(fade, 0, 1);
          }
          boltCooldown -= dt;
          if (boltCooldown <= 0 && t < 0.82) {
            boltCooldown = rand(0.28, 0.5);
            var ba = Math.random() * Math.PI * 2;
            var br = rand(1.0, r * 0.65);
            burstParticles('thunder', x + Math.cos(ba) * br, y + rand(1.5, 5.5), z + Math.sin(ba) * br, 22, 3.0, 9.0, {
              tile: 1, gravity: -4.0, sizeMin: 0.2, sizeMax: 0.45
            });
          }
          accS += qCount(cfg.rate) * dt;
          var n = Math.floor(accS);
          accS -= n;
          for (var i = 0; i < n; i++) {
            var a = Math.random() * Math.PI * 2;
            var dist = rand(0.8, r);
            additivePool.spawn({
              x: x + Math.cos(a) * dist, y: y + rand(0.2, 6.5), z: z + Math.sin(a) * dist,
              vx: 0, vy: rand(1.2, 3.8), vz: 0,
              life: rand(0.5, 1.0), drag: 1.0,
              size0: i % 3 === 0 ? 0.36 : 0.78, size1: 0.12,
              rgb0: rgbSCore, rgb1: rgbS, alpha: 0.72,
              tile: i % 3 === 0 ? 5 : 6, rotVel: rand(-9, 9),
              swirl: 7.5, swirlX: x, swirlZ: z
            });
          }
        }, stormGrp);
      } else {
        // blast: 上級で最も派手 — 地面発光 + 小さな閃光核 + 多重衝撃波 + 光柱クロス + 炎粒と柔らかな煙
        spawnGroundDecal('scorch', x, y, z, r * 1.15, d + 0.6);
        var coreMat = new THREE.MeshBasicMaterial({
          color: cfg.colorCore, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false
        });
        var coreMesh = new THREE.Mesh(sharedCoreSphere, coreMat);
        coreMesh.position.set(x, y + 0.7, z);

        var pillarMat = new THREE.MeshBasicMaterial({
          map: beamTex, color: cfg.colorMain, transparent: true, opacity: 0,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
        });
        var pillarPlane1 = new THREE.Mesh(sharedUnitPlane, pillarMat);
        pillarPlane1.position.set(x, y + 6.5, z);
        var pillarPlane2 = new THREE.Mesh(sharedUnitPlane, pillarMat);
        pillarPlane2.position.set(x, y + 6.5, z);
        pillarPlane2.rotation.y = Math.PI * 0.5;

        var blastGrp = new THREE.Group();
        blastGrp.add(coreMesh, pillarPlane1, pillarPlane2);

        var burstFired = false;
        addTimedEffect(d, function (t) {
          if (t < 0.22) {
            var k = t / 0.22;
            coreMesh.scale.setScalar(r * 0.11 * (1 + k * 0.5));
            coreMat.opacity = 0.85 * k;
            pillarMat.opacity = 0;
          } else {
            if (!burstFired) {
              burstFired = true;
              spawnShockRing(x, y + 0.12, z, r * 1.45, cfg.colorSub, 0.85);
              spawnShockRing(x, y + 0.28, z, r * 1.25, cfg.colorMain, 1.05);
              burstParticles('blast', x, y + 0.6, z, cfg.rate * 1.25, 5.5, 18.0, {
                upBias: 6.0, gravity: -6.5, drag: 1.4, sizeMin: 0.6, sizeMax: 1.45, lifeMin: 0.6, lifeMax: 1.5, tile: 2
              });
              // なめらかに立ち昇る煙
              var sn = qCount(75);
              for (var s = 0; s < sn; s++) {
                var a = Math.random() * Math.PI * 2;
                var dd = rand(0, r * 0.55);
                darkPool.spawn({
                  x: x + Math.cos(a) * dd, y: y + rand(0.6, 2.2), z: z + Math.sin(a) * dd,
                  vx: rand(-1.4, 1.4), vy: rand(2.8, 6.2), vz: rand(-1.4, 1.4),
                  life: rand(1.1, 1.9), drag: 1.3,
                  size0: 2.2, size1: 4.2,
                  rgb0: [0.16, 0.10, 0.10], rgb1: [0.08, 0.07, 0.09],
                  alpha: 0.36, tile: 6, rotVel: rand(-1.5, 1.5)
                });
              }
            }
            var bt = (t - 0.22) / 0.78;
            // 小さく鋭い閃光核は早めに減衰させ、巨大な半透明球を出さない
            var coreFade = Math.max(0, 1 - bt * 2.2);
            coreMesh.scale.setScalar(r * 0.18 * (1 + bt * 0.8));
            coreMat.opacity = 0.9 * coreFade * coreFade;

            var pScaleX = r * (0.65 + 0.45 * bt);
            var pScaleY = 13 + bt * 6;
            pillarPlane1.scale.set(pScaleX, pScaleY, 1);
            pillarPlane2.scale.set(pScaleX, pScaleY, 1);
            pillarMat.opacity = 0.68 * (1 - bt);
          }
        }, blastGrp);
      }
    };

    // ---- 6. 自分中心の範囲魔法 fx.nova(elem, x, y, z, radius) ----
    fx.nova = function (elem, x, y, z, radius) {
      var cfg = getElemCfg(elem);
      var r = radius || cfg.defaultRadius || 8;
      var dur = cfg.dur || 1.75;

      if (elem === 'heal' || elem === 'buff') {
        // 補助魔法: 魔法陣なしの短い光と粒の螺旋
        spawnShockRing(x, y + 0.08, z, r * 1.1, cfg.colorMain, 0.7);
        var n = qCount(cfg.count);
        var rgb0 = hexToRgbArray(cfg.colorCore);
        var rgb1 = hexToRgbArray(cfg.colorMain);
        for (var i = 0; i < n; i++) {
          var a = (i / n) * Math.PI * 6;
          var rad = rand(0.45, r * 0.75);
          additivePool.spawn({
            x: x + Math.cos(a) * rad, y: y + rand(0.05, 0.4), z: z + Math.sin(a) * rad,
            vx: 0, vy: rand(1.8, 3.6), vz: 0,
            life: rand(0.75, dur), drag: 0.6,
            size0: 0.34, size1: 0.06,
            rgb0: rgb0, rgb1: rgb1, alpha: 0.9,
            tile: elem === 'buff' ? 7 : 0, swirl: 5.5, swirlX: x, swirlZ: z
          });
        }
        return;
      }

      // 聖なる光 / 浄化: 地面に大きな魔法陣 + 光の柱 + 輪 + 羽のような粒が昇る
      spawnMagicCircle(elem, x, y, z, r * 0.92, cfg.circleDur || 1.7);
      spawnShockRing(x, y + 0.1, z, r * 1.25, cfg.colorMain, 0.85);
      spawnShockRing(x, y + 0.1, z, r * 0.85, 0xffffff, 0.55);

      var novaGrp = new THREE.Group();
      var colMat = new THREE.MeshBasicMaterial({
        map: beamTex, color: cfg.colorMain, transparent: true, opacity: 0.65,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      });
      var colPlanes = [];
      for (var cp = 0; cp < 3; cp++) {
        var pl = new THREE.Mesh(sharedUnitPlane, colMat);
        pl.position.set(x, y + 7.5, z);
        pl.rotation.y = (cp * Math.PI) / 3;
        pl.scale.set(r * 0.95, 15, 1);
        novaGrp.add(pl);
        colPlanes.push(pl);
      }

      var haloMat = new THREE.MeshBasicMaterial({
        color: cfg.colorCore, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false
      });
      var haloMesh = new THREE.Mesh(sharedTorus, haloMat);
      haloMesh.rotation.x = Math.PI * 0.5;
      haloMesh.position.set(x, y + 0.4, z);
      haloMesh.scale.setScalar(r * 0.62);

      novaGrp.add(haloMesh);

      addTimedEffect(dur, function (t) {
        var fade = t < 0.15 ? t / 0.15 : (1 - t);
        colMat.opacity = 0.62 * clamp(fade, 0, 1);
        var sx = r * (0.82 + 0.42 * t);
        var sy = 14 + t * 6;
        for (var ci = 0; ci < colPlanes.length; ci++) {
          colPlanes[ci].scale.set(sx, sy, 1);
        }
        haloMesh.position.y = y + 0.4 + t * 7.5;
        haloMesh.rotation.z += 0.04;
        haloMat.opacity = 0.78 * clamp(fade, 0, 1);
      }, novaGrp);

      // 羽・光粒が螺旋を描きながら昇る
      var hn = qCount(cfg.count);
      var rgbH0 = hexToRgbArray(cfg.colorCore);
      var rgbH1 = hexToRgbArray(cfg.colorMain);
      for (var j = 0; j < hn; j++) {
        var ha = Math.random() * Math.PI * 2;
        var hdist = rand(0.4, r * 0.88);
        var feather = j % 3 === 0;
        additivePool.spawn({
          x: x + Math.cos(ha) * hdist,
          y: y + rand(0.1, 1.5),
          z: z + Math.sin(ha) * hdist,
          vx: Math.cos(ha) * 0.5, vy: rand(2.5, 6.2), vz: Math.sin(ha) * 0.5,
          life: rand(0.9, dur), drag: 0.8,
          size0: feather ? 0.55 : 0.36, size1: feather ? 0.25 : 0.06,
          rgb0: rgbH0, rgb1: rgbH1, alpha: 0.92,
          tile: feather ? 5 : 7, rotVel: rand(-4, 4),
          swirl: 2.2, swirlX: x, swirlZ: z
        });
      }
    };

    // ---- 7. 爆裂魔法の差し込み口 fx.explosion(x, y, z, radius, opts) ----
    fx.explosion = function (x, y, z, radius, opts) {
      opts = opts || {};
      if (typeof fx.explosionHook === 'function') {
        return fx.explosionHook(x, y, z, radius, opts);
      }

      // 仮の簡単な爆発 (地面の光の輪 + 火球 + 衝撃波の輪。約2秒)
      var r = radius || 10;
      var chant = Math.max(0, opts.chant || 0);
      var handle = { onPhase: null };

      var phase = chant > 0 ? 'chant' : 'blast';
      var timer = 0;
      var blastDone = false;

      function triggerBlast() {
        blastDone = true;
        if (typeof handle.onPhase === 'function') handle.onPhase('blast');
        fx.flash = CFG.explosion.flashPeak;
        spawnShockRing(x, y + 0.08, z, r * 1.45, 0xffffff, 0.9);
        spawnShockRing(x, y + 0.14, z, r * 1.9, 0xf97316, 1.25);
        spawnGroundDecal('scorch', x, y, z, r * 1.2, 2.1);

        var ballMat = new THREE.MeshBasicMaterial({
          color: 0xffedd5, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false
        });
        var ball = new THREE.Mesh(sharedCoreSphere, ballMat);
        ball.position.set(x, y + 1.1, z);
        addTimedEffect(0.75, function (bt) {
          var ease = 1 - Math.pow(1 - bt, 3);
          ball.scale.setScalar(r * (0.12 + 0.22 * ease));
          ballMat.opacity = 0.85 * (1 - bt) * (1 - bt);
        }, ball);

        burstParticles('blast', x, y + 1.0, z, 320, 6.0, 18.0, {
          upBias: 5.0, gravity: -6.0, drag: 1.3, sizeMin: 0.6, sizeMax: 1.6, lifeMin: 0.8, lifeMax: 1.8, tile: 2
        });
      }

      if (phase === 'blast') {
        triggerBlast();
      } else {
        // 仮の詠唱光の輪
        spawnShockRing(x, y + 0.06, z, r * 0.9, 0xf87171, chant);
      }

      var totalDur = chant + CFG.explosion.blastDuration;
      addTimedEffect(totalDur, function (t, dt) {
        timer += dt;
        if (!blastDone && timer >= chant) {
          triggerBlast();
        }
        if (timer < chant && chant > 0) {
          fx.screen = Math.max(fx.screen, (timer / chant) * CFG.explosion.screenDarkMax);
        } else {
          var bt = clamp((timer - chant) / CFG.explosion.blastDuration, 0, 1);
          fx.screen = Math.max(0, CFG.explosion.screenDarkMax * (1 - bt * 1.25));
        }
        if (t >= 0.999 && typeof handle.onPhase === 'function') {
          handle.onPhase('end');
          handle.onPhase = null;
        }
      });

      return handle;
    };

    // ---- 8. 毎フレーム更新 fx.update(dt) ----
    fx.update = function (dt) {
      if (!(dt > 0)) return;
      fx.screen = 0;   // 暗さは、動いている爆裂がそのフレームごとに入れ直す
      // 大きな dt (0.1超) でも破綻しないよう最大 0.05 秒単位に分割して進める
      var rem = Math.min(dt, 0.5);
      while (rem > 0) {
        var step = Math.min(rem, CFG.maxDt);
        rem -= step;

        for (var p = 0; p < projectiles.length; p++) {
          updateProjectile(projectiles[p], step);
        }

        for (var i = effects.length - 1; i >= 0; i--) {
          var eff = effects[i];
          eff.age += step;
          var t = clamp(eff.age / eff.dur, 0, 1);
          eff.onUpdate(t, step);
          if (eff.age >= eff.dur) {
            if (eff.group) {
              parentGroup.remove(eff.group);
              disposeObject(eff.group);
            }
            effects.splice(i, 1);
          }
        }

        for (var e = fx._ext.length - 1; e >= 0; e--) {
          var ex = fx._ext[e];
          if (!ex.step(step)) { ex.dispose(); fx._ext.splice(e, 1); }
        }

        additivePool.update(step);
        darkPool.update(step);
        fx.flash = Math.max(0, fx.flash - step * 2.6);
      }
    };

    // ---- 9. 全消去 fx.clear() ----
    fx.clear = function () {
      for (var i = 0; i < effects.length; i++) {
        if (effects[i].group) {
          parentGroup.remove(effects[i].group);
          disposeObject(effects[i].group);
        }
      }
      effects.length = 0;

      for (var j = 0; j < projectiles.length; j++) {
        parentGroup.remove(projectiles[j].group);
        disposeObject(projectiles[j].group);
      }
      projectiles.length = 0;

      for (var k = 0; k < fx._ext.length; k++) fx._ext[k].dispose();
      fx._ext.length = 0;

      additivePool.clear();
      darkPool.clear();
      fx.screen = 0;
      fx.flash = 0;
    };

    // 完全破棄用
    fx.dispose = function () {
      fx.clear();
      additivePool.dispose();
      darkPool.dispose();
      atlasTex.dispose();
      ringTex.dispose();
      decalScorchTex.dispose();
      decalFrostTex.dispose();
      beamTex.dispose();
      for (var k in circleTexCache) {
        if (Object.prototype.hasOwnProperty.call(circleTexCache, k)) {
          circleTexCache[k].dispose();
        }
      }
      sharedUnitPlane.dispose();
      sharedCoreSphere.dispose();
      sharedTorus.dispose();
      sharedCone.dispose();
      sharedCylinder.dispose();
    };

    return fx;
  }

  global.MAGICFX = {
    CFG: CFG,
    create: create
  };
})(typeof window !== 'undefined' ? window : globalThis);
// ==== MAGICFX 終了 ====
