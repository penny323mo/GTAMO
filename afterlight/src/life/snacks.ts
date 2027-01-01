import {Actor} from './actor.ts'
import {dishOf,type Cart,type Dish} from '../city/cart-goods.ts'
import type {Meal} from './encounters.ts'
import type {Traffic} from './traffic.ts'
import type {Position} from '../world/types.ts'

type Spot=Position&{y:number}
export type Counter={
  room(x:number,y:number,z:number):boolean
  floor(x:number,z:number):number
  /** Money in the pocket, and taking some of it. */
  cash():number
  pay(amount:number):void
  /** What the player has left, how much they can have, and how long the last meal lasts. */
  health():{hp:number;maxHp:number;full?:number}
  feed(meal:Meal):void
  /** Lying down, or running from a fight. */
  away(id:number):boolean
  note(text:string):void
}
/** Three minutes, in ticks. */
export const lasts=180*60
const sellers=['auntie','cardigan','cap','dark-shirt']
const gap=(a:Position,b:Position)=>Math.hypot(a.x-b.x,a.z-b.z)
const reach=2.3,near=46,far=62,most=3

/** The food carts of the squares: somebody behind each that is close, and a bite for a few patacas. */
export class Snacks{
  readonly manned:{seller:Actor;cart:Cart}[]=[]
  sold=0
  private readonly counter:Counter
  private serial=0
  private look=0
  /** Carts whose seller has run off or been struck down, and when they are manned again. */
  private readonly shut=new Map<string,number>()
  private time=0
  constructor(counter:Counter){this.counter=counter}
  private key=(c:Cart)=>c.x.toFixed(1)+','+c.z.toFixed(1)
  private well=(q:{seller:Actor;cart:Cart})=>!this.counter.away(q.seller.id)&&gap(q.seller,q.cart)<=2
  step(dt:number,sim:Pick<Traffic,'actors'|'take'>|undefined,carts:readonly Cart[],me:Spot){
    if(!sim)return
    this.time+=dt
    if((this.look-=dt)>0)return
    this.look=.5
    for(let i=this.manned.length;i--;){
      const q=this.manned[i]!,here=sim.actors.includes(q.seller),away=gap(q.cart,me)
      if(!here||!this.well(q))this.shut.set(this.key(q.cart),this.time+150)
      if(here&&away<far&&(this.well(q)||gap(q.seller,me)<40))continue
      if(here)sim.take(q.seller)
      this.manned.splice(i,1)
    }
    const next=carts.filter(c=>gap(c,me)<near&&gap(c,me)>5&&(this.shut.get(this.key(c))??0)<this.time&&!this.manned.some(q=>gap(q.cart,c)<1)).sort((a,b)=>gap(a,me)-gap(b,me))[0]
    if(!next)return
    if(this.manned.length>=most){
      // The furthest gives up the place to one that is clearly closer.
      const last=this.manned.reduce((a,b)=>gap(a.cart,me)>gap(b.cart,me)?a:b)
      if(gap(last.cart,me)<gap(next,me)+12||gap(last.cart,me)<30)return
      sim.take(last.seller);this.manned.splice(this.manned.indexOf(last),1)
    }
    const at={x:next.x-Math.sin(next.yaw)*1.25,z:next.z-Math.cos(next.yaw)*1.25},y=this.counter.floor(at.x,at.z)
    if(!this.counter.room(at.x,y,at.z)){this.shut.set(this.key(next),this.time+60);return}
    const who=new Actor(36_000_000_000+this.serial++,Math.abs(next.seed)%9,{...at,y,yaw:next.yaw},this.counter.room)
    who.figure=sellers[Math.abs(Math.round(next.seed/4))%sellers.length]!
    sim.actors.push(who);this.manned.push({seller:who,cart:next})
  }
  /** What can be bought from here, if anything. */
  offer(me:Spot){
    const q=this.manned.find(q=>gap(q.cart,me)<=reach&&Math.abs(q.seller.y-me.y)<=1&&this.well(q))
    if(!q)return
    const dish=dishOf(q.cart)
    return {prompt:'買'+dish.name+' $'+dish.price,run:()=>this.buy(dish)}
  }
  private buy(dish:Dish){
    const {hp,maxHp,full=0}=this.counter.health()
    // Somebody hurt can always eat; otherwise not before the last meal wears off.
    if(hp>=maxHp&&full>20){this.counter.note('啱啱食飽，等陣先啦。');return false}
    if(this.counter.cash()<dish.price){this.counter.note(dish.name+'要 MOP '+dish.price+'，唔夠錢。');return false}
    this.counter.pay(dish.price);this.counter.feed({heals:dish.heals,power:dish.power,armour:dish.armour,ticks:lasts});this.sold++
    this.counter.note('食咗'+dish.name+'，補返體力，三分鐘內'+dish.does+'。使咗 MOP '+dish.price+'。');return true
  }
  clear(sim:Pick<Traffic,'take'>|undefined){for(const q of this.manned.splice(0))sim?.take(q.seller)}
}
