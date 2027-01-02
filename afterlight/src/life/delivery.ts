import {BoxGeometry,Group,Mesh,MeshStandardMaterial,type Object3D} from 'three'
import {Actor} from './actor.ts'
import {stops,type Cab,type Curb,type Stop} from './fares.ts'
import type {Traffic} from './traffic.ts'
import type {Position} from '../world/types.ts'

type Street=Pick<Traffic,'actors'|'take'|'kerbs'>
type Order={to:Stop;dish:string;metres:number;allowed:number;left:number;spilt:number;wear:number}
const gap=(a:Position,b:Position)=>Math.hypot(a.x-b.x,a.z-b.z)
const meals=['燒味飯','豬扒包','水蟹粥','免治飯','牛雜','雲吞麵','葡國雞','凍檸茶'],cooks=['auntie','dark-shirt','cardigan'],guests=['clerk','tee-jeans','office','sporty','uncle','pink-jacket']
/** Distance pays, and so does a run of orders that came warm: up to half as much again. */
export const wage=(metres:number,streak:number)=>Math.round((26+3*Math.floor(metres/100))*(1+.1*Math.min(5,streak)))
/** Something extra for hot food that is still in its box. */
export const thanks=(left:number,allowed:number,spilt:number)=>left<=0?0:Math.max(0,Math.round(8+28*Math.min(1,left/allowed*1.6)-14*spilt))

/** Work for whoever rides a motorcycle: fetch a meal at the kerb and carry it
 * through the traffic while it is hot. Driving past costs nothing. */
export class Delivery{
  phase:'idle'|'fetch'|'carry'='idle'
  order?:Order
  who?:Actor
  done=0
  /** Orders in a row that were neither cold nor spilt. */
  streak=0
  private readonly curb:Curb
  private readonly random:()=>number
  private readonly gone:Actor[]=[]
  private rest=3
  private away=0
  private still=0
  private told=false
  private moan=0
  private serial=0
  constructor(curb:Curb,random=Math.random){this.curb=curb;this.random=random}
  /** The player has asked for work: the next order comes at once. */
  soon(){this.rest=0}
  get target():Position|undefined{return this.phase==='idle'?undefined:this.who??this.order?.to}
  get task(){const o=this.order;return !o?'':this.phase==='fetch'?'有外賣單，埋去攞'+o.dish:'送'+o.dish+'去'+o.to.zh+(o.left?'':'（凍咗）')}
  get carried(){return this.phase==='carry'?this.order:undefined}
  step(dt:number,sim:Street|undefined,bike:Cab|undefined,at:Position,stars:number){
    if(!sim)return
    for(const g of [...this.gone])if(!sim.actors.includes(g)||gap(g,at)>55){sim.take(g);this.gone.splice(this.gone.indexOf(g),1)}
    this.moan=Math.max(0,this.moan-dt)
    if(!bike){if(this.phase!=='idle'&&(this.away+=dt)>(this.phase==='carry'?20:5)){if(this.phase==='carry')this.streak=0;this.drop(sim,at)}return}
    this.away=0
    if(!this.told){this.told=true;this.curb.note('電單車可以送外賣：跟地圖去攞餐。')}
    if(this.phase==='idle'){
      if(stars||(this.rest-=dt)>0)return
      this.rest=3;this.call(sim,bike);return
    }
    const o=this.order!
    this.still=Math.abs(bike.speed)<1.1&&this.who&&gap(this.who,bike)<5.5?this.still+dt:0
    if(this.phase==='fetch'){
      const who=this.who!
      if(stars||!sim.actors.includes(who)||gap(who,bike)>240){this.drop(sim,bike);return}
      if(this.still<.7)return
      o.wear=bike.damage;this.part(who);this.who=undefined;this.phase='carry'
      this.curb.say([['伙計',o.dish+'，去'+o.to.zh+'，趁熱呀！']]);return
    }
    o.left=Math.max(0,o.left-dt)
    if(bike.damage>o.wear+.015){o.spilt++;if(!this.moan){this.moan=6;this.curb.note(o.spilt>2?'個餐倒瀉晒……':'撞到，倒瀉咗少少。')}}
    o.wear=bike.damage
    if(!this.who&&gap(o.to,bike)<75)this.who=this.stand(sim,o.to,bike,guests)
    if(this.who&&!sim.actors.includes(this.who))this.who=undefined
    const there=this.who?this.still>.7:gap(o.to,bike)<9&&Math.abs(bike.speed)<1.1
    if(!there)return
    // Nobody opens the door to a rider with a police car behind.
    if(stars){if(!this.moan){this.moan=10;this.curb.say([['客人','咁多差人嘅？甩咗佢哋先啦！']])}return}
    const good=o.left>0&&o.spilt<2,pay=Math.round(wage(o.metres,this.streak)*(o.left>0?1:.6)),extra=thanks(o.left,o.allowed,o.spilt)
    this.streak=good?this.streak+1:0;this.done++;this.curb.earn(pay+extra)
    this.curb.say([['客人',!o.left?'凍晒喇……':o.spilt>1?'倒瀉咗一半喎！':extra>25?'仲熱辣辣，多謝晒！':'唔該。']])
    this.curb.note('外賣費 MOP '+pay+(extra?'，貼士 MOP '+extra:'')+(this.streak>1?'　連續 '+this.streak+' 單':''))
    if(this.who)this.part(this.who)
    this.finish()
  }
  private spot(p:{x:number;z:number}){return this.curb.paved(p.x,p.z)&&this.curb.room(p.x,this.curb.floor(p.x,p.z),p.z)}
  private stand(sim:Street,by:Position,bike:Cab,looks:readonly string[]){
    const p=[...sim.kerbs({...by,y:bike.y},0,45)].filter(q=>this.spot(q)&&gap(q,bike)>9).sort((a,b)=>gap(a,by)-gap(b,by))[0]
    return p&&this.person(sim,p,looks)
  }
  private person(sim:Street,p:Position&{yaw:number},looks:readonly string[]){
    const n=++this.serial,who=new Actor(37_000_000_000+n,n,{x:p.x,z:p.z,y:this.curb.floor(p.x,p.z),yaw:p.yaw-Math.PI/2},(x,y,z)=>this.curb.room(x,y,z))
    who.figure=looks[Math.floor(this.random()*looks.length)]!;sim.actors.push(who);return who
  }
  private call(sim:Street,bike:Cab){
    const s=Math.sin(bike.yaw),k=Math.cos(bike.yaw)
    const p=[...sim.kerbs(bike,35,170)].filter(q=>this.spot(q)).map(q=>{const d=gap(q,bike);return {q,score:Math.abs(d-75)-((q.x-bike.x)*s+(q.z-bike.z)*k)/d*70+this.random()*30}}).sort((a,b)=>a.score-b.score)[0]?.q
    if(!p)return
    const far=stops.filter(t=>gap(t,p)>300&&gap(t,p)<1700),to=far[Math.floor(this.random()*far.length)]
    if(!to)return
    const metres=gap(to,p),allowed=Math.round(25+metres*1.5/12.5)
    this.who=this.person(sim,p,cooks);this.phase='fetch';this.still=0
    this.order={to,dish:meals[Math.floor(this.random()*meals.length)]!,metres,allowed,left:allowed,spilt:0,wear:bike.damage}
  }
  private part(who:Actor){who.errand='go';who.haste=1.3;who.goal={x:who.x+Math.sin(who.yaw+2.6)*14,z:who.z+Math.cos(who.yaw+2.6)*14};this.gone.push(who)}
  private finish(){this.phase='idle';this.order=this.who=undefined;this.rest=6;this.still=0}
  private drop(sim:Street,at:Position){
    const who=this.who
    if(who&&sim.actors.includes(who)){if(gap(who,at)>60)sim.take(who);else this.part(who)}
    this.finish()
  }
  clear(sim?:Street){
    if(sim)for(const g of [this.who,...this.gone])if(g)sim.take(g)
    this.gone.length=0;this.finish();this.rest=3;this.streak=0
  }
}

/** The square insulated box behind the saddle. */
export class MealBox{
  private readonly root=new Group()
  constructor(){
    const part=(w:number,h:number,d:number,y:number,z:number,color:number)=>{const m=new Mesh(new BoxGeometry(w,h,d),new MeshStandardMaterial({color,roughness:.7}));m.position.set(0,y,z);m.castShadow=true;this.root.add(m)}
    part(.46,.42,.44,1.13,-.78,0x1f8f6b);part(.48,.05,.46,1.35,-.78,0x166a50);part(.3,.16,.01,1.14,-1.003,0xf3f0e4);part(.34,.05,.4,.9,-.76,0x24282a)
  }
  show(on:boolean,bike?:{root:Object3D}){if(on&&bike){if(this.root.parent!==bike.root)bike.root.add(this.root)}else this.root.removeFromParent()}
  dispose(){this.root.removeFromParent();for(const m of this.root.children as Mesh[]){m.geometry.dispose();(m.material as MeshStandardMaterial).dispose()}}
}
