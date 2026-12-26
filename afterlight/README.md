# 澳門夜行 · Macao Afterlight

原創第三身城市遊戲工程試玩版。由新口岸羅馬街出發，街道依據 OpenStreetMap，店名、外牆、人物、任務及城市生活屬創作。部分高度、路闊、街具及地形仍是估值。不可作導航依據。

## 在 Mac 本機執行

使用既有外置專案的 afterlight 目錄。先掛載 Ext，然後在此目錄執行以下指令。

```zsh
source tools/ssd.zsh && npm ci --ignore-scripts --no-audit --no-fund && npm run dev
```

Node.js 24 或以上。開啟 Vite 顯示的本機網址，以 Control-C 結束。正式輸出使用 npm run ci。npm run verify 會再執行已建置版本的 Chromium 離線測試，需先用 npx playwright install chromium webkit 安裝外置瀏覽器。ENGINE=webkit node tools/smoke.mjs 執行 WebKit 同一流程。

WASD 移動，拖曳轉向，Shift 跑步，空白跳躍、跨越或煞車，近車按 E 上落車，Esc 暫停。手機左側搖桿及右側拖曳可同時使用。地圖、故事及動作開發狀態見 STATUS.md。iPhone 需實機驗收。

## 資料和證據

- [地圖和授權](public/GEODATA.txt)。[壓縮資料庫](public/macao.json.gz)採 ODbL 1.0。引擎與套件見 [第三方授權](public/THIRD-PARTY.txt)。
- [設計及驗收](design/owner-scope.md)、[公開影片研究](design/gameplay-study.md)、[街道剖面](design/street.md)和[離線邊界](design/offline.md)。
- [GIS 轉換](tools/gis/pack.py)與[打包](tools/gis/publish.py)使用外部虛擬環境。輸入來源版本已記錄在 evidence/intake/osm.json。
- [編譯 C++17](tools/compile-kernel.sh)使用 Clang 及 Python ziglang 0.14.1。原生和 WASM 共同檢查道路轉彎、層高和退化節點。
- 實景驗收、交接包、正式站及實機測試分開記錄。初期遊戲畫面均不得當作正式還原證明。
