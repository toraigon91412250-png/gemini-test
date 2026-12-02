# 異世界：駆け出しの町（単体分離・大型拡張版）

『灰空の航路』v7.22.0 から異世界パートを独立分離し、ソロ向け3DアクションRPGとして大幅拡張したWebゲームです。

- **公開URL**: https://toraigon91412250-png.github.io/gemini-test/
- **複数AIチャット並行開発ルール**: [`AI_RULES.md`](./AI_RULES.md)
- **作業ログ**: [`WORKLOG.md`](./WORKLOG.md)

## ビルド方法
```bash
for f in src/*.js; do node --check "$f"; done
python3 build.py
```
`index.html` は `build.py` が `src/` を番号順に結合して生成します。
