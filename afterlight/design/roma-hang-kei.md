# 羅馬街北側，恆基花園

## 用途及驗收邊界

一名角色由馬濟時向冼星海行跑時，近鏡須辨認到西角門店、兩個入口、連續平台、車庫、綠框門店、炭灰玻璃店及東角。先保留 5 個實際 OSM 輪廓，以米制 +X 沿街、−Z 北側、行人路標高 .105 m 擺位。不得填入其他街段實拍、商標、相片紋理或現成遊戲資產。現場構圖、店寬、平台分層、室內及冷氣位置以設計假設推進。正式街景新增 0 個視向。

## 來源及限制

[© OpenStreetMap contributors，ODbL 1.0](https://www.openstreetmap.org/copyright) 的 [2026-12-25 21:21:35 UTC 澳門節錄](https://download.geofabrik.de/asia/china/macau/macau-261225.osm.pbf) 經主專案投影。以 [平台](https://www.openstreetmap.org/way/328757037)、[第三座](https://www.openstreetmap.org/way/328757031)、[第二座](https://www.openstreetmap.org/way/328757034)、[第四座](https://www.openstreetmap.org/way/192179960) 和 [第一座](https://www.openstreetmap.org/way/328757029) 進入實作。四座標記 54.5 m 高、17 層，平台 13.5 m。平台包含樓座以下部分，嚴禁將 54.5 再加 13.5。資料庫日期與物業或影像拍攝日期分開記錄。

2026-12-26 覆核。以下來源只供結構、相對位置及色彩研究，無影像再用授權。拍攝日不詳、上載日不詳。不將發布或修改日期換算為拍攝日期。原始相片和影片不隨程式交付。

| 來源 | 拍攝 | 發布 | 覆核特徵 |
| --- | --- | --- | --- |
| [物業說明](https://mo.centanet.com/EstatesHandBook/details?id=dd79c272-8eaa-4aa7-af49-8549514b4a56)與[西望東照片](https://mo.centanet.com/CentalineMacauImage/BuildingImg/2018090416391623.jpg) | 未知 | 未知 | 立面淺小瓷磚，高低不同的窗式冷氣和連續橫帶。照片檔名不作日期 |
| [東行片段 5:23](https://www.youtube.com/watch?v=IRktBdEewIE&t=323s)及 [5:37](https://www.youtube.com/watch?v=IRktBdEewIE&t=337s) | 2022-05，月級 | 2022-05-06 | 車庫兩個深入口，平台鏤空、垂直白牆、花槽和紅箱 |
| [西行 2:04](https://www.youtube.com/watch?v=eqdewJ0Id-s&t=124s)、[3:06](https://www.youtube.com/watch?v=eqdewJ0Id-s&t=186s)、[3:39](https://www.youtube.com/watch?v=eqdewJ0Id-s&t=219s)、[4:17](https://www.youtube.com/watch?v=eqdewJ0Id-s&t=257s)、[4:56](https://www.youtube.com/watch?v=eqdewJ0Id-s&t=296s) | 2024-06，月級 | 2024-06-02 | 米白轉角、深色室內、炭灰玻璃舖、綠色大圓角、平台花槽及第三座入口 |
| [西入口在 10:16](https://www.youtube.com/watch?v=FBxCuW8BHpQ&t=616s) | 未知 | 2025-08-18 | 西端石框與兩色相鄰門店。只見單一角度 |
| 交通事務局[8 月工程](https://www.dsat.gov.mo/DSAT/croad_detail.aspx?id=275785)及[標線安排](https://www.dsat.gov.mo/dsat/croad_detail.aspx?id=276099) | 不適用 | 2026-08-10、08-25 | 安排無法證明完工後街景、路緣線或現存門店 |

## 定位及分工

投影後西至東最外牆折點依次為 (7.69,−12.94)、(58.11,−12.26)、(82.38,−11.94)、(128.08,−11.32)、(131.91,−11.27)。供應的 buildings 會決定實際擺位。街向面有兩段約 50 m 塔樓及中間約 24.27 m 連續平台。行車穿越候選範圍 x=58.2–64.8 及 75.7–82.1。東側路緣紅亭屬公共街具，建議 x=83.8–85.5，向樓退 .8–1.2 m，與平台東口側紅箱分開。三者為估算，未經現場量度。公共街具、道路、校舍及樹木由場景作者放置。

## 驗收條件及設計決定

- createHangKei(buildings) 應只生成指定 5 個建築。無對應資料時不憑空擺放。每個可見面必須有正確單面法線。玻璃、金屬、瓷磚、石材、招牌、室內、植被及燈具使用適合各自粗糙度的批次。
- 面向角色的施工件需保留真實深度、凹入櫥窗、厚石門檻、防曬、冷氣架、實體水管、可變簾幕、招牌及玻璃反射。門面外行人路保持淨空，門柱、牆身、車道深處需有碰撞。玻璃內陳設為原創設計，無對外通行宣稱。
- WebGL2 和 WebGPU 須有不同角度、晝夜及貼近步行視角證據。每次材質更新不重建幾何或紋理。單次主畫面批次不超過 24 個，近距離專有細節有空間篩選，釋放可重複調用。測試涵蓋投影、非零幾何、有限數值、邊界、釋放與更新。
- 桌面瀏覽器不代表 iPhone 真機結果。現場視覺及遊戲美術水準要另外覆核。

## 交付 API

```ts
import {createHangKei,hangKeiIds} from './roma/hang-kei.ts'
const hangKei=createHangKei(district.buildings)
scene.add(hangKei)
const otherBuildings=district.buildings.filter(b=>!hangKeiIds.includes(b.id))
const colliders=[...otherObstacles,...hangKei.colliders]
hangKei.update(camera.position,night,wet)
scene.remove(hangKei)
hangKei.dispose()
```

若呼叫者已將樓宇放入一個本地座標容器，camera.position 需先轉入同一座標。只有場景切換時先移除後釋放。每幀只調用 update。街道範圍傳入完整 5 個物件。可動車閘或真正可進入的室內需另接玩法及物理。現行玻璃、室內物件及閘杆為獨立實體美術。

## 2026-12-26 獨立檢查結果

- 初次 RED 留在 evidence/01-red.txt。第一次成形後 x 約 31 m 有一條碰撞縫，記錄於 evidence/03-contract.txt。實作擴闊相鄰店面內側碰撞，車口仍能行近，原有門檻保持。
- TypeScript 嚴格檢查通過。6/6 自動檢查涵蓋輪廓名單、實際投影與高度、圖元索引、單位法線、非退化三角、障礙物、距離分組、600 次相機移動、資源釋放及相機覆蓋。程式連同 3 個整體素材圖層及現場細件按材質合併成不多於 19 個可見繪製批次。每個相機截圖連同環境燈、樹木及鋪地的全幀實際 draw 數以記錄中的 frameCalls 為準。
- 原創玻璃反射由日照天空、建築、樹列和地表的方向性探針及材質光照產生，並無實拍像素。探針不會顯示當前駛過的車或行人。店鋪招牌文字由本機字型在畫布即時繪製，無外來字型或圖像。
- 室外實景照只供比較。測試渲染於 1100×740 桌面瀏覽器，借用主專案現有 StreetInstances 和 Sky，行人路是測試鋪地，街樹位置是候選點，周邊道路、校園及車流不在本資產內。各畫面缺少最終街區環境。樓宇獨立測試通過不代表最終畫質獲批。
- Chromium WebGL2 共 17/17 視角、原生 WebGPU 共 17/17 視角，Playwright 桌面 WebKit WebGL2 共 8/8，均零頁面錯誤及零控制台警告。42 張證據 PNG 與各自 SHA-256 重算一致。首兩組紀錄各有 36 個桌面 requestAnimationFrame 間距，兩者中位和 p95 均約 16.7 ms。短樣本不代表持續效能或 iPhone 真機測試。幾何和紋理估算上限 28,751,636 bytes，未包括引擎、陰影、PMREM、相機及其他資源。完整 GPU 記憶體請見記錄。
- 額外一次 CPU 沿街更新 600 點，峰值 298,970 個樓宇三角面。天空、街道、皮膚、衣物、樹木及陰影等額外成本不計在此。實機持續跑動、發熱及整合畫面另行覆核。

| 實際視角 | WebGL2 | WebGPU |
| --- | --- | --- |
| 西端與茶座 | [街角](../evidence/webgl-day/west-gate.png) · [冰室](../evidence/webgl-day/west-cafe.png) | [街角](../evidence/webgpu-day/west-gate.png) · [冰室](../evidence/webgpu-day/west-cafe.png) |
| 第三座及平台 | [第三座](../evidence/webgl-day/block-three.png) · [車道](../evidence/webgl-day/parking.png) | [第三座](../evidence/webgpu-day/block-three.png) · [車道](../evidence/webgpu-day/parking.png) |
| 圓角綠舖與深色玻璃 | [綠舖](../evidence/webgl-day/lime.png) · [傢俬](../evidence/webgl-day/furniture.png) | [綠舖](../evidence/webgpu-day/lime.png) · [傢俬](../evidence/webgpu-day/furniture.png) |
| 第二座及東角 | [第二座](../evidence/webgl-day/block-two.png) · [東角](../evidence/webgl-day/east-gate.png) | [第二座](../evidence/webgpu-day/block-two.png) · [東角](../evidence/webgpu-day/east-gate.png) |
| 晝夜比較 | [日](../evidence/webgl-day/west-shops.png) · [夜](../evidence/webgl-day/night.png) | [日](../evidence/webgpu-day/west-shops.png) · [夜](../evidence/webgpu-day/night.png) |
| 更早可重現版本 | [初始玻璃](../evidence/first/furniture.png) · [首輪車道](../evidence/first/parking.png) | [修訂玻璃](../evidence/webgpu-day/furniture.png) · [修訂車道](../evidence/webgpu-day/parking.png) |

## 重播

在專案原有的外置工作目錄及依賴、掛載與快取設定下執行，每次只啟動一個瀏覽器。最後三條會另寫各自新標籤的本機檢查畫面。

```sh
node --test tests/hang-kei-contract.test.mjs
HK_PROFILE=36 HK_CONTEXT=1 HK_CAPTURE=repeat-gl HK_ENGINE=webgl node --test tests/hang-kei-visual.test.mjs
HK_PROFILE=36 HK_CONTEXT=1 HK_CAPTURE=repeat-gpu HK_ENGINE=webgpu node --test tests/hang-kei-visual.test.mjs
HK_CONTEXT=1 HK_CAPTURE=repeat-wk HK_ENGINE=webkit HK_VIEWS=west-gate,west-shops,block-three,parking,lime,furniture,east-gate,night node --test tests/hang-kei-visual.test.mjs
```
