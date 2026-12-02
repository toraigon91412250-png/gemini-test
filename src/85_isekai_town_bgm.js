/* ==== 85_isekai_town_bgm.js ====
 * 「駆け出しの町」専用BGM（audio/town_bgm.mp3）再生モジュール
 * - 町（area === 'town'）かつボス非出現時にシームレスループ＋フェードイン再生
 * - 設定画面「環境音・音楽の音量」にリアルタイム連動
 * - 町のBGM再生中は環境音側のシンセメロディ（musicK）を抑えて干渉を防止
 */
(function (S) {
  const IK = S.isekai;
  if (!IK) return;

  const TB = IK.townBgm = {
    el: null,
    unlocked: false,
    vol: 0,
    playing: false,
    src: './audio/town_bgm.mp3'
  };

  function ensureAudio() {
    if (TB.el || typeof Audio === 'undefined' || (S.main && S.main.headless)) return TB.el;
    const a = new Audio(TB.src);
    a.loop = true;
    a.preload = 'auto';
    a.volume = 0;
    TB.el = a;
    return a;
  }

  function unlock() {
    TB.unlocked = true;
    ensureAudio();
  }

  if (typeof window !== 'undefined') {
    ['pointerdown', 'keydown', 'click'].forEach(ev => {
      window.addEventListener(ev, unlock, { passive: true });
    });
  }

  function shouldPlay() {
    if (!S.main || S.main.mode !== 'isekai' || !IK.rt) return false;
    if (IK.rt.area !== 'town') return false;
    if (IK.rt.deadT > 0 || IK.transit) return false;
    // デュラハンやデストロイヤーなど町内ボス戦中はBGMを譲る
    const hasBoss = IK.rt.enemies && IK.rt.enemies.some(e => !e.dead && e.def && e.def.boss);
    return !hasBoss;
  }

  function targetVol() {
    const s = S.state && S.state.settings;
    const mv = s && isFinite(+s.music) ? S.clamp(+s.music, 0, 1) : 0.7;
    return mv * 0.55;
  }

  TB.update = function (dt) {
    const want = shouldPlay();
    const a = ensureAudio();
    if (!a) return;

    const tv = want ? targetVol() : 0;
    const step = (dt || 0.016) * (want ? 0.65 : 1.4);
    if (TB.vol < tv) TB.vol = Math.min(tv, TB.vol + step);
    else if (TB.vol > tv) TB.vol = Math.max(tv, TB.vol - step);
    a.volume = S.clamp(TB.vol, 0, 1);

    if (want && TB.unlocked && tv > 0.005) {
      if (a.paused) {
        const p = a.play();
        if (p && p.catch) p.catch(() => {});
      }
      TB.playing = !a.paused;
    } else if (!want && TB.vol <= 0.005 && !a.paused) {
      a.pause();
      TB.playing = false;
    } else {
      TB.playing = !a.paused && TB.vol > 0.005;
    }
  };

  // 町BGM再生中だけ、31_audio_ambience.js のシンセメロディ音量を抑えて曲同士の衝突を防ぐ
  if (S.audio && typeof S.audio.update === 'function') {
    const origAudioUpdate = S.audio.update;
    S.audio.update = function (opts) {
      if (TB.playing && opts && typeof opts === 'object') {
        opts = Object.assign({}, opts, { musicK: 0 });
      }
      return origAudioUpdate.call(this, opts);
    };
  }

  // IK.tick を安全にラップして毎フレーム音量・再生状態を更新
  const origTick = IK.tick;
  if (typeof origTick === 'function') {
    IK.tick = function (dt) {
      origTick.call(this, dt);
      TB.update(dt);
    };
  }
  const origToTitle = S.main && S.main.toTitle;
  if (S.main && typeof origToTitle === 'function') {
    S.main.toTitle = function () {
      if (TB.el && !TB.el.paused) { TB.el.pause(); TB.vol = 0; TB.playing = false; }
      return origToTitle.apply(this, arguments);
    };
  }
})(SKY);
