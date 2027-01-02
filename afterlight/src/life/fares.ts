import {Actor} from './actor.ts'
import type {Traffic} from './traffic.ts'
import type {Motor} from '../sim/motor.ts'
import type {Line} from './mission.ts'
import type {Position} from '../world/types.ts'

export type Stop=Position&{zh:string}
const stop=(zh:string,x:number,z:number):Stop=>({zh,x,z})
/** Kerbs people ask a taxi for, each on a street beside the place itself. */
export const stops:readonly Stop[]=[
  stop('議事亭前地',-1062.3,-929.1),stop('媽閣廟',-2135.9,-553.5),stop('司打口',-1460.1,-1118.1),stop('下環街市',-1618.6,-826),
  stop('星際酒店',-467.3,-254.8),stop('美高梅',-452.4,60),stop('文化中心',98,156.3),stop('紅街市',-66.1,-1929.4),
  stop('塔石廣場',-245.1,-1009),stop('祐漢街市',822.6,-2326.5),stop('關閘',737.7,-2871.9),stop('旅遊塔',-1745.5,353),
  stop('官也街',-1075.3,3748.8),stop('龍環葡韻',-780,3891.4),stop('威尼斯人',-674,4715),stop('倫敦人',-721.1,4877.1),
  stop('巴黎人',-857.6,5115.7),stop('永利皇宮',-143.4,4954.9),stop('上葡京',171.4,5345.1),stop('新濠影滙',-960.8,5341.1),stop('澳門機場',636.7,4081.7)
]
/** Named, so that the one who gets out wears what they got in with. */
const figures=['suit','clerk','pink-jacket','cardigan','tee-jeans','purple','uncle','polo','auntie','brown-dress','office','sporty','grandpa']
export const near=12
/** Flag fall, and so much for every hundred metres as the crow flies. */
export const meter=(metres:number)=>21+2*Math.floor(metres/100)
/** A tip for being quick and for not throwing the passenger about. */
export const tip=(left:number,allowed:number,knocks:number)=>
  Math.max(0,Math.round(10+30*Math.min(1,Math.max(0,left/allowed)*2)-15*knocks))*(left>0?1:0)

export type Cab=Pick<Motor,'x'|'y'|'z'|'yaw'|'speed'|'damage'>
export type Street=Pick<Traffic,'actors'|'take'|'kerbs'>
export type Curb={
  room(x:number,y:number,z:number):boolean
  /** A pavement, not a carriageway or the sea. */
  paved(x:number,z:number):boolean
  floor(x:number,z:number):number
  say(lines:readonly Line[]):void
  earn(amount:number):void
  note(text:string):void
}
export type Job={to:Stop;metres:number;allowed:number;left:number;knocks:number;wear:number;variant:number;figure:string;id:number}
const beside=(c:Cab,side:number,back:number)=>{
  const s=Math.sin(c.yaw),k=Math.cos(c.yaw)
  return {x:c.x+k*side-s*back,z:c.z-s*side-k*back}
}
export const gap=(a:Position,b:Position)=>Math.hypot(a.x-b.x,a.z-b.z)

/** Work for whoever is at the wheel of a taxi: somebody at the kerb wants to
 * go somewhere. Nobody has to take it, and driving past costs nothing. */
export class Fares{
  phase:'idle'|'waiting'|'boarding'|'riding'='idle'
  caller?:Actor
  job?:Job
  trips=0
  protected readonly curb:Curb
  protected readonly random:()=>number
  private readonly gone:Actor[]=[]
  protected rest=3
  /** Seconds between one passenger and the next. */
  protected pause=7
  private away=0
  protected told=false
  protected moan=0
  protected serial=0
  constructor(curb:Curb,random=Math.random){this.curb=curb;this.random=random}
  /** The player has asked for work: the next passenger is there at once. */
  soon(){this.rest=0}
  /** Where the cab has to go now. */
  get target():Position|undefined{return this.phase==='riding'?this.job?.to:this.phase==='idle'?undefined:this.caller}
  get task(){
    return this.phase==='riding'?'送人客去'+this.job!.to.zh:this.phase==='boarding'?'等人客上車':this.phase==='waiting'?'有人截的士，埋去停低':''
  }
  /** The one on the back seat. */
  get aboard(){return this.phase==='riding'?this.job:undefined}
  step(dt:number,sim:Street|undefined,cab:Cab|undefined,at:Position&{y:number;yaw:number},stars:number){
    if(!sim)return
    for(const g of [...this.gone])if(!sim.actors.includes(g)||gap(g,at)>55){sim.take(g);this.gone.splice(this.gone.indexOf(g),1)}
    this.moan=Math.max(0,this.moan-dt)
    if(!cab){
      // A word with somebody on the pavement does not lose the fare.
      if(this.phase!=='idle'&&(this.away+=dt)>(this.phase==='riding'?14:5))this.drop(sim,at)
      return
    }
    this.away=0
    this.greet()
    if(this.phase==='idle'){
      if(stars||(this.rest-=dt)>0)return
      this.rest=2.5
      this.call(sim,cab);return
    }
    if(this.phase==='riding')return this.ride(dt,sim,cab,stars)
    const who=this.caller!
    if(stars||!sim.actors.includes(who)||gap(who,cab)>230){this.drop(sim,cab);return}
    const still=Math.abs(cab.speed)<.7,far=gap(who,cab)
    if(this.phase==='waiting'){
      if(still&&far<11){this.phase='boarding';this.held=0}
      return
    }
    // Driven off again before they could get in.
    if(far>15||Math.abs(cab.speed)>3){this.phase='waiting';who.errand='wait';return}
    const side=this.side(cab,who),door=beside(cab,side*1.55,.75)
    who.errand='go';who.goal=door;who.arrive=.3;who.haste=2
    this.held+=dt
    if(still&&(gap(who,door)<.75||this.held>9&&far<5)){
      const job=this.job!
      sim.take(who);this.caller=undefined;job.wear=cab.damage;this.phase='riding'
      this.seated(job)
    }
  }
  protected greet(){if(!this.told){this.told=true;this.curb.note('的士可以載客：留意路邊揮手嘅人。')}}
  protected seated(job:Job){this.curb.say([['乘客','唔該，'+job.to.zh+'。']])}
  private held=0
  /** The nearer side of the car, if there is room to stand there. */
  private side(cab:Cab,who:Position){
    const first=(who.x-cab.x)*Math.cos(cab.yaw)-(who.z-cab.z)*Math.sin(cab.yaw)>=0?1:-1,p=beside(cab,first*1.55,.75)
    return this.curb.room(p.x,cab.y,p.z)?first:-first
  }
  protected call(sim:Street,cab:Cab){
    const s=Math.sin(cab.yaw),k=Math.cos(cab.yaw)
    const list=[...sim.kerbs(cab,35,170)].filter(p=>this.curb.paved(p.x,p.z)&&this.curb.room(p.x,cab.y,p.z))
      .map(p=>{const d=gap(p,cab),ahead=((p.x-cab.x)*s+(p.z-cab.z)*k)/d;return {p,score:Math.abs(d-85)-ahead*70+this.random()*30}}).sort((a,b)=>a.score-b.score)
    const p=list[0]?.p
    if(!p)return
    const far=stops.filter(t=>gap(t,p)>450&&gap(t,p)<2400),to=far[Math.floor(this.random()*far.length)]
    if(!to)return
    const metres=gap(to,p),allowed=Math.round(35+metres*1.5/8.5),n=++this.serial,variant=Math.floor(this.random()*12),figure=figures[Math.floor(this.random()*figures.length)]
    const who=new Actor(33_000_000_000+n,variant,{x:p.x,z:p.z,y:this.curb.floor(p.x,p.z),yaw:p.yaw-Math.PI/2},(x,y,z)=>this.curb.room(x,y,z))
    who.figure=figure;sim.actors.push(who);this.caller=who;this.phase='waiting'
    this.job={to,metres,allowed,left:allowed,knocks:0,wear:cab.damage,variant,figure,id:who.id}
  }
  protected ride(dt:number,sim:Street,cab:Cab,stars:number){
    const job=this.job!,still=Math.abs(cab.speed)<.7
    job.left=Math.max(0,job.left-dt)
    if(cab.damage>job.wear+.015){
      job.knocks++
      if(!this.moan){this.moan=7;this.curb.say([['乘客',job.knocks>2?'你識唔識揸車㗎！':'喂，小心啲揸呀！']])}
    }
    job.wear=cab.damage
    if(stars){
      if(!this.moan){this.moan=12;this.curb.say([['乘客','有差人追你？放我落車！']])}
      if(still){this.alight(sim,cab);this.finish()}
      return
    }
    if(!still||gap(job.to,cab)>near)return
    const fare=meter(job.metres),extra=tip(job.left,job.allowed,job.knocks)
    this.alight(sim,cab)
    this.curb.earn(fare+extra);this.trips++
    this.curb.say([['乘客',extra>=25?'咁快到喇！唔使找。':extra?'唔該晒。':'終於到喇……']])
    this.curb.note('車資 MOP '+fare+(extra?'，貼士 MOP '+extra:''))
    this.finish()
  }
  /** Out on the pavement side, and off on foot. */
  protected alight(sim:Street,cab:Cab){
    const job=this.job!,left=beside(cab,1.55,.75),right=beside(cab,-1.55,.75)
    const side=this.curb.room(left.x,cab.y,left.z)?1:-1,p=side>0?left:right
    const who=new Actor(job.id,job.variant,{...p,y:cab.y,yaw:cab.yaw},(x,y,z)=>this.curb.room(x,y,z))
    who.figure=job.figure;who.errand='go';who.haste=1.4;who.goal=beside(cab,side*5,18)
    sim.actors.push(who);this.gone.push(who)
  }
  protected finish(){this.phase='idle';this.job=this.caller=undefined;this.rest=this.pause}
  protected drop(sim:Street,at:Position){
    const who=this.caller
    // Whoever is in view stays in the street and walks on.
    if(who&&sim.actors.includes(who)){
      if(gap(who,at)>60)sim.take(who)
      else{who.errand='go';who.haste=1.4;who.goal={x:who.x+Math.sin(who.yaw+1.57)*14,z:who.z+Math.cos(who.yaw+1.57)*14};this.gone.push(who)}
    }
    this.finish()
  }
  clear(sim?:Street){
    if(sim)for(const g of [this.caller,...this.gone])if(g)sim.take(g)
    this.gone.length=0;this.finish()
  }
}
