import {excavate} from '../world/cuts.ts'
import {BufferGeometry,DataTexture,DoubleSide,Float32BufferAttribute,Group,LinearFilter,LinearMipmapLinearFilter,Mesh,
  MeshStandardMaterial,RepeatWrapping,SRGBColorSpace,type Material} from 'three'
import {projectToSegment,type Point,type Road} from '../world/types.ts'
import {walkFloor} from '../world/walks.ts'
import {atOnce} from './steps.ts'

/** The raised pavement beside a street, measured outward from the carriageway:
 * a granite kerb face, a wide stone cap, then pavers that fall gently back to
 * the level of the land behind. The kerb drops at crossings and street corners. */
export const pavement={cap:.34,top:.115,reach:2.3,floor:-.026,drop:.9}
const step=3.6

/** Height over the land at an offset d from the kerb face, for a strip of the given depth. */
export function pavementHeight(d:number,depth:number,raise:number){
  if(d<0||d>depth)return 0
  const top=pavement.top*raise
  if(d<=pavement.cap||depth<pavement.reach)return top
  return top+(pavement.floor-top)*(d-pavement.cap)/(pavement.reach-pavement.cap)
}
type Slice={x:number;z:number;u:number;v:number;s:number;l0:number;l1:number;d0:number;d1:number;k0:number;k1:number}
const live=new Set<PavementEdge>(),cell=(n:number)=>Math.floor(n/8),square=(i:number,j:number)=>(i+32768)*65536+j+32768
/** Height of the raised pavement under a point, or nothing where there is none. */
export function pavementLift(x:number,z:number){
  let best=0
  for(const p of live)best=Math.max(best,p.lift(x,z))
  return best
}

/** How far a strip may reach before another carriageway claims the ground. */
export class Carriageways{
  private grid=new Map<number,[Point,Point,number,Road][]>()
  constructor(roads:Iterable<Road>){
    for(const r of roads)for(let i=1;i<r.points.length;i++){
      const a=r.points[i-1],b=r.points[i],pad=r.width/2+1
      for(let x=cell(Math.min(a[0],b[0])-pad);x<=cell(Math.max(a[0],b[0])+pad);x++)
        for(let z=cell(Math.min(a[1],b[1])-pad);z<=cell(Math.max(a[1],b[1])+pad);z++){
          const key=square(x,z),list=this.grid.get(key)
          if(list)list.push([a,b,r.width/2,r]);else this.grid.set(key,[[a,b,r.width/2,r]])
        }
    }
  }
  /** Whether a wider street, or an earlier one of the same width, also runs here. */
  yields(x:number,z:number,road:Road){
    for(const [a,b,half,r] of this.grid.get(square(cell(x),cell(z)))??[])
      if(r!==road&&(half*2>road.width||half*2===road.width&&r.id<road.id)&&projectToSegment(x,z,a,b).distance<half)return true
    return false
  }
  /** Whether most of a road runs along the edge of a wider one, with nothing between. */
  beside(road:Road){
    let hit=0,all=0
    for(let i=1;i<road.points.length;i++){
      const a=road.points[i-1]!,b=road.points[i]!,l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.01)continue
      const u=(b[0]-a[0])/l,v=(b[1]-a[1])/l,out=road.width/2+.5
      for(let s=1;s<l;s+=3){all++;if([-1,1].some(k=>this.yields(a[0]+s*u-k*out*v,a[1]+s*v+k*out*u,road)))hit++}
    }
    return all>8&&hit/all>.6
  }
  covers(x:number,z:number,except?:Road){
    for(const [a,b,half,r] of this.grid.get(square(cell(x),cell(z)))??[])
      if(r!==except&&projectToSegment(x,z,a,b).distance<half)return true
    return false
  }
}

function random(n:number){
  n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b)
  return ((n^(n>>>16))>>>0)/4294967296
}
/** Speckled granite. Each metre of kerb is one stone with a dark joint at its end. */
function granite(){
  const w=256,h=64,data=new Uint8Array(w*h*4)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*w+x,k=i*4,stone=x>>7,edge=Math.min(x&127,127-(x&127))
    const grit=random(i+771)-.5,blot=random((y>>3)*64+(x>>3)+9001)-.5
    let v=176+(random(stone+51)-.5)*26+grit*34+blot*13
    if(grit>.44)v+=26;else if(grit<-.43)v-=58
    if(edge<2)v*=.42;else if(edge<5)v*=.86
    data[k]=v+3;data[k+1]=v-1;data[k+2]=v-8;data[k+3]=255
  }
  const map=new DataTexture(data,w,h)
  map.name='kerb granite';map.wrapS=map.wrapT=RepeatWrapping;map.colorSpace=SRGBColorSpace
  map.minFilter=LinearMipmapLinearFilter;map.magFilter=LinearFilter;map.generateMipmaps=true;map.anisotropy=8;map.needsUpdate=true
  return map
}
function inside(p:readonly Point[],x:number,z:number){
  let c=false
  for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,b]=p[i]!,[e,f]=p[j]!;if((b>z)!==(f>z)&&x<(e-a)*(z-b)/(f-b)+a)c=!c}
  return c
}
class Quads{
  xyz:number[]=[];uv:number[]=[];index:number[]=[]
  /** turn reverses the winding, so that quads on either side of a street face up. */
  add(points:number[][],uvs:number[][],turn:boolean){
    const n=this.xyz.length/3
    points.forEach((p,i)=>{this.xyz.push(...p);this.uv.push(...uvs[i])})
    if(turn)this.index.push(n,n+2,n+1,n,n+3,n+2)
    else this.index.push(n,n+1,n+2,n,n+2,n+3)
  }
  mesh(material:Material,name:string){
    const g=new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(this.xyz,3))
    g.setAttribute('uv',new Float32BufferAttribute(this.uv,2))
    g.setIndex(this.index);g.computeVertexNormals();g.computeBoundingSphere()
    const m=new Mesh(g,material);m.name=name;m.receiveShadow=true
    return m
  }
}
export class PavementEdge{
  readonly stone=new MeshStandardMaterial({map:granite(),color:0xffffff,roughness:.9,metalness:0,side:DoubleSide})
  private kerb=new Quads();private walk=new Quads()
  private slices=new Map<number,Slice[]>()
  private ways:Carriageways
  constructor(ways:Carriageways){this.ways=ways;this.stone.name='Kerb granite'}
  /** One clear run of kerb. ta and tb are the half-angle tangents where the run
   * continues round a bend; an open end drops to the road instead. */
  add(...run:Parameters<PavementEdge['laying']>){atOnce(this.laying(...run))}
  /** The same in short steps: a long street asks the ground hundreds of questions. */
  *laying(road:Road,a:Point,u:number,v:number,s:number,edge:number,from:number,to:number,ta?:number,tb?:number,most:number=pavement.reach,butt?:readonly [boolean,boolean]):Generator<void,void>{
    const count=Math.max(1,Math.ceil((to-from)/step)),length=to-from,fall=Math.min(pavement.drop,length*.3)
    // Open ends need their own short pieces so the drop is a ramp, not a long wedge.
    const stops=[from]
    if(ta===undefined)stops.push(from+fall)
    for(let i=1;i<count;i++){const l=from+length*i/count;if(l>from+fall+.4&&l<to-fall-.4)stops.push(l)}
    if(tb===undefined)stops.push(to-fall)
    stops.push(to)
    const at=(l:number,d:number):Point=>[a[0]+l*u-s*(edge+d)*v,a[1]+l*v+s*(edge+d)*u]
    // Where the next street's own paving begins the stone stays up and is cut square.
    const met=(i:number)=>{const l=stops[i]!,[x,z]=at(l+(i?-.05:.05),.62);return walkFloor(x,z)!==undefined}
    const open=[ta===undefined,tb===undefined],cut=[open[0]&&(butt?.[0]||met(0)),open[1]&&(butt?.[1]||met(stops.length-1))]
    const raise=(i:number)=>i===0&&open[0]&&!cut[0]||i===stops.length-1&&open[1]&&!cut[1]?.12:1
    for(const e of [0,1])if(cut[e]){
      const l=e?to:from,q=(d:number,y:number)=>{const [x,z]=at(l,d);return [x,y,z]}
      this.kerb.add([q(-.012,-.03),q(pavement.cap,-.03),q(pavement.cap,pavement.top),q(-.012,pavement.top-.01)],[[0,0],[.2,0],[.2,.3],[0,.3]],s>0===!!e)
    }
    const meets=new Set<number>(),room:number[]=[],reach=(l:number)=>{
      const free=(d:number)=>{const [x,z]=at(l,d);return walkFloor(x,z)===undefined&&!this.ways.covers(x,z,road)}
      for(let d=.7;d<=pavement.reach*2;d+=.4)if(!free(d)){
        // Another street takes its half of the ground. Paving already laid is met edge to edge.
        const [x,z]=at(l,d)
        if(d<pavement.reach+.4&&walkFloor(x,z)!==undefined&&!this.ways.covers(x,z,road)){
          let e=d;while(e>d-.4&&e>pavement.cap&&!free(e))e-=.05
          if(e<most){meets.add(l);return Math.max(pavement.cap,Math.min(most,pavement.reach-.01,e+.06))}
        }
        return Math.max(pavement.cap,Math.min(most,pavement.reach-.01,(d-.4)/2+.2))
      }
      return most
    }
    for(const [i,l] of stops.entries()){if(i%8===7)yield;room.push(reach(l))}
    yield
    for(let i=1;i<stops.length;i++){
      const l0=stops[i-1],l1=stops[i],k0=raise(i-1),k1=raise(i)
      const least=Math.min(room[i-1],room[i]),joined=meets.has(l0)&&meets.has(l1)
      const e0=joined?room[i-1]:least,e1=joined?room[i]:least,depth=joined?Math.max(e0,e1):least
      const spread=(l:number,d:number)=>l===from&&ta!==undefined?l-s*(edge+d)*ta:l===to&&tb!==undefined?l-s*(edge+d)*tb:l
      const p=(l:number,d:number,y:number)=>{const [x,z]=at(spread(l,d),d);return [x,y,z]}
      const y0=pavement.top*k0,y1=pavement.top*k1,cap=pavement.cap
      this.kerb.add([p(l0,-.012,-.03),p(l1,-.012,-.03),p(l1,-.012,y1-.014),p(l0,-.012,y0-.014)],[[l0/2,0],[l1/2,0],[l1/2,.3],[l0/2,.3]],s>0)
      this.kerb.add([p(l0,-.012,y0-.014),p(l1,-.012,y1-.014),p(l1,.006,y1),p(l0,.006,y0)],[[l0/2,.3],[l1/2,.3],[l1/2,.34],[l0/2,.34]],s>0)
      this.kerb.add([p(l0,.006,y0),p(l1,.006,y1),p(l1,cap,y1),p(l0,cap,y0)],[[l0/2,.34],[l1/2,.34],[l1/2,.98],[l0/2,.98]],s>0)
      if(depth>cap+.05){
        const q=[p(l0,cap,y0-.004),p(l1,cap,y1-.004),p(l1,e1,pavementHeight(e1,e1,k1)),p(l0,e0,pavementHeight(e0,e0,k0))]
        this.walk.add(q,q.map(([x,,z])=>[x/2.001,-z/2.001]),s>0)
      }
      const slice={x:a[0],z:a[1],u,v,s,l0,l1,d0:edge,d1:depth,k0,k1}
      const box=[p(l0,0,0),p(l1,0,0),p(l0,depth,0),p(l1,depth,0)]
      const xs=box.map(q=>q[0]),zs=box.map(q=>q[2])
      for(let x=cell(Math.min(...xs));x<=cell(Math.max(...xs));x++)for(let z=cell(Math.min(...zs));z<=cell(Math.max(...zs));z++){
        const key=square(x,z),list=this.slices.get(key)
        if(list)list.push(slice);else this.slices.set(key,[slice])
      }
    }
  }
  lift(x:number,z:number){
    let best=0
    if(this.holes.some(h=>inside(h,x,z)))return 0
    for(const c of this.slices.get(square(cell(x),cell(z)))??[]){
      const dx=x-c.x,dz=z-c.z,l=dx*c.u+dz*c.v,d=c.s*(dz*c.u-dx*c.v)-c.d0
      if(l<c.l0||l>c.l1||d<0||d>c.d1)continue
      best=Math.max(best,pavementHeight(d,c.d1,c.k0+(c.k1-c.k0)*(l-c.l0)/(c.l1-c.l0||1)))
    }
    return best
  }
  private holes:readonly Point[][]=[]
  /** Nothing is paved over an open cutting. */
  open(holes:readonly Point[][]){
    this.holes=holes
    for(const q of [this.kerb,this.walk]){const f={xyz:q.xyz,uv:q.uv,indices:q.index};excavate(f,holes);q.index=f.indices}
  }
  *emit(group:Group,pavers:Material){
    if(this.kerb.index.length)group.add(this.kerb.mesh(this.stone,'raised kerb'))
    yield
    if(this.walk.index.length)group.add(this.walk.mesh(pavers,'raised pavement'))
    live.add(this)
  }
  weather(wet:number){this.stone.roughness=.9-.5*wet;this.stone.color.setScalar(.92*(1-.3*wet))}
  dispose(){live.delete(this)}
}
