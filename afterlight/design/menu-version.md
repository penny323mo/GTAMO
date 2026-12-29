# 選單右下角版本與舊入口

主選單、街道載入同暫停時，安全框右下角顯示目前開啟嘅遊戲版本。用 package.json 同一個發行號，封裝前放入 HTML，JavaScript 未完成、網絡慢、離線權限被拒都可以讀到。已核對快取、控制器、目前文件及清單後，加上該次發行嘅八位 build 短碼。等待安裝嘅 worker 唔可以改動已經開咗嘅版本號。角色、街道、駕駛和向導無常駐版本水印。

首個帶標號嘅發行定為 v0.2.0。數字表示發行次序。同一發行期間封裝內容變過，用短碼分辨。公開站點及離線入遊戲必須一致。橫向、直向、細屏、安全邊及分屏驗收外框、按鈕、版權及截圖，暫停畫面長列表可捲，號碼固定並唔攔截觸控。

## 2026-12-29　固定入口及主選單更新時間

- Public UI only 基線為私人 `ee6ca5340b6ccbeb2b9580a0dff22a414ced0141`，已從乾淨輸入重建至 `146cbb27ed522846fb1e` 並與已發佈檔逐位相符。這次只移植選單與離線更新，保持該版遊戲內容。獨立封裝 `c8bfe337476dc262aed5`，63 個資產及 sw.js、version.json。更新時間為 2026-12-29T06:29:27.536Z（澳門 14:29），source 為 5e0981c507a280c3291ad06e5948778729d4246d2564dbcf7c88f62ea9d8e2c9。私人 main 嘅人物及車輛實驗沿用獨立驗收。
- 開發時 `npm run build` 自動根據遊戲輸入更新 release-time.json，將它同一批提交。CI 與 Vercel 只驗證並沿用同一個時間。相同資產、離線重開、轉時區唔會改時間。版本短碼仍取自當前文件核實後嘅快取。時間係發行內容封裝時間，並非打開遊戲時間。
- 固定遊戲入口 `/play/` 連線及回到主選單即用獨立請求查核線上版本。伺服器回應只用來選擇目標，仍由既有 service worker 逐檔核對。唔會重載遊戲、設定、任務選擇或背景分頁。自動換頁失敗有防循環保護。
- 每次發佈另用 `node tools/stage-entry.mjs <核准封裝ID> <全新外置目錄>` 準備三份已核實的遊戲檔案及額外網絡入口 `/latest/`。該頁面只可在公開雙站運作，核對即時及指定版清單、入口、worker 和 JS/CSS 回應，完成先轉去該版。失敗時提供可離線開啟嘅一般入口。保留 GTAMO-play 所有既有 `play/<build>/`。玩家加入主畫面請用固定 `/play/`，指定版書籤永遠保留該版。
- 重現 `ENGINE=webkit node tools/hero/refresh-menu.mjs FIRST_DIST NEXT_DIST NEW_DIRECTORY`。WebKit、Chromium 均由 66f4f5ad683d137cb2d0 斷線後復線轉至 c8bfe337476dc262aed5，同網址各一次重載、零頁面錯誤並入街。Mac WebKit 另測原公開版到新選單，舊局持續、設定未丟、文化中心存檔及離線可用。未驗 iPhone 真機。

### 2026-12-29　Safari 入到主選單先收藏

- 公開編譯 195380fc21d2a962b4f4，更新時間為澳門 15:03。公開 main 8f066e282998515f6ae5e6790b66660ed94f06e4。保留全部 12 個舊版本，共 754 個歷史檔案。無把私人玩法候選混入公開樹。
- 原本驗證後轉到指定版，收藏就會記住當日版本。現在只有驗證入口加上 #latest。進入遊戲時用指定版作 base，將地址列還原到 /latest/，唔會等離線安裝完成。裝置冇網絡時，遊戲內返回主選單重用已安裝內容。/latest/ 為連線核對入口，獨立開啟要上網。主畫面使用 /play/ 嘅 manifest 同現有離線更新機制。舊有指定版書籤需要換一次。
- 測試用 node tools/hero/bookmark-menu.mjs webkit NEW_TREE NEW_OUTPUT PRIOR_TREE，再用 chromium 同另一個輸出目錄。Mac WebKit、Chromium 同一書籤由 33004c59d0875500e20c 轉到 195380fc21d2a962b4f4，離線返回、操作圖示及直接指定版本均正常。兩站正式連線 WebKit 各核實 63/63 個封裝資產，由主選單入羅馬街，無 HTTP 及頁面錯誤。證據在 output/gameplay-quality/release-195380fc。未驗 iPhone 真機。

### 2026-12-29　恢復主選單

- 公開 main `63ad3d757141bc3837dfa4235cb6090db3cd6c89`，`v0.2.0 · b1cbca6f`，澳門 15:33，兩站匿名 Mac WebKit 各自核對 63 項之後入羅馬街。選單和入街記錄見 `output/gameplay-quality/release-b1cbca6f/{ghTab33,vcTab33}`。保留 819 個舊版本檔，公開套件只更新兩個 UI 模組，未包含私人玩法實驗。
- `/latest/` 有固定資產根目錄。分頁恢復、重新連線或開住主選單時，查同站 `/play/version.json` 嘅新收據。版本不同就返入口由頭再核對，唔向固定版 worker 要下一版。中斷後防止循環，切出去再返回可重試。指定版、認證回調、區域選擇、設定、遊戲進行中及離線都唔自動跳走。
- `node tools/hero/bookmark-menu.mjs webkit NEW_TREE NEW_OUTPUT PRIOR_TREE resume`，同樣用 chromium 試。原本斷網換版再上網 9.5 秒都無轉，改後原分頁由 30fa992f 進入 b1cbca6f。真機及真正 BFCache 生命週期未驗。部署前已開嘅分頁或指向舊版嘅安裝須重新由固定網址開啟。CDN 更新未到達、離線或伺服器驗證失敗時，無法保證取得最新內容。
