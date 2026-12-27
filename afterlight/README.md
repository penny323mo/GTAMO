# 澳門夜行 · Macao Afterlight

原創第三身城市遊戲工程試玩版。由新口岸羅馬街出發，街道依據 OpenStreetMap，店名、外牆、人物、任務及城市生活屬創作。部分高度、路闊、街具及地形仍是估值。不可作導航依據。

## 試玩

在遊戲網址後加 `?view=create` 可直接建立角色。揀面形、眼、鼻、嘴、耳、髮型及衣着配色，拖動人物可旋轉視角。選「身型」調整身高、肥瘦、肌肉和肩闊。按住「對比」可睇編輯前嘅造型，按「完成造型」保存到本機並落街。資料只限同一瀏覽器同一網站。

直接開 [GitHub Pages](https://penny323mo.github.io/GTAMO-play/) 或 [Vercel](https://gtamo.vercel.app/) 就可以落街，毋須登入。兩個網站各有獨立嘅本機存檔同離線快取。舊實驗場保留喺 `?mode=lab`。遊戲中仍可開啟創角或人物檢視。道路和建築正在逐段校對。角色設計、素材授權及覆核方式見 [創角規格](design/hero/creator.md)。

### 落街操作

- 試駕巴士可以用 `?start=zone-b` 喺新城 B 區公共停車場巴士前門起步。按「揸巴士」，用「油門」前進同左邊搖桿轉彎，煞停後撳「落車」。亦可以由美高梅南面沿街行過去。試駕入口唔會改寫上次儲存嘅導覽站。

- 羅馬街起步位附近有汽水罐。行近物件按「執起」，再按「掟出」，或者按「放低」。沿行人路靠近車位，可以試街邊垃圾桶。
- 行近綿羊仔或私家車嘅車門，按「騎車」或「上車」。左邊搖桿控制方向及倒車，右邊按「油門」前進，按「煞車」停低。等「落車」亮起並確保有空位先落車。
- 起步點前面 B1 嘅酒紅色私家車係自用車，初始有 300 遊戲幣。上車後跟左上角方向同距離，去羅馬街北面第二個停車場斜口。車頭或車尾對正斜口，停定後按「維修」睇報價，再按「確定」先扣款。完全壞車可以喺羅馬街付 35 拖車，另預留 120 維修。呢個係遊戲內虛構服務。
- 同一網站、同一瀏覽器會記住自用車車損、餘額、未用完嘅拖車收據同上次到達嘅導覽起點。重開後自用車泊返 B1。網址指定嘅起點優先，例如 `?start=roma`。暫停選單可以查看儲存狀態，其他分頁已更新時會保護原檔。
- 路邊有可以停靠嘅車駛近時，按「截車」，等司機停定再行近車門。收車後原本嘅車流會讓路。
- 行近街坊可傾偈。交手時可以出拳、踢腿、格擋或閃避，捉到時機按「反擊」。遊戲內嘅街名按鈕可打開導覽，跳至另一個起步點。
- 鍵盤用 WASD 移動或駕駛，拖曳轉鏡，Shift 跑步或畀油，空白跳躍、跨越或煞車，E 互動，H 截車、取消或放低物件，R 拖車或維修。F 出拳或反擊，G 踢腿，Q 格擋，C 閃避，M 導覽，Esc 暫停。

## 在 Mac 本機執行

使用既有外置專案的 afterlight 目錄。先掛載 Ext，然後在此目錄執行以下指令。

```zsh
source tools/ssd.zsh && npm ci --ignore-scripts --no-audit --no-fund && npm run dev
```

Node.js 24 或以上。開啟 Vite 顯示的本機網址，以 Control-C 結束。正式輸出使用 npm run ci。npm run verify 會再執行已建置版本的 Chromium 離線測試，需先用 npx playwright install chromium webkit 安裝外置瀏覽器。ENGINE=webkit node tools/smoke.mjs 執行 WebKit 同一流程。

手機左側搖桿及右側拖曳可同時使用。地圖、故事及動作開發狀態見 STATUS.md。iPhone 需實機驗收。

## 資料和證據

- [地圖和授權](public/GEODATA.txt)。[壓縮資料庫](public/macao.json.gz)採 ODbL 1.0。引擎與套件見 [第三方授權](public/THIRD-PARTY.txt)。
- [設計及驗收](design/owner-scope.md)、[公開影片研究](design/gameplay-study.md)、[街道剖面](design/street.md)和[離線邊界](design/offline.md)。
- [GIS 轉換](tools/gis/pack.py)與[打包](tools/gis/publish.py)使用外部虛擬環境。輸入來源版本已記錄在 evidence/intake/osm.json。
- [編譯 C++17](tools/compile-kernel.sh)使用 Clang 及 Python ziglang 0.14.1。原生和 WASM 共同檢查道路轉彎、層高和退化節點。
- 實景驗收、交接包、正式站及實機測試分開記錄。初期遊戲畫面均不得當作正式還原證明。
