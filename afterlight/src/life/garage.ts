import {cuts,groundHeight,roadEdge} from '../roma/road-profile.ts'
import {garage as repairAtBay,type Motor} from '../sim/motor.ts'
import {onRoma} from '../world/district.ts'

// Fictional gameplay services, anchored to the eastern modeled ramp. The
// western ramp already serves as a waiting point for bus passengers.
const east=cuts.north.filter(c=>c.garage).at(-1)!
const x=(east.low+east.high)/2,z=roadEdge(x,'north')-2.5
export const serviceBay=Object.freeze({x,y:groundHeight(x,z)!,z,yaw:Math.PI})
export const ownerSeed=6601,towCost=35
type Status='foot'|'invalid'|'unsupported'|'far'|'moving'|'clean'|'funds'|'ready'
type Ownership='owned'|'borrowed'|null
type Clearance=(x:number,y:number,z:number,radius:number,motor:Motor)=>boolean

function local(v:Motor){
  const ground=groundHeight(v.x,v.z)
  return ground!==undefined&&onRoma(v)&&Math.abs(ground-v.y)<.15
}
function inside(v:Motor){
  const dx=Math.abs(v.x-x),dz=Math.abs(v.z-z)
  if(dx>1.8||dz>1.4||!local(v))return false
  // Count the projected body, so a diagonal bonnet outside the apron
  // cannot collect a repair from the through lane.
  const s=Math.abs(Math.sin(v.yaw)),c=Math.abs(Math.cos(v.yaw))
  if(s>.5)return false
  const rx=(v.width*c+v.length*s)/2,rz=(v.length*c+v.width*s)/2
  return dx+rx<3.4&&v.z+rz<=roadEdge(x,'north')+.6
}
function clear(v:Motor,available:Clearance){
  // Axis-aligned at the destination, with overlapping 35 cm probes.
  // The caller checks the active view, its static solids and live traffic.
  const nx=Math.ceil(v.width/.42),nz=Math.ceil(v.length/.42)
  for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
    const u=x+(i/nx-.5)*v.width,w=z+(j/nz-.5)*v.length
    const y=groundHeight(u,w)
    if(y===undefined||!available(u,y,w,.35,v))return false
  }
  return true
}

/** Session state only. The caller owns the one wallet for the whole game,
 * independent of the driver's current ride, stops and streamed districts. */
export class Garage{
  private readonly wallet:{cash:number}
  private readonly rides=new WeakMap<Motor,string>()
  private next=0
  private reserved?:{id:string;price:number}
  private towing=false
  private redelivery=false
  constructor(cash=300,prepaid=false){
    if(!Number.isSafeInteger(cash)||cash<0)throw new RangeError('Invalid garage balance')
    this.wallet={cash}
    if(prepaid&&cash>=120){
      this.reserved={id:'curb:'+ownerSeed,price:120}
      this.redelivery=true
    }
  }
  get cash(){return this.wallet.cash}
  earn(amount:number){this.wallet.cash=Math.max(0,Math.min(1_000_000,this.wallet.cash+Math.round(amount)))}
  get towPaid(){return this.reserved?.id==='curb:'+ownerSeed}
  private key(v:Motor,seed?:number){
    if(seed!==undefined)return 'curb:'+seed
    let id=this.rides.get(v)
    if(!id){id='ride:'+(++this.next);this.rides.set(v,id)}
    return id
  }
  state(v?:Motor,seed?:number){
    let id:string|null=null,ownership:Ownership=null,status:Status='foot'
    let towFee=towCost,price=0,distance:number|null=null,inBay=false,canTow=false
    if(v?.seated){
      if(![v.x,v.y,v.z,v.yaw,v.speed,v.damage,v.width,v.length].every(Number.isFinite)||
        v.damage<0||v.damage>1||v.width<=0||v.length<=0||
        seed!==undefined&&(!Number.isSafeInteger(seed)||seed<0))status='invalid'
      else if((v.kind!=='car'&&v.kind!=='bike')||v.width>2.1||v.length>5)status='unsupported'
      else{
        id=this.key(v,seed)
        ownership=seed===ownerSeed&&v.kind==='car'?'owned':'borrowed'
        price=v.repairCost;distance=Math.hypot(v.x-x,v.z-z)
        inBay=inside(v)
        const stopped=Math.abs(v.speed)<=.35
        const available=this.cash-(this.reserved&&id!==this.reserved.id?this.reserved.price:0)
        if(this.redelivery&&ownership==='owned'&&this.reserved?.id===id)towFee=0
        canTow=(!this.reserved||towFee===0)&&!this.towing&&!inBay&&stopped&&v.damage===1&&this.cash>=price+towFee&&local(v)
        status=!inBay?'far':!stopped?'moving':!price?'clean':price>available?'funds':'ready'
      }
    }
    return {cash:this.cash,id,ownership,price,distance,inBay,status,ready:status==='ready',canTow,towFee}
  }
  repair(v?:Motor,seed?:number){
    const before=this.state(v,seed)
    const ok=!!v&&!this.towing&&before.ready&&
      Object.getOwnPropertyDescriptor(v,'damage')?.writable===true&&repairAtBay(v,this.wallet,serviceBay)
    if(ok&&this.reserved?.id===before.id){this.reserved=undefined;this.redelivery=false}
    return {...(ok?this.state(v,seed):before),ok,paid:ok?before.price:0,blocked:false}
  }
  tow(v:Motor,seed?:number,available?:Clearance){
    const before=this.state(v,seed)
    const refused={...before,ok:false,paid:0,blocked:false}
    if(!before.canTow)return refused
    this.towing=true
    try{
      if(!available||!clear(v,available))return {...refused,blocked:true}
      const pose={...serviceBay,speed:0,steer:0,impact:0,limping:false}
      if(Object.keys(pose).some(k=>!Object.getOwnPropertyDescriptor(v,k)?.writable))return refused
      Object.assign(v,pose)
      this.wallet.cash-=before.towFee
      this.redelivery=false
      this.reserved={id:before.id!,price:before.price}
    }finally{this.towing=false}
    // Still broken. A separate local repair is required before driving.
    return {...this.state(v,seed),ok:true,paid:before.towFee,blocked:false}
  }
}
