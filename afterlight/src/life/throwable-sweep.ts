import {Quaternion,Vector3} from 'three'
import type R from '@dimforge/rapier3d-compat'
import type {Physics} from '../sim/physics.ts'
import type {StreetProp} from './throwable-motion.ts'

const samples:Vector3[]=[new Vector3()]
for(const a of [-1,0,1])for(const b of [-1,0,1])for(const c of [-1,0,1]){
  if(a||b||c)samples.push(new Vector3(a,b,c))
}

/** Sweep the centre, every corner, edge midpoint and face centre. Rotation
 * changes both sample endpoints. The public district query ignores the hero
 * and never alters the shape or orientation of the movement controller. */
export class DistrictSweep{
  private readonly a=new Vector3()
  private readonly b=new Vector3()
  private readonly end=new Vector3()
  private readonly rotation=new Quaternion()
  private readonly point=new Vector3()
  private readonly dir=new Vector3()
  private readonly u=new Vector3()
  private readonly v=new Vector3()
  private readonly n=new Vector3()
  private readonly vel=new Vector3()
  private readonly roll=new Vector3()
  private readonly physics:Physics
  constructor(physics:Physics){this.physics=physics}

  /** Retract along the grip direction until every leading sample clears
   * the nearby wall. A centre ray alone lets the bin rim cross a corner. */
  grip(item:StreetProp,chest:Vector3,goal:Vector3){
    this.dir.subVectors(goal,chest)
    let reach=this.dir.length()
    if(reach<.001)return
    this.dir.multiplyScalar(1/reach)
    for(const sample of samples){
      this.point.copy(sample).multiply(item.half).applyQuaternion(item.mesh.quaternion)
      const projection=this.point.dot(this.dir)
      if(projection<-.0001)continue
      this.a.copy(chest).add(this.point).addScaledVector(this.dir,-projection)
      this.b.copy(this.a).addScaledVector(this.dir,reach+projection+.022)
      const room=this.physics.sight(this.a,this.b)
      reach=Math.min(reach,room-projection-.022)
    }
    goal.copy(chest).addScaledVector(this.dir,Math.max(0,reach))
  }

  /** Recover a face tangent from a second parallel cast. At a corner the
   * positive sample may miss, so try the opposite side of the contact too. */
  private tangent(t:Vector3){
    for(const sign of [1,-1]){
      this.a.copy(this.point).addScaledVector(t,.017*sign).addScaledVector(this.dir,-.061)
      this.b.copy(this.a).addScaledVector(this.dir,.122)
      const hit=this.physics.sight(this.a,this.b)
      if(hit<=.0002||hit>=.1219)continue
      t.copy(this.a).addScaledVector(this.dir,hit).sub(this.point).multiplyScalar(sign).normalize()
      break
    }
  }
  resolve(item:StreetProp,b:R.RigidBody){
    const p=b.translation(),r=b.rotation(),start=item.position,prev=item.mesh.quaternion
    this.end.set(p.x,p.y,p.z);this.rotation.set(r.x,r.y,r.z,r.w).normalize()
    let limit=1
    for(const offset of samples){
      this.a.copy(offset).multiply(item.half).applyQuaternion(prev).add(start)
      this.b.copy(offset).multiply(item.half).applyQuaternion(this.rotation).add(this.end)
      const l=this.b.distanceTo(this.a)
      if(l<.001)continue
      const h=this.physics.sight(this.a,this.b)
      if(h>=l*limit-.000003)continue
      limit=h/l
      this.dir.subVectors(this.b,this.a).multiplyScalar(1/l)
      this.point.copy(this.a).addScaledVector(this.dir,h)
    }
    if(limit>=1)return
    if(Math.abs(this.dir.y)<.97)this.u.set(this.dir.z,0,-this.dir.x).normalize()
    else this.u.set(1,0,0)
    this.v.crossVectors(this.dir,this.u).normalize()
    this.tangent(this.u);this.tangent(this.v)
    this.n.crossVectors(this.u,this.v).normalize()
    if(Math.abs(this.n.dot(this.dir))<.085)this.n.copy(this.dir).negate()
    else if(this.n.dot(this.dir)>0)this.n.negate()
    this.end.lerpVectors(start,this.end,limit).addScaledVector(this.n,.0042)
    this.rotation.slerp(prev,1-limit)
    const velocity=b.linvel(),spin=b.angvel()
    this.vel.set(velocity.x,velocity.y,velocity.z)
    this.roll.set(spin.x,spin.y,spin.z)
    const incoming=Math.min(0,this.vel.dot(this.n)),restitution=item.kind==='can'?.44:item.kind==='bin'?.22:.313
    this.vel.addScaledVector(this.n,-incoming).multiplyScalar(.754).addScaledVector(this.n,-restitution*incoming)
    // The lever arm diverts some rebound into angular motion.
    this.a.subVectors(this.point,this.end).cross(this.n)
    this.roll.multiplyScalar(limit<.001?.18:.46).addScaledVector(this.a,-incoming*.72/item.half.lengthSq())
    b.setTranslation(this.end,true);b.setRotation(this.rotation,true)
    b.setLinvel(this.vel,true);b.setAngvel(this.roll,true)
  }
}
