# 南灣望旅遊塔的三塊車場地面

## 需求及驗收

南灣及旅遊塔兩個低視點的左側，原本在藍棚前只見大片淺色地面及幾條服務路。目標是沿原圖補回三個用途有別的車場，讓玩家在近處看到邊界、鋪面粗糙度和泊位方向，在遠處仍看得到新福利場。保留車道、入口、車棚、湖岸、地標和巴士服務。只有一般場按[南灣車輛規格](lake-rides.md)加入 32 輛可駕駛車。

沿 WebKit 見證畫面 1902 × 1170、垂直視角 59°，由原攝影機和目標反投影兩條平面射線。每段按一米取樣，須超過 65% 命中新鋪面，兩地間留空。沿實際眼高每三米另測一次，有鋪面的樣點過半應在本組件中直接看見地面或標線。三個原有建物、實際 WASM 路面均不得被鋪面、標線或碰撞體覆蓋。升降閘與兩個出生點以 Rapier 驗證可通過。兩個視點至塔身十米高度均須保持通視。地圖出現新通道、衝突水域、公園或建築時停用估算。近景限制八個網格及 35,000 個三角形，遠景逐層簡化並可回到近景，切換時不得重建，資源只釋放一次。

## 位置及來源

2026-12-27 澳門覆核。[Geofabrik 澳門 PBF](https://download.geofabrik.de/asia/china/macau/) 的資料庫同步時間為 2026-12-25 21:21:35 UTC。© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，[ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)。中心為投影多邊形質心換算的經度、緯度。下列日期為地圖編輯時間，不能證明實拍日期。

| 地塊 | 地圖編輯 UTC | 中心 | 原圖面積 m² | 實際繪製 m² | 用途及保留 |
| --- | --- | --- | ---: | ---: | --- |
| [1265047723](https://www.openstreetmap.org/way/1265047723) v3 | 2025-07-06 03:40:00 | 113.542838, 22.181825 | 16,256.32 | 14,567.17 | 只標一般泊車，營運方、車種及開放狀態未證。小車尺度標線屬推算 |
| [1265047725](https://www.openstreetmap.org/way/1265047725) v3 | 2026-10-20 09:24:54 | 113.541628, 22.180779 | 21,717.52 | 18,131.04 | 新福利旅遊塔巴士停泊區。場內服務路有私人通行標記，保留原藍棚 [640261101](https://www.openstreetmap.org/way/640261101) |
| [275266744](https://www.openstreetmap.org/way/275266744) v12 | 2026-10-20 09:24:54 | 113.543182, 22.181031 | 16,500.59 | 13,133.15 | 澳巴旅遊塔巴士停泊區，私人用途。保留 [495057830](https://www.openstreetmap.org/way/495057830)、[495057831](https://www.openstreetmap.org/way/495057831)、單行動線與[現有閘位](https://www.openstreetmap.org/node/12031211041)，不添加閘臂或門口 |

三塊地的資料庫記錄用 `GEODATA.txt` 的 `ways`，依各自編號提供 `points`、`closed`、`version`、`editTime` 與原始存在的 `amenity`、`access`、`landuse`、`name`、`name:zh`、`name:pt`。既有道路和建築取自 `macao.json.gz`。本組件不寫回原始資料。西緣草地 [192180023](https://www.openstreetmap.org/way/192180023) 在原圖與新福利場重疊約 0.28 m²，內退後交疊為零。

### 影像覆核

三張均為 LN9267 自攝，[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。只觀察可辨特徵，沒有使用影像像素、車身款式、商標或原相貼圖。拍攝時間照錄檔案頁，時區未知。上傳及頁面編輯依 Commons 的 UTC 記錄。首次對外發布時間均未知。朝向由相機記錄，從真北順時針量度。

| 來源 | 拍攝 | 上傳 UTC | 頁面編輯 UTC | 相機位置、方向及可辨特徵 |
| --- | --- | --- | --- | --- |
| [觀光塔街](https://commons.wikimedia.org/?curid=193588901) | 2026-06-09 15:15:09 | 2026-06-09 14:11 | 2026-08-02 20:06 | 113.541411, 22.182286，194.98°。可見藍棚、淺灰圍板、綠色彎管護欄、近地樹籬及燈桿。相機離最近地塊約 74 米，不能據此定出地界的實際樹籬位置 |
| [澳巴車場望塔](https://commons.wikimedia.org/?curid=193589424) | 2026-06-09 14:55:53 | 2026-06-09 14:25 | 2026-08-04 04:52 | 113.543869, 22.181889，259.80°。深瀝青、垂直白色分隔線、綠色花環鐵欄、空曠車道及分叉照明。相機距澳巴地界約 28 米，照片名稱與取景點不能反推出閘門座標 |
| [旅遊塔歷史俯拍](https://commons.wikimedia.org/?curid=129648873) | 2023-03-16 16:41:04 | 2023-03-16 15:30 | 2026-12-08 06:55 | 113.536956, 22.180469，52.08°。可見藍棚長軸、兩場的相對位置、斜列巴士及大片迴轉區。只作歷史方向參考，現況未證 |

[交通事務局 2026-05-31 公告](https://www.gov.mo/zh-hant/news/1240530/) 確認孫逸仙大馬路與觀光塔街交界在六月三日啟用巴士站，不能據此推斷車場的出入口。[文化局 2026-09-10 公告](https://www.gov.mo/zh-hant/news/1265157/) 確認國博文化館選址於旅遊塔東側，當時仍在推進設計。按同一投影，[規劃地塊 1450796481](https://www.openstreetmap.org/way/1450796481) 與上表三地依次重疊約 7,909.98、21,717.52 及 6,219.31 m²。藍棚在該規劃區內，距多邊形邊界約 49.92 米。未取得十二月最新全方向實拍，未確認遷場、圍封、拆卸或工程分界。保留泊車用途的估算，不製作未核實的新館、商店或臨時工地。正式街景驗收增量為零。

## 建模與整合

- 沿十六條實際服務路的折線排布，地面按用地輕微區分深淺。一般場以 2.65 × 5.10 米作小車尺度，新福利場每列間隔 4.45 米、法向進深 10.70 米並沿軸斜移 6 米，澳巴場為 3.65 × 11.40 米的垂直標線。這是可讀的原創配置，不表示實際容量、排位或車種獲確認。保留轉向與通行空間。兩個巴士場不增設車隊或車牌。三處均不增設泊位編號、虛構指示牌或標記出入口。
- 三個車場的邊界以矮花槽及綠色彎管、通透鋼欄、澳巴花環直欄區分。整幅淺灰圍板只留於外側回折面，服務路一帶使用疏欄。十二座雙頭照明設有收細桿身、斜撐及發光罩。高度、數量、欄段長度、位置及植栽屬估算，未宣稱測繪。十三段底座及十二座燈各自提供一個有向碰撞體，不在可見物件以外額外封路。
- 在 `Waterfront` 一次建立 `createLakeYards(data,materials)`，把回傳群組加入場景，合併 `colliders` 一次，轉發 `update(camera,night,wet)` 及 `dispose()`。沒有材質包時 `createLakeYards(data)` 可用無貼圖實色作單元檢查。正式整合傳入現有 KTX2 路面材質。現有建築及立面繼續由原組件負責，車輛、相機、道路及物理核心保持原狀。
- 地表高度為 −0.0155 米，標線為 −0.0105 米，服務路為 −0.008 米。在用地界內裁出道路和三個既有建築的空間。[分層過渡](nam-van-range.md)保留最遠 1,000 米內可見的地表。細葉及鐵花在 89 至 137 米間淡出，泊位線 234 至 330 米，邊界設施 430 至 660 米，瀝青 640 至 1,000 米。近景六次繪製、20,942 個三角形，31,650 個頂點，幾何屬性及索引合計 1,286,060 bytes，不含貼圖或影子通道。
- 原始驗證先以空群組重現地面、標線及燈具缺失。初次實心圍板使南灣與旅遊塔遠場的可見樣點分別只有 0/40、0/46。改用通透欄段後，南灣第 400 欄的 8–156、164–300 米分別命中 129/148、122/136 個地面樣點，其中三米間距的斜視取樣分別看見 38/43、33/40。旅遊塔第 300 欄的 81–126、134–297 米分別命中 45/45、137/163，斜視取樣看見 10/15、46/46。這些結果只測本組件，未計其他場景遮擋或圖像像素。
- 以 `node --test tests/lake-yards.test.mjs` 重跑。另以 Shapely 交叉計算原始 Float32 網格與附近 274 個道路三角形，瀝青、標線、碰撞體分別至少離路面 0.0157、0.599、1.799 米。瀝青及標線各自交疊面積為零，所有碰撞體離升降閘至少 10.51 米。瀏覽器整合、陰影與 iPhone 真機表現待驗。

## 重建裁切資料

在應用程式根目錄執行下列 Python，第一個參數是原始 PBF 路徑。沿用專案 GIS 環境加 Shapely 2.0.7。輸出僅送至標準輸出，對應 `lake-yards.ts` 的 `yards` 至 `courts` 常數區段。段落 SHA-256 為 `122bd5d986b5cf878a86ce50d8ef81b9a63c5fe6b394842fabc43ea867b20737`。折角使用與 `native/ribbon.cpp` 相同的相鄰法線和點積，資料一旦超出本次角度範圍即中止。用地內退 30 毫米，路面和建築各外擴 16 及 60 毫米以容納 Float32 捨入。更換圖資需重新核對地塊用途、出入口、交通方向及新增設施。

```python
import gzip,hashlib,json,sys
from math import hypot
from pathlib import Path
from shapely.geometry import Polygon,LineString
from shapely.ops import unary_union
sys.path.insert(0,'tools/gis')
from pack import osm,project
source=Path(sys.argv[1])
assert hashlib.sha256(source.read_bytes()).hexdigest()=='6e71567d04fb55ea667bf888b5b48dd37f9074f6d6e4afcd6f952420bf8ff175'
ids=[1265047723,1265047725,275266744]
raw={o.id:Polygon([project(n.lon,n.lat) for n in o.nodes])
     for o in osm.FileProcessor(str(source)).with_locations() if o.is_way() and o.id in ids}
zones={i:raw[i] for i in ids}
d=json.loads(gzip.decompress(Path('public/macao.json.gz').read_bytes()))
A=unary_union(list(zones.values()))
roads=[r for r in d['roads'] if r['kind']=='service' and LineString(r['points']).distance(A)<.01]
roofs=[b for b in d['buildings'] if b['id'] in [640261101,495057830,495057831]]
assert len(roads)==16 and len(roofs)==3
def cut(r):
 pts=r['points']
 normals=[]
 for (x,z),(u,v) in zip(pts,pts[1:]):
  l=hypot(u-x,v-z);normals.append(((z-v)/l,(u-x)/l))
 profiles=[]
 for i,(x,z) in enumerate(pts):
  m,n=normals[max(0,i-1)];u,v=normals[min(i,len(normals)-1)]
  dot=m*u+n*v
  assert dot>-.6
  t=r['width']/2/(1+dot)
  profiles.append([(x+j*t*(m+u),z+j*t*(n+v)) for j in [-1,1]])
 return unary_union([Polygon([*p,*reversed(q)]).buffer(0) for p,q in zip(profiles,profiles[1:])])
blocked=unary_union([cut(r).buffer(.016,join_style=2) for r in roads]+[Polygon(b['points']).buffer(.06,join_style=2) for b in roofs])
paving=[poly.buffer(-.03,join_style=2).difference(blocked) for poly in zones.values()]
def polys(g):return list(g.geoms) if hasattr(g,'geoms') else [g]
def jsonpts(pts):return json.dumps([[round(x,4),round(z,4)] for x,z in pts],separators=(',',':'))
print('const yards:[number,Point[]][]=[')
for k,p in zones.items():print(f' [{k},{jsonpts(list(p.exterior.coords)[:-1])}],')
print(']\nconst aisles=new Map<number,Point[]>([')
for r in roads:print(f" [{r['id']},{jsonpts(r['points'])}],")
print('])\nconst roofs=new Map<number,Point[]>([')
for b in roofs:print(f" [{b['id']},{jsonpts(b['points'])}],")
print('])\n// Cut courts, each outer loop followed by any holes. Metres in the city frame.\nconst courts:Point[][][]=[')
for k,g in zip(ids,paving):
 print(f' // w{k}')
 for p in polys(g):
  assert p.area>.005
  print(' [')
  for ring in [p.exterior,*p.interiors]:
   print('  '+jsonpts(list(ring.coords)[:-1])+',')
  print(' ],')
print(']')
```
