import {saloon,type AxleBody} from './axle-dynamics.ts'
import type {DriverInput} from './motor.ts'
import {clamp} from '../world/types.ts'

/** The Owner's own racing game drives this way (Touge Run, CarDynamics and
 * ArcadeCar). The nose answers first, the body follows it through a small
 * slip angle, and a car pushed past its tyres slides and gathers itself up.
 * Same constants as its street saloon, with a city top speed. SI units.
 * Here + is left for yaw, steering and sideways speed. */
export const street={
  top:38,span:46,engine:8.2,brake:11,drag:.0012,rolling:.15,coast:.55,
  slew:2.6,lock:.55,lockFast:.14,response:8,maxYaw:2.6,lateral:11.5,lift:.14,trail:.08,
  grip:9,slide:2.3,liftGrip:1.4,counter:2.5,scrub:.04,slideScrub:.035,
  kick:1.4,handbrake:3,slideFrom:11,slideGain:1.6,slideLateral:22,enter:8*Math.PI/180,exit:4*Math.PI/180,
  maxSlip:48*Math.PI/180,initiate:.6,recovery:.3,autoSteer:.8,brakeSteer:.3,release:.12,
  boost:1.6,boostAfter:.9,boostMost:1.5,
  wallGap:.32,wallLoss:.72,wallScrape:2.8,wallYaw:.5,wallAlign:2.4
} as const
const s=street
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
const toward=(a:number,b:number,d:number)=>a+clamp(b-a,-d,d)
export type Slide='grip'|'start'|'slide'|'gather'

export class TougeDrive{
  phase:Slide='grip'
  /** Angle between where the car points and where it goes. */
  slip=0
  boost=0
  /** Closing speed of the last separate blow, for sparks, sound and the lens. */
  blow=0
  private time=0
  private settled=0
  private gap=0
  private nx=0
  private nz=0
  private peak=0
  private load=0
  private crash=0
  /** Yaw rate to go back to once the wall has turned the nose this step. */
  private own?:number
  /** Time left in which the tyres have not caught the car again after a blow. */
  private loose=0
  get sliding(){return this.phase==='slide'||this.phase==='start'}
  get scraping(){return this.gap>0}
  reset(){
    this.phase='grip';this.slip=this.boost=this.blow=this.time=this.settled=0
    this.gap=this.peak=this.load=this.crash=this.loose=0;this.own=undefined
  }
  private to(phase:Slide){this.phase=phase;this.time=this.settled=0}

  private change(b:AxleBody,steer:number,cmd:DriverInput,brake:number,beta:number,dt:number){
    const fast=b.u>s.slideFrom,hard=Math.abs(steer),hand=!!cmd.handbrake&&hard>.2
    const start=fast&&(hand||!cmd.assist&&(brake>.3&&hard>s.brakeSteer||hard>s.autoSteer))
    const kick=s.kick*(hand?.5:.32)
    if(this.phase==='grip'){
      if(start){this.to('start');b.r+=Math.sign(steer)*kick}
      else if(Math.abs(beta)>s.enter&&fast)this.to('slide')
    }else if(this.phase==='start'){
      if(Math.abs(beta)>=s.enter)this.to('slide')
      else if(this.time>s.initiate)this.to('gather')
    }else if(this.phase==='slide'){
      const easing=Math.abs(beta)<s.exit||hard<s.release&&!cmd.handbrake
      this.settled=easing?this.settled+dt:0
      if(this.settled>.16||b.u<s.slideFrom*.6){
        if(this.settled>.16&&this.time>=s.boostAfter)this.boost=Math.min(this.time*.7,s.boostMost)
        this.to('gather')
      }
    }else if(start&&this.time>.12){this.to('start');b.r+=Math.sign(steer)*kick}
    else if(this.time>=s.recovery&&Math.abs(beta)<s.enter)this.to('grip')
  }
  private hold(steer:number,throttle:number,beta:number){
    let g:number=s.grip
    if(this.phase==='start')g=s.slide*.8
    else if(this.phase==='slide'){
      g=s.slide*(s.liftGrip+(1-s.liftGrip)*throttle)
      g*=1+s.counter*Math.max(0,-steer*Math.sign(beta))
    }else if(this.phase==='gather')g=s.slide+(s.grip-s.slide)*clamp(this.time/s.recovery,0,1)
    return this.phase==='grip'?g:g+(s.grip-g)*smooth(s.maxSlip*.75,s.maxSlip,Math.abs(beta))
  }

  /** One forward step. wet is the share of dry grip, power and top come from
   * the damage model. Sideways speed enters as the lag behind the new heading. */
  step(b:AxleBody,yaw:number,cmd:DriverInput,dt:number,grade=0,wet=1,power=1,top=1){
    this.time+=dt
    if(this.own!==undefined){b.r=this.own;this.own=undefined}
    if(b.struck){
      if(b.struck>2.3)this.loose=Math.max(this.loose,Math.min(.9,b.struck*.065))
      b.struck=0;this.boost=0
    }
    this.loose=Math.max(0,this.loose-dt)
    const steer=-clamp(cmd.right??0,-1,1),ask=clamp(cmd.forward??0,-1,1)
    const brake=cmd.brake||ask<0&&b.u>0?1:0,throttle=brake?0:Math.max(0,ask)*(this.loose?.25:1)
    const limit=s.lock+(s.lockFast-s.lock)*clamp(Math.abs(b.u)/s.span,0,1)
    b.steer=clamp(toward(b.steer,steer*limit,s.slew*dt),-limit,limit)
    if(!b.wheelCount&&b.sampleCount){b.r*=Math.exp(-1.5*dt);return}
    const before=Math.hypot(b.u,b.v)
    // beta is + when the car travels to the right of its nose, as in a left turn.
    let beta=before>1&&b.u>.5?Math.atan2(-b.v,b.u):0
    this.change(b,steer,cmd,brake,beta,dt)
    const grip=this.hold(steer,throttle,beta)*wet*(this.loose?.25:1)
    const v=Math.max(Math.abs(b.u),.5)
    let want=b.u/b.base*Math.tan(b.steer)
    const cap=wet*(this.sliding?s.slideLateral:s.lateral*(1+(1-throttle)*s.lift+brake*s.trail))/v
    want=clamp(this.sliding?want*s.slideGain:want,-cap,cap)
    if(Math.abs(beta)>s.maxSlip*.8&&Math.sign(want)===Math.sign(beta))
      want*=clamp((s.maxSlip-Math.abs(beta))/(s.maxSlip*.2),0,1)
    b.r=clamp(b.r+(want-b.r)*(1-Math.exp(-(this.loose?1.4:s.response)*dt)),-s.maxYaw,s.maxYaw)
    this.align(b,yaw,steer,dt)
    // The world velocity stays where it was while the nose turns under it.
    const turn=b.r*dt
    if(b.u>.5&&before>1){
      beta+=turn
      const next=beta*Math.exp(-grip*dt)
      const speed=before*Math.max(0,1-(this.sliding?s.slideScrub:s.scrub)*Math.abs(beta-next))
      b.u=speed*Math.cos(next);b.v=-speed*Math.sin(next)
      this.slip=next
    }else{b.v*=Math.exp(-2*s.grip*dt);this.slip=0}
    this.along(b,throttle,brake,cmd,dt,grade,wet,power,top)
  }
  private along(b:AxleBody,throttle:number,brake:number,cmd:DriverInput,dt:number,grade:number,wet:number,power:number,top:number){
    this.boost=brake||cmd.handbrake?0:Math.max(0,this.boost-dt)
    const most=s.top*top,x=clamp(Math.max(0,b.u)/most,0,1)
    const drive=s.engine*throttle*power*(1-x**1.6)*(this.boost?s.boost:1)*(1+wet)/2
    let resist=s.brake*brake*wet+s.drag*b.u*b.u+s.rolling
    if(cmd.handbrake)resist+=s.handbrake*wet
    if(!throttle&&!brake)resist+=s.coast*clamp(b.u/6,.3,1)
    let u=b.u+(drive-grade*9.81)*dt
    u=toward(u,0,resist*dt)
    if(Math.abs(u)<.3&&!throttle&&Math.abs(grade)*9.81<1.5)u=0
    b.u=Math.min(u,most*1.15)
    if(!b.u){b.v=0;b.r=0}
  }

  /** Pressed against a wall the nose is turned along it, so a car runs on
   * instead of stopping dead against every kerbside rail. */
  private align(b:AxleBody,yaw:number,steer:number,dt:number){
    this.gap=Math.max(0,this.gap-dt)
    this.crash=Math.max(0,this.crash-dt);this.load=Math.max(0,this.load-7.5*dt)
    const grind=smooth(1.15,3.5,this.load)*(this.gap>s.wallGap-.05?1:0)
    if(this.crash>0||grind)b.u*=Math.exp(-s.wallScrape*dt*Math.max(this.crash>0?1:0,grind))
    if(!this.gap)return
    const sn=Math.sin(yaw),cs=Math.cos(yaw)
    const along=this.nx*sn+this.nz*cs,side=this.nx*cs-this.nz*sn,free=Math.abs(steer)<.15
    if(along>=(free?-.002:-.05)||1-along*along<.0225)return
    const turn=Math.atan2(-along*side,1-along*along)
    const rate=clamp(turn/dt,-s.wallAlign,s.wallAlign)
    if(rate*b.r<rate*rate){this.own=b.r*rate>0?b.r:0;b.r=rate}
  }

  /** The sweep has stopped the hull at a wall. Take out only the speed into
   * it, then charge friction and a crash in proportion to the blow. */
  wall(b:AxleBody,yaw:number,nx:number,nz:number){
    const sn=Math.sin(yaw),cs=Math.cos(yaw)
    const along=nx*sn+nz*cs,side=nx*cs-nz*sn
    const into=Math.max(0,-b.u*along-b.v*side)
    if(into<=.03)return 0
    const speed=Math.hypot(b.u,b.v)
    b.u+=along*into;b.v+=side*into
    const same=this.gap>0&&this.nx*nx+this.nz*nz>.5
    const strike=!same&&into>.5||same&&into>=7.5&&(this.peak<7.5||into>this.peak+5)
    this.nx=nx;this.nz=nz;this.gap=s.wallGap;this.boost=0
    this.peak=same?Math.max(this.peak,into):into
    if(strike){
      const hard=smooth(1,6,into),left=Math.hypot(b.u,b.v)
      const keep=Math.max(.44,1-s.wallLoss*into/(left+into)*hard)
      b.u*=keep;b.v*=keep;b.r*=1+(s.wallYaw-1)*hard
      // A square hit throws the car back off the wall instead of gluing it there.
      const back=.12*into*smooth(3,9,into)
      b.u+=along*back;b.v+=side*back
      const steep=smooth(.43,.68,into/Math.max(speed,.01))
      this.crash=Math.max(this.crash,.55*smooth(7.5,12,into)*Math.max(steep,smooth(10.5,14,into),smooth(260,405,into*speed)))
      this.blow=into
    }
    this.load=Math.min(this.load+Math.min(into,1),3.5)
    b.normalImpulse=into*saloon.mass
    return into
  }
}
