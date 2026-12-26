"""Build a scale block plan with a separate legend for estimated study windows."""
import html,json,pathlib
root=pathlib.Path(__file__).resolve().parents[1]
geo=json.loads((root/'geometry.json').read_text())
obs=json.loads((root/'observations.json').read_text())
g=geo['features']
out=[]
add=out.append
scale=7
x=lambda s:190+s*scale
y=lambda d:658+d*scale
def label(a,b,t,size=20,color='#203139',weight=500,anchor='middle',rot=0):
    transform=f' transform="rotate({rot} {a} {b})"' if rot else ''
    add(f'<text x="{a}" y="{b}" text-anchor="{anchor}" font-size="{size}" font-weight="{weight}" fill="{color}"{transform}>{html.escape(t)}</text>')
def poly(key,color,stroke='#36545b',width=1.6):
    pts=' '.join(f'{x(s):.2f},{y(d):.2f}' for s,d in g[key]['points'])
    add(f'<polygon fill="{color}" stroke="{stroke}" stroke-width="{width}" points="{pts}"/>')
def line(a,b,c,d,color,width=1,dash='',arrow=''):
    add(f'<path d="M{a:.1f} {b:.1f}L{c:.1f} {d:.1f}" stroke="{color}" stroke-width="{width}" fill="none"'+(f' stroke-dasharray="{dash}"' if dash else '')+(f' marker-end="url(#{arrow})"' if arrow else '')+'/>')
def box(a,b,w,h,fill,r=0):
    add(f'<rect x="{a:.1f}" y="{b:.1f}" width="{w:.1f}" height="{h:.1f}" rx="{r}" fill="{fill}"/>')
def dot(a,b,r,color):
    add(f'<circle cx="{a}" cy="{b}" r="{r}" fill="{color}"/>')
add('<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1336" viewBox="0 0 1600 1336" role="img" aria-label="羅馬街實證與暫定比對範圍">')
add('<defs><clipPath id="panel"><rect x="36" y="138" width="1528" height="990" rx="12"/></clipPath>')
for name,color in [('road','#496675'),('walk','#ae4c27'),('visit','#006f63'),('ink','#1e3036')]:
    add(f'<marker id="{name}" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto"><path d="M0 0 L6 3 L0 6z" fill="{color}"/></marker>')
add('</defs><g font-family="PingFang TC, Heiti TC, Noto Sans CJK TC, system-ui, sans-serif">')
box(0,0,1600,1336,'#f6f3ed')
label(42,56,'新口岸　羅馬街',39,'#162d36',750,'start')
label(42,95,'RUA DE ROMA    /    137.57 m    /    067.81°',22,'#496675',600,'start')
label(1558,53,'馬濟時總督大馬路  →  冼星海大馬路',28,'#193943',650,'end')
label(1558,92,'沿街向右，右側為校舍。街軸朝東北偏東，圖上方並非正北。',19,'#496675',500,'end')
add('<g clip-path="url(#panel)">')
box(36,138,1528,990,'#fffef9')
for i in range(-20,200,10):line(x(i),138,x(i),1128,'#e4e9e6')
for i in range(-70,70,10):line(36,y(i),1564,y(i),'#e4e9e6')
for key in ['jaime_far','jaime_near','west_connector','west_block','xian']:
    a=g[key]['points']
    line(x(a[0][0]),y(a[0][1]),x(a[-1][0]),y(a[-1][1]),'#8ba0aa',3,'12 6')
poly('kin_heng_long_podium','#e8e6de','#bbb9b1')
poly('tong_nam_ah_podium','#e8e6de','#bbb9b1')
poly('podium','#c6dcd6')
for key in ['tower4','tower1']:poly(key,'#a6c8c4')
for key in ['tower3','tower2']:poly(key,'#7eb7ae')
poly('school','#eeb28a','#995634',2)
poly('court','#e0e9d6','#7a9270')
poly('museum','#cdcac2','#73685d',2)
for v in [-10,0,137.57]:
    d0,d1=(-35,-58) if v!=0 else (36,60)
    line(x(v),y(d0),x(v),y(d1),'#496675',3,arrow='road')
label(x(-5),y(-35),'馬濟時總督大馬路',20,'#304852',600,rot=-90)
label(x(145),y(2),'冼星海大馬路  ·  Avenida Xian Xing Hai',20,'#304852',600,rot=-90)
label(x(177),y(-2),'澳門回歸賀禮陳列館　20.8 m',24,'#4a4843',650,rot=-90)
label(x(184),y(-2),'灰褐長面距街末約 27.5 m',17,'#595349',500,rot=-90)
label(x(32),y(-59),'恆基花園  ·  第 4 座',22,'#153f41',650)
label(x(107),y(-59),'恆基花園  ·  第 1 座',22,'#153f41',650)
label(x(32),y(-17.7),'第 3 座    147 – 189',22,'#0f393b',700)
label(x(107),y(-16.6),'第 2 座    195 – 261',22,'#0f393b',700)
label(x(70),y(-46),'連續平台',20,'#205152',650)
label(x(70),y(-41),'13.5 m',19,'#205152',600)
label(x(70),y(-34),'上層間距',18,'#205152',550)
label(x(70),y(-30),'約 24 m',18,'#205152',550)
label(x(70),y(-26),'兩側高 54.5 m',16,'#205152',550)
label(x(43),y(15.7),'教業中學  ·  羅馬街向橙磚校舍',23,'#703d23',700)
label(x(100),y(31),'教業中學',29,'#703d23',700)
label(x(100),y(37),'Escola Kao Yip',20,'#753e26',550)
label(x(100),y(44),'圖示高度 24.6 m',19,'#753e26',550)
label(x(100),y(49),'主入口朝冼星海一側',17,'#753e26',500)
label(x(44),y(39),'運動場圖徵',22,'#334e34',650)
label(x(44),y(44),'2020 年有校舍擴建計劃',17,'#455f45',500)
label(x(44),y(49),'現在輪廓、樓層待查',17,'#455f45',500)
line(x(0),y(0),x(137.57),y(0),'#496675',3,'7 5')
line(x(39),y(0),x(94),y(0),'#496675',4,arrow='road')
label(x(66),y(-2.2),'羅馬街  ·  Rua de Roma',21,'#304852',700)
label(x(66),y(4.5),'單向行車  ·  只畫中心線',17,'#496675',500)
for key in ['cross_w','cross_e']:
    s,t=g[key]['point'];dot(x(s),y(t),7,'#006f63')
    label(x(s),y(-2.2),str(s)+' m',15,'#006f63',650)
s,t=g['stop']['point'];dot(x(s),y(t),6,'#b44227');label(x(s),y(4.5),'停 129.62',15,'#933622',650)
for s,txt in [(0,'0'),(137.57,'137.57')]:
    dot(x(s),y(0),6,'#192f36')
    box(x(s)-32,y(-10),64,25,'#263c43',4)
    label(x(s),y(-10)+18,txt,15,'white',600)
for s in [10,20,30,40,50,60,70,80,90,100,110,120,130]:
    line(x(s),140,x(s),154,'#778e91',1.5)
    label(x(s),172,str(s),14,'#537177',500)
for s in [0,137.57]:
    line(x(s),140,x(s),154,'#465e60',2.5)
    label(x(s),172,str(s)+' m',14,'#304852',600)
# These are explicitly broad target intervals, with no implied surveying accuracy.
line(x(40),y(7.3),x(70),y(7.3),'#995634',6,'10 5')
label(x(55),y(10.4),'國際部門面待定位',15,'#673118',650)
line(x(49),y(-12),x(79),y(-11.7),'#184a42',5,'10 5')
label(x(64),y(-8),'車庫洞口待量',15,'#16463d',650)
line(x(3),y(55),x(7.53),y(44),'#1e3036',3,arrow='ink')
label(x(8.5),y(42),'N',20,'#1e3036',700)
line(x(3),y(61),x(13),y(61),'#253941',5)
line(x(13),y(61),x(23),y(61),'#99a9aa',5)
label(x(13),y(59),'20 m',15,'#253941',650)
add('</g>')
label(42,1163,'實拍比對',21,'#1e3036',700,'start')
line(x(0),1156,x(137.57),1156,'#006f63',3,arrow='visit')
label(1553,1163,'2022 年 5 月  ·  04:11 → 06:48',18,'#006f63',600,'end')
line(x(137.57),1190,x(0),1190,'#ae4c27',3,arrow='walk')
label(1553,1197,'2024 年 6 月  ·  02:00 → 05:15',18,'#9c4322',600,'end')
colors=['#e7c4a8','#dfded4','#d7e8e1','#badad4','#d7e8e1','#dfded4','#e7c4a8']
for (i,s),name in zip(enumerate(obs['sections']),['西口','店舖','3 座','車庫','綠框舖','2 座','東口']):
    a,b=map(x,s['s_m']);box(a+1,1212,b-a-2,33,colors[i],3);label((a+b)/2,1235,name,16,'#203139',600)
label(42,1236,'暫定分段',21,'#1e3036',700,'start')
label(1558,1236,'2026 年 8 月工程後待核',18,'#933622',600,'end')
line(40,1262,1560,1262,'#c4cdca')
label(42,1292,'圖源  © OpenStreetMap contributors  ·  ODbL 1.0  ·  openstreetmap.org/copyright',17,'#405961',500,'start')
label(42,1318,'綠點為地圖過路點。棕點為停車讓先圖點。非現場量度，缺路緣定位、路寬及最新工程驗收。',16,'#405961',500,'start')
label(1558,1295,'GTAMO    /    2026.12.26',19,'#405961',650,'end')
add('</g></svg>')
(root/'plan.svg').write_text('\n'.join(out)+'\n')
