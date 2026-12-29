import {vehicleFootprint,type ParkedVehicle} from '../life/traffic.ts'
import type {Physics,Vec3,Obstacle} from '../sim/physics.ts'

type Boundary={nx:number;nz:number;gap:number}
const reach=1.04

/** A small, reusable contact set for one walker. Planes face from the body
 * towards the nearest point of each rotated collider, including its corners.
 * All distances are in world metres. No terrain, rig or renderer dependency. */
export class FootClearance{
  private scene:Physics
  private planes:Boundary[]=[]
  private count=0
  private origin!:Vec3
  private result={x:0,z:0}
  version=0
  constructor(scene:Physics){this.scene=scene}

  at(p:Vec3,fleet?:readonly {motor:ParkedVehicle}[],traffic?:readonly ParkedVehicle[],curb?:ParkedVehicle){
    const previous=this.count
    this.count=0
    this.origin=p
    this.scene.nearFeet(p,reach,this.fixed)
    if(fleet)for(const c of fleet)this.vehicle(c.motor)
    if(traffic)for(const c of traffic)this.vehicle(c)
    if(curb)this.vehicle(curb)
    if(this.count!==previous)this.version++
    return this.count?this:undefined
  }

  // Transferred and driving rigs are outside Rapier's static obstacle set.
  // Match the same oriented envelope used by traffic's pedestrian sweep.
  private vehicle(car:ParkedVehicle){
    const p=this.origin,y=car.y-p.y
    if(car.seated||y>.6||y+(car.kind==='bus'?3.15:car.kind==='bike'?1.54:1.46)<=.28)return
    const extent=reach+Math.max(6,(car.length??0)*.5+(car.width??0)*.5)
    if(Math.abs(car.x-p.x)>extent||Math.abs(car.z-p.z)>extent)return
    const {side,half}=vehicleFootprint(car)
    this.add(car,car.kind==='bus'?Math.max(side,1.21):side,half)
  }

  private fixed=(b:Obstacle)=>this.add(b,b.width/2,b.depth/2)

  private add(b:{x:number;z:number;yaw:number},width:number,depth:number){
    const c=Math.cos(b.yaw),s=Math.sin(b.yaw)
    const dx=b.x-this.origin.x,dz=b.z-this.origin.z
    const x=dx*c-dz*s,z=dx*s+dz*c
    const u=x-Math.min(width,Math.max(-width,x)),v=z-Math.min(depth,Math.max(-depth,z))
    const gap=Math.hypot(u,v)
    if(gap>reach||gap<.0001)return
    const nx=(u*c+v*s)/gap,nz=(v*c-u*s)/gap
    const i=this.count++,slot=this.planes[i]??(this.planes[i]={nx:0,nz:0,gap:0})
    if(nx!==slot.nx||nz!==slot.nz||gap!==slot.gap){
      slot.nx=nx;slot.nz=nz;slot.gap=gap
      this.version++
    }
  }

  /** A glancing impact has two headings. The controller still aims at the
   * door, but the hips and feet follow the measured slide along the panel.
   * Do not infer a turn from a head-on stop or a distant obstacle. */
  tangent(yaw:number,dx:number,dz:number,prior:number){
    const u=Math.sin(yaw),v=Math.cos(yaw),d=Math.hypot(dx,dz)
    for(let i=0;i<this.count;i++){
      const {nx,nz,gap}=this.planes[i]
      if(gap>.47||nx*u+nz*v<.28)continue
      if(d<.0006)return prior
      if(Math.abs(nx*dx+nz*dz)>.24*d||dx*u+dz*v<.06*d)continue
      const sign=nx*dz-nz*dx>0?1:-1
      const x=-sign*nz,z=sign*nx
      return Math.atan2(x*v-z*u,x*u+z*v)
    }
    return 0
  }

  /** Constrain a freely rotating link on its real sphere. The endpoint
   * may include the shoe tip offset. Keep the link length and its tangent
   * direction even when a door spans the entire leap. Model-space metres. */
  arc(axis:{x:number;y:number;z:number},x:number,z:number,radius:number,margin:number,u:number,v:number,sx:number,sz:number){
    let changed=false
    for(let i=0;i<this.count;i++){
      const {nx,nz,gap}=this.planes[i]
      const a=(nx*v-nz*u)*sx,b=(nx*u+nz*v)*sz
      const d=Math.hypot(a,b),limit=(gap-margin*d-a*x-b*z)/(d*radius)
      if(limit>=1)continue
      const dx=a/d,dz=b/d,dot=dx*axis.x+dz*axis.z
      if(dot<=limit)continue
      const cap=Math.max(-.999,limit),tangent=1-dot*dot
      if(tangent<1e-9){
        // A perfectly horizontal link can point straight into the side.
        // Its projected tangent vanishes, so fold it towards the ground.
        axis.x=dx*cap;axis.z=dz*cap;axis.y=-Math.sqrt(1-cap*cap)
      }else{
        const k=Math.sqrt((1-cap*cap)/tangent)
        axis.x=dx*cap+(axis.x-dx*dot)*k
        axis.y*=k
        axis.z=dz*cap+(axis.z-dz*dot)*k
      }
      changed=true
    }
    return changed
  }

  /** The GLB sole ranges from -62 to +197 mm, up to 58 mm either
   * side of the ankle. Include room for toe roll and the heel counter.
   * Prefer a shorter stride over pushing a knee through its partner. */
  clip(x:number,z:number,side:number,u:number,v:number,heading:number,sx:number,sz:number){
    const sn=Math.sin(heading),cs=Math.cos(heading),size=Math.max(sx,sz)
    const startX=x,startZ=z
    for(let pass=0;pass<(this.count>1?4:1);pass++){
      let changed=false
      for(let i=0;i<this.count;i++){
        const {nx,nz,gap}=this.planes[i]
        const a=nx*v-nz*u,b=nx*u+nz*v,front=a*sn+b*cs
        const tread=(front>0?.205:-.081)*front+.063*Math.abs(a*cs-b*sn)
        const overlap=a*x*sx+b*z*sz+tread*size+.005-gap
        if(overlap<1e-7)continue
        const weight=.085,shift=overlap/(weight*a*a+b*b)
        let dx=a*weight*shift,dz=b*shift
        if(side*(x-dx/sx)<.061&&Math.abs(b)>.25){
          dx=(x-side*.061)*sx
          dz=(overlap-a*dx)/b
        }
        x-=dx/sx;z-=dz/sz
        changed=true
      }
      if(!changed)break
    }
    if(x===startX&&z===startZ)return
    this.result.x=x;this.result.z=z
    return this.result
  }
}
