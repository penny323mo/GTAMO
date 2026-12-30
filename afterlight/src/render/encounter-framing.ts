import type {Vec3} from '../sim/physics.ts'
import {clamp} from '../world/types.ts'

type Look=Readonly<{yaw:number;pitch:number;dragOrigin?:number;visibleYaw?:number}>
export type FramedLook=Look&{
  readonly returnTo?:Look
  readonly opponent?:Readonly<Vec3>
  /** A parked car may hide the fighters up to the chest. */
  readonly overCars?:boolean
  readonly profile?:number
  readonly resolved?:(bearing:number)=>void
}
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))

// A short orbit has a soft landing. Longer ones never outrun the real
// ChaseCamera boom, including on the first frame after a dropped draw.
function step(error:number,rate:number,response:number,dt:number){
  const limit=rate*dt
  if(Math.abs(error)<.0001&&Math.abs(error)<=limit)return error
  return clamp(-Math.expm1(-response*dt)*error,-limit,limit)
}

/** The least angle off the line between two fighters. Any nearer to it and
 * the hero's own back hides the person being hit. */
const beside=.66
function viewAngle(distance:number,aspect:number,side:number){
  // Horizontal half-FOV slope, using the conservative envelope of the three
  // renderer lenses across toolbar/fold changes. Include the 39 cm shoulder
  // offset of ChaseCamera and room for the far actor's arms. At angle a,
  // the lateral displacement d*sin(a) also gains d*cos(a) of viewing depth.
  const width=.84*Math.min(.685*aspect,.564*Math.max(.78,aspect),.53*Math.max(1.85,aspect))
  const arm=3.34+.39*clamp((.95-aspect)/.17,0,1)
  const depth=.96*width
  const edge=(width*arm+side*.39-.28)/(distance*Math.hypot(1,depth))
  const fit=Math.atan(depth)+Math.asin(clamp(edge,0,1))
  return Math.min(1.36,Math.atan2(1.62,distance-1.02),fit)
}

/** An input-relative shoulder orbit, never a camera transform. Movement and
 * targeting keep reading the caller's original look. ChaseCamera still owns
 * the eye, near plane, full player projection and collision-safe sweep. */
export class EncounterFraming{
  private yaw=0
  private pitch=0
  private priorYaw?:number
  private priorPitch=0
  private dragOrigin=0
  private manual=0
  private grace=0
  private side=0
  private profile=0
  private opponent?:Readonly<Vec3>
  /** In a brawl the opponent changes with every blow. Hold the view while both
   * fighters are in the picture and only ease round when one would leave it. */
  steady=false
  // A drag starts at the visible bearing, even if the original orbit
  // would have put a column between the camera and the other fighter.
  private readonly resolved=(bearing:number)=>{
    if(this.priorYaw!==undefined)this.yaw+=wrap(bearing-this.priorYaw-this.yaw)
  }

  reset(){
    this.priorYaw=undefined
    this.dragOrigin=0
    this.opponent=undefined
    this.yaw=this.pitch=this.manual=this.grace=this.side=0
  }
  update(dt:number,player:Readonly<Vec3>,look:Look,other:Readonly<Vec3>|undefined,aspect:number):FramedLook{
    dt=Number.isFinite(dt)?clamp(dt,0,.1):0
    // Controls has already incorporated the last visible shoulder angle
    // on the first drag delta. Adding it here again can swing the orbit
    // through an obstacle, then undo that false turn when assistance ends.
    const rebased=look.dragOrigin!==undefined&&look.dragOrigin!==this.dragOrigin
    if(rebased){this.dragOrigin=look.dragOrigin!;this.yaw=0}
    const drag=this.priorYaw!==undefined&&
      (rebased||Math.abs(wrap(look.yaw-this.priorYaw))>1e-7||Math.abs(look.pitch-this.priorPitch)>1e-7)
    this.priorYaw=look.yaw;this.priorPitch=look.pitch
    if(drag){
      // Freeze only the assistance. Raw drag deltas pass through immediately.
      this.manual=.72;this.side=0
      if(this.pitch)this.pitch=clamp(look.pitch+this.pitch,-.25,.88)-look.pitch
    }else this.manual=Math.max(0,this.manual-dt)

    const dx=other?other.x-player.x:0,dz=other?other.z-player.z:0
    const distance=Math.hypot(dx,dz)
    const active=other&&distance>.15&&distance<=4.81&&Number.isFinite(other.y-player.y)&&
      Number.isFinite(aspect)&&aspect>0
    this.grace=active?.105:Math.max(0,this.grace-dt)
    if(!this.manual&&dt){
      if(active&&other){
        const bearing=Math.atan2(dx,dz)
        if(!this.side){
          // Keep a chosen profile through small bearing changes and the ±π
          // seam. Favour the roomier side when the actors are lined up.
          const current=wrap(look.yaw+this.yaw-bearing)
          const left=viewAngle(distance,aspect,-1)
          // On the short side of the frame, perspective compresses the
          // farther torso back towards the near shoulder. Allow for two
          // half-widths plus (.39 + .26) / 3.6 metres of parallax per metre.
          const clear=distance*Math.sin(left)>.62+.18*distance*Math.cos(left)
          this.side=current<-.24&&clear?-1:1
        }
        let wanted=bearing+this.side*viewAngle(distance,aspect,this.side)
        if(this.steady){
          const off=wrap(look.yaw+this.yaw-bearing)
          this.side=Math.abs(off)<.12?this.side:off<0?-1:1
          wanted=bearing+this.side*clamp(Math.abs(off),beside,Math.max(beside,viewAngle(distance,aspect,this.side)-.1))
        }
        this.profile=wanted
        const tilt=.117+clamp((player.y-other.y)*.17,-.054,.084)
        this.yaw+=step(wrap(wanted-look.yaw-this.yaw),this.steady?2.1:5.48,this.steady?5:12,dt)
        this.pitch+=step(tilt-look.pitch-this.pitch,2.66,11,dt)
      }else if(!this.grace){
        this.side=0
        const home=wrap(-this.yaw)
        this.yaw=Math.abs(home)<.0001?0:this.yaw+step(home,this.steady?1.6:3.96,this.steady?4:8.5,dt)
        this.pitch+=step(-this.pitch,2.32,8.5,dt)
      }
    }
    // Pass the secondary sightline only while assistance owns the view.
    // Retain it across the same short target dropout as the current orbit.
    if(this.manual||!this.grace)this.opponent=undefined
    else if(active)this.opponent=other
    const yaw=look.yaw+this.yaw,pitch=look.pitch+this.pitch
    if(this.opponent)return {yaw,pitch,overCars:this.steady,opponent:this.opponent,profile:this.profile,resolved:this.resolved}
    if(!this.yaw&&!this.pitch)return look
    if(this.manual&&look.visibleYaw!==undefined)return {yaw,pitch,dragOrigin:look.dragOrigin,visibleYaw:look.visibleYaw}
    // Ease back to the free view without continually restarting the manual
    // orbit delay. A new player drag still cancels camera assistance at once.
    return !this.manual&&!this.grace&&!active?{yaw,pitch,returnTo:look}:{yaw,pitch}
  }
}
