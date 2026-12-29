import R from '@dimforge/rapier3d-compat'

export type Vec3={x:number;y:number;z:number}
type Movement=Vec3 & {normalLoss:number;turnBlocked?:boolean}
export type Obstacle={x:number;z:number;width:number;depth:number;height?:number;base?:number;yaw:number;vault?:boolean}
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
    const body=this.world.createCollider(R.ColliderDesc.cuboid(box.width/2,h/2,box.depth/2)
      .setTranslation(box.x,(box.base??0)+h/2,box.z).setRotation(rotation(box.yaw)))
    this.solids.set(body.handle,box)
    return body
  }
  replace(items:Obstacle[],parking?:ReadonlySet<Obstacle>){
    for(const b of this.bodies)this.world.removeCollider(b,false)
    for(const slot of this.parking)if(slot.body)this.world.removeCollider(slot.body,false)
    this.bodies=[];this.solids.clear();this.parking=[]
    for(const box of items){
      const body=this.insert(box)
      // Also remember disabled bays. A streamed district can arrive while
      // their car is being driven and has no static collider.
      if(parking?.has(box))this.parking.push({box,prior:{...box},body})
      else if(body)this.bodies.push(body)
    }
    this.world.step()
  }
  refreshParking(){
    let changed=false
    for(const slot of this.parking){
      const {box,prior,body}=slot
      if(box.height===prior.height&&box.x===prior.x&&box.z===prior.z&&box.base===prior.base&&
        box.width===prior.width&&box.depth===prior.depth&&box.yaw===prior.yaw)continue
      if(body){
        this.solids.delete(body.handle)
        this.world.removeCollider(body,false)
      }
      slot.body=this.insert(box)
      slot.prior={...box}
      changed=true
    }
    // New sight and clearance queries run on the same tick as boarding.
    if(changed)this.world.step()
  }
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
  railAhead(from:Vec3,yaw:number){
    const ray=new R.Ray({x:from.x,y:from.y+.46,z:from.z},{x:Math.sin(yaw),y:0,z:Math.cos(yaw)})
    const hit=this.world.castRay(ray,1.35,true,undefined,undefined,this.person)
    if(!hit)return
    const b=this.solids.get(hit.collider.handle)
    if(!b?.vault || (b.height??999)>1.1)return
    const dist=hit.timeOfImpact+Math.min(b.depth,b.width)+.82
    if(!this.isClear(from.x+ray.dir.x*dist,from.y,from.z+ray.dir.z*dist))return
    return {handle:hit.collider.handle,dist}
  }
  move(p:Vec3,delta:Vec3,ignore?:number,vehicle?:{width:number;length:number;yaw:number;roof?:number;grade?:number;fromYaw?:number}):Movement{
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
    let normalLoss=0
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
      normalLoss=Math.max(normalLoss,-(delta.x*n.x+delta.z*n.z))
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
    return {x:v.x,y:v.y,z:v.z,normalLoss}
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
