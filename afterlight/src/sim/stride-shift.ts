import {paceStep} from './stride-pace.ts'
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v))
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))

/** What a recorded change of pace needs to know: how far the body has gone in
 * it and how far it still has to go, so that the picture follows the ground. */
export type Shift={
  kind:'setoff'|'pullup'|'turnback'|'walkoff'|'walkstop';serial:number
  /** Metres covered since it began, or since the turning point. */
  gone:number
  /** Metres to the stop or the turning point. */
  left:number
  /** Seconds since the body came to rest. */
  rest:number
  /** World heading it began with, and the one it ends with. */
  from:number;to:number
  /** Turns to the left, 1, or to the right, -1. */
  side:1|-1
}
const brakeTurn=13,footDown=.05
/** A walk comes and goes within a step or so, metres a second each second. */
export const stroll={off:5,stop:4.2}
export const stops=(kind:Shift['kind'])=>kind==='pullup'||kind==='walkstop'
/** Metres a body still covers once the stick is let go. */
export const restIn=(v:number)=>v>1.2?(v*v-1.44)/22+1.44/14:v*v/14

/** Setting off, pulling up and turning back, each as one deed with a planted foot. */
export class StrideShift{
  now?:Shift
  private serial=0
  private stuck=0
  reset(){this.now=undefined;this.stuck=0}
  private begin(kind:Shift['kind'],from:number,to:number,left:number){
    this.stuck=0
    this.now={kind,serial:++this.serial,gone:0,left,rest:0,from,to,side:wrap(to-from)<0?-1:1}
  }
  step(vx:number,vz:number,yaw:number,ux:number,uz:number,goal:number,dt:number):{vx:number;vz:number;yaw:number}{
    const v=Math.hypot(vx,vz),way=v>.15?Math.atan2(vx,vz):yaw,want=goal>0?Math.atan2(ux,uz):way,off=wrap(want-way)
    let s=this.now
    if(s?.kind==='turnback'){
      const back=s.left<=0
      // Another thought half way: the stick no longer asks for this turn.
      if(goal>0&&Math.abs(wrap(want-s.to))>.9||goal<=0&&back){this.now=s=undefined}
      else if(!back||s.rest<footDown){
        // Weight into the outside foot until the ground gives nothing more, then a moment on it.
        const n=back?0:Math.max(0,v-brakeTurn*dt),line=v>.15?way:s.from
        s.left=back?0:n<.2?0:n*n/(2*brakeTurn)
        if(back)s.rest+=dt
        if(goal<=0&&!back&&n<.2)this.now=undefined
        if(goal>0)s.to=want
        const speed=n<.2?0:n
        return {vx:Math.sin(line)*speed,vz:Math.cos(line)*speed,yaw:yaw+clamp(wrap(s.to-yaw),-(back?14:3)*dt,(back?14:3)*dt)}
      }
    }
    if(goal>2.4&&v>2&&Math.abs(off)>2&&s?.kind!=='turnback'){this.begin('turnback',way,want,v*v/(2*brakeTurn));return this.step(vx,vz,yaw,ux,uz,goal,dt)}
    if(goal<=0&&v>2.4&&s?.kind!=='pullup')this.begin('pullup',way,way,restIn(v))
    else if(goal<=0&&v>.7&&v<=2.4&&(!s||!stops(s.kind)))this.begin('walkstop',way,way,v*v/(2*stroll.stop))
    else if(goal>2.4&&(v<.4&&!s||s?.kind==='walkoff'&&s.gone<.12))this.begin('setoff',want,want,0)
    else if(goal>.5&&goal<=2.4&&v<.3&&!s)this.begin('walkoff',want,want,0)
    s=this.now
    const n=paceStep(vx,vz,yaw,ux,uz,goal,dt)
    let speed=Math.hypot(n.vx,n.vz)
    const calm=s?.kind==='walkstop'&&goal<=0?Math.max(0,v-stroll.stop*dt):s?.kind==='walkoff'&&speed>v?Math.min(speed,v+stroll.off*dt):undefined
    if(calm!==undefined){const line=speed>.001?Math.atan2(n.vx,n.vz):way;speed=calm;n.vx=Math.sin(line)*calm;n.vz=Math.cos(line)*calm}
    if(s&&stops(s.kind)){
      if(goal>0)this.now=undefined
      else{s.left=s.kind==='walkstop'?speed*speed/(2*stroll.stop):restIn(speed);if(speed<.05)s.rest+=dt;if(s.rest>.9)this.now=undefined}
    }else if(s){
      s.gone+=speed*dt
      // Up against a wall nobody gets going.
      this.stuck=v<speed*.3&&s.gone>.15?this.stuck+dt:0
      if((s.kind==='walkoff'?goal<=0||goal>2.4||s.gone>1.15:goal<=2.4||s.gone>1.5)||this.stuck>.15)this.now=undefined
    }
    return n
  }
}

/** Passers-by are moved by the street, not by a stick. This one watches how fast somebody goes
 * and tells when that is a first step after standing, or a walk easing to a halt. */
export class StrollWatch{
  now?:Shift
  private serial=0
  private stood=0
  private last=0
  reset(){this.now=undefined;this.stood=this.last=0}
  step(v:number,yaw:number,dt:number){
    if(!(dt>0))return this.now
    let s=this.now
    const fall=(this.last-v)/dt
    if(s?.kind==='walkoff'){s.gone+=v*dt;if(v<.05||v>2.4||s.gone>1.15||Math.abs(wrap(yaw-s.from))>1.2)s=undefined}
    else if(s){s.left=v*v/(2*stroll.stop);if(v<.05)s.rest+=dt;if(v>this.last+.05||s.rest>.9)s=undefined}
    const begin=(kind:Shift['kind'],left:number)=>{s={kind,serial:++this.serial,gone:0,left,rest:0,from:yaw,to:yaw,side:1}}
    if(!s&&this.stood>.25&&v>.02&&v<1)begin('walkoff',0)
    else if((!s||s.kind==='walkoff')&&v>.5&&v<1.5&&fall>2&&fall<8)begin('walkstop',v*v/(2*stroll.stop))
    this.stood=v<.05?this.stood+dt:0;this.last=v
    return this.now=s
  }
}
