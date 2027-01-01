import {Actor} from './actor.ts'
import type {Getaway} from './getaway.ts'
import type {Suspect} from './police.ts'
import type {Pavement} from './robbery.ts'
import type {Traffic} from './traffic.ts'
import type {Position} from '../world/types.ts'

type Street=Pick<Traffic,'actors'|'take'|'kerbs'>
type Run=Pick<Getaway,'start'|'step'|'clear'|'stopped'|'lost'|'car'>
/** What the owner pays for the car back. */
export const finders=320
const first=170,between=230,gap=(a:Position,b:Position)=>Math.hypot(a.x-b.x,a.z-b.z)
const owners=['uncle','clerk','cardigan','office','polo'],thieves=['cap','black-tee','dark-shirt']
/** Somebody's car is driven off before their eyes while the player is at the
 * wheel. Run it down and there is a reward; drive on and nothing is lost. */
export class Theft{
  phase:'quiet'|'chase'|'left'='quiet'
  returned=0
  missed=0
  owner?:Actor
  thief?:Actor
  private readonly street:Pavement
  private readonly run:Run
  private readonly random:()=>number
  private wait=first
  private age=0
  private idle=0
  private serial=0
  constructor(street:Pavement,run:Run,random=Math.random){this.street=street;this.run=run;this.random=random}
  /** Under way. The car left at the kerb afterwards is nobody's business. */
  get active(){return this.phase==='chase'}
  get target():Position|undefined{return this.phase==='chase'?this.run.car:undefined}
  get task(){return this.phase==='chase'?'有人架車俾人偷走，追唔追？':''}
  step(dt:number,sim:Street|undefined,me:Suspect,free:boolean){
    if(!sim)return
    for(const k of ['owner','thief'] as const){const a=this[k];if(a&&(!sim.actors.includes(a)||gap(a,me)>95&&(k==='thief'||this.phase!=='chase'))){sim.take(a);this[k]=undefined}}
    if(this.phase==='left'){if(!this.run.car||gap(this.run.car,me)>90){this.run.clear();this.phase='quiet'}return}
    if(!free){if(this.active)this.end();return}
    if(this.phase==='quiet'){
      if((this.wait-=dt)>0||!me.driving||me.limping||Math.abs(me.speed)>15)return
      // Looking for a street to start from is work: not again at once.
      this.wait=6
      if(this.owner||this.thief||!this.run.start(me))return
      this.phase='chase';this.age=this.idle=0;this.shout(sim);return
    }
    this.age+=dt;this.run.step(dt,me)
    const car=this.run.car
    if(!car){this.end();return}
    if(this.owner&&this.age>7){this.owner.errand='wait';this.owner.manner='hips_a'}
    if(this.run.stopped){this.caught(sim,car);return}
    // Nobody went after it.
    this.idle=gap(car,me)>(me.driving?120:60)?this.idle+dt:Math.max(0,this.idle-dt*2)
    if(this.run.lost||this.idle>14){this.missed++;this.street.note('架車走甩咗。');this.end()}
  }
  private person(sim:Street,at:Position&{yaw:number},figure:string){
    const who=new Actor(39_000_000_000+ ++this.serial,this.serial,{...at,y:this.street.floor(at.x,at.z)},this.street.room)
    who.figure=figure;sim.actors.push(who);return who
  }
  private pick=(l:string[])=>l[Math.floor(this.random()*l.length)]!
  private shout(sim:Street){
    const car=this.run.car!,kerb=[...sim.kerbs(car,3,26,4)].filter(p=>this.street.paved(p.x,p.z)&&this.street.room(p.x,this.street.floor(p.x,p.z),p.z)).sort((a,b)=>gap(a,car)-gap(b,car))[0]
    if(kerb){
      const o=this.owner=this.person(sim,{...kerb,yaw:Math.atan2(car.x-kerb.x,car.z-kerb.z)},this.pick(owners))
      o.errand='go';o.haste=4.4;o.goal={x:kerb.x+Math.sin(car.yaw)*24,z:kerb.z+Math.cos(car.yaw)*24}
    }
    this.street.say([['車主','喂！我架車呀！有人偷車呀！'],['車主','揸車嗰位，幫我追返佢呀！']])
  }
  private caught(sim:Street,car:Position&{yaw:number}){
    for(const k of [1,-1]){
      const at={x:car.x+Math.cos(car.yaw)*1.5*k,z:car.z-Math.sin(car.yaw)*1.5*k,yaw:car.yaw+Math.PI/2*k}
      if(!this.street.room(at.x,this.street.floor(at.x,at.z),at.z))continue
      this.thief=this.person(sim,at,this.pick(thieves));this.thief.errand='leave';this.thief.haste=4.9;break
    }
    this.returned++;this.street.earn(finders);this.street.say([['偷車賊','唔好追啦，架車還返畀你！']]);this.street.note('追返架車，車主畀咗 MOP '+finders+' 酬金')
    this.phase='left';this.rest()
  }
  private rest(){this.wait=between*(.8+this.random()*.5)}
  private end(){this.run.clear();this.phase='quiet';this.rest()}
  /** The thief on foot has been struck: no crime in that. */
  struck(id:number){return this.thief?.id===id}
  clear(sim?:Street){
    for(const a of [this.owner,this.thief])if(a)sim?.take(a)
    this.owner=this.thief=undefined;this.run.clear();this.phase='quiet';this.wait=first
  }
}
