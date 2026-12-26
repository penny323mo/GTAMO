# 羅馬街定點比對

## 要求與驗收

同一個鏡頭編號必須喺街道改版前後重現相同嘅觀察點、方向、構圖同視角。十二個取景覆蓋馬濟時同冼星海兩端向內、教業中學西角同校門、恆基兩個茶褐色入口、兩個車庫、中庭同綠框地舖。每張圖對應一個已收錄嘅公開來源，並區分拍攝、上載、發佈、修訂同覆核日期。原機位、方向、焦距同最新施工後狀態都未經測量，正式驗收增加 0 個視向。

## 設計決定

QA 工具獨立於遊戲攝影機、角色、存檔同生產資源。以世界米制位置、視線目標同固定畫幅設定 Three.js PerspectiveCamera。每次取景清除之前嘅裁切、偏移、縮放同側傾。測試直接對照兩份調查表同遊戲地圖，並重新投影每個鏡頭嘅檢查點，避免鏡向倒轉、焦距飄移同混淆日期。

## 重播方法

用獨立相機，畫面尺寸跟隨每個鏡頭。西口舊相維持 1200 × 800，影片預覽用 1280 × 720。先穩定載入附近建築、車輛同街具，再依相同時間、天氣、佔用率、像素比同渲染設定拍攝。取景時暫停追尾控制器，避免下一幀重寫相機。相機高度已經包括行人路離地高度。

```ts
import {PerspectiveCamera} from 'three'
import {applyRomaCamera,romaCameras} from './roma-cameras.ts'

const camera=new PerspectiveCamera()
renderer.setPixelRatio(1)
for(const {id} of romaCameras){
  const shot=applyRomaCamera(camera,id)
  renderer.setSize(shot.width,shot.height)
  // Refresh streaming and LOD around camera.position before capture.
  renderer.render(scene,camera)
  await saveFrame(shot.id)
}
```

喺 afterlight 目錄執行 `node --test tests/roma-cameras.test.mjs`。測試會讀取 `public/macao.json.gz`、[交付調查](roma/delivery/observations.json)、[街軸](roma/delivery/geometry.json)同[補查](roma/followup/observations-2026.json)原檔。獨立測試工作目錄可設定 `GTAMO_SOURCE_ROOT` 指向同一版本嘅 afterlight。

## 方位、日期同權限

- 位置依次為遊戲世界 X、Y、Z，單位係米。X 沿馬濟時指向冼星海，Y 向上，Z 向教業校舍。世界原點係 OSM 節點 1816987771，街道終點係 518488395。地圖資料 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，ODbL 1.0。
- 方位由北順時針，仰角向上為正。遊戲投影街軸 67.9273°、長 137.68 米。調查概算 67.81°、長 137.57 米，只用比例換算比對觀察區間。來源步行方向同轉身取景方向可以唔同。
- 下表所有 XYZ、角度及焦距都係虛擬設定。焦距按水平 36 mm 感光寬度換算，無 EXIF 標定。每鏡頭有三個場景檢查點。投影入畫只證明幾何構圖，唔代表通過實景、遮擋或美術驗收。
- 2026-12-26 覆核。影片秒數係播放器顯示時間。全部來源嘅上載、修訂日期未明。中原相片伺服器修改日期 2018-09-04 無法證明相片拍攝日。walk24 嘅拍攝月份由作者提供，其餘拍攝日期未明。全部來源只作目視研究，無獲畫面、聲音及商標再用權。資料表只含連結同自建鏡頭。
- DSAT 2325/2026 照明電纜工程同 2487/2026 路面工程後嘅標線、鋪面及設施仍需確認拍攝日。西口舊相嘅綠格窗同較新預覽嘅深門、百葉有矛盾。西口恆基舖面、樹穴位置同兩個車庫嘅實際出入方向保留缺口。

## 取景表

| 編號 | 主要比對物件 | 來源及秒數 | 拍攝 | 發佈 | 位置 X, Y, Z | 方位° | 仰角° | 虛擬焦距 mm |
|---|---|---|---|---|---|---:|---:|---:|
| west-wide | 馬濟時路口全景 | [hkphoto](https://mo.centanet.com/CentalineMacauImage/BuildingImg/2018090416391623.jpg) | 未明 | 未明 | -7.25, 1.76, -9.95 | 90.32 | 18.00 | 21.92 |
| west-in | 馬濟時望入羅馬街 | [west26@498](https://www.youtube.com/watch?v=RJN0y4u763Q&t=498s) | 未明 | 2026-11-10 | 4.66, 1.69, -9.24 | 62.23 | 4.92 | 17.19 |
| west-school | 西口橫道望教業中學 | [west26@508](https://www.youtube.com/watch?v=RJN0y4u763Q&t=508s) | 未明 | 2026-11-10 | 9.38, 1.68, -5.96 | 142.19 | -1.94 | 17.54 |
| lobby-3 | 恆基花園第 3 座 · 羅馬街 167 | [roma26@219](https://www.youtube.com/watch?v=nZVxIc-1pFM&t=219s) | 未明 | 2026-12-21 | 39.18, 1.71, -10.57 | 239.12 | 4.15 | 16.52 |
| school-gate | 恆基側斜望教業中學國際部 | [walk24@243](https://www.youtube.com/watch?v=eqdewJ0Id-s&t=243s) | 2024-06 | 2024-06-02 | 59.19, 1.72, -7.36 | 186.41 | 3.81 | 20.31 |
| garage-west | 西側車庫及綠柱 | [roma26@196](https://www.youtube.com/watch?v=nZVxIc-1pFM&t=196s) | 未明 | 2026-12-21 | 66.54, 1.69, -8.65 | 252.35 | 2.47 | 17.19 |
| garage-court | 兩車庫之間望西 | [roma26@190](https://www.youtube.com/watch?v=nZVxIc-1pFM&t=190s) | 未明 | 2026-12-21 | 71.39, 1.65, -10.98 | 223.95 | 3.29 | 17.90 |
| garage-east | 東側車庫與中庭交界 | [roma26@179](https://www.youtube.com/watch?v=nZVxIc-1pFM&t=179s) | 未明 | 2026-12-21 | 79, 1.7, -8.46 | 264.06 | 1.83 | 16.52 |
| lime-shop | 綠色圓角舖面與東車道 | [roma26@168](https://www.youtube.com/watch?v=nZVxIc-1pFM&t=168s) | 未明 | 2026-12-21 | 89.31, 1.68, -9.34 | 250.34 | 1.61 | 16.20 |
| lobby-2 | 恆基花園第 2 座 · 羅馬街 239 | [roma26@144](https://www.youtube.com/watch?v=nZVxIc-1pFM&t=144s) | 未明 | 2026-12-21 | 107.52, 1.69, -9.36 | 252.61 | 2.64 | 16.85 |
| east-crossing | 冼星海側橫道與停車線 | [roma26@92](https://www.youtube.com/watch?v=nZVxIc-1pFM&t=92s) | 未明 | 2026-12-21 | 130.53, 1.69, -7.48 | 196.66 | -7.76 | 17.90 |
| east-in | 冼星海望入羅馬街 | [roma26@87](https://www.youtube.com/watch?v=nZVxIc-1pFM&t=87s) | 未明 | 2026-12-21 | 136.48, 1.69, -7.19 | 244.91 | 3.28 | 16.85 |
