import R from '@dimforge/rapier3d-compat'
import {Vector3,type Mesh} from 'three'
import {installKerb,supportHeight} from './throwable-kerb.ts'
import {propLayers} from './throwable-city.ts'
import {streetImpact} from './throwable-contact.ts'
import type {ThrowTarget,ThrowHit,ThrowPlayer,ThrowOptions} from './throwable-street.ts'
import {DistrictSweep} from './throwable-sweep.ts'
import type {Physics,Vec3} from '../sim/physics.ts'
import type {ThrowKind} from './throwable-model.ts'

export type StreetProp={
  id:string;kind:ThrowKind;mass:number;label:string;mesh:Mesh;half:Vector3
  size:number;position:Vector3;velocity:Vector3;reserved?:boolean;state:'rest'|'held'|'air'|'rolling'
}
type Ground=(x:number,z:number)=>number|undefined
const tick=1/120,zero={x:0,y:0,z:0}

/** Small dynamic bodies with independent ground samples. Only the moving objects share this
 * simulation. The main district and player controller remain untouched. */
export class ThrowMotion{
  private readonly point=new Vector3()
  private readonly world=new R.World({x:0,y:-9.81,z:0})
  private readonly parts:ReturnType<ThrowMotion['install']>[]
  private readonly ground:Ground
  private readonly sweep:DistrictSweep
  private readonly physics:Physics
  private readonly onHit?:((hit:ThrowHit)=>void)
  private readonly isWater:ThrowOptions['isWater']
  private remainder=0
  constructor(items:StreetProp[],ground:Ground,physics:Physics,onHit?:((hit:ThrowHit)=>void),isWater?:ThrowOptions['isWater']){
    this.isWater=isWater
    this.onHit=onHit
    this.physics=physics
    this.sweep=new DistrictSweep(physics)
    this.ground=ground
    this.world.timestep=tick;this.world.numSolverIterations=6;this.world.maxCcdSubsteps=3
    installKerb(this.world,ground)
    this.parts=items.map((item,i)=>this.install(item,i))
  }
  private install(item:StreetProp,i:number){
    const {position:p,mesh,kind,mass}=item,can=kind==='can'
    // Pin the injection-moulded objects to their structural dimensions, so
    // grip and sleeve edits cannot change inertia. For the cylinder use the
    // radius of the continuous rolled shell, excluding the raised badge.
    const h=can?item.half:(kind==='bin'?new Vector3(.2985,.5047,.35345):
      new Vector3(.3075,.15175,.2075)).multiplyScalar(item.size)
    const body=this.world.createRigidBody(R.RigidBodyDesc.dynamic().setCcdEnabled(true).setCanSleep(true)
      .setTranslation(p.x,p.y,p.z).setRotation(mesh.quaternion).setLinearDamping(.071)
      .setAngularDamping(can?.68:.31))
    const r=kind==='bin'?.033:.014
    const shape=can?R.ColliderDesc.cylinder(h.y,Math.min(h.x,h.z)):
      R.ColliderDesc.roundCuboid(h.x-r,h.y-r,h.z-r,r)
    // Each object sees the other objects and only its own terrain sample.
    const layers=propLayers(i)
    this.world.createCollider(shape.setMass(mass).setCollisionGroups(layers.body)
      .setFriction(can?.41:kind==='bin'?.79:.64).setRestitution(can?.54:kind==='crate'?.367:.288)
      .setRestitutionCombineRule(R.CoefficientCombineRule.Max),body)
    const floor=this.world.createCollider(R.ColliderDesc.cuboid(1.75,.11,1.75)
      .setTranslation(p.x,supportHeight(p.x,p.z,p.y-h.y)-.11,p.z).setFriction(.57).setCollisionGroups(layers.floor))
    body.sleep()
    return {item,body,floor,active:true,dryX:Infinity,dryZ:Infinity,seen:new Set<number>(),covered:new Set<number>(),thrown:false,touched:false,home:p.clone(),homeQ:mesh.quaternion.clone(),base:p.y-h.y}
  }
  /** Suspend distant objects outside the streamed collision scene. Hysteresis
   * prevents rapid enable/disable cycles at the edge of the active radius. */
  focus(p:Vec3){
    for(const q of this.parts){
      const {item,body,floor}=q,dx=item.position.x-p.x,dz=item.position.z-p.z
      const active=item.state==='held'||dx*dx+dz*dz<=(q.active?60*60:54*54)
      if(q.active===active)continue
      q.active=item.mesh.visible=active;q.touched=false
      floor.setEnabled(active)
      if(item.state==='held')continue
      body.setEnabled(active)
      if(active){
        if(item.state==='rest')body.sleep()
        else body.wakeUp()
      }
    }
  }
  private restore(q:ReturnType<ThrowMotion['install']>){
    const {item,home,homeQ,body,floor}=q
    q.seen.clear();q.covered.clear();q.thrown=false;q.touched=false;q.dryX=q.dryZ=Infinity
    if(!q.active){q.active=item.mesh.visible=true;floor.setEnabled(true)}
    item.position.copy(home);item.mesh.quaternion.copy(homeQ)
    item.velocity.set(0,0,0);item.state='rest';item.reserved=false
    body.setEnabled(true);body.setTranslation(home,false);body.setRotation(homeQ,false)
    body.setLinvel(zero,false);body.setAngvel(zero,false);body.sleep()
    q.base=home.y-item.half.y
    floor.setTranslation({x:home.x,y:supportHeight(home.x,home.z,q.base)-.11,z:home.z})
  }
  reset(){
    this.remainder=0
    for(const q of this.parts)this.restore(q)
  }
  /** Check near the lower support point, after a sweep against walls and
   * railings. Ignore high spans and objects still flying over the water. */
  private submerged(q:ReturnType<ThrowMotion['install']>,p:Vec3,r:{x:number;y:number;z:number;w:number}){
    if(!this.isWater||q.base>.12)return false
    const h=q.item.half
    if(p.y>h.length()+.032)return false
    const bottom=p.y-h.x*Math.abs(2*(r.x*r.y+r.w*r.z))-h.y*Math.abs(1-2*(r.x*r.x+r.z*r.z))
      -h.z*Math.abs(2*(r.y*r.z-r.w*r.x))
    if(bottom>.032)return false
    const dx=p.x-q.dryX,dz=p.z-q.dryZ
    if(dx*dx+dz*dz<.01&&!q.body.isSleeping())return false
    if(this.isWater(p.x,p.z,bottom))return true
    q.dryX=p.x;q.dryZ=p.z
    return false
  }
  grip(item:StreetProp,chest:Vector3){
    this.sweep.grip(item,chest,item.position)
  }
  take(item:StreetProp){
    const part=this.parts.find(q=>q.item===item)!
    part.body.setEnabled(false)
    item.state='held';item.velocity.set(0,0,0)
  }
  unreserve(item:StreetProp){
    const part=this.parts.find(q=>q.item===item)!
    part.body.setEnabled(true);part.body.setLinvel(zero,false);part.body.setAngvel(zero,false)
    part.body.sleep();item.state='rest';item.reserved=false;item.velocity.set(0,0,0)
  }
  private level(q:ReturnType<ThrowMotion['install']>,p:Vec3){
    const y=this.ground(p.x,p.z)??0,last=q.floor.translation()
    q.base=y
    const level=supportHeight(p.x,p.z,y)-.11
    if(Math.abs(level-last.y)>.0001||Math.abs(p.x-last.x)>.71||Math.abs(p.z-last.z)>.71){
      q.floor.setTranslation({x:p.x,y:level,z:p.z})
    }
  }
  release(item:StreetProp,yaw?:number,pitch=0){
    const q=this.parts.find(q=>q.item===item)!,b=q.body
    const p=item.position
    q.seen.clear();q.covered.clear();q.thrown=yaw!==undefined;q.dryX=q.dryZ=Infinity
    this.level(q,p)
    b.setEnabled(true);b.setTranslation(p,true);b.setRotation(item.mesh.quaternion,true)
    item.state='air';item.reserved=false
    item.velocity.set(0,-.21,0)
    let spin=zero
    if(yaw!==undefined){
      const speed=15.1/Math.sqrt(1+item.mass*.514),omega=15.5/(1+.253*item.mass)
      const elevation=Math.min(1.11,Math.max(-.37,.331+pitch)),forward=speed*Math.cos(elevation)
      item.velocity.set(Math.sin(yaw)*forward,speed*Math.sin(elevation),Math.cos(yaw)*forward)
      spin={x:Math.cos(yaw)*omega,y:omega*.189,z:-Math.sin(yaw)*omega}
    }
    b.setLinearDamping(.071);b.setAngularDamping(item.kind==='can'?.68:.31)
    b.setLinvel(item.velocity,true);b.setAngvel(spin,true)
  }
  /** Give way to a walker, without changing the district capsule or velocity.
   * Lateral motion prevents a displaced object from catching on every footfall. */
  brush(player:ThrowPlayer){
    const speed=Math.min(5.6,player.speed??0)
    if(!(speed>.42)||!Number.isFinite(player.x+player.y+player.z+player.yaw))return
    const f=Math.sin(player.yaw),g=Math.cos(player.yaw)
    for(const q of this.parts){
      const {item,body}=q
      if(!q.active||item.state==='held')continue
      const dx=item.position.x-player.x,dz=item.position.z-player.z
      const radius=.307+Math.max(item.half.x,item.half.z)
      if(dx*dx+dz*dz>radius*radius){q.touched=false;continue}
      if(q.touched||item.state!=='rest'||dx*f+dz*g<-.05||item.position.y+item.half.y<player.y+.01)continue
      q.touched=true;q.thrown=false
      const side=dx*g-dz*f<0?-1:1
      const power=speed/(1+item.mass*.227),spin=Math.min(11,power*1.86)
      body.setLinvel({x:(.69*f+.53*g*side)*power,y:.214*power,z:(.69*g-.53*f*side)*power},true)
      body.setAngvel({x:g*spin,y:side*spin*.31,z:-f*spin},true)
      item.state='air'
    }
  }
  /** The solver uses a rounded hull for stability. Once it sleeps, seat the
   * actual cast rim or tread within the small skin tolerance of that hull.
   * Keep larger gaps intact for objects supported by another body. */
  private seat(item:StreetProp){
    const xyz=item.mesh.geometry.getAttribute('position')
    let distance=Infinity
    for(let k=0;k<xyz.count;k++){
      const v=this.point.fromBufferAttribute(xyz,k).applyQuaternion(item.mesh.quaternion).add(item.position)
      distance=Math.min(distance,v.y-(this.ground(v.x,v.z)??0))
    }
    if(Math.abs(distance)>.018||Math.abs(distance)<.0005)return
    item.position.y+=.0006-distance
    // Leave the sleeping solver hull alone. Moving it here would wake and
    // re-collide with the same support on the following simulation tick.
  }
  step(dt:number,people:readonly ThrowTarget[]){
    let restored=false
    this.remainder+=Math.min(dt,.25)
    if(!this.parts.some(q=>q.active&&q.item.state!=='held'&&q.item.state!=='rest')){
      this.remainder=0;return false
    }
    while(this.remainder+1e-9>=tick){
      this.remainder-=tick
      for(const q of this.parts)if(q.active&&q.item.state!=='held'&&q.item.state!=='rest')this.level(q,q.item.position)
      this.world.step()
      for(const q of this.parts){
        const {item,body}=q
        if(!q.active||item.state==='held'||item.state==='rest'&&body.isSleeping())continue
        this.sweep.resolve(item,body)
        if(q.thrown)streetImpact(item,body,people,q.seen,q.covered,this.physics,this.onHit)
        const pos=body.translation(),rot=body.rotation(),vel=body.linvel()
        if(this.submerged(q,pos,rot)){this.restore(q);restored=true;continue}
        item.position.set(pos.x,pos.y,pos.z)
        item.mesh.quaternion.set(rot.x,rot.y,rot.z,rot.w)
        item.velocity.set(vel.x,vel.y,vel.z)
        const floorHeight=q.base+item.half.length()
        const previous=item.state
        item.state=body.isSleeping()?'rest':pos.y<=floorHeight+.007&&Math.abs(vel.y)<.31?'rolling':'air'
        // Contact friction removes slip, but a perfect cylinder can roll
        // forever. Extra damping models tread losses on the jointed pavement.
        if(item.state==='rest'){q.thrown=false;this.seat(item)}
        if(previous!==item.state){
          const rolling=item.state==='rolling',can=item.kind==='can'
          body.setLinearDamping(rolling?(can?1.75:.59):.071)
          body.setAngularDamping(rolling?(can?2.16:.65):(can?.68:.31))
        }
      }
    }
    return restored
  }
  dispose(){this.world.free()}
}
