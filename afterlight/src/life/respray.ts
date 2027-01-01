import type {Motor} from '../sim/motor.ts'
import type {CarStyle} from '../actors/car-styles.ts'
import {stationAt,type Station} from '../world/stations.ts'

/** The colours a shop sprays in a hurry. */
export const coats=[0x2c5d8f,0xe6e4de,0x8f2f27,0x2f6a4b,0x1b1f25,0xb9872d,0x6d7479] as const
type Body={paint:number;repaint(colour:number,style?:CarStyle):void}
export type Shop={
  cash():number
  pay(amount:number):void
  /** The body of the car being driven, if it can be painted. */
  body():Body|undefined
  /** Stars, and whether an officer has the player in sight. */
  police:{readonly stars:number;readonly seen:boolean;forget():void}
  /** Closes and opens the picture while the work is done. */
  curtain(shut:boolean):void
  /** The car is no longer what it was, a taxi for one. */
  altered(motor:Motor):void
  note(text:string):void
}
export const fee=(damage:number)=>150+Math.round(Math.min(1,damage)*12)*10
/** Drive into a petrol station, stop, pay: another colour, no dents, and nobody looking for this car any more. */
export class Respray{
  done=0
  private readonly shop:Shop
  private job?:{motor:Motor;left:number;painted:boolean;price:number}
  constructor(shop:Shop){this.shop=shop}
  get busy(){return !!this.job}
  /** What the button says here, or why it cannot be done. */
  offer(motor:Motor|undefined):{station:Station;price:number;ready:boolean;tip:string}|undefined{
    if(this.job||!motor||motor.kind!=='car')return
    const station=stationAt(motor),{police}=this.shop
    if(!station||!this.shop.body())return
    const price=fee(motor.damage),say=(tip:string,ready=false)=>({station,price,ready,tip})
    if(police.stars&&police.seen)return say('警察望住，噴唔到')
    if(Math.abs(motor.speed)>.6)return say('停定車就可以噴漆')
    if(this.shop.cash()<price)return say('噴漆 MOP '+price+' · 唔夠錢')
    return say('噴漆修車 · MOP '+price,true)
  }
  start(motor:Motor){
    const o=this.offer(motor)
    if(!o)return false
    if(!o.ready){this.shop.note(o.tip+'。');return true}
    this.job={motor,left:2.2,painted:false,price:o.price};this.shop.curtain(true)
    return true
  }
  /** The car stands still while the curtain is down. */
  step(dt:number,motor:Motor|undefined){
    const j=this.job
    if(!j)return
    if(motor!==j.motor){this.job=undefined;this.shop.curtain(false);return}
    j.left-=dt;motor.speed=0
    if(!j.painted&&j.left<1.1){
      j.painted=true
      const body=this.shop.body(),wanted=this.shop.police.stars>0
      // Seen after all, between the button and the curtain: no charge.
      if(wanted&&this.shop.police.seen){this.shop.note('警察嚟到，噴唔成。')}
      else if(body){
        this.shop.pay(j.price);body.repaint(coats.filter(c=>c!==body.paint)[this.done%(coats.length-1)]!,'saloon')
        motor.damage=0;motor.limping=false;this.shop.altered(motor);this.done++
        if(wanted)this.shop.police.forget()
        this.shop.note((wanted?'換咗色，警察認唔出架車。':'新色，冇晒凹位。')+'使咗 MOP '+j.price+'。')
      }
    }
    if(j.left<=.7)this.shop.curtain(false)
    if(j.left<=0)this.job=undefined
  }
}
