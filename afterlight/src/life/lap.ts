import {BufferGeometry,Float32BufferAttribute,Mesh,MeshStandardMaterial} from 'three'
import type {Motor} from '../sim/motor.ts'
import {along,gates,lapLength,stretch} from '../world/circuit.ts'

/** Seconds for a lap of the Guia Circuit among the day's traffic, and what the club pays. */
export const medals=[{zh:'金牌',within:330,pay:600},{zh:'銀牌',within:400,pay:350},{zh:'銅牌',within:500,pay:180}] as const
export const stopwatch=(s:number)=>Math.floor(s/60)+':'+(Math.floor(s%60*10)/10).toFixed(1).padStart(4,'0')
export type Best={time:number;splits:number[]}
type Store=Pick<Storage,'getItem'|'setItem'>
const key='gtamo.lap.v1',reach=17,grid=15
export function readBest(store?:Store):Best|undefined{
  try{const b=JSON.parse((store??localStorage).getItem(key)??'null') as Best|null
    if(b&&b.time>60&&b.time<3600&&Array.isArray(b.splits)&&b.splits.length===gates.length&&b.splits.every(Number.isFinite))return {time:b.time,splits:[...b.splits]}
  }catch{/* No record can be read: the next lap sets one. */}
  return undefined
}
export type Club={earn(amount:number):void;note(text:string):void;store?:Store}
/** One lap against the clock, in whatever one came in. Pull up at the line, face down the road, go. */
export class Lap{
  phase:'idle'|'count'|'run'='idle'
  /** Time so far, and the gate to pass next. */
  time=0
  next=0
  done=0
  best?:Best
  /** The course ahead, for the small map. */
  line?:[number,number][]
  private readonly club:Club
  private splits:number[]=[]
  private motor?:Motor
  private wait=0
  private away=0
  private last?:{x:number;z:number}
  constructor(club:Club){this.club=club;this.best=readBest(club.store)}
  get active(){return this.phase!=='idle'}
  get target(){return this.phase==='idle'?undefined:gates[this.next]}
  get task(){
    if(this.phase==='count')return '預備 '+Math.ceil(this.wait)
    return this.phase==='run'?(this.away?'返上車！':gates[this.next]!.zh+' '+(this.next+1)+'/'+gates.length):''
  }
  /** What the button says at the line, or why it cannot be done. */
  offer(motor:Motor|undefined,stars:number):{price:number;ready:boolean;tip:string}|undefined{
    const start=along(0)
    if(this.active||!motor||motor.kind==='bus'||Math.hypot(motor.x-start.x,motor.z-start.z)>grid)return
    const say=(tip:string,ready=false)=>({price:0,ready,tip})
    if(stars)return say('甩咗警察先可以開賽')
    if(Math.abs(motor.speed)>.6)return say('停喺起步線，挑戰東望洋一圈')
    if(Math.cos(motor.yaw-start.yaw)<.35)return say('車頭要向西，順住賽道')
    return say('東望洋計時賽'+(this.best?' · 最快 '+stopwatch(this.best.time):' · 一圈 '+(lapLength/1000).toFixed(1)+' 公里'),true)
  }
  start(motor:Motor,stars:number){
    const o=this.offer(motor,stars)
    if(!o)return false
    if(!o.ready){this.club.note(o.tip+'。');return true}
    this.motor=motor;this.phase='count';this.wait=3;this.time=this.next=this.away=0;this.splits=[];this.last=undefined;this.show();return true
  }
  private show(){this.line=stretch(this.next?gates[this.next-1]!.at-40:0,Math.min(lapLength,gates[this.next]!.at+700))}
  step(dt:number,motor:Motor|undefined,held=false){
    if(this.phase==='idle')return
    if(held){this.stop('俾警察截停，今圈唔算。');return}
    if(this.phase==='count'){
      if(motor!==this.motor){this.stop('落咗車，取消開賽。');return}
      motor!.speed=0;if((this.wait-=dt)<=0){this.phase='run';this.club.note('開車！')}
      return
    }
    this.time+=dt
    if(this.time>900){this.stop('超過十五分鐘，今圈唔算。');return}
    // A wreck may be left for another car, but not for long.
    if(!motor){this.last=undefined;if((this.away+=dt)>25)this.stop('離開架車太耐，今圈唔算。');return}
    this.away=0
    const g=gates[this.next]!,was=this.last??motor,dx=motor.x-was.x,dz=motor.z-was.z,l=dx*dx+dz*dz,jump=l>400
    // Nearest point of this step, as a fast car covers metres in one.
    const t=l&&!jump?Math.max(0,Math.min(1,((g.x-was.x)*dx+(g.z-was.z)*dz)/l)):1
    this.last={x:motor.x,z:motor.z}
    if(Math.hypot(was.x+dx*t-g.x,was.z+dz*t-g.z)>reach)return
    this.splits.push(this.time)
    const old=this.best?.splits[this.next],gap=old===undefined?undefined:this.time-old
    if(++this.next<gates.length){
      this.show()
      this.club.note(g.zh+' · '+stopwatch(this.time)+(gap===undefined?'':gap<0?' · 快 '+(-gap).toFixed(1)+' 秒':' · 慢 '+gap.toFixed(1)+' 秒'));return
    }
    const record=!this.best||this.time<this.best.time,medal=medals.find(m=>this.time<=m.within),before=this.best&&medals.find(m=>this.best!.time<=m.within)
    // The full prize for a better medal than before, a fifth of it for doing it again.
    const pay=!medal?0:!before||medal.within<before.within?medal.pay:Math.round(medal.pay/5)
    if(record){this.best={time:this.time,splits:[...this.splits]};try{(this.club.store??localStorage).setItem(key,JSON.stringify(this.best))}catch{/* Kept for this session only. */}}
    if(pay)this.club.earn(pay)
    this.done++
    this.stop('完成一圈 '+stopwatch(this.time)+(medal?' · '+medal.zh+' · MOP '+pay:' · 未夠快攞獎牌')+(record&&this.done+(before?1:0)>1?' · 新紀錄':''))
  }
  stop(why?:string){this.phase='idle';this.motor=this.line=this.last=undefined;if(why)this.club.note(why)}
}
/** The line itself: three rows of black and white across the road. */
export function chequers(half=5.2,y=.006){
  const at:number[]=[],tint:number[]=[],index:number[]=[],size=.52,n=Math.round(half*2/size)
  for(let i=0;i<n;i++)for(let j=0;j<3;j++){const k=at.length/3,u=-half+i*size,v=(j-1.5)*size,c=(i+j)%2?.025:.72;for(const [a,b] of [[u,v],[u,v+size],[u+size,v+size],[u+size,v]] as const){at.push(a,0,b);tint.push(c,c,c)}index.push(k,k+1,k+2,k,k+2,k+3)}
  const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(at,3));g.setAttribute('color',new Float32BufferAttribute(tint,3));g.setIndex(index);g.computeVertexNormals()
  const m=new Mesh(g,new MeshStandardMaterial({vertexColors:true,roughness:.85,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})),start=along(0)
  m.name='Guia Circuit · line';m.position.set(start.x,y,start.z);m.rotation.y=start.yaw;m.receiveShadow=true;return m
}
