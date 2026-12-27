/** Avenida 24 de Junho, island w1065579453. © OpenStreetMap contributors,
 * ODbL 1.0. See design/roma/cidade-refuge.md for the survey and road cuts. */
import {Float32BufferAttribute,Mesh,ShapeUtils,Vector2,type MeshStandardMaterial} from 'three'
import type {Props} from '../render/geometry.ts'
import {distance,mix,type District,type Point,type Road} from '../world/types.ts'
import {Form,type V} from './furnish-form.ts'
import {walkLine} from './sun-stop.ts'

type Site=Pick<District,'roads'|'paths'|'crossings'>
type Stations=[number,number,number][]
type Opening={node:number;centre:Point;axis:Point;width:number}
const boundary:Point[]=[
  [-481.79,-235.06],[-479.39,-237.35],[-474.54,-238.42],[-469.41,-237.13],[-464.06,-232.48],
  [-462.21,-228.69],[-461.24,-200.41],[-468.43,-200.51],[-468.67,-219.73],[-469.65,-223.16],
  [-471.57,-227.65],[-474.83,-231.33],[-476.87,-232.95],
]
const slip=770718157,avenue=1476224885,tail=819799018
const streets:[number,number,Stations][]=[
  [slip,3,[
    [13546023057,-470.86,-216.61],[7042832217,-471.21,-218.65],[13546023054,-471.91,-220.62],
    [1942291770,-473.16,-222.72],[13546023055,-474.25,-224.06],[13546023053,-475.81,-225.44],
    [7042832216,-477.59,-226.54],[3761482571,-479.53,-227.32],[1942291774,-481.57,-227.78],
    [13546023056,-483.56,-227.88],
  ]],
  [avenue,4,[
    [5241286718,-448.5,-268.82],[14051519321,-450.05,-266.71],[14051519318,-451.39,-264.02],
    [14051519319,-452.3,-260.92],[14051519320,-452.89,-258.03],[14051519317,-453.11,-254.93],
    [2168717123,-453.36,-236.17],[3761482572,-453.68,-226.5],[9507691651,-453.65,-220.3],
  ]],
  [tail,3,[
    [1942406521,-469.81,23.79],[4116150444,-469.91,-0.99],[4116150446,-469.98,-15.83],
    [6697476429,-470.07,-35.82],[3283791961,-470.21,-68.14],[9507691650,-470.52,-138.43],
    [13546023057,-470.86,-216.61],
  ]],
  [206824223,2,[
    [5241286718,-448.5,-268.82],[14051519324,-451.65,-267.06],[14051519322,-454.31,-265.14],
    [14051519323,-456.99,-263.04],[1942291782,-471.38,-251.65],[9505158918,-477.91,-246.76],
    [518471408,-480.36,-245.48],[9505158917,-485.16,-242.99],[518469818,-492.91,-240.41],
    [5430606895,-500.99,-239.11],[5430606897,-506.5,-239.17],
  ]],
]
const joint:[number,number,number]=[4071460759,-468.6,-226.3]
const paths:[number,Stations,number?][]=[
  [709204020,[[4071460761,-482.85,-249.54],[9505105695,-481.63,-247.54],[518471408,-480.36,-245.48],joint]],
  [709204021,[joint,[3761482572,-453.68,-226.5]],avenue],
  [709204022,[joint,[1942291770,-473.16,-222.72]],slip],
]
const stations=(r:Road,s:Stations)=>!r.tunnel&&!r.bridge&&r.layer===0&&r.nodes.length===s.length&&
  r.points.length===s.length&&s.every(([id,x,z],i)=>r.nodes[i]===id&&r.points[i]?.[0]===x&&r.points[i][1]===z)
function levelStrip(r:Road,f:Float32Array){
  if(f.length!==7*r.points.length||!f.every(Number.isFinite))return false
  for(let i=0;i<r.points.length;i++){
    const k=i*7,[x,z]=r.points[i]
    if(f[k+1]||f[k+4]||Math.abs(f[k]+f[k+3]-2*x)>.0002||Math.abs(f[k+2]+f[k+5]-2*z)>.0002)return false
    for(const j of [i-1,i])if(j>=0&&j+1<r.points.length){
      const a=r.points[j],b=r.points[j+1]
      const size=((f[k+5]-f[k+2])*(b[0]-a[0])-(f[k+3]-f[k])*(b[1]-a[1]))/distance(a,b)
      if(Math.abs(size-r.width)>.0008)return false
    }
  }
  return true
}
function meet(a:Point,b:Point,c:Point,d:Point):Point|undefined{
  const x=d[0]-c[0],z=d[1]-c[1]
  const t=((c[0]-a[0])*z-(c[1]-a[1])*x)/((b[0]-a[0])*z-(b[1]-a[1])*x)
  if(t>=0&&t<=1)return [mix(a[0],b[0],t),mix(a[1],b[1],t)]
}
// Only two strips enter the island. Carry their actual mitred sides back
// to the source boundary. The tiny wedge between the ends of the two
// roads is still a drivable seam, so span it on the pavement side.
function outline(turn:Float32Array,straight:Float32Array){
  const corner=(p:Float32Array,i:number):Point=>{
    const k=7*i
    return [mix(p[k],p[k+3],1.0025),mix(p[k+2],p[k+5],1.0025)]
  }
  const arc=Array.from({length:7},(_,i)=>corner(turn,i))
  const start=corner(straight,5),end=corner(straight,6)
  const south=meet(boundary[6],boundary[7],start,end),west=meet(boundary[10],boundary[11],arc[5],arc[6])
  if(!south||!west)return
  return [...boundary.slice(0,7),south,end,...arc.slice(0,6),west,boundary[11],boundary[12]]
}

function stone(points:Point[],walk:MeshStandardMaterial){
  const f=new Form(),n=points.length
  // A flush limestone course around the original edge. The infill is at
  // the ordinary land level; Avenue's path and road stay above this skin.
  const normal=points.map((a,i):Point=>{
    const b=points[(i+1)%n],d=distance(a,b)
    return [(a[1]-b[1])/d,(b[0]-a[0])/d]
  })
  const inset=points.map(([x,z],i):Point=>{
    const [u,v]=normal[i],[a,b]=normal[(i+n-1)%n],k=.182/(1+a*u+b*v)
    return [x+(a+u)*k,z+(b+v)*k]
  })
  // Pull in one millimetre before Float32 conversion. Otherwise the
  // rounded outer corners can lie just outside the source way.
  const rim=points.map(([x,z],i):Point=>[mix(x,inset[i][0],.001/.182),mix(z,inset[i][1],.001/.182)])
  const y=-.024
  const vertices=inset.map(([x,z])=>f.vertex([x,y,z],0xfff5e6))
  for(const [a,b,c] of ShapeUtils.triangulateShape(inset.map(p=>new Vector2(...p)),[]))
    f.tri(vertices[c],vertices[b],vertices[a])
  for(let i=0;i<n;i++){
    const j=(i+1)%n,len=distance(points[i],points[j]),count=Math.max(1,Math.round(len/1.03))
    const at=(a:Point[],t:number):V=>[mix(a[i][0],a[j][0],t),y,mix(a[i][1],a[j][1],t)]
    for(let k=0;k<count;k++){
      const a=k/count,b=(k+1)/count,l=b-.016/len
      f.quad(at(rim,a),at(inset,a),at(inset,l),at(rim,l),(i+k)%2?0xd4cbbe:0xe3d9ca)
      f.quad(at(rim,l),at(inset,l),at(inset,b),at(rim,b),0x978e81)
    }
  }
  const g=f.geometry(),p=g.attributes.position,uv=[]
  for(let i=0;i<p.count;i++)uv.push(p.getX(i)/1.66,-p.getZ(i)/1.66)
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  const m=walk.clone()
  m.vertexColors=true;m.polygonOffset=true;m.polygonOffsetUnits=-1
  const mesh=new Mesh(g,m)
  mesh.receiveShadow=true;mesh.name='城市日大馬路 · 分流安全島'
  mesh.onBeforeRender=()=>{m.roughness=walk.roughness;m.color.copy(walk.color)}
  return mesh
}

// Intersect both long ribbon edges with the two outside corners of each
// painted bar. A length centred on the OSM node protrudes on the bend.
function limits(c:Opening,s:Float32Array,side:number){
  const {centre:[x,z],axis:[u,v]}=c
  let start=-Infinity,end=Infinity
  for(const width of [walkLine.edge,walkLine.edge-walkLine.depth]){
    const d=width*side
    const hits:number[]=[]
    for(const j of [0,3])for(let i=7+j;i<s.length;i+=7){
      const ax=s[i-7]-x,az=s[i-5]-z,dx=s[i]-s[i-7],dz=s[i+2]-s[i-5]
      const t=(d+ax*v-az*u)/(dz*u-dx*v)
      if(t>=0&&t<=1)hits.push((ax+dx*t)*u+(az+dz*t)*v)
    }
    if(hits.length!==2)return
    start=Math.max(start,Math.min(...hits));end=Math.min(end,Math.max(...hits))
  }
  if(end-start>9)return [start+.18,end-.18] as Point
}

export function createCidadeRefuge(d:Site,alt:ReadonlyMap<number,number>,flat:ReadonlyMap<Road,Float32Array>,replaced?:number){
  if(!d.paths.some(p=>p.id===709204022))return
  const strips=new Map<number,Float32Array>(),openings=new Map<number,Opening>()
  for(const [id,lanes,rows] of streets){
    const matches=d.roads.filter(r=>r.id===id),r=matches[0]
    if(matches.length!==1||id===replaced||!r.oneway||r.lanes!==lanes||r.widthSource!=='lanes'||
       r.kind!==(lanes===2?'primary':'secondary')||r.width!==(lanes===2?6.95:lanes===3?10.1:13.25)||
       !stations(r,rows)||!r.nodes.every(n=>alt.get(n)===0))return
    const s=flat.get(r)
    if(!s||!levelStrip(r,s))return
    strips.set(id,s)
  }
  // A fresh connector or temporary detour can invalidate the two-road
  // subtraction even when every surveyed point is unchanged. Only those
  // two ribbons meet this metre-rounded box in the reference snapshot.
  for(const [r,s] of flat){
    if(r.id===slip||r.id===tail)continue
    for(let i=7;i<s.length;i+=7){
      if(Math.max(s[i-7],s[i-4],s[i],s[i+3])< -482||Math.min(s[i-7],s[i-4],s[i],s[i+3])> -461||
         Math.max(s[i-5],s[i-2],s[i+2],s[i+5])< -239||Math.min(s[i-5],s[i-2],s[i+2],s[i+5])> -200)continue
      return
    }
  }
  const bars:[number,number,number,number][]=[]
  for(const [id,rows,way] of paths){
    const matches=d.paths.filter(p=>p.id===id),p=matches[0]
    if(matches.length!==1||p.kind!=='footway'||p.width!==2.4||p.widthSource!=='estimated'||p.oneway||p.foot||p.access||
       !stations(p,rows)||p.nodes.some(n=>(alt.get(n)??0)!==0))return
    if(!way)continue
    const [node,x,z]=rows[1],markers=d.crossings.filter(m=>m.id===node),m=markers[0]
    if(markers.length!==1||m.p[0]!==x||m.p[1]!==z||(m.crossing!==undefined&&m.crossing!=='traffic_signals'))return
    const length=distance(p.points[0],p.points[1]),u=(x-joint[1])/length,v=(z-joint[2])/length
    const slot:Opening={node,centre:[x,z],axis:[u,v],width:walkLine.edge*2}
    openings.set(way,slot)
    for(const sign of [-1,1]){
      const ends=limits(slot,strips.get(way)!,sign)
      if(!ends)return
      const l=(ends[0]+ends[1])*.5,s=sign*walkLine.halfSpacing
      bars.push([x+l*u-s*v,z+l*v+s*u,ends[1]-ends[0],Math.atan2(-v,u)])
    }
  }
  const points=outline(strips.get(slip)!,strips.get(tail)!)
  if(!points)return
  return {
    opening:(r:Road)=>openings.get(r.id),
    mesh:(walk:MeshStandardMaterial)=>stone(points,walk),
    paint(props:Pick<Props,'stripe'>){
      for(const [x,z,w,yaw] of bars)props.stripe(x,.003,z,w,walkLine.depth,0xebece2,yaw)
    },
  }
}
