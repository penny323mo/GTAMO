# 嘉樂庇總督大橋兩岸導航

## 要求及驗收

按車種處理舊橋同兩岸接駁，只放行已核實嘅巴士及的士導航。私家車、未指定車種及未知類別不可抄舊橋捷徑。大橋仍可以手動行駛，維持現有交通模擬、碰撞、路面、地圖及不帶車種嘅拓撲查詢。唔會單憑路名或者全域解除 access=no。

以實際地圖原版及加密取樣版重現四組路徑。北入 518454787→247812353，北出 247812353→1448225228，南出 594810780→1515997042，南入 1515997033→594810780。每組巴士同的士都須連續經過 22988070。兩岸主街雙向跨區須接通，氹仔四條分支各驗一次，私家車另經其他路線。檢查單行、兩邊禁止掉頭及只准直去、最近可用節點、地圖版本不符及無關禁行道路。Worker 要用同一車種選點及計路，唔可令上一個請求嘅通行權留喺下一個請求。

## 設計決定

只喺同一份圖上按要求篩選可通行邊，避免為三種車同時常駐三份全城路網。既有 edgesFrom(node, prev) 提供原有幾何拓撲，導航與最近節點預設私家車。新參數置末，唔改原有 incoming edge。權限以同一快照嘅原始標籤復原，正向授權須符合資料時間、來源指紋、道路種類、方向、端點及現行 access。既有路段、方向同轉彎規則不變。

## 資料來源及權限界線

覆核日 2026-12-28。[交通事務局大橋簡介](https://www.dsat.gov.mo/DSAT/subpage.aspx?a_id=1614585011)（未標發佈日）由 2007 年起列舊橋為公交及特種車輛專用。[立法會會刊 2016-02-29 第 41 頁](https://www.al.gov.mo/uploads/attachment/2017-07/65053597ef9bf6d979.pdf#page=41) 有巴士、的士及另獲特許嘅車輛。[交局 1104/2026](https://www.dsat.gov.mo/dsat/croad_detail.aspx?id=273343)（2026-04-17）確認入口分別近亞馬喇前地同蘇利安圓形地。無推斷個別特許車輛或緊急車輛牌照，亦無將普通私家車當的士。原始橋身同橋頸嘅 15 t 標記保留於資料庫，車種參數只表示獲准通行嘅服務，唔做車重、牌照或班次審核。

[交局 2916/2026](https://www.dsat.gov.mo/DSAT/croad_detail.aspx?id=276927)（2026-10-05）只列監測保養。另有 [2340/2026](https://www.dsat.gov.mo/DSAT/croad_detail.aspx?id=275797)（08-11）指定澳門往氹仔 12-28、29 各 10:00–12:00 及 23:30–翌日 04:30 景觀照明保養，[160/2026](https://www.dsat.gov.mo/DSAT/croad_detail.aspx?id=271455)（01-14）至 12-31 每日 09:30–12:30 氣象設備緊急檢修。以上係有限度通車窗口，未證實現場佔線，無據此永久封橋。公告並非實拍，上載日未知，無取得或使用影像，正式實景新增 0。

© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，ODbL 1.0。[Geofabrik 澳門](https://download.geofabrik.de/asia/china/macau/) PBF 快照 2026-12-25 21:21:35 UTC，SHA-256 `6e71567d04fb55ea667bf888b5b48dd37f9074f6d6e4afcd6f952420bf8ff175`，與 macao.json.gz 的 meta.sha256 相同。THIRD-PARTY.txt 內 ODbL 附錄嘅 carvalhoAccess 逐路保留原始路點、投影座標、方向、車種標記、版本及編輯時間。座標系見 GEODATA.txt。快照時間與編輯時間都唔代表拍攝日。

- 原始 10 條 way 全部有 access=no、bus=yes、taxi=yes、psv=yes。pack.py 只保留一個 access 值。22988070 得到 motor_vehicle=designated，1463993665 得到 motor_vehicle=yes，另外八條變成一律 no。
- 北入 183958886、北出 173871927，南入 241738665、南出 138278270；南面入橋兩支 138278268、183749849，出橋兩支 138278269、285688167。保持 16013309–16013312 四項轉向限制。核實全部十段原始節點及四項規則先開放額外通行權。缺資料、改線或改權限要重查來源。
- StreetNetwork.route(start, goal, incoming, vehicle)、routeThrough(stops, vehicle)、nearestNode(point, vehicle) 及 Stream.direct(from, to, vehicle) 可選 bus、taxi、motorcar，省略就用 motorcar。主動駕駛同街上車流模擬維持原有物理判定；呢項驗證唔涵蓋選車 UI、NPC 車種分配、新巴士班次、全澳牌照規則、iPhone 幀率或實機行車。

## 重建同驗證

使用與原地圖相同嘅來源 PBF，現有 GIS 工具經 SHA-256 檢查再抽取；以下比較程序唔會覆寫現有資料。

```sh
python3 -B tools/gis/supplement.py "$PBF" | cmp public/GEODATA.txt -
python3 -B tools/gis/carvalho.py "$PBF" | cmp design/roma/carvalho-access.json -
node tools/credits.mjs --check
node --test --test-concurrency=1 tests/carvalho-routing.test.mjs tests/carvalho-worker.test.mjs tests/roads.test.mjs tests/atlas.test.mjs tests/straits-grade.test.mjs tests/straits-worker.test.mjs tests/amaral-landing.test.mjs tests/amaral-approach.test.mjs tests/vehicle-support-bridges.test.mjs tests/carvalho-joints.test.mjs tests/taipa-landfall.test.mjs tests/crossing-tags.test.mjs tests/geodata-supplement.test.mjs
```

改前四條指定路徑全部無解，新增導航測試 8/9 失敗，Worker 測試 2/2 失敗。補齊資料、權限同 API 後，上述 55/55 通過，TypeScript 檢查通過。由 PBF 再生成嘅 GEODATA.txt 逐位元組相符，原有地標登記冊同地圖維持原始指紋。十段道路另見 [ODbL 資料](carvalho-access.json)。加密取樣路網由 518454787 往 1515997023，巴士及的士經舊橋約 2,673 m，私家車經另一橋約 5,495 m。由 1515997027 往 1448225228，分別約 2,702 m、6,064 m。距離係遊戲路網中心線累計，未作實地測量。

## 整合覆核

先以錯誤來源、缺少快照、漏轉向限制、改寫入口或截短支路測試。五項原本都錯誤容許由橋頸進入橋身。現將十條已知道路嘅導航限制同獲准車種名單分開。只有路網、方向、來源及轉向限制全部吻合先可開放指定巴士及的士。省略車種時沿用原有 worker 訊息，由路網選用私家車預設。無車種嘅物理拓撲查詢仍保留原有邊。

只對 ID 亦唔足夠。獨立覆核改動路點一公里，保留所有節點 ID，原本仍然畀的士上橋。新增反例覆蓋十條路、加密取樣中途點、插入點、移除點、改寫合成 ID 同重複轉彎限制。現用獨立 PBF 抽取嘅米制座標逐點比對，並由原有線段按相同規則重新取樣。原圖同正確加密版各自保持 10/10，任一條有偏差即 0/10。另見[兩岸道路資料限制](amaral-access-review.md)。
