import {Group,Vector3,type Object3D,type Quaternion} from 'three'
import {romaCurb} from '../roma/furnish-layout.ts'
import {groundHeight} from '../roma/road-profile.ts'
import type {Physics,Vec3} from '../sim/physics.ts'
import {walkFloor} from '../world/walks.ts'
import {cityProps,citySurface} from './throwable-city.ts'
import {contactShade} from './throwable-shadow.ts'
import {ThrowImpact} from './throw-impact.ts'
import {ThrowMotion,type StreetProp} from './throwable-motion.ts'
import {propModels,type ThrowKind} from './throwable-model.ts'

export type ThrowPlayer=Vec3&{yaw:number;speed?:number;gripYaw?:number}
export type ThrowLift={from:Quaternion;amount:number}
export type ThrowTarget=Vec3&{id:number}
export type ThrowHit=Vec3&{id:number;item:string;kind:ThrowKind;speed:number;impulse:number}
export type ThrowOptions={
  physics:Physics;city?:boolean;ground?:(x:number,z:number)=>number|undefined
  impactSkin?:(id:number)=>Object3D|null|undefined
  onHit?:(hit:ThrowHit)=>void;isWater?:(x:number,z:number,y:number)=>boolean
}
type Site=[string,ThrowKind,number,number,number,number]
const sites:Site[]=[
  ['S-bin-17.56','bin',17.56,.57,Math.PI-.052,1],
  ['S-bin-18.22','bin',18.22,.596,Math.PI+.035,.993],
  ['S-bin-18.89','bin',18.89,.58,Math.PI-.018,1.004],
  // Extra northern props are deliberate gameplay placements, not survey points.
  ['N-bin-25.54','bin',25.54,-.876,.057,1],
  ['N-crate-22.84','crate',22.84,-.91,-.103,1],
  ['N-can-24.48','can',24.48,-1.55,.42,1],
]

const up=new Vector3(0,1,0)
function valid(p:Vec3){return Number.isFinite(p.x+p.y+p.z)}
class ThrowableStreet extends Group{
  readonly items:StreetProp[]
  private readonly physics:Physics
  private readonly chest=new Vector3()
  private readonly models=propModels()
  private readonly motion:ThrowMotion
  private readonly impact?:ThrowImpact
  private readonly shade:ReturnType<typeof contactShade>
  private readonly focus?:Vector3
  private disposed=false
  private carried?:StreetProp
  get held(){return this.carried}
  constructor({physics,city=false,ground:sample=city?walkFloor:groundHeight,onHit,impactSkin,isWater}:ThrowOptions){
    super()
    this.name=city?'新口岸 · 可提物件':'Rua de Roma · 可提物件'
    this.physics=physics
    const ground=city?citySurface(sample):sample
    const homes=sites.map(([id,kind,x,offset,yaw,size])=>
      ({id,kind,x,z:romaCurb(x,offset<0?'north':'south')+offset,yaw,size}))
    if(city)homes.push(...cityProps)
    this.items=homes.map(({id,kind,x,z,yaw,size})=>{
      const {mesh,mass,half,label}=this.models.create(kind,id,size)
      mesh.position.set(x,(ground(x,z)??0)+half.y,z)
      mesh.rotation.y=yaw;this.add(mesh)
      return {id,kind,mass,size,label,mesh,half,position:mesh.position,velocity:new Vector3(),state:'rest'}
    })
    if(impactSkin&&onHit)this.impact=new ThrowImpact(physics,impactSkin,ground)
    const receive=this.impact&&onHit?(hit:ThrowHit)=>{
      const item=this.items.find(q=>q.id===hit.item)
      if(item)this.impact?.queue(hit,item)
      onHit(hit)
    }:onHit
    this.motion=new ThrowMotion(this.items,ground,physics,receive,isWater)
    if(city){this.focus=new Vector3(24,0,-10.56);this.motion.focus(this.focus)}
    this.shade=contactShade(this.items,ground,city);this.add(this.shade.mesh)
  }
  nearest(p:ThrowPlayer){return this.select(p,false)}
  reachable(p:ThrowPlayer){return this.select(p,true)}
  private select(player:ThrowPlayer,needPath:boolean){
    if(this.disposed||this.held||!valid(player)||!Number.isFinite(player.yaw))return
    let best:StreetProp|undefined,score=Infinity
    for(const item of this.items){
      if(item.state==='air'||item.velocity.length()>.77)continue
      const {position:p}=item,dx=p.x-player.x,dz=p.z-player.z,d=Math.hypot(dx,dz)
      if(d>1.67||Math.abs(p.y-player.y)>.99)continue
      const eye={x:player.x,y:player.y+1.06,z:player.z}
      if(this.physics.sight(eye,p)+.01<Math.hypot(dx,dz,p.y-eye.y))continue
      const cost=d-.153*(dx*Math.sin(player.yaw)+dz*Math.cos(player.yaw))
      if(cost<score&&(!needPath||this.clearPath(player,dx,dz,d))){best=item;score=cost}
    }
    return best
  }
  /** The chest ray can see over a low barrier. Check the path of the
   * advancing foot, knee and upper body before reserving a street object. */
  private clearPath(p:ThrowPlayer,dx:number,dz:number,d:number){
    const n=Math.max(1,Math.ceil(d/.105))
    for(let i=1;i<=n;i++){
      const t=i/n
      if(!this.physics.isClear(p.x+dx*t,p.y,p.z+dz*t,t<.82?.236:.128))return false
    }
    return true
  }
  private carry(item:StreetProp,p:ThrowPlayer,hand?:Vec3,lift?:ThrowLift){
    if(lift&&lift.amount<=0)return
    item.reserved=false
    const reach=item.kind==='bin'?.714:item.kind==='crate'?.584:.46
    const chest=this.chest.set(p.x,p.y+1.065,p.z)
    const target=hand&&valid(hand)&&Math.hypot(hand.x-p.x,hand.z-p.z)<(lift?2:1.6)?hand:
      {x:p.x+Math.sin(p.yaw)*reach,y:chest.y,z:p.z+Math.cos(p.yaw)*reach}
    item.position.set(target.x,lift?target.y:Math.max(p.y+item.half.y+.06,target.y),target.z)
    item.mesh.quaternion.setFromAxisAngle(up,p.gripYaw??p.yaw)
    if(lift)item.mesh.quaternion.slerp(lift.from,1-lift.amount)
    this.motion.grip(item,chest)
  }
  pickup(player:ThrowPlayer,reserve=false){
    const item=reserve?this.reachable(player):this.nearest(player)
    if(!item)return false
    if(this.focus)this.motion.focus(this.focus.copy(player))
    this.carried=item;this.motion.take(item);item.reserved=reserve
    if(!reserve)this.carry(item,player)
    return true
  }
  unreserve(){
    if(!this.held?.reserved)return
    this.motion.unreserve(this.held);this.carried=undefined;this.shade.update()
  }
  throw(yaw:number,pitch=0){
    if(!this.held||!Number.isFinite(yaw+pitch))return false
    this.motion.release(this.held,yaw,pitch);this.carried=undefined
    return true
  }
  drop(){
    if(!this.held)return false
    this.motion.release(this.held);this.carried=undefined
    return true
  }
  step(dt:number,player:ThrowPlayer,people:readonly ThrowTarget[]=[],hand?:Vec3,lift?:ThrowLift){
    if(this.disposed||dt<=0||!Number.isFinite(dt))return
    if(this.held&&valid(player)&&Number.isFinite(player.yaw))this.carry(this.held,player,hand,lift)
    if(this.focus&&valid(player))this.motion.focus(this.focus.copy(player))
    this.impact?.step(dt,people)
    this.motion.brush(player)
    if(this.motion.step(dt,people)&&this.focus)this.motion.focus(this.focus)
    this.shade.update()
  }
  presentImpact(){return this.impact?.present()}
  reset(){
    if(this.disposed)return
    this.impact?.reset();this.carried=undefined;this.motion.reset()
    if(this.focus)this.motion.focus(this.focus)
    this.shade.update()
  }
  dispose(){
    if(this.disposed)return
    this.disposed=true;this.carried=undefined
    this.impact?.reset();this.motion.dispose();this.shade.dispose();this.models.dispose();this.removeFromParent();this.clear()
  }
}
export function createThrowables(options:ThrowOptions){return new ThrowableStreet(options)}
