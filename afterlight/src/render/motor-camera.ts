import {cameraDeck,shelter} from './camera-deck.ts'
import {vehicleFootprint} from '../life/traffic.ts'
import {Vector3,type PerspectiveCamera} from 'three'
import type {Motor} from '../sim/motor.ts'
import type {Obstacle} from '../sim/physics.ts'
import {clamp} from '../world/types.ts'
import {wrap} from '../sim/walk.ts'
import {leafBounds} from './tree-lens.ts'
import {nearSolids,indexSolids,intersects,type Solid} from './chase.ts'

type Car=Pick<Motor,'x'|'y'|'z'|'yaw'|'speed'|'kind'|'length'|'width'>
type Look={yaw:number;pitch:number;chassis?:boolean}
const empty:Obstacle[]=[]
const angles=[0,.09,-.09,.21,-.21,.38,-.38,.58,-.58,.84,-.84,1.17,-1.17,1.55,-1.55,2.1,-2.1,2.7,-2.7,Math.PI]

type Passing=Pick<Car,'x'|'y'|'z'|'kind'|'yaw'|'speed'>

// Trace the horizontal boom through each nearby traffic footprint. Extend
// only the leading edge, so the lift starts before the vehicle reaches us
// and can relax as soon as its rear clears. No meshes or per-frame index.
function trafficPitch(cars:readonly Passing[],v:Car,yaw:number,reach:number,aim:number,tilt:number){
  const sx=Math.sin(yaw),sz=Math.cos(yaw),limit=(reach+11)**2,endStop=reach*Math.cos(tilt)
  const tail=(Math.abs(Math.cos(yaw-v.yaw))*v.length+Math.abs(Math.sin(yaw-v.yaw))*v.width)/2
  for(const c of cars){
    const dx=v.x-c.x,dz=v.z-c.z
    if(dx*dx+dz*dz>limit||Math.abs(c.y-v.y)>2.1)continue
    const s=Math.sin(c.yaw),k=Math.cos(c.yaw)
    const side=dx*k-dz*s,along=dx*s+dz*k,du=sz*s-sx*k,dw=-sx*s-sz*k
    const {side:w,half:h}=vehicleFootprint(c)
    const closing=c.speed-v.speed*Math.cos(v.yaw-c.yaw)
    const front=h+clamp(.56*closing,0,5.2)
    let enter=0,end=endStop
    if(Math.abs(du)<1e-6){if(Math.abs(side)>w+.33)continue}
    else{
      const u=(-side-w-.33)/du,r=(-side+w+.33)/du
      enter=Math.max(enter,Math.min(u,r));end=Math.min(end,Math.max(u,r))
    }
    if(Math.abs(dw)<1e-6){if(along< -h-.33||along>front+.33)continue}
    else{
      const u=(-along-h-.33)/dw,r=(-along+front+.33)/dw
      enter=Math.max(enter,Math.min(u,r));end=Math.min(end,Math.max(u,r))
    }
    if(end<=enter||end<=tail)continue
    // The camera moves on an arc of fixed radius. From the near bumper
    // (.5 m above the road), extend the ray over the traffic roof to that arc.
    const rise=c.y-v.y+(c.kind==='bus'?3.18:c.kind==='bike'?1.96:1.61)-.5
    if(rise<=0)continue
    const span=Math.max(.01,enter-tail)
    const angle=Math.atan2(rise,span)-Math.asin(clamp((tail*rise+(aim-.5)*span)/(reach*Math.hypot(span,rise)),0,1))
    tilt=Math.max(tilt,Math.min(.89,angle))
  }
  return tilt
}

// The tree collider is at the trunk. The canopy can project several
// metres across the lane. Find the last point under each oriented crown
// on the horizontal boom and keep the sightline below its lowest leaves.
// Start before reversing lengthens the arm. No additional physics shapes.
function canopyPitch(boxes:readonly Solid[],v:Car,yaw:number,reach:number,aim:number){
  const dx=-Math.sin(yaw),dz=-Math.cos(yaw)
  let pitch=1.035
  for(const b of boxes){
    const below=b.low-v.y-aim
    if(below<.43||below>reach+.65)continue
    const x=v.x-b.x,z=v.z-b.z
    let start=0,end=reach+.65
    const u=x*b.c-z*b.s,w=z*b.c+x*b.s
    const du=dx*b.c-dz*b.s,dw=dz*b.c+dx*b.s
    const side=b.w+.55,depth=b.d+.55
    if(Math.abs(du)<1e-6){if(Math.abs(u)>side)continue}
    else{
      const a=(-side-u)/du,c=(side-u)/du
      start=Math.max(start,Math.min(a,c));end=Math.min(end,Math.max(a,c))
    }
    if(Math.abs(dw)<1e-6){if(Math.abs(w)>depth)continue}
    else{
      const a=(-depth-w)/dw,c=(depth-w)/dw
      start=Math.max(start,Math.min(a,c));end=Math.min(end,Math.max(a,c))
    }
    if(start>=end)continue
    pitch=Math.min(pitch,Math.atan2(below-.32,end))
  }
  return Math.max(.105,pitch)
}

/** Keep the player vehicle in frame. Frame the chassis first, then select
 * a clear boom length. The manual orbit remains independent from steering. */
export class MotorCamera{
  private items?:readonly Obstacle[]
  private extra?:readonly Obstacle[]
  private deck?:ReturnType<typeof cameraDeck>
  private near:Solid[]=[]
  private crowns:Solid[]=[]
  private leaves:Solid[]=[]
  private x=Infinity
  private z=Infinity
  private eye=new Vector3()
  private yaw=0
  private pitch=0
  private arm=0
  private lift=0
  private reversePitch=0
  safe=false
  reset(){this.reversePitch=0;this.lift=0;this.arm=0;this.safe=false;this.items=undefined;this.x=Infinity}
  private select(items:readonly Obstacle[],extra:readonly Obstacle[],v:Car){
    if(this.items!==items||this.extra!==extra){
      if(this.items!==items)this.crowns=indexSolids(leafBounds(items))
      this.deck=cameraDeck(items)
      this.items=items;this.extra=extra;this.x=Infinity
    }
    if(Math.abs(this.x-v.x)<2&&Math.abs(this.z-v.z)<2)return
    this.x=v.x;this.z=v.z
    this.near=nearSolids(items,extra,v,19)
    this.leaves=this.crowns.filter(b=>Math.abs(v.x-b.x)<b.reachX+22&&Math.abs(v.z-b.z)<b.reachZ+22)
  }
  // The neutral pose is rigidly aligned with the chassis. Manual offsets
  // are computed independently from the driver's steering and pedals.
  follow(camera:PerspectiveCamera,focus:Vector3,v:Car,items:readonly Obstacle[],extra:readonly Obstacle[]=empty,elapsed=0,traffic?:readonly Passing[],offset?:{yaw:number;pitch:number}){
    this.update(camera,focus,v,{yaw:v.yaw+(offset?.yaw??0),pitch:(v.kind==='bus'?.105:.078)+(offset?.pitch??0),chassis:true},items,extra,elapsed,traffic)
  }
  update(camera:PerspectiveCamera,focus:Vector3,v:Car,look:Look,items:readonly Obstacle[],extra:readonly Obstacle[]=empty,elapsed=0,traffic?:readonly Passing[]){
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
    const yaw=warm&&!look.chassis?this.yaw+clamp(wrap(look.yaw-this.yaw),-5.6*dt,5.6*dt):look.yaw
    // Rear visibility and passing traffic are independent controls.
    // Smooth only the automatic parking offset, never a deliberate drag.
    const rear=.235*backing
    this.reversePitch=warm?this.reversePitch+clamp(rear-this.reversePitch,-.68*dt,.68*dt):rear
    const wantTilt=clamp(look.pitch+.155+this.reversePitch,.105,1.035)
    const nominal=this.pitch-this.lift
    const requested=warm?nominal+clamp(wantTilt-nominal,-2.35*dt,2.35*dt):wantTilt
    const covered=look.chassis?shelter(this.deck,v,yaw,far):0
    // On a low approach shorten the arm before the back of the boom
    // reaches a shoulder sign. Keep enough space to fit a narrow screen.
    const underArm=v.length/2+Math.max(4.47,.42+v.width*.50/horizontal,.69+height*.55/vertical)
    const span=far+(Math.min(far,underArm)-far)*covered
    const reach=warm?clamp(span,this.arm-dt*3.2,this.arm+dt*3.1):span
    const pad=Math.max(.18,camera.near*Math.hypot(1,vertical,horizontal)+.055)
    const normalAim=height*(bike?.644:.77)+(look.chassis?(bus?.24:.32):0)
    const aim=normalAim+(height*.54-normalAim)*covered
    const low=Math.asin(clamp((2.46-height*.54)/reach,0,1))
    // Crown boxes extend beyond their lowest clusters. They are a
    // ceiling for *extra* elevation (parking, passing or orbit), not a
    // reason to push the neutral road view down at each roadside tree.
    // The original solid sweep is still mandatory at every pitch.
    const neutral=(bus?.105:.078)+.155
    const cap=look.chassis?Math.max(neutral,canopyPitch(this.leaves,v,yaw,reach,aim)):1.035
    const roadTilt=covered?Math.min(requested,wantTilt+(Math.min(wantTilt,low)-wantTilt)*covered):requested
    const tilt=cap<roadTilt&&warm?Math.max(nominal-1.05*dt,cap):Math.min(roadTilt,cap)
    const attempt=(a:number,elevation:number,max:number,soft=false,full=false)=>{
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
      // Preserve the projected body bounds when the low arc needs a longer arm.
      if(covered&&max<far)max=Math.min(far,Math.max(max,min+.035))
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
        if(full||!free(min))return false
        // The interval shrinks between the first fit and the spring update.
        // Keep the position tolerance sub-millimetre for a normal car boom.
        for(let n=0;n<12;n++){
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
    // The traffic assist may only raise a full-length boom. Keep both
    // steering and the original static-solid camera authoritative. If a
    // canopy caps the arc, hold the last clear angle instead of snapping.
    if(traffic?.length||this.lift){
      const target=Math.max(0,Math.min(cap,trafficPitch(traffic??[],v,yaw,reach,aim,tilt))-tilt)*(1-covered)
      const smooth=(target-this.lift)*(1-Math.exp(-dt*11))
      const lift=warm?Math.min((1-covered)*(1.035-tilt),this.lift+clamp(smooth,-.74*dt,1.27*dt)):target
      if(lift>.0001&&attempt(yaw,tilt+lift,reach,warm,true)){
        this.lift=lift;this.safe=true;return
      }
      const held=warm?Math.min(this.lift,this.pitch-tilt):0
      if(!covered&&held>.0001&&held<lift&&attempt(yaw,tilt+held,reach,true,true)){
        this.lift=held;this.safe=true;return
      }
      this.lift=0
    }
    // Prefer the requested bearing. Staying below branches can be better
    // than jumping to the other side of the street.
    this.safe=attempt(yaw,tilt,reach,warm)||
      // A lower pitch may fit only on a much shorter arm. Returning to it
      // every tick eventually loses the bumper, then the fallback kicks the
      // eye back up. Keep the previous clear arc while the low route is
      // blocked. Recheck it against the current heading and all solids.
      warm&&look.chassis&&!covered&&tilt!==this.pitch&&attempt(yaw,this.pitch,this.arm,true,true)||
      warm&&!look.chassis&&attempt(this.yaw,this.pitch,Math.max(reach,this.arm),true)||
      warm&&attempt(yaw,tilt,reach)
    if(this.safe)return
    // For an offset fallback, solve from the requested angle. Feeding the
    // last emergency pitch into the scan can create the same loop to one side.
    const fallback=look.chassis&&!covered?wantTilt:tilt
    for(const offset of angles)for(const e of [fallback,.22,.5,.73,.96,1.29]){
      if(attempt(yaw+offset,e,Math.max(reach,far))){this.safe=true;return}
    }
    // Confined to a covered bay. Avoid an old eye from another district.
    this.reset()
    focus.set(v.x,v.y+aim,v.z)
    old.set(v.x-.23*Math.sin(yaw),v.y+height+v.length,v.z-.23*Math.cos(yaw))
    camera.lookAt(focus);camera.updateMatrixWorld()
  }
}
