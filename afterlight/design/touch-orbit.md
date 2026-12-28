# 手機搖桿同轉鏡延遲

## 操作

從主選單按「開始遊戲」，揀羅馬街，見到街道即刻開始。Chromium CDP 同時喺左下角搖桿同 3D 畫布按下兩隻手指，兩隻都未放開就推搖桿向前，再喺畫布橫掃 450 CSS px。12 個移動指令以獨立時鐘每隔約 13 ms 發出，唔等上一個指令完成。影像喺最後一輪兩指放開後先儲存，避免截圖本身造成停頓。唔改場景、玩家、遊戲時鐘、事件時間或者 GPU 狀態。

每次用新瀏覽器上下文，按正常入口開啟。預設 CSS 畫面 951 × 669、DPR 3，實際緩衝大小由畫布讀出。預設一輪。LAPS=12 係連續行走轉向，會保留前面每輪嘅位置同角度。撞牆而未能實際行過 0.5 m 嘅一輪無效。兩種方式分開記錄。

## 重現

喺 afterlight 用未存在嘅輸出目錄。

```sh
node tools/hero/touch-orbit.mjs dist "$TMPDIR/gesture-normal"
LAPS=12 RATE=4 node tools/hero/touch-orbit.mjs dist "$TMPDIR/gesture-continuous"
SITE=https://penny323mo.github.io/GTAMO-play/play/ node tools/hero/touch-orbit.mjs dist "$TMPDIR/gesture-pages"
SITE=https://gtamo.vercel.app/play/ node tools/hero/touch-orbit.mjs dist "$TMPDIR/gesture-vercel"
```

SITE 只接受以上兩個遊戲入口。遠端清單同頁面雜湊必須互相吻合，亦要綁定指定本機封裝。傳入 `-` 可以單獨檢查線上版本。預設即時開始。WARM=1 另加 450 ms 暖機，GL=1 強制 WebGL2，RATE=4 限制 Chromium 渲染進程嘅 CPU。

## 證據邊界

- 每輪檢查兩個不同 pointer ID、可信觸控事件、第二指按下後先開始推搖桿、真正有兩隻手指同時移動期間嘅觸控樣本、無取消同無鍵盤。要見到速度超過 0.1 m/s、位置變化超過 0.005 m、轉角變化超過 0.025 弧度、相機水平移動超過 0.02 m。每輪總轉角必須大過 0.5 弧度。未達到嘅測試要保留紀錄，唔當作有效樣本。
- `report.json` 記錄兩指同時按住時嘅畫面數、移動同轉鏡首個可觀測反應、相鄰 RAF 間隔、長幀及緩衝大小。`boundaryGaps` 保留跨越按鍵邊界而超過 50 ms 嘅間隔。`session` 從第一幅到最後放手之後一個 RAF，包含各輪之間嘅空檔。原始觸控、相機、位移、提交同 RAF 數據喺 `trace.json`，可核對 SHA-256。
- 事件到遊戲提交只量到程式反應。瀏覽器合成、觸控硬件、真機顯示時間、GPU 熱力及長時間穩定幀率都要另驗。CPU 節流亦模擬唔到 iPhone GPU。
