import {paceStep} from './stride-pace.ts'
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v))
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))

/** What a recorded change of pace needs to know: how far the body has gone in
 * it and how far it still has to go, so that the picture follows the ground. */
export type Shift={
  kind:'setoff'|'pullup'|'turnback';serial:number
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
    else if(goal>2.4&&v<.4&&!s)this.begin('setoff',want,want,0)
    s=this.now
    const n=paceStep(vx,vz,yaw,ux,uz,goal,dt),speed=Math.hypot(n.vx,n.vz)
    if(s?.kind==='pullup'){
      if(goal>0)this.now=undefined
      else{s.left=restIn(speed);if(speed<.05)s.rest+=dt;if(s.rest>.9)this.now=undefined}
    }else if(s){
      s.gone+=speed*dt
      // Up against a wall nobody gets going.
      this.stuck=v<speed*.3&&s.gone>.15?this.stuck+dt:0
      if(goal<=2.4||s.gone>1.5||this.stuck>.15)this.now=undefined
    }
    return n
  }
}
