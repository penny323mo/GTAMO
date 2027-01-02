/** The public buildings round Senado Square, each after its own open photographs.
 * Outlines and heights come from the map; no photograph is embedded. */
import {BufferGeometry,CanvasTexture,DoubleSide,Float32BufferAttribute,Group,LinearMipmapLinearFilter,Mesh,MeshStandardMaterial,RepeatWrapping,SRGBColorSpace,ShapeUtils,Vector2} from 'three'
import {weather} from '../render/weathering.ts'
import {arcadeLevel} from '../world/arcade-floor.ts'

type Point=[number,number]
type Fill='glass'|'shutter'|'door'|'dark'|'porch'
export type Opening={shape:'arch'|'rect';w:number;h:number;sill:number;fill:Fill;deep?:number;frame?:number;ring?:number;hood?:'gable'|'awning'|'dome'|'none';/** What the bays beside a middle door have. */beside?:Opening;rail?:'iron'|'stone'|'box';tint?:number}
type Storey={h:number;open?:Opening;band?:number}
export type Front={storeys:Storey[];pitch:number;end?:number;pilasters?:number;crown?:'balustrade'|'plain'|'eaves';/** Height of a granite foot. */plinth?:number;/** A tall gate in the middle with a board above it. */gate?:string;gable?:{h:number;text?:string;sub?:string;crest?:number};text?:string;under?:string;textAt?:number;textSize?:number;balcony?:boolean}
export type Landmark={name:string;wall:number;trim:number;stone?:number;eave?:number;kind?:number;
  front:Front;
  /** Another front for the wall whose middle lies nearest this place. */
  special?:{near:Point;front:Front}[];
  tower?:'post'|'bank'|'church'|'sails';sign?:string;temple?:boolean
  /** Tiled roofs from one end of their ridge to the other. */
  ridges?:{a:Point;b:Point;half:number;h:number;hex:number}[]
  /** A house of the Taipa shore, a village temple, or the church above it. */
  built?:'cottage'|'veranda'|'shrine'|'carmo'|'colonnade'|'kiosk'|'tiled'}

const white=0xdcd9cf,granite=0xa09685,iron=0x23302c
const arched=(w:number,h:number,sill:number,fill:Fill,more:Partial<Opening>={}):Opening=>({shape:'arch',w,h,sill,fill,...more})
const square=(w:number,h:number,sill:number,fill:Fill,more:Partial<Opening>={}):Opening=>({shape:'rect',w,h,sill,fill,...more})

const senadoWing:Front={pitch:3.5,storeys:[
  {h:5.3,open:square(1.5,2.7,1.05,'glass',{frame:granite,tint:0x2c3633})},
  {h:6,open:square(1.35,2.75,.75,'glass',{frame:granite,hood:'gable',rail:'iron',tint:0x2c3633})}],crown:'plain'}
const senadoHall:Front={pitch:3.9,end:.9,storeys:[
  {h:5.3,open:square(1.6,3.3,.15,'door',{frame:granite})},
  {h:6,open:square(1.5,3,.5,'glass',{frame:granite,hood:'gable',tint:0x2c3633})}],balcony:true,pilasters:granite,
  gable:{h:4.2,crest:0x2f6b52},text:'市　政　署',textAt:10.62,under:'INSTITUTO PARA OS ASSUNTOS MUNICIPAIS',crown:'plain'}
const mercy:Front={pitch:3,end:1.1,storeys:[
  {h:5.9,open:arched(1.75,4.3,.1,'dark',{deep:1.1,ring:white})},
  {h:5.9,open:arched(1.45,3.6,.5,'dark',{deep:.9,ring:white,rail:'stone'})}],pilasters:white,crown:'balustrade'}
const yellowSide=(shade:Opening['hood']):Front=>({pitch:2.65,storeys:[
  {h:4.9,open:arched(1.7,3.9,.06,'dark',{deep:1.2,ring:white})},
  {h:4.9,open:arched(1.45,3.35,.5,'glass',{ring:white,hood:shade,rail:'box',tint:0x3a2a24})},
  {h:4.9,open:arched(1.45,3.35,.5,'glass',{ring:white,hood:shade,rail:'box',tint:0x3a2a24})}],crown:'balustrade'})
const yellowBack:Front={pitch:2.9,storeys:[
  {h:4.9,open:square(1.2,3,.3,'shutter',{frame:white,tint:0x6e3430})},
  {h:4.9,open:arched(1.2,3.3,.5,'shutter',{ring:white,tint:0x6e3430})},
  {h:4.9,open:arched(1.2,3.3,.5,'shutter',{ring:white,tint:0x6e3430})}],crown:'balustrade'}
const post:Front={pitch:3.35,storeys:[
  {h:6.1,open:arched(1.9,4.4,.35,'dark',{deep:.7,ring:0xbab7ab})},
  {h:5.7,open:square(1.35,2.9,.9,'glass',{frame:0xbfbcb0,hood:'gable',rail:'stone',tint:0x39423f})},
  {h:5.2,open:square(1.35,2.5,.9,'glass',{frame:0xbfbcb0,tint:0x39423f})}],pilasters:0xbfbcb0,crown:'balustrade'}
const bank:Front={pitch:4.1,storeys:[
  {h:5.3,open:arched(1.9,3.7,.7,'glass',{ring:granite,tint:0x1c3f78})},
  {h:5.3,open:square(1.25,2.5,1,'glass',{frame:white,hood:'gable',rail:'stone',tint:0x3c6c6a})}],pilasters:granite,crown:'plain',
  text:'BANCO NACIONAL ULTRAMARINO',textAt:9.9}
const bankCorner:Front={pitch:3.9,storeys:[
  {h:5.3,open:arched(2.5,4.4,.06,'dark',{deep:1.5,ring:granite})},
  {h:5.3,open:arched(2.5,4.1,.3,'dark',{deep:1.5,ring:granite,rail:'stone'})}],pilasters:granite,crown:'plain',gable:{h:1.9,text:'B.N.ULTRAMARINO'}}
const plaza:Front={pitch:4.2,storeys:[
  {h:6.3,open:arched(2.9,5.2,.06,'dark',{deep:1.3,ring:white})},
  {h:5.2,open:arched(2.3,4,.6,'glass',{ring:white,tint:0x26333a})},
  {h:5.2,open:arched(2.3,4,.6,'glass',{ring:white,tint:0x26333a})},
  {h:4.6,open:square(1.5,2.6,1,'glass',{frame:white,tint:0x26333a})}],crown:'balustrade'}

const barracks:Front={pitch:3.3,storeys:[
  {h:4.9,open:arched(1.9,4,.1,'dark',{deep:1.4,ring:white})},
  {h:4.7,open:arched(1.9,3.5,.45,'dark',{deep:1.4,ring:white,rail:'box'})}],crown:'balustrade'}
const museum:Front={pitch:4.2,storeys:[
  {h:4.6,open:square(3,2.7,.8,'glass',{frame:0x3f6d94,tint:0x27465c})},
  {h:4.4,open:square(3,2.1,1,'glass',{frame:0x3f6d94,tint:0x27465c})}],crown:'plain'}
const nave:Front={pitch:4.6,storeys:[
  {h:6.2,open:square(1.5,3.1,1.3,'glass',{frame:white,hood:'gable',tint:0x2b4a5c})},
  {h:5.8,open:arched(1.6,3.4,1,'glass',{ring:white,tint:0x2b4a5c})}],pilasters:white,crown:'balustrade'}
const chapel:Front={pitch:4.2,storeys:[
  {h:6.2,open:square(1.9,4.2,.15,'door',{frame:white,hood:'gable'})},
  {h:5.8,open:arched(1.7,3.6,.9,'glass',{ring:white,tint:0x2b4a5c})}],pilasters:white,crown:'balustrade',gable:{h:4.8,crest:0x9c7b3a}}

const mint=0xa9d9c6,cream=0xe9d49c,louvred=0xe4e6df
const cottage:Front={pitch:2.9,end:.7,storeys:[{h:.8},{h:4.3,open:arched(1.25,2.9,.45,'shutter',{ring:white,tint:louvred})}],pilasters:white,crown:'plain'}
const loggia:Front={pitch:4.9,end:.35,storeys:[{h:.8},{h:4.2,open:arched(4.3,3.75,.05,'porch',{deep:2.3,ring:white,rail:'stone'})}],pilasters:white,crown:'balustrade'}
const aisle:Front={pitch:4.1,end:.9,storeys:[{h:5.6,open:arched(1.4,2.7,1.3,'glass',{ring:0xd8b877,tint:0x4a3a33})}],pilasters:0xf1ecdc,crown:'balustrade'}
const facade:Front={pitch:4.7,end:1,storeys:[{h:5.6,open:arched(1.9,3.9,.1,'door',{ring:0xd8b877,tint:0x5e2a22})}],pilasters:0xf1ecdc,crown:'balustrade'}
const shore=(name:string,built:'cottage'|'veranda',near:Point):Landmark=>({name,wall:mint,trim:0xeef0e6,stone:0xa9a391,eave:5,built,front:cottage,special:[{near,front:built==='cottage'?{...cottage,gable:{h:2}}:loggia}]})
export const temple=(name:string)=>shrine(name)
const shrine=(name:string,near?:Point):Landmark=>({name,wall:0x86877f,trim:0xb9b4a6,stone:0x8f8b82,eave:4.4,built:'shrine',front:{pitch:99,storeys:[{h:4.4}],crown:'plain'},special:near?[{near,front:cottage}]:undefined})
function school(text?:string):Front{
  const row={h:3.5,band:0xc59480,open:{shape:'rect' as const,w:1.15,h:1.35,sill:1.35,fill:'glass' as const,deep:.16,frame:0xe9e2d4,tint:0x3c4a50}}
  return {pitch:1.75,end:1.2,storeys:[{h:3.4,open:{...row.open,sill:1.5}},{h:2.4},row,row,row,row],crown:'plain',...(text?{text,textAt:3.95,textSize:1.15}:{})}
}
function market(text?:string):Front{
  const row={h:4.1,band:0x8b9a92,open:{shape:'rect' as const,w:3.5,h:2.3,sill:1,fill:'glass' as const,deep:.35,frame:0xc9c4b5,tint:0x48616a}}
  return {pitch:4.2,end:.8,storeys:[{h:5.1,open:{shape:'rect',w:3.4,h:3.9,sill:.1,fill:'dark',deep:1.2,frame:0xc9c4b5}},{h:2.3},row,row,row,row],crown:'plain',...(text?{text,textAt:5.5,textSize:1.25}:{})}
}
const maroon=0x4a322e
/** Plain fronts round Lilau: louvred shutters in white or ochre frames. */
const shuttered=(h:readonly number[],pitch:number,frame:number,more:Partial<Front>={},hood?:Opening['hood']):Front=>({pitch,end:.7,storeys:h.map((q,i)=>({h:q,open:square(1.25,i?q*.58:q*.62,i?q*.2:q*.12,'shutter',{frame,hood,tint:maroon,deep:.18})})),crown:'plain',...more})
const deco:Front={pitch:3.5,end:.6,storeys:[{h:1.3},{h:3.7,open:square(2.5,2,.75,'shutter',{frame:0xd9cf9c,tint:0x40302b})},{h:3.9,open:square(1.25,2.3,.6,'shutter',{frame:0xd9cf9c,tint:0x40302b})}],pilasters:0xe6e3d6,crown:'plain',gable:{h:2.1}}
const plaster=(gate?:string):Front=>({pitch:3.9,end:.8,plinth:1.55,crown:'eaves',gate,storeys:[{h:4.6,open:square(1.3,1.75,1.75,'shutter',{frame:0xbab6a8,tint:0x45302b})},{h:4.4,open:square(1.25,2.35,.75,'shutter',{tint:0x45302b})}]})
const plasterBack:Front={pitch:5.4,end:1,plinth:.9,crown:'eaves',storeys:[{h:4.6,open:square(.8,.9,2.6,'dark',{frame:0xbab6a8,tint:0x2b2a27})},{h:4.4,open:square(.95,1.3,1.5,'shutter',{frame:0xbab6a8,tint:0x45302b})}]}
const gatehouse:Front={pitch:3,end:.6,plinth:1.2,crown:'eaves',gate:'鄭家大屋',storeys:[{h:6.2}]}
const paneGreen=0x24543f
const aguSide:Front={pitch:4.3,end:1.1,storeys:[{h:4.8,open:square(1.05,1.5,2.2,'shutter',{frame:0xe9e2cf,tint:paneGreen})},{h:4.6,open:square(1.05,1.95,.9,'shutter',{frame:0xe9e2cf,tint:paneGreen})}],crown:'plain'}
const aguFront:Front={pitch:4.2,end:1,storeys:[{h:4.8,open:square(1.9,3.7,.1,'door',{frame:0xe9e2cf,tint:paneGreen,beside:square(1.05,1.6,1.7,'shutter',{frame:0xe9e2cf,tint:paneGreen})})},{h:4.6,open:square(1.25,2.3,.9,'shutter',{frame:0xe9e2cf,hood:'gable',tint:paneGreen})}],pilasters:0xeae4d3,crown:'plain',gable:{h:5.2,crest:0xe9e2cf}}
const theatreSide:Front={pitch:3.7,end:.7,storeys:[{h:8.2,open:arched(1.75,4.6,1,'shutter',{ring:0xe4e6dc,tint:0x2b5646})}],pilasters:0xe4e6dc,crown:'plain'}
const theatrePorch:Front={pitch:4.7,end:.8,storeys:[{h:8.2,open:arched(3.1,6.1,.2,'dark',{deep:2,ring:0xe4e6dc,tint:0x27342d})}],pilasters:0xe9eae2,crown:'plain',gable:{h:4,crest:0xe4e6dc}}
const hotung:Front={pitch:3.5,end:.8,storeys:[{h:4.3,open:arched(2.1,3.5,.1,'dark',{deep:1,ring:0xe6e4da})},{h:4.3,open:arched(2,3.3,.4,'glass',{ring:0xe6e4da,tint:0x2a5552})},{h:4.2,open:arched(1.8,3,.5,'glass',{ring:0xe6e4da,tint:0x2a5552})}],pilasters:0xe6e4da,crown:'balustrade'}
const bare=(h:number):Front=>({pitch:99,storeys:[{h}],crown:'plain'})
const dominicSide:Front={pitch:4.3,end:1,storeys:[{h:6.1,open:square(1.2,1.9,2.4,'shutter',{frame:0xefeadb,tint:0x1f5a48})},{h:6.5,open:square(1.3,2.6,1.2,'shutter',{frame:0xefeadb,tint:0x1f5a48})}],pilasters:0xefeadb,crown:'plain'}
const palace:Front={pitch:3.3,end:1,storeys:[{h:4.6,open:square(1.1,2.2,1.1,'glass',{frame:0xefeadb,tint:0x33403b})},{h:4.4,open:square(1.1,2,1.1,'glass',{frame:0xefeadb,tint:0x33403b})}],crown:'plain'}
const palaceOffice:Front={pitch:4.1,end:.9,storeys:[{h:4.5,open:square(1.25,2.2,1.2,'glass',{frame:0xf0ebdd,tint:0x2c3633})},{h:4.3,open:square(1.25,2.1,1,'glass',{frame:0xf0ebdd,tint:0x2c3633})}],pilasters:0xf0ebdd,crown:'balustrade'}
const casaGarden:Front={pitch:3.3,end:.9,plinth:.5,storeys:[{h:2.7,open:square(1,.9,1.1,'shutter',{frame:0xd98a80,tint:0x1f5a4a})},{h:5.5,open:arched(1.6,3.3,.5,'shutter',{ring:0xd98a80,tint:0x1f5a4a})}],pilasters:0xeeebe4,crown:'balustrade'}
const paulShops:Front={pitch:3.1,end:.7,plinth:.5,storeys:[{h:4.6,open:arched(2.1,3.5,.1,'glass',{ring:0xf3efe2,tint:0x33302a})},{h:4.5,open:arched(1.9,3.2,.5,'glass',{ring:0xf3efe2,rail:'stone',tint:0x2c3633})}],pilasters:0xf3efe2,crown:'balustrade'}
const paulGable:Front={pitch:3.3,end:1.2,plinth:.5,storeys:[{h:4.6,open:square(1.1,2.1,1.2,'glass',{frame:0xf3efe2,tint:0x2c3633})},{h:4.5,open:square(1.1,2.1,1,'glass',{frame:0xf3efe2,tint:0x2c3633})}],crown:'plain',gable:{h:2.6}}
const borderHall:Front={pitch:3.1,end:.2,storeys:[{h:4.6,open:square(2.5,3.9,.1,'glass',{frame:0x8b9093,tint:0x26363c})},{h:3.2},{h:3.2}],crown:'plain'}
const marketDoor:Front={pitch:9,end:.4,storeys:[{h:4.1,open:square(4.2,3.35,.06,'dark',{deep:1.6})}],crown:'plain'}
/** A landmark is drawn from the street up: the first storey stays inside the fort. */
const monteHouse:Front={pitch:3.6,end:1,storeys:[{h:9.1},{h:5.2,open:arched(1.7,3.5,.3,'glass',{ring:0xefe9da,tint:0x2c3633})}],pilasters:0xefe9da,crown:'plain'}
const antonioSide:Front={pitch:4.6,end:1.1,storeys:[{h:7.2},{h:5.1,open:square(1.3,2.2,1.3,'shutter',{frame:0xaeaca1,tint:0x0f4a30})}],pilasters:0xaeaca1,crown:'plain'}
const seSide:Front={pitch:5.4,end:1.2,storeys:[{h:6.8,open:square(1.3,2.7,1.9,'dark',{frame:0xcfcbc0,tint:0x26312f})},{h:4.8,open:arched(1.4,2.5,1,'glass',{ring:0xcfcbc0,tint:0x26312f})}],pilasters:0xcfcbc0,crown:'balustrade'}
// Fisherman's Wharf, after open photographs. Only the palace, the Dutch row, the casino and the hotel were seen
// front on; the others follow the style of the country the map names them for.
const wharf=(h:readonly number[],pitch:number,frame:number,tint:number,more:Partial<Front>={},arches=1,rail?:Opening['rail']):Front=>({pitch,end:.7,plinth:.5,crown:'balustrade',...more,storeys:h.map((q,i)=>({h:q,open:i<arches?arched(pitch*.56,q*.76,.1,i?'glass':'dark',{deep:i?undefined:.8,ring:frame,tint,rail:i?rail:undefined}):square(1.15,q*.55,q*.22,'glass',{frame,tint,rail})}))})
const palaceArches=wharf([5.7,5.6,5.7],3.9,0xf0f0ea,0x26302f,{pilasters:0xf0f0ea},3,'stone')
const lisbon=wharf([5.2,4.6,4.4],3.5,0xb9ae9a,0x2e3a3c,{crown:'plain'},1)
const lisbonRoof=(a:Point,b:Point,half:number)=>({a,b,half,h:2.6,hex:0xa8603f})
const orleans=wharf([4.9,4.9,4.6],3.1,0xf1eee4,0x274a45,{balcony:true},1,'iron')
const harbour=(frame:number,tint:number,text?:string):Front=>({pitch:3.9,end:1.1,plinth:.9,crown:'plain',storeys:[{h:6.6,open:arched(2.5,5,.1,'dark',{deep:.9,ring:frame})},{h:4,band:frame,open:square(1.5,2.3,.8,'glass',{frame,tint})},...Array.from({length:10},()=>({h:3.6,open:square(1.3,2,.8,'glass',{frame,tint})}))],...(text?{text,textAt:43.2,textSize:2.2}:{})})
export const landmarks:ReadonlyMap<number,Landmark>=new Map<number,Landmark>([
  [192180007,{name:'皇宮大樓',wall:0xdfe0da,trim:0xf0f0ea,stone:0xa9a79c,eave:17,front:palaceArches,special:[{near:[545,-188.8],front:{...palaceArches,text:'漁人碼頭',textAt:16.6,textSize:1.5}}]}],
  [192179933,{name:'意大利館',wall:0xe6d6a8,trim:0xf3ecd8,stone:0xb5a888,eave:15,front:wharf([5.3,4.9,4.8],3.4,0xf3ecd8,0x2f3a3c,{},2)}],
  [192179932,{name:'阿姆斯特丹館',wall:0x6b3b2c,trim:0xe9e6da,stone:0x7d776b,eave:13.2,front:bare(13.2)}],
  [192180009,{name:'里斯本館',wall:0xeae7dd,trim:0xcfa238,stone:0xb9ae9a,eave:14.2,front:lisbon,ridges:[lisbonRoof([469.5,-102.2],[493.5,-103.2],10.5)]}],
  [192179993,{name:'里斯本館',wall:0xe7dfc6,trim:0xcfa238,stone:0xb9ae9a,eave:14.2,front:lisbon,ridges:[lisbonRoof([469.5,-63.4],[470.1,-38.5],9.4)]}],
  [192179986,{name:'里斯本館',wall:0xeae7dd,trim:0xcfa238,stone:0xb9ae9a,eave:14.2,front:lisbon,ridges:[lisbonRoof([485.2,-34.6],[485.2,-16.9],9.2)]}],
  [192180005,{name:'西班牙館',wall:0xe3e1d8,trim:0xd6cab0,stone:0xb0a78f,eave:14.9,front:wharf([5.3,4.9,4.7],4.3,0xcdbf9f,0x2d3434,{pilasters:0xe9e5d8},2)}],
  [192180006,{name:'西班牙館',wall:0xd9a878,trim:0xefe4cb,stone:0xb0a78f,eave:14.6,front:wharf([5.3,4.8,4.5],3.7,0xefe4cb,0x33403b,{},1,'iron')}],
  [814827826,{name:'羅馬及英國館',wall:0xd8cbae,trim:0xe6dcc4,stone:0xa89b80,eave:11.4,front:wharf([6.1,5.3],4.4,0xe6dcc4,0x2c3130,{pilasters:0xe6dcc4},2)}],
  [1418312722,{name:'開普敦館',wall:0xefede5,trim:0xfaf8f0,stone:0xa9a79c,eave:12.2,front:wharf([4.4,4,3.8],3.3,0x3f5a4a,0x24302b,{crown:'plain'},0),special:[[553.4,-51.2],[517.9,-51.2]].map(near=>({near:near as Point,front:wharf([4.4,4,3.8],3.3,0x3f5a4a,0x24302b,{crown:'plain',gable:{h:4.4}},0)}))}],
  [192180001,{name:'新奧爾良館',wall:0xa9d0c0,trim:0xf1eee4,stone:0x9c9a90,eave:13.2,front:wharf([4.9,4.3,4],3,0xf1eee4,0x274a45,{},1,'iron')}],
  [192180003,{name:'新奧爾良館',wall:0xe0b9a2,trim:0xf1eee4,stone:0x9c9a90,eave:14.4,front:orleans}],
  [192179975,{name:'新奧爾良館',wall:0xc7c9dc,trim:0xf1eee4,stone:0x9c9a90,eave:14.4,front:orleans}],
  [192179935,{name:'邁亞米館',wall:0xe9ebe6,trim:0xa9d6cf,stone:0xb7bab5,eave:15.2,front:wharf([4.7,3.6,3.5,3.4],3.6,0xa9d6cf,0x2f5a5c,{crown:'plain'},0)}],
  [192180015,{name:'邁亞米館',wall:0xf0ded6,trim:0xe59c94,stone:0xb7bab5,eave:14.2,front:wharf([4.4,3.3,3.3,3.2],3.3,0xe59c94,0x2f5a5c,{crown:'plain'},0)}],
  [192179965,{name:'巴比倫娛樂場',wall:0x33221b,trim:0x5c4133,stone:0x2a1c16,eave:22,front:bare(22)}],
  [192179925,{name:'萊斯酒店',wall:0xe9e4d3,trim:0xf7f4ea,stone:0xa9a79c,eave:22.9,front:{...wharf([4.9,3.6,3.6,3.6,3.6,3.6],3.2,0xf7f4ea,0x2b4444,{},1,'iron'),text:'萊斯酒店',textAt:5.1,textSize:1.1}}],
  [327578499,{name:'勵庭海景酒店',wall:0xa4a9b9,trim:0xe3dfd2,stone:0x9fa1a6,eave:46.6,front:harbour(0xe6e3da,0x26303a),special:[{near:[372.9,9],front:harbour(0xe6e3da,0x26303a,'勵庭海景酒店')},...[[382,-51.8],[389.7,-76.9],[397,-65.8]].map(near=>({near:near as Point,front:harbour(0xa8796a,0x26303a)}))]}],
  [192573674,{name:'市政署大樓',wall:0xdad8d0,trim:granite,stone:granite,eave:11.3,front:senadoWing,special:[{near:[-1063.7,-917.3],front:senadoHall}]}],
  [265433529,{name:'仁慈堂大樓',wall:0xd8d5cb,trim:0xe6e3da,eave:11.8,front:{...mercy,storeys:mercy.storeys.map((s,i)=>({...s,open:square(1.35,i?2.7:2.9,i?1:.4,'shutter',{frame:white,tint:0x2c4a40})}))},
    special:[{near:[-1005,-938.9],front:{...mercy,gable:{h:4.5,text:'SANTA CASA DA MISERICORDIA',sub:'仁慈堂',crest:0x2b6a55}}},{near:[-1008.5,-925],front:{...mercy,pitch:4.2}}]}],
  [391321516,{name:'澳門商務旅遊中心',wall:0xe8bf78,trim:0xf7efdb,eave:14.7,front:yellowBack,special:[{near:[-1019.3,-953.9],front:{...yellowSide('awning'),text:'Centro de Turismo de Negócios de Macau　澳門商務旅遊中心',textAt:4.62}}]}],
  [391321519,{name:'信德堡',wall:0xecca86,trim:0xf7efdb,eave:14.7,front:yellowBack,special:[{near:[-1000.9,-961.1],front:yellowSide('none')}]}],
  [205784527,{name:'議事亭前地轉角樓',wall:0xdb9f8c,trim:0xf5ebdd,eave:14.7,front:yellowSide('none')}],
  [330368254,{name:'中華商業大廈',wall:0xf0e5c0,trim:0xfbf8ea,eave:21.3,front:plaza}],
  [205784429,{name:'郵政總局',wall:0xa9a69c,trim:0xc2bfb4,stone:0x8b8880,eave:17,front:post,tower:'post'}],
  [427432605,{name:'大西洋銀行',wall:0xe59a86,trim:0xf0c8b4,stone:granite,front:bank,special:[{near:[-975.1,-783],front:bankCorner},{near:[-1005,-807],front:bankCorner}],tower:'bank'}],
  [192187335,{name:'港務局大樓（摩爾兵營）',wall:0xd6bd88,trim:0xefe8d4,stone:0x8b867c,eave:9.6,front:barracks}],
  [206824050,{name:'海事博物館',wall:0xd9dad4,trim:0xc4cbcc,stone:0x8f9698,eave:9,front:museum,tower:'sails'}],
  [279952093,{name:'聖老楞佐堂',wall:0xe9d9a4,trim:0xf1ebd8,stone:0x9d978a,eave:12,front:nave,special:[{near:[-1455.8,-722.2],front:bare(12)}],tower:'church'}],
  // The pink tiled school where Rua da Praia do Manduco begins, after an open photograph.
  [230863154,{name:'聖瑪沙利羅學校',wall:0xb5927f,trim:0xd9cdbb,stone:0x94705f,front:school(),special:[[-1988,-685.8],[-1953.9,-685.9]].map(near=>({near:near as Point,front:school('聖瑪沙利羅學校')}))}],
  // No photograph of the market was at hand: size and place are mapped, the front is a guess.
  [409539178,{name:'下環街市',wall:0xd9d2c0,trim:0x8b9a92,stone:0x8d8a80,front:market(),special:[[-1619.3,-830.5],[-1656.8,-859.5]].map(near=>({near:near as Point,front:market('下環街市')}))}],
  // Round Largo de Santo Agostinho, after open photographs.
  [389129453,{name:'聖奧斯定教堂',wall:0xdcc794,trim:0xe9e2cf,stone:0xa39079,eave:9.4,front:aguSide,special:[{near:[-1244,-836.4],front:aguFront}],ridges:[{a:[-1243.4,-837],b:[-1214.5,-869.2],half:10.6,h:4.6,hex:0x8f6a52}]}],
  [389129455,{name:'伯多祿五世劇院',wall:0x9fb8a2,trim:0xe4e6dc,stone:0x8ea891,eave:8.2,front:theatreSide,special:[{near:[-1251.2,-808],front:theatrePorch}],ridges:[{a:[-1252.6,-810.4],b:[-1275,-842.4],half:7,h:3.4,hex:0x9a5f4b}]}],
  [279957436,{name:'何東圖書館',wall:0xdcb35c,trim:0xe6e4da,stone:0xbdb097,eave:12.8,front:hotung}],
  // Only the left pier of the front: all of it is drawn in sao-paulo.ts.
  [192183185,{name:'大三巴牌坊',wall:0x8f8b81,trim:0xaaa69b,stone:0x74716a,eave:12,front:bare(12)}],
  // Yellow arcades on two floors at the foot of the steps, after open photographs of 2009 and 2026.
  [205784451,{name:'耶穌會紀念廣場商舖',wall:0xd9b768,trim:0xece8db,stone:0x8a877e,eave:9.1,front:paulShops,special:[{near:[-790.5,-1223.8],front:paulGable}]}],
  // The roofs of the border post and the old gate before it are drawn in border-gate.ts.
  [138665744,{name:'關閘邊檢大樓',wall:0xa9adb0,trim:0xc3c5c3,stone:0x7d8285,eave:11,front:borderHall}],
  // The brick above, the porches and the clock are drawn in red-market.ts.
  [306158878,{name:'紅街市',wall:0x864449,trim:0xd6d2c8,stone:0x959a9d,eave:4.1,front:bare(4.1),special:[{near:[-89.7,-1929.2],front:marketDoor},{near:[-101.4,-1952.7],front:marketDoor},{near:[-50.2,-1969.1],front:marketDoor},{near:[-39.0,-1946.8],front:marketDoor}]}],
  // Walls, guns and steps of the fort are drawn in monte-fort.ts; the museum is one storey above its lawn.
  [46510080,{name:'大炮台',wall:0x6a675f,trim:0xaba699,stone:0x57554e,eave:8.9,front:bare(8.9)}],
  [319660138,{name:'澳門博物館',wall:0xe3d3a4,trim:0xefe9da,stone:0x8b877c,eave:14.3,front:monteHouse,ridges:[{a:[-681,-1209],b:[-637,-1203],half:8.6,h:3,hex:0x8f5d48}]}],
  // White and rose over its lawn, after open photographs of 2023.
  [543839830,{name:'東方基金會',wall:0xeeebe4,trim:0xd98a80,stone:0xcfc9bb,eave:8.2,front:casaGarden}],
  // Its front, terrace and steps are drawn in santo-antonio.ts.
  [319660137,{name:'聖安多尼堂',wall:0x98968d,trim:0xaeaca1,stone:0x7b7972,eave:12.3,front:antonioSide,special:[{near:[-854.3,-1493.4],front:bare(12.3)}],ridges:[{a:[-853.9,-1497],b:[-827,-1499.6],half:7.3,h:3.4,hex:0x8a6a55}]}],
  // The fronts of these two churches are drawn in church-fronts.ts.
  [192573688,{name:'玫瑰堂',wall:0xe3c472,trim:0xefeadb,stone:0xa39b8b,eave:12.6,front:dominicSide,special:[{near:[-939,-1009.8],front:bare(12.6)}],ridges:[{a:[-938.6,-1012.4],b:[-930.2,-1060.2],half:8.2,h:4.2,hex:0x8f6a52}]}],
  [330368426,{name:'澳門主教座堂',wall:0xa8a59b,trim:0xbab6ab,stone:0x8f8b81,eave:11.6,front:seSide,special:[{near:[-875,-879.6],front:bare(11.6)}],ridges:[{a:[-875.2,-880.8],b:[-879.9,-827.6],half:8.3,h:3.6,hex:0x8a6a55}]}],
  [657637979,{name:'主教公署',wall:0xe2cd8a,trim:0xefeadb,stone:0xb3a98f,eave:9,front:palace,special:[{near:[-849.2,-887.2],front:{...palace,gable:{h:2.9}}}]}],
  [330368587,{name:'主教座堂辦公室',wall:0xe0bd8c,trim:0xf0ebdd,stone:0xb7ad98,eave:8.8,front:palaceOffice}],
  // Round Largo do Lilau, after open photographs of 2023.
  [659329411,{name:'亞婆井前地綠屋',wall:0x9ab8ad,trim:0xe0ded4,stone:0xd9d6ca,eave:8,front:shuttered([4,4],2.7,0xe6e4d8,{pilasters:0xe6e4d8})}],
  ...[761767138,761767139].map((id):[number,Landmark]=>[id,{name:'亞婆井前地粉紅屋',wall:0xb9a09a,trim:0xdedad0,stone:0xd9d2c6,eave:7.4,front:shuttered([3.8,3.6],2.3,0xe6e0d4)}]),
  [761767146,{name:'亞婆井前地黃屋',wall:0xddd4a8,trim:0xe3e1d8,stone:0xccc298,eave:8.9,front:shuttered([1.3,3.7,3.9],3.2,0xd9cf9c),special:[{near:[-1702.7,-594.5],front:deco}]}],
  [761767148,{name:'亞婆井前地公寓',wall:0xded8bd,trim:0xe3e1d8,stone:0xcfc79f,eave:12.6,front:shuttered([4.2,4.2,4.2],2.25,0xece9de)}],
  [761767149,{name:'亞婆井石牆',wall:0xa39c8b,trim:0xb5afa0,stone:0x8a8475,eave:2.7,front:{pitch:99,storeys:[{h:2.7}],crown:'plain'}}],
  [761767153,{name:'亞婆井白屋',wall:0xdddbd3,trim:0xbba374,stone:0xa79c86,eave:10.2,front:shuttered([3,3.6,3.6],3,0xbba374,{},'dome')}],
  // The long grey range looks into its courts; only back walls stand on Rua da Barra.
  [848078997,{name:'鄭家大屋',wall:0xbfbcb1,trim:0x2c2d2a,stone:0xa39f90,eave:9,built:'tiled',front:plasterBack,special:[[[-1777.4,-623.7],'榮禄第'],[[-1736.4,-625.3],'通奉第'],[[-1751.2,-624.1]],[[-1789.6,-624.6]],[[-1801.7,-625.5]],[[-1725.3,-621.9]]].map(([near,gate])=>({near:near as Point,front:plaster(gate as string|undefined)}))}],
  [848078996,{name:'鄭家大屋門樓',wall:0xdedbd1,trim:0x2c2d2a,stone:0xa39f90,eave:6.2,built:'tiled',front:{...gatehouse,gate:undefined},special:[{near:[-1711.6,-628.4],front:gatehouse}]}],
  [848078999,{name:'鄭家大屋內院樓',wall:0xdedbd1,trim:0x2c2d2a,stone:0xa39f90,eave:7.4,built:'tiled',front:{pitch:3.6,end:.7,plinth:1.2,crown:'eaves',storeys:[{h:3.9,open:square(1.1,1.3,1.5,'shutter',{tint:0x45302b})},{h:3.5,open:square(1.1,1.6,.9,'shutter',{tint:0x45302b})}]}}],
  // The round civic information pavilion on the terrace of Ponte e Horta.
  [866696085,{name:'公民教育資訊廊',wall:0x6f7671,trim:0xcfcabd,stone:0x4d5450,front:{pitch:2.3,end:.05,storeys:[{h:5.4,open:{shape:'rect',w:2,h:2.5,sill:1.7,fill:'glass',deep:.12,tint:0x5b7a80}}],crown:'plain'}}],
  [192187333,{name:'媽閣廟',wall:0xa9503f,trim:0xe6dcc4,stone:0x8d8a82,eave:4.4,temple:true,front:{pitch:5.4,storeys:[{h:4.4,open:arched(1.5,2.1,1.2,'dark',{deep:.35,ring:0xd9b767,tint:0x3b2a24})}],crown:'plain'}}],
  [206105227,shore('迎賓館','cottage',[-706.2,3903.8])],[206105277,shore('展覽館','cottage',[-732.7,3907.8])],
  [206105332,shore('葡萄牙地區之家','veranda',[-769.7,3911])],[206105251,shore('海島之家','veranda',[-796.7,3916.9])],[206105299,shore('土生葡人之家','veranda',[-823.7,3922.8])],
  [331666100,{name:'嘉模聖母堂',wall:cream,trim:0xf1ecdc,stone:0xb5ad9a,eave:5.6,built:'carmo',front:aisle,special:[{near:[-879.2,3911.5],front:facade}]}],
  [653294898,{name:'民事登記局氹仔婚禮室',wall:0xe9dcae,trim:0xf1ecdc,stone:0xcfcabb,eave:4.5,built:'colonnade',front:{pitch:3.1,end:.8,storeys:[{h:4.5,open:square(1.15,2.5,.9,'shutter',{frame:white,tint:0x2f4038})}],crown:'plain'},special:[{near:[-859,3900.9],front:cottage}]}],
  [1279798976,{name:'嘉模前地涼亭',wall:0x2f5d4a,trim:0x2b5243,stone:0x8d897e,eave:3.1,built:'kiosk',front:{pitch:3,end:.2,storeys:[{h:3.1,open:square(2.1,1.7,.95,'glass',{tint:0x8fa39a})}],crown:'plain'}}],
  [1111251972,shrine('大雄寶殿',[405.5,-1627])],[1111251971,shrine('長壽殿',[420.5,-1635.5])],[1111251969,shrine('觀音殿',[436,-1643.5])],[1111251970,shrine('天后殿',[398.5,-1640])],[1111251968,shrine('祖師堂',[424,-1653])],[1323083729,shrine('地藏殿',[414,-1648])],[1323083730,shrine('關帝殿',[412,-1616])],
  [1111251973,{name:'普濟禪院齋堂',wall:0xbdb9ad,trim:0x3f4642,stone:0x8f8b82,eave:6.6,built:'tiled',front:{pitch:3.6,end:.8,plinth:.8,crown:'eaves',storeys:[{h:3.5,open:square(1.1,1.4,1,'shutter',{tint:0x3d4f46})},{h:3.1,open:square(1,1.2,.9,'shutter',{tint:0x3d4f46})}]}}],[1111251974,{name:'普濟禪院廂房',wall:0xc9a63c,trim:0x3f4642,stone:0x8f8b82,eave:4.2,built:'tiled',front:{pitch:3.6,end:.8,plinth:.6,crown:'eaves',storeys:[{h:4.2,open:square(1.1,1.5,1.1,'shutter',{tint:0x3d4f46})}]}}],[241618691,{name:'澳門林則徐紀念館',wall:0xc9c5ba,trim:0x54594f,stone:0x9b978c,eave:7.2,built:'tiled',front:{pitch:3.4,end:1,plinth:1,crown:'eaves',storeys:[{h:3.8,open:square(1.5,1.7,1.1,'glass',{frame:0x6b231b})},{h:3.4,open:square(1.5,1.4,1,'glass',{frame:0x6b231b})}]}}],
  [206105309,shrine('北帝古廟',[-1228.4,3876.8])],[322228650,shrine('三婆廟')],[322228684,shrine('觀音堂')],[322228685,shrine('醫靈廟')],[542809864,shrine('天后宮')],[322228686,shrine('關帝廟')],
  [397915628,{name:'新中央酒店',wall:0x93d6b6,trim:0xe8f3e6,kind:18,front:bank,sign:'新中央'}],
])

type Frame={x:number;z:number;c:number;s:number}
export const shade=(hex:number,k:number)=>{const f=(n:number)=>Math.max(0,Math.min(255,Math.round((hex>>n&255)*k)));return f(16)<<16|f(8)<<8|f(0)}
const linear=new Float32Array(256).map((_,i)=>{const v=i/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4})
/** Triangles in the frame of one wall: u along it, y up, v out into the street. */
export class Stone{
  readonly at:number[]=[];readonly normal:number[]=[];readonly color:number[]=[];readonly uv:number[]=[];readonly index:number[]=[]
  f:Frame={x:0,z:0,c:1,s:0}
  /** Metres by which an upper storey is lifted. */
  up=0
  face(p:readonly (readonly [number,number,number])[],hex:number,uv?:readonly (readonly [number,number])[]){
    const {x,z,c,s}=this.f,first=this.at.length/3,n=[0,0,0]
    // Newell's sum, which a corner folded onto its neighbour does not upset.
    for(let i=0;i<p.length;i++){const q=p[i]!,r=p[(i+1)%p.length]!;n[0]!+=(q[1]-r[1])*(q[2]+r[2]);n[1]!+=(q[2]-r[2])*(q[0]+r[0]);n[2]!+=(q[0]-r[0])*(q[1]+r[1])}
    const l=Math.hypot(...n);if(l<1e-7)return
    const nx=(n[0]!*c+n[2]!*s)/l,nz=(n[2]!*c-n[0]!*s)/l
    for(let i=0;i<p.length;i++){
      const [u,y,v]=p[i]!
      this.at.push(x+u*c+v*s,y+this.up,z-u*s+v*c);this.normal.push(nx,n[1]!/l,nz)
      this.color.push(linear[hex>>16&255]!,linear[hex>>8&255]!,linear[hex&255]!);this.uv.push(...(uv?.[i]??[0,0]))
      if(i>1)this.index.push(first,first+i-1,first+i)
    }
  }
  quad(u0:number,y0:number,u1:number,y1:number,v:number,hex:number){if(u1-u0>.002&&y1-y0>.002)this.face([[u0,y0,v],[u1,y0,v],[u1,y1,v],[u0,y1,v]],hex)}
  /** Centre along the wall, bottom, and how far its back and front stand out. */
  box(u:number,y:number,w:number,h:number,v0:number,v1:number,hex:number,all=false){
    const l=u-w/2,r=u+w/2,t=y+h
    this.face([[l,y,v1],[r,y,v1],[r,t,v1],[l,t,v1]],hex)
    this.face([[l,t,v1],[r,t,v1],[r,t,v0],[l,t,v0]],hex);this.face([[l,y,v0],[r,y,v0],[r,y,v1],[l,y,v1]],hex)
    this.face([[l,y,v0],[l,y,v1],[l,t,v1],[l,t,v0]],hex);this.face([[r,y,v1],[r,y,v0],[r,t,v0],[r,t,v1]],hex)
    if(all)this.face([[r,y,v0],[l,y,v0],[l,t,v0],[r,t,v0]],hex)
  }
  /** A box between two rails: nobody sees its ends. */
  post(u:number,y:number,w:number,h:number,v0:number,v1:number,hex:number){
    const l=u-w/2,r=u+w/2,t=y+h
    this.face([[l,y,v1],[r,y,v1],[r,t,v1],[l,t,v1]],hex);this.face([[l,y,v0],[l,y,v1],[l,t,v1],[l,t,v0]],hex);this.face([[r,y,v1],[r,y,v0],[r,t,v0],[r,t,v1]],hex)
  }
  gable(u:number,y:number,w:number,h:number,v0:number,v1:number,fill:number,trim:number,edge:number){
    this.face([[u-w/2,y,v1-edge*.6],[u+w/2,y,v1-edge*.6],[u,y+h,v1-edge*.6]],fill)
    for(const s of [-1,1]){
      const a=[u+s*w/2,y] as const,b=[u,y+h] as const,out=(p:readonly [number,number],v:number,d:number)=>[p[0],p[1]+d,v] as const,o=s>0?[a,b]:[b,a]
      this.face([out(o[0]!,v1,0),out(o[0]!,v1,edge),out(o[1]!,v1,edge),out(o[1]!,v1,0)],trim)
      this.face([out(o[0]!,v1,edge),out(o[0]!,v0,edge),out(o[1]!,v0,edge),out(o[1]!,v1,edge)],trim)
    }
  }
  mesh(material:MeshStandardMaterial,name:string,mapped=false){
    const g=new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(this.at,3));g.setAttribute('normal',new Float32BufferAttribute(this.normal,3));g.setAttribute('color',new Float32BufferAttribute(this.color,3))
    if(mapped)g.setAttribute('uv',new Float32BufferAttribute(this.uv,2))
    g.setIndex(this.index);g.computeBoundingSphere()
    const m=new Mesh(g,material);m.name=name;m.receiveShadow=true;return m
  }
}
const inks=['漁人碼頭','勵庭海景酒店','巴比倫娛樂場','萊斯酒店','SEMINÁRIO DE S. JOSÉ','聖','若','瑟','修','院','榮禄第','通奉第','鄭家大屋','市　政　署','INSTITUTO PARA OS ASSUNTOS MUNICIPAIS','SANTA CASA DA MISERICORDIA','仁慈堂','Centro de Turismo de Negócios de Macau　澳門商務旅遊中心','BANCO NACIONAL ULTRAMARINO','B.N.ULTRAMARINO','新中央','CORREIOS E TELEGRAFOS　郵政局','媽祖閣','北帝古廟','三婆廟','觀音堂','醫靈廟','蓮峯廟','觀音殿','關帝殿','天后殿','大雄寶殿','長壽殿','祖師堂','地藏殿','普濟禪院','1866','1887','O P M','天后宮','關帝廟','THE VENETIAN','THE LONDONER　倫敦人','THE PARISIAN　巴黎人','STUDIO CITY　新濠影滙','GALAXY　澳門銀河','MORPHEUS','WYNN PALACE　永利皇宮','MGM 美獅美高梅','GRAND LISBOA PALACE　上葡京','柯邦迪前地（司打口）','聖瑪沙利羅學校','下環街市','PRAÇA DE PONTE E HORTA','花王堂前地','LARGO DE SANTO ANTÓNIO','白鴿巢前地','PRAÇA DE LUÍS DE CAMÕES','FUNDAÇÃO　ORIENTE','東方基金會','耶穌會紀念廣場','LARGO DA COMPANHIA DE JESUS']
const sheetW=1024,rowH=64
function letter(){
  const c=document.createElement('canvas');c.width=sheetW;c.height=rowH*inks.length;const g=c.getContext('2d')!;g.clearRect(0,0,c.width,c.height)
  g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff'
  inks.forEach((t,i)=>{g.font='600 44px "Songti TC","Noto Serif TC",Georgia,serif';g.fillText(t,sheetW/2,rowH*(i+.5),sheetW-16)})
  const t=new CanvasTexture(c);t.colorSpace=SRGBColorSpace;t.anisotropy=8;return t
}
/** Width of a line as a share of the sheet, so that the letters keep their shape. */
const share=(t:string)=>Math.min(.98,Array.from(t).reduce((n,ch)=>n+(ch.charCodeAt(0)>0x2e80?44:ch>='A'&&ch<='Z'?31:22),0)/sheetW+.02)

/** One district's share of the old public buildings. */
export class OldTown{
  readonly stone=new Stone();readonly glass=new Stone();readonly ink=new Stone()
  get empty(){return !this.stone.index.length}
  /** Walls on a back lane keep their windows and lose the carving. */
  private fine=true
  /** Long fronts of the big resorts do without the carving too. */
  set plainer(k:boolean){this.fine=!k}
  use(f:Frame){this.stone.f=this.glass.f=this.ink.f=f}
  text(t:string,u:number,y:number,h:number,v:number,hex:number,most=99){
    const i=inks.indexOf(t),k=share(t);if(i<0)return
    let w=h*sheetW/rowH*k;if(w>most){h*=most/w;w=most}
    const a=.5-k/2,b=.5+k/2,n=inks.length,y0=1-(i+1)/n,y1=1-i/n
    this.ink.face([[u-w/2,y-h/2,v],[u+w/2,y-h/2,v],[u+w/2,y+h/2,v],[u-w/2,y+h/2,v]],hex,[[a,y0],[b,y0],[b,y1],[a,y1]])
  }
  /** One bay of wall with its opening cut out of it. */
  private bay(l:number,r:number,y0:number,y1:number,o:Opening,wall:number,trim:number,lit:number){
    const s=this.stone,u=(l+r)/2,w=Math.min(o.w,r-l-.3),rad=w/2,arch=o.shape==='arch',sill=y0+o.sill,spring=sill+o.h-(arch?rad:0),d=-(o.deep??.3)
    const n=arch?this.fine?10:6:1,top:[number,number][]=[]
    for(let i=0;i<=n;i++)top.push(arch?[u-rad*Math.cos(Math.PI*i/n),spring+rad*Math.sin(Math.PI*i/n)]:[u-rad+w*i,spring])
    s.quad(l,y0,u-rad,y1,0,wall);s.quad(u+rad,y0,r,y1,0,wall);s.quad(u-rad,y0,u+rad,sill,0,wall)
    const inner=shade(o.ring??o.frame??wall,.86)
    for(let i=1;i<=n;i++){
      const a=top[i-1]!,b=top[i]!
      s.face([[a[0],a[1],0],[b[0],b[1],0],[b[0],y1,0],[a[0],y1,0]],wall)
      s.face([[a[0],a[1],d],[b[0],b[1],d],[b[0],b[1],0],[a[0],a[1],0]],shade(inner,.8))
    }
    s.face([[u-rad,sill,0],[u-rad,sill,d],[u-rad,spring,d],[u-rad,spring,0]],inner);s.face([[u+rad,sill,d],[u+rad,sill,0],[u+rad,spring,0],[u+rad,spring,d]],inner)
    s.face([[u-rad,sill,0],[u+rad,sill,0],[u+rad,sill,d],[u-rad,sill,d]],inner)
    const back=o.fill==='glass'?this.glass:s,tone=o.tint??(o.fill==='porch'?shade(wall,.93):o.fill==='door'?0x33251c:o.fill==='dark'?(lit%3?0x5c5044:0x473f38):0x35504a)
    back.face([[u-rad,sill,d],[u+rad,sill,d],[u+rad,spring,d],...(arch?top.slice(1,-1).reverse().map(p=>[p[0],p[1],d] as const):[]),[u-rad,spring,d]],tone)
    // Sash bars, slats or the leaves of a door.
    if(o.fill==='porch'){s.box(u,sill,1.5,2.7,d,d+.06,louvred);s.quad(u-.02,sill,u+.02,sill+2.7,d+.07,0xb9bdb2);for(const k of [-1,1])s.box(u+k*1.55,sill+.9,.95,1.6,d,d+.05,louvred);for(let y=.2;y<2.6;y+=.3)s.quad(u-.66,sill+y,u+.66,sill+y+.04,d+.07,0xc3c7bb);s.quad(u-rad,sill,u+rad,sill+.5,d+.03,0xe9ece2)}
    const bar=o.fill==='glass'?0xd8d2c2:shade(tone,1.5),dv=d+.05
    if(o.fill==='glass'||o.fill==='door'){
      s.quad(u-.03,sill,u+.03,spring+(arch?rad*.96:0),dv,o.fill==='glass'&&o.tint===0x2c3633?0x1b2320:bar)
      for(let k=1,m=o.fill==='door'?3:4;k<m;k++){const y=sill+(spring-sill)*k/m;s.quad(u-rad,y-.025,u+rad,y+.025,dv,o.fill==='glass'&&o.tint===0x2c3633?0x1b2320:bar)}
      if(arch)s.quad(u-rad,spring-.05,u+rad,spring+.05,dv+.01,bar)
    }else if(o.fill==='shutter'){
      s.quad(u-.02,sill,u+.02,spring,dv,shade(tone,.5))
      if(this.fine)for(let y=sill+.16;y<spring-.05;y+=.34)for(const k of [-1,1])s.quad(u+k*rad/2-rad*.4,y,u+k*rad/2+rad*.4,y+.05,dv,shade(tone,1.45))
    }else if(o.fill==='dark'){
      // A lit room behind the pillars: a counter, a doorway and a sign.
      s.quad(u-rad*.42,sill,u+rad*.3,sill+Math.min(2.3,(spring-sill)*.8),dv,lit%2?0x2c2723:0x6b5a46)
      if(lit%4===0)this.glass.quad(u-rad*.86,sill+2.45,u+rad*.86,sill+2.95,dv+.02,[0xb23a32,0xe8d9ae,0x2f6f63][lit%3]!)
    }
    if(o.ring!==undefined&&arch){
      const m=Math.max(.17,w*.075),f=.07
      for(let i=1;i<=n;i++){
        const a=top[i-1]!,b=top[i]!,out=(p:[number,number]):[number,number]=>[u+(p[0]-u)*(1+m/rad),spring+(p[1]-spring)*(1+m/rad)],A=out(a),B=out(b)
        s.face([[a[0],a[1],f],[b[0],b[1],f],[B[0],B[1],f],[A[0],A[1],f]],o.ring);s.face([[A[0],A[1],f],[B[0],B[1],f],[B[0],B[1],0],[A[0],A[1],0]],o.ring)
      }
      if(this.fine)s.box(u,spring+rad-.02,.24,.34,0,.13,o.ring)
      for(const k of [-1,1])if(!this.fine)s.quad(u+k*(rad+m/2)-m/2,sill,u+k*(rad+m/2)+m/2,spring,f,o.ring);else{s.box(u+k*(rad+m/2),sill,m,spring-sill,0,f,o.ring);s.box(u+k*(rad+m/2),spring-.12,m+.1,.13,0,f+.05,o.ring)}
    }
    if(o.frame!==undefined&&!arch&&!this.fine){
      // On a wall no street passes, the surround lies flat.
      s.quad(u-rad-.22,sill-.16,u+rad+.22,sill,.05,o.frame);s.quad(u-rad-.22,spring,u+rad+.22,spring+.24,.05,o.frame);for(const k of [-1,1])s.quad(u+k*(rad+.11)-.11,sill,u+k*(rad+.11)+.11,spring,.05,o.frame)
    }else if(o.frame!==undefined&&!arch){
      for(const k of [-1,1])s.box(u+k*(rad+.11),sill,.22,spring-sill,0,.07,o.frame)
      s.box(u,spring,w+.44,.24,0,.09,o.frame);s.box(u,sill-.16,w+.56,.16,0,.16,o.frame)
    }
    if(o.hood==='gable'){s.box(u,spring+.27,w+.62,.12,0,.26,o.frame??trim);s.gable(u,spring+.39,w+.62,.52,0,.26,wall,o.frame??trim,.11)}
    if(o.hood==='dome'){
      const R=rad+.3,p=(i:number,j:number)=>{const a=Math.PI*i/8,b=Math.PI/2*j/3;return [u-R*Math.cos(a),spring+.12+.72*Math.sin(b),.04+.85*Math.sin(a)*Math.cos(b)] as const}
      for(let i=0;i<8;i++)for(let j=0;j<3;j++){const q=[p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1)].map(([x,y,z],k)=>[k<2?x:u+(x-u)*(j===2?0:.9),y,z] as const);s.face(q,i%2?0x4c5a2b:0x566531)}
    }
    if(o.hood==='awning'){
      const R=rad*1.04,p=(i:number,j:number)=>{const a=Math.PI*i/8,b=Math.PI/2*j/3;return [u-R*Math.cos(a),spring-.35+(R+.3)*Math.sin(a)*Math.cos(b),.04+R*.95*Math.sin(a)*Math.sin(b)] as const}
      for(let i=0;i<8;i++)for(let j=0;j<3;j++)s.face([p(i,j+1),p(i+1,j+1),p(i+1,j),p(i,j)],i%2?0xe4dfd2:0xf3efe5)
    }
    const y=sill-.02
    if(o.rail==='iron'){
      s.box(u,y-.14,w+.7,.14,0,.5,trim)
      s.box(u,y+.92,w+.66,.05,.44,.48,iron);for(let k=0,m=Math.round((w+.6)/.2);k<=m;k++){const x=u-(w+.6)/2+(w+.6)*k/m;s.quad(x-.012,y,x+.012,y+.92,.46,iron)}
      for(const k of [-1,1])for(let q=0;q<4;q++){const x=u+k*(w+.62)/2,z=.06+q*.12;s.face([[x,y,z],[x,y,z+.02],[x,y+.95,z+.02],[x,y+.95,z]],iron)}
      s.box(u,y+.02,w*.9,.3,.14,.4,0x6a4632);for(let k=0;k<5;k++)s.box(u+(k-2)*w*.18,y+.28,w*.17,.18+(k*7+lit)%3*.05,.1,.44,k%2?0x3f6a3c:k%3?0xb0395f:0x55803f)
    }else if(o.rail==='stone'){
      s.box(u,y-.2,w+.5,.2,0,.52,trim);for(const k of [-.3,.3])s.box(u+k*w,y-.5,.16,.3,0,.34,trim)
      s.box(u,y+.72,w+.46,.13,.28,.5,trim);for(let k=0,m=Math.max(3,Math.round(w/.3));k<=m;k++)s.post(u-w/2-.1+(w+.2)*k/m,y,.11,.72,.34,.45,trim)
    }else if(o.rail==='box'){
      s.quad(u-rad,sill,u+rad,sill+.95,-.06,0x2c2320);for(let k=0,m=Math.round(w/.22);k<=m;k++){const x=u-rad+w*k/m;s.quad(x-.02,sill,x+.02,sill+.95,-.04,0x6b5347)}
      s.box(u,sill+.93,w,.06,-.1,0,0x57443a);s.box(u,sill-.14,w+.5,.14,0,.2,trim)
    }
  }
  /** One wall of a building between two corners of its outline. */
  wall(a:Point,b:Point,spec:Landmark,f:Front,seed:number,from=0){
    const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len<.01)return
    this.use({x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,c:dx/len,s:-dz/len})
    const s=this.stone,end=f.end??.55,total=f.storeys.reduce((n,q)=>n+q.h,0),n=Math.floor((len-2*end)/f.pitch+.25),base=spec.stone??shade(spec.wall,.72)
    if(n<1||from>total-1){s.quad(-len/2,Math.max(0,from),len/2,total,0,spec.wall);if(len>.6)this.crown(len,total,f,spec);return}
    const pitch=(len-2*end)/n
    let y=0
    f.storeys.forEach((q,row)=>{
      const top=y+q.h
      s.quad(-len/2,y,-len/2+end,top,0,spec.wall);s.quad(len/2-end,y,len/2,top,0,spec.wall)
      for(let i=0;i<n;i++){
        const l=-len/2+end+i*pitch
        if(y+1<from||!q.open)s.quad(l,y,l+pitch,top,0,spec.wall)
        else{
          let o=q.open
          // Only the middle bay of a hall has the door.
          if(o.fill==='door'&&(i!==(n-1)/2))o=o.beside??{...o,fill:'glass',sill:1.05,h:2.5,tint:0x2c3633}
          if(!this.fine)o={...o,rail:undefined,hood:undefined}
          this.bay(l,l+pitch,y,top,o,spec.wall,spec.trim,seed+i*5+row*3)
        }
      }
      if(row&&f.crown!=='eaves')s.box(0,y-.14,len,.26,0,.16,spec.trim)
      y=top
    })
    s.box(0,0,len,f.plinth??.62,0,f.plinth?.06:.1,base)
    if(f.plinth&&this.fine)for(let q=1;q<3;q++)s.quad(-len/2,f.plinth*q/3,len/2,f.plinth*q/3+.025,.065,shade(base,.72))
    if(f.gate&&len>6)this.gate(f.gate,total)
    if(f.pilasters!==undefined){
      const every=n>6?2:1
      for(let i=0;i<=n;i+=i===n-1?1:every){const u=-len/2+end+i*pitch,w=i&&i<n?.42:.62;s.box(Math.max(-len/2+w/2,Math.min(len/2-w/2,u)),0,w,total-.3,0,.19,f.pilasters);s.box(Math.max(-len/2+w/2,Math.min(len/2-w/2,u)),total-.75,w+.2,.3,0,.3,f.pilasters)}
    }
    if(f.balcony){
      const w=len-2.6,y=f.storeys[0]!.h+.3
      s.box(0,y-.2,w,.2,0,1.05,spec.trim);for(const k of [-.4,-.13,.13,.4])s.box(k*w,y-.62,.24,.42,0,.7,spec.trim)
      s.box(0,y+.98,w,.06,.96,1.02,iron);for(let k=0,m=Math.round(w/.15);k<=m;k++){const x=-w/2+w*k/m;s.quad(x-.013,y,x+.013,y+.98,1,iron)}
      for(let k=0;k<6;k++)s.box((k-2.5)*w/6,y+.55,w/9,.34,.9,1.16,k%2?0x3f6a3c:0xb0395f)
    }
    this.crown(len,total,f,spec)
    if(f.textSize){const w=Math.min(len-1.6,f.textSize*(f.text??'').length*1.35);s.box(0,f.textAt!-f.textSize*.3,w,f.textSize*1.6,0,.2,0xe6e0d0)}
    if(f.text)this.text(f.text,0,f.textAt??total-.7,f.textSize??.72,.24,0x2f2a25,len-1.5)
    if(f.under)this.text(f.under,0,(f.textAt??total)-.62,.5,.24,0x2f2a25,len-3)
  }
  /** A deep doorway in granite, red couplets either side and a red board over it. */
  private gate(name:string,total:number){
    const s=this.stone,w=3.5,h=Math.min(total-.7,8.2),red=0x9b2c26
    s.box(0,0,w,h,0,.14,0xcfcbbf);for(const k of [-1,1])s.box(k*(w/2-.16),0,.32,h,.1,.24,0xaaa697)
    s.quad(-1.02,.12,1.02,3.3,.16,0x1b1715);s.box(0,0,2.6,.14,.1,.5,0xa39f90,true);for(const k of [-1,1]){s.box(k*1.12,.12,.2,3.3,.14,.26,0x8f8b7d);s.quad(k*1.4-.14,1.1,k*1.4+.14,3.2,.17,red);s.box(k*.72,.14,.5,3,.17,.22,0x2e211d)}
    s.box(0,3.42,2.5,.2,.14,.28,0x8f8b7d);s.face([[-1.35,3.75,.2],[1.35,3.75,.2],[1.45,4.6,.42],[-1.45,4.6,.42]],red);this.text(name,0,4.17,1.02,.36,0x1d1512,2.5)
    if(h<7.5)return
    s.quad(-1.25,5.5,1.25,7.7,.16,0x241b19);for(const k of [-1,1]){s.box(k*1.5,5.5,.46,2.2,.15,.24,0x45302b);s.box(k*.42,5.5,.06,2.2,.16,.2,0x45302b)}
    for(let k=0;k<9;k++)for(let q=0;q<3;q++)s.box((k-4)*.27,4.85+q*.21,.2,.14,.15,.19,0xb9b2a0)
  }
  /** Grey tiles that run down both sides of a ridge along u, with plastered gable ends. */
  private ridge(u:number,v:number,w:number,d:number,y:number,h:number,wall:number,tone=0x6e716c){
    const s=this.stone,n=Math.round(w/.62);for(let i=0;i<n;i++){const a=u-w/2+w*i/n,b=a+w/n,hex=i%2?tone:shade(tone,.82);s.face([[a,y,v+d/2+.45],[b,y,v+d/2+.45],[b,y+h,v],[a,y+h,v]],hex);s.face([[b,y,v-d/2-.45],[a,y,v-d/2-.45],[a,y+h,v],[b,y+h,v]],hex)}
    s.box(u,y+h-.05,w+.1,.34,v-.16,v+.16,0x3c3e3b,true)
    for(const k of [-1,1]){const e=u+k*(w/2-.02),g=(o:number,t:number,hex:number)=>{const q=[[e+k*o,y-.1,v+d/2-t],[e+k*o,y-.1,v-d/2+t],[e+k*o,y+h-.05-t*h/d*2,v]] as const;s.face(k>0?q:[...q].reverse(),hex)};g(0,0,0x2c2d2a);g(.03,.55,wall)}
  }
  private tiled(id:number,ring:readonly Point[],y:number,spec:Landmark){
    if(id===848078997){
      this.use({x:0,z:0,c:1,s:0})
      for(const [a,b,lift] of [[-1812.4,-1792.2,0],[-1792,-1768.4,.35],[-1768.2,-1747.2,0],[-1747,-1726,-.02]] as const)this.ridge((a+b)/2,-620.3,b-a,8.6,y+.25+lift,2.3,spec.wall)
      for(const [a,b] of [[-1812.2,-1796],[-1795.8,-1779.5],[-1779.3,-1763]] as const)for(const z of [-612,-605])this.ridge((a+b)/2,z,b-a,z>-608?7:7.4,y+.22,1.9,spec.wall)
      return
    }
    const e=ring.map((a,i)=>({a,b:ring[(i+1)%ring.length]!})).reduce((m,q)=>Math.hypot(q.b[0]-q.a[0],q.b[1]-q.a[1])>Math.hypot(m.b[0]-m.a[0],m.b[1]-m.a[1])?q:m),l=this.frame(e.a,e.b),{x,z,c,s}=this.stone.f
    const us=ring.map(p=>(p[0]-x)*c-(p[1]-z)*s),vs=ring.map(p=>(p[0]-x)*s+(p[1]-z)*c),w=Math.max(...us)-Math.min(...us),d=Math.max(...vs)-Math.min(...vs)
    this.ridge((Math.max(...us)+Math.min(...us))/2,(Math.max(...vs)+Math.min(...vs))/2,Math.max(l,w),d,y+.22,1.7,spec.wall)
  }
  private crown(len:number,y:number,f:Front,spec:Landmark){
    const s=this.stone,t=spec.trim
    if(f.crown==='eaves'){
      // A dark frieze with scrolls in white plaster, and tiles that reach out over it.
      s.box(0,y-.5,len,.52,0,.07,t);if(this.fine)for(let k=0,m=Math.floor(len/.5);k<m;k++){const u=-len/2+(k+.5)*len/m,q=k%2?.06:-.06;s.quad(u-.17,y-.28+q,u+.11,y-.23+q,.08,0xd2cfc4);s.quad(u+.06,y-.34+q,u+.11,y-.16+q,.08,0xd2cfc4)}
      s.face([[-len/2,y+.05,.62],[len/2,y+.05,.62],[len/2,y+.3,0],[-len/2,y+.3,0]],0x6e716c);s.box(0,y,len,.07,0,.62,0x4c4e4a);return
    }
    s.box(0,y-.34,len+.1,.2,-.05,.3,t);s.box(0,y-.14,len+.3,.24,-.05,.52,t)
    if(f.crown==='balustrade'&&this.fine){
      s.box(0,y+.1,len,.16,-.3,.12,t);s.box(0,y+.86,len,.15,-.32,.14,t)
      for(let k=0,m=Math.max(1,Math.round(len/.42));k<m;k++)s.post(-len/2+(k+.5)*len/m,y+.26,.15,.6,-.18,-.02,t)
      for(let k=0,m=Math.max(1,Math.round(len/5.4));k<=m;k++){const u=Math.max(-len/2+.25,Math.min(len/2-.25,-len/2+len*k/m));s.box(u,y+.1,.46,1.02,-.34,.16,t,true);if(len>12)s.box(u,y+1.12,.24,.34,-.2,.04,t,true)}
    }else s.box(0,y+.1,len,.42,-.3,.1,spec.wall)
    if(f.gable){
      const g=f.gable,w=Math.min(len,g.text?Math.max(8.5,Math.min(len*.42,11)):len)
      s.box(0,y+.1,w,g.h*.32,-.35,.14,spec.wall,true);s.box(0,y+.1+g.h*.32,w+.5,.2,-.4,.42,t,true)
      s.gable(0,y+.3+g.h*.32,w+.5,g.h*.6,-.4,.42,spec.wall,t,.24)
      s.face([[w/2+.25,y+.3+g.h*.32,-.38],[-w/2-.25,y+.3+g.h*.32,-.38],[0,y+.3+g.h*.92,-.38]],spec.wall)
      if(g.text)this.text(g.text,0,y+.1+g.h*.17,.62,.17,0x2f2a25,w-.6)
      if(g.sub)this.text(g.sub,0,y+.42+g.h*.46,.6,.32,0x2f2a25,3)
      if(g.crest!==undefined){const cy=y+.3+g.h*(g.sub?.68:.56),r=.42;s.face(Array.from({length:12},(_,i)=>[r*Math.cos(i*Math.PI/6),cy+r*Math.sin(i*Math.PI/6),.33] as const),g.crest);s.face(Array.from({length:10},(_,i)=>[r*.6*Math.cos(i*Math.PI/5),cy+r*.6*Math.sin(i*Math.PI/5),.345] as const),0xf4f2e6)}
      s.box(0,y+.3+g.h*.92,.3,.7,-.14,.16,t,true)
    }
  }
  /** Flat roof over a ring. */
  roof(ring:readonly Point[],y:number,hex=0x8d8a82){
    this.use({x:0,z:0,c:1,s:0})
    for(const t of ShapeUtils.triangulateShape(ring.map(p=>new Vector2(p[0],p[1])),[])){
      const p=t.map(i=>ring[i]!) as [Point,Point,Point],up=(p[1][0]-p[0][0])*(p[2][1]-p[0][1])-(p[1][1]-p[0][1])*(p[2][0]-p[0][0])<0,q=up?p:[p[0],p[2],p[1]]
      this.stone.face(q.map(v=>[v![0],y,v![1]] as const),hex)
    }
  }
  /** The clock tower on the rounded corner of the post office. */
  private clock(corner:Point,middle:Point,y:number,spec:Landmark){
    const dx=corner[0]-middle[0],dz=corner[1]-middle[1],l=Math.hypot(dx,dz),c=dz/l,si=dx/l,s=this.stone,t=spec.trim,w=spec.wall
    // Outward along (si,c): a frame with v pointing that way.
    const x=corner[0]-si*4.1,z=corner[1]-c*4.1,turn=(q:number)=>this.use({x,z,c:Math.cos(Math.atan2(si,c)+q*Math.PI/2),s:Math.sin(Math.atan2(si,c)+q*Math.PI/2)})
    for(let q=0;q<4;q++){
      turn(q)
      s.box(0,y-.1,7.4,3.1,0,3.7,w);s.box(0,y+3,7.9,.3,0,4,t)
      // The round-headed gable below the clock.
      const arc=(r:number,v:number)=>Array.from({length:11},(_,i)=>[r*Math.cos(Math.PI*i/10),y+3.2+r*.62*Math.sin(Math.PI*i/10),v] as const)
      s.face(arc(3.4,3.72),w);const o=arc(3.75,3.95),p=arc(3.2,3.95),k=arc(3.75,0);for(let i=0;i<10;i++){s.face([p[i]!,o[i]!,o[i+1]!,p[i+1]!],t);s.face([o[i]!,k[i]!,k[i+1]!,o[i+1]!],t)}
      s.box(0,y+3.3,4.9,5.6,0,2.45,w);for(const e of [-1,1])s.box(e*2.15,y+3.3,.5,5.4,0,2.62,t)
      s.box(0,y+8.7,5.5,.26,0,2.85,t);s.gable(0,y+8.96,5.5,1.25,0,2.85,w,t,.18)
      const ring=(r:number,v:number)=>Array.from({length:20},(_,i)=>[r*Math.cos(i*Math.PI/10),y+6.7+r*Math.sin(i*Math.PI/10),v] as const)
      s.face(ring(1.02,2.5),t);this.glass.face(ring(.86,2.54),0xbfe3d6)
      s.quad(-.035,y+6.65,.035,y+7.35,2.58,0x1d2422);s.face([[-.02,y+6.67,2.58],[.5,y+6.45,2.58],[.5,y+6.52,2.58],[-.02,y+6.75,2.58]],0x1d2422)
    }
    this.use({x,z,c:1,s:0})
    const turnRing=(r0:number,y0:number,r1:number,y1:number,hex:number)=>{for(let i=0;i<14;i++){const a=i*Math.PI/7,b=(i+1)*Math.PI/7;s.face([[r0*Math.sin(a),y0,r0*Math.cos(a)],[r0*Math.sin(b),y0,r0*Math.cos(b)],[r1*Math.sin(b),y1,r1*Math.cos(b)],[r1*Math.sin(a),y1,r1*Math.cos(a)]],hex)}}
    turnRing(1.5,y+8.8,1.5,y+10.6,w);turnRing(1.75,y+10.5,1.75,y+10.75,t);turnRing(1.75,y+10.75,1.2,y+10.75,t)
    for(let i=0;i<5;i++){const a=-.35+i*.385,b=-.35+(i+1)*.385;turnRing(1.45*Math.cos(a),y+11.3+1.45*Math.sin(a),1.45*Math.max(0,Math.cos(b)),y+11.3+1.45*Math.sin(b),0xcfc8b6)}
    turnRing(.06,y+12.7,.03,y+14.2,0x55514a)
  }
  /** Two square towers either side of a church front. */
  private belfries(a:Point,b:Point,y:number,spec:Landmark,sides=[-1,1]){
    const l=Math.hypot(b[0]-a[0],b[1]-a[1]),c=(b[0]-a[0])/l,si=-(b[1]-a[1])/l,t=spec.trim
    for(const k of sides){
      const u=k*(l/2-2.7),x=(a[0]+b[0])/2+u*c-2.7*si,z=(a[1]+b[1])/2-u*si-2.7*c
      for(let q=0;q<4;q++){
        const g=q*Math.PI/2;this.use({x,z,c:c*Math.cos(g)-si*Math.sin(g),s:si*Math.cos(g)+c*Math.sin(g)})
        const s=this.stone,at=this.stone.f,lift=(f:()=>void)=>{this.use({...at,x:x+2.6*at.s,z:z+2.6*at.c});f();this.use(at)}
        lift(()=>{this.bay(-2.6,2.6,y,y+5.6,{shape:'arch',w:1.7,h:3.7,sill:1,fill:'dark',deep:.8,ring:white,tint:0x3a3630},spec.wall,t,3)})
        for(const e of [-1,1])s.box(e*2.35,y,.5,5.5,2.55,2.78,t)
        s.box(0,y+5.5,5.9,.3,0,2.95,t);s.box(0,y+5.8,5.3,.5,0,2.6,t)
        // A shallow pyramid with a ball on top.
        s.face([[-2.6,y+6.3,2.6],[2.6,y+6.3,2.6],[0,y+8.1,0]],0xb9a98a);s.box(0,y+7.9,.35,.9,0,.18,t);s.box(0,y+8.9,.09,1,0,.045,0x4b4a44)
      }
    }
  }
  /** A tiled roof whose eaves turn up towards their ends. */
  tiles(u:number,y:number,w:number,d:number,h:number,hex:number,v=0,end=0xa9503f){
    const s=this.stone,n=2*Math.max(5,Math.round(w/1.1)),p=(i:number,j:number)=>{const k=2*i/n-1,up=.75*Math.abs(k)**5;return [u+k*w/2,y+(j===1?h+up*.5:up+(j===0||j===2?0:0)),v+(j===0?d/2:j===1?0:-d/2)] as const}
    for(let i=0;i<n;i++){
      s.face([p(i,0),p(i+1,0),p(i+1,1),p(i,1)],i%2?hex:shade(hex,.8));s.face([p(i+1,2),p(i,2),p(i,1),p(i+1,1)],i%2?hex:shade(hex,.8))
      const a=p(i,0),b=p(i+1,0);s.face([[a[0],a[1]-.22,a[2]],[b[0],b[1]-.22,b[2]],b,a],0xc9a45c)
      const c=p(i,1),e=p(i+1,1);for(const q of [1,-1]){const f=[[c[0],c[1],q*.14+v],[e[0],e[1],q*.14+v],[e[0],e[1]+.38,q*.14+v],[c[0],c[1]+.38,q*.14+v]] as const;s.face(q>0?f:[...f].reverse(),0x3f6f62)}
    }
    for(const k of [-1,1]){const g=[[u+k*w/2*.97,y-.3,v+d/2*.9],[u+k*w/2*.97,y-.3,v-d/2*.9],[u+k*w/2*.97,y+h*.98,v]] as const;s.face(k>0?g:[...g].reverse(),end);s.face(k>0?[...g].reverse():g,end)}
  }
  /** The gate, the halls behind it and the banners before it. */
  private temple(spec:Landmark){
    const a:Point=[-2175.26,-508.39],b:Point=[-2180.02,-492.21],l=Math.hypot(b[0]-a[0],b[1]-a[1]),c=(b[0]-a[0])/l,si=-(b[1]-a[1])/l,s=this.stone,x=(a[0]+b[0])/2,z=(a[1]+b[1])/2
    this.use({x,z,c,s:si})
    s.box(0,0,5.6,5,-.2,.9,0xcfc8b8);s.box(0,0,2.3,3.1,.9,.98,0x8d8a82);s.quad(-.85,.1,.85,2.75,1,0x2a1b17);for(const k of [-1,1])s.quad(k*.45-.36,.15,k*.45+.36,2.7,1.01,0x7c2b22)
    for(const k of [-1,1]){s.quad(k*1.72-.24,.5,k*1.72+.24,3.3,.93,0xa83228);s.box(k*2.5,0,.5,5,.9,1.08,0x8d8a82);s.box(k*2.2,0,.8,.75,1.5,2.3,0x8d8a82);s.box(k*2.2,.75,.55,.62,1.6,2.2,0xa8a498);s.box(k*2.2,1.3,.42,.45,1.75,2.3,0xb4b0a4)}
    s.box(0,3.5,2.9,.85,.9,1.03,0x8c2a20);this.text('媽祖閣',0,3.93,.95,1.05,0xe7c25a)
    this.tiles(0,5,7.4,3.6,1.5,0x3c5a4f,.2)
    for(const [u,v,w,d,y] of [[-3,-8,12,7.5,5.2],[5,-9,11,7,4.9],[14,-7,10,7,5],[3,-17,14,7,5.6]] as const){s.box(u,4,w-.8,y-4+.3,v-d/2+.5,v+d/2-.5,0xb8604e,true);this.tiles(u,y,w,d,2,0x4a6056,v)}
    // Triangular banners on leaning poles.
    for(let i=0;i<7;i++){const u=-7.5+i*2.5+(i>2?1.5:0),v=2.6+i%2*.4,k=i%3===1?0xd9a62e:0xb92f22;s.box(u,0,.07,4.2,v,v+.07,0x7a5a36,true);for(const q of [0,1]){const f=[[u+.05,4.1,v],[u+.05,2.2,v],[u+1.9,2.5,v+.25]] as const;s.face(q?f:[...f].reverse(),k)}}
    for(const k of [-1,1])for(let i=0;i<3;i++)s.box(k*(4.2+i*1.9),0,1.8,1.05,.9,1.15,0xa19c90,true);void spec
  }
  private lift(y:number){this.stone.up=this.glass.up=this.ink.up=y}
  /** Four slopes of red tiles up to a ridge along the longer side. */
  private hipped(ring:readonly Point[],y:number,h:number,hex=0x9c4c30){
    // The four corners of a house whose outline may have a fifth point along a wall.
    const o=ring[0]!,e=ring.map((a,i)=>({a,b:ring[(i+1)%ring.length]!})).reduce((m,q)=>Math.hypot(q.b[0]-q.a[0],q.b[1]-q.a[1])>Math.hypot(m.b[0]-m.a[0],m.b[1]-m.a[1])?q:m),L=Math.hypot(e.b[0]-e.a[0],e.b[1]-e.a[1]),c=(e.b[0]-e.a[0])/L,si=-(e.b[1]-e.a[1])/L
    const us=ring.map(p=>(p[0]-o[0])*c-(p[1]-o[1])*si),vs=ring.map(p=>(p[0]-o[0])*si+(p[1]-o[1])*c),u0=(Math.min(...us)+Math.max(...us))/2,v0=(Math.min(...vs)+Math.max(...vs))/2,l=Math.max(...us)-Math.min(...us),w=Math.max(...vs)-Math.min(...vs)
    this.use({x:o[0]+u0*c+v0*si,z:o[1]-u0*si+v0*c,c,s:si})
    const s=this.stone,r=Math.max(0,l-w)/2,q=Math.max(0,w-l)/2,A=l/2-.35,B=w/2-.35
    s.face([[-A,y,B],[A,y,B],[r,y+h,q],[-r,y+h,q]],hex);s.face([[A,y,-B],[-A,y,-B],[-r,y+h,-q],[r,y+h,-q]],shade(hex,.94))
    s.face([[A,y,B],[A,y,-B],[r,y+h,-q],[r,y+h,q]],shade(hex,.9));s.face([[-A,y,-B],[-A,y,B],[-r,y+h,q],[-r,y+h,-q]],shade(hex,.9))
  }
  private frame(a:Point,b:Point){const l=Math.hypot(b[0]-a[0],b[1]-a[1]);this.use({x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,c:(b[0]-a[0])/l,s:-(b[1]-a[1])/l});return l}
  /** What stands on the lower walls of a house by the Taipa shore. */
  private cottage(ring:readonly Point[],e:{a:Point;b:Point},y:number,spec:Landmark){
    const l=this.frame(e.a,e.b),s=this.stone,{c,s:si}=s.f
    // Steps up to the door, and hedges under the windows either side.
    for(let i=0;i<4;i++)s.box(0,0,2.6,.8-i*.2,.1+i*.34,.1+(i+1)*.34,spec.trim,true)
    for(const k of [-1,1]){s.box(k*(l/4+.9),0,l/2-2.6,.6,1,1.8,0x44622f);s.box(k*(l/4+.9),.6,l/2-2.9,.16,1.1,1.7,0x56783a)}
    if(spec.built==='cottage'){this.hipped(ring,y+.3,2.3);return}
    const back=(p:Point):Point=>[p[0]-si*2.7,p[1]-c*2.7],upper=ring.map(p=>p===e.a||p===e.b?back(p):p)
    this.lift(y)
    upper.forEach((a,i)=>{const b=upper[(i+1)%upper.length]!,front=ring[i]===e.a;this.wall(a,b,{...spec,stone:spec.wall},{pitch:3.4,end:.5,storeys:[{h:3.7,open:square(1.45,2,.95,'shutter',{frame:white,tint:louvred})}],pilasters:front?white:undefined,crown:'plain',gable:front?{h:1.3}:undefined},i)})
    this.roof(upper,3.72);this.hipped(upper,3.75,1.9);this.lift(0)
  }
  /** The nave over the aisles, with one square belfry behind its pediment. */
  private carmo(ring:readonly Point[],e:{a:Point;b:Point},spec:Landmark){
    const y=5.6,h=5.6,l=this.frame(e.a,e.b),{c,s:si}=this.stone.f,m=2.9,deep=Math.hypot(ring[(ring.indexOf(e.b)+1)%ring.length]![0]-e.b[0],ring[(ring.indexOf(e.b)+1)%ring.length]![1]-e.b[1])
    const at=(u:number,v:number):Point=>[(e.a[0]+e.b[0])/2+u*c+v*si,(e.a[1]+e.b[1])/2-u*si+v*c],w=l/2-m,nave=[at(-w,-.05),at(w,-.05),at(w,-deep),at(-w,-deep)] as const
    const f:Front={pitch:3.3,end:.7,storeys:[{h,open:arched(1.5,2.9,1.2,'glass',{ring:0xd8b877,tint:0x4a3a33})}],pilasters:0xf1ecdc,crown:'plain'}
    this.lift(y);nave.forEach((a,i)=>this.wall(a,nave[(i+1)%4]!,{...spec,stone:spec.trim},i?{...f,pitch:4.1}:{...f,gable:{h:3.2}},i*3))
    this.lift(0);this.frame(e.a,e.b)
    const s=this.stone,t=y+h+.4,W=w+.5,r=t+2.3
    s.face([[-W,t,-deep-.3],[-W,t,-.3],[0,r,-.3],[0,r,-deep-.3]],0x8f7f6a);s.face([[W,t,-.3],[W,t,-deep-.3],[0,r,-deep-.3],[0,r,-.3]],0x877763);s.face([[W-.4,t-.3,-deep],[-W+.4,t-.3,-deep],[0,r-.1,-deep]],spec.wall)
    this.belfries(at(-3,-.6),at(3,-.6),y+h+1.4,spec,[0])
  }
  /** A low yellow house behind a row of round pillars. */
  private colonnade(ring:readonly Point[],e:{a:Point;b:Point},spec:Landmark){
    const l=this.frame(e.a,e.b),s=this.stone,y=4.5,d=-2.1
    s.quad(-l/2,0,l/2,y,d,spec.wall);s.face([[-l/2,.3,0],[l/2,.3,0],[l/2,.3,d],[-l/2,.3,d]],0xb9b3a4);s.box(0,0,l,.3,-.2,0,0xb9b3a4);s.box(0,y-.75,l,.75,-.45,.02,spec.wall);s.box(0,y-.12,l+.4,.3,-.5,.3,spec.trim);s.face([[-l/2,y-.7,d],[l/2,y-.7,d],[l/2,y-.7,0],[-l/2,y-.7,0]],0xd8cfae)
    for(let i=0;i<5;i++){const u=(i-2)*l/5;s.box(u,.3,1.4,2.7,d,d+.05,white);s.quad(u-.58,.32,u+.58,2.9,d+.07,0x25352f);s.quad(u-.02,.32,u+.02,2.9,d+.08,0x4c5f57)}
    for(let i=0;i<6;i++){const u=-l/2+.45+(l-.9)*i/5;s.box(u,.3,.85,.28,-.72,.06,spec.trim,true)
      for(let k=0;k<10;k++){const q=k*Math.PI/5,p=q+Math.PI/5,at=(r:number,t:number,h:number)=>[u+r*Math.sin(t),h,-.33+r*Math.cos(t)] as const;s.face([at(.33,q,.58),at(.33,p,.58),at(.28,p,y-.95),at(.28,q,y-.95)],k%2?0xefe6c4:0xe6dcb8)}
      s.box(u,y-.97,.8,.24,-.7,.05,spec.trim,true)}
    this.hipped(ring,y+.15,2.1,0xb9786a)
  }
  /** An iron kiosk with one green roof over another. */
  private kiosk(ring:readonly Point[],y:number){
    const x=ring.reduce((n,p)=>n+p[0],0)/ring.length,z=ring.reduce((n,p)=>n+p[1],0)/ring.length,R=Math.max(...ring.map(p=>Math.hypot(p[0]-x,p[1]-z)));this.use({x,z,c:1,s:0})
    const skirt=(r0:number,y0:number,r1:number,y1:number,hex:number)=>{for(let i=0;i<8;i++){const a=i*Math.PI/4+.39,b=a+Math.PI/4;this.stone.face([[r0*Math.sin(a),y0,r0*Math.cos(a)],[r0*Math.sin(b),y0,r0*Math.cos(b)],[r1*Math.sin(b),y1,r1*Math.cos(b)],[r1*Math.sin(a),y1,r1*Math.cos(a)]],i%2?hex:shade(hex,.9))}}
    skirt(R+1,y-.35,R+1,y-.15,0x24493a);skirt(R+1,y-.15,R*.62,y+.8,0x2f6b52);skirt(R*.62,y+.8,R*.62,y+1.3,0x3a7a60);skirt(R*.78,y+1.25,R*.3,y+2,0x2f6b52);skirt(R*.3,y+2,.12,y+3.1,0x2f6b52);skirt(.12,y+3.1,.03,y+4,0xb7a468)
  }
  /** One such temple on ground laid out by hand, its front along the first edge. */
  hall(ring:readonly Point[],spec:Landmark){
    for(let i=1;i<ring.length;i++)this.wall(ring[i]!,ring[(i+1)%ring.length]!,spec,spec.front,i*7,0)
    this.shrine(ring,{a:ring[0]!,b:ring[1]!},spec);this.roof(ring,spec.eave!+.02)
  }
  /** Grey brick, a porch on two granite pillars, and tiled roofs one behind the other. */
  private shrine(ring:readonly Point[],e:{a:Point;b:Point},spec:Landmark){
    const l=this.frame(e.a,e.b),s=this.stone,y=4.4,w=Math.min(l,11),d=-1.5,{c,s:si,x,z}=s.f,stone=0xa8a395
    const depth=Math.max(...ring.map(p=>-((p[0]-x)*si+(p[1]-z)*c)))
    for(const k of [-1,1]){s.quad(k>0?w/2-.9:-l/2,0,k>0?l/2:-w/2+.9,y,0,spec.wall);s.face(k>0?[[w/2-.9,0,0],[w/2-.9,y,0],[w/2-.9,y,d],[w/2-.9,0,d]]:[[-w/2+.9,0,d],[-w/2+.9,y,d],[-w/2+.9,y,0],[-w/2+.9,0,0]],spec.wall)}
    s.quad(-w/2+.9,0,w/2-.9,y,d,shade(spec.wall,.92));s.face([[-w/2+.9,.32,0],[w/2-.9,.32,0],[w/2-.9,.32,d],[-w/2+.9,.32,d]],stone)
    s.box(0,0,w-1.8,.32,-.3,0,stone);for(let i=0;i<2;i++)s.box(0,0,3.4,.32-i*.16,.05+i*.34,.05+(i+1)*.34,stone,true)
    // Courses of brick.
    for(let j=0;j<12;j++)for(const [a,b,q] of [[-l/2,-w/2+.9,.006],[w/2-.9,l/2,.006],[-w/2+.9,w/2-.9,d+.006]] as const)s.quad(a,.7+j*.3,b,.725+j*.3,q,shade(spec.wall,1.14))
    s.box(0,.32,2.3,3,d,d+.14,stone);s.quad(-.8,.34,.8,3.05,d+.16,0x1f1713);for(const k of [-1,1]){s.quad(k*.62-.2,.34,k*.62+.2,3,d+.17,0x6b231b);s.box(k*1.75,.9,.42,2.2,d,d+.07,0xa82f25);s.box(k*2.05,.32,.34,y-.32,-.3,.04,stone,true);s.box(k*2.05,1.1,.2,2.3,.04,.07,0x3a2d22);s.box(k*3.2,1,.9,1.4,d,d+.06,0xb4322a)
      // A paper lantern under the eaves.
      for(let i=0;i<8;i++){const q=i*Math.PI/4,p=(i+1)*Math.PI/4,u=k*3.1,at=(r:number,t:number,h:number)=>[u+r*Math.sin(t),h,-.6+r*Math.cos(t)] as const;for(const [r0,h0,r1,h1,hex] of [[.16,2.7,.36,2.9,0xb33a2c],[.36,2.9,.36,3.3,0xe6ddc8],[.36,3.3,.16,3.5,0xb33a2c]] as const)s.face([at(r0,q,h0),at(r0,p,h0),at(r1,p,h1),at(r1,q,h1)],hex)}
    }
    s.box(0,y-.55,w-1.8,.4,-.28,.02,0x5b3326);this.text(spec.name,0,3.45,.62,d+.2,0xd9b45a,2.2)
    const n=Math.max(1,Math.round((depth-1)/7)),step=depth/n
    for(let i=0;i<n;i++){const v=-step*(i+.5);this.tiles(0,y+i*.35,l+.5,step+(i?0:.9),2,0x55605a,v+(i?0:.45),0x777a74)
      // Painted figures along the front ridge.
      if(!i){
        const q=v+.45,a=y+2.25,g=l*.4;s.box(0,a,g*2,.5,q-.12,q+.12,0x6c7a70,true);s.box(0,a+.5,g*2+.2,.08,q-.18,q+.18,0x3c5a50,true)
        for(let k=0,m=Math.round(g*2/.42);k<m;k++){const x=-g+(k+.5)*g*2/m,h=.14+.07*((k*5)%4),hex=[0x54655c,0x7a6747,0x66463a,0x83806f][k%4]!;s.box(x,a+.08,.24,.34,q+.12,q+.16,hex);s.box(x,a+.58,.16,h,q-.07,q+.07,hex,true);s.box(x+.03,a+.58+h,.08,.1,q-.05,q+.05,hex,true)}
        // A pearl between two fishes, their tails in the air.
        s.box(0,a+.58,.34,.3,q-.14,q+.14,0x3c5a50,true);s.box(0,a+.88,.44,.4,q-.2,q+.2,0x8a6a3a,true)
        for(const k of [-1,1])for(const [x,h,w,e] of [[.62,0,.5,.3],[.5,.28,.34,.3],[.62,.55,.22,.3],[.78,.8,.34,.16]] as const)s.box(k*(g*.62+(x-.62)*1.5),a+.58+h,w,e,q-.1,q+.1,0x3a5f5a,true)
      }}
  }
  /** Curved glass above the bank's old house. */
  private tower(ring:readonly Point[],y0:number,y1:number,spec:Landmark){
    const cx=ring.reduce((n,p)=>n+p[0],0)/ring.length,cz=ring.reduce((n,p)=>n+p[1],0)/ring.length,inner=ring.map(([x,z]):Point=>[cx+(x-cx)*.8,cz+(z-cz)*.84])
    for(let i=0;i<inner.length;i++){
      const a=inner[i]!,b=inner[(i+1)%inner.length]!,l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.05)continue
      this.use({x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,c:(b[0]-a[0])/l,s:-(b[1]-a[1])/l})
      this.stone.quad(-l/2,y0-.2,l/2,y0+3.4,0,0xb8c0c2)
      const rows=Math.round((y1-y0-3.4)/3.6),step=(y1-y0-3.4)/rows
      for(let k=0;k<rows;k++){const y=y0+3.4+k*step;this.glass.quad(-l/2,y,l/2,y+step,0,k%2?0x4f7f9c:0x5f8fa9);this.stone.quad(-l/2,y,l/2,y+.42,.05,0xc9d2d4)}
      for(let k=0,m=Math.max(1,Math.round(l/2.9));k<=m;k++)this.stone.quad(Math.max(-l/2,-l/2+l*k/m-.05),y0+3.4,Math.min(l/2,-l/2+l*k/m+.05),y1,.07,0xa9b7bd)
    }
    this.roof(ring,y0+.05,0x8f8c86);this.roof(inner,y1,0x7d8587);void spec
  }
  /** `open` tells from what height a wall can be seen past its neighbours. */
  add(id:number,ring:readonly Point[],height:number,open:(i:number)=>number,street:(i:number)=>boolean=()=>true){
    const spec=landmarks.get(id);if(!spec)return
    const edges=ring.map((a,i)=>({i,a,b:ring[(i+1)%ring.length]!})).filter(e=>Math.hypot(e.b[0]-e.a[0],e.b[1]-e.a[1])>.01)
    if(spec.sign){
      const e=edges.reduce((m,q)=>Math.hypot(q.b[0]-q.a[0],q.b[1]-q.a[1])>Math.hypot(m.b[0]-m.a[0],m.b[1]-m.a[1])&&open(q.i)<1?q:m)
      // Letters as tall as a man stand on the roof facing down the avenue, seen from both ways.
      for(const q of edges.filter(q=>q===e||open(q.i)<1&&Math.hypot(q.b[0]-q.a[0],q.b[1]-q.a[1])>12)){
        const l=Math.hypot(q.b[0]-q.a[0],q.b[1]-q.a[1]);this.use({x:(q.a[0]+q.b[0])/2,z:(q.a[1]+q.b[1])/2,c:(q.b[0]-q.a[0])/l,s:-(q.b[1]-q.a[1])/l})
        this.text(spec.sign,0,height+3.6,6.4,-1.8,0xc8452c);for(const k of [-5.4,-1.8,1.8,5.4])this.stone.box(k,height,.14,6.6,-2.1,-1.95,0x4a5550,true);for(const k of [1.2,6.3])this.stone.box(0,height+k,13,.1,-2.1,-1.95,0x4a5550,true)
      }
      return
    }
    const nearest=new Map<number,Front>()
    for(const p of spec.special??[])nearest.set(edges.reduce((m,e)=>{const d=(q:typeof e)=>Math.hypot((q.a[0]+q.b[0])/2-p.near[0],(q.a[1]+q.b[1])/2-p.near[1]);return d(e)<d(m)?e:m}).i,p.front)
    const face=spec.built?(spec.special?edges.find(e=>nearest.has(e.i))!:edges.reduce((m,e)=>{const w=(q:typeof e)=>Math.hypot(q.b[0]-q.a[0],q.b[1]-q.a[1])*(street(q.i)&&open(q.i)<1?1:.3);return w(e)>w(m)?e:m})):undefined
    for(const e of edges){const l=Math.hypot(e.b[0]-e.a[0],e.b[1]-e.a[1]),out=(k:number)=>inSenado((e.a[0]+e.b[0])/2-(e.b[1]-e.a[1])/l*k,(e.a[1]+e.b[1])/2+(e.b[0]-e.a[0])/l*k);this.fine=nearest.has(e.i)||street(e.i)||spec.front.crown==='eaves'||id===761767153||id===319660138||out(2.5)||out(6)
      if(spec.built!=='shrine'&&spec.built!=='colonnade'||e!==face)this.wall(e.a,e.b,spec,nearest.get(e.i)??spec.front,Math.abs(id)%97+e.i*7,open(e.i))}
    this.fine=true
    if(spec.built){
      const front=face!
      this.fine=true
      if(spec.built==='carmo')this.carmo(ring,front,spec)
      else if(spec.built==='shrine')this.shrine(ring,front,spec)
      else if(spec.built==='colonnade')this.colonnade(ring,front,spec)
      else if(spec.built==='kiosk')this.kiosk(ring,3.3)
      else if(spec.built==='tiled')this.tiled(id,ring,spec.eave!,spec)
      else this.cottage(ring,front,spec.front.storeys.reduce((n,q)=>n+q.h,0),spec)
    }
    const eave=spec.front.storeys.reduce((n,q)=>n+q.h,0)
    this.roof(ring,eave+.02)
    const mid:Point=[ring.reduce((n,p)=>n+p[0],0)/ring.length,ring.reduce((n,p)=>n+p[1],0)/ring.length]
    for(const r of spec.ridges??[]){const l=Math.hypot(r.b[0]-r.a[0],r.b[1]-r.a[1]);this.use({x:(r.a[0]+r.b[0])/2,z:(r.a[1]+r.b[1])/2,c:(r.b[0]-r.a[0])/l,s:-(r.b[1]-r.a[1])/l});this.ridge(0,0,l,r.half*2,eave+.2,r.h,spec.wall,r.hex)}
    if(id===389129453)this.belfries([-1231.2,-867.1],[-1235.3,-862.7],eave,spec,[0])
    if(spec.tower==='post')this.clock([-1033.3,-890.6],mid,eave,spec)
    if(spec.tower==='bank')this.tower(ring,eave,height,spec)
    if(spec.tower==='church')this.belfries([-1465.78,-723.87],[-1445.89,-720.51],eave,spec)
    if(spec.tower==='sails'){
      const a:Point=[-2231,-511],b:Point=[-2214,-502.5],l=Math.hypot(b[0]-a[0],b[1]-a[1]);this.use({x:(a[0]+b[0])/2-1,z:(a[1]+b[1])/2+6,c:(b[0]-a[0])/l,s:-(b[1]-a[1])/l})
      for(const [u,h] of [[-6,5.2],[0,7],[6,5.6]] as const)for(const back of [1,-1]){const p=[[u-2.6,eave,0],[u+2.4,eave,0],[u+1.9,eave+h*.6,0],[u+.9,eave+h,0],[u-1.4,eave+h*.55,0]] as const;this.stone.face(back>0?p:[...p].reverse(),0xe8e8e0)}
    }
    if(spec.temple)this.temple(spec)
  }
  group(){
    const g=new Group();g.name='Old public buildings'
    const wall=weather(new MeshStandardMaterial({vertexColors:true,roughness:.86,metalness:.02}),.45),pane=new MeshStandardMaterial({vertexColors:true,roughness:.16,metalness:.25,emissive:0xffd9a0,emissiveIntensity:0})
    const stone=this.stone.mesh(wall,'Old public buildings · walls');stone.castShadow=true;g.add(stone)
    if(this.glass.index.length)g.add(this.glass.mesh(pane,'Old public buildings · panes'))
    let map:CanvasTexture|undefined
    if(this.ink.index.length&&typeof document!=='undefined'){map=letter();const m=this.ink.mesh(new MeshStandardMaterial({vertexColors:true,map,alphaTest:.35,roughness:.6,side:DoubleSide}),'Old public buildings · letters',true);g.add(m)}
    return {group:g,night:(k:number)=>{pane.emissiveIntensity=.5*k},dispose:()=>{map?.dispose()}}
  }
}

/** Where the square is paved from house to house. The fountain stands in it. */
export const senado:{readonly key:number;readonly ring:readonly Point[];readonly fountain:Point}={key:391321516,fountain:[-1027.5,-936.9],ring:[
  [-1062.2,-942.6],[-1055.1,-926],[-1043.2,-898.4],[-1036.2,-882.3],[-1034.6,-886.7],[-1033.7,-890.8],[-1031.1,-894.7],[-1018.4,-899.9],[-1020.2,-922.4],[-1014.9,-931.6],[-1013.7,-932.5],[-995.3,-945.6],[-991.2,-951.6],[-982.6,-953.7],[-962.4,-966.6],[-964.5,-975],[-991.3,-964.7],[-1010.7,-957.3],[-1028,-950.5],[-1036.4,-948],[-1054,-944.8]]}
const wave=12,bandEvery=3
type Sheet=boolean|'plain'
const sheets=new Map<Sheet,{map:CanvasTexture;users:number}>()
/** Black waves on white, the thin dark curves of Largo da Barra on cream, or cream alone. */
function waves(fine:Sheet){
  const w=2048,h=512,c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d')!,nx=160,ny=40,q=w/nx
  let s=41;const r=()=>{s=Math.imul(s^(s>>>15),0x2c1b3c6d);s=Math.imul(s^(s>>>12),0x297a2d39);s^=s>>>15;return (s>>>0)/4294967296}
  g.fillStyle='#8b8579';g.fillRect(0,0,w,h)
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const u=(i+.5)/nx,v=(j+.5)/ny,a=Math.PI*2*u,t=((v+.26*Math.sin(a))%1+1)%1,dark=fine==='plain'?false:fine?Math.abs(t-.5)<.035||Math.abs(t-.62)<.02:Math.abs(t-.5)<.19+.085*Math.sin(a+1.1),k=dark?(fine?92:48)+r()*26:(fine?172:190)+r()*42
    g.fillStyle='rgb('+Math.round(k+(dark?1:4))+','+Math.round(k+1)+','+Math.round(k-(dark?-4:fine?24:12))+')'
    g.save();g.translate((i+.5)*q,(j+.5)*h/ny);g.rotate((r()-.5)*.5);const m=q*(.78+r()*.15),n=q*(.78+r()*.15);g.fillRect(-m/2,-n/2,m,n);g.restore()
  }
  const t=new CanvasTexture(c);t.name='Calçada waves';t.wrapS=t.wrapT=RepeatWrapping;t.colorSpace=SRGBColorSpace;t.anisotropy=8;t.minFilter=LinearMipmapLinearFilter;return t
}
/** Squares that are laid out by hand: nothing of the ordinary street belongs on them. */
/** The old arch at the border, its front towards the town. */
export const gateAt={x:788.63,z:-2860.25,turn:Math.atan2(-.7,.715)}
/** The stage of the Roman arena, its column, and the street under the sails at Fisherman's Wharf. */
const atWharf=(x:number,z:number,room:number)=>Math.hypot(x-496,z+310)<48+room&&z>-318||Math.hypot(x-436,z+268)<5+room||x>494-room&&x<511+room&&z>-221&&z<34
/** Along and out from the fronts of Lin Fung temple and of the great hall of Kun Iam Tong. */
const along=(a:Point,b:Point)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]),c=(b[0]-a[0])/l,s=-(b[1]-a[1])/l,x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;return (u:number,v:number):Point=>[x+u*c+v*s,z-u*s+v*c]}
export const fungAt=along([408,-2328],[371,-2286]),kunAt=along([403,-1633],[408,-1621])
export const fungYard:readonly Point[]=[fungAt(-23,0),fungAt(23,0),fungAt(23,18.2),fungAt(-23,18.2)]
export const kunYard:readonly Point[]=[kunAt(-15,0),kunAt(15,0),kunAt(15,29.6),kunAt(-15,29.6)]
const temples=(x:number,z:number,room:number)=>within(fungYard,x,z,room)||within(kunYard,x,z,room)
export function inSenado(x:number,z:number,room=0){if(x>330&&x<450&&z<-1580&&z>-2360)return temples(x,z,room);if(x>420&&x<560&&z>-330&&z<40)return atWharf(x,z,room);return x>700&&z<-2800?Math.hypot(x-gateAt.x,z-gateAt.z)<22+room:x>monteStairs.x-26&&x<monteStairs.x+2?z>monteStairs.z0-1-room&&z<monteStairs.z1+1+room:Math.abs(x+792)<36&&Math.abs(z+1258)<66?within(paulYard,x,z,room):Math.abs(x+824)<36&&Math.abs(z+1553)<23?within(camoesRing,x,z,room):Math.abs(x+870)<22&&Math.abs(z+1494)<18?within(antonioYard,x,z,room)||Math.hypot(x+886.26,z+1493.62)<3.3+room:Math.abs(x+1457)<32&&Math.abs(z+726)<30?within(laurenceYard,x,z,room):Math.abs(x+1252)<46&&Math.abs(z+856)<22?within(agostinho,x,z,room):Math.abs(x+1710)<40&&Math.abs(z+583)<40?within(lilau,x,z,room):Math.abs(x+1420)<60&&Math.abs(z+1090)<60?within(ponte,x,z,room):Math.abs(x+905)<24&&Math.abs(z+896)<22?within(seSquare,x,z,room):within(senado.ring,x,z,room)||Math.abs(x+944)<24&&Math.abs(z+990)<26&&within(dominicSquare,x,z,room)}
/** Before St Dominic's, where the waves of Senado Square run on between the shops. */
/** The wall of the Monte Fort, and its steps: where they meet it and how wide they are. */
export const monteRing:readonly Point[]=[[-698.2,-1229],[-700.9,-1165],[-707.7,-1165.3],[-711.5,-1151.8],[-697.9,-1145.1],[-696.4,-1154.2],[-627.3,-1141.1],[-630,-1131.9],[-597.2,-1124.4],[-607.6,-1151.7],[-612.5,-1150.8],[-610.4,-1146.5],[-618.3,-1145],[-628.6,-1208.2],[-623.4,-1208],[-618.8,-1205.8],[-610,-1226.1],[-633.8,-1227.7],[-635,-1224.5],[-636.2,-1224.9],[-671.4,-1234],[-682.9,-1237],[-684.4,-1241.6],[-703.1,-1247.3],[-703.8,-1229.9]]
export const monteStairs={x:-700,z0:-1193.4,z1:-1189.4}
/** The foot of the middle door of St Paul's, and along and out from its front. */
export const paulFrame={x:-778,z:-1286,c:.9285,s:-.3714}
export const paulAt=(u:number,v:number):Point=>[paulFrame.x+u*paulFrame.c+v*paulFrame.s,paulFrame.z-u*paulFrame.s+v*paulFrame.c]
export const paulYard:readonly Point[]=([[-13.9,-20.5],[-13.9,20],[-11,26],[-10.6,48],[-9.2,58],[-9.6,64],[-12.4,78],[-14,86],[4.6,88],[3.9,63],[4.8,59.5],[13.2,59.5],[13.2,-20.5]] as Point[]).map(([u,v])=>paulAt(u,v))
/** Camões Square, from the loop of the bus road to the garden fence. */
export const camoesRing:readonly Point[]=[[-852.3,-1534.6],[-833,-1533.4],[-820.6,-1541.4],[-813.1,-1546.5],[-804.9,-1552.5],[-796,-1560],[-798.2,-1571],[-816.4,-1573],[-840.6,-1574.4],[-842.2,-1566]]
/** Along and out from the front wall of St Anthony's, to the map. */
export const antonioAt=(u:number,v:number):Point=>[-854.3+u*.1061-v*.9944,-1493.45+u*.9944+v*.1061]
export const antonioYard:readonly Point[]=([[-11.8,0],[-11.8,10.2],[-10,12.3],[-9.9,15.4],[2.8,15.4],[2.8,12.3],[4.8,12.3],[6.6,8.3],[11.8,7.3],[11.8,0]] as const).map(([u,v])=>antonioAt(u,v))
export const dominicSquare:readonly Point[]=[[-956.5,-1008.6],[-951,-1012.4],[-948.9,-1011.4],[-929.2,-1008.2],[-925.6,-1007.8],[-925.4,-999.1],[-930.9,-999.8],[-932.9,-985.4],[-943,-979.2],[-953.5,-973.5],[-962.4,-966.6],[-964.5,-975],[-949.6,-986.2],[-956.2,-1005.4]]
/** Largo da Sé, inside the two lanes that turn round it. */
export const seSquare:readonly Point[]=[[-926.4,-912.2],[-900.3,-915.7],[-893.9,-915.2],[-893.1,-901.3],[-886,-899.8],[-886,-895.2],[-889.9,-894],[-893,-891.2],[-894.9,-887.6],[-896.1,-883.6],[-898,-881.9],[-904.3,-880.5],[-919.9,-877],[-921.2,-877],[-924.9,-893],[-926.4,-900.8]]
/** The walled garden of St Lawrence's, round three sides of the church. */
export const laurenceYard:readonly Point[]=[[-1482.5,-747],[-1480.8,-735],[-1475.2,-708],[-1472,-704.6],[-1434.2,-713.4],[-1432,-727],[-1442.4,-727.9],[-1444.6,-728.3],[-1445.9,-720.5],[-1465.8,-723.9],[-1464.5,-731.5],[-1467.7,-732.1],[-1465.1,-748.1],[-1466,-748.5]]
/** Largo de Santo Agostinho between the turning road and the church. */
export const agostinho:readonly Point[]=[[-1230.3,-868.3],[-1231.2,-868.4],[-1256.6,-862.4],[-1258.8,-861.3],[-1260.3,-859.5],[-1261,-857.4],[-1261,-855.4],[-1260.4,-853.6],[-1253.6,-844.6],[-1252.9,-844.3]]
/** The green wall of the seminary: its opening is `half` wide to either side of `at`. */
export const seminaryGate={a:[-1284.9,-847.6] as Point,b:[-1288.4,-862.8] as Point,at:10.9,half:1.75} as const
/** Largo do Lilau, from the kerb of Rua da Barra to the houses. */
export const lilau:readonly Point[]=[[-1700.3,-575.2],[-1717.15,-569.3],[-1725.1,-567],[-1726.3,-572.41],[-1724.14,-590.59],[-1722.16,-598.65],[-1711.45,-601.1],[-1706.4,-600.4],[-1699.8,-587.6],[-1698.2,-584.4],[-1693.2,-573],[-1698.8,-574.4]]
export const ponte:readonly Point[]=[[-1440.2,-1127.3],[-1436,-1126.8],[-1386.8,-1069.1],[-1386.6,-1063],[-1398.8,-1052.1],[-1403.8,-1053.8],[-1454.4,-1111.3],[-1452.9,-1115.7]]
function within(p:readonly Point[],x:number,z:number,room:number){
  let c=false,d=Infinity
  for(let i=0,j=p.length-1;i<p.length;j=i++){
    const [a,b]=p[i]!,[e,f]=p[j]!;if((b>z)!==(f>z)&&x<(e-a)*(z-b)/(f-b)+a)c=!c
    if(room){const t=Math.max(0,Math.min(1,((x-a)*(e-a)+(z-b)*(f-b))/((e-a)**2+(f-b)**2)));d=Math.min(d,Math.hypot(x-a-(e-a)*t,z-b-(f-b)*t))}
  }
  return c||d<room
}
/** Before the temple gate, between the museum and the houses. */
export const barra:readonly Point[]=[[-2175.6,-508.9],[-2180.4,-491.7],[-2183.5,-490],[-2191,-497],[-2211,-509.5],[-2211,-536],[-2198,-550],[-2182,-553],[-2171,-540],[-2164.5,-525],[-2168,-511.5]]
/** Before the church on the hill in Taipa. */
export const carmo:{readonly key:number;readonly ring:readonly Point[];readonly pots:readonly Point[]}={key:331666100,ring:[[-880.5,3905],[-871,3908],[-861,3914],[-857,3921],[-858,3928],[-866,3933],[-875,3936],[-881,3928],[-876,3918.9]],
  pots:[[-874,3910.2],[-870,3912.2],[-866.3,3915],[-864,3918.6],[-863.6,3922.8],[-865.2,3926.8],[-868.6,3929.8],[-872.6,3931]]}
/** Granite boxes of flowers in a row. */
export function pots(at:readonly Point[]){
  const s=new Stone();at.forEach(([x,z],i)=>{s.f={x,z,c:Math.cos(i*.4),s:Math.sin(i*.4)};s.box(0,0,1.05,.1,-.52,.52,0x8e8a80,true);s.box(0,.1,.95,.5,-.47,.47,0xa7a398,true);s.box(0,.6,1.1,.1,-.55,.55,0xb2aea3,true);for(let k=0;k<46;k++){const a=k*2.4,r=.07*Math.sqrt(k),u=r*Math.sin(a),v=r*Math.cos(a),y=.72+.1*((k*7)%5)/2,bloom=k%4===1,w=bloom?.07:.1,o=.16;const q=[[u-w*Math.cos(a),y,v+w*Math.sin(a)],[u+w*Math.cos(a),y,v-w*Math.sin(a)],[u+o*Math.sin(a)+w*Math.cos(a),y+(bloom?.1:.17),v+o*Math.cos(a)-w*Math.sin(a)],[u+o*Math.sin(a)-w*Math.cos(a),y+(bloom?.1:.17),v+o*Math.cos(a)+w*Math.sin(a)]] as const,hex=bloom?[0xc43a32,0xd8673c,0xd9a33a][k%3]!:[0x4d7336,0x5d8540,0x3f6330][k%3]!;s.face(q,hex);s.face([...q].reverse(),shade(hex,.85))}})
  const m=s.mesh(new MeshStandardMaterial({vertexColors:true,roughness:.9}),'Flower boxes');m.castShadow=true;return m
}
/** Small stones laid in a pattern over a ring. */
export function calcada(ring:readonly Point[],du:number,dv:number,fine:Sheet){
  const at:number[]=[],uv:number[]=[],index:number[]=[]
  for(const [x,z] of ring){at.push(x,arcadeLevel,z);uv.push((x*du+z*dv)/wave,(x*dv-z*du)/bandEvery/(fine?1.8:1))}
  for(const t of ShapeUtils.triangulateShape(ring.map(p=>new Vector2(p[0],p[1])),[])){
    const [a,b,c]=t as [number,number,number],A=ring[a]!,B=ring[b]!,C=ring[c]!,up=(B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0])<0
    index.push(a,up?b:c,up?c:b)
  }
  const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(at,3));g.setAttribute('uv',new Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals();g.computeBoundingSphere()
  let sheet:{map:CanvasTexture;users:number}|undefined
  if(typeof document!=='undefined'){sheet=sheets.get(fine)??{map:waves(fine),users:0};sheets.set(fine,sheet);sheet.users++}
  const floor=new Mesh(g,new MeshStandardMaterial({map:sheet?.map??null,roughness:.8}));floor.name='Calçada waves';floor.receiveShadow=true
  return {floor,drop(){if(sheet&&!--sheet.users){sheet.map.dispose();sheets.delete(fine)}}}
}
/** The waves of black and white stone, the fountain with its globe, and the lotus bed round it. */
export function senadoSquare(){
  const s=new Stone(),[fx,fz]=senado.fountain,du=.397,dv=.918
  s.f={x:fx,z:fz,c:1,s:0}
  const ring=(r0:number,y0:number,r1:number,y1:number,hex:number,n=36)=>{for(let i=0;i<n;i++){const a=i*Math.PI*2/n,b=(i+1)*Math.PI*2/n;s.face([[r0*Math.sin(a),y0,r0*Math.cos(a)],[r0*Math.sin(b),y0,r0*Math.cos(b)],[r1*Math.sin(b),y1,r1*Math.cos(b)],[r1*Math.sin(a),y1,r1*Math.cos(a)]],hex)}}
  ring(5.6,0,5.6,.34,0xb98f78);ring(5.6,.34,5.3,.34,0xc9a48c);ring(5.3,.34,3.3,.42,0x3b4a2b)
  ring(3.3,.3,3.3,.95,0x24282a);ring(3.3,.95,2.95,.95,0x34393b);ring(2.95,.95,2.95,.84,0x24282a);ring(2.95,.84,.01,.84,0x7fa6ae)
  let n=9;const r=()=>{n=Math.imul(n^(n>>>15),0x2c1b3c6d);n=Math.imul(n^(n>>>12),0x297a2d39);n^=n>>>15;return (n>>>0)/4294967296}
  for(let i=0;i<230;i++){
    const a=r()*Math.PI*2,d=3.55+r()*1.6,x=d*Math.sin(a),z=d*Math.cos(a),y=.5+r()*.38*(1-Math.abs(d-4.3)/1.6),k=.17+r()*.2,t=r()*6,tip=(r()-.5)*.25
    s.face(Array.from({length:6},(_,j)=>{const b=t-j*Math.PI/3;return [x+k*Math.cos(b),y+tip*Math.sin(b),z+k*Math.sin(b)] as const}),[0x4f7d3d,0x5e8f48,0x416d38,0x6c9a50][i%4]!)
    if(i%9===0)for(let j=0;j<4;j++){const b=t+j*Math.PI/2;s.face([[x,y+.06,z],[x+.13*Math.cos(b+.5),y+.24,z+.13*Math.sin(b+.5)],[x+.13*Math.cos(b-.5),y+.24,z+.13*Math.sin(b-.5)]],[0xe79ab2,0x8f9fe0,0xf3d3dc][i%3]!)}
  }
  // Jets, and the rings of the globe among them.
  for(let i=0;i<14;i++){const a=i*Math.PI*2/14,d=i%2?2.1:1.35,h=.8+.5*((i*5)%4)/3;s.f={x:fx+d*Math.sin(a),z:fz+d*Math.cos(a),c:1,s:0};ring(.15,.84,.1,.84+h*.7,0xe9f2f4,6);ring(.1,.84+h*.7,.02,.84+h,0xf7fbfc,6);ring(.3,.85,.14,.99,0xeef5f6,6)}
  s.f={x:fx,z:fz,c:1,s:0}
  const hoop=(R:number,tilt:number,spin:number,hex:number)=>{const c=Math.cos(tilt),e=Math.sin(tilt),p=(i:number,q:number)=>{const a=i*Math.PI/16,x=(R+q)*Math.cos(a),y=(R+q)*Math.sin(a),yy=y*c,zz=y*e;return [x*Math.cos(spin)+zz*Math.sin(spin),2.25+yy,zz*Math.cos(spin)-x*Math.sin(spin)] as const}
    for(let i=0;i<32;i++){const q=[p(i,-.05),p(i,.05),p(i+1,.05),p(i+1,-.05)];s.face(q,hex);s.face([...q].reverse(),hex)}}
  hoop(1.25,0,.4,0x3b4543);hoop(1.25,0,1.97,0x3b4543);hoop(1.32,Math.PI/2,0,0x4a5552);hoop(1.45,1.15,.7,0x56625e)
  ring(.16,.84,.12,1.05,0x3b4543,8)
  const group=new Group();group.name='Senado Square'
  const {floor,drop}=calcada(senado.ring,du,dv,false)
  const fountain=s.mesh(new MeshStandardMaterial({vertexColors:true,roughness:.6,side:DoubleSide}),'Senado fountain');fountain.castShadow=true
  group.add(floor,fountain)
  return {group,solids:[0,1,2].map(i=>({x:fx,z:fz,width:10.4,depth:2.9,yaw:i*Math.PI/3})),dispose:drop}
}
