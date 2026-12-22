# 北九州モノレールの席えらび

[ゲームを開く](https://s245054.github.io/train-seat-game/)

## ファイル構成

- `index.html` — 公開サイトの入口。現行ゲームへ移動します。
- `train-seat-game/` — 現行の12ステージ版。HTML、CSS、JavaScript、画像、アプリ設定をまとめています。
  - `index.html` — 画面
  - `styles.css` — デザインとスマホ表示
  - `script.js` — ステージ、配置、採点、画面の動き
  - `assets/dot-illust/` — 乗客の画像
  - `manifest.webmanifest`、`train-seat-icon.svg` — ホーム画面用の設定とアイコン
- `archive/legacy/` — 整理前に公開されていた旧版。現行版の編集には使用しません。
- `.nojekyll` — GitHub Pagesでそのまま配信するための設定

ゲームを変更するときは `train-seat-game/` を編集してください。
