/** Four Macao–Taipa crossings, © OpenStreetMap contributors (ODbL 1.0).
 * Modelled Y in local metres. See design/straits.md for survey control, heights
 * and differences between a navigation clearance and the finished road. */
import {clamp,distance,mix,type Point,type Road} from './types.ts'

export const crossings={
  carvalho:{main:[22988070],bikes:[],lower:[],links:[]},
  amizade:{main:[241886409,317670569],bikes:[],lower:[],links:[]},
  saiVan:{main:[138279939,698529420,164166938,46510094],bikes:[983838949,983838954],
    lower:[404512917,404563703],links:[138279940,404512916]},
  macau:{main:[1319410181,1319410182,851359758,635696593,1319410178,1319920280,1319410180],
    bikes:[635696635,635696636],lower:[],links:[867611259,867611257]},
} as const
export type Crossing=keyof typeof crossings
type Role='main'|'bikes'|'lower'|'links'
const ways=new Map<number,{bridge:Crossing;role:Role}>()
for(const bridge of Object.keys(crossings) as Crossing[]){
  for(const role of ['main','bikes','lower','links'] as const){
    for(const id of crossings[bridge][role])ways.set(id,{bridge,role})
  }
}
export function isMarineRoad(road:Road){return road.bridge&&ways.has(road.id)}
export function marinePart(road:Road){return road.bridge?ways.get(road.id):undefined}

/** Densify only the targeted OSM ways, preserving all original horizontal
 * geometry and graph junctions. A negative key partitions way/segment/sample,
 * independent of worker load order. OSM's original node ids are positive. */
export function refineMarineRoads(roads:Road[]):Road[]{
  return roads.map(r=>{
    if(!isMarineRoad(r)||r.nodes.length<2||r.nodes.some(n=>n<0))return r
    const points:Point[]=[r.points[0]],nodes=[r.nodes[0]]
    for(let i=1;i<r.nodes.length;i++){
      const a=r.points[i-1],b=r.points[i],n=Math.ceil(distance(a,b)/16)
      if(i>128||n>512)throw new RangeError('Bridge resampling domain exceeded for '+r.id)
      for(let j=1;j<n;j++){
        const id=-(r.id*65536+(i-1)*512+j)
        nodes.push(id);points.push([mix(a[0],b[0],j/n),mix(a[1],b[1],j/n)])
      }
      nodes.push(r.nodes[i]);points.push(b)
    }
    // Measured overall width 9.2 m includes two pedestrian walks, not asphalt.
    return r.id===22988070?{...r,nodes,points,lanes:2,width:6.8}:{...r,nodes,points}
  })
}


/** The source abutment way has one lane despite two-way traffic. Continue
 * the modelled deck cross section only between the two known junctions.
 * Keep every access tag, graph node and original horizontal coordinate. */
export function refineAmaralApproach(roads:Road[]):Road[]{
  const id=1463993665,r=roads.find(b=>b.id===id)
  if(!r||r.lanes!==1||r.width!==3.8||r.widthSource!=='lanes'||r.oneway||r.kind!=='secondary'
    ||r.layer||r.tunnel||r.bridge||r.nodes.length!==2||r.points.length!==2
    ||r.nodes[0]!==8527090224||r.nodes[1]!==594810780||r.points[0][0]!==-930.64||r.points[0][1]!==-72.62
    ||r.points[1][0]!==-922.2||r.points[1][1]!==-121)return roads
  const span=roads.find(b=>b.id===22988070),west=roads.find(b=>b.id===173871927),east=roads.find(b=>b.id===183958886)
  if(!span?.bridge||span.width!==6.8||span.lanes!==2||span.oneway||span.nodes.at(-1)!==r.nodes[0]
    ||west?.nodes[0]!==r.nodes[1]||east?.nodes.at(-1)!==r.nodes[1]
    ||![east,west].every(b=>b.oneway&&b.lanes===2&&b.width===6.95&&!b.bridge&&!b.layer&&!b.tunnel&&b.access==='no'))return roads
  return roads.map(b=>b===r?{...r,width:6.8,lanes:2}:b)
}

// Station Z increases towards Taipa. One monotone cubic per interval avoids
// a sharp kink at either crest and any overshoot between the height controls.
function curve(keys:Point[]){
  const slopes=keys.slice(1).map(([z,y],i)=>(y-keys[i][1])/(z-keys[i][0]))
  const tangents=keys.map((_,i)=>{
    const a=slopes[i-1],b=slopes[i]
    return a*b>0?2*a*b/(a+b):0
  })
  return (z:number)=>{
    if(z<=keys[0][0])return keys[0][1]
    for(let i=1;i<keys.length;i++){
      const [end,b]=keys[i]
      if(z>end)continue
      const [start,a]=keys[i-1],length=end-start,u=(z-start)/length,v=1-u
      return mix(a,b,u*u*(3-2*u))+length*u*v*(v*tangents[i-1]-u*tangents[i])
    }
    return keys[keys.length-1][1]
  }
}
// Measured from the channel axis along the original 22988070 chord.
// The published longitudinal section is in metres, not projected Z.
// See design/roma/carvalho-profile.md for controls, datum and estimated joins.
export const carvalhoAxis={
  z:686,dz:.98380834,north:-72.62,south:2323.77,opening:73,bay:25,bays:22,approach:18,
} as const
function carvalhoHeight(z:number){
  const a=carvalhoAxis,s=(z-a.z)/a.dz,metres=Math.abs(s)
  const end=a.opening/2+a.bay*a.bays
  const k=.0002890173,half=89,grade=2*k*half
  const crest=(m:number)=>m<half?33.3-k*m*m:33.3-k*half*half-grade*(m-half)
  if(metres<=end)return crest(metres)
  // The two approaches differ in length. Match the main slope and both
  // existing level street junctions without moving their horizontal stations.
  if(s<0){
    const length=(a.z-a.north)/a.dz-end,u=clamp((z-a.north)/(a.dz*length),0,1)
    return u*u*(crest(end)*(3-2*u)-grade*length*(1-u))
  }
  const easing=4*a.approach,t=Math.min(metres-end,easing)
  const level=crest(end)-grade*t*(1-t/(2*easing))
  const u=clamp((a.south-z)/(a.south-2030),0,1)
  return level*u*u*(3-2*u)
}
const levels={
  carvalho:carvalhoHeight,
  amizade:curve([[-509,15.6],[-305,13.9],[-110,18.3],[211,33.9],[349,35.3],[490,33.9],
    [841,16.5],[950,17.5],[1262,34.5],[1336,35.3],[1410,34.5],[1810,13.4],[2230,7.4],[2629,5.2]]),
  saiVan:curve([[-32,0],[94,6.9],[242,12.6],[539,25.42],[648,34.61],[735,37.4],[825,36.05],
    [1190,19.2],[1450,12],[1700,8.4],[1926,0]]),
  macau:curve([[-80,0],[170,9.4],[410,12.2],[584,16.75],[904,27.8],[1070,32.4],
    [1378,35.5],[1690,35.15],[2010,35.5],[2310,32.4],[2500,23.3],[2695,14.6],[2803,10.4],[2940,0]]),
}
// At the bend by Barra, equal Z does not represent the same station on
// parallel lanes. Project offsets along the local tangent of the midpoint
// between the two original carriageways, tapering onto the straight section.
const bend=curve([[-55,-2470],[-20,-2451.8],[0,-2441.48],[20,-2430.93],[40,-2417.82],[60,-2401.36],
  [80,-2380.33],[96,-2363.08],[110,-2350.23],[130,-2336.7],[160,-2324.22],[180,-2319.61],[230,-2316.33]])
/** East-west place of the middle of the Sai Van ramp, between its two carriageways. */
export const saiVanMiddle=(z:number)=>bend(z)
function station(x:number,z:number){
  if(z>=224||z<=-32)return z
  const descent=(bend(z+4)-bend(z-4))/8
  const blend=clamp(Math.min((z+32)/29,(224-z)/72),0,1)
  return z+blend*(x-bend(z))*descent/(1+descent*descent)
}
// At the Taipa fork the parallel terminal ramp (1319771599) still
// occupies the same footprint for 25 m at Y 10.4. Descend after separation.
const southSlip=curve([[2695,14.6],[2803,10.4],[2835,10.4],[2980,5.3],[3089,0]])
const bikeSlip=curve([[2695,14.6],[2803,10.4],[3004,10.4]])
const northFriend=curve([[-460.7,5.2],[-304,10.1],[-110,18.3],[211,33.9]])
function merge(r:Road,i:number,a:number,start:number,join:number,through:(z:number)=>number){
  let total=0,here=0
  for(let j=1;j<r.points.length;j++){
    total+=distance(r.points[j-1],r.points[j])
    if(j===i)here=total
  }
  const z=r.points[i][1],atEnd=through(r.points.at(-1)![1])
  const g=clamp((z-start)/(join-start),0,1)
  return mix(mix(a,atEnd,here/(total||1)),through(z),g*g*(3-2*g))
}
function peel(r:Road,z:number,join:number,through:(z:number)=>number){
  const end=r.points.at(-1)![1]
  return z>=join?through(z):mix(10.4,through(join),(z-end)/(join-end))
}
export function marineHeight(r:Road,index:number,defaultDeck:number){
  const part=marinePart(r)
  if(!part)return defaultDeck
  const z=r.points[index][1]
  if(part.role==='links'){
    // These short elevated merges share the original junction id with the
    // upper road. Keep the original altitude at the opposite (city) end.
    if(r.id===138279940)return merge(r,index,0,350,429,levels.saiVan)
    // The slip roads initially overlap the through lane. Diverging before
    // their footprints separate can put a vehicle on the wrong deck.
    if(r.id===404512916)return peel(r,z,497,levels.saiVan)
    if(r.id===867611259)return merge(r,index,10.4,429,514,levels.macau)
    return peel(r,z,866,levels.macau)
  }
  if(part.bridge==='saiVan'){
    const upper=levels.saiVan(station(r.points[index][0],z))
    return part.role==='lower'?Math.max(0,upper-7.15):upper
  }
  if(part.bridge==='macau'&&z>2695){
    if(part.role==='bikes')return bikeSlip(z)
    if(r.id===1319410178||r.id===1319920280||r.id===851359758)return southSlip(z)
  }
  if(r.id===317670569&&z< -110)return northFriend(z)
  return levels[part.bridge](z)
}
