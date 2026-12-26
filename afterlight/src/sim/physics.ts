import R from '@dimforge/rapier3d-compat'

export type Vec3={x:number;y:number;z:number}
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
  replace(items:Obstacle[]){
    for(const b of this.bodies)this.world.removeCollider(b,false)
    this.bodies=[];this.solids.clear()
    for(const box of items){
      const h=box.height??32
      if(h<=0 || box.width<=0 || box.depth<=0)continue
      const b=this.world.createCollider(R.ColliderDesc.cuboid(box.width/2,h/2,box.depth/2)
        .setTranslation(box.x,(box.base??0)+h/2,box.z).setRotation(rotation(box.yaw)))
      this.bodies.push(b);this.solids.set(b.handle,box)
    }
    this.world.step()
  }
  isClear(x:number,y:number,z:number,radius=this.radius+.01){
    const hit=this.world.intersectionWithShape({x,y:y+this.standing,z},rotation(0),new R.Capsule(this.standing-radius,radius),
      undefined,undefined,this.person)
    return !hit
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
  move(p:Vec3,delta:Vec3,ignore?:number,vehicle?:{width:number;length:number;yaw:number}){
    const kind=vehicle?vehicle.width+'-'+vehicle.length:'person'
    if(this.shape!==kind){
      this.person.setShape(vehicle?new R.Cuboid(vehicle.width/2,.64,vehicle.length/2):this.body())
      this.shape=kind; this.center=vehicle?.width ? .77 : this.standing
    }
    this.person.setRotation(rotation(vehicle?.yaw??0))
    this.person.setTranslation({x:p.x,y:p.y+this.center,z:p.z})
    this.motor.computeColliderMovement(this.person,delta,undefined,undefined,
      ignore===undefined?undefined:b=>b.handle!==ignore)
    const v=this.motor.computedMovement()
    let normalLoss=0
    if(vehicle)for(let i=0;i<this.motor.numComputedCollisions();i++){
      const n=this.motor.computedCollision(i)?.normal1
      if(n)normalLoss=Math.max(normalLoss,-(delta.x*n.x+delta.z*n.z))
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
