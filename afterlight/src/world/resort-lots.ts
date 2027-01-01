import type {Building,Feature} from './types.ts'
import {vacantLots} from './vacant-lots.ts'
import {venueLots as courseLots} from './racecourse.ts'
import {stadiumLots} from './stadium.ts'
/** Blocks of the open grounds that venues.ts draws. */
export const venueLots:ReadonlyMap<number,number>=new Map([...courseLots,...stadiumLots])
/** The blocks of the Cotai resorts that resorts.ts draws, and the height of their lower
 * part. The survey gives half of them no height; they were ten metres high. */
export const resortLots:ReadonlyMap<number,number>=new Map([
  ...[192095915,192095888,192095884,424248210,192095887,424248213,424248207,1194508209,424248230].map(id=>[id,25] as const),
  [747481241,28],[442462674,24],[389178769,20],[424248224,20],
  ...[333975805,333975741,205784404,1136872236,1050168782,1209273741].map(id=>[id,24] as const),
  [378848866,20],[192095881,20],[498346215,24],[747484359,20],[908131558,24],
])
/** One walks between the legs of the Parisian's tower: only its platform is in the way. */
export const tower=442462677,platform=28
/** Towers that stand free before the resorts: x, z and half the width. */
export const freestanding:readonly (readonly [number,number,number,number])[]=[[-711.3,4682.8,8.5,104],[-619.4,4775.8,6.4,100],
  // The four feet of the Parisian's tower.
  ...[[1,1],[1,-1],[-1,-1],[-1,1]].map(([u,v])=>[-919.5+27.7*(u!*.912-v!*.409),5093.5+27.7*(u!*.409+v!*.912),3.4,9] as const)]
/** Everything drawn whole by resorts.ts and venues.ts, near and far alike. */
export const handBuilt:ReadonlySet<number>=new Set([...resortLots.keys(),tower,...venueLots.keys()])
/** The same two on the map, and what stands round the resorts that is no shop house. */
const replaced=new Set([424248221,1199335490]),home=/residential|apartments|dormitory|roof|station|stadium|university|school/
export const resortGround=(data:{buildings:Building[];parks:Feature[]})=>{
  data.buildings=data.buildings.filter(b=>!replaced.has(b.id))
  vacantLots.forEach((p,i)=>data.parks.push({id:990_000_000+i,points:Array.from({length:p.length/2},(_,k)=>[p[2*k]!,p[2*k+1]!])}))
  for(const b of data.buildings){const p=b.points[0]!;if(p[0]>-1800&&p[0]<340&&p[1]>4440&&p[1]<5860&&!home.test(b.kind))b.kind='public'
    const h=resortLots.get(b.id)??venueLots.get(b.id);if(h){b.height=h;b.base=0}else if(b.id===tower){b.base=platform;b.height=160}}
}
