# 新口岸羅馬街 · 場景重建實證

**2026-12-26 覆核。臨時分段供環境製作，正式實景進度增量 0。** 2026 年 8 月底本段安排重鋪和標線工程，仍缺工程後、拍攝日期與機位可核實的全段實景。下列位置視窗只反映相對先後和大致區域。

先開 [街廓圖](plan.svg)，看清楚左右及轉角。再用 [觀察紀錄](observations.json) 的七段左右構造和 40 個連結對照。街軸及 29 項地圖圖徵在 [幾何檔](geometry.json)。所有第三方畫面只供研究，本包無照片、影片、音軌或紋理。

## 先核對這六個鏡頭

| 觀察位置 | 看甚麼 |
|---|---|
| [西端廣角](https://mo.centanet.com/CentalineMacauImage/BuildingImg/2018090416391623.jpg) | 先對校舍橙色端牆、灰白直柱、百葉窗組、兩側泊車和樹冠遮擋。照片拍攝日不詳，伺服器修改時間是 2018 年。 |
| [馬濟時方向 10:10](https://www.youtube.com/watch?v=FBxCuW8BHpQ&t=610s) | 由恆基西角望入羅馬街，街樹支架、電單車、紅栓、藍直箭和綠短柱同框。[10:25](https://www.youtube.com/watch?v=FBxCuW8BHpQ&t=625s) 看橙牆下灰百葉及深門洞。影片於 2025-08-18 發布，拍攝日沒有資料。 |
| [恆基第 3 座 04:56](https://www.youtube.com/watch?v=eqdewJ0Id-s&t=296s) | 門廊上有 3 字樣，前方私家車轉為電單車，鋪地有紅色橫帶。 |
| [車庫 04:17](https://www.youtube.com/watch?v=eqdewJ0Id-s&t=257s) | 沿街平台大開口、深底字匾、水平鏤空、花槽和紅箱。[反向 05:37](https://www.youtube.com/watch?v=IRktBdEewIE&t=337s) 核對次序。 |
| [鮮綠框舖面 03:39](https://www.youtube.com/watch?v=eqdewJ0Id-s&t=219s) | 對比 [2022 年 05:51](https://www.youtube.com/watch?v=IRktBdEewIE&t=351s)。[03:49](https://www.youtube.com/watch?v=eqdewJ0Id-s&t=229s) 見外挑紅頂小型街具，沒有證據是可入內的亭屋。 |
| [冼星海端 02:19](https://www.youtube.com/watch?v=eqdewJ0Id-s&t=139s) | 由恆基拐角看校舍另一端的橙色牆、白柱、灰白水平百葉、路燈及斑馬線。[02:00](https://www.youtube.com/watch?v=eqdewJ0Id-s&t=120s) 看立柱街牌，[02:12](https://www.youtube.com/watch?v=eqdewJ0Id-s&t=132s) 看轉角壁牌。 |

影片以 YouTube 公開播放器時間軸預覽所顯示秒數核對，縮圖會與播放定位相差少量時間。沒有直接逐格分析。作者分別註明拍攝於 2022-05 和 2024-06。前者 [04:11 至 06:48](https://www.youtube.com/watch?v=IRktBdEewIE&t=251s) 順行，後者 [02:00 至 05:15](https://www.youtube.com/watch?v=eqdewJ0Id-s&t=120s) 逆行，兩者均在恆基側。2024 片 05:15 已到馬濟時，05:34 正橫過大馬路，05:48 已超出本段。影片的畫面左右會隨轉身而變。

## 場景座標與外觀

地圖中心線由 22.1893276, 113.5525348 至 22.1897948, 113.5537720，正向 67.81°，137.57 米。投影採公用澳門 OSM 節錄，以西端為起點，s 沿車行向增加，d 右正左負。若遊戲座標是 X 向東、Z 向南，以 A 為 67.81°，X = s sin A + d cos A，Z = −s cos A + d sin A，另加地圖原點。斜視時 `s_window_m` 是拍攝點附近的比對窗，絕非畫面內每件物件的定位。請勿將它用作碰撞線或當 GPS。

| s（米） | 左面恆基花園 | 右面教業中學及街面 |
|---|---|---|
| 0–14 | 深淺灰包角、低窗台及玻璃、密排窗式冷氣 | 橙啡細方磚高端牆、白直柱、綠短柱、轉角黃線。橫道圖點 9.16。 |
| 14–33 | 開放櫃檯、舖門凹位、機車轉汽車 | 濃密遮蔭、灰牆基座、細長通風窗、遮陽片。 |
| 33–55 | 第 3 座石柱大堂，由地舖轉車庫 | 國際部門面候選範圍延至 70。橙色面磚、深凹鋁框玻璃門和銀色校牌。 |
| 55–79 | 平台連續，上部兩塔之間透空約 24 米。深車道、鏤空、花槽與紅箱 | 靠近門口樹蔭，對面街具與視線交錯，切勿把工作車做永久建物。 |
| 79–99 | 鮮綠圓角舖、窄店、深灰玻璃大框，近路樹有帽頂紅櫃 | 窗帶與灰白立柱相間，部分低層被冠幅遮住。 |
| 99–119 | 第 2 座棕色門廊、金屬閘、短簷篷 | 向東端有電單車位，位置和數量待查。 |
| 119–137.57 | 261 號圖點 128.02，轉角牌、暖白厚框、樹穴支架 | 橫道 123.31，停車讓先圖點 129.62。對面陳列館灰褐長面由 165.04 左右開始。 |

這些是指引範圍，無精確門牌距離。教業形體從 s=11.19 至 127.19，正面 d 約 +6.48 至 +6.77，地圖樓高 24.6 米，保留 L 形體、後方原運動場和窗扇深度。恆基正面 d 約 −12.99 至 −11.31，沿街第 3 座及第 2 座，後排第 4 座及第 1 座。平台 13.5 米而四塔各總高 54.5 米，兩個高度不可相加。[樓盤資料](https://mo.centanet.com/EstatesHandBook/details?id=dd79c272-8eaa-4aa7-af49-8549514b4a56) 標示 16 層，OSM 17 層，保留差異。兩側建築線相距約 18–19.5 米，這個數值包括行人空間，沒有路緣測量。羅馬街 OSM 只標示單向，未標行車線數。鄰路雙線標記不能轉移過來。

### 最容易誤讀的地方

* [教青局第 5 頁](https://portal.dsedj.gov.mo/webdsejspace/addon/upload/Upload_viewfile_page.jsp?id=83059#page=5) 對照 A 是冼星海校本部，B 是羅馬街國際部。B 門面 [左側](https://commons.wikimedia.org/w/index.php?oldid=1206173198) 及 [右側](https://commons.wikimedia.org/w/index.php?oldid=1306094523) 為同一凹口。兩圖的報稱定位相差約 132 米，門口應按外觀、門牌和影片核對。s=44.80、d=15.17 僅是國際部 POI，落在建築內。
* [2026 年 12 月 12 日羅馬街](https://commons.wikimedia.org/w/index.php?oldid=1315553935) 拍在相鄰宋玉生廣場口，距本段約 137 米。朝向記錄也偏離街軸。只可比對通用街牌、鋪地等類別，不能填補本段。已從原有 5,679 筆索引擴大篩查，190 米內 465 筆、另有 13 筆名稱線索，75 米內 54 筆均無 2025 年起的拍攝記錄。[目視例證 15 筆](evidence/commons.json) 有逐項排除原因。這並非全球影像庫均無照片的結論。
* [2020 公報](https://images.bo.dsaj.gov.mo/legismac/2020/S2/2020_09/DESSTOP14XX20.pdf#page=2) 提及運動場擬增建九層，不能推定已落成。校本部另一角、廣場和館短面照片不可直接貼到羅馬街。門面、招牌、校徽、社團標誌和藝術品需獨立設計，不採用第三方圖像。
* [2023 交通局清單](https://www.dsat.gov.mo/dsat/events_detail.aspx?a_id=13F7B1239BDD5DF215E64B0A589AAD76) 第 29、30 項寫取消馬濟時兩個過路處。但 [2024 年 05:34](https://www.youtube.com/watch?v=eqdewJ0Id-s&t=334s) 及 [2025 年發布 10:35](https://www.youtube.com/watch?v=FBxCuW8BHpQ&t=635s) 各有橫道。兩處都須重查，勿和羅馬街上兩個過路圖點混在一起。

## 工程及盲點

[2138/2026](https://www.dsat.gov.mo/dsat/croad_detail.aspx?id=275379) 表明 7 月 24–31 日工程影響教業近冼星海的電單車泊位。[2325/2026](https://www.dsat.gov.mo/DSAT/croad_detail.aspx?id=275785) 覆蓋 8 月 11–26 日管道、電纜、照明及街渠，部分泊位暫改上落客貨。[2487/2026](https://www.dsat.gov.mo/dsat/croad_detail.aspx?id=276099) 涵蓋 8 月 27–29 日重鋪，30–31 日標線及標誌，列出 4096 01–09、4092 14–22、4093 23–35 共 31 個咪錶編號。未取得施工後的落成照片、逐格座標或數量調整證據。

下次現場或具權影像優先核對三組。第一組從馬濟時兩邊橫道向路口拍，核對校舍西端低層門窗、最新道路標記。第二組在恆基平台車庫及校門相對拍，需避開可辨識人物，量路緣、車道口及門牌距離。第三組從冼星海向西和沿校側向東拍，確認電單車位、咪錶、燈具、停車讓先及館長面遮擋。每筆保留拍攝時間、位置、真北朝向、作者和授權。

## 重播

在本目錄用 Python 3.9 或以上執行。

```sh
python3 -B tools/coverage.py
python3 -B tools/check.py
shasum -a 256 -c SHA256SUMS
```

如環境已有 pyosmium，可對原快照執行 `python3 -B tools/project.py /path/to/macau-261225.osm.pbf | cmp - geometry.json`。原 PBF 的 SHA-256 已鎖定，資料更新時須另行覆核。 `python3 -B tools/draw.py` 重新輸出原創街廓圖。RED 和 GREEN 都在 evidence。機械檢查只覆蓋本資料包，沒有替代獨立街景驗收。

[資料來源條款](https://www.openstreetmap.org/copyright)　© OpenStreetMap contributors，geometry.json 為 ODbL 1.0 衍生資料庫，保留來源及同授權義務。其餘事實紀錄各自標示權利。協作時僅取 delivery 內容，研究快取並非交付物。
