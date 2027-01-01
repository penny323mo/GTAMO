import type {Position} from '../world/types.ts'
import {Actor} from './actor.ts'
import {Patrol,type Orders} from './patrol.ts'
import type {Traffic} from './traffic.ts'

export type Suspect=Position&{y:number;yaw:number;speed:number;driving:boolean;
  /** At the wheel of a car that will hardly go any more. */
  limping?:boolean
  /** The vehicle being driven. */
  ride?:object}
export type Offence='theft'|'jack'|'assault'|'knockdown'|'officer'|'blow'|'crash'
/** Heat for each offence seen on the street. A full point is a star. */
export const heat:Record<Offence,number>={theft:.55,jack:1,assault:.55,knockdown:1,officer:1,blow:.16,crash:.36}
export type World=Pick<Orders,'open'|'clear'|'damage'|'ram'>&{traffic:Traffic|undefined;floor(x:number,z:number):number}
type Officer={who:Actor;car:Patrol}
/** Nearest a unit has come to somebody standing still, and seconds without
 * getting any nearer. */
type Effort=Position&{best:number;wait:number}

/** Wanted level, the cars sent after the player, and the arrest. */
export class Police{
  stars=0
  /** 0 to 1 while an officer has the player within reach. */
  grip=0
  /** Seconds since anyone last saw the player. */
  hidden=0
  busted=false
  readonly cars:Patrol[]=[]
  readonly officers:Officer[]=[]
  private points=0
  private calls=0
  private dispatch=0
  private next=1
  /** Where and which way they last had word of the player. The search spreads from here. */
  private readonly trail={x:0,y:0,z:0,yaw:0}
  /** 0 to 1: how much of the search the player has sat out. */
  get cooling(){return this.stars&&!this.busted?Math.min(1,this.hidden/this.patience):0}
  /** Seconds for which the first caller still describes the way taken. */
  private tip=0
  /** Whether any unit has set eyes on the player since the first call, and how
   * long passers-by have gone on ringing in meanwhile. */
  private met=false
  private calling=0
  private readonly world:World
  private readonly orders:Orders
  constructor(world:World){
    this.world=world
    const police=this
    this.orders={at:{x:0,y:0,z:0,yaw:0,speed:0,driving:false},seen:false,get stars(){return police.stars},get mercy(){return police.mercy},
      plan:(a,b)=>world.traffic?.plan(a,b),open:world.open,clear:world.clear,damage:world.damage,ram:world.ram}
  }
  /** Seconds out of sight before the search is called off. */
  get patience(){return (7+4*this.stars)*(1-.2*this.mercy)*(this.disguised?.6:1)}
  /** 0 to 2. Each failed escape shortens the search, and the second sends one car fewer. */
  mercy=0
  private get units(){return Math.max(1,this.stars-(this.mercy>1?1:0))}
  /** An officer who has just been hit loses hold of the player. */
  shaken(){this.grip=0;this.reel=1.6}
  private reel=0
  /** The vehicle on the description that went out. */
  private known?:object
  /** Driving something else than what they look for: they must come close to tell. */
  disguised=false
  /** How often a change of car has thrown them off. */
  switched=0
  /** Nobody looks for this car any more. */
  forget(){if(!this.stars)return;this.evaded++;this.stars=this.calls=this.points=this.grip=this.hidden=0;this.orders.seen=false;this.known=undefined;this.disguised=false}
  /** The player has given up: officers close in and keep hold until it is over. */
  custody=false
  /** Where a car last made headway, and for how long it has not. */
  private pin={x:Infinity,z:Infinity,time:0}
  /** Where the player stood when every way to them had failed. */
  private lost?:Position
  private readonly efforts=new WeakMap<object,Effort>()
  private effort(dt:number,unit:Position,me:Suspect){
    const d=Math.hypot(unit.x-me.x,unit.z-me.z),e=this.efforts.get(unit)??{best:d,wait:0,x:me.x,z:me.z}
    this.efforts.set(unit,e)
    // Holding station behind somebody who keeps moving is a pursuit, not a dead end.
    const moved=Math.hypot(e.x-me.x,e.z-me.z)>9
    if(moved){e.x=me.x;e.z=me.z}
    if(moved||d<e.best-1.5||d>e.best+12||d<3){e.best=d;e.wait=0}else e.wait+=dt
  }
  /** How long the suspect has been driving slowly enough to be cut off. */
  private slow=0
  /** One car gets in front of a slow suspect and brakes; the rest stay behind. */
  private box(dt:number,me:Suspect){
    this.slow=me.driving&&Math.abs(me.speed)<11.5?Math.min(9,this.slow+dt):Math.max(0,this.slow-dt*3)
    const free=this.cars.filter(c=>!c.gone),far=(c:Patrol)=>Math.hypot(c.x-me.x,c.z-me.z)
    let head=free.find(c=>c.heads&&far(c)<42)
    if(this.slow<2.5+1.5*this.mercy||!this.seen)head=undefined
    else head??=free.filter(c=>far(c)<34).sort((a,b)=>far(a)-far(b))[0]
    for(const c of this.cars)c.heads=c===head
  }
  private waited(unit:object){return this.efforts.get(unit)?.wait??0}
  get seen(){return this.orders.seen}
  /** Whether a unit has set eyes on the player since the first call. */
  get found(){return this.met}
  /** How many pursuits have been given up for lost. */
  evaded=0
  /** The streets they are combing while nobody can see the player. */
  get search(){return this.stars&&this.met&&!this.seen&&!this.busted?{x:this.trail.x,z:this.trail.z,r:40+55*this.cooling}:undefined}
  /** Most stars this moment allows. Nobody comes while a staged fight is on,
   * and one patient unit at most before the pursuit the story asks for. */
  ceiling=3
  /** One pile-up is one call: a new star needs a little time after the last,
   * unless an officer is the one hurt. */
  private fresh=0
  report(offence:Offence,at:Suspect){
    // Knocks are part of a pursuit. They only bring the police when none is on.
    if(!this.ceiling||this.stars&&(offence==='crash'||offence==='blow'))return
    this.points+=heat[offence]
    if(this.fresh>0&&offence!=='officer'){this.points=Math.min(.7,this.points);this.hidden=0;return}
    if(this.points>=1){this.points-=1;this.want(this.stars+1,at)}
  }
  /** `grace` is how long before the first car sets out. */
  want(stars:number,at:Suspect,grace=1.2){
    const before=this.stars
    this.stars=Math.min(this.ceiling,Math.max(this.stars,stars))
    if(this.stars>before)this.fresh=9
    if(!before&&this.stars){this.known=at.ride;this.disguised=false;this.dispatch=grace;this.tip=12.8+grace;this.met=false;this.calling=0}
    this.hidden=0;Object.assign(this.orders.at,this.copy(at))
  }
  private copy(p:Suspect){return {x:p.x,y:p.y,z:p.z,yaw:p.yaw,speed:p.speed,driving:p.driving}}
  /** `view` is the camera heading: nobody arrives in front of it up close. */
  step(dt:number,me:Suspect,view:number){
    const sim=this.world.traffic
    if(!sim)return
    this.points=Math.max(0,this.points-dt*.012);this.fresh=Math.max(0,this.fresh-dt)
    if(this.stars>this.ceiling&&!this.busted){this.stars=this.ceiling;if(!this.stars)this.calls=this.points=this.grip=0}
    if(!this.stars){this.disperse(sim,me);return}
    for(const c of this.cars)if(!c.gone)this.effort(dt,c,me)
    for(const o of this.officers)this.effort(dt,o.who,me)
    // Nobody found a way across: they give this spot up until the player
    // moves on. Otherwise both sides look at each other over a hedge for ever.
    if(this.cars.some(c=>!c.gone&&this.waited(c)>16)||this.officers.some(o=>!o.who.beaten&&this.waited(o.who)>14))this.lost={x:me.x,z:me.z}
    if(this.lost&&Math.hypot(this.lost.x-me.x,this.lost.z-me.z)>12)this.lost=undefined
    const eyes=this.lost?[]:[...this.cars.filter(c=>!c.gone).map(c=>({p:c,range:62})),...this.officers.filter(o=>!o.who.beaten).map(o=>({p:o.who,range:32}))]
    // The first callers still have them in view. Later on, a change of car out of sight works.
    if(this.tip>0||!me.ride)this.disguised=false
    else if(!this.disguised&&this.known&&this.known!==me.ride&&!this.orders.seen){this.disguised=true;this.met=true;this.tip=0;this.switched++}
    else if(this.known===me.ride)this.disguised=false
    const far=this.disguised?.3:1
    const seen=eyes.some(({p,range})=>Math.hypot(p.x-me.x,p.z-me.z)<range*far&&this.world.clear(p,me))
    if(seen||this.tip>0){if(me.ride)this.known=me.ride;this.disguised=false}
    // The first moments after the call, the position is known from the caller.
    this.orders.seen=seen
    this.tip-=dt
    let known=true
    if(!this.met)this.calling+=dt
    if(seen){this.met=true;this.hidden=this.tip=0;Object.assign(this.orders.at,this.copy(me))}
    else if(this.tip>0||!this.met&&this.calling<48-14*this.mercy){
      // Nobody loses a pursuit that has not caught up with them yet.
      this.hidden=0;Object.assign(this.orders.at,this.copy(me))}
    else{
      const waiting=!this.cars.some(c=>!c.gone&&Math.hypot(c.x-me.x,c.z-me.z)<170)
      if(!waiting||this.calls>0)this.hidden+=dt
      this.orders.at.speed=0
      known=this.hidden<(waiting?4:1.8)
      // They saw which way the car turned off.
      if(known)Object.assign(this.orders.at,this.copy(me))
      const at=this.orders.at,near=this.cars.find(c=>!c.gone&&Math.hypot(c.x-at.x,c.z-at.z)<13)
      if(near){
        // Nobody there. They know where the player was and which way they went,
        // not where they are now: try the corners ahead of that, further out as time goes by.
        const t=this.trail,out=Math.min(1,this.hidden/this.patience),sx=Math.sin(t.yaw),sz=Math.cos(t.yaw)
        const list=[...sim.corners(t,20,70+70*out)].map(p=>({p,score:((p.x-t.x)*sx+(p.z-t.z)*sz)/(Math.hypot(p.x-t.x,p.z-t.z)||1)})).sort((a,b)=>b.score-a.score)
        const p=list[(this.next++*7919)%Math.max(1,Math.ceil(list.length*(.5+.5*out)))]?.p
        if(p)Object.assign(at,{x:p.x,z:p.z,driving:false})
      }
    }
    if(known)Object.assign(this.trail,{x:me.x,y:me.y,z:me.z,yaw:me.yaw})
    if(this.hidden>this.patience){this.evaded++;this.stars=0;this.calls=0;this.points=0;this.grip=0;return}
    this.box(dt,me)
    this.dispatch-=dt
    const live=this.cars.filter(c=>!c.wrecked)
    if(this.dispatch<=0&&live.length<this.units&&(seen||this.hidden<this.patience*.7)){this.dispatch=this.send(sim,me,view,known?me:this.trail)?3:.7}
    for(const c of live)if(!c.parkedUp){
      const d=Math.hypot(c.x-me.x,c.z-me.z)
      // A unit left far behind, or wedged out of sight, hands over to another.
      // So does one that has dropped out of the chase: somebody closer takes over.
      c.behind=me.driving&&d>90&&Math.abs(me.speed)>4?c.behind+dt:0
      if(d>185||c.behind>7*(1+this.mercy)&&this.hidden<this.patience*.4&&!this.inView(c,me,view)||(c.stalled>7||c.stalled>4&&d>45)&&!this.inView(c,me,view)){this.dismiss(sim,c);this.dispatch=Math.min(this.dispatch,c.behind>7?.5:2)}
    }
    this.onFoot(sim,me)
    this.arrest(dt,me)
  }
  inSight(p:Position,me:Suspect){return this.world.clear(me,{...p,y:me.y})}
  private inView(p:Position&{y:number},me:Suspect,view:number){
    const dx=p.x-me.x,dz=p.z-me.z
    return dx*Math.sin(view)+dz*Math.cos(view)>-2&&this.world.clear(me,p)
  }
  /** `to` is where they believe the player to be. */
  private send(sim:Traffic,me:Suspect,view:number,to:Position&{y:number}=me){
    const ahead=me.driving&&me.speed>5?me.yaw:view
    const list=[...sim.corners(to,me.driving?62:78,135)].map(p=>{
      const d=Math.max(1,Math.hypot(p.x-me.x,p.z-me.z)),front=((p.x-me.x)*Math.sin(ahead)+(p.z-me.z)*Math.cos(ahead))/d
      const visible=front>.2&&this.world.clear(me,{...p,y:me.y})
      // Never out of thin air beside somebody who has given them the slip.
      return {p,score:d+(visible||d<60?500:0)+(me.driving?Math.max(0,front)*110:0)+(this.next*37+Math.round(p.x*3)&31)}
    }).sort((a,b)=>a.score-b.score)
    for(const {p,score} of list.slice(0,12)){
      if(score>450||sim.cars.some(c=>Math.hypot(c.x-p.x,c.z-p.z)<9))continue
      const lane=sim.plan(p,to)
      if(!lane||lane.metres<30||lane.metres>420)continue
      const car=new Patrol(30_000_000_000+this.next++,lane,this.orders)
      this.cars.push(car);sim.enter(car);this.calls++
      return true
    }
    return false
  }
  private dismiss(sim:Traffic,car:Patrol){
    sim.leave(car);this.cars.splice(this.cars.indexOf(car),1)
    for(const o of this.officers.filter(o=>o.car===car))this.dropOfficer(sim,o)
  }
  private dropOfficer(sim:Traffic,o:Officer){sim.take(o.who);this.officers.splice(this.officers.indexOf(o),1)}
  private get closing(){return this.custody||this.grip>.22}
  private onFoot(sim:Traffic,me:Suspect){
    for(const c of this.cars){
      // They also get out for a car that has been stopped, before it is over.
      // A car that can get no nearer lets its officer out where it is.
      const blocked=this.waited(c)>4,reach=blocked?me.driving?45:60:17
      if(c.gone||me.driving&&!this.closing&&!(blocked&&this.pin.time>3)||this.officers.length>=3||c.parkedUp||Math.abs(c.speed)>(blocked&&!me.driving?2:.6)||!(this.orders.seen||!me.driving&&this.hidden<4)||Math.hypot(c.x-me.x,c.z-me.z)>reach)continue
      const s=Math.sin(c.yaw),k=Math.cos(c.yaw),y=this.world.floor(c.x,c.z)
      const door=[[1.55,.3],[-1.55,.3],[1.55,-1.2],[-1.55,-1.2],[0,-2.8]].map(([g,f])=>({x:c.x+k*g+s*f,z:c.z-s*g+k*f})).find(p=>this.world.open(p.x,y,p.z))
      if(!door)continue
      const who=new Actor(31_000_000_000+this.next++,0,{...door,yaw:c.yaw,y},this.world.open)
      who.figure='police-male-05';who.errand='hunt';who.near=.95;who.haste=4.7
      c.parkedUp=true;this.officers.push({who,car:c});sim.actors.push(who)
    }
    for(const o of [...this.officers]){
      const {who,car}=o,d=Math.hypot(who.x-me.x,who.z-me.z)
      if(who.beaten){if(d>55)this.dropOfficer(sim,o);continue}
      if((!me.driving||this.closing||this.pin.time>2)&&(this.orders.seen||this.custody)&&d<45){who.errand='hunt';continue}
      // Out of sight on foot: on to where they were last seen, and a look round.
      if(!me.driving&&!this.lost&&this.hidden<8&&d<70){who.errand='go';who.goal=this.orders.at;who.haste=4.4;continue}
      // Back to the car, and after them again.
      who.errand='go';who.goal=car;who.haste=4.7
      if(Math.hypot(who.x-car.x,who.z-car.z)<2.4||d>75){this.dropOfficer(sim,o);car.parkedUp=false;car.stalled=0}
    }
  }
  private arrest(dt:number,me:Suspect){
    if(this.busted)return
    // Boxed in and rocking to and fro is as good as stopped.
    if(!me.driving||Math.hypot(me.x-this.pin.x,me.z-this.pin.z)>3.5)this.pin={x:me.x,z:me.z,time:0}
    else this.pin.time+=dt
    this.reel=Math.max(0,this.reel-dt)
    const held=me.driving?
      (Math.abs(me.speed)<1.1||this.pin.time>4)&&(this.cars.some(c=>!c.wrecked&&Math.hypot(c.x-me.x,c.z-me.z)<7.5)||this.officers.some(o=>!o.who.beaten&&Math.hypot(o.who.x-me.x,o.who.z-me.z)<2.6)):
      !this.reel&&this.officers.some(o=>!o.who.beaten&&Math.hypot(o.who.x-me.x,o.who.z-me.z)<1.5)
    this.grip=held?Math.min(1,this.grip+(this.ceiling<3?.45:1)*dt/(me.driving?6.2*(1+.35*this.mercy):me.speed>2?6:1.9)):Math.max(0,this.grip-dt*(me.driving?1.2:.8))
    if(this.grip>=1)this.busted=true
  }
  /** The search is over: cars drive off and vanish out of sight. */
  private disperse(sim:Traffic,me:Suspect){
    if(!this.cars.length&&!this.officers.length)return
    this.orders.seen=false
    for(const o of [...this.officers]){
      o.who.errand=o.who.beaten?'leave':'go';o.who.goal=o.car
      if(Math.hypot(o.who.x-o.car.x,o.who.z-o.car.z)<2.4||Math.hypot(o.who.x-me.x,o.who.z-me.z)>60){this.dropOfficer(sim,o);o.car.parkedUp=false}
    }
    for(const c of [...this.cars]){
      c.siren=false
      if(Math.hypot(c.x-me.x,c.z-me.z)>70)this.dismiss(sim,c)
    }
    const far=[...sim.corners(me,95,160)]
    if(far.length&&Math.hypot(this.orders.at.x-me.x,this.orders.at.z-me.z)<90)
      Object.assign(this.orders.at,far[this.next++*31%far.length],{speed:0,driving:false})
  }
  /** Everyone off the street at once, for a restart. */
  clear(){
    const sim=this.world.traffic
    if(sim){for(const c of [...this.cars])this.dismiss(sim,c)}
    this.cars.length=this.officers.length=0;this.lost=undefined
    this.fresh=this.stars=this.points=this.grip=this.hidden=this.calls=this.reel=this.slow=0;this.pin.x=Infinity;this.busted=this.custody=false
  }
}
