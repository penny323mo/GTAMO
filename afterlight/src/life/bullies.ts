import {Actor} from './actor.ts'
import type {Traffic} from './traffic.ts'
import type {Pavement,Seeker} from './robbery.ts'
import type {Position} from '../world/types.ts'

type Spot=Position&{y:number}
type Street=Pick<Traffic,'actors'|'take'|'kerbs'>
const gap=(a:Position,b:Position)=>Math.hypot(a.x-b.x,a.z-b.z)
/** What the shopkeeper gives for being left in peace. */
export const gratitude=120
const first=150,between=200
/** Seconds before the money changes hands, and how near one may come before they mind. */
const patience=55,earshot=4.2,farOff=60
const keepers=['cardigan','uncle','auntie','office'],thugs=['black-tee','cap','dark-shirt']
const shouts=['收數佬|今個月份「保護費」呢？','街坊|大佬，生意淡呀，寬限多幾日啦！','收數佬|寬限？你間舖仲想唔想開呀？']

/** Now and then two men lean on a shopkeeper in the street. The player may see
 * them off, or walk on: then they take the money and go. */
export class Bullies{
  phase:'quiet'|'threat'|'fight'='quiet'
  victim?:Actor
  readonly men:Actor[]=[]
  helped=0
  paid=0
  private readonly street:Pavement
  private readonly random:()=>number
  private readonly gone:Actor[]=[]
  private wait=first
  private age=0
  private minded=0
  private said=0
  private serial=0
  constructor(street:Pavement,random=Math.random){this.street=street;this.random=random}
  get active(){return this.phase!=='quiet'}
  get target():Position|undefined{return this.phase==='threat'?this.victim:this.phase==='fight'?this.men.find(m=>!m.beaten):undefined}
  get task(){return this.phase==='threat'?'有人俾人恐嚇，幫手定係行開？':this.phase==='fight'?'打走兩個收數佬':''}
  step(dt:number,sim:Street|undefined,me:Seeker,free:boolean){
    if(!sim)return
    for(const g of [...this.gone])if(!sim.actors.includes(g)||gap(g,me)>60){sim.take(g);this.gone.splice(this.gone.indexOf(g),1)}
    if(!free){if(this.active)this.end(sim);return}
    if(this.phase==='quiet'){
      if((this.wait-=dt)>0||Math.abs(me.speed)>(me.driving?12:9))return
      this.wait=4;this.stage(sim,me);return
    }
    this.age+=dt
    // Somebody run over by a car is out of it, whoever was driving.
    for(const m of this.men)if(!m.beaten&&!sim.actors.includes(m))m.beaten=true
    if(!this.victim||!sim.actors.includes(this.victim)){this.end(sim);return}
    if(gap(this.victim,me)>farOff){if(this.phase==='fight')this.street.note('嗰兩個人冇再追嚟。');this.end(sim);return}
    if(this.phase==='threat'){
      if(this.said<shouts.length&&gap(this.victim,me)<26&&this.age>1+this.said*4.5){const [who,line]=shouts[this.said++]!.split('|') as [string,string];this.street.say([[who,line]])}
      const close=!me.driving&&gap(this.victim,me)<earshot
      if(close&&!this.minded)this.street.say([['收數佬','望咩呀？唔關你事，行開！']])
      this.minded=close?this.minded+dt:this.minded&&Math.max(.01,this.minded-dt*.5)
      if(this.minded>3.5)this.rouse()
      else if(this.age>patience){this.paid++;if(gap(this.victim,me)<30)this.street.note('街坊畀咗錢，嗰兩個人走咗。');this.end(sim)}
      return
    }
    if(this.men.every(m=>m.beaten)){
      this.helped++;this.street.earn(gratitude);this.street.say([['街坊','多謝你呀！佢哋成日嚟搞事，好彩有你。']]);this.street.note('幫咗街坊，收到 MOP '+gratitude);this.end(sim)
    }
  }
  /** Both turn on the player; the shopkeeper gets out of the way. */
  private rouse(){
    if(this.phase!=='threat')return
    this.phase='fight'
    for(const m of this.men){m.manner=undefined;m.talking=false;if(!m.beaten)m.errand='hunt'}
    const v=this.victim!,a=this.men[0]!,b=this.men[1]!,x=v.x-(a.x+b.x)/2,z=v.z-(a.z+b.z)/2,l=Math.hypot(x,z)||1
    for(const t of [0,1,-1,2,-2]){const c=Math.cos(t),s=Math.sin(t),q={x:v.x+(x*c+z*s)/l*4,y:v.y,z:v.z+(z*c-x*s)/l*4};if(this.street.room(q.x,q.y,q.z)&&this.street.clear(v,q)){v.manner=undefined;v.errand='go';v.haste=2.6;v.goal=q;break}}
    this.street.say([['收數佬','你搵死呀？做低佢！']])
  }
  /** The player has hit someone. Whether it was one of the two. */
  struck(id:number,down:boolean){
    const m=this.men.find(m=>m.id===id);if(!m)return this.gone.some(g=>g.id===id&&thugs.includes(g.figure??''))
    if(this.phase==='threat')this.rouse()
    if(down){m.beaten=true;m.errand='leave'}
    return true
  }
  private stage(sim:Street,me:Seeker){
    const s=Math.sin(me.yaw),c=Math.cos(me.yaw),near=me.driving?40:16,far=me.driving?90:46
    const at=(x:number,z:number):Spot=>({x,y:this.street.floor(x,z),z}),open=(p:Spot)=>this.street.paved(p.x,p.z)&&this.street.room(p.x,p.y,p.z)
    const list=[...sim.kerbs(me,near,far,9)].filter(p=>((p.x-me.x)*s+(p.z-me.z)*c)/gap(p,me)>.3)
    const start=Math.floor(this.random()*list.length)
    for(let i=0;i<list.length;i++){
      const p=list[(start+i)%list.length]!,v=at(p.x,p.z);if(!open(v)||!this.street.clear(me as Spot,v))continue
      // The shopkeeper in the middle, one man before him and one at his side.
      const a=at(v.x+Math.sin(p.yaw)*1.05,v.z+Math.cos(p.yaw)*1.05),b=at(v.x+Math.sin(p.yaw+1.9)*1.25,v.z+Math.cos(p.yaw+1.9)*1.25)
      if(!open(a)||!open(b))continue
      const n=this.serial+=3,pick=(l:string[])=>l[Math.floor(this.random()*l.length)]!,to=(q:Position)=>Math.atan2(v.x-q.x,v.z-q.z),room=this.street.room
      const who=(k:number,q:Spot,yaw:number,figure:string)=>{const o=new Actor(38_000_000_000+n+k,n+k,{...q,yaw},room);o.figure=figure;return o}
      this.victim=who(0,v,p.yaw+.5,pick(keepers));this.victim.manner='wait_a'
      const k=Math.floor(this.random()*thugs.length)
      this.men.push(who(1,a,to(a),thugs[k]!),who(2,b,to(b),thugs[(k+1)%3]!));this.men[0]!.manner='talk_b';this.men[1]!.manner='hips_a'
      sim.actors.push(this.victim,...this.men);this.phase='threat';this.age=this.minded=this.said=0;return
    }
  }
  private end(sim:Street){
    for(const m of this.men)if(sim.actors.includes(m)){m.manner=undefined;m.errand='leave';this.gone.push(m)}
    const v=this.victim;if(v&&sim.actors.includes(v)){v.manner=undefined;v.errand='go';v.haste=1.3;v.goal={x:v.x+Math.sin(v.yaw+1.57)*16,z:v.z+Math.cos(v.yaw+1.57)*16};this.gone.push(v)}
    this.men.length=0;this.victim=undefined;this.phase='quiet';this.wait=between*(.8+this.random()*.5)
  }
  clear(sim?:Street){
    if(sim)for(const g of [this.victim,...this.men,...this.gone])if(g)sim.take(g)
    this.gone.length=this.men.length=0;this.victim=undefined;this.phase='quiet';this.wait=first
  }
}
