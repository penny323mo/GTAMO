# 澳門夜行 · Macao Afterlight

原創第三身城市遊戲工程試玩版。由新口岸羅馬街出發，街道依據 OpenStreetMap，店名、外牆、人物、任務及城市生活屬創作。部分高度、路闊、街具及地形仍是估值。不可作導航依據。

## 試玩

在遊戲網址後加 `?view=create` 可直接建立角色。揀面形、眼、鼻、嘴、耳、髮型及衣着配色，拖動人物可旋轉視角。選「身型」調整身高、肥瘦、肌肉和肩闊。按住「對比」可睇編輯前嘅造型，按「完成造型」保存到本機並落街。資料只限同一瀏覽器同一網站。

一般入口係單人街道。遊戲中可重新開啟創角或人物檢視。舊版車輛同市民測試保留喺 `?mode=lab`。道路和建築正在逐段校對。角色設計、素材授權及覆核方式見 [創角規格](design/hero/creator.md)。

## 在 Mac 本機執行

使用既有外置專案的 afterlight 目錄。先掛載 Ext，然後在此目錄執行以下指令。

```zsh
source tools/ssd.zsh && npm ci --ignore-scripts --no-audit --no-fund && npm run dev
```

Node.js 24 或以上。開啟 Vite 顯示的本機網址，以 Control-C 結束。正式輸出使用 npm run ci。npm run verify 會再執行已建置版本的 Chromium 離線測試，需先用 npx playwright install chromium webkit 安裝外置瀏覽器。ENGINE=webkit node tools/smoke.mjs 執行 WebKit 同一流程。

WASD 移動，拖曳轉向，Shift 跑步，空白跳躍、跨越或煞車，實驗模式近車按 E 上落車，Esc 暫停。手機左側搖桿及右側拖曳可同時使用。地圖、故事及動作開發狀態見 STATUS.md。iPhone 需實機驗收。

## 資料和證據

- [地圖和授權](public/GEODATA.txt)。[壓縮資料庫](public/macao.json.gz)採 ODbL 1.0。引擎與套件見 [第三方授權](public/THIRD-PARTY.txt)。
- [設計及驗收](design/owner-scope.md)、[公開影片研究](design/gameplay-study.md)、[街道剖面](design/street.md)和[離線邊界](design/offline.md)。
- [GIS 轉換](tools/gis/pack.py)與[打包](tools/gis/publish.py)使用外部虛擬環境。輸入來源版本已記錄在 evidence/intake/osm.json。
- [編譯 C++17](tools/compile-kernel.sh)使用 Clang 及 Python ziglang 0.14.1。原生和 WASM 共同檢查道路轉彎、層高和退化節點。
- 實景驗收、交接包、正式站及實機測試分開記錄。初期遊戲畫面均不得當作正式還原證明。
