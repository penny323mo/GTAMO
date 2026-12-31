import {brittle} from './wear.ts'
import type {CageRails} from './cage-rails.ts'
import type {ParkingImpact} from './parking-impact.ts'
import type {CompliantContact} from './compliant-contact.ts'
import type {SprungMass} from './sprung-mass.ts'
import {designs} from '../actors/chassis.ts'
import {clamp} from '../world/types.ts'
import type {DriverInput} from './motor.ts'

// Fictional saloon. SI units. Local +Z points forward, +X to driver's left.
export const saloon={
  mass:1350,com:.555,inertia:2440,rollInertia:580,pitchInertia:2030,
  force:8900,reverse:4750,top:26,spring:33000,damper:3500
} as const
const {mass,com,inertia,spring,damper}=saloon
// Cornering stiffness in N/rad, service brake force in N and the lateral
// shares protected by the combined-slip solver, ordered front then rear.
export const axleTyres=[
  {stiffness:83500,brake:.62*mass*9.6,brakeReserve:.73,powerReserve:.72},
  {stiffness:97000,brake:.38*mass*9.6,brakeReserve:.92,powerReserve:.79}
] as const
const g=9.81,rollingResistance=.13
export type Shaft={torque:number;coast:number;braking:boolean;handbrake:boolean}
type DriveState={u:number;throttle:number;overrun?:number}
function blend(t:number){
  const x=clamp(t,0,1)
  return x*x*(3-2*x)
}

export function shaft(s:DriveState,cmd:DriverInput,h:number,damage=0,limping=false,touring=false,wear=brittle):Shaft{
  const request=clamp(cmd.forward??0,-1,1),opposes=request*s.u<-.1
  const braking=Boolean(cmd.brake||opposes||damage>=1&&!limping)
  const throttle=braking?0:request*(.45+.55*Math.abs(request))
  // A release cuts drive immediately. Only filter the torque build-up.
  s.throttle=throttle===0?0:s.throttle+(throttle-s.throttle)*(1-Math.exp(-h/.092))
  const speed=Math.abs(s.u),forward=s.throttle>=0
  const top=limping?(forward?wear.limp:2.5):forward?saloon.top*wear.top(damage):5.4
  // A live write-off needs starting torque to clear a collision. Its speed
  // is capped by the recovery gear, with no restart for a loaded wreck.
  const power=limping?(forward?.6:1):wear.power(damage)
  let torque=s.throttle*(forward?saloon.force:saloon.reverse)*clamp((top-speed)/(limping?.32:1.3),0,1)*power
  let coast=mass*(rollingResistance+.0011*speed*speed+(!request?.38+.026*speed:0))
  if(touring&&s.u>4.2&&!braking&&!limping&&!cmd.handbrake&&request>=0&&forward){
    // Ease out of the parking converter into a 3.8 kN, 50 kW wheel envelope.
    // The existing governor remains the final limit, also on damaged cars.
    const coupled=blend((speed-4.2)/3.5)
    const available=Math.min(3800,50000/speed)*s.throttle*power
    torque+=coupled*(Math.min(torque,available)-torque)

    // Blend adjacent overall ratios through each shift. Closed-throttle
    // pumping torque (Nm) rises with engine speed (rad/s). Take up driveline
    // lash over 120 ms on lift, with no residual thrust or brake command.
    const ratio=9.4-2.8*blend((speed-9)/3)-1.8*blend((speed-16)/4)
    const reduction=ratio/designs.car.radius
    const drag=(48+.05*speed*reduction)*reduction
    const closed=clamp(1-request/.22,0,1)
    s.overrun=Math.min(closed,1-(1-(s.overrun??1))*Math.exp(-h/.12))
    const rolling=mass*(rollingResistance+.0011*speed*speed)
    coast+=coupled*(rolling+drag*s.overrun-coast)
  }
  return {torque,braking,coast,handbrake:!!cmd.handbrake}
}

// Four independent spring/damper loads, two planar tyre resultants. The
// support points follow the selected street deck, never a physics-world floor.
export class AxleBody {
  /** Closing speed of a blow from another vehicle that the tyres have yet to feel. */
  struck=0
  sprung?:SprungMass
  contact?:CompliantContact
  exchange?:ParkingImpact
  cage?:CageRails
  // The outer sweep remains anchored at the bumper during compression.
  // Controls and the driver experience the velocity of the moving cabin.
  get driverSpeed(){return this.u+(this.cage?.velocity??0)}
  u=0;v=0;r=0;steer=0;spin=0;throttle=0;overrun=1
  y=0;dy=0;roll=0;rollRate=0;pitch=0;pitchRate=0;ax=0;ay=0
  front:number=designs.car.front;rear:number=designs.car.rear
  halfTrack:number=designs.car.halfTrack;radius:number=designs.car.radius
  readonly angles=new Float64Array(4)
  readonly travel=new Float64Array(4)
  readonly heights=new Float64Array(4)
  readonly loads=new Float64Array(4)
  wheelCount=0;sampleCount=0;gripUse=0;compression=0;normalImpulse=0
  loadLeft:number|null=null
  loadFront:number|null=null
  get base(){return this.front-this.rear}

  /** Integrate each contact patch along the accepted sweep, not the
   * pre-collision speed. A locked rear tyre slides without spinning. */
  rollWheels(forward:number,side:number,yawStep:number,locked:boolean){
    const sn=Math.sin(this.steer),cs=Math.cos(this.steer)
    this.sprung?.beforeRoll(this.travel)
    for(let i=0;i<4;i++){
      const x=i%2?this.halfTrack:-this.halfTrack
      const along=forward-yawStep*x
      if(i<2){
        const a=this.angles[i]=Math.atan2(this.base*sn,this.base*cs-x*sn)
        this.travel[i]+=along*Math.cos(a)+(side+yawStep*this.front)*Math.sin(a)
      }else if(this.sprung)this.travel[i]+=along*(1-this.sprung.lever)
      else if(!locked)this.travel[i]+=along
    }
  }

  private springs(h:number){
    let total=0,mx=0,mz=0,fore=0,left=0,stroke=0,hits=0
    const {front,rear,base}=this
    for(let i=0;i<4;i++){
      const leading=i<2,x=i%2?this.halfTrack:-this.halfTrack,z=leading?front:rear
      const rest=(leading?-rear:front)*mass*g/(base*2)
      const delta=this.heights[i]-this.y-this.roll*x+this.pitch*z
      // Damping opposes the body velocity. A sharp seam cannot inject an
      // unbounded force from a discontinuous derivative of the road height.
      const force=clamp(rest+spring*delta-damper*(this.dy+this.rollRate*x-this.pitchRate*z),0,17000)
      this.loads[i]=force;total+=force;mx-=force*z;mz+=force*x
      if(leading)fore+=force
      if(x>0)left+=force
      if(force>0)hits++
      stroke=Math.max(stroke,rest/spring+delta)
    }
    this.loadLeft=total>0?left/total:null;this.loadFront=total>0?fore/total:null
    this.wheelCount=hits;this.compression=stroke
    this.dy+=(total/mass-g)*h;this.y+=this.dy*h
    this.pitchRate+=(mx-mass*com*this.ax)*h/saloon.pitchInertia
    this.rollRate+=(mz+mass*com*this.ay)*h/saloon.rollInertia
    this.pitch+=this.pitchRate*h;this.roll+=this.rollRate*h
    return (this.heights[0]+this.heights[1]-this.heights[2]-this.heights[3])/(2*base)
  }

  /** Another model has solved the car's path. The springs still carry it, so
   * the body squats, dives and leans with the acceleration that came out. */
  carry(solve:(grade:number)=>void,h:number){
    this.sprung?.advance(this,h)
    const grade=this.springs(h),{u,v}=this
    solve(grade)
    this.ax=clamp((this.u-u)/h-this.r*v,-11,9)
    this.ay=clamp((this.v-v)/h+this.r*u,-9.5,9.5)
    this.spin+=h*this.u/this.radius
    return grade
  }

  advance({torque,coast,braking,handbrake}:Shaft,mu:number,h:number,recover=0){
    // The previous step has now passed both the static and traffic sweeps.
    // The sprung body receives only accepted traction plus collision moments.
    this.sprung?.advance(this,h)
    const grade=this.springs(h)
    const lever=this.sprung?.handbrake(handbrake,h)??0
    let side=0,along=0,moment=0,spin=0,usage=0
    for(let i=0;i<2;i++){
      const load=this.loads[i*2]+this.loads[i*2+1]
      if(!load)continue
      const z=i?this.rear:this.front,angle=i?0:this.steer
      const c=Math.cos(angle),w=Math.sin(angle),vx=this.v+this.r*z
      const rolling=this.u*c+vx*w,sliding=vx*c-this.u*w
      const alpha=Math.atan2(sliding,Math.max(2.5,Math.abs(rolling)))
      const limit=mu*load,locked=handbrake&&i===1&&!this.sprung
      const tyre=axleTyres[i],brake=braking?tyre.brake:0
      const loss=Math.min(coast*.5+brake+(locked?mass*5:0),Math.abs(rolling)*mass/(2*h))
      let fx=clamp(torque*.5-Math.sign(rolling)*loss,-limit,limit)
      if(this.sprung&&(braking||torque)&&sliding&&limit>0){
        // Keep lateral authority under power or service braking. Reserve
        // more on the rear axle to reduce lift-off oversteer.
        const corner=(braking?tyre.brakeReserve:tyre.powerReserve)*limit*Math.tanh(tyre.stiffness*alpha/limit)
        const available=Math.sqrt(limit*limit-corner*corner)
        fx=clamp(fx,-available,available)
      }
      const maxSide=Math.sqrt(Math.max(0,limit*limit-fx*fx))*(locked?.12:1)
      let fy=maxSide>0?-maxSide*Math.tanh(tyre.stiffness*alpha/maxSide):0
      if(i&&lever){
        // The locked tyre opposes the full slip vector, not just forward
        // travel. Both end points of the blend lie within the friction circle.
        const cross=sliding*1.8
        const slip=Math.hypot(rolling,cross)
        const drag=slip?Math.min(.91*limit/slip,mass/(2*h)):0
        fx+=lever*(-rolling*drag-fx)
        fy+=lever*(-cross*drag-fy)
      }
      if(this.sprung&&!i&&this.u>3&&this.r*this.v<0){
        // Excess yaw with the rear sliding outward: use only the available
        // outside front tyre for a counter-moment. No yaw-rate clipping.
        const turn=Math.sign(this.r),outer=turn>0?0:1
        const target=Math.min(mu*g/this.u,Math.max(0,turn*this.u*Math.tan(angle)/this.base))
        const excess=clamp((Math.abs(this.r)-target-.04)*2.5,0,1)
        const slip=clamp((Math.abs(this.v)/this.u-.055)*7,0,1)
        const share=this.loads[outer]/load*excess*slip
        const dx=share*(-.91*limit-fx),dy=-share*fy
        moment+=turn*this.halfTrack*(dx*c-dy*w)
        fx+=dx;fy+=dy
      }
      // Preserve the rear drive force. Give one tyre +split and the
      // other -split, for a restoring moment across the rear track.
      // Lateral force follows normal load. Budget both longitudinal
      // forces against the lighter tyre, including its lateral share.
      if(i&&recover&&fx>0&&!braking&&!handbrake&&!lever&&this.u>1.6&&Math.abs(this.r)>.105){
        const weight=Math.min(this.loads[2],this.loads[3])/load
        const room=weight*Math.sqrt(Math.max(0,limit*limit-fy*fy))-.5*fx
        if(room>0){
          // Leave small heading corrections alone (about 6 degrees/s).
          const demand=inertia*(Math.abs(this.r)-.105)*clamp((this.u-1.6)/1.4,0,1)/.12
          const split=recover*Math.min(.5*fx,room,demand/(2*this.halfTrack))
          moment-=Math.sign(this.r)*this.halfTrack*2*split
          usage=Math.max(usage,Math.hypot((.5*fx+split)/weight,fy)/limit)
        }
      }
      usage=Math.max(usage,Math.hypot(fx,fy)/limit)
      const lateral=fy*c+fx*w
      side+=lateral;along+=fx*c-fy*w;moment+=z*lateral
      if(!locked)spin+=i?rolling*(1-lever):rolling
    }
    this.spin+=h*spin/(2*this.radius);this.gripUse=usage
    const prior=this.u
    this.ax=along/mass;this.ay=side/mass
    this.u+=h*(this.ax+this.r*this.v-grade*g)
    this.v+=h*(this.ay-this.r*prior)
    this.r+=h*moment/inertia
    // Relax stiff lateral slip only at parking speeds. A sideways slide
    // still has high ground speed when the longitudinal velocity crosses zero.
    const blend=clamp(1-Math.hypot(this.u,this.v)/2.6,0,1)*(1-Math.exp(-h*20))
    this.r+=(this.u*Math.tan(this.steer)/this.base-this.r)*blend
    this.v+=clamp((-this.rear*this.r-this.v)*blend,-2*h,2*h)
    // Rolling drag was limited by the incoming wheel speed, then gravity
    // added one tick of creep forever. At rest only the passive rolling
    // resistance (not engine braking) can balance a shallow grade.
    if(!torque&&!braking&&grade&&mu>0&&this.wheelCount===4&&Math.abs(this.u)<=rollingResistance*h&&
      Math.abs(this.v)<.001&&Math.abs(this.r)<.001&&Math.abs(grade)*g<=rollingResistance){
      const capacity=Math.min(coast/mass,mu*(1-usage)*Math.min(...this.loads)*4/mass)
      const needed=grade*g-prior/h-this.r*this.v
      if(Math.abs(needed)<=capacity){
        this.ax=needed;this.u=0
        this.gripUse=Math.max(this.gripUse,Math.abs(needed)*mass/(4*mu*Math.min(...this.loads)))
      }
    }
    if(!torque&&braking&&Math.abs(this.u)<.04&&Math.abs(this.v)<.05&&Math.abs(this.r)<.06){
      this.u=0;this.v=0;this.r=0
    }
    return grade
  }
}
