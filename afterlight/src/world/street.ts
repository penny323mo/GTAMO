import {inPool} from './sports.ts'
import {arcadeFloor} from './arcade-floor.ts'
import {hillHeight} from './hills.ts'
import {basement,cutting,mouth,rampLevels,shallow,trenches} from './cuts.ts'
import {laneOffset} from './lane-position.ts'
import {xianDeck} from '../roma/xian-waterfront-profile.ts'
import {onSunJunction,sunJunction} from '../roma/sun-yat-sen.ts'
import {distance, mix, projectToSegment,type District, type Road} from './types.ts'
import {contains} from './index.ts'
import {marineHeight,isMarineRoad} from './marine-roads.ts'
import {lisboaApron} from '../roma/lisboa-arrival-profile.ts'
import {guiaGround} from '../roma/guia-profile.ts'
import {coastSurface} from '../roma/coast-surface.ts'
import {plazaDeck,inBasin} from '../roma/plaza-profile.ts'

export type Elevations=Map<number,number>
export function gradedRoads(roads:Road[]):Elevations {
  const first=graded(roads),level=new Set(shallow(roads,first).map(r=>r.id))
  return level.size?graded(roads,level):first
}
function graded(roads:Road[],level?:ReadonlySet<number>):Elevations {
  const alt=new Map<number,number>(), segments:[number,number,number][]=[]
  const {want,flat}=rampLevels(roads,level)
  for(const r of roads){
    const ordinaryDeck=r.bridge?Math.max(1,r.layer)*5.2:r.tunnel&&!flat.has(r)?Math.min(-1,r.layer)*(r.nodes.some(n=>want.has(n))?mouth:4.5):0
    const ramp=r.nodes.some(n=>want.has(n))
    for(let i=0;i<r.nodes.length;i++){
      const n=r.nodes[i],old=alt.get(n),low=want.get(n)
      const deck=low??marineHeight(r,i,ordinaryDeck)
      if(old===undefined || Math.abs(deck)<Math.abs(old))alt.set(n,deck)
      if(i && (ordinaryDeck||ramp))segments.push([r.nodes[i-1],n,.105*distance(r.points[i-1],r.points[i])])
    }
  }
  // Only reduce the absolute elevation. At mixed-use shared nodes the surface is fixed at zero.
  let changed=true
  while(changed){
    changed=false
    for(const [a,b,rise] of segments){
      const ya=alt.get(a)!,yb=alt.get(b)!
      if(Math.abs(ya-yb)<=rise+1e-7)continue
      if(Math.sign(ya)*Math.sign(yb)===-1){alt.set(a,0);alt.set(b,0)}
      else if(Math.abs(ya)>Math.abs(yb))alt.set(a,yb+Math.sign(ya)*rise)
      else alt.set(b,ya+Math.sign(yb)*rise)
      changed=true
    }
  }
  return alt
}

// A closed underground service connection with just two shared ground
// portals has no interior node to carry its depth. Do not turn that chord
// into a street-level surface. Keep the OSM graph and portal heights intact.
// A 2D street-name lookup has no deck to select.
export function closedServiceTunnel(r:Road,alt?:Elevations){
  return r.tunnel&&!r.bridge&&r.layer<0&&r.kind==='service'&&r.access==='no'&&r.foot==='no'&&
    r.nodes.length===2&&r.points.length===2&&(!alt||(alt.get(r.nodes[0])===0&&alt.get(r.nodes[1])===0))
}

// A service tunnel nobody may enter passes under other ground. Its ramp must
// not pull a walker down through the park above it.
export function sealedTunnel(r:Road,alt?:Elevations){
  return basement(r)||closedServiceTunnel(r,alt)||r.tunnel&&!r.bridge&&r.layer<0&&r.kind==='service'&&r.access==='no'&&
    !['yes','designated','permissive'].includes(r.foot??'')
}

export function roadAt(d:Pick<District,'roads'>,x:number,z:number){
  let nearest:{road:Road;distance:number;index:number;t:number;heading:number}|undefined
  for(const road of d.roads){
    if(closedServiceTunnel(road))continue
    for(let i=1;i<road.points.length;i++){
      const a=road.points[i-1],b=road.points[i]
      const p=projectToSegment(x,z,a,b)
      if(!nearest || p.distance<nearest.distance)
        nearest={road,distance:p.distance,index:i,t:p.t,heading:Math.atan2(b[0]-a[0],b[1]-a[1])}
    }
  }
  return nearest
}
export type Ground={kind:'road'|'land'|'sea';y:number;road?:Road}
export function surface(d:Pick<District,'roads'|'water'|'land'>&Partial<Pick<District,'parks'>>,alt:Elevations,x:number,z:number,y:number):Ground{
  let ground:Ground|undefined,score=Infinity,under:Ground|undefined
  for(const road of d.roads){
    if(sealedTunnel(road,alt))continue
    const half=road.width/2
    for(let i=1;i<road.points.length;i++){
      const a=road.points[i-1],b=road.points[i]
      if(Math.min(a[0],b[0])>x+half || Math.max(a[0],b[0])<x-half ||
         Math.min(a[1],b[1])>z+half || Math.max(a[1],b[1])<z-half)continue
      const p=projectToSegment(x,z,a,b)
      if(p.distance>half)continue
      const h=mix(alt.get(road.nodes[i-1])??0,alt.get(road.nodes[i])??0,p.t)
      const delta=Math.abs(h-y)
      // Whoever is above a deck comes down on it, not on the street beneath it.
      if(h>.5&&h<y-1.2&&(!under||h>under.y))under={kind:'road',y:h,road}
      if(delta>=1.25)continue
      let lateral=p.distance,penalty=0
      if(!isMarineRoad(road)){
        // Match leftLane() on either side. Include perpendicular points at
        // a shared node, but not the whole round cap of a clamped segment.
        const along=(x-p.x)*(b[0]-a[0])+(z-p.z)*(b[1]-a[1])
        if(Math.abs(along)<1e-7&&(!road.oneway||road.width>=4.6)){
          const lane=laneOffset(road)
          lateral=Math.min(lateral,Math.abs(lateral-lane))
        }
        // Keep half of followGround's 14 cm allowance for bends and joins.
        // Even 0.5 m on the maximum 10.5% grade only rises 5.25 cm.
        penalty=Math.max(0,delta-.07)
      }
      const rank=lateral*.025+delta*.0125+penalty
      if(rank<score){score=rank;ground={kind:'road',y:h,road}}
    }
  }
  if(ground)return ground
  if(under)return under
  const low=y>-9?cutting(trenches(d.roads,alt),x,z):undefined
  if(low)return {kind:'road',y:low.y,road:low.road}
  // The gap between the four one-way ribbons is part of the junction.
  // It does not add a new road or an extra navigable edge.
  if(Math.abs(y)<1.25&&onSunJunction(x,z)&&sunJunction(d.roads,alt))return {kind:'road',y:0}
  const deck=xianDeck(x,z)??plazaDeck(x,z)??coastSurface(x,z)??guiaGround(x,z)??lisboaApron(x,z)
  if(deck!==undefined)return {kind:'land',y:deck}
  const hill=hillHeight(x,z)
  // Steps and terraces of ours on a hill carry whoever is not far below them.
  if(hill>0){const laid=arcadeFloor(x,z);return {kind:'land',y:laid!==undefined&&laid>hill-.3&&laid<y+1.2?laid:hill}}
  if(inBasin(x,z))return {kind:'sea',y:-.18}
  // The mapped shoreline is older than the gardens laid out on newer ground
  // beyond it. Lawn that is drawn must also carry a car.
  const dry=d.land.some(p=>contains(x,z,p.points))||!!d.parks?.some(p=>contains(x,z,p.points))
  const pond=d.water.some(p=>contains(x,z,p.points))
  if(dry&&inPool(x,z)&&hillHeight(x,z)===0)return {kind:'sea',y:-.05}
  // Paving of ours over a mapped pond, as on top of the Monte Fort, keeps shoes dry.
  if(dry&&(!pond||arcadeFloor(x,z)!==undefined))return {kind:'land',y:0}
  // Water inside the land is drawn level with its banks, the open sea below its quays.
  if(dry)return {kind:'sea',y:-.05}
  return {kind:'sea',y:-1.5}
}

interface KernelAPI {
  memory:WebAssembly.Memory;input_buffer():number;output_buffer():number
  ribbon(p:number,count:number,left:number,right:number,out:number,cap:number):number
}
export async function makeKernel(source:BufferSource):Promise<KernelAPI>{
  const {instance}=await WebAssembly.instantiate(source,{})
  return instance.exports as unknown as KernelAPI
}
export function ribbonData(w:KernelAPI,r:Road,heights:Elevations,left:number,right:number){
  if(closedServiceTunnel(r,heights))return new Float32Array(0)
  const n=r.points.length
  if(n>8192)throw Error('Road exceeds WebAssembly capacity')
  const p=w.input_buffer(),out=w.output_buffer()
  const f=new Float32Array(w.memory.buffer,p,n*3)
  let used=0
  for(let i=0;i<n;i++){
    const [x,z]=r.points[i]
    if(used && Math.hypot(f[used*3-3]-x,f[used*3-1]-z)<.002)continue
    f[used*3]=x; f[used*3+1]=heights.get(r.nodes[i])??0; f[used*3+2]=z
    used++
  }
  if(used<2)return new Float32Array(0)
  const count=w.ribbon(p,used,left,right,out,n*7)
  if(count<0)throw Error('Rejected strip '+r.id+' ('+count+')')
  return new Float32Array(w.memory.buffer,out,count*7).slice()
}
export type RoadKernel=Awaited<ReturnType<typeof makeKernel>>
