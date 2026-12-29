import {Quaternion,Vector3,type SkinnedMesh} from 'three'
import type {Physics} from '../sim/physics.ts'
import type {StreetProp} from './throwable-motion.ts'
import type {ThrowHit,ThrowOptions,ThrowTarget} from './throwable-street.ts'
import {markRebound,takeRebound} from '../actors/throw-response.ts'
import {impactSurface} from './throw-contact-surface.ts'

type Hit={item:StreetProp;target:ThrowTarget;age:number;dir:Vector3;speed:number;floor:number;body?:SkinnedMesh}
export type ThrowSurface={id:number;item:string;body:SkinnedMesh;dir:Vector3;point:Vector3}
type Rebound=Hit&{offset:number;turn:Quaternion;rolling:boolean}
const identity=new Quaternion()
const duration=8/60

/** A resident's broad collision cylinder reverses the solver velocity before
 * the encounter queue can apply the hit. Only after that same resident takes
 * damage, place the visible prop at the actual skin, then ease the rebound
 * back onto Rapier's path. Position, velocity and spin remain solver-owned. */
export class ThrowImpact{
  private readonly physics:Physics
  private readonly ground:NonNullable<ThrowOptions['ground']>
  private readonly skin:NonNullable<ThrowOptions['impactSkin']>
  private people:readonly ThrowTarget[]=[]
  private pending?:Hit
  private active?:Rebound
  private readonly centre=new Vector3()
  private readonly extent=new Vector3()
  private readonly pose=new Quaternion()
  constructor(physics:Physics,skin:NonNullable<ThrowOptions['impactSkin']>,ground:NonNullable<ThrowOptions['ground']>){
    this.physics=physics;this.skin=skin;this.ground=ground
  }
  queue(hit:ThrowHit,item:StreetProp){
    const target=this.people.find(n=>n.id===hit.id)
    const speed=Math.hypot(item.velocity.x,item.velocity.z)
    if(!target||speed<.5)return
    this.forget()
    const floor=this.ground(item.position.x,item.position.z)??0
    this.pending={item,target,speed,floor,age:0,dir:new Vector3(item.velocity.x/speed,0,item.velocity.z/speed)}
  }
  step(dt:number,people:readonly ThrowTarget[]){
    this.people=people
    const hit=this.pending
    if(hit){
      hit.age+=dt
      if(hit.age>2/60||!people.includes(hit.target))this.forget()
      else if(!hit.body&&hit.age>=1/60-1e-8){
        // Get the victim identity when the queue applies damage. No vertex
        // reads here. StreetLife will update the live pose before present().
        const body=this.skin(hit.target.id) as SkinnedMesh|undefined
        if(!body?.isSkinnedMesh||!body.visible)this.forget()
        else{
          hit.body=body
          markRebound(body,hit.item.kind,Math.atan2(-hit.dir.x,-hit.dir.z))
        }
      }
    }
    if(this.active&&(this.active.age+=dt)>=duration)this.release()
  }
  private forget(){
    if(this.pending?.body)takeRebound(this.pending.body)
    this.pending=undefined
  }
  private release(){
    if(!this.active)return
    const {mesh}=this.active.item
    mesh.matrixAutoUpdate=true;mesh.updateMatrix()
    this.active=undefined
  }
  reset(){
    this.release();this.forget();this.people=[]
  }
  private resolve(hit:Hit){
    const {item,target,dir,speed}=hit
    if((item.state!=='air'&&item.state!=='rolling')||!item.mesh.visible||!this.people.includes(target))return
    const skin=hit.body
    if(!skin?.isSkinnedMesh||!skin.visible)return
    const measure=impactSurface(item.mesh,skin,dir)
    if(!measure)return
    const q=item.mesh.quaternion,turn=new Quaternion()
    const point=new Vector3(),sample=new Vector3()
    let offset=measure(q,point)
    if(!Number.isFinite(offset))return
    // If the flat face would have to travel farther than a free-flight step
    // plus the rebound, favour a leading corner. A deep rim strike pitches
    // back about the cross axis instead of sliding through the body.
    const reach=(speed+item.velocity.length())/60
    if((item.kind==='crate'&&offset>reach)||(item.state==='air'&&item.kind==='bin'&&offset<-reach)){
      const axis=offset>0?new Vector3(0,1,0):new Vector3(-dir.z,0,dir.x)
      // A heavier bin yields around the rim sooner. Limit additional
      // rotation to 15 degrees on the bin and 22.5 degrees on the crate.
      const crate=item.kind==='crate'
      const bend=Math.min(crate?Math.PI/8:Math.PI/12,(Math.abs(offset)-reach)*(crate?3.6:5))
      const trial=new Quaternion().setFromAxisAngle(axis,bend)
      const gap=measure(this.pose.multiplyQuaternions(trial,q),sample)
      if(Math.abs(gap)<Math.abs(offset)){point.copy(sample);turn.copy(trial);offset=gap}
      // At ground height either crate corner can reach a shin first.
      // Only rotate about world up so the tread height stays unchanged.
      if((item.kind==='bin'&&offset < -reach)||(item.state==='rolling'&&offset>reach)){
        trial.setFromAxisAngle(axis,-bend)
        const forward=measure(this.pose.multiplyQuaternions(trial,q),sample)
        if(Math.abs(forward)<Math.abs(offset)){point.copy(sample);turn.copy(trial);offset=forward}
      }
    }
    if(Math.abs(offset)>.395)return
    this.release()
    const rebound={...hit,body:undefined,age:0,offset:offset-.001,turn,rolling:item.state==='rolling'}
    if(!this.clear(rebound,rebound.offset))return
    this.active=rebound
    return {id:target.id,item:item.id,body:skin,dir,point}
  }
  private clear(hit:Rebound,delta:number){
    const {item,target,dir}=hit,r=item.half.length()
    if(hit.rolling||item.state==='rolling'){
      // Keep the contact patch on the solver's surface. Don't carry a
      // correction across a raised kerb or ledge. As in ThrowMotion.level,
      // the ordinary city surface outside a raised walk has datum zero.
      if(!Number.isFinite(hit.floor)||hit.turn.x!==0||hit.turn.z!==0)return false
      const {x,z}=item.position
      for(const t of [0,.5,1])for(const edge of [-1,0,1]){
        const side=edge*Math.max(item.half.x,item.half.z)
        const y=this.ground(x+dir.x*delta*t+dir.z*side,z+dir.z*delta*t-dir.x*side)??0
        if(!Number.isFinite(y)||Math.abs(y-hit.floor)>.015)return false
      }
    }
    const middle=this.centre.copy(item.position).addScaledVector(dir,delta*.5)
    const sweep=Math.abs(delta)*.5
    this.extent.set(r+Math.abs(dir.x)*sweep,r,r+Math.abs(dir.z)*sweep)
    let blocked=false
    this.physics.visitSolids(middle,this.extent,()=>{blocked=true})
    if(blocked)return false
    for(const n of this.people){
      if(n===target||n.y>middle.y+r||n.y+1.8<middle.y-r)continue
      if(Math.hypot(n.x-middle.x,n.z-middle.z)<r+sweep+.302)return false
    }
    return true
  }
  present():ThrowSurface|undefined{
    let contact:ThrowSurface|undefined
    if(this.pending?.body){
      const hit=this.pending;this.forget()
      contact=this.resolve(hit)
    }
    if(!this.active)return
    const {age,dir,item,turn,offset,target,rolling}=this.active
    // On the pavement a spinning corner can move ahead of the centre.
    // Recede immediately while still matching solver velocity at the end.
    const t=age/duration,weight=(1-t)*(1-t)*(1+(rolling?1:2)*t),delta=weight*offset
    const {mesh}=item
    if((item.state!=='air'&&item.state!=='rolling')||!mesh.visible||!this.people.includes(target)||(age>0&&!this.clear(this.active,delta))){
      this.release();return
    }
    // Compose a render matrix instead of moving mesh.position, which is also
    // next tick's collision origin. Repainting the same frame is idempotent.
    this.centre.copy(item.position).addScaledVector(dir,delta)
    this.pose.slerpQuaternions(identity,turn,weight).multiply(mesh.quaternion)
    mesh.matrixAutoUpdate=false
    mesh.matrix.compose(this.centre,this.pose,mesh.scale)
    mesh.matrixWorldNeedsUpdate=true
    return contact
  }
}
