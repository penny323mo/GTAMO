import R from '@dimforge/rapier3d-compat'
import {crossing,vaultAt,vaultPlan} from './vault-arc.ts'
import {impactBodies,separation} from './parking-impact.ts'
import {contactFrontHeight} from './contact-profile.ts'

export type Vec3={x:number;y:number;z:number}
export type Strike={box:Obstacle;x:number;z:number;nx:number;nz:number;width:number}
type Movement=Vec3 & {normalLoss:number;sliding?:boolean;turnBlocked?:boolean;strike?:Strike}
export type Obstacle={x:number;z:number;width:number;depth:number;height?:number;base?:number;yaw:number;vault?:boolean;frontHeight?:number;rail?:boolean}
const rotation=(yaw:number)=>({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)})
let ready:Promise<void>|undefined

/** Static district solids and a swept shape. Dynamic traffic is advanced on a different clock. */
export class Physics {
  static init(){return ready??=R.init()}
  private world=new R.World({x:0,y:-9.81,z:0})
  private motor=this.world.createCharacterController(.018)
  private person=this.world.createCollider(R.ColliderDesc.capsule(.56,.31))
  private solids=new Map<number,Obstacle>()
  private bodies:R.Collider[]=[]
  private parking:{box:Obstacle;prior:Obstacle;body:R.Collider|undefined}[]=[]
  private parkingBodies=new WeakMap<Obstacle,R.Collider>()
  parkingClear?:(seed:number,next:Obstacle)=>boolean
  onParkingShift?:(seed:number,box:Obstacle)=>void
  private shape='person'
  private center=.87
  private standing=.87
  private radius=.31
  private body(){return new R.Capsule(this.standing-this.radius,this.radius)}
  sizePerson(height:number,radius:number){
    if(!Number.isFinite(height+radius)||radius<=0||height<=2*radius)throw Error('人物尺寸無效')
    this.standing=height/2
    this.radius=radius
    if(this.shape==='person'){
      this.center=this.standing
      this.person.setShape(this.body())
    }
  }
  constructor(){
    this.motor.setSlideEnabled(true)
    this.world.step()
  }
  private insert(box:Obstacle){
    const h=box.height??32
    if(h<=0||box.width<=0||box.depth<=0)return
    const w=box.width/2,d=box.depth/2,y=h/2
    // A planter slopes towards the pavement in its own local +Z.
    const front=contactFrontHeight(box)
    const slope=front===undefined?undefined:R.ColliderDesc.convexHull(new Float32Array([
      -w,-y,-d,w,-y,-d,w,-y,d,-w,-y,d,
      -w,y,-d,w,y,-d,w,front-y,d,-w,front-y,d
    ]))
    const body=this.world.createCollider((slope??R.ColliderDesc.cuboid(w,y,d))
      .setTranslation(box.x,(box.base??0)+y,box.z).setRotation(rotation(box.yaw)))
    this.solids.set(body.handle,box)
    if(impactBodies.has(box))this.parkingBodies.set(box,body)
    return body
  }
  private same=(b:Obstacle)=>b.x+','+b.z+','+b.yaw+','+b.width+','+b.depth+','+b.height+','+(b.base??0)
  private ready?:{items:Obstacle[];bodies:R.Collider[];fresh:R.Collider[];boxes:Map<number,Obstacle>}
  /** Sets the walls of the next district among those of this one, a few at a time.
   * Whatever stands in both stays where it is. Call replace with the same list afterwards. */
  *prepare(items:Obstacle[],parking?:ReadonlySet<Obstacle>):Generator<void,void>{
    this.unready()
    const ready=this.ready={items,bodies:[] as R.Collider[],fresh:[] as R.Collider[],boxes:new Map<number,Obstacle>()},have=new Map<string,R.Collider[]>()
    let n=0
    for(const b of this.bodies){
      const box=this.solids.get(b.handle)
      if(!box||impactBodies.has(box)||contactFrontHeight(box)!==undefined)continue
      const k=this.same(box),l=have.get(k);if(l)l.push(b);else have.set(k,[b])
      if(!(++n&63))yield
    }
    for(const box of items){
      if(!(++n&31)){yield;if(this.ready!==ready)return}
      if(parking?.has(box))continue
      const old=impactBodies.has(box)||contactFrontHeight(box)!==undefined?undefined:have.get(this.same(box))?.pop()
      if(old){ready.bodies.push(old);ready.boxes.set(old.handle,box);continue}
      const body=this.insert(box);if(body){ready.bodies.push(body);ready.fresh.push(body)}
    }
  }
  /** Somewhere else was chosen before the walls were needed. */
  unready(){
    for(const b of this.ready?.fresh??[]){this.solids.delete(b.handle);this.world.removeCollider(b,false)}
    this.ready=undefined
  }
  replace(items:Obstacle[],parking?:ReadonlySet<Obstacle>){
    if(this.ready?.items===items){
      const {bodies,boxes}=this.ready,keep=new Set(bodies.map(b=>b.handle))
      this.ready=undefined
      for(const b of this.bodies)if(!keep.has(b.handle)){this.solids.delete(b.handle);this.world.removeCollider(b,false)}
      for(const slot of this.parking)if(slot.body){this.solids.delete(slot.body.handle);this.world.removeCollider(slot.body,false)}
      for(const [handle,box] of boxes)this.solids.set(handle,box)
      this.bodies=bodies;this.parking=[]
      for(const box of items)if(parking?.has(box))this.parking.push({box,prior:{...box},body:this.insert(box)})
      this.world.step()
      return
    }
    this.unready()
    for(const b of this.bodies)this.world.removeCollider(b,false)
    for(const slot of this.parking)if(slot.body)this.world.removeCollider(slot.body,false)
    this.bodies=[];this.solids.clear();this.parking=[];this.parkingBodies=new WeakMap()
    for(const box of items){
      const body=this.insert(box)
      // Also remember disabled bays. A streamed district can arrive while
      // their car is being driven and has no static collider.
      if(parking?.has(box))this.parking.push({box,prior:{...box},body})
      else if(body)this.bodies.push(body)
    }
    this.world.step()
  }
  /** Take one fixed body off the street for good. */
  remove(box:Obstacle){
    for(const [handle,b] of this.solids)if(b===box){
      const body=this.world.getCollider(handle)
      this.solids.delete(handle)
      const i=this.bodies.findIndex(q=>q.handle===handle);if(i>=0)this.bodies.splice(i,1)
      if(body)this.world.removeCollider(body,false)
      this.world.step()
      return true
    }
    return false
  }
  refreshParking(){
    let changed=false
    for(const slot of this.parking){
      const {box,prior,body}=slot
      if(box.height===prior.height&&box.x===prior.x&&box.z===prior.z&&box.base===prior.base&&
        box.width===prior.width&&box.depth===prior.depth&&box.yaw===prior.yaw)continue
      if(body){
        this.solids.delete(body.handle);this.parkingBodies.delete(box)
        this.world.removeCollider(body,false)
      }
      slot.body=this.insert(box)
      slot.prior={...box}
      changed=true
    }
    // New sight and clearance queries run on the same tick as boarding.
    if(changed)this.world.step()
  }
  hasParkingBody(box:Obstacle){return this.parkingBodies.has(box)}

  /** Continuous conservative sweep of a rotating parked body. Each
   * midpoint box is padded by a bound on the displacement of ANY corner
   * over the half interval, including both translation and rotation. */
  shiftParking(box:Obstacle,dx:number,dz:number,turn:number,
      driver:{x:number;y:number;z:number;width:number;length:number;yaw:number},seed:number){
    const body=this.parkingBodies.get(box)
    if(!body||!box.height)return 0
    const h=box.height/2,y=(box.base??0)+h,r=Math.hypot(box.width,box.depth)/2
    const travel=Math.hypot(dx,dz)+Math.abs(turn)*r
    if(!travel)return 1
    const count=Math.max(1,Math.ceil(travel/.019)),pad=travel/count
    const size=r+travel+.03,near:Obstacle[]=[]
    this.visitSolids({x:box.x,y,z:box.z},{x:size,y:h,z:size},other=>{
      const floor=other.base??0
      if(other!==box&&floor<y+h&&floor+(other.height??32)>y-h+.13)near.push(other)
    })
    // The Rapier player collider is query-only and may contain the previous
    // frame's pose. Protect the accepted full vehicle pose explicitly.
    near.push({x:driver.x,z:driver.z,yaw:driver.yaw,width:driver.width,depth:driver.length})
    const next={...box,width:box.width+pad,depth:box.depth+pad}
    let done=0
    for(;done<count;done++){
      const f=(done+.5)/count
      next.x=box.x+f*dx;next.z=box.z+f*dz;next.yaw=box.yaw+f*turn
      if(near.some(other=>separation(next,other)<.003)||this.parkingClear&&!this.parkingClear(seed,next))break
    }
    const fraction=done/count
    if(fraction){
      box.x+=dx*fraction;box.z+=dz*fraction;box.yaw+=turn*fraction
      body.setTranslation({x:box.x,y,z:box.z});body.setRotation(rotation(box.yaw))
      const slot=this.parking.find(s=>s.box===box)
      if(slot)slot.prior={...box}
    }
    return fraction
  }
  // Like refreshParking, this updates the broad phase of a world with no
  // dynamic rigid bodies. Never replay a motor, suspension or traffic tick.
  publishParking(){this.world.step()}

  isClear(x:number,y:number,z:number,radius=this.radius+.01){
    const hit=this.world.intersectionWithShape({x,y:y+this.standing,z},rotation(0),new R.Capsule(this.standing-radius,radius),
      undefined,undefined,this.person)
    return !hit
  }
  /** Local broad phase only. Discard the capsule, kerbs and upper decks,
   * including broad-phase padding, before visiting a candidate. */
  nearFeet(p:Vec3,reach:number,visit:(box:Obstacle)=>void){
    this.world.collidersWithAabbIntersectingAabb({x:p.x,y:p.y+.44,z:p.z},{x:reach,y:.16,z:reach},body=>{
      const box=this.solids.get(body.handle)
      if(box){
        const base=(box.base??0)-p.y
        if(base<=.6&&base+(box.height??32)>.28)visit(box)
      }
      return true
    })
  }
  /** Query current solid boxes only. Rapier's own player collider is excluded. */
  visitSolids(centre:Vec3,half:Vec3,visit:(solid:Obstacle)=>void){
    this.world.collidersWithAabbIntersectingAabb(centre,half,body=>{
      const box=this.solids.get(body.handle)
      if(box)visit(box)
      return true
    })
  }
  /** The query is only needed after landing above the road. A vertical
   * wall, an empty landing or the underside of a beam cannot give support.
   * Keep the controller's 18 mm clearance, not a guessed collider height. */
  walkableTop(p:Vec3){
    const above=.04
    const ray=new R.Ray({x:p.x,y:p.y+above,z:p.z},{x:0,y:-1,z:0})
    const hit=this.world.castRay(ray,above+.022,true,undefined,undefined,this.person)
    if(!hit||hit.timeOfImpact<above-.001)return
    const box=this.solids.get(hit.collider.handle)
    if(box&&contactFrontHeight(box)===undefined&&(box.vault||this.everywhere))return (box.base??0)+(box.height??0)
  }
  /** People may stand on any flat top they get on to, not just on planters. */
  everywhere=false
  /** The edge of a wall within arm's reach, with room to stand on it. */
  ledgeAhead(from:Vec3,yaw:number,low:number,high:number){
    const dx=Math.sin(yaw),dz=Math.cos(yaw),start=from.y+high+.3
    for(const h of [.4,.9,1.5,2]){
      const face=this.world.castRay(new R.Ray({x:from.x,y:from.y+h,z:from.z},{x:dx,y:0,z:dz}),1.3,true,undefined,undefined,this.person)
      if(!face)continue
      for(const on of [.36,.12]){
        const t=face.timeOfImpact+on,x=from.x+dx*t,z=from.z+dz*t
        const top=this.world.castRay(new R.Ray({x,y:start,z},{x:0,y:-1,z:0}),high+.3-low,true,undefined,undefined,this.person)
        if(!top||top.timeOfImpact<.3)continue
        const y=start-top.timeOfImpact,box=this.solids.get(top.collider.handle)
        if(!box||contactFrontHeight(box)!==undefined)continue
        // Room on top, and above the head on the way up.
        if(this.isClear(x,y+.03,z)&&this.isClear(from.x,Math.max(from.y,y-1.8)+.03,from.z))return {x,y,z,near:face.timeOfImpact}
      }
      return
    }
  }
  railAhead(from:Vec3,yaw:number,speed=0,strideVault=false){
    const ray=new R.Ray({x:from.x,y:from.y+.46,z:from.z},{x:Math.sin(yaw),y:0,z:Math.cos(yaw)})
    const hit=this.world.castRay(ray,1.35,true,undefined,undefined,this.person)
    if(!hit)return
    const b=this.solids.get(hit.collider.handle)
    if(!b?.vault || (b.rail?(b.base??0)+(b.height??999)-from.y>1.25:(b.height??999)>1.1))return
    const path=crossing(from,yaw,b,hit.timeOfImpact,this.radius)
    if(!path)return
    const {dist}=path
    if(!this.isClear(from.x+ray.dir.x*dist,from.y,from.z+ray.dir.z*dist))return
    // Only probe on jump intent. A ground ray misses a beam or an
    // overhanging side wall even when the far landing is unobstructed.
    const plan=vaultPlan(path,speed,strideVault),shape=this.body(),q=rotation(0)
    const filter=(body:R.Collider)=>body.handle!==hit.collider.handle
    const duration=plan?.duration??.64,count=Math.ceil(duration/.04)
    const origin={x:from.x,y:from.y+this.standing,z:from.z}
    for(let i=1;i<=count;i++){
      const t=i/count,pose=plan?vaultAt(plan,duration*t):undefined
      const d=pose?.distance??dist*t
      const x=from.x+ray.dir.x*d,y=from.y+this.standing+(pose?.lift??1.17*Math.sin(Math.PI*t)),z=from.z+ray.dir.z*d
      const delta={x:x-origin.x,y:y-origin.y,z:z-origin.z}
      if(this.world.castShape(origin,q,delta,shape,.006,1,true,undefined,undefined,this.person,undefined,filter))return
      origin.x=x;origin.y=y;origin.z=z
    }
    return {handle:hit.collider.handle,...path}
  }
  move(p:Vec3,delta:Vec3,ignore?:number,vehicle?:{width:number;length:number;yaw:number;roof?:number;grade?:number;fromYaw?:number;witness?:boolean}):Movement{
    // Roof is measured from the road, not from the underside of the chassis.
    // Preserve the original 13 cm clearance and short-vehicle sweep by default.
    const roof=vehicle?.roof??1.41,clearance=.13
    const kind=vehicle?vehicle.width+'-'+vehicle.length+'-'+roof:'person'
    if(this.shape!==kind){
      const half=(roof-clearance)/2
      this.person.setShape(vehicle?new R.Cuboid(vehicle.width/2,half,vehicle.length/2):this.body())
      this.shape=kind;this.center=vehicle?half+clearance:this.standing
    }
    const yaw=vehicle?.yaw??0,q=rotation(yaw)
    if(vehicle?.grade){
      // Rotate around the road contact in local YXZ order. In particular
      // the roof shifts back on an ascent and forward on a descent.
      const pitch=-Math.atan(vehicle.grade),s=Math.sin(pitch/2),c=Math.cos(pitch/2)
      const dz=this.center*Math.sin(pitch)
      this.person.setRotation({x:q.w*s,y:q.y*c,z:-q.y*s,w:q.w*c})
      this.person.setTranslation({x:p.x+dz*Math.sin(yaw),y:p.y+this.center*Math.cos(pitch),z:p.z+dz*Math.cos(yaw)})
    }else{
      this.person.setRotation(q)
      this.person.setTranslation({x:p.x,y:p.y+this.center,z:p.z})
    }
    const filter=ignore===undefined?undefined:(b:R.Collider)=>b.handle!==ignore
    this.motor.computeColliderMovement(this.person,delta,undefined,undefined,filter)
    const v=this.motor.computedMovement()
    let normalLoss=0,strike:Strike|undefined
    if(!vehicle&&delta.y<0&&v.y>delta.y+.001)for(let i=0;i<this.motor.numComputedCollisions();i++){
      const hit=this.motor.computedCollision(i)
      if(!hit?.collider||hit.normal1.y<=0||contactFrontHeight(this.solids.get(hit.collider.handle))===undefined)continue
      // On the rounded lip Rapier can classify a steep planter as a
      // walkable slope and cancel gravity. Retry the same sweep only
      // when stalled. Both casts start at the same pose, never add them.
      if(v.y>delta.y*.1){
        const minSlide=this.motor.minSlopeSlideAngle()
        try{
          this.motor.setMinSlopeSlideAngle(0)
          this.motor.computeColliderMovement(this.person,delta,undefined,undefined,filter)
          const down=this.motor.computedMovement()
          if(down.y<v.y)return {x:down.x,y:down.y,z:down.z,normalLoss,sliding:true}
        }finally{
          this.motor.setMinSlopeSlideAngle(minSlide)
        }
      }
      return {x:v.x,y:v.y,z:v.z,normalLoss,sliding:true}
    }
    if(vehicle)for(let i=0;i<this.motor.numComputedCollisions();i++){
      const hit=this.motor.computedCollision(i)
      if(!hit)continue
      const n=hit.normal1
      // The bridge restores road height after the cast. A bus climbing
      // into a soffit cannot take Rapier's downward slide under the beam.
      if(vehicle.grade&&delta.y>0&&n.y<-.5){
        const t=hit.translationDeltaApplied
        return {x:t.x,y:t.y,z:t.z,normalLoss:Math.hypot(delta.x,delta.z)}
      }
      const into=-(delta.x*n.x+delta.z*n.z)
      if(vehicle.witness&&into>normalLoss){
        const box=hit.collider&&this.solids.get(hit.collider.handle),len=Math.hypot(n.x,n.z)
        strike=box&&len>.95&&impactBodies.has(box)?{box,x:hit.witness1.x,z:hit.witness1.z,
          nx:n.x/len,nz:n.z/len,width:vehicle.width}:undefined
      }
      normalLoss=Math.max(normalLoss,into)
    }
    // Rapier sweeps translation only. Check the final pose so a
    // rotation cannot swing a bumper through a wall. In that case
    // take the straight step at the old angle, still subject to the full cast.
    if(vehicle?.fromYaw!==undefined&&vehicle.fromYaw!==yaw){
      const next=this.person.translation()
      next.x+=v.x;next.y+=v.y;next.z+=v.z
      if(this.world.intersectionWithShape(next,this.person.rotation(),this.person.shape,
        undefined,undefined,this.person,undefined,filter)){
        const from=vehicle.fromYaw,mid=(from+yaw)/2
        const step=delta.x*Math.sin(mid)+delta.z*Math.cos(mid)
        const straight={x:step*Math.sin(from),y:delta.y,z:step*Math.cos(from)}
        const move=this.move(p,straight,ignore,{...vehicle,yaw:from,fromYaw:undefined})
        return {...move,turnBlocked:true}
      }
    }
    return strike?{x:v.x,y:v.y,z:v.z,normalLoss,strike}:{x:v.x,y:v.y,z:v.z,normalLoss}
  }
  sight(origin:Vec3,end:Vec3){
    const x=end.x-origin.x,y=end.y-origin.y,z=end.z-origin.z
    const len=Math.hypot(x,y,z)
    if(len<.001)return len
    const ray=new R.Ray(origin,{x:x/len,y:y/len,z:z/len})
    const hit=this.world.castRay(ray,len,true,undefined,undefined,this.person)
    return hit?.timeOfImpact??len
  }
  dispose(){this.world.free()}
}
