/* ==== 15_state_save.js ====
 * 異世界単体版：定数・入力・セーブ／ロード・互換スタブ
 */
(function (S) {
  S.ISEKAI_STANDALONE = true;
  S.DAY_SECONDS = 1080;
  S.STAMINA_MAX = 150;
  S.IK_EXPLOSION_CHANT_DEF = 3.5;
  S.IK_EXPLOSION_CHANT = 3.5;
  S.IK_EXPLOSION_BREAK = 0.2;
  S.HUD_SCALE_MIN = 0.8;
  S.HUD_SCALE_MAX = 2.0;

  S.SAVE_KEY = 'isekai_standalone_save_v1';
  S.SAVE_BAK_KEY = 'isekai_standalone_save_v1_bak';
  S.DEV_KEY = 'isekai_standalone_dev_v1';

  S.input = { keys: {}, pressed: {}, dx: 0, dy: 0, click: false };
  S.uiBlocking = false;

  // 互換用最小スタブ（本編参照が残る箇所を安全に受ける）
  S.WATER = 0;
  S.SHIP = { gear: 2, deckTop: 1, pilotEye: [0, 2, 0] };
  S.HEAVEN_LV = { lift: 0, tank: 0 };
  S.groundAt = () => 0;
  S.ceiling = () => 9999;
  S.tankCap = () => 100;
  S.clueCount = () => 0;
  S.hasRelic = () => false;
  S.shipLocalToWorld = () => ({ x: 0, y: 0, z: 0 });
  S.game = {
    rt: {},
    tipOnce: function (id, msg) {
      if (!S.state) return;
      S.state.tips = S.state.tips || {};
      if (S.state.tips[id]) return;
      S.state.tips[id] = 1;
      if (msg && S.ui && S.ui.tip) S.ui.tip(msg);
    }
  };

  S.defaultSettings = () => ({
    sens: 1.0,
    fov: 75,
    vol: 0.7,
    music: 0.7,
    quality: 'high',
    invertY: false
  });

  S.newState = function () {
    return {
      version: S.VERSION,
      day: 1,
      hour: 9,
      tips: {},
      stats: { days: 1 },
      settings: S.defaultSettings(),
      isekai: null
    };
  };

  // localStorage 可否チェック
  S.storageOK = false;
  try {
    const k = '__ik_test__';
    localStorage.setItem(k, '1');
    localStorage.removeItem(k);
    S.storageOK = true;
  } catch (e) {
    S.storageOK = false;
  }

  S.hasSave = function () {
    if (S.memSave) return true;
    if (!S.storageOK) return false;
    try { return !!(localStorage.getItem(S.SAVE_KEY) || localStorage.getItem(S.SAVE_BAK_KEY)); }
    catch (e) { return false; }
  };

  S.saveGame = function (st) {
    if (!st) return;
    try {
      const raw = JSON.stringify(st);
      S.memSave = raw;
      if (S.storageOK) {
        const prev = localStorage.getItem(S.SAVE_KEY);
        if (prev) localStorage.setItem(S.SAVE_BAK_KEY, prev);
        localStorage.setItem(S.SAVE_KEY, raw);
      }
    } catch (e) { /* ignore */ }
  };

  function parseState(raw) {
    if (!raw) return null;
    const st = JSON.parse(raw);
    if (!st || typeof st !== 'object') return null;
    st.day = isFinite(+st.day) ? Math.max(1, Math.floor(+st.day)) : 1;
    st.hour = isFinite(+st.hour) ? S.clamp(+st.hour, 0, 23.99) : 9;
    st.tips = st.tips || {};
    st.stats = st.stats || { days: st.day };
    st.settings = Object.assign(S.defaultSettings(), st.settings || {});
    return st;
  }

  S.loadSaved = function () {
    S.saveCorrupt = false;
    S.saveRaw = '';
    const sources = [];
    if (S.memSave) sources.push(S.memSave);
    if (S.storageOK) {
      try {
        const a = localStorage.getItem(S.SAVE_KEY);
        const b = localStorage.getItem(S.SAVE_BAK_KEY);
        if (a) sources.push(a);
        if (b) sources.push(b);
      } catch (e) { /* ignore */ }
    }
    for (const raw of sources) {
      try {
        const st = parseState(raw);
        if (st) return st;
      } catch (e) {
        S.saveCorrupt = true;
        if (!S.saveRaw) S.saveRaw = raw;
      }
    }
    return null;
  };

  S.exportCode = function (st) {
    if (!st) return '';
    return 'IK1:' + S.utf8b64(JSON.stringify(st));
  };

  S.importCode = function (code) {
    const s = String(code || '').trim();
    if (!s) throw new Error('セーブコードが空です');
    let jsonStr = s;
    if (s.indexOf('IK1:') === 0) {
      jsonStr = S.b64utf8(s.slice(4));
    } else if (s[0] !== '{') {
      try { jsonStr = S.b64utf8(s); } catch (e) { throw new Error('セーブコードの形式が正しくありません'); }
    }
    const st = parseState(jsonStr);
    if (!st) throw new Error('セーブデータを読み込めませんでした');
    return st;
  };
})(SKY);
