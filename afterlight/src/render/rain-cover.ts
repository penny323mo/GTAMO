import {Group,type Object3D,type Vector3} from 'three'
import type {Point} from '../world/types.ts'

type Edge={x:number;z:number;dx:number;dz:number}
type Roof={x0:number;x1:number;z0:number;z1:number;height:number;rows:Edge[][];revision:number}
const roofs=new WeakMap<Object3D,Roof[]>()
const band=2

// World coordinates of a continuous opaque cap. Bin the exact perimeter
// segments once, so even a concave roof only needs nearby edges per drop.
export function trackRainRoof(owner:Group,ring:readonly Point[],height:number){
  if(ring.length<3)return
  let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity
  for(const [x,z] of ring){
    x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z)
  }
  const rows=Array.from({length:1+Math.floor((z1-z0)/band)},():Edge[]=>[])
  for(let i=0;i<ring.length;i++){
    const [x,z]=ring[i],[a,b]=ring[(i+1)%ring.length],edge={x,z,dx:a-x,dz:b-z}
    const end=Math.floor((Math.max(z,b)-z0)/band)
    for(let k=Math.floor((Math.min(z,b)-z0)/band);k<=end;k++)rows[k].push(edge)
  }
  const list=roofs.get(owner)??[]
  const roof={x0,x1,z0,z1,height,rows,revision:0}
  // A detached model can be reused by another scene before the next street
  // binds. Invalidate its old snapshot without retaining the model itself.
  owner.addEventListener('removed',()=>{roof.revision++})
  list.push(roof)
  roofs.set(owner,list)
}

// A streak runs from its low tip (t=0) to its high tail (t=1). Follow it
// downwards until it hits either the top of the slab or the sheltered side
// of a perimeter edge. This preserves the exposed part of a glancing streak.
function intercept(r:Roof,x:number,y:number,z:number,dx:number,dy:number,dz:number){
  if(y>=r.height)return 0
  const t=Math.min(1,(r.height-y)/dy),a=x+t*dx,b=z+t*dz
  if(Math.max(x,a)<r.x0||Math.min(x,a)>r.x1||Math.max(z,b)<r.z0||Math.min(z,b)>r.z1)return 0
  const first=Math.floor((Math.max(r.z0,Math.min(z,b))-r.z0)/band)
  const last=Math.floor((Math.min(r.z1,Math.max(z,b))-r.z0)/band)
  const row=Math.floor((b-r.z0)/band)
  let inside=false,hit=0
  for(let k=first;k<=last;k++){
    const edges=r.rows[k]
    for(let m=0;m<edges.length;m++){
      const e=edges[m]
      if(k===row&&(e.z>b)!==(e.z+e.dz>b)&&a<e.x+e.dx*(b-e.z)/e.dz)inside=!inside
      const det=dx*e.dz-dz*e.dx
      if(det===0)continue
      const u=((e.x-x)*e.dz-(e.z-z)*e.dx)/det
      if(u<=hit||u>t)continue
      const v=((e.x-x)*dz-(e.z-z)*dx)/det
      if(v>=0&&v<=1)hit=u
    }
  }
  return inside?t:hit
}

export class RainCover {
  private readonly phase:Float32Array
  private readonly all:{roof:Roof;revision:number}[]=[]
  private readonly near:Roof[]=[]
  private reach=0
  constructor(phase:Float32Array){
    this.phase=phase
    for(let i=0;i<phase.length;i+=3)this.reach=Math.max(this.reach,Math.abs(phase[i]),Math.abs(phase[i+2]))
  }
  use(zone:Object3D|null){
    this.all.length=this.near.length=0
    const visit=(part:Object3D)=>{
      const list=roofs.get(part)
      if(list)for(const roof of list)this.all.push({roof,revision:roof.revision})
      for(const child of part.children)if(child instanceof Group)visit(child)
    }
    if(zone)visit(zone)
  }
  write(out:Float32Array,origin:Vector3,dt:number){
    const s=this.phase,near=this.near,{x,y,z}=origin
    near.length=0
    for(let i=0;i<this.all.length;i++){
      const {roof:r,revision}=this.all[i]
      if(revision===r.revision&&y<r.height&&x>=r.x0-this.reach&&x<=r.x1+this.reach&&z>=r.z0-this.reach&&z<=r.z1+this.reach)near.push(r)
    }
    // Keep the simulation independent of the compacted draw range. Leaving
    // the shelter resumes every drop at the same instant as in open air.
    for(let i=0;i<s.length;i+=6){
      const h=(s[i+1]-dt*13+17)%17
      s[i+1]=h;s[i+4]=h+.46
    }
    if(!near.length){out.set(s);return s.length/3}
    let n=0
    for(let i=0;i<s.length;i+=6){
      const dx=s[i+3]-s[i],dy=s[i+4]-s[i+1],dz=s[i+5]-s[i+2]
      let cut=0
      for(let j=0;j<near.length&&cut<1;j++){
        cut=Math.max(cut,intercept(near[j],x+s[i],y+s[i+1],z+s[i+2],dx,dy,dz))
      }
      if(cut>=1)continue
      out[n++]=s[i]+cut*dx;out[n++]=s[i+1]+cut*dy;out[n++]=s[i+2]+cut*dz
      out[n++]=s[i+3];out[n++]=s[i+4];out[n++]=s[i+5]
    }
    return n/3
  }
}
