# Duo 窄直向街上物件提示

## 來源及重現

2026 年 12 月 28 日，公開封裝 `a670592f53a88009eddd` 的 WebKit 及 Chromium 圖片在 382 × 580 顯示「有轆垃圾桶」蓋到角色右手和大腿，385 × 571 分屏亦有同樣問題。舊版只核對主要按鈕有沒有互相遮擋。非互動的 `#context` 沒有納入，因而通過。

## 驗收及做法

1. 以獨立瀏覽器進入本機封裝，從主選單到觀音像海濱休憩區，用預設人物和真實物件，不改座標、存檔、相機、輸入或遊戲狀態。沿用 `duo-sizes.mjs` 的十種視窗，每張量度實際元素邊界並存圖。在窄直向，依原圖保留寬度 30% 至 51%、高度 37% 至 74% 的人物區。這個範圍只用來回歸站立初始鏡位。
2. 「有轆垃圾桶」需全文可見，不可蓋人物區、地名、狀態列、小地圖、搖桿、跳躍、跑步、互動及署名，並留在四邊安全區內。按鈕維持至少 44 × 44 CSS px 並可點擊。以原有互動按鈕拿起物件，確認按鍵切換及放低。
3. 只動街上窄直向提示定位。保留原有物件、按鈕、訊息、行車、角色建立、其他模式及大小屏幕手勢。橫向及內屏原有位置作對照。以原有巴士操作檢查確認油門、煞車倒車、切換視窗與小地圖。
4. 先用原封裝重現，再用相同探測覆核。WebKit 原始邊距及 Chromium CDP 非對稱人工邊距分開記錄。Playwright 測試屬桌面瀏覽器模擬，未作 iPhone 真機或發熱驗收。

## 修正及限制

原先 `#context` 置中並在底部操作區之上預留 213 CSS px，短直向時剛好落在人物身上。沿用窄直向的媒體查詢，只有街上步行 `data-controls=walk` 把提示右邊對齊既有安全距離，左邊不越過畫面中線右方 12 px。保留原有底部淨空，並令提示下緣最高到可見高度的 47% 處，初始鏡位可見手部與垃圾桶。這是畫面位置提示，沒有將文字綁定到任何模型座標。步行時其他提示亦沿用右側並容許換行。格鬥、持物、駕駛和角色建立的樣式沒有修改。

從 `f21dd1a` 原封裝重現，修正後此單項本機封裝為 `a56f4284a719af56cc9c`。WebKit、Chromium，以及 Chromium 人工邊距三組均由 4/10 個視窗遮擋降至 0/10。未動的六個橫向或內屏提示矩形每組均相同。兩個封裝三組都能實際點按拾起，再點按放低。60 張對照圖的尺寸及 SHA-256 全部核對。各組下表的左上角座標以 CSS px 計，提示寬 86.41、高 33，保留全文。

| 瀏覽器及尺寸 | 原位置 | 修正後 |
| --- | --- | --- |
| WebKit 382 × 580 | 148，315 | 280.59，239.61 |
| Chromium 382 × 618 | 147.80，353 | 280.59，257.47 |
| Chromium 人工邊距 385 × 571 | 149.30，295 | 258.59，235.38 |

WebKit 382 × 580 另作約 14 秒遊戲時間站立觀察，840 次顯示取樣均為步行拾物提示，與保留區重疊 0 次，期間沒有改變互動模式。沿用原有兩個瀏覽器各 70 組版面、20 組步行及巴士操控尺寸、兩次導覽切換及一條巴士操作流程。兩邊都錄到煞車停定後 17 個 N 波取樣，再到 R 波，旋轉後舊觸點無重新啟動。另核對該兩批 124 張截圖雜湊。Duo、踏板、鏡頭、街上操作及小地圖相關 Node 測試共 35 項通過。這些取樣只涵蓋指定場景，沒有驗收所有動態視角和人物位置。

## 重播命令

在 `afterlight` 執行。每次用全新輸出目錄，先在獨立基線副本只加入探測工具，再於修正後重播。

```sh
npm run build
mkdir -p output/playwright
ENGINE=webkit node tools/hero/duo-hint.mjs dist output/playwright/hint-webkit
ENGINE=chromium node tools/hero/duo-hint.mjs dist output/playwright/hint-chromium
ENGINE=chromium INSETS=1 node tools/hero/duo-hint.mjs dist output/playwright/hint-chromium-insets
for engine in webkit chromium
do
  ENGINE="$engine" node tools/hero/duo-drive.mjs dist "output/playwright/drive-$engine"
  ENGINE="$engine" node tools/hero/duo-layout.mjs hint15
done
node --test --test-concurrency=1 tests/duo-{stick,viewport}.test.mjs tests/{street-play,street-radar,guide-street-play,drive-readout,pedals,driver-follow,garage-drive-input}.test.mjs
```
