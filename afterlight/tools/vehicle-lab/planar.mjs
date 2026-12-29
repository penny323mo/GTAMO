import {AxleBody} from '../../src/sim/axle-dynamics.ts'
import {resolveSweep} from '../../src/sim/street-drive.ts'
import {Physics} from '../../src/sim/physics.ts'
import {ackermann,car,clamp,drive,dt,g,grip,initial,project,readTyres,steer,track,wallShape,wheels,wrap} from './common.mjs'
import {impact} from './impact.mjs'

const {mass,com,base,front,rear,radius,inertia}=car
const spring=33000,damper=3500


// Distributed vertical forces solve heave, roll and pitch. A sudden road step
// changes spring travel; damping opposes body velocity, not a discontinuous road.
function suspension(s,height,h,loads){
 const w=Math.sin(s.yaw),c=Math.cos(s.yaw)
 let total=0,mx=0,mz=0,fore=0,near=0,high=0,lows=0,stroke=0,hits=0
 for(const [i,{x,z,front:leading}] of wheels.entries()){
  const y=height(s.z+c*z-w*x)
  const rest=(leading?-rear:front)*mass*g/(base*2)
  const delta=y-s.y-s.roll*x+s.pitch*z
  const force=clamp(rest+spring*delta-damper*(s.dy+s.rollRate*x-s.pitchRate*z),0,17000)
  loads[i]=force;total+=force;mx-=force*z;mz+=force*x
  if(leading){fore+=force;high+=y}else lows+=y
  if(x>0)near+=force
  if(force>0)hits++
  stroke=Math.max(stroke,rest/spring+delta)
 }
 s.loadLeft=total>0?near/total:null;s.loadFront=total>0?fore/total:null
 s.wheelCount=hits;s.compression=stroke
 s.dy+=(total/mass-g)*h;s.y+=s.dy*h
 s.pitchRate+=(mx-mass*com*s.ax)*h/car.pitchInertia
 s.rollRate+=(mz+mass*com*s.ay)*h/car.rollInertia
 s.pitch+=s.pitchRate*h;s.roll+=s.rollRate*h
 return (high-lows)/(2*base)
}

function integrate(s,command,hybrid,height,mu,h,loads){
 if(hybrid){
  const c=Math.cos(s.yaw),w=Math.sin(s.yaw)
  for(const [i,tyre] of wheels.entries())s.heights[i]=height(s.z+c*tyre.z-w*tyre.x)
  s.sampleCount=4
  return s.advance(command,mu,h)
 }
 const grade=suspension(s,height,h,loads)
 const {torque,coast,braking,handbrake}=command
 let side=0,along=0,moment=0,spin=0,usage=0
 const tyres=wheels
 for(let i=0;i<tyres.length;i++){
  const {x,z,front:leading}=tyres[i]
  const load=loads[i]
  if(!load)continue
  const steer=leading?ackermann(s.steer,x):0
  const c=Math.cos(steer),w=Math.sin(steer)
  const vx=s.v+s.r*z,vz=s.u-s.r*x
  const rolling=vz*c+vx*w,sliding=vx*c-vz*w
  const angle=Math.atan2(sliding,Math.max(1.8,Math.abs(rolling)))
  const limit=mu*load,locked=handbrake&&!leading
  const brake=braking?(leading?.62:.38)*mass*9.6:0
  const loss=Math.min(coast*.5+brake+(locked?mass*5:0),Math.abs(rolling)*mass/(2*h))
  const fx=clamp((torque*.5-Math.sign(rolling)*loss)/2,-limit,limit)
  const maxSide=Math.sqrt(Math.max(0,limit*limit-fx*fx))*(locked?.12:1)
  const stiffness=(leading?83500:97000)/2
  const fy=maxSide>0?-maxSide*Math.tanh(stiffness*angle/maxSide):0
  usage=Math.max(usage,Math.hypot(fx,fy)/limit)
  const lateral=fy*c+fx*w,longitudinal=fx*c-fy*w
  side+=lateral;along+=longitudinal;moment+=z*lateral-x*longitudinal
  if(!locked)spin+=rolling
 }
 s.spin+=h*spin/(radius*tyres.length);s.gripUse=usage
 const ax=along/mass,ay=side/mass
 const prior=s.u
 s.ax=ax;s.ay=ay
 s.u+=h*(ax+s.r*s.v-grade*g)
 s.v+=h*(ay-s.r*prior)
 s.r+=h*moment/inertia
 if(!torque&&braking&&Math.abs(s.u)<.04&&Math.abs(s.v)<.05&&Math.abs(s.r)<.06){
  s.u=0;s.v=0;s.r=0
 }
}

export class Planar {
 constructor(o={},hybrid=false){
  this.s=Object.assign(hybrid?new AxleBody():{dy:0},initial(o));this.hybrid=hybrid;this.mu=grip(o.wet)
  this.loads=new Float64Array(4)
  this.height=track(o.hill).height
  if(o.peer)this.peer=Object.assign(hybrid?new AxleBody():{dy:0},initial(o.peer))
  if(o.wall)this.wall=wallShape(o.wall)
  if(hybrid){
   this.world=new Physics()
   this.world.replace(this.wall?[this.wall]:[])
  }
 }
 step(cmd={}){
  const {s,hybrid,mu,height,loads,world,wall,peer}=this
  steer(s,cmd.right)
  const request=drive(s,cmd),count=hybrid?1:2,h=dt/count
  s.contact=false;s.normalImpulse=0
  for(let i=0;i<count;i++){
   integrate(s,request,hybrid,height,mu,h,loads)
   const delta=s.r*h
   const c=Math.cos(s.yaw+delta*.5),w=Math.sin(s.yaw+delta*.5)
   const dx=(s.u*w+s.v*c)*h,dz=(s.u*c-s.v*w)*h
   if(world){
    const result=world.move(s,{x:dx,y:0,z:dz},undefined,
      {width:car.width,length:car.length,yaw:s.yaw+delta,fromYaw:s.yaw})
    s.x+=result.x;s.z+=result.z
    const loss=resolveSweep(s,s.yaw+delta*.5,car.width,car.length,dx,dz,result,h)
    if(!result.turnBlocked)s.yaw=wrap(s.yaw+delta)
    if(loss>0)s.contact=true
   }else{
    s.x+=dx;s.z+=dz;s.yaw=wrap(s.yaw+delta)
    if(wall)impact(s,wall,true)
   }
   if(peer){
    integrate(peer,drive(peer,{}),hybrid,height,mu,h,loads)
    const v=project(peer)
    peer.x+=v.x*h;peer.z+=v.z*h;peer.yaw=wrap(peer.yaw+peer.r*h)
    impact(s,peer)
    s.peerSpeed=Math.hypot(peer.u,peer.v)
   }
  }
  readTyres(s)
  return s
 }
 free(){this.world?.dispose()}
}
