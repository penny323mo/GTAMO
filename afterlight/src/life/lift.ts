import {Actor} from './actor.ts'
import {Fares,gap,near,type Cab,type Curb,type Stop,type Street} from './fares.ts'

/** Kerbs beside the hospitals' own streets. */
export const hospitals:readonly Stop[]=[
  {zh:'仁伯爵綜合醫院',x:-349.7,z:-643.8},{zh:'鏡湖醫院',x:-469.7,z:-1359.5},{zh:'科大醫院',x:19.4,z:4147.1},
]
/** What they press on the driver, and more for every second in hand. */
export const thanks=(left:number)=>150+2*Math.round(left)
/** Seconds to get there: brisk, but no race. */
export const allowance=(metres:number)=>Math.round(30+metres*1.5/10.5)
const figures=['grandpa','uncle','auntie','cardigan','brown-dress']

/** Somebody taken ill at the kerb, who cannot wait for an ambulance. Any car
 * will do. Driving on is no crime: they ring for one instead. */
export class Lift extends Fares{
  saved=0
  private patience=0
  constructor(curb:Curb,random=Math.random){super(curb,random);this.pause=260;this.rest=210}
  override get task(){
    return this.phase==='riding'?'趕送'+this.job!.to.zh:this.phase==='boarding'?'等佢上車':this.phase==='waiting'?'有人唔舒服，停低送佢去醫院':''
  }
  override step(dt:number,sim:Street|undefined,cab:Cab|undefined,at:Parameters<Fares['step']>[3],stars:number){
    super.step(dt,sim,cab,at,stars)
    if(this.phase!=='waiting'){this.patience=0;return}
    if(sim&&(this.patience+=dt)>50){this.drop(sim,at);this.curb.note('路人叫咗白車，唔使擔心。')}
  }
  protected override greet(){}
  protected override seated(){this.curb.say([['路人','唔該晒你……個心口好痛，快啲送我去醫院。']])}
  protected override call(sim:Street,cab:Cab){
    const s=Math.sin(cab.yaw),k=Math.cos(cab.yaw)
    // Always ahead, at the side of this very street, with room to slow down.
    const list=[...sim.kerbs(cab,45,140)].filter(p=>this.curb.paved(p.x,p.z)&&this.curb.room(p.x,cab.y,p.z))
      .map(p=>{const d=gap(p,cab);return {p,d,ahead:((p.x-cab.x)*s+(p.z-cab.z)*k)/d}}).filter(q=>q.ahead>0&&q.d*Math.sqrt(Math.max(0,1-q.ahead*q.ahead))<13)
      .sort((a,b)=>Math.abs(a.d-80)-Math.abs(b.d-80))
    const p=list[0]?.p
    if(!p)return
    const to=[...hospitals].sort((a,b)=>gap(a,p)-gap(b,p))[0]!,metres=gap(to,p)
    if(metres<220||metres>2600)return
    const allowed=allowance(metres),n=++this.serial,variant=Math.floor(this.random()*12),figure=figures[Math.floor(this.random()*figures.length)]!
    const who=new Actor(40_000_000_000+n,variant,{x:p.x,z:p.z,y:this.curb.floor(p.x,p.z),yaw:p.yaw-Math.PI/2},(x,y,z)=>this.curb.room(x,y,z))
    who.figure=figure;sim.actors.push(who);this.caller=who;this.phase='waiting'
    this.job={to,metres,allowed,left:allowed,knocks:0,wear:cab.damage,variant,figure,id:who.id}
    this.curb.say([['路人','喂！停車呀，幫幫手！我好唔舒服！']])
  }
  protected override ride(dt:number,sim:Street,cab:Cab,stars:number){
    const job=this.job!,still=Math.abs(cab.speed)<.7
    job.left=Math.max(0,job.left-dt)
    // Being thrown about does a sick person no good.
    if(cab.damage>job.wear+.015){job.left=Math.max(0,job.left-8);if(!this.moan){this.moan=7;this.curb.say([['路人','哎呀……小心啲……']])}}
    job.wear=cab.damage
    if(!job.left){
      if(!this.told){this.told=true;this.curb.say([['路人','我頂唔順喇，停車，我叫咗白車。']])}
      if(still){this.alight(sim,cab);this.curb.note('趕唔切，白車會接手。');this.finish()}
      return
    }
    if(stars&&!this.moan){this.moan=12;this.curb.say([['路人','後面有警車……唔好停，快啲去醫院！']])}
    if(!still||gap(job.to,cab)>near)return
    const sum=thanks(job.left);this.alight(sim,cab);this.curb.earn(sum);this.saved++
    this.curb.say([['路人','多謝你救咗我，呢啲你收低。']]);this.curb.note('及時送到醫院，收到 MOP '+sum);this.finish()
  }
  protected override finish(){super.finish();this.told=false}
}
