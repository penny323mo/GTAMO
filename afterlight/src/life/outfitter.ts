import type {Dye} from '../actors/dye.ts'
import type {Position} from '../world/types.ts'

export type Outfit={name:string;dye?:Dye}
/** What hangs on the rail. The first is what the player came in. */
export const outfits:readonly Outfit[]=[{name:'紅外套'},
  {name:'深藍外套配灰褲',dye:{top:0x24395c,bottom:0x6a6d72}},{name:'白外套配牛仔褲',dye:{top:0xdedcd5,bottom:0x3f5878}},
  {name:'黑外套配黑褲',dye:{top:0x1e2024,bottom:0x1b1c1f}},{name:'墨綠外套配卡其褲',dye:{top:0x2f4f3c,bottom:0x8d7f62}},
  {name:'芥黃外套配深褲',dye:{top:0xb98a2c,bottom:0x26282d}},{name:'天藍外套配白褲',dye:{top:0x6f9fc4,bottom:0xc9c7bf}}]
export const price=160
type Door=Position&{front?:{trade:string;shut:boolean}}
type Rail={getItem(k:string):string|null;setItem(k:string,v:string):void}
export type Fitting={
  cash():number
  pay(amount:number):void
  doors():readonly Door[]
  wear(dye?:Dye):void
  police:{readonly stars:number;readonly seen:boolean;forget():void}
  curtain(shut:boolean):void
  note(text:string):void
  store?:Rail
}
const key='gtamo-outfit',reach=2.1
/** Clothes shops: another jacket over the counter, which also shakes off a search for the old one. */
export class Outfitter{
  worn=0
  private owned=new Set([0])
  private readonly shop:Fitting
  private left=0
  private next=-1
  constructor(shop:Fitting){
    this.shop=shop
    try{
      const row=JSON.parse((shop.store??localStorage).getItem(key)??'null') as {worn?:unknown;owned?:unknown}|null
      if(Array.isArray(row?.owned))for(const n of row.owned)if(Number.isInteger(n)&&outfits[n as number])this.owned.add(n as number)
      if(typeof row?.worn==='number'&&this.owned.has(row.worn))this.worn=row.worn
    }catch{/* Dressed as he came. */}
    if(this.worn)shop.wear(outfits[this.worn]!.dye)
  }
  get busy(){return this.next>=0}
  /** What the counter has for somebody standing at the door. */
  offer(me:Position){
    if(this.busy||!this.shop.doors().some(d=>d.front?.trade==='clothes'&&!d.front.shut&&Math.hypot(d.x-me.x,d.z-me.z)<reach))return
    const n=(this.worn+1)%outfits.length,cost=this.owned.has(n)?0:price
    return {prompt:(cost?'買':'換返')+outfits[n]!.name+(cost?' $'+cost:''),run:()=>this.change(n,cost)}
  }
  private change(n:number,cost:number){
    if(this.shop.police.stars&&this.shop.police.seen){this.shop.note('警察望住，換唔到衫。');return false}
    if(this.shop.cash()<cost){this.shop.note('呢套要 MOP '+cost+'，唔夠錢。');return false}
    this.next=n;this.left=.9;this.shop.curtain(true);this.shop.pay(cost)
    return true
  }
  step(dt:number){
    if(this.next<0||(this.left-=dt)>0)return
    const n=this.next,bought=!this.owned.has(n),{police}=this.shop;this.next=-1
    this.worn=n;this.owned.add(n);this.shop.wear(outfits[n]!.dye);this.shop.curtain(false)
    const hidden=police.stars>0&&!police.seen;if(hidden)police.forget()
    this.shop.note((hidden?'換咗套衫，警察認唔出你。':'換咗'+outfits[n]!.name+'。')+(bought?'使咗 MOP '+price+'。':''))
    try{(this.shop.store??localStorage).setItem(key,JSON.stringify({worn:n,owned:[...this.owned]}))}catch{/* Kept for this visit. */}
  }
}
