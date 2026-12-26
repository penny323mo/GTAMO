# 羅馬街南面校舍

## 鎖定範圍

2026-12-26，沿馬濟時往冼星海，+X 向東北偏東，+Z 指向教業。採用 afterlight/public/macao.json.gz 讀入嘅 [OSM 192179930](https://www.openstreetmap.org/way/192179930/history/8) 實際凹六邊形，v8 更新日 2023-08-25。OSM © OpenStreetMap contributors，ODbL 1.0。高度 24.6 米，樓層數 6，地面行人路 y=0.105。保留後方球場缺口。呢個區段長約 115.92 米，由 (11.40,6.46) 至 (127.32,6.75)。唔會另建運動場或改動樹木、電單車、道路、主程式，亦唔會寫入正式街景驗收。

[校方](https://www.kaoyip.edu.mo/)新口岸校區地址為冼星海大馬路 193 號。[教青局考場示意第 5 頁](https://portal.dsedj.gov.mo/webdsejspace/addon/upload/Upload_viewfile_page.jsp?id=83059#page=5) 將國際部入口放喺羅馬街，校本部正門放喺冼星海。A、B 僅係考試分流。文件標記修改 2026-01-05，相片拍攝日期未列。另核對[教青局高美士中葡中學資料](https://appl.dsedj.gov.mo/kidregweb/open/schEnrollInfo.jsp?lang=C&level_edu=2&s_code=136&sid=null)，地址喺士多鳥拜斯大馬路，唔套入此 OSM 足跡。[地圖繪製暨地籍局門牌檢索](https://webmap.gis.gov.mo/AddressSearch/chn/)羅馬街 182 對應 148 至 246 號範圍，門位待外業實測。按門牌與國際部地標投影，先以 x=51.6 左右作入口中心，另邊正門 z 約 34 米均屬推算。

## 現場影像與建築調查

參考 afterlight/design/roma/delivery、followup，並覆核以下資料。畫面僅作人工比例同結構判讀，無匯入任何第三方影像、徽號、校章、標誌、考場分區或招生廣告。寫實程度與攝影日期分開驗收。

- [街口全景](https://mo.centanet.com/CentalineMacauImage/BuildingImg/2018090416391623.jpg) 顯示橙色大端牆，貼角四排窄窗，通高白色直柱、暗色垂直玻璃、雙層銀色格柵、四個突出灰框窗。路徑字串唔代表拍攝日期。低層大格窗有出入，以近期兩個方向片段另行建模。
- [西端 8 分 28 秒](https://www.youtube.com/watch?v=RJN0y4u763Q&t=508s) 2026-11-10 發布，[早期同方向](https://www.youtube.com/watch?v=FBxCuW8BHpQ&t=625s) 2025-08-18 發布。可見橙色基座、深色門洞、實心方灰百葉。日期係發布日，非確認拍攝日。
- [由東向西 3 分 10 秒](https://www.youtube.com/watch?v=nZVxIc-1pFM&t=190s) 2026-12-21 發布。對照 179、184、190、196 秒嘅預覽見到橙色小磚、細長高窗、樹下單一門面。同片 92 秒覆核東面端牆。片段拍攝日未確證，無法藉發布日期確定 2026-08 道路改動後嘅狀態。
- [左圖](https://commons.wikimedia.org/w/index.php?oldid=1206173198)與[右圖](https://commons.wikimedia.org/w/index.php?oldid=1306094523)係同一入口嘅兩個角度。作者 JohnLEE Brothers，CC0。標示拍攝 2024-11-11 09:37:16 及 09:38:03，上載 2024-11-29T03:32:05Z，頁面各於 2026-04-30、2026-11-24 更新。GPS 有明顯偏差，唔重複建門。
- [校方運動場活動](https://www.kaoyip.edu.mo/#/column/5a1fd3b8ca8a30b83900205e/article/6af72b74ab92109ae9e9756c/1) 2026-11-13 活動及刊登，拍攝元數據未核。內側可見橙磚、鋁色百葉小高窗、帶級窄門及出挑白樑。2020 年[批示](https://images.bo.dsaj.gov.mo/legismac/2020/S2/2020_09/DESSTOP14XX20.pdf#page=2)有規劃擴建資料，現況未證實，唔據此加層。

## 需求與驗收

1. 單一入口 createSchool(buildings)，只替代 way 192179930，傳入其他資料時保持空 Group，唔改上游資料。先用實際座標核對高度、六個邊界、凹位、行人路及實體門洞。
2. 西端兩面需要不同構造。沿羅馬街睇到窄窗、米白直柱、厚灰石底座、唔同節距橫百葉。沿馬濟時睇到四層窗箱、直條百葉同實牆。中段國際部同東面校本部入口分開，以凹入式門框、玻璃後室、金屬把手同門檻表現深度，校本部另加雨棚。用逐塊釉面色差、接縫法線、石面及金屬 PBR 表現物料。
3. 沿用已驗證嘅 Hang Kei Assembly、Face 和實例距離更新，為學校另建獨立材質、包圍體同資源生命週期。只用自製程序材質，校名普通字體自排。沿街主要結構保持，近距五金及散熱片按距離收放。全校不多於 18 個本體批次、單個鏡頭不多於 180000 三角形、估算靜態幾何及貼圖不多於 15 MiB。局部變動重用既有緩衝區。釋放不可影響恆基。
4. 先跑空白 RED，然後測試引擎輸出、類型、幾何、碰撞與卸載。獨立場景同時載入恆基與校舍，以 1100 × 740 比較 WebGL2、原生 WebGPU、夜景濕地、兩端接近及兩個入口。同一條街測視窗幀距，分開記錄桌面 WebKit、瀏覽器和真機狀態。

## 追加診斷與設計決定

第一輪三個後端各有 21 張圖，截圖與引擎資源計數本身通過，另跑像素交叉比較發現 128.75 米俯視在 Chromium WebGL2 與 WebGPU 之間嘅平均絕對 RGB 差為 13.874，超過既定 12。其餘二十張無超標。檢查本機 Three r188，WebGL 標準材質先映射色調、轉色域，再混合霧色，WebGPU 節點先混合再做輸出。校舍外嘅路面同對面住宅同樣有偏差。

新增獨立、可還原嘅 WebGL 材質適配函式，將相同霧曲線轉至工作色域，同 WebGPU 一樣喺色調映射前混合，保留曝光、霧距、幾何、渲染器、相機與門檻。只容許對呼叫方明確提供嘅標準材質套用，唔做全域原型修改，唔綁死喺 createSchool。實際遊戲須由場景擁有人決定一次過對哪些物件啟用。先驗證原有程式 cache key 及 shader callback 會保留、卸載後完整還原、霧色動態更新有效。證據保留首輪未適配版與反向測試結果。

## 整合條件

`src/roma/school*.ts` 共用既有 `hang-kei-kit.ts`、`hang-kei-surfaces.ts`、`hang-kei-glass.ts`，唔需要多裝依賴。公開 API 與恆基相同。兩套材質、廣告字板、反射環境同卸載互相獨立。校舍接受完整 building 清單，生成通用樓宇前先過濾 schoolIds，避免舊白模遮擋窗洞。

```ts
import {createSchool,schoolIds} from './roma/school.ts'
import {linearSchoolFog} from './roma/school-fog.ts'

const school=createSchool(buildings)
const rest=buildings.filter(b=>!schoolIds.includes(b.id))
scene.add(school)
// Merge school.colliders with the district's ground-level obstacles.
// When the entire scene is ready the renderer owner may opt in once.
const restore=usingWebGLRenderer ? linearSchoolFog(scene) : undefined
// Per frame
school.update(camera.position,night,wet)
// On district teardown, after detaching colliders
restore?.()
scene.remove(school)
school.dispose()
```

只對使用 `THREE.WebGLRenderer` 嘅標準材質套用 linearSchoolFog。以 Three WebGPU Renderer 搭建嘅場景毋須設定，包括 WebGPU Renderer 自行回退嘅路徑。適配器保留已存在嘅編譯回呼，持有現場所用 Fog 嘅顏色引用，容許更新日夜顏色、遠近距離。若場景整體更換 Fog 物件或材質，應先還原再安裝。呢個額外函式完全由場景擁有人選擇，createSchool 本身唔會對外圍任何物件作改動。

外牆頂按 OSM 固定 24.6 米。國際部入口由街面估算 x 約 48.28 至 54.92、門線後退約 0.84 米。校本部入口沿冼星海約 z 31.64 至 36.42、門線後退約 1.49 米，雨棚沿牆 17.35 米並外伸約 2.64 米，底面高於 4 米。西端深色門洞約 x 13.39 至 16.78，旁邊灰百葉。以上數字係重建立面嘅設計值，唔係地籍測量，建議樹木或停車位避開門口視線。國際部字牌自行排版，只用校名同普通葡文，冇校徽或第三方辦學品牌。窗戶有分格、推窗、簾褶、氣扇、獨立鋁格柵、傾斜雨擋，地面設石板縫、門廊、手柄、鉸鏈、止滑條同燈具。玻璃使用自行生成嘅對街方向性反射，唔係即時平面鏡。施工測試會同時載入校舍與恆基，街樹出自既有 StreetInstances，路面只係測試鋪地。校內球場地面、車流、轉角外嘅鄰棟、最終街燈同其他街道設備唔屬今次校舍交件。

## 重現方式

工作區與依賴已經就緒，於 afterlight 層執行。瀏覽器走 Playwright 內存路由，冇常駐服務或新外部請求。截圖接收器寫入 evidence 子目錄，帶時間、瀏覽器版本、三角形數、相機、天氣、建構耗時、GPU 資源計數、PNG 同資料 SHA-256。單一後端順序跑，避免同時啟動大型渲染。

```sh
node --test tests/school*.test.mjs
node_modules/.bin/tsc --strict --noEmit --allowImportingTsExtensions --skipLibCheck --target es2022 --module ESNext --moduleResolution bundler --verbatimModuleSyntax --erasableSyntaxOnly src/roma/school*.ts
for engine in webgl webgpu webkit; do
  SCHOOL_CAPTURE="school-$engine" SCHOOL_ENGINE="$engine" SCHOOL_CONTEXT=1 SCHOOL_PROFILE=90 node --test tests/school-visual.test.mjs || break
done
SCHOOL_COMPARE=1 node --test tests/school-receipts.test.mjs
for engine in webgl webgpu; do
  SCHOOL_CYCLE="$engine" node --test tests/school-lifecycle.test.mjs || break
done
```

## 已知局限

西面及羅馬街主要立面有公開照片、官方資料同近期影片預覽對照。室內、屋頂、校本部門中心、內院門位、窗紗、散熱片數目與五金細節係原創估算。屋頂只建平頂輪廓，冇假設加建層數。俯視只用作查 L 形足跡及渲染一致性。兩條街入口閉合，有可見門廳，未開放入內。相片 GPS、門牌定位與工程時序未達正式街景驗收條件。未核實 2026 年路面工程後嘅拍攝日期，冇實地量度或 iPhone 真機數據，正式街景完成數增加 0。

## 2026-12-26 隔離結果

- RED [缺少模組](../evidence/school-red.log)，首輪偵測到內院誤傳高度造成負值變換，修正後幾何檢查通過。冼星海正門上方因錯誤預留格柵而露天，[射線重現](../evidence/school-gap-red.log) 後補回實牆，[44 個位置復測](../evidence/school-gap-green.log) 全部命中。
- [最終 CPU 結果](../evidence/school-final-tests.log) 包括 5 項建築契約、霧色程式還原與測試接收器啟動檢查。共 50 個地面碰撞界面，沿街來回更新 600 次，幾何記憶體及實例緩衝區相同，觀察最高 94,090 三角形。TypeScript strict 透過單獨編譯 8 個 school 檔案連依賴完成，未宣稱整個遊戲建置通過。
- 63 張完成截圖由相同 21 組相機、日夜、降雨資料輸出。皆無主控台錯誤或警告。目標本體 14–17 個批次，70,766–93,050 三角形，估算最高 8,870,815 bytes 幾何與貼圖，未包括渲染器額外配置或 CPU 副本。首幀材質預處理另計。同場含恆基、天空、街樹、地面、陰影，首幀後單鏡頭渲染器全場 57–76 次 draw、277,328 至 595,121 三角形。WebGPU 整個測試場景資源計數為 76,235,755 bytes。呢啲數字唔等於實機總記憶體。

|實測環境|相機數目|單次校舍建立|90 個 requestAnimationFrame 間距中位數|p95|
|---|---:|---:|---:|---:|
|[Chromium 161 WebGL2](../evidence/school-webgl/record.json)|21|123.5 ms|16.7 ms|16.7 ms|
|[Chromium 161 原生 WebGPU](../evidence/school-webgpu/record.json)|21|103.0 ms|16.7 ms|16.8 ms|
|[桌面 WebKit 27.2 WebGL2](../evidence/school-webkit/record.json)|21|136.0 ms|17.0 ms|18.0 ms|

- 霧色紅燈喺 [原 63 張圖](../evidence/school-unmatched/school-pixels.log) 保留。適配後同一高空視角 WebGPU 對 WebGL2 嘅平均 RGB 絕對差由 13.874 降至 0.610。無放寬原 12 及 25 門檻。[全套校驗](../evidence/school-pixels.json) 逐張核對 PNG SHA-256、1100 × 740、色彩變化、視角、天氣同三角形數。WebGPU 對 WebGL2 最差 8.629，桌面 WebKit 對 Chromium WebGL2 最差 0.579。數字驗證渲染一致性，唔代表真街相似度。
- [原生 WebGPU](../evidence/school-cycle-webgpu.json) 同 [WebGL2](../evidence/school-cycle-webgl.json) 各跑 7 次載入卸載，北面恆基保持常駐，分別每次回到 17 幾何與 14 貼圖、16 幾何與 12 貼圖。WebGPU 每次卸載穩定喺 40,089,798 bytes。視覺測試另外分開記錄 postClear 同 released。前者係場景清空、渲染器繼續運行嘅內部資源。後者已等待 renderer.dispose() 完結，所有後端幾何及貼圖計數歸零，計數重置本身唔足以證明冇洩漏，所以另有重複卸載驗證。未做長時真機發熱測試。

### 影像索引

[西端全景](../evidence/school-webgpu/west-study.png) · [沿羅馬街望兩側](../evidence/school-webgpu/both.png) · [西端基座](../evidence/school-webgpu/west-base.png) · [格柵](../evidence/school-webgpu/screen.png) · [國際部入口](../evidence/school-webgpu/roma-front.png) · [近門](../evidence/school-webgpu/roma-detail.png) · [夜雨](../evidence/school-webgpu/roma-night.png) · [東端回望](../evidence/school-webgpu/east.png) · [校本部](../evidence/school-webgpu/xian.png) · [內院](../evidence/school-webgpu/court.png) · [俯視](../evidence/school-webgpu/overhead.png)。圖像同完整紀錄僅放喺外置工作區，無納入遊戲發布包。
