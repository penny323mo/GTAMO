import type {Building,City,Point,Road} from './types.ts'

/** Rows of invented low houses with shops, standing against the bare backs of
 * the big blocks where a street would otherwise look at a wall. None of them
 * is on the map: they are ours, and are marked so. */
type Row={from:number;to:number;/** Wall they stand against, and where their fronts are. */back:number;front:number}
const rows:readonly Row[]=[
  {from:-79,to:-37,back:-253.6,front:-248.4},{from:-26.4,to:9,back:-256.6,front:-248.4},
  {from:112,to:181,back:-253.2,front:-248.2},{from:193,to:262,back:-252.6,front:-248},
]
/** Frontages and heights of the houses, in order along a row. */
const plots=[14.5,11,17.5,12.5,20,10.5,15.5],heights=[9.2,12.6,8.8,15.4,10.4,12.2,8.6]
export const infillBase=9_100_000_000
export const isInfill=(id:number)=>id>=infillBase&&id<infillBase+10_000

export function infillHouses():Building[]{
  const out:Building[]=[]
  for(const [r,{from,to,back,front}] of rows.entries()){
    let x=from
    for(let i=r*3;to-x>.5;i++){
      let end=x+plots[i%plots.length]!
      if(to-end<9)end=to
      out.push({id:infillBase+r*100+out.length,zh:'',pt:'',height:heights[(i*3+r)%heights.length]!,levels:null,base:0,kind:'commercial',heightSource:'height',
        points:[[x,back],[end,back],[end,front],[x,front]]})
      x=end
    }
  }
  return out
}
/** The pavement along their fronts, tied to the street by a few short walks. */
export function infillWalks():Road[]{
  const walk=(n:number,points:Point[],width:number)=>({id:infillBase+5000+n,nodes:[],zh:'',pt:'',kind:'footway',width,points,oneway:false,lanes:0,widthSource:'estimated',
    bridge:false,tunnel:false,layer:0,maxspeed:null,access:'',foot:'',junction:'',surface:''}) satisfies Road
  const z=-245.9
  return [walk(0,[[-80,z],[16,z]],4.2),walk(1,[[110,z],[264,z]],4.2),
    ...[-58,146,228].map((x,i)=>walk(2+i,[[x,z],[x,-236]],2.6))]
}
/** The lawn in front gives up its last few metres to that pavement. */
const lawn=402151743,verge=-243.7
export function addInfill(city:City){
  const park=city.parks.find(p=>p.id===lawn)
  if(park)park.points=park.points.map(([x,z])=>x>-90&&z>-260&&z<verge?[x,verge]:[x,z])
  city.buildings.push(...infillHouses());city.paths.push(...infillWalks())
}
