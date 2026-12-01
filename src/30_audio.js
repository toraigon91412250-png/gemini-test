/* ==== 30_audio.js ====
 * 音（WebAudioで合成。音声ファイルなし）
 * 土台：AudioContext・マスター・ノイズ・残響バス・環境バス・効果音 A.play。
 * 連続音（エンジン回転・風切り・天候・地域の環境音・きしみ・敵の予告・生成BGM）は 31_audio_ambience.js (S.audioAmb) が
 * 作って毎フレーム A.update から呼ばれる。31 が無いときは従来の簡易な連続音（legacy*）で動く。
 * 呼び出し口は変えない：A.init() / A.setVolume(v,m) / A.suspend(on) / A.update(p) / A.play(name,{vol,pan,surface})
 */
/* 灰空の航路 — audio (WebAudio synthesis, no files) */
(function (S) {
  const A = S.audio = { ok: false, vol: 0.7, music: 0.5 };
  A.init = function () {
    if (A.ctx) { if (A.ctx.state === 'suspended') A.ctx.resume(); return; }
    const AC = (typeof window !== 'undefined') && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return;
    try {
      const c = A.ctx = new AC();
      A.master = c.createGain(); A.master.gain.value = A.vol;
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
      A.master.connect(comp); comp.connect(c.destination);
      // ノイズバッファ（白・ピンク）
      const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      A.noise = buf;
      const plen = c.sampleRate * 3, pbuf = c.createBuffer(1, plen, c.sampleRate), pd = pbuf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < plen; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        pd[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
      }
      A.pink = pbuf;
      // 残響バス（建物の中で効果音・環境音・音楽の残響が増える）
      A.revIn = c.createGain(); A.revIn.gain.value = 0.06;
      const conv = A.conv = c.createConvolver();
      const ilen = Math.floor(c.sampleRate * 2.4), ib = c.createBuffer(2, ilen, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) { const id = ib.getChannelData(ch); for (let i = 0; i < ilen; i++) { const k = 1 - i / ilen; id[i] = (Math.random() * 2 - 1) * k * k * k; } }
      conv.buffer = ib;
      A.revOut = c.createGain(); A.revOut.gain.value = 0.9;
      A.revIn.connect(conv); conv.connect(A.revOut); A.revOut.connect(A.master);
      // 環境バス（風・天候・地域の音。建物の中ではこもる）
      A.envIn = c.createBiquadFilter(); A.envIn.type = 'lowpass'; A.envIn.frequency.value = 16000; A.envIn.Q.value = 0.5;
      A.envG = c.createGain(); A.envG.gain.value = 1;
      A.envIn.connect(A.envG); A.envG.connect(A.master); A.envG.connect(A.revIn);
      A.ok = true;
      if (S.audioAmb && S.audioAmb.build) S.audioAmb.build(A); else legacyBuild();
    } catch (e) { A.ok = false; A.err = String(e && e.message || e); }
  };
  function loopNoise(buf) { const s = A.ctx.createBufferSource(); s.buffer = buf || A.noise; s.loop = true; s.start(); return s; }
  A.loopNoise = loopNoise;
  A.setVolume = function (v, m) { A.vol = v; if (m !== undefined) A.music = m; if (A.ok) A.master.gain.setTargetAtTime(v, A.ctx.currentTime, 0.05); };
  A.suspend = function (on) { if (!A.ok) return; if (on) A.ctx.suspend(); else A.ctx.resume(); };

  // ---- 従来の簡易な連続音（31 が無いときだけ使う）----
  const CHORDS = [[110, 164.8, 220, 261.6], [87.3, 174.6, 220, 261.6], [98, 196, 246.9, 293.7], [82.4, 164.8, 207.7, 246.9], [73.4, 146.8, 220, 277.2]];
  function legacyBuild() {
    const c = A.ctx;
    A.windSrc = loopNoise(); A.windF = c.createBiquadFilter(); A.windF.type = 'bandpass'; A.windF.frequency.value = 500; A.windF.Q.value = 0.7;
    A.windG = c.createGain(); A.windG.gain.value = 0;
    A.windSrc.connect(A.windF); A.windF.connect(A.windG); A.windG.connect(A.envIn);
    A.rainSrc = loopNoise(); A.rainF = c.createBiquadFilter(); A.rainF.type = 'highpass'; A.rainF.frequency.value = 2500;
    A.rainG = c.createGain(); A.rainG.gain.value = 0;
    A.rainSrc.connect(A.rainF); A.rainF.connect(A.rainG); A.rainG.connect(A.envIn);
    A.eng1 = c.createOscillator(); A.eng1.type = 'sawtooth'; A.eng1.frequency.value = 48;
    A.eng2 = c.createOscillator(); A.eng2.type = 'square'; A.eng2.frequency.value = 97;
    A.engF = c.createBiquadFilter(); A.engF.type = 'lowpass'; A.engF.frequency.value = 300;
    A.engAM = c.createGain(); A.engAM.gain.value = 0.6;
    A.lfo = c.createOscillator(); A.lfo.frequency.value = 8; A.lfoG = c.createGain(); A.lfoG.gain.value = 0.35;
    A.lfo.connect(A.lfoG); A.lfoG.connect(A.engAM.gain);
    A.engG = c.createGain(); A.engG.gain.value = 0;
    A.eng1.connect(A.engF); A.eng2.connect(A.engF); A.engF.connect(A.engAM); A.engAM.connect(A.engG); A.engG.connect(A.master);
    A.eng1.start(); A.eng2.start(); A.lfo.start();
    A.musicG = c.createGain(); A.musicG.gain.value = 0.0;
    A.musicF = c.createBiquadFilter(); A.musicF.type = 'lowpass'; A.musicF.frequency.value = 900;
    A.musicF.connect(A.musicG); A.musicG.connect(A.master);
    A.voices = [];
    for (let i = 0; i < 4; i++) {
      const o = c.createOscillator(); o.type = i === 3 ? 'sine' : 'triangle'; o.frequency.value = 220;
      const g = c.createGain(); g.gain.value = 0;
      o.connect(g); g.connect(A.musicF); o.start();
      A.voices.push({ o, g });
    }
    A.chord = -1; A.nextChord = 0;
  }
  function legacyUpdate(p) {
    const t = A.ctx.currentTime;
    A.windG.gain.setTargetAtTime(0.02 + p.wind * 0.16, t, 0.4);
    A.windF.frequency.setTargetAtTime(300 + p.wind * 700, t, 0.5);
    A.rainG.gain.setTargetAtTime(p.rain * 0.08, t, 0.5);
    const e = p.engine;
    A.engG.gain.setTargetAtTime(e.on ? 0.05 + e.throttle * 0.07 : 0, t, 0.3);
    A.eng1.frequency.setTargetAtTime(42 + e.throttle * 30, t, 0.3);
    A.eng2.frequency.setTargetAtTime(85 + e.throttle * 62, t, 0.3);
    A.engF.frequency.setTargetAtTime(220 + e.throttle * 500, t, 0.3);
    A.lfo.frequency.setTargetAtTime(5 + e.throttle * 16, t, 0.3);
    const mv = A.music * 0.028 * (p.musicK === undefined ? 1 : p.musicK);
    A.musicG.gain.setTargetAtTime(mv, t, 1.5);
    if (t > A.nextChord) {
      A.chord = (A.chord + 1 + Math.floor(Math.random() * 2)) % CHORDS.length;
      const ch = CHORDS[A.chord];
      A.voices.forEach((v, i) => {
        v.o.frequency.setTargetAtTime(ch[i], t, 2.5);
        v.g.gain.cancelScheduledValues(t);
        v.g.gain.setTargetAtTime(i === 0 ? 0.5 : 0.3 + Math.random() * 0.25, t, 3);
      });
      A.nextChord = t + 11 + Math.random() * 8;
    }
  }

  // 毎フレーム: 連続音の更新。p = { wind, rain, engine:{on,throttle}, musicK }（これ以外は S.state / S.game.rt から 31 が読む）
  A.update = function (p) {
    if (!A.ok) return;
    p = p || {};
    if (!p.engine) p = Object.assign({}, p, { engine: { on: false, throttle: 0 } });
    if (S.audioAmb && S.audioAmb.ready) S.audioAmb.update(p);
    else if (A.windG) legacyUpdate(Object.assign({ wind: 0, rain: 0 }, p));
  };

  // ---- 効果音 ----
  function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function out(gain, pan) {
    if (pan !== undefined && A.ctx.createStereoPanner) { const p = A.ctx.createStereoPanner(); p.pan.value = S.clamp(pan, -1, 1); gain.connect(p); p.connect(A.master); if (A.revIn) p.connect(A.revIn); }
    else { gain.connect(A.master); if (A.revIn) gain.connect(A.revIn); }
  }
  A.out = out;
  function noiseBurst(t, dur, ftype, freq, q, peak, pan, freqEnd) {
    const s = A.ctx.createBufferSource(); s.buffer = A.noise;
    const f = A.ctx.createBiquadFilter(); f.type = ftype; f.frequency.setValueAtTime(freq, t); if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur); f.Q.value = q || 1;
    const g = A.ctx.createGain(); env(g, t, 0.005, peak, dur);
    s.connect(f); f.connect(g); out(g, pan);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }
  function tone(t, type, f0, f1, dur, peak, pan, attack) {
    const o = A.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = A.ctx.createGain(); env(g, t, attack || 0.01, peak, dur);
    o.connect(g); out(g, pan); o.start(t); o.stop(t + dur + 0.05);
  }
  A.noiseBurst = noiseBurst; A.tone = tone;
  // 効果音: name, opts {vol, pan, surface}
  A.play = function (name, o) {
    if (!A.ok || A.ctx.state !== 'running') return;
    o = o || {};
    const t = A.ctx.currentTime, v = o.vol === undefined ? 1 : o.vol, pan = o.pan;
    if (v < 0.01) return;
    A.played = (A.played || 0) + 1;
    switch (name) {
      case 'step': {
        const s = o.surface;
        if (s === 'water') noiseBurst(t, 0.18, 'bandpass', 900, 0.8, 0.12 * v, pan, 400);
        else if (s === 'snow') noiseBurst(t, 0.12, 'lowpass', 1400, 0.5, 0.1 * v, pan);
        else if (s === 'wood') { noiseBurst(t, 0.06, 'bandpass', 500, 2, 0.14 * v, pan); tone(t, 'sine', 140, 90, 0.07, 0.06 * v, pan); }
        else noiseBurst(t, 0.07, 'lowpass', 700 + Math.random() * 300, 0.7, 0.1 * v, pan);
        break;
      }
      case 'jump': noiseBurst(t, 0.1, 'lowpass', 500, 0.7, 0.08 * v, pan); break;
      case 'land': noiseBurst(t, 0.14, 'lowpass', 400, 0.7, 0.18 * v, pan); break;
      case 'pickup': tone(t, 'triangle', 660, 990, 0.12, 0.12 * v); tone(t + 0.08, 'triangle', 990, 1320, 0.12, 0.08 * v); break;
      case 'open': noiseBurst(t, 0.25, 'bandpass', 300, 3, 0.15 * v, pan, 900); break;
      case 'empty': tone(t, 'sine', 300, 220, 0.15, 0.08 * v); break;
      case 'swing': noiseBurst(t, 0.18, 'bandpass', 1800, 1.5, 0.12 * v, pan, 500); break;
      case 'hit': noiseBurst(t, 0.12, 'lowpass', 1200, 1, 0.3 * v, pan); tone(t, 'sine', 160, 60, 0.15, 0.25 * v, pan); break;
      case 'hurt': tone(t, 'sine', 120, 70, 0.25, 0.3 * v); noiseBurst(t, 0.12, 'lowpass', 600, 1, 0.15 * v); break;
      case 'flare': noiseBurst(t, 0.35, 'bandpass', 2400, 1, 0.3 * v, pan, 300); tone(t, 'square', 400, 90, 0.2, 0.08 * v, pan); break;
      case 'bark': tone(t, 'sawtooth', 380, 180, 0.12, 0.12 * v, pan); tone(t + 0.16, 'sawtooth', 360, 170, 0.12, 0.1 * v, pan); break;
      case 'growl': tone(t, 'sawtooth', 70, 60, 0.6, 0.08 * v, pan, 0.1); break;
      case 'zap': tone(t, 'square', 1200, 180, 0.22, 0.08 * v, pan); noiseBurst(t, 0.2, 'highpass', 3000, 1, 0.1 * v, pan); break;
      case 'charge': tone(t, 'sine', 300, 1100, 0.6, 0.05 * v, pan, 0.3); break;
      case 'hiss': noiseBurst(t, 0.5, 'highpass', 2500, 0.5, 0.1 * v, pan); break;
      case 'die': tone(t, 'sawtooth', 260, 60, 0.5, 0.1 * v, pan); break;
      case 'discover': [523.3, 659.3, 784, 1046.5].forEach((f, i) => tone(t + i * 0.14, 'triangle', f, 0, 1.4 - i * 0.2, 0.09)); break;
      case 'region': [392, 523.3, 587.3].forEach((f, i) => tone(t + i * 0.22, 'sine', f, 0, 1.8, 0.07)); break;
      case 'upgrade': [440, 554, 659, 880].forEach((f, i) => tone(t + i * 0.07, 'square', f, 0, 0.18, 0.04)); noiseBurst(t, 0.3, 'bandpass', 3000, 2, 0.06); break;
      case 'click': tone(t, 'sine', 900, 700, 0.04, 0.05); break;
      case 'deny': tone(t, 'square', 200, 150, 0.15, 0.05); break;
      case 'splash': noiseBurst(t, 0.4, 'bandpass', 800, 0.6, 0.2 * v, pan, 300); break;
      case 'crash': noiseBurst(t, 0.6, 'lowpass', 900, 0.6, 0.4 * v); tone(t, 'sine', 90, 40, 0.5, 0.3 * v); tone(t + 0.02, 'square', 140, 55, 0.35, 0.05 * v); break;
      // きしみ：のこぎり波の滑りを帯域で絞り、金属のうなりとかすれたノイズを重ねる（31 の不規則なきしみと同じ声）
      case 'creak': {
        const f0 = 80 + Math.random() * 50, dur = 0.5 + Math.random() * 0.4;
        tone(t, 'sawtooth', f0, f0 * (0.72 + Math.random() * 0.15), dur, 0.025 * v, pan, 0.2);
        tone(t + 0.03, 'triangle', f0 * 2.97, f0 * 2.2, dur * 0.8, 0.008 * v, pan, 0.25);
        noiseBurst(t, dur * 0.7, 'bandpass', 600 + Math.random() * 500, 5, 0.012 * v, pan);
        break;
      }
      case 'alarm': tone(t, 'square', 880, 0, 0.12, 0.05); tone(t + 0.18, 'square', 660, 0, 0.12, 0.05); break;
      case 'sleep': [392, 330, 262].forEach((f, i) => tone(t + i * 0.3, 'sine', f, 0, 1.2, 0.06)); break;
      // v7 追加：エンジン始動のせき込み、金属の鐘
      case 'ignite': tone(t, 'sawtooth', 40, 70, 0.5, 0.07 * v, pan, 0.05); noiseBurst(t, 0.25, 'lowpass', 500, 0.8, 0.1 * v, pan); tone(t + 0.28, 'sawtooth', 55, 85, 0.35, 0.06 * v, pan, 0.03); break;
      case 'clang': [1, 2.76, 5.4].forEach((m, i) => tone(t, 'sine', 330 * m, 0, 1.2 - i * 0.3, 0.05 * v / (i + 1), pan)); noiseBurst(t, 0.04, 'highpass', 3000, 1, 0.05 * v, pan); break;
    }
  };
})(SKY);
