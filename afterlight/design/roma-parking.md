# 羅馬街泊車場景

## 原創造型與範圍

羅馬街西端舊照片只用作分析輪廓、色彩和泊車秩序，未匯入照片、品牌、真實號碼、他人模型或貼圖。七段觀察及 40 個視角顯示電單車集中後漸轉斜泊汽車，對面校舍附近有黑白家庭車。道路重鋪後仍缺量測和可核拍攝日期的全段影像，位置由場景端輸入，本模組實景驗收增量為零。每部車由連續曲面、輪拱、底盤、輪圈、接縫、燈罩、扶手和門窗等獨立幾何構成。虛構車牌用 M 後接空心菱形，無法與街相車牌配對。

## 尺寸校核

- 澳門交通事務局[車輛註冊號牌技術規格](https://www.dsat.gov.mo/DSAT/images/spec_tc_2025.pdf)列有汽車單行 460 × 100 mm、重型摩托車雙行 170 × 115 mm，採用黑底白字比例。標記是遊戲設計。
- 以[七座車外廓](https://toyota.jp/faq/show/7028.html)、[四門汽車尺寸](https://www.honda.com.my/asset/pdf/civic-petrol-2025.pdf#page=749)及[輕便踏板車比例](https://global.yamaha-motor.com/jp/news/2021/0520/nmax.html)校核米制尺度，另行設計流線、特徵和內裝。

## 驗收及架構

- 以地面 y、泊位中心 x/z 和 +Z 車頭為本地基準。每個位置輸出一個實心 Obstacle，使用既有 Rapier 介面。忽略後視鏡最外端作碰撞寬度，不可自行改動泊位。模型長度須約在汽車 4.3–5.2 m、電單車 1.7–2.25 m，車輪需落地。
- 對輸入作有限值檢查，避免 NaN、壞索引、零法線和錯誤位置。顏色、變種及標記由固定種子決定，不能受鏡頭切換影響。只依賴現有 Three.js，兼容 WebGL2 和 WebGPU，無全域材質狀態污染。日夜和雨水改變反射與粗糙度，停泊車燈預設關閉。
- 同類幾何按距離分級和實例批次，覆蓋近鏡、街道尺度、遠距離剔除、位置重訪、資源一次釋放。以 60 部混合車列計算提交次數、可見三角面、CPU 及實際瀏覽器畫面。近鏡檢視輪胎、金屬燈組、玻璃、內裝、車牌及車身曲面，獨立保留問題。桌面測試不等同 iPhone 真機與正式實景驗收。

## 場景接線

`romaBays(romaCurb, grade)` 產生遊戲用泊車框，中心是 x、z，車頭往本地 +Z，yaw 是繞 Y 軸弧度。寬度沿本地 X，深度沿本地 Z。可以用 `vacant` 識別留空的框。`romaParking(romaCurb, grade, occupancy)` 使用同一組框，加入車身小幅偏移及轉向。路面標高 grade 預設 0 m。密度 occupancy 為 0 到 1，包括兩端。減少密度後其餘車輛繼續保留原來的姿態、色彩及車牌。

```ts
import {romaCurb} from './furnish-layout.ts'
import {romaParking} from './parked-layout.ts'
import {createParked} from './parked.ts'

const row = createParked(romaParking(romaCurb))
scene.add(row)
obstacles.push(...row.colliders)
row.update(camera.position, night, wet)
// 離開街區時
row.dispose()
```

城市串流只在羅馬街此段啟用。遇上不同鋪面可直接傳入新位置，`createParked` 只建立指定清單。所有位置沿用同一局部座標，在攝影機定位後每幀呼叫 update。相機距離決定模型層級，人物碰撞不隨鏡頭切換。移除時由本模組釋放共用幾何、實例、材質及兩張程序數據紋理。

## 資料與推斷分界

2026-12-26 覆核。[西端舊照](https://mo.centanet.com/CentalineMacauImage/BuildingImg/2018090416391623.jpg)可見校舍側黑白家庭車車頭朝西、左方電單車和汽車相接。實拍、發布和上傳日期均不詳，伺服器修改記錄是 2018-09-04。[2026-12-21 發布的影片 03:39](https://www.youtube.com/watch?v=nZVxIc-1pFM&t=219s)可見恆基一側露出的車尾及電單車列，實拍和上傳日期未核定。[交通事務局第 2138/2026 號](https://www.dsat.gov.mo/dsat/croad_detail.aspx?id=275379)指出靠冼星海端有電單車泊位。[第 2487/2026 號](https://www.dsat.gov.mo/dsat/croad_detail.aspx?id=276099)提到重鋪及標線工程影響的 31 個咪錶編號。重鋪後泊位角度、數量及用地邊界仍待實測。

場景按分段證據安排 31 個汽車框和 32 個電單車框，預設 26 部汽車和 27 部電單車。這些分組、米數、角度及空置車位均為演出估算。交叉核對記錄見 [街段初查](roma/delivery/README.md)與[近期影片覆核](roma/followup/README.md)。不匯入第三方影像，保留正式驗收缺口。

## 可重跑檢查

```sh
npm run typecheck
node --test tests/parked*.test.mjs
node tools/parked-bench.mjs parking-bench
```

測試覆蓋所有近鏡車身頂點與路緣及中間 3 米通道、兩處車庫、校門、過路口、人物及車體各 370 步 Rapier 掃掠，亦核對頭燈與頭冚接合、長度、離地、車牌、變種和實例釋放。單一掃描取 601 個位置，預算為車群三角面中位小於 180,000、峰值小於 315,000、最多 34 個可見批次、頂點和實例緩衝區少於 8,400,000 bytes。按每個可見物件計算一次，未計額外陰影通道或鏡頭剔除。停泊車輛的資料不包括全城、行駛物理或 iPhone 實機表現。
