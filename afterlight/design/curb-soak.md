# 同頁反覆上落車與原地轉鏡

`tools/hero/curb-soak.mjs` 量度同一頁、同一個存檔、同一架車連續 12 次上落嘅資源變化。另有 `curb-latency.mjs` 用新瀏覽器量首次上車。兩種量測各自保留原始用途。

## 執行

喺 afterlight 根目錄以 Node.js 同已安裝嘅 Playwright 執行。指定已封存嘅本機遊戲目錄，輸出用獨立新目錄。以下兩次比較按順序進行，每次只開一個瀏覽器、一頁。WebKit 可另設 `ENGINE=webkit`，冇 Chromium 嘅 CDP 記憶體讀數。

```sh
set -e
: "${TMPDIR:?set TMPDIR}" "${STAGE:?set STAGE to the sealed game directory}"
tool=tools/hero/curb-soak.mjs
node --check "$tool"
out=$(mktemp -d "$TMPDIR/GTAmo-curb-soak.XXXXXX")
ENGINE=chromium GL=0 node "$tool" "$STAGE" "$out/auto"
ENGINE=chromium GL=1 node "$tool" "$STAGE" "$out/webgl"
printf '%s\n' "$out/auto/report.json" "$out/webgl/report.json"
```

預設以遊戲自動選擇 renderer，實際結果見 `arrival.backend`。第二次經遊戲已有嘅 `renderer=webgl` 選項選擇 WebGL2。每次檢查 version.json、封存檔案、sw.js 同實際收到嘅入口頁。只用 127.0.0.1，拒絕 SITE 及外部 HTTP 請求。保留 service worker、離線安裝、交通、自動解像度、遊戲音效同所有正常玩法。工具唔錄音、唔錄影、唔開瀏覽器 trace，亦唔改時鐘、傳送角色、強制垃圾回收或加入 CPU 限速。

從正常新遊戲選羅馬街，等街景同離線安裝完成，用 W、D 行到車位 6601。每輪用畫面上嘅互動掣真實觸控上車及落車，等門動畫結束，落車後經畫布兩次同向拖曳各 524 CSS 像素，合共約 360°。每個階段再等 24 個實際遊戲畫面先取樣。核對 24 次可信觸控與對應車輛轉換、12 次鏡頭轉動、原地位置、同一分區、連續幀編號及無 context loss。偶爾街坊行近時會等候原本嘅車門選項再出現。

## 報告

- `complete` 表示量測程序完成。失敗時會保留已回收嘅樣本、最後狀態及 failure，並以非零狀態離開。成功亦要睇 `review`、`trends` 同原始樣本。
- `samples` 共 36 組，分為 board、exit、turn。每組保存 Three.js 幾何與材質貼圖數、draw calls、三角形數、相機移動、畫面尺寸、延遲、資源計數及記憶體。screen、window、visual、css 同 DPR 屬 951 × 669、DPR 3 嘅觸控模擬環境。buffer 係 canvas 像素，WebGL2 另讀 drawingBuffer。讀數唔代表實體手機面板或 GPU 記憶體容量。
- `timing` 彙總各階段顯示幀間距、超過 50 及 100 ms 次數、最慢幀同觸控至模式轉換延遲。監察點係遊戲 render 返回後嘅 diagnostics 更新。press 另有事件派送時間、切換格、下一個 RAF。呢啲數值唔等於硬件完成顯示。長任務支援情況見 `audit.longTasks`。
- Chromium 用 `Performance.getMetrics` 及 `Memory.getDOMCounters` 讀 JS heap、文件、DOM 節點同事件監聽數。WebKit 對應 memory 為 null。唔做 heap snapshot。頁面只保留當前狀態、一個量測階段同固定 4,096 格時間緩衝。等待用嘅 JSHandle 會即時釋放，完整報告喺 Node 端組裝。
- 以 WeakSet 配對 WebGL 建立與刪除、WebGPU buffer 及 texture 建立與 destroy。Balance 係已觀察到建立而未見顯式釋放嘅數目。自然回收、引擎快取及瀏覽器內部配置都會影響結果。pipeline、shader module 同 bind group 只記建立呼叫次數。無支援嘅方法唔會當成已驗證，實際活動見 `coverage`。
- 三種階段分開比較，第 1 至 3 輪作暖機。第 4 至 12 輪每三輪取一個低位，另計尾三輪中位數減頭三輪中位數，以及所有兩點斜率嘅中位數。三個低位連續升高而兩個趨勢值均為正數會列入 `review`。要連同 buffer 尺寸變動、場景串流、正常 GC 同其他資源數一齊判讀。單次上升或冇提示都唔足以證明有無洩漏。
