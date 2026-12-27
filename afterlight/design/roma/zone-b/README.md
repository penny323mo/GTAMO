# 新城 B 區地表與停車用途

2026-12-26 澳門覆核。這是孫逸仙大馬路以南一幅地表的修正依據。它不界定法定分區。舊截圖沒有可核實的座標，以下機位只供重現相似情況。**新增符合正式街景驗收的視向為 0。**

## 遺漏與驗收

舊版保留 [192180024](https://www.openstreetmap.org/way/192180024) 的草地分類和內街，卻捨棄其內五個停車範圍。按遊戲投影計算，這幅地有 175,117.09 平方米，其中 101,082.23 平方米（57.72%）落在停車範圍。圖形重疊解釋了為何走過一段路仍看見大幅綠地。保留基礎地圖原有分類，以較具體的地物覆蓋。扣除停車場、道路、水道、建築及其他已繪地面，裁出 9 個地被環共 55,021.73 平方米。估算的路緣退距和植被密度有待現場量度。

資料驗收要求五個停車多邊形完整落在原地塊內，彼此沒有面積重疊，與裁剪地被的重疊面積為零。道路沿用現有路網。公開下載須能逐點還原新增的向量和地被。畫面、碰撞、記憶體及真機效能另行驗收。

## 地塊交叉核對

表中日期是 OSM 物件的編輯日期（UTC）。質心按緯度、經度列出，用於索引，沒有實測精度保證。

| OSM way | 版本及編輯日期 | 質心 | 面積 m² | 已有資料與限制 |
|---|---|---|---:|---|
| [548115256](https://www.openstreetmap.org/way/548115256) | v6 · 2026-10-20 | 22.1818296, 113.5469691 | 24,606.19 | OSM 標為澳巴停泊區及 private |
| [738913775](https://www.openstreetmap.org/way/738913775) | v3 · 2024-08-08 | 22.1827962, 113.5470579 | 22,084.95 | 西側無名場。入口 12099448216 在內街 1306429013 |
| [738913776](https://www.openstreetmap.org/way/738913776) | v2 · 2024-08-08 | 22.1852906, 113.5506202 | 12,412.60 | 東側無名場。閘 12099151422 在邊界與內街 1306400401 交點。閘 12099281872 在內街 1306413146，距場界約 1.36 米 |
| [1265047722](https://www.openstreetmap.org/way/1265047722) | v2 · 2026-04-17 | 22.1837775, 113.5490183 | 21,083.58 | OSM 名稱與新城 B 區公共停車場相符，只有內街 1306457792 穿入。正式通告未界定 OSM 地界和格位走向 |
| [1265047726](https://www.openstreetmap.org/way/1265047726) | v4 · 2026-10-20 | 22.1824571, 113.5489529 | 20,894.91 | OSM 標為新福利停泊區，地塊缺少 access，內部多條行車線標為 private |

無名場的車種、業權、對外開放情況均未確認。兩閘及入口不能移作公共場的收費閘。區名由 [3212331562](https://www.openstreetmap.org/node/3212331562) 提供，為新城B區／Zona B dos Novos Aterros Urbanos。

- 40 條相交的 service 路均由原地圖提供，其中 22 條的車輛通行資料為 private。保留橋 548115258。道路寬度如由模型推算，不能視為量度數據。
- 保留 948934251 水面及 494853815 明渠。1272213521 有地下涵管標記，避免另繪明渠。1026990113 至 1026990117 五棟臨水建築只有 building=yes，外形之外的用途和高度仍待查。
- 三個 greenfield 標籤不能證明現時綠化狀況。五個停車區的格線、巴士停放、地面物料、燈具及閘門式樣仍屬工程估算。

## 交通事務局證據及時效

- [中文通告](https://www.gov.mo/zh-hant/news/1226275/) 和 [葡文通告](https://www.gov.mo/pt/noticias/819701/) 同於 2026-04-08 09:17 澳門時間發布。新城B區公共停車場／Parque de Estacionamento Público da Zona B dos Novos Aterros Urbanos 於 4 月 9 日啟用。這個臨時露天場經孫逸仙大馬路進出，公布容量為重型客車 319 位及電單車 263 位。容量不能用作即時停車數量或場內排列圖。
- [停車場資料 7092](https://www.dsat.gov.mo/dsat/carpark_detail.aspx?id=7092) 顯示 2026-12-26 18:09:25 澳門時間的資料，同樣列出這兩類容量。該時間只代表動態資料頁的讀數。
- [交通事務局 3565/2026](https://www.dsat.gov.mo/DSAT/croad_detail.aspx?id=278231) 通告日期為 2026-11-26，頁面註明最後修改日為 12 月 1 日。孫逸仙大馬路內路近新城 B 區一段於 12 月 1 至 7 日每日 09:00–20:00 因重鋪路面而有限度通車。通告時段已過。竣工、重畫的標線及後續路面狀況未有可驗證實拍。

以上網頁只取事實作交叉核對。沒有匯入圖片、影片、標誌或版面。實拍日期、影像上傳日期與原相機方向均未知。未取得第三方影像的重用權。

## 待拍視向與遊戲重播

取景方向按遊戲 yaw 和投影旋轉換算，以網格北順時針量度。座標代表候選位置。這些參數不能證明玩家截圖拍攝位置或日期。

| 遊戲 X, Z 米 | 北緯, 東經 | yaw 弧度 | 候選方位 | 地塊 |
|---|---|---:|---:|---|
| −516, 432 | 22.1839611, 113.5494722 | 0.785 | 112.95° | 1265047722 |
| −636, 480 | 22.1831522, 113.5485688 | −1.060 | 218.66° | 1265047722 |
| −900, 528 | 22.1818545, 113.5463715 | −1.310 | 232.98° | 738913775 |

## 來源、下載和重建

© OpenStreetMap contributors。[授權說明](https://www.openstreetmap.org/copyright)及 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)。[Geofabrik 澳門資料](https://download.geofabrik.de/asia/china/macau.html) 的資料庫複製時間為 2026-12-25 21:21:35 UTC。[原始座標](source.json) 保留來源指紋、原標籤、經緯度和版本。[公開下載](../../../public/GEODATA.txt) 的 zoneB 欄提供原始記錄和投影後座標，reclaimedContours 欄提供地被多邊形。道路 ID 對應同目錄的 macao.json.gz。遊戲、美術及存檔與這些向量資料分開。

在 afterlight 根目錄使用 tools/gis/requirements.txt 指定的 Python 套件。PBF 指向上述版本，TMPDIR 指向外置 SSD。比對工具輸出寫入新目錄，保留既有檔案。

```sh
set -e
: "${PBF:?Set PBF to the pinned Macau extract}"
: "${TMPDIR:?Set TMPDIR to external storage}"
out="$(mktemp -d "$TMPDIR/zone-b-verify.XXXXXXXX")"
python3 -B design/roma/zone-b/extract.py "$PBF" --out "$out"
cmp design/roma/zone-b/source.json "$out/design/roma/zone-b/source.json"
cmp src/roma/zone-b-data.ts "$out/src/roma/zone-b-data.ts"
python3 -B tools/gis/reclaimed_ground.py > "$out/contours.ts"
cmp src/roma/reclaimed-contours.ts "$out/contours.ts"
python3 -B tools/gis/supplement.py "$PBF" > "$out/GEODATA.txt"
cmp public/GEODATA.txt "$out/GEODATA.txt"
python3 -B design/roma/zone-b/verify.py
node --test tests/zone-b-data.test.mjs tests/geodata-supplement.test.mjs tests/land-cover.test.mjs
shasum -a 256 -c design/roma/zone-b/SHA256SUMS
```
