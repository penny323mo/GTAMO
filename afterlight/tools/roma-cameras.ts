/** Reproducible virtual cameras for Roma QA. No calibrated photo poses or reusable imagery.
 * Street axis © OpenStreetMap contributors, ODbL 1.0. See design/roma-cameras.md.
 */
import type {PerspectiveCamera} from 'three'

type Position=readonly [x:number,y:number,z:number]
type Checkpoint=readonly [name:string,...point:Position]
type Range=readonly [number,number]

export const romaAxis={
  lengthM:137.68,headingDeg:67.92726363626483,studyLengthM:137.57,studyHeadingDeg:67.81,
} as const

const unknownCamera={
  cameraPosition:null,cameraHeadingDeg:null,focalMm:null,
  revised:null,uploaded:null,reviewed:'2026-12-26',
} as const
const photo={
  ...unknownCamera,study:'delivery',sourceId:'hkphoto',viewKey:'sightline',frameId:'hkphoto',
  url:'https://mo.centanet.com/CentalineMacauImage/BuildingImg/2018090416391623.jpg',
  captured:null,published:null,httpModified:'Tue, 04 Sep 2018 08:39:16 GMT',
  rights:'未取得畫面或圖文再用權',seconds:null,sWindowM:[-11,6],
} as const
const gate={
  ...unknownCamera,study:'delivery',sourceId:'walk24',viewKey:'w24_door',frameId:'walk24@243',
  url:'https://www.youtube.com/watch?v=eqdewJ0Id-s&t=243s',
  captured:'2024-06',published:'2024-06-02',httpModified:null,
  rights:'未取得影片、肖像、配樂或圖像授權',seconds:243,sWindowM:[46,75],
} as const
function preview(sourceId:'roma26'|'west26',seconds:number,sWindowM:Range){
  const west=sourceId==='west26',code=west?'RJN0y4u763Q':'nZVxIc-1pFM'
  return {
    ...unknownCamera,study:'followup',sourceId,viewKey:null,frameId:sourceId+'@'+seconds,
    url:'https://www.youtube.com/watch?v='+code+'&t='+seconds+'s',
    captured:null,published:west?'2026-11-10':'2026-12-21',httpModified:null,
    rights:'未取得相片、影片或圖文再用權',seconds,sWindowM,
  } as const
}
type Reference=typeof photo|typeof gate|ReturnType<typeof preview>

const degrees=180/Math.PI
function view<Id extends string>(
  id:Id,title:string,reference:Reference,eye:Position,target:Position,vFovDeg:number,
  anchors:readonly Checkpoint[],gap:string,
){
  const dx=target[0]-eye[0],dy=target[1]-eye[1],dz=target[2]-eye[2]
  const width=reference.sourceId==='hkphoto'?1200:1280,height=reference.sourceId==='hkphoto'?800:720
  // All frames are landscape. Three.js uses filmGauge as horizontal film width here.
  const tanHalfHorizontal=Math.tan(vFovDeg/(2*degrees))*width/height
  return {
    id,title,reference,eye,target,width,height,vFovDeg,anchors,gap,
    headingDeg:(360+romaAxis.headingDeg+degrees*Math.atan2(dz,dx))%360,
    pitchDeg:degrees*Math.atan2(dy,Math.hypot(dx,dz)),
    hFovDeg:2*degrees*Math.atan(tanHalfHorizontal),focalMm:18/tanHalfHorizontal,
    calibrated:false,releaseCredit:0,
  } as const
}

export const romaCameras=[
  view('west-wide','馬濟時路口全景',photo,
    [-7.25,1.76,-9.95],[29.74,14.76,5.29],57.4,
    [['橙牆西角',11.4,13,6.46],['銀白直柱',18.72,13,5.9],['舊相綠桶',17.56,.72,4.72]],
    '資源修改時間不能確定拍攝日期。西端窗門及可移動物件可能已更換。'),
  view('west-in','馬濟時望入羅馬街',preview('west26',498,[0,14]),
    [4.66,1.69,-9.24],[31.01,3.97,-11.87],61,
    [['恆基西端舖面',11.4,2.08,-12.9],['幼樹支架',12.92,1.2,-5.81],['電單車列',20.77,1,-6.39]],
    '預覽有灰閘。模型同一位置係玻璃舖面，樹穴與泊位間距亦未量度。'),
  view('west-school','西口橫道望教業中學',preview('west26',508,[0,14]),
    [9.38,1.68,-5.96],[12.91,1.24,6.57],60,
    [['橫道中心',9.17,.025,0],['西端深門',15.03,1.65,6.49],['淺灰百葉',12.22,1.62,6.46]],
    '角度只取自預覽中嘅橫道同橙牆。舊照綠格窗同較新預覽有出入。'),
  view('lobby-3','恆基花園第 3 座 · 羅馬街 167',preview('roma26',219,[33,55]),
    [39.18,1.71,-10.57],[24.34,2.8,-8.27],63,
    [['茶褐石門廊',33.88,2.4,-12.41],['第 3 座門柱',31.35,2.4,-12.45],['單臂燈柱',16.65,2.25,-8.02]],
    '門牌有官方紀錄。門柱中心、車列長度同街燈位置由場景推算。'),
  view('school-gate','恆基側斜望教業中學國際部',gate,
    [59.19,1.72,-7.36],[51.6,2.78,6.63],53,
    [['金屬門扇',51.6,1.67,7.36],['門口上方橫窗',51.6,4.9,6.57],['右手邊樹幹',43.58,2.63,5.42]],
    '作者只提供拍攝月份。樹蔭遮擋部分入口，不能確認當前校門狀態。'),
  view('garage-west','西側車庫及綠柱',preview('roma26',196,[55,79]),
    [66.54,1.69,-8.65],[53.6,2.25,-9.65],61,
    [['西側車庫橫匾',61.47,3.62,-12.02],['綠柱',57.58,.56,-7.15],['西側洞口',61.47,1.65,-12.1]],
    '可辨認兩道車庫開口。標牌文字同出入方向未核實。'),
  view('garage-court','兩車庫之間望西',preview('roma26',190,[55,79]),
    [71.39,1.65,-10.98],[58.37,2.47,-5.19],59,
    [['西側車庫',61.47,2.13,-12.1],['樹幹',67.37,1.59,-5.76],['校舍窄橫窗',47.14,4.86,6.56]],
    '預覽有汽車橫過行人路。靜態對照只用車道、樹同對面校舍。'),
  view('garage-east','東側車庫與中庭交界',preview('roma26',179,[55,79]),
    [79,1.7,-8.46],[67,2.1,-11.93],63,
    [['東側車庫西門柱',75.84,1.72,-11.92],['花槽',73.44,.94,-11.55],['中庭老樹',72.76,1.67,-5.63]],
    '視角由車庫邊緣望中庭。紅箱、鋪磚同車道嘅位置仍待測量。'),
  view('lime-shop','綠色圓角舖面與東車道',preview('roma26',168,[79,99]),
    [89.31,1.68,-9.34],[77.22,2.02,-9.85],64,
    [['綠框',85.42,1.92,-11.83],['東側車庫',78.97,2.12,-11.83],['綠柱',82.73,.59,-7.03]],
    '比較外框深度及車道相鄰關係。舖名與品牌不作比對。'),
  view('lobby-2','恆基花園第 2 座 · 羅馬街 239',preview('roma26',144,[99,119]),
    [107.52,1.69,-9.36],[94.1,2.31,-10.46],62,
    [['茶褐石門廊',102.68,2.4,-11.53],['第 2 座門柱',105.56,2.4,-11.47],['咪錶',100.12,1.27,-8.50]],
    '門牌有官方紀錄。茶褐石門廊嘅實測尺度同咪錶間距未知。'),
  view('east-crossing','冼星海側橫道與停車線',preview('roma26',92,[119,137.57]),
    [130.53,1.69,-7.48],[126.03,.71,-1.87],59,
    [['橫道中心',123.41,.02,0],['STOP 字樣',127,.02,0],['停車線',129.72,.02,-.12]],
    '藍白街牌未有實測點位。標線同路緣須再核對路面工程後嘅日期。'),
  view('east-in','冼星海望入羅馬街',preview('roma26',87,[119,137.57]),
    [136.48,1.69,-7.19],[102.9,3.62,-5.42],62,
    [['恆基轉角',130.56,2.1,-11.32],['校舍東端',123,2.1,6.74],['過路線',123.41,.02,0]],
    '轉角包柱和橫道嘅相對位置可比較。未確認最新停車及路邊設施。'),
] as const

export type RomaCamera=typeof romaCameras[number]
export function romaCamera(id:string):RomaCamera{
  const shot=romaCameras.find(s=>s.id===id)
  if(!shot)throw new RangeError('Unknown Roma QA camera '+id)
  return shot
}

/** Apply to an unparented QA camera. Resize the render target to shot.width × shot.height. */
export function applyRomaCamera(camera:PerspectiveCamera,id:string):RomaCamera{
  const shot=romaCamera(id)
  camera.clearViewOffset()
  camera.filmGauge=36
  camera.filmOffset=0
  camera.zoom=1
  camera.aspect=shot.width/shot.height
  camera.fov=shot.vFovDeg
  camera.near=.055
  camera.far=650
  camera.up.set(0,1,0)
  camera.position.set(...shot.eye)
  camera.lookAt(...shot.target)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld(true)
  return shot
}
