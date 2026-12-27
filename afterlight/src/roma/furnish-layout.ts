import type {Building} from '../world/types.ts'

export type Side='north'|'south'
export type FurnishingOptions={
  /** Return the actual kerb Z before taking this item's setback. X and Z are in metres. */
  curb?:(x:number,side:Side)=>number
  offsetZ?:number
  grade?:number
}
const lines:Record<Side,[number,number][]>={
  north:[[5,-5.6],[9,-4.45],[13,-4.45],[16,-7.65],[30,-7.65],[33,-8.87],[55,-8.55],
    [58,-4.35],[82,-4.35],[86,-5.05],[89,-8.22],[116,-7.93],[120,-4.32],[129,-4.32],[133,-6.6]],
  south:[[6,6.1],[10,4.15],[18,4.15],[21,4.62],[119,4.84],[123,4.2],[128,4.2],[132,6.1]],
}
/** Editable reference polylines. The underlying OSM road has no kerb survey. */
export function romaCurb(x:number,side:Side){
  const p=lines[side]
  if(x<=p[0][0])return p[0][1]
  for(let i=1;i<p.length;i++){
    if(x>p[i][0])continue
    const [a,z]=p[i-1],[b,w]=p[i]
    return z+(w-z)*(x-a)/(b-a)
  }
  return p[p.length-1][1]
}

type Evidence={
  url:string;captured:string|null;published:string|null;uploaded:string|null;updated:string|null
  reviewed:string;rights:string;gap:string;scope:'street'|'form-only';httpModified:string|null
}
function proof(url:string,captured:string|null,published:string|null,uploaded:string|null,rights:string,gap:string,
  updated:string|null=null,httpModified:string|null=null,scope:Evidence['scope']='street'):Evidence{
  return {url,captured,published,uploaded,updated,reviewed:'2026-12-26',rights,gap,
    scope,httpModified}
}
const viewOnly='僅目視研究，未取得影像匯入遊戲的使用權'
const timeGap='拍攝日期、位置和鏡頭未標定，不能據發布日推定工程後狀況'
const mo=(time:number)=>proof('https://www.youtube.com/watch?v=nZVxIc-1pFM&t='+time+'s',null,'2026-12-21',null,viewOnly,timeGap)
const june=(time:number)=>proof('https://www.youtube.com/watch?v=eqdewJ0Id-s&t='+time+'s','2024-06','2024-06-02',null,viewOnly,
  '作者只註明月份。數量、型號及米制點位未量度，早於 2026 年路面工程')
export const furnishingEvidence={
  westCourt:{...proof('https://www.youtube.com/watch?v=nZVxIc-1pFM&t=351s','2026-11-02','2026-12-21',null,viewOnly,
    '影片字幕標示拍攝日。樁距、出入口、泊車類型及樹穴以 251 至 431 秒畫面推算，未經測量。'),reviewed:'2026-12-27'},
  avenue:proof('https://mo.centanet.com/CentalineMacauImage/BuildingImg/2018090416391623.jpg',null,null,null,viewOnly,
    '舊照所見三個綠桶可移動，未核近期是否仍在。伺服器修改記錄無法證明拍攝日期',null,'Tue, 04 Sep 2018 08:39:16 GMT'),
  east:proof('https://commons.wikimedia.org/?curid=156207629','2024-11-12T09:43:48',null,'2024-12-04T07:12:44Z','CC0，僅目視對照',
    '冼星海校側的四面玻璃燈、圓頭樁、栓和幼樹。相機報稱位置距羅馬街街軸約 50 米，僅參考造型，未確認轉角位置','2026-02-27T23:34:39Z',null,'form-only'),
  junction:proof('https://commons.wikimedia.org/?curid=139125280','2023-10-18T13:27:01',null,'2023-10-18T12:55:21Z','CC BY-SA 4.0，僅目視對照',
    '校舍另一轉角距羅馬街約 113 米，僅對照樁頭及塗裝。排除為羅馬街點位證據','2026-06-17T00:40:25Z',null,'form-only'),
  west:proof('https://www.youtube.com/watch?v=RJN0y4u763Q&t=498s',null,'2026-11-10',null,viewOnly,timeGap),
  westHydrant:mo(242),westMeter:mo(208),centralTree:mo(184),westArm:mo(219),eastMeter:mo(150),
  garage:mo(196),eastCorner:mo(92),young:june(132),eastArm:june(139),cabinet:june(229),
  aprons:june(238),school:june(243),schoolCanopy:june(262),westTree:june(301),
}
export type FurnishingKind='tree'|'sapling'|'hydrant'|'post'|'twin'|'arm'|'bin'|'meter'|'cabinet'
export type Location={
  id:string;side:Side;kind:FurnishingKind;x:number;y:number;z:number;yaw:number
  source:keyof typeof furnishingEvidence;estimated:true;setback:number;size:number;variant:number
}
type RecordPoint=[Side,FurnishingKind,number,number,keyof typeof furnishingEvidence,number?,number?]
const n:Side='north',s:Side='south'
// x, setback from kerb, observed reference, relative scale and orientation adjustment.
// Both garage openings, both zebra axes and the school entrance are intentionally empty.
const records:RecordPoint[]=[
  [n,'post',5.7,.41,'westHydrant'],[n,'hydrant',7.32,.44,'westHydrant'],[n,'post',11.12,.27,'westHydrant'],
  [n,'sapling',12.92,1.36,'west',1.04],[n,'arm',16.65,.37,'westArm',1.02],
  [n,'tree',27.75,.726,'westTree',.84],[n,'meter',32.73,.38,'westMeter'],
  [n,'tree',39.76,.79,'westTree',.87],[n,'arm',46.85,.432,'westArm',.985],
  [n,'sapling',51.44,.716,'westMeter',.954],[n,'meter',53.25,.31,'westMeter'],
  [n,'post',57.63,.37,'garage'],[n,'post',57.58,2.21,'garage'],[n,'post',57.55,4.18,'garage'],
  [n,'post',65.31,.277,'garage'],[n,'post',65.4,2.38,'garage'],[n,'post',65.48,4.63,'garage'],
  [n,'tree',67.37,1.41,'centralTree',.959],[n,'post',68.57,.25,'centralTree'],
  [n,'post',70.87,.236,'centralTree'],[n,'tree',72.76,1.28,'centralTree',1.12],
  [n,'post',73.05,.24,'centralTree'],[n,'post',75.08,.28,'aprons'],[n,'post',75.13,2.18,'aprons'],
  [n,'post',75.06,4.20,'aprons'],[n,'post',82.63,.267,'aprons'],[n,'post',82.73,2.29,'aprons'],
  [n,'post',82.82,4.57,'aprons'],[n,'sapling',83.85,.975,'cabinet',.916],
  [n,'cabinet',85.53,1.21,'cabinet'],[n,'arm',88.77,.41,'cabinet'],
  [n,'tree',96.94,.724,'eastMeter',.865],[n,'meter',100.12,.38,'eastMeter'],
  [n,'tree',109.2,.725,'eastMeter',.903],[n,'meter',114.11,.344,'eastMeter'],
  [n,'arm',117.57,.423,'eastArm',1.035],[n,'post',120.34,.243,'eastCorner'],[n,'post',121.76,.223,'eastCorner'],
  [n,'sapling',126.3,1.16,'young',1.007],[n,'post',128.52,.33,'eastCorner'],[n,'post',130.03,.38,'eastCorner'],
  [s,'post',7.22,.261,'avenue'],[s,'post',10.75,.268,'avenue'],[s,'post',12.23,.247,'avenue'],
  [s,'bin',17.56,.57,'avenue',1,-.052],[s,'bin',18.22,.596,'avenue',.993,.035],[s,'bin',18.89,.58,'avenue',1.004,-.018],
  [s,'tree',19.96,.747,'avenue',.967],[s,'tree',26.89,.725,'avenue',1.083],[s,'tree',35.52,.656,'avenue',.942],
  [s,'tree',43.58,.742,'schoolCanopy',1.114],[s,'tree',57.31,.634,'school',.933],[s,'tree',67.61,.714,'schoolCanopy',1.046],
  [s,'tree',78.58,.665,'school',.981],[s,'tree',89.52,.618,'school',.94],[s,'tree',101.78,.723,'schoolCanopy',1.074],
  [s,'tree',113.22,.663,'eastArm',.97],[s,'post',119.53,.26,'eastCorner'],[s,'post',121.39,.25,'eastCorner'],
  [s,'post',125.22,.29,'eastCorner'],[s,'post',127.08,.39,'eastCorner'],
  // Return at Avenida Xian Xing Hai. The feed also shows a single-arm street lamp opposite.
  [s,'post',128.62,1.13,'east'],[s,'post',129.49,2.56,'east'],[s,'post',129.83,4.11,'east'],
  [s,'hydrant',129.91,4.81,'east',1,-Math.PI/2],[s,'sapling',129.62,7.04,'east',1.05,-Math.PI/2],
  [s,'twin',129.8,10.58,'east',1,-Math.PI/2],
]

export function furnishingPlan(buildings:Building[],options:FurnishingOptions={}):Location[]{
  const active=new Set(buildings.filter(b=>b.points.length>=3).map(b=>b.id))
  const curb=options.curb??romaCurb,offset=options.offsetZ??0,y=options.grade??.105
  if(!Number.isFinite(offset+y))throw RangeError('Invalid furnishing grade or offset')
  const plan:Location[]=[]
  for(const [index,[side,kind,x,setback,source,size=1,turn=0]] of records.entries()){
    if(!active.has(side===n?328757037:192179930))continue
    const z=curb(x,side)+(side===n?-setback:setback)+offset
    if(!Number.isFinite(z))throw RangeError('Invalid kerb coordinate at '+x)
    const id=(side===n?'N':'S')+'-'+kind+'-'+x.toFixed(2)
    plan.push({side,id,kind,x,z,y,setback,source,estimated:true,size,yaw:(side===n?0:Math.PI)+turn,variant:index})
  }
  return plan
}
