import {isStation} from '../world/stations.ts'
import {BufferAttribute,BufferGeometry,Color,DoubleSide,Mesh,MeshStandardMaterial} from 'three'
import {distance,mix,type Building,type Point,type Road} from '../world/types.ts'
import {marinePart,saiVanMiddle} from '../world/marine-roads.ts'
import type {Elevations} from '../world/street.ts'
import type {Obstacle} from '../sim/physics.ts'

/** Below this a ramp stands on solid ground between two walls. */
const filled=2.2
/** Lowest carriageway that needs a parapet. */
const raised=.35
const slab=.62,parapet=.78,thick=.24,guard=1.04
const concrete=0xaaa69c,lip=0xc9c5ba,under=0x85827b,steel=0x9ba5aa,paint=0xe9e5d8
type Seg={r:Road;a:Point;b:Point;y0:number;y1:number}
export type ParapetRun={road:Road;side:-1|1;a:Point;b:Point;y0:number;y1:number}

/** The harbour bridges have bodies of their own, with rails on the main spans.
 * Their slip roads and the stretches where those join were left open. */
export function openMarine(r:Road,z:number){
  const part=marinePart(r)
  if(!part)return true
  return part.role==='links'||part.role==='main'&&(part.bridge==='saiVan'?z>355&&z<555:part.bridge==='macau'&&z>420&&z<930)
}
/** The two halves of the Sai Van ramp climb apart, with open ground between them. */
export function rampGap(r:Road,z:number){
  const part=marinePart(r)
  return !!part&&part.bridge==='saiVan'&&part.role!=='lower'&&z>-40&&z<140
}
/** Every other carriageway near a point, looked up by tiles. */
class Near{
  private readonly cells=new Map<string,Seg[]>()
  constructor(roads:readonly Road[],alt:Elevations){
    for(const r of roads)if(!r.tunnel)for(let i=1;i<r.points.length;i++){
      const a=r.points[i-1]!,b=r.points[i]!,s={r,a,b,y0:alt.get(r.nodes[i-1]!)??0,y1:alt.get(r.nodes[i]!)??0},m=r.width/2+3
      for(let x=Math.floor((Math.min(a[0],b[0])-m)/32);x<=Math.floor((Math.max(a[0],b[0])+m)/32);x++)
        for(let z=Math.floor((Math.min(a[1],b[1])-m)/32);z<=Math.floor((Math.max(a[1],b[1])+m)/32);z++){
          const k=x+','+z,list=this.cells.get(k);if(list)list.push(s);else this.cells.set(k,[s])
        }
    }
  }
  /** Whether asphalt other than `own` covers a place at a height between two limits. */
  covers(x:number,z:number,lo:number,hi:number,more:number,own?:Road){
    for(const {r,a,b,y0,y1} of this.cells.get(Math.floor(x/32)+','+Math.floor(z/32))??[]){
      if(r===own)continue
      const dx=b[0]-a[0],dz=b[1]-a[1],l2=dx*dx+dz*dz
      if(l2<1e-4)continue
      const t=((x-a[0])*dx+(z-a[1])*dz)/l2,y=mix(y0,y1,t),past=.3/Math.sqrt(l2)
      // Two ways that follow each other do not cover each other's edges.
      if(t<-past||t>1+past)continue
      if(y>=lo&&y<=hi&&Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)<r.width/2+more)return true
    }
    return false
  }
}
function within(p:readonly Point[],x:number,z:number){
  let c=false
  for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,b]=p[i]!,[e,f]=p[j]!;if((b>z)!==(f>z)&&x<(e-a)*(z-b)/(f-b)+a)c=!c}
  return c
}
/** Sideways step at each node of a way, lengthened so that the pieces of a bend meet. */
function mitres(p:readonly Point[]):Point[]{
  const n=p.slice(1).map((b,i):Point=>{const a=p[i]!,l=distance(a,b)||1;return [-(b[1]-a[1])/l,(b[0]-a[0])/l]})
  return p.map((_,i)=>{
    const a=n[Math.max(0,i-1)]!,b=n[Math.min(n.length-1,i)]!,k=1/Math.max(.35,1+a[0]*b[0]+a[1]*b[1])
    return [(a[0]+b[0])*k,(a[1]+b[1])*k]
  })
}
/** The open edges of raised roads: everywhere but at street level and where
 * another carriageway joins at the same height. */
export function parapetRuns(roads:readonly Road[],alt:Elevations,skip:(r:Road)=>boolean=()=>false,near=new Near(roads,alt),sea?:(x:number,z:number)=>boolean){
  const out:ParapetRun[]=[]
  for(const r of roads){
    if(r.tunnel||skip(r)||r.points.length<2)continue
    const step=mitres(r.points)
    for(let i=1;i<r.points.length;i++){
      const a=r.points[i-1]!,b=r.points[i]!,len=distance(a,b),y0=alt.get(r.nodes[i-1]!)??0,y1=alt.get(r.nodes[i]!)??0
      const wet=!!sea&&r.bridge&&r.kind!=='service'
      // A causeway at the level of the land is open water on both sides.
      if(len<.05||Math.max(y0,y1)<=raised&&!wet)continue
      const n=Math.max(1,Math.ceil(len/1.5))
      for(const side of [-1,1] as const){
        const e=side*r.width/2,A:Point=[a[0]+step[i-1]![0]*e,a[1]+step[i-1]![1]*e],B:Point=[b[0]+step[i]![0]*e,b[1]+step[i]![1]*e]
        const at=(t:number):Point=>[mix(A[0],B[0],t),mix(A[1],B[1],t)]
        let from=-1
        const end=(k:number)=>{
          if(from>=0&&(k-from)*len/n>.3)out.push({road:r,side,a:at(from/n),b:at(k/n),y0:mix(y0,y1,from/n),y1:mix(y0,y1,k/n)})
          from=-1
        }
        for(let k=0;k<n;k++){
          const t=(k+.5)/n,y=mix(y0,y1,t),[x,z]=at(t),mid=mix(a[0],b[0],t),gap=rampGap(r,z)&&Math.abs(x-saiVanMiddle(z))<Math.abs(mid-saiVanMiddle(z))
          if(y<=raised&&!(wet&&sea!(x+step[i]![0]*side*2,z+step[i]![1]*side*2))||!gap&&!openMarine(r,z)||near.covers(x,z,y-1.1,y+1.1,.12,r))end(k)
          else if(from<0)from=k
        }
        end(n)
      }
    }
  }
  return out
}
class Skin{
  readonly at:number[]=[];readonly tint:number[]=[];readonly index:number[]=[]
  private readonly c=new Color()
  quad(p:number[][],ink:number,gain=1){
    const n=this.at.length/3;this.c.setHex(ink).multiplyScalar(gain)
    for(const q of p){this.at.push(q[0]!,q[1]!,q[2]!);this.tint.push(this.c.r,this.c.g,this.c.b)}
    this.index.push(n,n+1,n+2,n,n+2,n+3)
  }
  geometry(){
    const g=new BufferGeometry()
    g.setAttribute('position',new BufferAttribute(new Float32Array(this.at),3));g.setAttribute('color',new BufferAttribute(new Float32Array(this.tint),3))
    g.setIndex(this.index)
    // Each face has corners of its own, so the edges stay crisp.
    g.computeVertexNormals();return g
  }
}
/** Parapets, edges, underside, abutments and piers for every raised road that
 * has no body of its own. Without them a flyover is a sheet of asphalt in the air. */
export function createViaducts(roads:readonly Road[],alt:Elevations,skip:(r:Road)=>boolean=()=>false,buildings:readonly Building[]=[],sea?:(x:number,z:number)=>boolean){
  const near=new Near(roads,alt),halls=buildings.filter(b=>b.lifted&&!isStation(b.id)),skin=new Skin(),obstacles:Obstacle[]=[]
  for(const {road,side,a,b,y0,y1} of parapetRuns(roads,alt,skip,near,sea)){
    const len=distance(a,b),u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
    const spot=(t:number,out:number,h:number)=>[mix(a[0],b[0],t)-v*side*out,mix(y0,y1,t)+h,mix(a[1],b[1],t)+u*side*out]
    const strip=(p:number,q:number,o0:number,h0:number,o1:number,h1:number,ink:number,gain=1)=>skin.quad([spot(p,o0,h0),spot(q,o0,h0),spot(q,o1,h1),spot(p,o1,h1)],ink,gain)
    strip(0,1,0,-.02,.05,parapet,concrete);strip(0,1,.05,parapet,thick,parapet,lip);strip(0,1,thick,parapet,thick,-.1,concrete,.94)
    strip(0,1,thick,-.1,thick+.07,-.1,lip);strip(0,1,-.28,.018,-.16,.018,paint)
    // The face of the deck: to its underside, or to the ground beside a ramp.
    const cut=(filled-y0)/(y1-y0||1e-9),parts=cut>0&&cut<1?[0,cut,1]:[0,1]
    const gap=rampGap(road,a[1])
    if(!marinePart(road)||gap)for(let i=1;i<parts.length;i++){
      const p=parts[i-1]!,q=parts[i]!,solid=gap||mix(y0,y1,(p+q)/2)<filled,o=thick+.07
      const foot=(t:number)=>{const s=spot(t,o,0);s[1]=solid?sea&&road.bridge?-1.6:-.05:s[1]!-slab;return s}
      skin.quad([spot(p,o,-.1),spot(q,o,-.1),foot(q),foot(p)],concrete,solid?.86:.8)
    }
    // A steel hand rail on short posts.
    strip(0,1,.1,1.02,.2,1.02,steel);strip(0,1,.1,.95,.1,1.02,steel,.8);strip(0,1,.2,.95,.2,1.02,steel,.8)
    const posts=Math.max(1,Math.round(len/2.6))
    for(let i=0;i<posts;i++){
      const t=(i+.5)/posts,w=.03/len
      strip(t-w,t+w,.11,parapet,.11,.96,steel,.75);strip(t-w,t+w,.19,parapet,.19,.96,steel,.75)
    }
    const n=Math.max(1,Math.ceil(Math.abs(y1-y0)/.42)),yaw=Math.atan2(u,v)
    for(let i=0;i<n;i++){
      const [x,y,z]=spot((i+.5)/n,thick/2+.02,0) as [number,number,number],drop=Math.abs(y1-y0)/(2*n)
      obstacles.push({x,z,yaw,width:thick,depth:len/n+.04,base:y-drop-.1,height:guard+2*drop+.1,rail:true,vault:true})
      // The flank of a ramp is solid down to the street.
      if((gap||!marinePart(road)&&y<filled)&&y-drop-.1>.1)obstacles.push({x,z,yaw,width:thick,depth:len/n+.04,base:sea&&road.bridge?-1.6:-.1,height:y-drop-.1+(sea&&road.bridge?1.6:.1)})
    }
  }
  for(const r of roads){
    if(r.tunnel||skip(r)||marinePart(r)||r.points.length<2)continue
    const step=mitres(r.points),half=r.width/2+.3
    // Where along the way the next pier is due.
    let along=0,due=12
    for(let i=1;i<r.points.length;i++){
      const a=r.points[i-1]!,b=r.points[i]!,len=distance(a,b),y0=alt.get(r.nodes[i-1]!)??0,y1=alt.get(r.nodes[i]!)??0
      if(len<.05)continue
      along+=len
      if(Math.max(y0,y1)<=filled)continue
      const edge=(t:number,s:number,h:number)=>[mix(a[0]+step[i-1]![0]*s*half,b[0]+step[i]![0]*s*half,t),h,mix(a[1]+step[i-1]![1]*s*half,b[1]+step[i]![1]*s*half,t)]
      const cut=(filled-y0)/(y1-y0||1e-9),p=y0<filled?cut:0,q=y1<filled?cut:1
      skin.quad([edge(p,-1,mix(y0,y1,p)-slab),edge(q,-1,mix(y0,y1,q)-slab),edge(q,1,mix(y0,y1,q)-slab),edge(p,1,mix(y0,y1,p)-slab)],under)
      // The end wall of the ramp, where the open deck begins.
      if(cut>0&&cut<1)skin.quad([edge(cut,-1,-.05),edge(cut,1,-.05),edge(cut,1,filled-.1),edge(cut,-1,filled-.1)],concrete,.78)
      const u=(b[0]-a[0])/len,v=(b[1]-a[1])/len,yaw=Math.atan2(u,v)
      for(due=Math.max(due,along-len);due<along;){
        const t=1-(along-due)/len,y=mix(y0,y1,t),x=mix(a[0],b[0],t),z=mix(a[1],b[1],t)
        // Never in a street below. Look a little further on instead.
        const blocked=y<3.3||[[0,0],[.8,.8],[-.8,.8],[.8,-.8],[-.8,-.8]].some(([i,j])=>near.covers(x+i!,z+j!,-9,y-1.5,.55,r))
        if(blocked){due+=3;continue}
        const top=y-slab,head=Math.min(top-.3,.9),reach=Math.max(.62,r.width*.33)
        const ring=(h:number,w:number,d:number)=>[[-d,-w],[d,-w],[d,w],[-d,w]].map(([d,w])=>[x+u*d!-v*w!,h,z+v*d!+u*w!])
        const rows=[ring(-.05,.62,.58),ring(top-head,.56,.52),ring(top-.28,reach,.6),ring(top,reach,.6)]
        for(let k=1;k<rows.length;k++)for(let e=0;e<4;e++){const f=(e+1)%4;skin.quad([rows[k-1]![e]!,rows[k]![e]!,rows[k]![f]!,rows[k-1]![f]!],concrete,(k===1?.92:.8)*(e%2?.93:1))}
        obstacles.push({x,z,yaw,width:1.24,depth:1.16,height:top})
        due+=24
      }
    }
  }
  // Halls over a street stand on round-shouldered legs, set in from their edge.
  for(const h of halls){
    let turn=0;h.points.forEach((p,i)=>{const q=h.points[(i+1)%h.points.length]!;turn+=p[0]*q[1]-q[0]*p[1]})
    const way=turn>0?1:-1,w=.42
    for(let i=0;i<h.points.length;i++){
      const a=h.points[i]!,b=h.points[(i+1)%h.points.length]!,len=distance(a,b)
      if(len<5)continue
      const u=(b[0]-a[0])/len,v=(b[1]-a[1])/len,count=Math.max(1,Math.round(len/9))
      for(let k=0;k<count;k++){
        const s=(k+.5)/count*len,x=a[0]+u*s-v*way*.9,z=a[1]+v*s+u*way*.9
        if([[0,0],[.5,.5],[-.5,.5],[.5,-.5],[-.5,-.5]].some(([i,j])=>near.covers(x+i!,z+j!,-9,h.base,.7)))continue
        const ring=(y:number,w:number)=>[[-w,-w],[w,-w],[w,w],[-w,w]].map(([d,e])=>[x+u*d!-v*e!,y,z+v*d!+u*e!])
        const rows=[ring(-.05,w),ring(h.base-.7,w),ring(h.base,w*1.5)]
        for(let k=1;k<3;k++)for(let e=0;e<4;e++){const f=(e+1)%4;skin.quad([rows[k-1]![e]!,rows[k]![e]!,rows[k]![f]!,rows[k-1]![f]!],concrete,k===1?.95:.8)}
        obstacles.push({x,z,yaw:Math.atan2(u,v),width:w*2,depth:w*2,height:h.base})
      }
    }
  }
  if(!skin.index.length)return
  const mesh=new Mesh(skin.geometry(),new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.86,metalness:.04}))
  mesh.name='Viaducts · bodies';mesh.castShadow=mesh.receiveShadow=true
  return {mesh,obstacles,/** Where a tree or a lamp would stand in a ramp or grow through a deck. */
    under:(x:number,z:number)=>near.covers(x,z,.05,40,2.2)||halls.some(h=>within(h.points,x,z))}
}
