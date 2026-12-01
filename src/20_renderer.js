/* ==== 20_renderer.js ====
 * 異世界単体版：WebGLRenderer 管理
 */
(function (S) {
  const G = S.gfx = {
    renderer: null,
    camera: null,
    quality: 'high',
    fxGroup: null
  };

  G.init = function (opts) {
    opts = opts || {};
    G.headless = !!opts.headless;
    G.camera = new THREE.PerspectiveCamera(75, opts.aspect || 16 / 9, 0.1, 1000);
    if (G.headless) {
      G.renderer = { setSize() {}, setPixelRatio() {}, render() {}, info: { programs: [] } };
      return;
    }
    G.renderer = new THREE.WebGLRenderer({ canvas: opts.canvas, antialias: true, powerPreference: 'high-performance' });
    G.renderer.outputEncoding = THREE.sRGBEncoding;
    G.setQuality(G.quality);
  };

  G.setQuality = function (q) {
    G.quality = q === 'low' ? 'low' : q === 'mid' ? 'mid' : 'high';
    if (!G.renderer || G.headless) return;
    const dpr = window.devicePixelRatio || 1;
    const pr = G.quality === 'low' ? Math.min(dpr, 1) : G.quality === 'mid' ? Math.min(dpr, 1.5) : Math.min(dpr, 2);
    G.renderer.setPixelRatio(pr);
  };

  G.resize = function (w, h) {
    if (G.camera) {
      G.camera.aspect = w / Math.max(1, h);
      G.camera.updateProjectionMatrix();
    }
    if (G.renderer && G.renderer.setSize) G.renderer.setSize(w, h, false);
  };

  G.forceChunks = function () {};
  G.updatePOIs = function () {};
  G.render = function () {};
})(SKY);
