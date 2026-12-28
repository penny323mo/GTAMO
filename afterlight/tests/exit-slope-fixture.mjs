import {actor,baseHeight} from './height-fixture.mjs'
import {createVehicle} from '../src/actors/vehicle.ts'
import {DoorExit} from '../src/actors/door-exit.ts'
import {MotorCamera} from '../src/render/motor-camera.ts'
import {ChaseCamera} from '../src/render/chase.ts'
import {Vector3,PerspectiveCamera} from 'three'
import {FootClearance} from '../src/actors/foot-clearance.ts'
import {Physics} from '../src/sim/physics.ts'
import {Motor} from '../src/sim/motor.ts'
import {VehicleSupport} from '../src/sim/vehicle-support.ts'
import {Walker} from '../src/sim/walk.ts'
const pt=o=>o.getWorldPosition(new Vector3()), nums=v=>v.toArray().map(a=>Math.round(a*1000))
const joints=['pelvis','head','knee.L','knee.R','foot.R','foot.L','hand.R','hand.L','elbow.L','elbow.R']
function scene({rise=0,height=baseHeight,steer=0,yaw=0,items=[],ground=0,pitch=0,roll=0,aspect=669/867,atTime=0}={}){
 const {rig,controls}=actor(height),car=createVehicle('car'),world=new Physics()
 world.replace(items)
 const m=new Motor(world,'car',800,800,yaw);m.y=8;m.steer=steer;m.seated=true
 const p=new Walker(world,0,0),camera=new PerspectiveCamera(63,aspect,.05,200),focus=new Vector3()
 const chase=new ChaseCamera(),vCam=new MotorCamera(),footRoom=new FootClearance(world)
 const cars=[{motor:m}], snapshot=()=>joints.map(k=>pt(rig.joints[k]))
 car.root.rotation.set(pitch,yaw,roll,'YXZ')
 const road={id:722,nodes:[2,3],points:[[800,680],[800,920]],kind:'residential',bridge:true,width:12,layer:1}
 const altitude=new Map([[2,8-120*rise],[3,8+120*rise]])
 const district={roads:[road],land:[],water:[]}
 const support=new VehicleSupport(),view={district,altitude}
 car.root.position.set(m.x,m.y,m.z)
 support.update(m,view,0,car.root);support.apply(m,car.root)
 car.seat.add(rig.root);rig.root.position.setScalar(0);rig.root.rotation.set(0,0,0)
 rig.pose({time:atTime,speed:0,action:'drive',vehicle:'car',steer})
 car.pose({door:0,distance:0,steer})
 car.root.updateMatrixWorld(true)
 const before=snapshot(),hands=['R','L'].map((s,i)=>pt(rig.root.getObjectByName((i?'Left':'Right')+'HandMiddle1')).distanceTo(pt(car.root.getObjectByName('control.'+s))))
 vCam.follow(camera,focus,m,items,[],1/60)
 if(!m.exit(p,pt=>support.exitHeight(m,view,pt)))throw Error('blocked')
 ground=p.y;rig.root.removeFromParent()
 const exit=DoorExit.begin(m,p,rig,camera,focus,car.root)
 rig.reset()
 const surface=(_x,z)=>8+(z-800)*rise
 const draw=(age)=>{
   rig.root.position.set(p.x,p.y,p.z);rig.root.rotation.set(0,p.yaw,0)
   rig.pose({time:atTime+age,speed:0,action:p.action,clearance:footRoom.at(p,cars),ground:surface})
   if(exit&&exit.progress<1)exit.pose()
   car.pose({door:m.door,distance:0,steer})
   car.root.updateMatrixWorld(true);rig.root.updateMatrixWorld(true)
   if(!chase.safe)chase.update(camera,focus,p,{yaw,pitch:.18},rig.root.scale.y,items,0)
   if(chase.safe&&exit&&exit.progress<1)exit.camera(camera,focus,items)
   return {pos:snapshot(),eye:camera.position.clone(),aim:focus.clone()}
 }
 const step=(dt=1/60)=>{
  p.step({yaw,forward:0,right:0,run:false,jump:false},dt)
  m.step({},dt)
  exit.tick(dt)
  p.followGround(ground)
  chase.update(camera,focus,p,{yaw,pitch:.18},rig.root.scale.y,items,dt)
 }
 const close=()=>{rig.dispose();car.dispose();world.dispose()}
 return {rig,controls,car,m,p,camera,focus,before,hands,exit,draw,step,close,chase}
}
const max=(a,b)=>{const d=a.map((v,i)=>v.distanceTo(b[i])),n=Math.max(...d);return [Math.round(n*1000),joints[d.indexOf(n)]]}
export {scene,pt,nums,max,joints}
