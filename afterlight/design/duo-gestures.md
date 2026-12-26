# iPhone Duo 街頭手勢回歸

適用於已封存、有 `version.json` 嘅網頁版。由 `afterlight` 目錄順序執行，沿用專案嘅 Playwright 同瀏覽器。預設 `RELEASE=dist`，可改為另一個發行資料夾。每個引擎同一標籤只可跑一次，重跑要換標籤保留舊證據。

```sh
RELEASE=dist ENGINE=chromium node tools/hero/duo-gestures.mjs duo-local-01
RELEASE=dist ENGINE=webkit node tools/hero/duo-gestures.mjs duo-local-01
```

本機由 `tools/static.mjs` 開短暫 loopback，路徑為 `/GTAMO-play/`。另可指定以下兩個免登入公開入口，仍須有對應版本嘅本機檔案。每次載入都會比對來源站、build 及檔案清單。只有本機檔案會逐一讀取及計算 SHA-256，遠端比對只可以證明收到相同版本清單。

```sh
RELEASE=dist SITE=https://penny323mo.github.io/GTAMO-play/ ENGINE=chromium node tools/hero/duo-gestures.mjs duo-pages-01
RELEASE=dist SITE=https://gtamo.vercel.app/ ENGINE=webkit node tools/hero/duo-gestures.mjs duo-vercel-01
```

## 量度範圍

[WebKit 公布嘅 Safari 27.1 視窗尺寸](https://webkit.org/blog/18486/) 以 CSS 像素計。代號尾碼 S 同 L 分別代表 SVH 及 LVH。

|代號|視窗|闊度|SVH|LVH|
|---|---|---:|---:|---:|
|op|外屏直向|382|580|618|
|ol|外屏橫向|594|368|406|
|ip|內屏直向|669|867|902|
|il|內屏橫向|951|585|620|
|split|內屏並排時每個視窗|385|571|609|

兩個引擎各試 11 次跨屏或轉向，包括闊度只差 3px 嘅分屏轉外屏，另有 5 組同闊度工具列雙向收放，共 21 組。每組重新進入同一街段，避免上次試跑距離影響下一組。測試以 `?diagnostics=1&renderer=webgl` 進入街頭，觀察 DOM、受信任嘅瀏覽器事件及畫布現用 shader。每次轉換前後核對 CSS、WebGL2 framebuffer、GL viewport 及透視矩陣。矩陣焦距比例對畫布闊高比嘅相對誤差必須低於 0.00001。原始證據保留事件時間、幀數、指針及觸點 ID、角色座標、速度、鏡頭偏航角、搖桿狀態同遊戲畫面。

## Chromium

- 用 CDP `Input.dispatchTouchEvent` 同時按住方向、跑掣及街頭畫面，觸點 11、12、13。前推 43px，橫拖鏡頭 24px。實際奔跑速度超過 4 米／秒，偏航角改變 0.144 弧度。
- 跨屏後第 8 幀驗證停定，舊指再移動 14px 同 19px 要冇作用。用新觸點 21、22、23 重新跑同轉鏡，之後先鬆開延遲嘅三個舊指，仍要保持新操作。單獨鬆跑掣時必須轉走路，其餘手指鬆開後再驗 8 幀無殘留。舊版本若未清除按掣會先留圖及記失敗，再送取消事件以免污染下一組。
- 只收放工具列時要維持按住嘅搖桿、跑步同轉鏡，測試同組舊指橫拖 19px 能否繼續帶動鏡頭。
- 另試系統取消、頁面凍結恢復、離頁返回，再各自重試三指操作。只有瀏覽器確實報告 `pageshow.persisted` 才可當作 BFCache 還原。

## WebKit 及限制

WebKit 用 Playwright 真正支援嘅單指 tap，跳起超過 0.18m 後改尺寸，落地後再跳，驗橫向位置同鏡頭無漂移。此引擎無使用 CDP 或人手製造 DOM 事件，唔涵蓋多指按住或凍結。兩個引擎均係桌面 Playwright、行動視窗模擬、DPR 1、WebGL2。實機 Safari、真實摺合、系統工具列動畫、雙視窗並行、鉸位、瀏海安全區、觸控延遲、WebGPU、溫度同持續幀率仍須另驗。

每次報告及 PNG 儲存於 `evidence/hero/<標籤>/duo-<引擎>/`。只接受 `report.json` 內 `complete=true` 兼程序結束碼 0。未到達嘅步驟不能算通過。

## 分項重跑

```sh
CASE=opS-ilS RELEASE=dist node tools/hero/duo-gestures.mjs duo-unfold-01
CASE=opL-opS RELEASE=dist node tools/hero/duo-gestures.mjs duo-toolbar-01
CASE=gestures RELEASE=dist node tools/hero/duo-gestures.mjs duo-primary-01
CASE=lifecycle RELEASE=dist node tools/hero/duo-gestures.mjs duo-resume-01
```

`CASE` 可指定一組轉換、`gestures`、`lifecycle`、`cancel`、`freeze` 或 `history`。WebKit 只提供轉換及 `gestures`。分項會提供 `scope` 同 `selectedComplete`，同時保留 `complete=false`，唔可作全套通過。收放工具列後除咗保留跑步，亦要求搖桿向量比例同輸入 14/43 嘅絕對差小於 0.001，防止跑速正常但橫向轉向失準。

[Chrome 頁面生命週期](https://developer.chrome.com/docs/web-platform/page-lifecycle-api) 以瀏覽器實際報告為準。凍結測試用 Playwright 啟動同一個 Chromium，喺臨時瀏覽環境開空白前景分頁。觀察受信任嘅隱藏、freeze、resume 同重新顯示事件，逐一核對先後次序及可見性。切回遊戲後先驗證搖桿同跑掣歸零，再鬆手。若遊戲自動暫停，會實際點按「繼續遊戲」。測試只操作自己新開嘅瀏覽器，結束時關閉臨時頁面。

歷史測試進入 \`about:blank\`，喺空白頁鬆手再返回。同源遊戲頁嘅臨時 \`sessionStorage\` 鍵 \`duo.history\` 只記錄離頁同返回事件，避免舊文件銷毀時遺失觀測資料。必須有受信任嘅 pagehide 同 pageshow。腳本容許 Chromium 按正常機制選擇可否使用上一頁快取。即使頁面重新載入成功，仍要另外查看 `fromBFCache` 先可以判斷有冇命中。
