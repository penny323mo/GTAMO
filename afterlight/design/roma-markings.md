# 羅馬街標線同街牌

## 要求同驗收

保留地圖長度 137.68 米及往冼星海嘅單向車道。由 `romaBays(romaCurb)` 產生全部車位同共用分隔線，連空車位。油漆唔可以重疊或穿上行人路。兩個過路位中心 X 分別為 9.17 同 123.41 米，STOP 字中心 127 米，東口停車線 129.72 米。車庫、校門、行人過路同車行空間唔加入剛體。街牌須有中葡字樣同實體厚度，渠蓋要有金屬邊、坑紋同排水槽。遊戲用公開資料作觀察，唔匯入影像。

## 設計

車位行列嘅外輪廓由每格四角求凸包。車列外框向內收一個線寬，內部斜分隔線按相鄰車位中點切到內框。全行共用一條分隔線，車格方向以停泊幾何為準，唔受個別反向停泊電單車影響。停車字樣採用手繪幾何輪廓。相同物料共用幾何批次，油漆表面加入程序式磨蝕，路牌、柵欄同渠蓋用實體幾何。

## 接入與座標

`createMarkings()` 回傳一個 Three.js Group，有 `dispose()`。以世界原點加入羅馬街，唔需要逐幀更新或註冊碰撞器。瀝青面 Y = 0，行人路 Y = 0.105。過路線以整個寬度內最窄嘅路緣計算。油漆面高 3.4 mm，排水格同井蓋凸起少於 17 mm。卸載時先由場景移除，再呼叫一次 `dispose()`。重複釋放亦安全。唔共用其他模組嘅地圖、材質或碰撞器。

本模組合併成四個 mesh。所有路線同字母共用一個油漆批次。渠蓋與柵欄共用一個鑄鐵批次，兩塊路牌共用支架同底板批次，另一批繪製白瓷藍字。字樣由系統字型即時繪於 Canvas，啟動遊戲時需要瀏覽器 DOM。純 Node 幾何測試無字型畫面，文字核對以瀏覽器為準。

## 依據與缺口

2026-12-26 覆核。位置係羅馬街世界 X/Z 米制座標。以下連結屬 [交付調查](roma/delivery/observations.json) 同 [補查](roma/followup/observations-2026.json) 入面嘅公開研究來源。除已列日期，影片拍攝、上載及修訂時間全部未明。未獲影像、配樂、肖像或圖文再用權。幾何、字形排版及貼圖為獨立創作，原片無匯入遊戲。

| 來源 | 可見資料 | 保留缺口 |
|---|---|---|
| [OSM 羅馬街 170528195](https://www.openstreetmap.org/way/170528195/history/9) 及 [街道資料](roma/delivery/geometry.json) | 單向、瀝青、兩個過路節點 14055962200 同 14055995805、往前停車節點 14055995806。以 public/macao.json.gz 投影後嘅數字為準。資料快照 2026-12-25 21:21:35 UTC | 只確認節點。停車節點未能證明停車線位置。闊度、油漆厚度、斑馬線條數、路緣及 STOP 排版都係模型估值。© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，ODbL 1.0 |
| [roma26 第 92 秒](https://www.youtube.com/watch?v=nZVxIc-1pFM&t=92s) 及 [第 122 秒](https://www.youtube.com/watch?v=nZVxIc-1pFM&t=122s)，2026-12-21 發佈 | 由冼星海沿恆基側向西，白色單柱中葡街牌、黃色邊、去水格、STOP 同過路白紋。恆基轉角另有藍白牆牌 | 單柱估位 X 128.14、Z −5.74。牆牌沿用 hang-kei-retail.ts 既有東角牆面，避免重疊。兩牌朝向、間距及瓷片數未實測 |
| [roma26 第 208 秒](https://www.youtube.com/watch?v=nZVxIc-1pFM&t=208s)、[第 224 秒](https://www.youtube.com/watch?v=nZVxIc-1pFM&t=224s) | 恆基側白車位線及連續電單車列 | 遊戲六行共 63 格，包括 32 個電單車位及 10 個空位。數量按現有遊戲車位資料，未逐位核實線形或編號 |
| [west26 第 498 秒](https://www.youtube.com/watch?v=RJN0y4u763Q&t=498s) 及 [第 508 秒](https://www.youtube.com/watch?v=RJN0y4u763Q&t=508s)，2026-11-10 發佈 | 馬濟時望向東，藍底白箭直行牌同校舍西端過路線 | 直行牌估位 X 11.99、Z −4.856。冇將馬濟時橫過主幹道嘅第二組斑馬線搬到羅馬街 |
| [walk24 第 248 秒](https://www.youtube.com/watch?v=eqdewJ0Id-s&t=248s)、[第 296 秒](https://www.youtube.com/watch?v=eqdewJ0Id-s&t=296s)，作者報稱 2024-06 拍攝，2024-06-02 發佈 | 中段向東見短白虛線，恆基 3 座前有深色矩形面板 | 虛線只表示行車位置參考，不新增相反方向車道。虛線節距及面板用途未核 |
| [西口舊相](https://mo.centanet.com/CentalineMacauImage/BuildingImg/2018090416391623.jpg)、[roma26 第 196 秒](https://www.youtube.com/watch?v=nZVxIc-1pFM&t=196s) | 西側路口同車庫前有深色圓形輪廓。舊相伺服器修改時間 2018-09-04，拍攝日、發佈日未詳 | 兩圓蓋、三矩形蓋同四格柵係形制及點位推算。未掌握排水系統用途、現況、渠蓋種類同實測高度 |

[交通事務局 2325/2026](https://www.dsat.gov.mo/DSAT/croad_detail.aspx?id=275785) 涉及街渠同照明。[2487/2026](https://www.dsat.gov.mo/dsat/croad_detail.aspx?id=276099) 記錄八月底重鋪及交通標誌安排，31 個咪錶編號唔足以確認逐位位置。影片發佈時間無法證明工程後嘅現況。正式街景驗收增加 0 個視向。

## 測試

在 afterlight 執行 `node --test tests/markings.test.mjs`。檢查地圖、車格、油漆三角形互穿、整段路緣、柵欄範圍、標示方向、遮擋、法線同釋放。獨立畫面使用 12 個對照角度、路面細部、直向、橫向同日夜渲染，路面及路緣為測試替身。桌面 WebKit 未經 iPhone 真機確認。
