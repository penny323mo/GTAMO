import {Actor} from './actor.ts'
import type {Traffic} from './traffic.ts'
import type {Line} from './mission.ts'
import type {Position} from '../world/types.ts'

type Spot=Position&{y:number}
export type Seeker=Spot&{yaw:number;speed:number;driving:boolean}
type Street=Pick<Traffic,'actors'|'take'|'kerbs'>
export type Pavement={
  room(x:number,y:number,z:number):boolean
  paved(x:number,z:number):boolean
  floor(x:number,z:number):number
  /** Nothing solid between two people. */
  clear(a:Spot,b:Spot):boolean
  say(lines:readonly Line[]):void
  earn(amount:number):void
  note(text:string):void
  /** Somebody has told the police about the player. */
  report():void
}
const gap=(a:Position,b:Position)=>Math.hypot(a.x-b.x,a.z-b.z)
/** What the owner gives for the bag, and what there is in it. */
export const thanks=60,loot=240
const first=55,between=110
/** Seconds to catch him, and how far he has to get. */
const patience=75,farOff=95
const women=['pink-jacket','cardigan','auntie','brown-dress','office'],men=['cap','black-tee','dark-shirt']

/** Now and then somebody has a bag snatched close by. The player may run the
 * thief down, then bring the bag back or walk off with it, or do nothing. */
export class Robbery{
  phase:'quiet'|'rush'|'flight'|'dropped'|'carried'='quiet'
  owner?:Actor
  thief?:Actor
  bagAt?:Spot
  returned=0
  kept=0
  private readonly street:Pavement
  private readonly random:()=>number
  private readonly gone:Actor[]=[]
  private wait=first
  private age=0
  private stuck=0
  private serial=0
  private from:Position={x:0,z:0}
  constructor(street:Pavement,random=Math.random){this.street=street;this.random=random}
  get active(){return this.phase!=='quiet'}
  get target():Position|undefined{
    return this.phase==='dropped'?this.bagAt:this.phase==='carried'?this.owner:this.phase==='flight'?this.thief:undefined
  }
  get task(){
    return this.phase==='flight'?'有人搶嘢，追住佢':this.phase==='dropped'?'執返個手袋':this.phase==='carried'?'還返個手袋，或者自己袋咗佢':''
  }
  step(dt:number,sim:Street|undefined,me:Seeker,free:boolean){
    if(!sim)return
    for(const g of [...this.gone])if(!sim.actors.includes(g)||gap(g,me)>60){sim.take(g);this.gone.splice(this.gone.indexOf(g),1)}
    if(!free){if(this.active)this.end(sim,between);return}
    if(this.phase==='quiet'){
      // Nobody at speed would see it happen.
      if((this.wait-=dt)>0||Math.abs(me.speed)>(me.driving?12:9))return
      this.wait=4;this.stage(sim,me);return
    }
    this.age+=dt
    const {owner,thief}=this
    // A car may have run somebody over, whoever was driving it.
    if(owner&&!sim.actors.includes(owner)&&this.phase!=='flight'){this.end(sim,between);return}
    if(thief&&!sim.actors.includes(thief)&&this.phase==='flight'){this.let(thief);return}
    if(this.phase==='rush'){
      thief!.goal=owner!
      if(gap(thief!,owner!)<1.05){
        this.phase='flight';this.age=0;this.stuck=0;owner!.yaw=Math.atan2(thief!.x-owner!.x,thief!.z-owner!.z)
        this.flee(sim,me);this.street.say([['途人','搶嘢呀！佢搶咗我個手袋！']])
      }else if(this.age>9)this.end(sim,20)
    }else if(this.phase==='flight'){
      const t=thief!
      t.haste=Math.max(3.2,4.5-.05*this.age)
      this.stuck=t.speed<.8?this.stuck+dt:0
      if(!t.goal||gap(t,t.goal)<2.5||this.stuck>1.2){this.stuck=0;this.flee(sim,me)}
      if(gap(t,me)>farOff||this.age>patience){this.street.note('個賊走甩咗。');this.end(sim,between)}
    }else if(this.phase==='dropped'){
      if(!me.driving&&gap(this.bagAt!,me)<1.6){this.bagAt=undefined;this.phase='carried';this.from={x:me.x,z:me.z};this.age=0}
      else if(gap(this.bagAt!,me)>farOff||this.age>90)this.end(sim,between)
    }else{
      const o=owner!
      if(gap(o,me)<(me.driving?4.5:2.2)&&Math.abs(me.speed)<2){
        this.returned++;this.street.earn(thanks)
        this.street.say([['途人','多謝晒你呀！呢度少少心意，飲杯茶。']]);this.street.note('物歸原主，收到 MOP '+thanks)
        o.errand='go';o.haste=1.4;this.end(sim,between)
      }else if(gap(o,me)>Math.max(70,gap(o,this.from)+35)){
        this.kept++;this.street.earn(loot);this.street.note('袋咗個手袋，入面有 MOP '+loot+'。物主報咗警。')
        this.end(sim,between*1.5);this.street.report()
      }
    }
  }
  /** The player has hit someone. Whether it was the thief. */
  struck(id:number){
    const t=this.thief
    if(!t||t.id!==id)return false
    if(this.phase==='flight')this.let(t)
    return true
  }
  /** He lets go of the bag and thinks of nothing but getting away. */
  private let(t:Actor){
    const spots=[[1.1,0],[-1.1,0],[0,1.1],[0,-1.1],[0,0]].map(([x,z])=>({x:t.x+x,y:t.y,z:t.z+z}))
    this.bagAt=spots.find(p=>this.street.room(p.x,p.y,p.z))??spots[4]
    this.phase='dropped';this.age=0;t.errand='leave'
    this.street.say([['賊人','還返畀你！唔好打！']])
  }
  private stage(sim:Street,me:Seeker){
    const s=Math.sin(me.yaw),c=Math.cos(me.yaw),near=me.driving?45:14,far=me.driving?95:48
    const at=(p:Position)=>({x:p.x,y:this.street.floor(p.x,p.z),z:p.z})
    const open=(p:Spot)=>this.street.paved(p.x,p.z)&&this.street.room(p.x,p.y,p.z)
    const list=[...sim.kerbs(me,near,far,11)].filter(p=>((p.x-me.x)*s+(p.z-me.z)*c)/gap(p,me)>.45)
      .map(p=>({...at(p),yaw:p.yaw})).filter(p=>open(p)&&this.street.clear(me,p))
    // He comes along the pavement, from the far side if that is open.
    const from=(p:typeof list[0])=>[9,-9,6,-6].map(k=>at({x:p.x+Math.sin(p.yaw)*k,z:p.z+Math.cos(p.yaw)*k})).filter(q=>open(q)&&this.street.clear(p,q)).sort((a,b)=>gap(b,me)-gap(a,me))[0]
    const start=Math.floor(this.random()*list.length)
    let p=list[start],way:Spot|undefined
    for(let i=0;i<list.length&&!way;i++){p=list[(start+i)%list.length];way=from(p)}
    if(!way)return
    const n=this.serial+=2,pick=(l:string[])=>l[Math.floor(this.random()*l.length)],room=this.street.room
    const owner=new Actor(34_000_000_000+n,n,{...p,yaw:p.yaw-Math.PI/2},room),thief=new Actor(34_000_000_001+n,n+1,{...way,yaw:Math.atan2(p.x-way.x,p.z-way.z)},room)
    owner.figure=pick(women);thief.figure=pick(men)
    thief.errand='go';thief.haste=4.4;thief.arrive=.8;thief.goal=p
    sim.actors.push(owner,thief);this.owner=owner;this.thief=thief;this.phase='rush';this.age=0
  }
  /** On to the next stretch of pavement in plain reach, away from the player. */
  private flee(sim:Street,me:Seeker){
    const t=this.thief!,d=gap(t,me)||1,x=(t.x-me.x)/d,z=(t.z-me.z)/d
    let best=-Infinity,to:Position|undefined
    const weigh=(p:Position,bonus:number)=>{
      const q={x:p.x,y:t.y,z:p.z},l=gap(q,t)
      if(l<4||!this.street.room(q.x,q.y,q.z)||!this.street.clear(t,q))return
      const score=((q.x-t.x)*x+(q.z-t.z)*z)/l*30+Math.min(l,30)*.5+bonus+this.random()*6
      if(score>best){best=score;to=q}
    }
    for(const k of sim.kerbs(t,9,60,20))if(this.street.paved(k.x,k.z))weigh(k,8)
    // Otherwise whichever way is open.
    for(let i=0;i<12;i++){const a=i*Math.PI/6;weigh({x:t.x+Math.sin(a)*12,z:t.z+Math.cos(a)*12},0)}
    t.errand='go';t.arrive=.8
    if(to)t.goal=to;else{t.goal=undefined;t.errand='leave'}
  }
  private end(sim:Street,wait:number){
    for(const who of [this.owner,this.thief])if(who&&sim.actors.includes(who)){
      if(who===this.thief)who.errand='leave'
      else{who.errand='go';who.haste=1.3;who.goal={x:who.x+Math.sin(who.yaw+1.57)*16,z:who.z+Math.cos(who.yaw+1.57)*16}}
      this.gone.push(who)
    }
    this.owner=this.thief=this.bagAt=undefined;this.phase='quiet';this.wait=wait*(.8+this.random()*.5)
  }
  clear(sim?:Street){
    if(sim)for(const g of [this.owner,this.thief,...this.gone])if(g)sim.take(g)
    this.gone.length=0;this.owner=this.thief=this.bagAt=undefined;this.phase='quiet';this.wait=first
  }
}
