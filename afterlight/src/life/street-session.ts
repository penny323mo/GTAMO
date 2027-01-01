import {Garage,ownerSeed} from './garage.ts'
import type {Parked} from '../roma/parked.ts'
import type {Motor} from '../sim/motor.ts'
import type {StreetProgress,StreetSave} from '../persistence/street-save.ts'
import {findWalk} from '../world/walks.ts'

type Book=Pick<StreetSave,'save'|'enabled'|'status'>
type CheckBay=Parameters<Garage['tow']>[2]
type Repair=ReturnType<Garage['state']>
type Order={motor:Motor;id:string;price:number;tow:boolean;age:number;x:number;z:number;yaw:number}
type Result={step:'quote'|'wait'|'decline'|'blocked'|'paid'|'towed';paid:number}

function matches(order:Order,v:Motor,state:Repair){
  return order.motor===v&&order.id===state.id&&order.price===state.price&&order.tow===state.canTow&&
    Math.hypot(order.x-v.x,order.z-v.z)<.12&&Math.abs(order.yaw-v.yaw)<.1&&
    (state.ready||state.canTow)&&order.age<8
}

/** Retain one stable owned bay across many distinct Motor objects. */
export class StreetSession{
  private readonly garage:Garage
  private readonly store:Book
  private readonly progress:StreetProgress
  private order?:Order
  constructor(store:Book,progress:StreetProgress){
    this.store=store
    this.garage=new Garage(progress.cash,progress.towPaid===true)
    this.progress={...progress}
  }
  restoreOwner(parked:Pick<Parked,'restoreDamage'>){
    return parked.restoreDamage(ownerSeed,this.progress.damage)
  }
  get stop(){return this.progress.stop}
  get saveStatus(){return this.store.status}
  private save(){if(this.store.enabled)void this.store.save({...this.progress})}
  private observe(v:Motor,seed?:number){
    const damage=seed===ownerSeed&&v.kind==='car'?v.damage:this.progress.damage
    const paid=this.garage.towPaid
    if(this.progress.damage===damage&&this.progress.cash===this.garage.cash&&paid===!!this.progress.towPaid)return
    if(paid)this.progress.towPaid=true
    else delete this.progress.towPaid
    this.progress.damage=damage
    this.progress.cash=this.garage.cash
    this.save()
  }
  board(v:Motor,seed?:number){
    this.cancel()
    if(v.seated&&v.kind==='car'&&seed===ownerSeed)v.damage=this.progress.damage
  }
  arrive(stop:string){
    this.cancel()
    if(this.stop===stop||!findWalk(stop))return
    this.progress.stop=stop
    this.save()
  }
  /** Wages and fines. The balance never falls below nothing. */
  get cash(){return this.garage.cash}
  earn(amount:number){
    if(this.garage.towPaid&&amount<0)return
    this.garage.earn(amount);this.progress.cash=this.garage.cash;this.save()
  }
  cancel(){this.order=undefined}
  tick(dt:number,v?:Motor,seed?:number){
    if(!v?.seated){this.cancel();return}
    if(this.order){
      this.order.age+=dt
      if(!matches(this.order,v,this.garage.state(v,seed)))this.cancel()
    }
    this.observe(v,seed)
  }
  state(v?:Motor,seed?:number){
    const state=this.garage.state(v,seed)
    return {...state,stop:this.stop,save:this.saveStatus,damage:this.progress.damage,
      confirming:!!(v&&this.order&&matches(this.order,v,state))}
  }
  press(v:Motor,seed?:number,clear?:CheckBay):Result{
    const state=this.garage.state(v,seed)
    if(!state.id||!state.ready&&!state.canTow){
      this.cancel()
      return {step:'decline',paid:0}
    }
    if(!this.order||!matches(this.order,v,state)){
      this.order={motor:v,id:state.id,tow:state.canTow,price:state.price,age:0,x:v.x,z:v.z,yaw:v.yaw}
      return {step:'quote',paid:0}
    }
    if(this.order.age<.35)return {step:'wait',paid:0}
    this.cancel()
    const result=state.canTow?this.garage.tow(v,seed,clear):this.garage.repair(v,seed)
    if(!result.ok)return {step:result.blocked?'blocked':'decline',paid:0}
    this.observe(v,seed)
    return {step:state.canTow?'towed':'paid',paid:result.paid}
  }
}
