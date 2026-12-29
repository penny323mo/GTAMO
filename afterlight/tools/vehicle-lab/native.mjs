import R from '@dimforge/rapier3d-compat'
import {Euler,Quaternion} from 'three'
import {ackermann,car,clamp,drive,dt,g,grip,initial,readTyres,resolve,steer,track,wallShape,wheels,wrap} from './common.mjs'

const yRotation=a=>({x:0,y:Math.sin(a/2),z:0,w:Math.cos(a/2)})
const down={x:0,y:-1,z:0},axle={x:-1,y:0,z:0}
const {mass,rollInertia,pitchInertia,inertia}=car
function body(world,o){
 const rigid=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(o.x,.565,o.z)
  .setAdditionalMassProperties(mass,{x:0,y:0,z:0},{x:pitchInertia,y:inertia,z:rollInertia},yRotation(0))
  .setRotation(yRotation(o.yaw)).setCanSleep(false).setCcdEnabled(true))
 const hull=world.createCollider(R.ColliderDesc.cuboid(car.width/2,.58,car.length/2)
  .setTranslation(0,.2,0).setDensity(0).setRestitution(.11).setFriction(.29),rigid)
 const v=world.createVehicleController(rigid)
 v.indexUpAxis=1;v.setIndexForwardAxis=2
 for(const [i,{x,z}] of wheels.entries()){
  v.addWheel({x,y:.04,z},down,axle,.345,car.radius)
  v.setWheelSuspensionStiffness(i,39)
  v.setWheelSuspensionCompression(i,4.2)
  v.setWheelSuspensionRelaxation(i,5.2)
  v.setWheelMaxSuspensionTravel(i,.18)
  v.setWheelMaxSuspensionForce(i,15500)
 }
 return {rigid,hull,v}
}
function floor(world,nodes){
 for(let i=1;i<nodes.length;i++){
  const [z,h]=nodes[i-1],[end,y]=nodes[i],angle=-Math.atan2(y-h,end-z)
  const t=.35
  world.createCollider(R.ColliderDesc.cuboid(450,t,Math.hypot(end-z,y-h)/2)
   .setTranslation(0,(h+y)/2-t*Math.cos(angle),(z+end)/2-t*Math.sin(angle))
   .setRotation({x:Math.sin(angle/2),y:0,z:0,w:Math.cos(angle/2)}))
 }
}
export class Native {
 constructor(o={}){
  const world=this.world=new R.World({x:0,y:-g,z:0})
  world.timestep=dt
  floor(world,track(o.hill).nodes)
  this.mu=grip(o.wet)
  const s=this.s=initial(o)
  const {rigid,hull,v}=body(world,s)
  Object.assign(this,{rigid,hull,controller:v})
  if(o.wall){
   const w=wallShape(o.wall)
   this.obstacle=world.createCollider(R.ColliderDesc.cuboid(w.width/2,2,w.depth/2)
     .setTranslation(w.x,2,w.z).setRotation(yRotation(w.yaw)).setRestitution(.09))
  }
  if(o.peer){
   this.peer=body(world,initial(o.peer))
   this.obstacle=this.peer.hull
  }
  this.rotation=new Quaternion()
  this.euler=new Euler(0,0,0,'YXZ')
  world.step()
  // Let the ray springs bear the weight before setting the measured entry velocity.
  for(let i=0;i<90;i++){v.updateVehicle(dt);this.peer?.v.updateVehicle(dt);world.step()}
  this.height=rigid.translation().y
  this.zeroPitch=this.euler.setFromQuaternion(this.rotation.copy(rigid.rotation())).x
  this.startSpin=v.wheelRotation(0)
  for(let i=0;i<4;i++){
   v.setWheelFrictionSlip(i,this.mu)
   v.setWheelSideFrictionStiffness(i,1)
  }
  rigid.setLinvel({x:s.u*Math.sin(s.yaw),y:0,z:s.u*Math.cos(s.yaw)},true)
  if(this.peer){
   const p=initial(o.peer)
   this.peer.rigid.setLinvel({x:p.u*Math.sin(p.yaw),y:0,z:p.u*Math.cos(p.yaw)},true)
  }
 }
 step(cmd={}){
  const {s,world,controller:v,rigid,mu}=this
  const beforeYaw=s.yaw
  steer(s,cmd.right)
  const {torque,coast,braking,handbrake}=drive(s,cmd)
  const stop=Math.abs(s.u)*mass/dt
  let contacts=0,front=0,left=0,total=0,use=0,compression=0
  for(const [i,w] of wheels.entries()){
   const load=v.wheelSuspensionForce(i)
   const brake=coast/4+(braking?(w.front?.31:.19)*mass*9.6:0)+(!w.front&&handbrake?mass*4.5:0)
   // Rapier takes a brake impulse but a motor force. Clamp both to the prior normal load.
   const rolling=torque?Math.max(0,Math.abs(torque)-coast)*Math.sign(torque):0
   v.setWheelEngineForce(i,clamp(rolling/4,-mu*load,mu*load))
   v.setWheelBrake(i,Math.min(stop/4,brake,mu*load)*dt)
   if(w.front)v.setWheelSteering(i,ackermann(s.steer,w.x))
   else v.setWheelSideFrictionStiffness(i,handbrake?.09:1)
  }
  v.updateVehicle(dt);this.peer?.v.updateVehicle(dt);world.step()
  for(let i=0;i<4;i++){
   const load=v.wheelSuspensionForce(i)
   total+=load
   if(i<2)front+=load
   if(i%2)left+=load
   if(v.wheelIsInContact(i))contacts++
   if(load>1)use=Math.max(use,Math.hypot(v.wheelForwardImpulse(i),v.wheelSideImpulse(i))/(load*dt*mu))
   compression=Math.max(compression,.345-v.wheelSuspensionLength(i))
  }
  s.normalImpulse=0
  if(this.obstacle)world.contactPair(this.hull,this.obstacle,m=>{
   for(let i=0;i<m.numContacts();i++)s.normalImpulse+=Math.abs(m.contactImpulse(i))
  })
  s.contact=s.normalImpulse>0
  if(this.peer){
   const v=this.peer.rigid.linvel()
   s.peerSpeed=Math.hypot(v.x,v.z)
  }
  const p=rigid.translation(),vel=rigid.linvel(),e=this.euler.setFromQuaternion(this.rotation.copy(rigid.rotation()))
  s.x=p.x;s.z=p.z;s.y=p.y-this.height
  s.roll=e.z;s.pitch=e.x-this.zeroPitch;s.yaw=e.y
  s.r=wrap(s.yaw-beforeYaw)/dt
  resolve(s,vel.x,vel.z)
  s.spin=v.wheelRotation(0)-this.startSpin
  s.loadFront=total>0?front/total:null;s.loadLeft=total>0?left/total:null
  s.compression=compression;s.wheelCount=contacts;s.gripUse=use
  readTyres(s)
  return s
 }
 free(){this.world.free()}
}
