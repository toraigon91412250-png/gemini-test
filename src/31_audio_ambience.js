/* ==== 31_audio_ambience.js ====
 * 音の連続音と生成BGM：エンジン回転（出力・負荷・損傷）／風切り（速度・高度）／天候音（雨・砂嵐・吹雪・灰嵐・毒霧）／
 * 地域ごとの環境音と単発音／船体のきしみ／建物内の残響・こもり／敵の予告音（ためる→攻撃）／地域と昼夜で変わる生成BGM。
 * すべて Web Audio の合成（音声ファイルなし）。30_audio.js の A.init が S.audioAmb.build(A) を呼び、毎フレーム A.update が
 * S.audioAmb.update(p) を呼ぶ。時間はすべて AudioContext.currentTime 基準なので、フレームレートが変わっても同じ音になる。
 * 状態は S.state / S.game.rt / S.main.mode を読み取り専用で参照する（書き換えない）。
 */
(function (S) {
  const A = S.audio;
  if (!A) return;
  const AM = S.audioAmb = {
    ready: false, live: [], c: null,
    stats: { created: 0, live: 0, peakLive: 0, nan: 0, events: 0, creaks: 0, plucks: 0, chords: 0, telegraphs: 0, updates: 0 },
    eng: {}, mus: { region: null, deg: 0, chordNext: 0, noteNext: 0 }, ev: { next: 0 }, cr: { next: 0 }, tele: { on: false, id: null },
    indoorK: 0, rpm: 0, t0: undefined
  };
  const num = (v, d) => (typeof v === 'number' && isFinite(v)) ? v : (d || 0);
  const clamp = (v, a, b) => { v = num(v, a); return v < a ? a : v > b ? b : v; };
  const lerp = (a, b, k) => a + (b - a) * k;

  // ---- 乱数（系統ごとに分ける。呼ぶ頻度が変わっても同じ並びになる）----
  function rng(seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  AM.seed = function (s) { s = s === undefined ? 12345 : s; AM.R = { ev: rng(s + 1), cr: rng(s + 2), mus: rng(s + 3), fx: rng(s + 4) }; };
  AM.seed();

  // ---- 安全な AudioParam 操作（NaN を渡すとブラウザが例外を出すので止める）----
  function P(param, v, t, tc) {
    if (typeof v !== 'number' || !isFinite(v)) { AM.stats.nan++; return; }
    param.setTargetAtTime(v, t, tc || 0.2);
  }
  AM.P = P;
  // ---- 一時ノードの管理（終わったら数えから外す。数が増え続けないことをテストで確かめる）----
  function mk(node, end) { AM.live.push({ n: node, end }); AM.stats.created++; return node; }
  function prune(t) {
    const L = AM.live; let j = 0;
    for (let i = 0; i < L.length; i++) { if (L[i].end + 0.1 >= t) L[j++] = L[i]; }
    L.length = j; AM.stats.live = j; if (j > AM.stats.peakLive) AM.stats.peakLive = j;
  }
  function osc(type, f, t0, t1) { const o = A.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(Math.max(1, f), t0); o.start(t0); o.stop(t1); return mk(o, t1); }
  function gainN(end) { return mk(A.ctx.createGain(), end); }
  function filt(type, f, q, end) { const b = mk(A.ctx.createBiquadFilter(), end); b.type = type; b.frequency.value = f; b.Q.value = q || 1; return b; }
  function nsrc(buf, t0, t1) { const s = A.ctx.createBufferSource(); s.buffer = buf || A.pink; s.start(t0, AM.R.fx() * 1.5); s.stop(t1); return mk(s, t1); }
  function envOn(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function sink(node, dest, pan, end) {
    if (pan !== undefined && A.ctx.createStereoPanner) { const p = mk(A.ctx.createStereoPanner(), end); p.pan.value = clamp(pan, -1, 1); node.connect(p); p.connect(dest); }
    else node.connect(dest);
  }

  // ====== 地域の環境音テーブル ======
  // bf/bq/bg: 常時の帯域ノイズ（周波数・Q・音量）  df/dg: 低いうなり  ev: 単発音の頻度（回/秒）  lap: 波打つ強さ
  const REG = {
    plains: { bf: 380, bq: 0.5, bg: 0.035, df: 55, dg: 0.004, lap: 0.3, ev: { gust: 0.07, creakFar: 0.04, tumble: 0.03 } },
    city: { bf: 260, bq: 0.9, bg: 0.03, df: 50, dg: 0.012, lap: 0.2, ev: { clank: 0.09, drip: 0.12, groan: 0.04, gust: 0.03 } },
    desert: { bf: 900, bq: 0.45, bg: 0.05, df: 48, dg: 0.003, lap: 0.5, ev: { gust: 0.1, tumble: 0.05, groan: 0.01 } },
    drowned: { bf: 320, bq: 0.6, bg: 0.05, df: 0, dg: 0, lap: 0.8, ev: { drip: 0.18, bell: 0.035, creakFar: 0.06 } },
    marsh: { bf: 220, bq: 1.2, bg: 0.03, df: 46, dg: 0.01, lap: 0.4, ev: { bubble: 0.35, insect: 0.1, drip: 0.06 } },
    snow: { bf: 700, bq: 0.4, bg: 0.045, df: 0, dg: 0, lap: 0.5, ev: { gust: 0.1, icecrack: 0.05, groan: 0.02 } },
    ash: { bf: 150, bq: 0.7, bg: 0.04, df: 40, dg: 0.014, lap: 0.2, ev: { ashfall: 0.12, groan: 0.03 } },
    far: { bf: 1100, bq: 2.5, bg: 0.012, df: 0, dg: 0, lap: 0.2, ev: { shimmer: 0.08, gust: 0.02, bell: 0.015 } },
    town: { bf: 450, bq: 0.5, bg: 0.025, df: 0, dg: 0, lap: 0.3, ev: { gust: 0.04, bell: 0.02 } },
    heaven: { bf: 900, bq: 1.5, bg: 0.015, df: 98, dg: 0.004, lap: 0.2, ev: { shimmer: 0.12, bell: 0.03 } }
  };
  AM.REG = REG;
  // ====== BGM の旋法 ======
  // root: 根音Hz  sc: 音階（半音）  shape: 和音の積み方（音階上の度数）  pool: 和音の根になる度数  gap: 旋律の平均間隔(秒)  filt: 音色の明るさ  pl: 旋律の波形  vol: 音量
  const MODES = {
    plains: { root: 146.8, sc: [0, 2, 3, 5, 7, 9, 10], shape: [0, 2, 4], pool: [0, 5, 3, 4], gap: 3.2, filt: 1100, pl: 'triangle', vol: 1 },
    city: { root: 110, sc: [0, 2, 3, 5, 7, 8, 10], shape: [0, 2, 4], pool: [0, 5, 3, 6], gap: 4.5, filt: 800, pl: 'sine', vol: 0.9 },
    desert: { root: 82.4, sc: [0, 1, 4, 5, 7, 8, 10], shape: [0, 3, 4], pool: [0, 1, 0, 4], gap: 3.8, filt: 1000, pl: 'sawtooth', vol: 0.85 },
    drowned: { root: 92.5, sc: [0, 2, 4, 6, 7, 9, 11], shape: [0, 2, 4], pool: [0, 1, 4, 0], gap: 5, filt: 900, pl: 'sine', vol: 0.95 },
    marsh: { root: 65.4, sc: [0, 1, 3, 6, 7, 8, 11], shape: [0, 2, 3], pool: [0, 1, 5, 0], gap: 5.5, filt: 650, pl: 'triangle', vol: 0.9 },
    snow: { root: 196, sc: [0, 2, 4, 7, 9], shape: [0, 2, 3], pool: [0, 2, 3, 1], gap: 4, filt: 1500, pl: 'sine', vol: 0.9 },
    ash: { root: 65.4, sc: [0, 5, 7], shape: [0, 1, 2], pool: [0, 1, 2], gap: 9, filt: 450, pl: 'sine', vol: 0.7 },
    far: { root: 146.8, sc: [0, 2, 4, 7, 9], shape: [0, 1, 3], pool: [0, 2, 1, 3], gap: 6, filt: 1300, pl: 'sine', vol: 0.9 },
    town: { root: 196, sc: [0, 2, 4, 7, 9], shape: [0, 2, 4], pool: [0, 3, 4, 2], gap: 3.5, filt: 1400, pl: 'triangle', vol: 1 },
    heaven: { root: 261.6, sc: [0, 2, 4, 6, 7, 9, 11], shape: [0, 2, 4], pool: [0, 4, 3, 1], gap: 2.8, filt: 2400, pl: 'triangle', vol: 1 }
  };
  AM.MODES = MODES;
  function degHz(m, d) { const n = m.sc.length, oct = Math.floor(d / n), i = ((d % n) + n) % n; return m.root * Math.pow(2, (m.sc[i] + 12 * oct) / 12); }
  AM.degHz = degHz;

  // ====== 常駐ノードの組み立て（A.init から1回）======
  AM.build = function (A_) {
    const c = A.ctx, e = AM.eng;
    // -- エンジン：のこぎり(基音) + 矩形(2倍音) + サイン(下の重み) + 排気ノイズ。ローターの羽ばたきは AM、損傷は音程のゆらぎ
    e.o1 = c.createOscillator(); e.o1.type = 'sawtooth'; e.o1.frequency.value = 40;
    e.o2 = c.createOscillator(); e.o2.type = 'square'; e.o2.frequency.value = 80;
    e.o3 = c.createOscillator(); e.o3.type = 'sine'; e.o3.frequency.value = 20;
    e.g1 = c.createGain(); e.g1.gain.value = 0.5; e.g2 = c.createGain(); e.g2.gain.value = 0.25; e.g3 = c.createGain(); e.g3.gain.value = 0.6;
    e.nz = A.loopNoise(A.pink); e.nzF = c.createBiquadFilter(); e.nzF.type = 'bandpass'; e.nzF.frequency.value = 300; e.nzF.Q.value = 0.8;
    e.nzG = c.createGain(); e.nzG.gain.value = 0.2;
    e.F = c.createBiquadFilter(); e.F.type = 'lowpass'; e.F.frequency.value = 300; e.F.Q.value = 1;
    e.chop = c.createGain(); e.chop.gain.value = 0.7;
    e.lfo = c.createOscillator(); e.lfo.frequency.value = 8; e.lfoG = c.createGain(); e.lfoG.gain.value = 0.25;
    e.wob = c.createOscillator(); e.wob.frequency.value = 3.1; e.wobG = c.createGain(); e.wobG.gain.value = 0;   // 損傷時の音程のふらつき（セント）
    e.sput = c.createGain(); e.sput.gain.value = 1;                                                               // 息継ぎ（燃料切れ間際・損傷）
    e.G = c.createGain(); e.G.gain.value = 0;
    e.o1.connect(e.g1); e.o2.connect(e.g2); e.o3.connect(e.g3);
    e.g1.connect(e.F); e.g2.connect(e.F); e.g3.connect(e.F);
    e.nz.connect(e.nzF); e.nzF.connect(e.nzG); e.nzG.connect(e.F);
    e.F.connect(e.chop); e.chop.connect(e.sput); e.sput.connect(e.G); e.G.connect(A.master); e.G.connect(A.revIn);
    e.lfo.connect(e.lfoG); e.lfoG.connect(e.chop.gain);
    e.wob.connect(e.wobG); e.wobG.connect(e.o1.detune); e.wobG.connect(e.o2.detune);
    [e.o1, e.o2, e.o3, e.lfo, e.wob].forEach(o => o.start());

    // -- 風：広帯域 + 速度で高くなる風切りの笛 + 突風のうねり
    const w = AM.wind = {};
    w.src = A.loopNoise(A.pink); w.F = c.createBiquadFilter(); w.F.type = 'bandpass'; w.F.frequency.value = 500; w.F.Q.value = 0.7;
    w.G = c.createGain(); w.G.gain.value = 0; w.src.connect(w.F); w.F.connect(w.G); w.G.connect(A.envIn);
    w.s2 = A.loopNoise(A.noise); w.F2 = c.createBiquadFilter(); w.F2.type = 'bandpass'; w.F2.frequency.value = 900; w.F2.Q.value = 12;
    w.G2 = c.createGain(); w.G2.gain.value = 0; w.s2.connect(w.F2); w.F2.connect(w.G2); w.G2.connect(A.envIn);
    w.gust = c.createOscillator(); w.gust.frequency.value = 0.13; w.gustG = c.createGain(); w.gustG.gain.value = 0.0;
    w.gust.connect(w.gustG); w.gustG.connect(w.G.gain); w.gust.start();

    // -- 天候音（常駐。音量だけ天候の強さで動かす）
    const wt = AM.wx = {};
    function bed(buf, type, f, q) { const s = A.loopNoise(buf), fl = c.createBiquadFilter(), g = c.createGain(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(A.envIn); return { s, f: fl, g }; }
    wt.rainHi = bed(A.noise, 'highpass', 2600, 0.5); wt.rainLo = bed(A.pink, 'bandpass', 380, 0.7);
    wt.sand = bed(A.pink, 'bandpass', 1300, 0.6); wt.sandLfo = c.createOscillator(); wt.sandLfo.frequency.value = 0.27; wt.sandLfoG = c.createGain(); wt.sandLfoG.gain.value = 0; wt.sandLfo.connect(wt.sandLfoG); wt.sandLfoG.connect(wt.sand.g.gain); wt.sandLfo.start();
    wt.snow = bed(A.pink, 'lowpass', 600, 0.5); wt.howl = bed(A.noise, 'bandpass', 450, 9);
    wt.howlLfo = c.createOscillator(); wt.howlLfo.frequency.value = 0.12; wt.howlLfoG = c.createGain(); wt.howlLfoG.gain.value = 180; wt.howlLfo.connect(wt.howlLfoG); wt.howlLfoG.connect(wt.howl.f.frequency); wt.howlLfo.start();
    wt.ash = bed(A.pink, 'lowpass', 220, 0.6); wt.ashHi = bed(A.noise, 'highpass', 5200, 0.4);
    wt.tox = c.createOscillator(); wt.tox.type = 'sine'; wt.tox.frequency.value = 52; wt.tox2 = c.createOscillator(); wt.tox2.type = 'sine'; wt.tox2.frequency.value = 54.6;
    wt.toxG = c.createGain(); wt.toxG.gain.value = 0; wt.tox.connect(wt.toxG); wt.tox2.connect(wt.toxG); wt.toxG.connect(A.envIn); wt.tox.start(); wt.tox2.start();

    // -- 地域の床（常時の帯域ノイズ + うなり）
    const rg = AM.reg = {};
    rg.b = bed(A.pink, 'bandpass', 400, 0.6); rg.mod = c.createOscillator(); rg.mod.frequency.value = 0.17; rg.modG = c.createGain(); rg.modG.gain.value = 0; rg.mod.connect(rg.modG); rg.modG.connect(rg.b.g.gain); rg.mod.start();
    rg.d1 = c.createOscillator(); rg.d1.type = 'sine'; rg.d1.frequency.value = 50; rg.d2 = c.createOscillator(); rg.d2.type = 'triangle'; rg.d2.frequency.value = 50.3;
    rg.dG = c.createGain(); rg.dG.gain.value = 0; rg.d1.connect(rg.dG); rg.d2.connect(rg.dG); rg.dG.connect(A.envIn); rg.d1.start(); rg.d2.start();

    // -- 敵の予告音（1本を使い回す）：低い唸り＋ざらつき。ためるほど高く・荒く・大きくなる
    const tl = AM.tl = {};
    tl.o1 = c.createOscillator(); tl.o1.type = 'sawtooth'; tl.o1.frequency.value = 70; tl.o2 = c.createOscillator(); tl.o2.type = 'sine'; tl.o2.frequency.value = 300;
    tl.g1 = c.createGain(); tl.g1.gain.value = 0; tl.g2 = c.createGain(); tl.g2.gain.value = 0;
    tl.n = A.loopNoise(A.noise); tl.nF = c.createBiquadFilter(); tl.nF.type = 'bandpass'; tl.nF.frequency.value = 1800; tl.nF.Q.value = 2; tl.nG = c.createGain(); tl.nG.gain.value = 0;
    tl.F = c.createBiquadFilter(); tl.F.type = 'lowpass'; tl.F.frequency.value = 400; tl.am = c.createGain(); tl.am.gain.value = 0.7;
    tl.lfo = c.createOscillator(); tl.lfo.frequency.value = 12; tl.lfoG = c.createGain(); tl.lfoG.gain.value = 0.3; tl.lfo.connect(tl.lfoG); tl.lfoG.connect(tl.am.gain);
    tl.G = c.createGain(); tl.G.gain.value = 0; tl.pan = c.createStereoPanner ? c.createStereoPanner() : null;
    tl.o1.connect(tl.g1); tl.o2.connect(tl.g2); tl.g1.connect(tl.F); tl.g2.connect(tl.F); tl.n.connect(tl.nF); tl.nF.connect(tl.nG); tl.nG.connect(tl.F);
    tl.F.connect(tl.am); tl.am.connect(tl.G);
    if (tl.pan) { tl.G.connect(tl.pan); tl.pan.connect(A.master); tl.pan.connect(A.revIn); } else { tl.G.connect(A.master); tl.G.connect(A.revIn); }
    tl.o1.start(); tl.o2.start(); tl.lfo.start();

    // -- BGM：和音のパッド（3音×わずかにずらした2本）＋旋律（単発）
    A.musicF = c.createBiquadFilter(); A.musicF.type = 'lowpass'; A.musicF.frequency.value = 900;
    A.musicG = c.createGain(); A.musicG.gain.value = 0; A.musicF.connect(A.musicG); A.musicG.connect(A.master);
    A.musicSend = c.createGain(); A.musicSend.gain.value = 0.45; A.musicG.connect(A.musicSend); A.musicSend.connect(A.revIn);
    AM.pad = [];
    for (let i = 0; i < 6; i++) {
      const o = c.createOscillator(); o.type = i < 2 ? 'triangle' : (i < 4 ? 'sine' : 'triangle'); o.frequency.value = 220; o.detune.value = (i % 2 ? 1 : -1) * 5;
      const g = c.createGain(); g.gain.value = 0; o.connect(g); g.connect(A.musicF); o.start(); AM.pad.push({ o, g });
    }
    AM.ready = true;
  };

  // ====== 状態の読み取り（読み取り専用）======
  function nightAmount(h) {
    h = num(h, 12);
    if (h >= 20.5 || h < 4.5) return 1;
    if (h >= 6.5 && h < 18.5) return 0;
    if (h >= 18.5) return (h - 18.5) / 2;
    return 1 - (h - 4.5) / 2;
  }
  AM.nightAmount = nightAmount;
  const cbuf = [];
  function roofOver(x, y, z) {
    if (!S.collidersNear) return false;
    cbuf.length = 0;
    const r = S.collidersNear(x, z, cbuf) || cbuf;
    for (let i = 0; i < r.length; i++) {
      const b = r[i]; if (!b || b.t !== 'box') continue;
      const dx = x - b.x, dz = z - b.z, lx = dx * b.cs - dz * b.sn, lz = dx * b.sn + dz * b.cs;
      if (Math.abs(lx) < b.hw && Math.abs(lz) < b.hd && b.y0 > y + 1.6 && b.y0 < y + 14) return true;
    }
    return false;
  }
  AM.roofOver = roofOver;

  AM.read = function (p, t, dt) {
    const st = S.state, G = S.game, rt = G && G.rt, M = S.main, c = AM.c = AM.c || {};
    const iso = !!(M && M.mode === 'isekai');
    c.iso = iso;
    c.windIn = clamp(p.wind, 0, 1.5); c.rainIn = clamp(p.rain, 0, 1);
    c.engOn = !!(p.engine && p.engine.on); c.thr = clamp(p.engine && p.engine.throttle, 0, 1);
    c.musicK = p.musicK === undefined ? 1 : clamp(p.musicK, 0, 1);
    const pl = st && st.player, sh = st && st.ship;
    c.pilot = !!(pl && pl.mode === 'pilot' && !iso);
    c.hour = st ? num(st.hour, 12) : 12; c.night = nightAmount(c.hour);
    // 船
    let dmg = 0, fuelLow = 0;
    if (sh && S.hullMax) { const hm = Math.max(1, num(S.hullMax(st), 100)); dmg = clamp(1 - num(sh.hull, hm) / hm, 0, 1); }
    if (sh && S.tankCap) { const cap = Math.max(1, num(S.tankCap(st), 100)); fuelLow = sh.fuel <= 0 ? 1 : clamp(1 - num(sh.fuel, cap) / (cap * 0.12), 0, 1); }
    c.dmg = dmg; c.fuelLow = fuelLow;
    c.speed = rt && !iso ? Math.abs(num(rt.speed)) : 0; c.vy = rt && !iso ? num(rt.vyShip) : 0; c.turn = rt && !iso ? Math.abs(num(rt.turnRate)) : 0;
    c.flying = !!(sh && !sh.landed) && !iso;
    // 高度
    c.agl = 0;
    if (G && G.cam) c.agl = 0;
    // 天候
    c.wx = 'clear'; c.wk = 0;
    if (rt && rt.weather && !iso) { c.wx = rt.weather.cur; c.wk = clamp(rt.weather.k, 0, 1); }
    // 地域
    let id = 'plains', w = null;
    if (iso) { const ik = S.isekai; id = ik && ik.rt && ik.rt.area === 'heaven' ? 'heaven' : 'town'; }
    else if (rt && rt.env && rt.env.region) { id = rt.env.region.id; w = rt.env.w || null; }
    else if (st && pl && S.regionAt) { try { id = S.regionAt(pl.x, pl.z).id; } catch (e) { /* ignore */ } }
    c.region = REG[id] ? id : 'plains'; c.w = w;
    // 建物の中：0.2秒ごとに頭上の屋根を調べて、なめらかに寄せる
    if (!iso && pl && pl.mode === 'foot') {
      if (AM.roofT === undefined || t - AM.roofT >= 0.2 || t < AM.roofT) { AM.roofT = t; try { AM.roof = roofOver(pl.x, pl.y, pl.z) ? 1 : 0; } catch (e) { AM.roof = 0; } }
    } else AM.roof = 0;
    if (AM.forceIndoor !== undefined) AM.roof = AM.forceIndoor;
    return c;
  };

  // ====== 各部の更新 ======
  function engineUpdate(c, t, dt) {
    const e = AM.eng, S_ = AM;
    // 回転数：目標へ慣性つきで近づく（上がりは速め、下がりは遅め）。時間基準なのでFPSに依らない
    const load = clamp(c.thr * 0.55 + Math.max(0, c.vy) / 8 * 0.3 + (c.wk > 0 && (c.wx === 'sandstorm' || c.wx === 'snow' || c.wx === 'ashstorm') ? c.wk * 0.2 : 0), 0, 1);
    const target = c.engOn ? clamp(0.12 + c.thr * 0.7 + load * 0.18, 0, 1) : 0;
    const tau = target > S_.rpm ? 0.7 : 1.4;
    S_.rpm += (target - S_.rpm) * (1 - Math.exp(-dt / tau));
    S_.load = load;
    const r = S_.rpm, on = r > 0.02;
    const dm = c.dmg, f = 34 + r * 62;
    P(e.o1.frequency, f, t, 0.12); P(e.o2.frequency, f * 2.01, t, 0.12); P(e.o3.frequency, f * 0.5, t, 0.12);
    P(e.F.frequency, 180 + r * 800 + load * 600 * r, t, 0.15); P(e.F.Q, 1 + load * 3 + dm * 2, t, 0.2);
    P(e.g2.gain, 0.2 + load * 0.35, t, 0.2); P(e.nzG.gain, 0.12 + load * 0.5 + dm * 0.3, t, 0.2);
    P(e.nzF.frequency, 250 + r * 1200, t, 0.2);
    P(e.lfo.frequency, 4 + r * 20, t, 0.15); P(e.lfoG.gain, 0.2 + dm * 0.3, t, 0.3);
    P(e.wobG.gain, dm * dm * 70 + c.fuelLow * 40, t, 0.4); P(e.wob.frequency, 2.5 + dm * 4, t, 0.4);
    P(e.G.gain, on ? (0.04 + r * 0.08 + load * 0.03) : 0, t, on ? 0.2 : 0.5);
    // 息継ぎ：損傷が大きい／燃料が尽きかけで、ときどき一瞬音が落ちる。次の時刻から指数分布で決める
    const sr = (dm > 0.45 ? (dm - 0.45) * 1.6 : 0) + c.fuelLow * 0.6;
    if (on && sr > 0) {
      const sp = AM.sp = AM.sp || { next: 0 };
      if (sp.next < t - 1) sp.next = t + 0.5;
      while (sp.next < t + 0.15) {
        const ts = Math.max(sp.next, t);
        e.sput.gain.setValueAtTime(1, ts); e.sput.gain.linearRampToValueAtTime(0.08, ts + 0.03); e.sput.gain.linearRampToValueAtTime(1, ts + 0.14);
        AM.stats.events++; AM.stats.sputters = (AM.stats.sputters || 0) + 1;
        sp.next += -Math.log(1 - AM.R.ev()) / sr + 0.2;
      }
    }
  }
  function windUpdate(c, t, dt) {
    const w = AM.wind, spd = clamp(c.speed / 70, 0, 1), alt = clamp(c.agl / 1500, 0, 1);
    const ww = c.windIn;
    P(w.G.gain, 0.02 + ww * 0.15, t, 0.4); P(w.F.frequency, 300 + ww * 650 + alt * 200, t, 0.5);
    // 風切りの笛：速いほど高く・大きく。低速ではほぼ無音
    const whistle = spd * spd * (c.flying ? 1 : 0);
    P(w.G2.gain, whistle * 0.05, t, 0.25); P(w.F2.frequency, 700 + spd * 1900 + alt * 300, t, 0.25); P(w.F2.Q, 8 + spd * 10, t, 0.3);
    P(w.gustG.gain, 0.02 + ww * 0.05, t, 0.5);
  }
  function weatherUpdate(c, t, dt) {
    const wt = AM.wx, k = c.wk, ww = 0.7 + 0.3 * Math.min(1, c.windIn);
    let rain = c.wx === 'rain' ? k : 0; if (c.iso) rain = 0; rain = Math.max(rain, c.rainIn * (c.wx === 'rain' ? 0 : (c.wk > 0 ? 0 : 1)));
    const sand = c.wx === 'sandstorm' ? k : 0, snow = c.wx === 'snow' ? k : 0, ash = c.wx === 'ashstorm' ? k : 0, tox = c.wx === 'toxicfog' ? k : 0;
    P(wt.rainHi.g.gain, rain * 0.08, t, 0.5); P(wt.rainLo.g.gain, rain * 0.05, t, 0.5);
    P(wt.sand.g.gain, sand * 0.12 * ww, t, 0.6); P(wt.sandLfoG.gain, sand * 0.05, t, 0.6); P(wt.sand.f.frequency, 1000 + c.windIn * 700, t, 0.5);
    P(wt.snow.g.gain, snow * 0.09 * ww, t, 0.6); P(wt.howl.g.gain, snow * 0.05 * ww, t, 0.6);
    P(wt.ash.g.gain, ash * 0.07, t, 0.6); P(wt.ashHi.g.gain, ash * 0.006, t, 0.6);
    P(wt.toxG.gain, tox * 0.03, t, 0.8);
    AM.wxLevels = { rain, sand, snow, ash, tox };
  }
  function regionUpdate(c, t, dt) {
    const ids = Object.keys(REG), rg = AM.reg;
    const wts = {};
    if (c.w && S.REGIONS && c.w.length === S.REGIONS.length) { for (let i = 0; i < S.REGIONS.length; i++) if (c.w[i] > 0 && REG[S.REGIONS[i].id]) wts[S.REGIONS[i].id] = c.w[i]; }
    let sw = 0; for (const k in wts) sw += wts[k];
    if (!(sw > 0)) { for (const k in wts) delete wts[k]; wts[c.region] = 1; sw = 1; }
    let bf = 0, bq = 0, bg = 0, dgS = 0, dfS = 0, lap = 0;
    for (const k in wts) { const r = REG[k], q = wts[k] / sw; bf += r.bf * q; bq += r.bq * q; bg += r.bg * q; dgS += r.dg * q; dfS += r.dg * q * r.df; lap += r.lap * q; }
    const night = c.night, nightK = 1 + night * 0.25;
    P(rg.b.f.frequency, bf * (1 - night * 0.2), t, 0.6); P(rg.b.f.Q, bq, t, 0.6); P(rg.b.g.gain, bg * nightK, t, 0.8); P(rg.modG.gain, bg * lap * 0.6, t, 0.8);
    P(rg.d1.frequency, dgS > 0 ? dfS / dgS : 50, t, 0.8); P(rg.d2.frequency, (dgS > 0 ? dfS / dgS : 50) * 1.006, t, 0.8); P(rg.dG.gain, dgS * (1 + night * 0.6), t, 0.8);
  }
  function indoorUpdate(c, t, dt) {
    AM.indoorK += (AM.roof - AM.indoorK) * (1 - Math.exp(-dt / 0.35));
    const k = AM.indoorK;
    P(A.envIn.frequency, 16000 * Math.pow(1100 / 16000, k), t, 0.1); P(A.envG.gain, 1 - 0.4 * k, t, 0.1);
    P(A.revIn.gain, 0.06 + 0.5 * k, t, 0.2);
  }
  function telegraphUpdate(c, t, dt) {
    const tl = AM.tl, st = S.state, rt = S.game && S.game.rt, pl = st && st.player;
    let best = null, bs = 0;
    if (rt && rt.enemies && pl && !c.iso) {
      for (const [, en] of rt.enemies) {
        if (!en || en.dead || !(en.wind > 0) || !(en.windMax > 0)) continue;
        const d = Math.hypot(num(en.x) - num(pl.x), num(en.z) - num(pl.z));
        if (d > 70) continue;
        const wk = clamp(1 - en.wind / en.windMax, 0, 1), sc = (0.3 + wk) / (1 + d / 18);
        if (sc > bs) { bs = sc; best = { en, wk, d }; }
      }
    }
    if (!best) {
      if (AM.tele.on) { AM.tele.on = false; AM.tele.id = null; }
      P(tl.G.gain, 0, t, 0.04); AM.telK = 0;
      return;
    }
    const en = best.en, wk = best.wk, d = best.d, ty = en.type;
    if (!AM.tele.on || AM.tele.id !== en.id) { AM.tele.on = true; AM.tele.id = en.id; AM.stats.telegraphs++; }
    const prox = clamp(1 - d / 60, 0.15, 1), amp = Math.pow(wk, 0.7) * prox;
    let f1 = 70 + wk * 55, f2 = 300, g1 = 0.7, g2 = 0, gn = 0.2, ff = 300 + wk * 700, lf = 14 + wk * 20;
    if (ty === 'beetle') { f1 = 110 + wk * 140; gn = 0.9; ff = 700 + wk * 1500; lf = 22 + wk * 40; g1 = 0.4; }
    else if (ty === 'drone') { g1 = 0; g2 = 0.6; gn = 0.05; f2 = 380 + wk * wk * 1500; ff = 3000; lf = 6 + wk * 20; }
    P(tl.o1.frequency, f1, t, 0.04); P(tl.o2.frequency, f2, t, 0.04); P(tl.g1.gain, g1, t, 0.05); P(tl.g2.gain, g2, t, 0.05); P(tl.nG.gain, gn, t, 0.05);
    P(tl.F.frequency, ff, t, 0.05); P(tl.lfo.frequency, lf, t, 0.05);
    P(tl.G.gain, amp * 0.16, t, 0.05); AM.telK = amp;
    // 位置：敵の向きを左右に振る（プレイヤーの向き yaw から。符号は未確認）
    if (tl.pan) {
      const yaw = num(pl.yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw), dx = num(en.x) - num(pl.x), dz = num(en.z) - num(pl.z), l = Math.hypot(dx, dz) || 1;
      P(tl.pan.pan, clamp((dx * rx + dz * rz) / l, -1, 1), t, 0.05);
    }
  }
  // ---- 単発の環境音 ----
  const EV = {
    gust(t, d, pan, v) { const s = nsrc(A.pink, t, t + 3.4), f = filt('bandpass', 450 + AM.R.ev() * 500, 0.7, t + 3.4), g = gainN(t + 3.4); f.frequency.setValueAtTime(f.frequency.value, t); f.frequency.linearRampToValueAtTime(f.frequency.value * 1.5, t + 2.2); envOn(g, t, 1.2, 0.07 * v, 2.2); s.connect(f); f.connect(g); sink(g, A.envIn, pan, t + 3.4); },
    clank(t, d, pan, v) { const g = gainN(t + 1.4), f0 = 280 + AM.R.ev() * 600; envOn(g, t, 0.004, 0.035 * v, 1.0); [1, 2.76, 5.4].forEach((m, i) => { const o = osc('sine', f0 * m, t, t + 1.3), gg = gainN(t + 1.4); gg.gain.value = 1 / (1 + i * 1.3); o.connect(gg); gg.connect(g); }); sink(g, A.envIn, pan, t + 1.4); },
    drip(t, d, pan, v) { const o = osc('sine', 1700 + AM.R.ev() * 600, t, t + 0.2), g = gainN(t + 0.2); o.frequency.exponentialRampToValueAtTime(650, t + 0.09); envOn(g, t, 0.003, 0.03 * v, 0.1); o.connect(g); sink(g, A.envIn, pan, t + 0.2); },
    groan(t, d, pan, v) { const o = osc('sawtooth', 60 + AM.R.ev() * 25, t, t + 3.2), f = filt('lowpass', 220, 2, t + 3.2), g = gainN(t + 3.2); o.frequency.exponentialRampToValueAtTime(40 + AM.R.ev() * 10, t + 2.8); envOn(g, t, 0.9, 0.03 * v, 2.2); o.connect(f); f.connect(g); sink(g, A.envIn, pan, t + 3.2); },
    creakFar(t, d, pan, v) { const f0 = 90 + AM.R.ev() * 60, o = osc('sawtooth', f0, t, t + 1.3), f = filt('bandpass', 380, 6, t + 1.3), g = gainN(t + 1.3); o.frequency.exponentialRampToValueAtTime(f0 * 0.75, t + 1.0); envOn(g, t, 0.25, 0.015 * v, 0.9); o.connect(f); f.connect(g); sink(g, A.envIn, pan, t + 1.3); },
    tumble(t, d, pan, v) { const s = nsrc(A.pink, t, t + 1.4), f = filt('lowpass', 600 + AM.R.ev() * 500, 0.8, t + 1.4), g = gainN(t + 1.4); envOn(g, t, 0.3, 0.05 * v, 1.0); s.connect(f); f.connect(g); sink(g, A.envIn, pan, t + 1.4); },
    bell(t, d, pan, v) { const f0 = (180 + AM.R.ev() * 80) * (d.region === 'far' || d.region === 'heaven' ? 2 : 1), g = gainN(t + 5), lp = filt('lowpass', 1800, 0.7, t + 5); envOn(g, t, 0.01, 0.04 * v, 4.5); [1, 2.4, 3.98].forEach((m, i) => { const o = osc('sine', f0 * m, t, t + 4.8), gg = gainN(t + 5); gg.gain.value = 1 / (1 + i * 1.8); o.connect(gg); gg.connect(g); }); g.connect(lp); sink(lp, A.envIn, pan, t + 5); },
    bubble(t, d, pan, v) { const n = 1 + Math.floor(AM.R.ev() * 3); for (let i = 0; i < n; i++) { const ts = t + i * 0.11, o = osc('sine', 170 + AM.R.ev() * 120, ts, ts + 0.12), g = gainN(ts + 0.12); o.frequency.exponentialRampToValueAtTime(520, ts + 0.07); envOn(g, ts, 0.005, 0.035 * v, 0.06); o.connect(g); sink(g, A.envIn, pan, ts + 0.12); } },
    insect(t, d, pan, v) { const f0 = 3500 + AM.R.ev() * 800, n = 6 + Math.floor(AM.R.ev() * 6); for (let i = 0; i < n; i++) { const ts = t + i * 0.05, o = osc('sine', f0, ts, ts + 0.04), g = gainN(ts + 0.04); envOn(g, ts, 0.004, 0.012 * v, 0.03); o.connect(g); sink(g, A.envIn, pan, ts + 0.04); } },
    icecrack(t, d, pan, v) { const s = nsrc(A.noise, t, t + 0.15), f = filt('highpass', 3200, 1, t + 0.15), g = gainN(t + 0.15), o = osc('sine', 95, t, t + 0.4), og = gainN(t + 0.4); envOn(g, t, 0.002, 0.04 * v, 0.07); s.connect(f); f.connect(g); sink(g, A.envIn, pan, t + 0.15); o.frequency.exponentialRampToValueAtTime(40, t + 0.3); envOn(og, t, 0.005, 0.05 * v, 0.3); o.connect(og); sink(og, A.envIn, pan, t + 0.4); },
    ashfall(t, d, pan, v) { const s = nsrc(A.pink, t, t + 2.2), f = filt('lowpass', 420, 0.7, t + 2.2), g = gainN(t + 2.2); envOn(g, t, 0.7, 0.04 * v, 1.4); s.connect(f); f.connect(g); sink(g, A.envIn, pan, t + 2.2); },
    shimmer(t, d, pan, v) { const f0 = 1100 + AM.R.ev() * 1300, g = gainN(t + 5); envOn(g, t, 1.6, 0.018 * v, 3.2); [1, 1.5, 2.003].forEach((m, i) => { const o = osc('sine', f0 * m, t, t + 4.9), gg = gainN(t + 5); gg.gain.value = 1 / (1 + i); o.connect(gg); gg.connect(g); }); sink(g, A.envIn, pan, t + 5); }
  };
  AM.EV = EV;
  function eventsUpdate(c, t, dt) {
    const E = AM.ev; let cand = REG[c.region].ev, R = 0;
    const mult = k => (k === 'insect' || k === 'bubble') ? 1 + c.night * 2 : (k === 'bell' ? 1 - c.night * 0.4 : 1);
    for (const k in cand) R += cand[k] * mult(k);
    if (!(R > 0)) return;
    if (E.next < t - 1) E.next = t + 0.5 + AM.R.ev() * 1.5;
    let guard = 0;
    while (E.next < t + 0.3 && guard++ < 8) {
      let u = AM.R.ev() * R, pick = null;
      for (const k in cand) { u -= cand[k] * mult(k); if (u <= 0) { pick = k; break; } }
      pick = pick || Object.keys(cand)[0];
      const ts = Math.max(E.next, t), pan = AM.R.ev() * 1.6 - 0.8;
      EV[pick](ts, c, pan, 0.6 + AM.R.ev() * 0.6);
      AM.stats.events++; AM.lastEvent = pick;
      E.next += -Math.log(1 - AM.R.ev()) / R + 0.6;
    }
  }
  // ---- 船体のきしみ：速度・旋回・天候・損傷でふえる ----
  function creakUpdate(c, t, dt) {
    const Cr = AM.cr;
    if (c.iso || !c.pilot) { AM.stress = 0; return; }
    const hullWx = (c.wx === 'sandstorm' ? 0.5 : c.wx === 'ashstorm' ? 0.45 : c.wx === 'snow' ? 0.35 : 0) * c.wk;
    const stress = clamp(c.speed / 90 * 0.5 + c.turn * 0.8 + hullWx + c.dmg * 0.5 + (c.flying ? 0.05 : 0) + c.windIn * 0.1, 0, 1.5);
    AM.stress = stress;
    const R = 0.04 + stress * 0.7 + c.dmg * 0.25;
    if (Cr.next < t - 1) Cr.next = t + 1 + AM.R.cr() * 2;
    let guard = 0;
    while (Cr.next < t + 0.3 && guard++ < 6) {
      const ts = Math.max(Cr.next, t), pan = AM.R.cr() * 0.8 - 0.4, v = clamp(0.35 + stress * 0.8, 0.2, 1.2);
      const f0 = 75 + AM.R.cr() * 70 + stress * 30, dur = 0.35 + AM.R.cr() * 0.7, end = ts + dur + 0.1;
      const o = osc('sawtooth', f0, ts, end), f = filt('bandpass', 350 + AM.R.cr() * 400 + stress * 300, 6, end), g = gainN(end);
      o.frequency.exponentialRampToValueAtTime(f0 * (0.7 + AM.R.cr() * 0.3), ts + dur);
      envOn(g, ts, dur * 0.35, 0.02 * v, dur * 0.65); o.connect(f); f.connect(g);
      const o2 = osc('triangle', f0 * 2.97, ts, end), g2 = gainN(end); envOn(g2, ts, dur * 0.4, 0.006 * v, dur * 0.6); o2.connect(g2);
      const out = gainN(end); g.connect(out); g2.connect(out); sink(out, A.master, pan, end); out.connect(A.revIn);
      AM.stats.creaks++;
      Cr.next += -Math.log(1 - AM.R.cr()) / R + 0.25;
    }
  }
  // ---- BGM ----
  function musicRegion(c) {
    const M = AM.mus; let want = c.region;
    if (c.w && S.REGIONS && c.w.length === S.REGIONS.length && M.region && !c.iso) {
      let bi = 0; for (let i = 1; i < c.w.length; i++) if (c.w[i] > c.w[bi]) bi = i;
      const cur = S.REGIONS.findIndex(r => r.id === M.region);
      const bid = S.REGIONS[bi].id;
      want = (cur >= 0 && MODES[M.region] && c.w[bi] < c.w[cur] + 0.12) ? M.region : bid;   // 境目でふらつかないよう少し粘る
    }
    return MODES[want] ? want : 'plains';
  }
  function musicUpdate(c, t, dt) {
    const M = AM.mus, id = musicRegion(c), m = MODES[id], night = c.night;
    if (M.region !== id) { M.region = id; M.chordNext = 0; if (M.noteNext < t) M.noteNext = t + 1.5; }
    const mv = A.music * 0.028 * c.musicK * m.vol * (1 - night * 0.15);
    P(A.musicG.gain, mv, t, 1.5);
    P(A.musicF.frequency, m.filt * (1 - night * 0.45), t, 1.2);
    if (t >= M.chordNext) {
      M.deg = m.pool[Math.floor(AM.R.mus() * m.pool.length) % m.pool.length];
      const lo = night > 0.5 ? -7 : 0;   // 夜は1オクターブ近く下げる
      const tones = m.shape.map(s => degHz(m, M.deg + s + lo));
      M.tones = tones; M.lastChord = tones.slice();
      for (let i = 0; i < 6; i++) {
        const v = AM.pad[i], k = i >> 1;       // 0,1:低音  2,3:中  4,5:高
        P(v.o.frequency, tones[k] * (i >= 4 ? 2 : 1), t, 2.5);
        P(v.g.gain, (k === 0 ? 0.5 : 0.28) * (0.8 + AM.R.mus() * 0.4) * (i >= 4 ? 0.6 : 1), t, 3);
      }
      M.chordNext = t + (9 + AM.R.mus() * 7) * (1 + night * 0.4); AM.stats.chords++;
    }
    // 旋律：和音の音が中心。夜は低く間隔が長い。昼はときどき高い音がきらめく
    if (M.noteNext < t - 1) M.noteNext = t + 0.5;
    let guard = 0;
    while (M.noteNext < t + 0.3 && guard++ < 4) {
      const ts = Math.max(M.noteNext, t);
      const chordTone = AM.R.mus() < 0.7;
      let deg = chordTone ? M.deg + m.shape[Math.floor(AM.R.mus() * m.shape.length) % m.shape.length] : M.deg + Math.floor(AM.R.mus() * 5);
      const hi = night < 0.5 && AM.R.mus() < 0.3 ? m.sc.length : 0;
      deg += m.sc.length + hi - (night > 0.5 ? m.sc.length : 0);
      const f = degHz(m, deg), dur = 2.6 + AM.R.mus() * 1.4, end = ts + dur + 0.1;
      const o = osc(m.pl, f, ts, end), g = gainN(end);
      envOn(g, ts, m.pl === 'sawtooth' ? 0.02 : 0.015, m.pl === 'sawtooth' ? 0.25 : 0.55, dur);
      o.connect(g);
      if (m.pl === 'sine') { const o2 = osc('sine', f * 2, ts, end), g2 = gainN(end); envOn(g2, ts, 0.01, 0.12, dur * 0.4); o2.connect(g2); g2.connect(A.musicF); }
      g.connect(A.musicF);
      AM.stats.plucks++; M.lastNote = f;
      M.noteNext += m.gap * (1 + night * 0.6) * (0.6 + AM.R.mus() * 0.9) * (c.musicK < 0.7 ? 1.4 : 1);
    }
  }

  AM.update = function (p) {
    const t = A.ctx.currentTime;
    const dt = AM.t0 === undefined ? 0 : clamp(t - AM.t0, 0, 0.25); AM.t0 = t;
    prune(t);
    // 高度は 60_main が wind に混ぜてあるが、笛のためにカメラ高さから改めて測る
    const c = AM.read(p, t, dt);
    try {
      const cam = S.gfx && S.gfx.camera && S.gfx.camera.position;
      if (cam && S.groundAt && S.WATER !== undefined && c.flying) c.agl = Math.max(0, num(cam.y) - Math.max(S.WATER, S.groundAt(cam.x, cam.z)));
    } catch (e) { c.agl = 0; }
    engineUpdate(c, t, dt); windUpdate(c, t, dt); weatherUpdate(c, t, dt); regionUpdate(c, t, dt); indoorUpdate(c, t, dt);
    telegraphUpdate(c, t, dt); eventsUpdate(c, t, dt); creakUpdate(c, t, dt); musicUpdate(c, t, dt);
    AM.stats.updates++;
  };
})(SKY);
