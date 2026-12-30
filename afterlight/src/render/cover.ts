import type {Obstacle} from '../sim/physics.ts'

// What stands behind a building cannot be seen. Large solids near the eye are
// written into a ring of bearings: how high they reach, for anything farther
// off than a given distance. A box is hidden when every bearing it spans is
// covered above its top.
const bins=1440,step=Math.PI*2/bins
/** Distances beyond which an entry counts, in metres. */
const rings=[14,22,34,52,80,120,180,280,430,680,1100,1900]
/** Nothing within this depth behind a front is dropped: shops have rooms. */
const behind=10
type Wall={x:Float64Array;z:Float64Array;base:number;top:number;cx:number;cz:number;reach:number}

/** Upright solids tall and wide enough to hide something. */
export function wallsOf(list:readonly Obstacle[]):Wall[]{
  const out:Wall[]=[]
  for(const b of list){
    const base=b.base??0,top=b.frontHeight===undefined?b.height??0:0
    if(b.vault||top-base<6||Math.max(b.width,b.depth)<4)continue
    const s=Math.sin(b.yaw),c=Math.cos(b.yaw),w=b.width/2,d=b.depth/2
    const x=new Float64Array(4),z=new Float64Array(4)
    ;[[-w,-d],[w,-d],[w,d],[-w,d]].forEach(([i,j],k)=>{x[k]=b.x+i*c+j*s;z[k]=b.z-i*s+j*c})
    out.push({x,z,base:base<.7?-3:base,top:top-1,cx:b.x,cz:b.z,reach:Math.hypot(w,d)})
  }
  return out.sort((a,b)=>a.base-b.base)
}

class Bearings{
  private readonly top=rings.map(()=>new Float32Array(bins))
  private x=0;private y=0;private z=0
  build(walls:readonly Wall[],x:number,y:number,z:number,slack:number){
    this.x=x;this.y=y;this.z=z
    for(const t of this.top)t.fill(-Infinity)
    const eye=y+slack
    for(const w of walls){
      let far=0,near=Infinity,lo=Infinity,hi=-Infinity
      const mid=Math.atan2(w.cx-x,w.cz-z)
      for(let k=0;k<4;k++){
        const dx=w.x[k]-x,dz=w.z[k]-z,d=Math.hypot(dx,dz)
        far=Math.max(far,d);near=Math.min(near,d)
        let a=Math.atan2(dx,dz)-mid
        if(a>Math.PI)a-=Math.PI*2;else if(a<-Math.PI)a+=Math.PI*2
        lo=Math.min(lo,a);hi=Math.max(hi,a)
      }
      // Standing in it, or so close that the corners wrap round the eye.
      if(hi-lo>2.6||near<.6)continue
      const from=rings.findIndex(r=>r>=far+behind)
      if(from<0)continue
      const rise=w.top-eye,slope=rise>0?rise/far:rise/Math.max(1,far-2*w.reach)
      // The gap below a raised wall must be closed by what stands under it.
      const foot=(w.base-(y-slack))/Math.max(1,far-2*w.reach)
      for(let i=Math.ceil((mid+lo)/step-.5),n=Math.floor((mid+hi)/step-.5);i<=n;i++){
        const b=(i%bins+bins)%bins
        for(let r=from;r<rings.length;r++){
          const t=this.top[r]
          if(slope>t[b]&&(w.base<0||foot<=t[b]))t[b]=slope
        }
      }
    }
  }
  hides(box:ArrayLike<number>,k:number,slack:number){
    const x0=box[k]-this.x,x1=box[k+3]-this.x,z0=box[k+2]-this.z,z1=box[k+5]-this.z
    const near=Math.hypot(Math.max(0,x0,-x1),Math.max(0,z0,-z1))
    if(near<rings[0])return false
    let r=rings.length-1
    while(rings[r]>near)r--
    const rise=box[k+4]-this.y+slack
    const slope=rise>0?rise/near:rise/Math.hypot(Math.max(-x0,x1),Math.max(-z0,z1))
    const t=this.top[r],mid=Math.atan2((x0+x1)/2,(z0+z1)/2)
    const m=Math.round(mid/step-.5)
    if(!(t[(m%bins+bins)%bins]>slope))return false
    let lo=0,hi=0
    for(const x of [x0,x1])for(const z of [z0,z1]){
      let a=Math.atan2(x,z)-mid
      if(a>Math.PI)a-=Math.PI*2;else if(a<-Math.PI)a+=Math.PI*2
      if(a<lo)lo=a;else if(a>hi)hi=a
    }
    for(let i=Math.floor((mid+lo)/step-.5),n=Math.ceil((mid+hi)/step-.5);i<=n;i++)if(!(t[(i%bins+bins)%bins]>slope))return false
    return true
  }
}

/** Cover as seen from anywhere within `drift` of one point. */
export class Cover{
  private readonly views:Bearings[]
  private readonly at:number[][]
  private readonly slack:number
  constructor(drift:number,slack=.6){
    this.slack=slack
    this.at=[[0,0],[drift,0],[-drift,0],[0,drift],[0,-drift]]
    this.views=this.at.map(()=>new Bearings())
  }
  build(walls:readonly Wall[],x:number,y:number,z:number){
    const close=walls.filter(w=>Math.hypot(w.cx-x,w.cz-z)<w.reach+420)
    this.at.forEach(([i,j],k)=>this.views[k].build(close,x+i,y,z+j,this.slack))
  }
  hides(box:ArrayLike<number>,k=0){return this.views.every(v=>v.hides(box,k,this.slack))}
}
