import type {Position} from '../world/types.ts'
import {Patrol,type Orders} from './patrol.ts'
import type {Suspect} from './police.ts'
import type {Traffic} from './traffic.ts'

type World=Pick<Orders,'open'|'clear'|'damage'|'ram'>&{traffic:Traffic|undefined}
/** How far ahead the ringleader has to get to be gone for good. */
export const lostAt=185

/** The ringleader at the wheel. Runs from corner to corner, drives harder
 * with the player on the bumper, and gives up once shaken enough. */
export class Getaway{
  car?:Patrol
  /** 1 fresh, 0 gives up. Blows cost most, close company wears it down. */
  nerve=1
  /** Seconds beyond reach. */
  adrift=0
  private readonly world:World
  private readonly orders:Orders
  private worn=0
  private pick=0
  private turn=1
  private gap=30
  constructor(world:World){
    this.world=world
    const run=this
    this.orders={at:{x:0,y:0,z:0,yaw:0,speed:0,driving:false},seen:false,
      // Top speed eases with the distance, so that a mistake can be made good:
      // about 58, 52, 47 and 38 km/h on a straight.
      get stars(){return run.gap<18?1.6:run.gap<45?.7:run.gap<90?-.25:-1.8},
      plan:(a,b)=>world.traffic?.plan(a,b),open:world.open,clear:world.clear,damage:world.damage,ram:world.ram}
  }
  get stopped(){return this.nerve<=0&&!!this.car&&Math.abs(this.car.speed)<.6}
  get lost(){return this.adrift>9}
  /** Pull out of a side street near the player, out of sight if possible. */
  start(me:Suspect){
    const sim=this.world.traffic
    if(!sim||this.car)return !!this.car
    const list=[...sim.corners(me,32,95)].map(p=>({p,score:Math.hypot(p.x-me.x,p.z-me.z)+(this.world.clear(me,{...p,y:me.y})?45:0)})).sort((a,b)=>a.score-b.score)
    for(const {p} of list.slice(0,10)){
      if(sim.cars.some(c=>Math.hypot(c.x-p.x,c.z-p.z)<9))continue
      const goal=this.away(sim,{...p,y:me.y},me)
      if(!goal)continue
      const lane=sim.plan(p,goal)
      if(!lane||lane.metres<60)continue
      Object.assign(this.orders.at,goal)
      this.car=new Patrol(33_000_000_001,lane,this.orders)
      this.car.livery='plain';this.car.siren=false
      sim.enter(this.car)
      return true
    }
    return false
  }
  private away(sim:Traffic,from:Position&{y:number;yaw?:number},me:Position){
    const mine=Math.hypot(from.x-me.x,from.z-me.z)
    const list=[...sim.corners(from,95,175)].map((p,i)=>({p,score:Math.hypot(p.x-me.x,p.z-me.z)-mine+(i*7919+this.turn*31)%60})).sort((a,b)=>b.score-a.score)
    this.turn++
    for(const {p} of list.slice(0,8)){
      const lane=sim.plan(from,p)
      if(lane&&lane.metres<340)return {x:p.x,z:p.z}
    }
  }
  step(dt:number,me:Suspect){
    const sim=this.world.traffic,c=this.car
    if(!sim||!c)return
    this.gap=Math.hypot(c.x-me.x,c.z-me.z)
    const d=Math.min(1,this.world.damage(c))
    if(d>this.worn){this.nerve-=Math.max(.16,(d-this.worn)*1.4);this.worn=d}
    if(me.driving&&this.gap<17)this.nerve-=dt/42
    // Boxed in for good, whether by the player or by the street.
    if(c.stalled>5)this.nerve-=dt/3
    if(this.nerve<=0){this.nerve=0;c.parkedUp=true;return}
    this.adrift=this.gap>lostAt?this.adrift+dt:0
    this.pick-=dt
    const at=this.orders.at
    if(this.pick<=0&&(Math.hypot(at.x-c.x,at.z-c.z)<48||c.stalled>2)){
      const goal=this.away(sim,c,me)
      if(goal)Object.assign(at,goal)
      this.pick=1.5
    }
  }
  clear(){
    if(this.car)this.world.traffic?.leave(this.car)
    this.car=undefined;this.nerve=1;this.adrift=this.worn=this.pick=0;this.gap=30
  }
}
