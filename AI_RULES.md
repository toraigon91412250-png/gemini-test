# AI並行開発ルール（複数チャット共通ガイド）

このリポジトリは複数のAIチャットから並行して改造・更新されます。事故やコンフリクトを防ぐため、すべてのチャットは作業開始時・終了時に以下を厳守してください。

## 1. 毎回の作業フロー（必須）
1. **作業前に必ず最新化 & ログ確認**:
   - `git pull --rebase origin main` を実行し、最新のコードと `WORKLOG.md` を読む。
2. **原則「新規モジュール追加方式（`85_*.js`〜`98_*.js`）」で拡張する**:
   - 複数チャットで同じファイルを同時に書き換えてコンフリクトするのを防ぐため、新機能・新ステージ・新アイテム・新UIはできる限り **`src/85_...` 〜 `src/98_...` の連番新規JSファイル** として追加する（`99_boot.js` より前の番号にすること）。
   - 既存ファイルを触る必要がある場合も、最小限のフックに留める。
3. **ビルド＆構文チェックを必ず通す**:
   - すべての変更後に以下を実行し、エラー0件を確認する:
     ```bash
     for f in src/*.js; do node --check "$f"; done
     python3 build.py
     ```
   - `index.html` は `build.py` による生成物なので、**絶対に `index.html` を直接手編集しない**（必ず `src/` を編集して `python3 build.py` で再生成する）。
4. **プッシュ前に競合チェック & `WORKLOG.md` 追記**:
   - `WORKLOG.md` の先頭に「日時・作業内容・変更/追加したファイル」を簡潔に追記する。
   - コミット後に `git pull --rebase origin main` してから `git push origin main` する（もし他チャットが先にプッシュしていて `index.html` だけ競合した場合は、`python3 build.py` を再実行して解決する）。

## 2. 現在のゲームコンセプト・方針
- **完全ソロプレイ専用『このすば』風 3D異世界アクションRPG**（飛行艇本編のコード・UI・持ち帰り機能は削除済み）。
- 主な操作:
  - `WASD`: 移動 / `Space`: ジャンプ / `Shift`: ダッシュ / `C`: 高速回避ステップ
  - `左クリック`: 3段近接コンボ / `右クリック`: ガード＆ジャストパリィ（直前0.3秒）
  - `1`〜`5`: スキル / `R`: 回復薬 / `T`: 魔力薬（爆裂ダウン即復帰も可）
  - `E`: 会話・転移門・採取・ベッド / `K`: 土下座（冬将軍イベント）
  - `Tab`: 冒険者カード / `M`: 地図 / `J`: 依頼 / `Esc`: 一時停止＆開発者ツール

## 3. 主要モジュール構成（番号順ビルド）
- `src/template.html` : HTML / CSS テンプレート
- `src/00_three.min.js` : Three.js r149
- `src/10_core_utils.js` : 数学・ノイズ・Base64
- `src/15_state_save.js` : セーブ/ロード (`IK1:...`)・基本定数
- `src/20_renderer.js` : WebGLRenderer 管理
- `src/30_audio.js`, `31_audio_ambience.js` : 効果音＆ステージ別環境音
- `src/50_ui.js`, `55_devtools.js`, `60_main.js` : HUD・開発者ツール・メインループ・タイトル画面
- `src/68_weapon_models.js` : 杖2種3Dモデル
- `src/68b_sword_models.js` : 剣・刀・大鎌9種3Dモデル
- `src/69_magicfx.js` : 魔法パーティクル＆爆裂魔法VFX
- `src/70_isekai_data.js`〜`79b_isekai_teleport.js` : 異世界コア（データ・描画・状態・戦闘・スキル・敵AI・会話・UI・開発API・噂話・テレポート）
- `src/80_isekai_expansion_data.js` : 拡張データ（伝説武器・新奥義・新敵/ボス・拡張ステージ定義・クエスト）
- `src/81_isekai_expansion_stages.js` : 3新ステージ（古代遺跡・火山渓谷・無限闘技場）＋町の第1転移門ハブ
- `src/82_isekai_expansion_combat.js` : 斬撃アーク・3段コンボ・ガード/パリィ・回避・ダメ表記・ボスHPバー・新奥義VFX
- `src/83_isekai_konosuba_events.js` : デュラハン夜襲＆移動要塞デストロイヤー（4部位破壊）
- `src/84_isekai_konosuba_pack.js` : 雪原＆冬将軍・温泉郷＆ハンス・洋館マイホーム＆トロフィー・カズマ流4スキル・氷結刀
- `src/99_boot.js` : 起動エントリ（必ず最後）
