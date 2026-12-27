import {Vector3,type PerspectiveCamera} from 'three'
import type {Motor} from '../sim/motor.ts'
import type {Obstacle} from '../sim/physics.ts'
import {clamp} from '../world/types.ts'
import {wrap} from '../sim/walk.ts'
import {indexSolids,intersects,type Solid} from './chase.ts'

type Car=Pick<Motor,'x'|'y'|'z'|'yaw'|'speed'|'kind'|'length'|'width'>
type Look={yaw:number;pitch:number}
const empty:Obstacle[]=[]
const angles=[0,.09,-.09,.21,-.21,.38,-.38,.58,-.58,.84,-.84,1.17,-1.17,1.55,-1.55,2.1,-2.1,2.7,-2.7,Math.PI]

/** Keep the player vehicle in frame. Frame the chassis first, then select
 * a clear boom length. The manual orbit remains independent from steering. */
export class MotorCamera{
  private items?:readonly Obstacle[]
  private extra?:readonly Obstacle[]
  private all:Solid[]=[]
  private near:Solid[]=[]
  private x=Infinity
  private z=Infinity
  private eye=new Vector3()
  private yaw=0
  private pitch=0
  private arm=0
  safe=false
  reset(){this.arm=0;this.safe=false;this.items=undefined;this.x=Infinity}
  private select(items:readonly Obstacle[],extra:readonly Obstacle[],v:Car){
    if(this.items!==items||this.extra!==extra){
      this.all=indexSolids(items).concat(indexSolids(extra))
      this.items=items;this.extra=extra;this.x=Infinity
    }
    if(Math.abs(this.x-v.x)<2&&Math.abs(this.z-v.z)<2)return
    this.x=v.x;this.z=v.z
    this.near=this.all.filter(b=>Math.abs(b.x-v.x)<b.reachX+19&&Math.abs(b.z-v.z)<b.reachZ+19)
  }
  update(camera:PerspectiveCamera,focus:Vector3,v:Car,look:Look,items:readonly Obstacle[],extra:readonly Obstacle[]=empty,elapsed=0){
    this.select(items,extra,v)
    const bike=v.kind==='bike',bus=v.kind==='bus',dt=clamp(elapsed,0,.15)
    const height=bus?3.36:bike?1.92:v.length>=4.8?1.96:1.57
    const speed=clamp(Math.abs(v.speed)/26,0,1),backing=clamp(-v.speed/2.1,0,1)
    // Reveal the ground behind the bumper without a 180-degree orbit.
    // Keep manual bearing, frame fitting and the same obstacle sweep.
    const vertical=Math.tan(camera.fov*Math.PI/360)/camera.zoom*.925
    const horizontal=vertical*camera.aspect
    const radius=Math.hypot(v.width,v.length)/2
    // A side-on vehicle is wider than it is tall. Preserve the user's full
    // orbit on narrow screens rather than clamping the bearing.
    const far=Math.max(v.length*.72+(bike?4.08:4.7),radius*Math.hypot(1,1/horizontal)+.31*height,
      Math.hypot(radius,.77*height)*Math.hypot(1,1/vertical)+.04)+speed*1.4+backing*(1.26+.19*v.length)
    const eye=this.eye,old=camera.position
    const warm=this.arm>0&&Math.hypot(old.x-v.x,old.z-v.z)<far+4
    const yaw=warm?this.yaw+clamp(wrap(look.yaw-this.yaw),-5.6*dt,5.6*dt):look.yaw
    const wantTilt=clamp(look.pitch+.155+.235*backing,.105,1.035)
    const tilt=warm?this.pitch+clamp(wantTilt-this.pitch,-2.35*dt,2.35*dt):wantTilt
    const reach=warm?clamp(far,this.arm-dt*3.2,this.arm+dt*3.1):far
    const pad=Math.max(.18,camera.near*Math.hypot(1,vertical,horizontal)+.055)
    const aim=height*(bike?.644:.77)
    const attempt=(a:number,elevation:number,max:number,soft=false)=>{
      const sn=Math.sin(a),cs=Math.cos(a),rise=Math.sin(elevation),range=Math.cos(elevation)
      const relative=a-v.yaw
      const c=Math.cos(relative),s=Math.sin(relative)
      let min=v.length/2+1.05
      for(const x of [-v.width/2,v.width/2])for(const z of [-v.length/2,v.length/2]){
        const lateral=Math.abs(c*x-s*z),forward=s*x+c*z
        for(const h of [-aim,height-aim]){
          const margin=h*rise-forward*range
          min=Math.max(min,margin+lateral/horizontal,margin+Math.abs(h*range+forward*rise)/vertical)
        }
      }
      if(soft)min=Math.max(min,this.arm-dt*3.2)
      if(min>max)return false
      const free=(arm:number)=>{
        eye.set(v.x-arm*sn*range,v.y+aim+arm*rise,v.z-arm*cs*range)
        for(const b of this.near){
          if(intersects(b,eye,v,v.y+aim-.15,v.y+aim+.16,pad)||
             intersects(b,eye,eye,eye.y,eye.y,pad+.22))return false
        }
        return true
      }
      let arm=max
      if(!free(max)){
        if(!free(min))return false
        for(let n=0;n<8;n++){
          const mid=(min+max)/2
          if(free(mid))min=mid
          else max=mid
        }
        arm=min
        eye.set(v.x-arm*sn*range,v.y+aim+arm*rise,v.z-arm*cs*range)
      }
      this.arm=arm;this.yaw=a;this.pitch=elevation
      focus.set(v.x,v.y+aim,v.z);old.copy(eye)
      camera.lookAt(focus);camera.updateMatrixWorld()
      return true
    }
    // Prefer the requested bearing. Staying below branches can be better
    // than jumping to the other side of the street.
    this.safe=attempt(yaw,tilt,reach,warm)||
      warm&&attempt(this.yaw,this.pitch,Math.max(reach,this.arm),true)||
      warm&&attempt(yaw,tilt,reach)
    if(this.safe)return
    for(const offset of angles)for(const e of [tilt,.22,.5,.73,.96,1.29]){
      if(attempt(yaw+offset,e,Math.max(reach,far))){this.safe=true;return}
    }
    // Confined to a covered bay. Avoid an old eye from another district.
    this.reset()
    focus.set(v.x,v.y+aim,v.z)
    old.set(v.x-.23*Math.sin(yaw),v.y+height+v.length,v.z-.23*Math.cos(yaw))
    camera.lookAt(focus);camera.updateMatrixWorld()
  }
}
