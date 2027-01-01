import type {Position} from '../world/types.ts'
import {Patrol,type Orders} from './patrol.ts'
import type {Suspect} from './police.ts'
import type {Lane,Traffic} from './traffic.ts'

type World=Pick<Orders,'open'|'clear'|'damage'|'ram'>&{traffic:Traffic|undefined}
/** How far ahead the ringleader has to get to be gone for good. */
export const lostAt=185

/** The ringleader at the wheel. Runs from corner to corner, drives harder
 * with the player on the bumper, and gives up once shaken enough. */
export class Getaway{
  car?:Patrol
  /** 1 fresh, 0 gives up. Blows cost most, close company wears it down. */
  nerve=1
  /** The pursuer's car is finished. He thinks he is clear and slows down, so that it can still be settled. */
  private lame=false
  /** Seconds beyond reach. */
  adrift=0
  private readonly world:World
  private readonly orders:Orders
  private worn=0
  private pick=0
  private turn=1
  private gap=30
  /** Seconds of being followed. A long pursuit wears any driver down. */
  private hunted=0
  /** Seconds since setting off with the player anywhere within reach. */
  private chase=0
  /** Seconds the pursuer has been standing still. */
  private waiting=0
  private readonly stood={x:Infinity,z:0}
  /** Where the car last got away from, and for how long it has only shuffled about since. */
  private pen={x:Infinity,z:Infinity,time:0}
  /** Where he means to go, in order. At the end of it he has nowhere left to run. */
  course:readonly Position[]=[]
  private leg=0
  private get spent(){return this.course.length>0&&this.leg>=this.course.length}
  /** Only somebody close by makes him stop. Followed from afar he tires and slows instead. */
  private readonly near:boolean
  /** Keeps two runaways on the same streets apart. */
  private readonly id:number
  constructor(world:World,near=false,id=33_000_000_001){
    this.world=world;this.near=near;this.id=id
    const run=this
    this.orders={at:{x:0,y:0,z:0,yaw:0,speed:0,driving:false},seen:false,
      // Top speed eases with the distance, so that a mistake can be made good:
      // about 66, 60, 50, 38 and 29 km/h on a straight.
      get stars(){return run.beat?-2.6:run.lame&&run.gap>22?-5:run.gap<18?3.1:run.gap<45?2:run.gap<90?.3:run.gap<130?-1.8:-3.3},
      plan:(a,b)=>world.traffic?.plan(a,b),open:world.open,clear:world.clear,damage:world.damage,ram:world.ram}
  }
  /** At the end of his tether, the engine failing, with nobody near enough to stop for. */
  get beat(){return this.near&&this.nerve<=.08}
  get stopped(){return this.nerve<=0&&!!this.car&&Math.abs(this.car.speed)<.6}
  get lost(){return this.adrift>9}
  /** Pull out of a side street near the player, out of sight if possible. */
  start(me:Suspect){
    const sim=this.world.traffic
    if(!sim||this.car)return !!this.car
    const list=[...sim.corners(me,32,95)].map(p=>({p,score:Math.hypot(p.x-me.x,p.z-me.z)+(this.world.clear(me,{...p,y:me.y})?45:0)+
      // Off ahead of the player's bonnet, not behind in a one way street.
      (me.driving?50*(1-((p.x-me.x)*Math.sin(me.yaw)+(p.z-me.z)*Math.cos(me.yaw))/(Math.hypot(p.x-me.x,p.z-me.z)||1)):0)})).sort((a,b)=>a.score-b.score)
    let spare:{lane:Lane;goal:Position}|undefined
    for(const {p} of list.slice(0,this.near?24:10)){
      if(sim.cars.some(c=>Math.hypot(c.x-p.x,c.z-p.z)<9))continue
      const goal=this.away(sim,{...p,y:me.y},me)
      if(!goal)continue
      const lane=sim.plan(p,goal)
      if(!lane||lane.metres<60)continue
      // Not off by turning in the road or straight past the player: try the other corners first.
      if(this.near&&!this.clean(lane,me)){spare??={lane,goal};continue}
      return this.off(sim,lane,goal)
    }
    return !!spare&&this.off(sim,spare.lane,spare.goal)
  }
  /** Whether the first stretch leads away from the player with no sharp turn at the start and room to spare on both sides. */
  private clean(lane:Lane,me:Position){
    const from=lane.samples[0].s
    return lane.samples.every(p=>{
      const s=p.s-from,wide=(k:number)=>this.world.open(p.x+Math.cos(p.yaw)*k,p.y,p.z-Math.sin(p.yaw)*k)
      return s>90||Math.hypot(p.x-me.x,p.z-me.z)>16&&(s>25||Math.abs(p.bend)<.12)&&wide(1.7)&&wide(-1.7)
    })
  }
  private off(sim:Traffic,lane:Lane,goal:Position){
    Object.assign(this.orders.at,goal)
    this.car=new Patrol(this.id,lane,this.orders)
    this.car.livery='plain';this.car.siren=false
    sim.enter(this.car)
    return true
  }
  /** Shut in between parked cars where nobody can see: carry on from the next corner. */
  private reroute(sim:Traffic,me:Suspect){
    const old=this.car!
    for(const p of [...sim.corners(old,12,70)].sort((a,b)=>Math.hypot(a.x-old.x,a.z-old.z)-Math.hypot(b.x-old.x,b.z-old.z)).slice(0,8)){
      const d=Math.hypot(p.x-me.x,p.z-me.z)
      if(d<28||d>120||this.world.clear(me,{...p,y:me.y})||sim.cars.some(c=>c!==old&&Math.hypot(c.x-p.x,c.z-p.z)<9))continue
      const goal=this.away(sim,{...p,y:me.y},me),lane=goal&&sim.plan(p,goal)
      if(!goal||!lane||lane.metres<60)continue
      Object.assign(this.orders.at,goal)
      sim.leave(old)
      this.car=new Patrol(this.id+this.turn,lane,this.orders)
      this.car.livery='plain';this.car.siren=false;this.worn=0
      sim.enter(this.car);this.pen.time=0
      return true
    }
    return false
  }
  /** The next place on the way that can be driven to. */
  private onward(sim:Traffic,from:Position&{yaw?:number}){
    for(;this.leg<this.course.length;this.leg++){
      const p=this.course[this.leg]
      if(Math.hypot(p.x-from.x,p.z-from.z)<48)continue
      const lane=sim.plan(from,p)
      if(lane&&lane.metres>30)return {x:p.x,z:p.z}
    }
  }
  private away(sim:Traffic,from:Position&{y:number;yaw?:number},me:Position,astray=false){
    const next=astray?undefined:this.onward(sim,from)
    if(next)return next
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
    this.gap=Math.hypot(c.x-me.x,c.z-me.z);this.lame=this.near&&!!me.limping
    const d=Math.min(1,this.world.damage(c))
    if(d>this.worn){this.nerve-=Math.max(.16,(d-this.worn)*1.4);this.worn=d}
    this.waiting+=dt
    if(me.driving&&Math.hypot(me.x-this.stood.x,me.z-this.stood.z)>5){this.stood.x=me.x;this.stood.z=me.z;this.waiting=0}
    // Someone who has given up following frightens nobody.
    const after=me.driving&&this.waiting<6
    if(after&&this.gap<17)this.nerve-=dt/(this.near?80:42)
    if(after&&this.spent&&this.gap<140)this.nerve-=dt/9
    if(after&&this.gap<150&&(this.hunted+=dt)>(this.near?110:65))this.nerve-=dt/85
    // However ragged the pursuit, it comes to an end.
    if(me.driving&&this.gap<lostAt&&(this.chase+=dt)>150)this.nerve-=dt/40
    // Boxed in for good, whether by the player or by the street.
    if(c.stalled>5&&(after||this.gap<45))this.nerve-=dt/3
    if(this.near&&this.gap>30)this.nerve=Math.max(.05,this.nerve)
    if(this.nerve<=0){this.nerve=0;c.parkedUp=true;return}
    if(Math.hypot(c.x-this.pen.x,c.z-this.pen.z)>14)this.pen={x:c.x,z:c.z,time:0}
    else this.pen.time+=dt
    if(this.pen.time>4.5&&this.gap>30&&!this.world.clear(me,c)&&this.reroute(sim,me))return
    // In plain view it has simply run into a jam, and that is the end of it.
    if(this.pen.time>9&&(after||this.gap<45))this.nerve-=dt/3
    else if(this.pen.time>14)this.nerve-=dt/5
    this.adrift=this.gap>lostAt||!after&&this.waiting>20&&this.gap>60?this.adrift+dt:0
    this.pick-=dt
    const at=this.orders.at
    if(this.pick<=0&&(Math.hypot(at.x-c.x,at.z-c.z)<48||c.stalled>2)){
      // Wedged: any other way out first, then back to the plan.
      const goal=this.away(sim,c,me,c.stalled>2)
      if(goal)Object.assign(at,goal)
      this.pick=c.stalled>2?4:1.5
    }
  }
  clear(){
    if(this.car)this.world.traffic?.leave(this.car)
    this.car=undefined;this.nerve=1;this.adrift=this.worn=this.pick=0;this.pen.x=Infinity;this.gap=30;this.hunted=this.chase=this.waiting=this.leg=0;this.stood.x=Infinity
  }
}
