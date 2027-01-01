import {hillHeight} from '../world/hills.ts'
import {CageRails} from './cage-rails.ts'
import {ParkingImpact,skinOnly} from './parking-impact.ts'
import {CompliantContact} from './compliant-contact.ts'
import {SprungMass} from './sprung-mass.ts'
import {AxleBody,saloon,shaft} from './axle-dynamics.ts'
import {applyImpact,type DriverInput,type Motor,type TurnCheck} from './motor.ts'
import type {VehicleSupport} from './vehicle-support.ts'
import type {Physics} from './physics.ts'
import type {View} from '../world/stream.ts'
import {clamp} from '../world/types.ts'
import {walkFloor} from '../world/walks.ts'
import {stickSteering} from './stick-steering.ts'
import {TougeDrive} from './touge-drive.ts'
import {rackSteering,reverseClearance} from './steering-rack.ts'
import {wrap} from './walk.ts'

export function driveFloor(x:number,z:number,deck:number){
  const local=walkFloor(x,z)
  return local!==undefined&&Math.abs(local-deck)<.36?local:deck
}

// The existing sweep resolves translation. Remove velocity into the actual
// blocked direction while retaining tangential motion and a damped yaw impulse.
export function resolveSweep(s:AxleBody,yaw:number,width:number,length:number,
    dx:number,dz:number,actual:{x:number;z:number;normalLoss:number;turnBlocked?:boolean},dt:number,x=0,z=0){
  const clipped=Math.max(0,Math.hypot(dx,dz)-Math.hypot(actual.x,actual.z))
  const lost=Math.max(actual.normalLoss,clipped)/dt
  s.normalImpulse=0
  if(actual.turnBlocked)s.r=0
  if(lost<.005)return 0
  const ox=actual.x-dx,oz=actual.z-dz,len=Math.hypot(ox,oz)
  if(len<1e-8)return 0
  const nX=ox/len,nZ=oz/len,sn=Math.sin(yaw),cs=Math.cos(yaw)
  const along=nX*sn+nZ*cs,side=nX*cs-nZ*sn
  const into=Math.max(0,-s.u*along-s.v*side)
  if(!into)return 0
  const lever=.5*(width*clamp(side*4,-1,1)*along-length*clamp(along*4,-1,1)*side)
  // Crushing the front absorbs rebound. A plastic contact also spends a
  // finite friction impulse on tangential slip, without killing a glancing
  // slide along a wall. Gear selection belongs to the pedals, not rebound.
  const crush=clamp((into-3)/15,0,1)
  const rebound=into>3?into*.04*(1-crush):0
  const impulse=(into+rebound)/(1/saloon.mass+lever*lever/saloon.inertia)
  const slip=along*s.v-side*s.u
  if(s.contact&&into>2.3){
    const fraction=clamp(Math.hypot(actual.x,actual.z)/Math.hypot(dx,dz),0,1)
    s.contact.hit(s,yaw,along,side,lever,into,slip,fraction,dt,x+actual.x,z+actual.z)
    return lost
  }
  const friction=.4*crush*impulse/saloon.mass
  const tangent=slip-clamp(slip,-friction,friction)
  s.normalImpulse=impulse
  if(s.sprung){
    // Sub-millimetre solver skin corrections at a blocked stop transmit
    // no wheel torque to the body. Preserve a genuine lateral scrape.
    const moved=Math.hypot(actual.x,actual.z)
    const atRest=s.contact&&moved<.001&&into<.20&&Math.abs(slip)<.025
    s.sprung.accept(atRest?0:moved/Math.hypot(dx,dz))
    s.sprung.strike(impulse,along,side,into)
  }
  // Preserve rolling/parking contact at low load, where imposing static
  // friction would consume drive while pulling away from an adjacent car.
  s.u+=along*(into+rebound)+side*(slip-tangent)
  s.v+=side*(into+rebound)-along*(slip-tangent)
  // Distribute a corner hit through the deformable bumper. Some angular
  // impulse remains visible as yaw, brake dive and suspension roll.
  const yawKick=lever*impulse/saloon.inertia
  s.r=s.r*(1-.65*crush)+yawKick*(1-crush)+.47*crush*Math.tanh(yawKick)
  const pulse=.056*crush*saloon.com*impulse
  s.pitchRate-=along*pulse/saloon.pitchInertia
  s.rollRate+=side*pulse/saloon.rollInertia
  if(Math.abs(s.u)<.025)s.u=0
  if(Math.abs(s.v)<.025)s.v=0
  return lost
}

/** Optional occupied-car solver. Motor owns the clock and damage. The same
 * Physics instance performs static sweeps. No additional world.step here. */
export class StreetDrive {
  private support:VehicleSupport
  body=new AxleBody()
  wet=0
  /** Set by the game: forward driving follows the Owner's racing game. Reversing,
   * parking and a wreck keep the solver below. */
  touge?:TougeDrive
  private lastX=0
  private lastZ=0
  private lastYaw=0
  private constrained=false
  private readonly sprung:boolean
  private readonly yielding:boolean
  private readonly compliant:boolean
  private readonly articulated:boolean
  readonly exchange?:ParkingImpact
  private readonly manifold:boolean
  private readonly cage:boolean
  private readonly rack:boolean
  private readonly inertia:boolean
  private readonly touring:boolean
  private readonly precision:boolean
  private readonly parkingAssist:boolean
  constructor(support:VehicleSupport,mode?:'sprung'|'crush'|'compliant'|'articulated'|'exchange'|'manifold'|'cage'|'rack'|'inertia'|'touring',steering?:'precision'){
    this.touring=mode==='touring'
    this.precision=this.touring&&steering==='precision'
    this.inertia=mode==='inertia'||this.touring
    this.rack=mode==='rack'||this.inertia
    // Keep the original force/contact comparison rigs independent of
    // the production preview and assisted-rack parking controller.
    this.parkingAssist=mode==='compliant'||this.rack
    this.cage=mode==='cage'||this.rack
    this.manifold=mode==='manifold'||this.cage
    if(mode==='exchange'||this.manifold)this.exchange=new ParkingImpact()
    this.articulated=mode==='articulated'||!!this.exchange
    this.support=support;this.compliant=mode==='compliant'||this.articulated
    this.yielding=mode==='crush'||this.compliant
    this.sprung=mode==='sprung'||this.yielding
  }
  /** Ticks during which the car has driven without getting anywhere. */
  private held=0
  private scrape(b:AxleBody,yaw:number,dx:number,dz:number,actual:{x:number;z:number;normalLoss:number;turnBlocked?:boolean}){
    b.normalImpulse=0
    const ox=actual.x-dx,oz=actual.z-dz,len=Math.hypot(ox,oz)
    if(actual.turnBlocked)b.r*=.3
    if(len<1e-6)return 0
    const nx=ox/len,nz=oz/len,into=this.touge!.wall(b,yaw,nx,nz)
    if(into&&b.sprung){
      b.sprung.accept(Math.hypot(actual.x,actual.z)/(Math.hypot(dx,dz)||1))
      b.sprung.strike(into*saloon.mass,nx*Math.sin(yaw)+nz*Math.cos(yaw),nx*Math.cos(yaw)-nz*Math.sin(yaw),into)
    }
    return into
  }
  step(m:Motor,physics:Physics,cmd:DriverInput,dt:number,view:Pick<View,'district'|'altitude'>,
      clearTurn?:TurnCheck){
    if(Math.abs(dt-1/60)>1e-8)throw Error('車輛物理需要固定 60 Hz 步進')
    if(m.ride!==this.body||Math.abs(m.y-this.body.y)>.75||Math.hypot(m.x-this.lastX,m.z-this.lastZ)>2){
      this.constrained=false;this.exchange?.reset();this.touge?.reset()
      const b=this.body=m.ride=new AxleBody()
      if(this.compliant)b.contact=new CompliantContact()
      if(this.exchange)b.exchange=this.exchange
      // Only the 4.72 m curb saloon has matching compressible geometry.
      if(this.cage&&m.length===4.72&&m.width===1.794)b.cage=new CageRails()
      if(this.sprung)b.sprung=new SprungMass(this.yielding,this.articulated?{physics,m}:undefined,!!b.cage)
      b.y=m.y;b.u=m.speed;b.steer=m.steer;b.spin=m.distance/b.radius;b.travel.fill(m.distance)
    }else if(!this.exchange?.accepted(m)&&(Math.abs(m.speed-this.body.driverSpeed)>.001||Math.abs(m.yaw-this.lastYaw)>.001||
        Math.hypot(m.x-this.lastX,m.z-this.lastZ)>.001)){
      // Traffic and MarineMotion may reject or shorten the previous move.
      // Never restore rejected velocity or a stale yaw on the next tick.
      this.body.u=m.speed;this.body.v=this.body.r=this.body.throttle=0
      this.body.contact?.cancel()
    }
    const b=this.body
    if(b.cage&&(b.cage.incoming||b.cage.stroke)&&!m.damage)b.cage=new CageRails()
    b.cage?.beginStep()
    this.exchange?.advance(physics,m,dt,clamp(this.wet,0,1))
    this.support.tyreHeights(m,view,b)
    const max=.59/(1+.071*Math.abs(b.u)),earth=hillHeight(m.x,m.z)>.05,mu=(1.04-.49*clamp(this.wet,0,1))*(earth?.7:1)
    const request=shaft(b,cmd,dt,m.damage,m.limping,this.touring&&m.kind==='car',m.wear)
    if((m.limping&&m.impact>0||this.exchange?.recovering)&&!cmd.forward)request.braking=true
    if(b.cage?.loading){request.torque=0;request.braking=true}
    const racing=!!this.touge&&b.u>=0&&!m.limping&&!this.exchange?.recovering&&!b.cage?.loading&&
      (b.u>0||(cmd.forward??0)>0&&!cmd.brake)
    let steer=racing?b.steer:this.rack?rackSteering(b,max,cmd,dt,mu,request,this.precision):
      stickSteering('car',b.base,max,b.u,b.steer,cmd.right??0,dt)
    if(this.parkingAssist&&steer&&(b.u<0||b.u===0&&(cmd.forward??0)<0)){
      const lock=clearTurn?stickSteering('car',b.base,max,b.u,0,cmd.right??0,.28):steer
      steer=reverseClearance(m,b,physics,steer,dt,clearTurn,lock)
    }
    // Only after a genuine veto, check if the geometry still needs straight
    // wheels. Repeatedly generating and discarding cornering force would
    // consume all starting torque when reversing along a parallel vehicle.
    const predicted=(b.u||cmd.forward||0)*Math.tan(steer)*dt/b.base
    this.constrained=!!(this.constrained&&predicted&&clearTurn&&!clearTurn(m,m.yaw+predicted))
    if(!racing)m.steer=b.steer=this.constrained?0:steer
    // Right stick is negative yaw. When easing to centre or
    // countersteering under power, unwind the old yaw at the rear too.
    const right=cmd.right??0
    const recover=this.rack&&!b.normalImpulse&&b.contact?.diagnostics.phase==='free'&&
      !this.exchange?.recovering?clamp((.18+right*Math.sign(b.r))/.12,0,1):0
    const grade=racing?b.carry(slope=>this.touge!.step(b,m.yaw,cmd,dt,slope,mu/1.04,m.wear.power(m.damage)*(earth?.72:1),m.wear.top(m.damage)*(earth?.5:1)),dt):
      b.advance(request,mu,dt,recover)
    if(racing){
      m.steer=b.steer
      b.gripUse=clamp(Math.max(Math.hypot(b.ax,b.ay)/(mu*11.8),this.touge!.sliding?.8+Math.abs(this.touge!.slip)*.9:0),0,1.2)
    }
    b.contact?.step(b,m.x,m.z,m.yaw,dt)
    // A damaged powertrain limits engine torque, never the momentum
    // exchanged with the other body. Let the tyres stop the wreck first.
    // The bumper can be stationary while the cabin is still compressing.
    // Keep recovery braking available through the subsequent rebound.
    if(this.exchange?.recovering&&b.u===0&&b.contact?.diagnostics.phase==='free')this.exchange.endRecovery()
    if(m.limping&&!this.exchange?.recovering)b.u=clamp(b.u,-2.5,m.wear.limp)
    let turn=b.r*dt
    if(turn&&clearTurn&&!clearTurn(m,m.yaw+turn)){
      // A blocked parking turn must not accumulate the sideways velocity
      // of a yaw that never took place. Let the driver back out straight.
      turn=0;b.r=0
      if(b.u<2.6&&Math.abs(b.v)<1.5){b.v=0;this.constrained=true}
    }
    const mid=m.yaw+turn*.5,sn=Math.sin(mid),cs=Math.cos(mid)
    if(this.rack)this.exchange!.guideReverse(b,m,sn,cs,clearTurn)
    const dx=(b.u*sn+b.v*cs)*dt,dz=(b.u*cs-b.v*sn)*dt
    const step=b.u*dt
    const delta={x:dx,y:step*grade,z:dz}
    const actual=physics.move(m,delta,undefined,{width:m.width,length:m.length,
      yaw:m.yaw+turn,fromYaw:m.yaw,grade,witness:!!this.exchange})
    let transfer:number|undefined
    if(actual.strike&&this.exchange&&!actual.turnBlocked){
      const fraction=clamp(Math.hypot(actual.x,actual.z)/(Math.hypot(dx,dz)||1),0,1)
      if(this.manifold&&skinOnly(m,actual.strike.box,dx,dz,turn)){
        b.normalImpulse=0;b.sprung!.accept(fraction);transfer=0
      }else transfer=this.exchange.hit(b,actual.strike,mid,m.x+actual.x,m.z+actual.z,fraction)
    }
    const lost=transfer??(racing&&b.u>2.5?this.scrape(b,mid,dx,dz,actual):undefined)??resolveSweep(b,mid,m.width,m.length,dx,dz,actual,dt,m.x,m.z)
    if(lost>0)applyImpact(m,lost)
    const along=actual.x*sn+actual.z*cs,side=actual.x*cs-actual.z*sn
    const ratio=b.cage?.withdraw(along,side,turn)??1
    m.x+=actual.x*ratio;m.z+=actual.z*ratio
    if(!actual.turnBlocked)m.yaw=wrap(m.yaw+turn)
    b.rollWheels(along,side,actual.turnBlocked?0:turn,!!cmd.handbrake)
    m.distance+=along
    // Held fast with the wheels turning, whatever holds it: speed that never
    // became movement must not build up and fire the car off once it is free.
    this.held=racing&&step>.001&&along<step*.1?this.held+1:0
    if(this.held>9){b.u=Math.max(0,along/dt);b.v=side/dt}
    if(b.cage?.frameImpulse)b.normalImpulse=b.cage.frameImpulse
    if(this.inertia&&this.exchange?.recovering){
      const powered=!m.limping&&!actual.turnBlocked&&!b.cage?.loading&&!request.handbrake&&
        !request.braking&&Math.abs(cmd.forward??0)>=.05&&request.torque*along>0&&lost<=2.3
      this.exchange.powerClear(m,powered?Math.abs(along)*ratio:0,b.base,
        !b.normalImpulse&&!lost&&b.contact?.diagnostics.phase==='free')
    }
    m.speed=b.driverSpeed
    this.lastX=m.x;this.lastZ=m.z;this.lastYaw=m.yaw
  }
}
