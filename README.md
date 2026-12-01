# 異世界：駆け出しの町（単体分離版）

『灰空の航路』v7.22.0 から異世界パート（天界・駆け出しの町・魔法・武器モデル・異世界開発者ツール）を独立分離した単体Webゲームです。

## 構成
- `src/template.html` : HTML / CSS テンプレート
- `src/00_three.min.js` : Three.js r149 本体
- `src/10_core_utils.js` : 数学・ノイズ・圧縮ユーティリティ
- `src/15_state_save.js` : 状態・セーブ／ロード・互換スタブ
- `src/20_renderer.js` : WebGLRenderer 管理
- `src/30_audio.js` / `31_audio_ambience.js` : 効果音・環境音
- `src/50_ui.js` : HUD・パネル管理
- `src/55_devtools.js` : 異世界向け開発者ツール
- `src/60_main.js` : メインループ・入力・タイトル画面
- `src/68_weapon_models.js`〜`79b_isekai_teleport.js` : 異世界ゲーム本体（13モジュール）
- `src/99_boot.js` : 起動エントリ
- `build.py` : `src/` を番号順に結合して `index.html` を生成

## ビルド方法
```bash
python3 build.py
```
