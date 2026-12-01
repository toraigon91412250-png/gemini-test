/* ==== 99_boot.js ====
 * 起動
 * build.py が番号順につないで 灰空の航路.html を作る。どこに何があるかは README.md を参照。
 */
/* 灰空の航路 — boot */
(function (S) {
  if (typeof window === 'undefined' || window.__HZ_TEST__) return;
  function fail(msg) {
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#0d0c0a;color:#e9dfc9;font:15px/1.8 sans-serif;text-align:center;padding:24px;z-index:99';
    d.innerHTML = '<div><div style="font-size:22px;margin-bottom:10px">ゲームを起動できませんでした</div>' + msg + '</div>';
    document.body.appendChild(d);
  }
  if (typeof THREE === 'undefined') { fail('3D描画ライブラリを読み込めませんでした。ファイルが壊れている可能性があります。もう一度ダウンロードしてください。'); return; }
  try {
    const c = document.createElement('canvas');
    if (!(c.getContext('webgl2') || c.getContext('webgl'))) { fail('このブラウザではWebGLが使えないため、3D表示ができません。'); return; }
  } catch (e) { /* 続行 */ }
  try { S.devLoad(); S.main.boot(); } catch (e) { fail('エラー: ' + (e && e.message ? e.message : e)); throw e; }
})(SKY);
