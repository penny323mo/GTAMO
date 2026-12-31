/** A blow thrown from a few steps away: run in on the opponent first, then
 * strike. Real strides cover the ground, never a slide. */
type Spot={x:number;z:number}
export type Foe=Spot&{y:number;visible:boolean}
/** Within this the ordinary step-in reaches. */
export const near=2.2
const far=4.8,patience=.95
export class RunIn<T extends Foe>{
  who?:T
  kick=false
  private left=0
  /** Whether somebody is to be run at. A foe already in reach comes first. */
  begin(p:Spot&{y:number},foes:Iterable<T>,kick:boolean,stick:number|undefined,clear:(who:T)=>boolean){
    this.who=undefined
    let best:T|undefined,score=Infinity
    for(const n of foes){
      const dx=n.x-p.x,dz=n.z-p.z,d=Math.hypot(dx,dz)
      if(!n.visible||d>far||Math.abs(n.y-p.y)>.7)continue
      const off=stick===undefined?1:Math.cos(Math.atan2(dx,dz)-stick)
      if(off<.55)continue
      if(d<=near)return false
      const s=d+(1-off)*4
      if(s<score&&clear(n)){best=n;score=s}
    }
    if(!best)return false
    this.who=best;this.kick=kick;this.left=patience
    return true
  }
  /** 'run' while closing, 'strike' once in reach, undefined when it is off. */
  step(p:Spot,dt:number,stick:number|undefined,stop:boolean):'run'|'strike'|undefined{
    const n=this.who
    if(!n)return
    const dx=n.x-p.x,dz=n.z-p.z,d=Math.hypot(dx,dz)
    this.left-=dt
    // Pulling the stick away from him calls it off.
    if(stop||!n.visible||d>far+1||stick!==undefined&&Math.cos(Math.atan2(dx,dz)-stick)<.2){this.who=undefined;return}
    if(d<=near-.1){this.who=undefined;return 'strike'}
    if(this.left<=0){this.who=undefined;return}
    return 'run'
  }
  heading(p:Spot){const n=this.who;return n&&Math.atan2(n.x-p.x,n.z-p.z)}
  drop(){this.who=undefined}
}
