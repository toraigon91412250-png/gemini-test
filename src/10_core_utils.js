/* ==== 10_core_utils.js ====
 * 基本の道具（数学・乱数・ノイズ・圧縮）。DOMもTHREEも使わない
 * build.py が番号順につないで 灰空の航路.html を作る。どこに何があるかは README.md を参照。
 */
'use strict';
/* 灰空の航路 — core utilities (no DOM / no THREE) */
const SKY = {};
(function (S) {
  S.VERSION = '7.22.0';  // v7: 第2ラウンドの大規模改善（8担当並列。progress.md 参照）
  S.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  S.lerp = (a, b, t) => a + (b - a) * t;
  S.smoothstep = (a, b, v) => { const t = S.clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  S.now = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
  S.mulberry32 = function (a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  S.hash2 = function (x, z, s) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul((s | 0) + 1013, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return h >>> 0;
  };
  S.hashStr = function (str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  };
  S.rngFor = (x, z, s) => S.mulberry32(S.hash2(x, z, s));
  S.angDiff = function (a, b) { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

  // 2D simplex noise
  S.makeSimplex = function (seed) {
    const rnd = S.mulberry32(seed);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t; }
    const perm = new Uint8Array(512), pm = new Uint8Array(512);
    for (let i = 0; i < 512; i++) { perm[i] = p[i & 255]; pm[i] = (perm[i] % 12) * 2; }
    const G = [1, 1, -1, 1, 1, -1, -1, -1, 1, 0, -1, 0, 1, 0, -1, 0, 0, 1, 0, -1, 0, 1, 0, -1];
    const F2 = 0.5 * (Math.sqrt(3) - 1), G2 = (3 - Math.sqrt(3)) / 6;
    return function (xin, yin) {
      let n0 = 0, n1 = 0, n2 = 0;
      const s = (xin + yin) * F2;
      const i = Math.floor(xin + s), j = Math.floor(yin + s);
      const t = (i + j) * G2;
      const x0 = xin - (i - t), y0 = yin - (j - t);
      let i1, j1;
      if (x0 > y0) { i1 = 1; j1 = 0; } else { i1 = 0; j1 = 1; }
      const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2, x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
      const ii = i & 255, jj = j & 255;
      let t0 = 0.5 - x0 * x0 - y0 * y0;
      if (t0 >= 0) { const g = pm[ii + perm[jj]]; t0 *= t0; n0 = t0 * t0 * (G[g] * x0 + G[g + 1] * y0); }
      let t1 = 0.5 - x1 * x1 - y1 * y1;
      if (t1 >= 0) { const g = pm[ii + i1 + perm[jj + j1]]; t1 *= t1; n1 = t1 * t1 * (G[g] * x1 + G[g + 1] * y1); }
      let t2 = 0.5 - x2 * x2 - y2 * y2;
      if (t2 >= 0) { const g = pm[ii + 1 + perm[jj + 1]]; t2 *= t2; n2 = t2 * t2 * (G[g] * x2 + G[g + 1] * y2); }
      return 70 * (n0 + n1 + n2);
    };
  };

  S.fbm = function (noise, x, z, oct) {
    let a = 1, f = 1, sum = 0, norm = 0;
    for (let o = 0; o < oct; o++) { sum += a * noise(x * f, z * f); norm += a; a *= 0.5; f *= 2.03; }
    return sum / norm;
  };
  S.ridged = function (noise, x, z, oct) {
    let a = 1, f = 1, sum = 0, norm = 0;
    for (let o = 0; o < oct; o++) { const n = 1 - Math.abs(noise(x * f, z * f)); sum += a * n * n; norm += a; a *= 0.5; f *= 2.1; }
    return sum / norm;
  };

  // RLE for Uint8Array -> base64
  S.rleEncode = function (arr) {
    const out = [];
    let i = 0;
    while (i < arr.length) {
      const v = arr[i]; let n = 1;
      while (i + n < arr.length && arr[i + n] === v && n < 255) n++;
      out.push(v, n); i += n;
    }
    let bin = '';
    for (let k = 0; k < out.length; k++) bin += String.fromCharCode(out[k]);
    return S.b64enc(bin);
  };
  S.rleDecode = function (b64, len) {
    const arr = new Uint8Array(len);
    if (!b64) return arr;
    const bin = S.b64dec(b64);
    let p = 0;
    for (let k = 0; k + 1 < bin.length; k += 2) {
      const v = bin.charCodeAt(k), n = bin.charCodeAt(k + 1);
      for (let q = 0; q < n && p < len; q++) arr[p++] = v;
    }
    return arr;
  };
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  S.b64enc = function (bin) {
    let out = '';
    for (let i = 0; i < bin.length; i += 3) {
      const a = bin.charCodeAt(i), b = i + 1 < bin.length ? bin.charCodeAt(i + 1) : 0, c = i + 2 < bin.length ? bin.charCodeAt(i + 2) : 0;
      const n = (a << 16) | (b << 8) | c;
      out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < bin.length ? B64[(n >> 6) & 63] : '=') + (i + 2 < bin.length ? B64[n & 63] : '=');
    }
    return out;
  };
  S.b64dec = function (str) {
    let out = '';
    const clean = str.replace(/[^A-Za-z0-9+/]/g, '');
    for (let i = 0; i < clean.length; i += 4) {
      const a = B64.indexOf(clean[i]), b = B64.indexOf(clean[i + 1]);
      const c = i + 2 < clean.length ? B64.indexOf(clean[i + 2]) : -1, d = i + 3 < clean.length ? B64.indexOf(clean[i + 3]) : -1;
      const n = (a << 18) | (b << 12) | ((c < 0 ? 0 : c) << 6) | (d < 0 ? 0 : d);
      out += String.fromCharCode((n >> 16) & 255);
      if (c >= 0) out += String.fromCharCode((n >> 8) & 255);
      if (d >= 0) out += String.fromCharCode(n & 255);
    }
    return out;
  };
  // UTF-8 safe base64 for save codes
  S.utf8b64 = function (str) {
    const bytes = unescape(encodeURIComponent(str));
    return S.b64enc(bytes);
  };
  S.b64utf8 = function (b64) {
    return decodeURIComponent(escape(S.b64dec(b64)));
  };
})(SKY);
