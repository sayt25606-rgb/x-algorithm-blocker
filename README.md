# X Algorithm Blocker

X (`x.com` / `twitter.com`) の「おすすめ（For you）」フィードを汚染する行動テレメトリ（滞在時間・スクロール・動画視聴・クリックログ等）をクライアント側で遮断し、通常の閲覧体験を保ったままアルゴリズム学習を抑止する Manifest V3 拡張機能です。

## 対応ブラウザ

- **Google Chrome / Chromium 系**（Edge, Brave など）
- **Mozilla Firefox 140+**（Android版 Firefox は 142+、MV3 `world: "MAIN"` および `data_collection_permissions` 対応）

## 構成

- `manifest.json`: ベース（Chrome向け）マニフェスト。リポジトリ直下をそのまま Chrome に読み込むことも可能です。
- `manifests/firefox.override.json`: Firefox 向けの `browser_specific_settings`（Gecko ID / 最小バージョン / データ収集宣言）差分。
- `src/blocker-main.js`: `MAIN` ワールドで `fetch` / `XMLHttpRequest` / `navigator.sendBeacon` をフックし、テレメトリ送信をダミー `200 OK` で無害化。
- `src/bridge-isolated.js`: `ISOLATED` ワールドで `storage.local` の ON/OFF 設定をページ側へ同期。
- `src/popup.html` / `popup.js` / `popup.css`: 拡張機能ポップアップの ON/OFF トグルおよび未許可サイト権限のリクエスト UI。
- `scripts/build.mjs`: `dist/chrome`・`dist/firefox` と配布用 `.zip` を生成するビルドスクリプト（外部依存なし）。

## ビルド方法

Node.js (v18+) があれば外部パッケージのインストールなしでビルドできます。

```bash
npm run build
# または
node scripts/build.mjs
```

実行すると `dist/` に以下が出力されます。

- `dist/chrome/` および `dist/x-algorithm-blocker-chrome-v1.0.0.zip`
- `dist/firefox/` および `dist/x-algorithm-blocker-firefox-v1.0.0.zip`

文法チェックと Firefox 向け静的検証（`web-ext lint`）：

```bash
npm run check
npm run lint:firefox
```

## ローカルでの動作確認

### Chrome / Edge / Brave
1. `chrome://extensions` を開き、右上の **デベロッパーモード** を有効化。
2. **パッケージ化されていない拡張機能を読み込む** から `dist/chrome`（またはリポジトリ直下）を選択。

### Firefox
1. `about:debugging#/runtime/this-firefox` を開く。
2. **一時的なアドオンを読み込む** から `dist/firefox/manifest.json` を選択。
3. インストール後に `x.com` へのアクセスが未許可になっている場合は、拡張機能ポップアップの **アクセスを許可** ボタン（またはツールバーのパズルアイコン →「`x.com` で常に許可」）から許可してタブを再読み込みしてください。

## 配布方法

- **Chrome Web Store**: `dist/x-algorithm-blocker-chrome-v1.0.0.zip` を Developer Dashboard にアップロードして審査・公開（または限定公開）。
- **Firefox Add-ons (AMO)**: `dist/x-algorithm-blocker-firefox-v1.0.0.zip` を Add-on Developer Hub にアップロード。「このサイト上 (Listed)」で公開配布、または「自己配布 (Unlisted)」で署名済み `.xpi` を取得して GitHub Releases 等で配布できます。
- **GitHub Releases**: ビルドした Chrome 用 `.zip` と、AMO で署名済みの Firefox 用 `.xpi`（またはソース `.zip`）をリリース添付ファイルとして公開します。
