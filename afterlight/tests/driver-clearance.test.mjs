import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Raycaster,Vector3} from 'three'
import {MotorCamera} from '../src/render/motor-camera.ts'
import {nearSolids,intersects} from '../src/render/chase.ts'
import {setup} from './hail-world.mjs'
import {actor,baseHeight} from './height-fixture.mjs'
import {DoorBoard} from '../src/actors/door-board.ts'

const dt=1/60
const rad=180/Math.PI
function tilt(camera,focus){
 const eye=camera.position
 return rad*Math.atan2(eye.y-focus.y,Math.hypot(eye.x-focus.x,eye.z-focus.z))
}
function atBay(t,initial={}){
 const {zone,waterfront,close}=setup()
 t.after(close)
 const {parked,cameraBounds}=waterfront.roma,model=parked.take(6601)
 const car={...model.target,kind:'car',speed:0,seated:true,door:0,...initial}
 const solids=nearSolids(zone.obstacles,cameraBounds,car,18)
 const lens=new MotorCamera(),focus=new Vector3(),camera=new PerspectiveCamera(59,951/585,.055,6200)
 const step=(yaw=0)=>{
   lens.follow(camera,focus,car,zone.obstacles,cameraBounds,dt,[],{yaw,pitch:0})
   assert.ok(lens.safe)
   const eye=camera.position
   assert.ok(!solids.some(b=>intersects(b,eye,eye,eye.y,eye.y,.2)||
    intersects(b,eye,focus,focus.y-.1,focus.y+.1,.145)))
   const turn=Math.atan2(focus.x-eye.x,focus.z-eye.z)-car.yaw-yaw
   assert.ok(Math.abs(Math.atan2(Math.sin(turn),Math.cos(turn)))<.001,'follow the chassis and intentional orbit')
 }
 return {camera,focus,step,model,car,zone,cameraBounds,lens}
}

test('B1 actual walker and vehicle cameras keep the crouch in view without rising over the roof',t=>{
 const {camera,focus,step,model,car,zone,cameraBounds}=atBay(t)
 const {rig}=actor(baseHeight)
 t.after(()=>rig.dispose())
 const p={x:33.324882,y:0,z:-6.490193,yaw:0}
 camera.position.set(32.871148,1.905126,-10.315879)
 focus.set(33.226391,1.264867,-6.499366)
 camera.lookAt(focus)
 const last=camera.position.clone(),q=camera.quaternion.clone()
 const ray=new Raycaster(),head=new Vector3(),hip=new Vector3(),door=new Vector3()
 const panels=model.root.children.filter(o=>o.isMesh&&!o.isInstancedMesh)
 const visible=v=>{
   ray.set(camera.position,v.clone().sub(camera.position).normalize())
   ray.far=v.distanceTo(camera.position)-.04
   return !ray.intersectObjects(panels,false).length
 }
 rig.pose({time:0,action:'idle',speed:0})
 model.seat.add(rig.root);model.sync(car)
 const board=new DoorBoard(car,true)
 assert.ok(board.begin(car,rig,p,camera,focus))
 rig.reset()
 let peak=0,spin=0,high=0,angle=0,seen=0,clear=0,handle=0,bent=0,steps=0
 while(board.locked&&steps++<170){
   board.tick(dt,p)
   rig.pose({time:steps*dt,speed:0,action:'drive',vehicle:'car'})
   board.pose();model.sync(car);model.doorAngle(car.door)
   model.root.updateMatrixWorld(true)
   step()
   board.camera(camera,focus,zone.obstacles,cameraBounds)
   camera.updateMatrixWorld()
   peak=Math.max(peak,camera.position.distanceTo(last))
   spin=Math.max(spin,camera.quaternion.angleTo(q)*rad)
   high=Math.max(high,camera.position.y)
   angle=Math.max(angle,tilt(camera,focus))
   last.copy(camera.position);q.copy(camera.quaternion)
   if(car.door<.12)continue
   const hinge=model.root.getObjectByName('curb-door')
   door.set(-.91,.845,.149).sub(hinge.position).applyMatrix4(hinge.matrixWorld)
   rig.joints.head.getWorldPosition(head);rig.joints.pelvis.getWorldPosition(hip)
   if(hip.y<.605)continue
   seen++
   if(visible(head)&&visible(hip))clear++
   const a=head.clone().project(camera),b=hip.clone().project(camera),d=door.clone().project(camera)
   if(hip.y<.86&&visible(head)&&Math.hypot((a.x-b.x)*camera.aspect,a.y-b.y)>.236)bent++
   if(Math.abs(d.x)<.78&&Math.abs(d.y)<.78&&visible(door)&&camera.position.distanceTo(door)<3.8)handle++
 }
 const final=tilt(camera,focus)
 t.diagnostic(JSON.stringify({steps,peak,spin,seen,clear,handle,bent,high,angle,final}))
 assert.ok(steps<170&&seen>=32&&clear>=.9*seen&&bent>=8&&handle>=20)
 assert.ok(peak<.12&&spin<4)
 assert.ok(high<3.6&&angle<24&&final<17,'the roof cannot force a top-down view')
})

test('B1 deliberate side look and release crosses the canopy edge without vertical cuts',t=>{
 const {camera,focus,step,car,lens}=atBay(t)
 const last=new Vector3(),corner=new Vector3()
 const c=Math.cos(car.yaw),s=Math.sin(car.yaw)
 // Signed offset from the car, sampled during the first held right/left swipes.
 const knots=[0,.06,.18,.36,.54,.72,.9,1.08,1.26,1.44,1.56,1.56,1.56,1.56,1.34,.88,.38,.04,0,0,0,-.04,-.16,-.28,-.4,-.52,-.64,-.64,-.64,-.58,-.34,-.09,0,0]
 for(const [w,h] of [[951,585],[390,844],[385,609],[932,348],[320,568]]){
  lens.reset()
  camera.aspect=w/h
  camera.fov=w/h<.78?69:w/h>1.85?56:59
  camera.updateProjectionMatrix()
  let peak=0,angle=0,jump=0,extent=0,zoomStep=0
  step();last.copy(camera.position)
  assert.equal(camera.zoom,1,'boarding must not change the neutral focal length')
  let zoom=camera.zoom
  for(let i=1;i<knots.length;i++)for(let k=1;k<=12;k++){
    step(knots[i-1]+(knots[i]-knots[i-1])*k/12)
    peak=Math.max(peak,Math.abs(camera.position.y-last.y))
    zoomStep=Math.max(zoomStep,Math.abs(zoom-camera.zoom))
    zoom=camera.zoom
    jump=Math.max(jump,camera.position.distanceTo(last))
    angle=Math.max(angle,tilt(camera,focus))
    for(const x of [-car.width/2,car.width/2])for(const z of [-car.length/2,car.length/2])for(const y of [0,1.57]){
      corner.set(car.x+x*c+z*s,car.y+y,car.z+z*c-x*s).project(camera)
      extent=Math.max(extent,Math.abs(corner.x),Math.abs(corner.y))
    }
    last.copy(camera.position)
  }
  t.diagnostic(JSON.stringify({w,h,peak,angle,jump,extent,zoomStep}))
  assert.ok(peak<.12&&angle<24&&jump<.53&&extent<.98)
  assert.ok(zoomStep<.085)
  assert.equal(camera.zoom,1,'return to the original focal length')
  step(1.1)
  lens.reset()
  assert.equal(camera.zoom,1,'a narrow-screen glance cannot change the next pedestrian view')
 }
})

test('reverse shows three metres of road behind the bumper without craning up or flipping',t=>{
 const {camera,focus,step,car}=atBay(t,{x:87.63,y:0,z:-2.46,yaw:1.5902,length:4.48,width:1.82})
 const last=new Vector3(),road=new Vector3()
 let peak=0,high=0,near=Infinity
 step();last.copy(camera.position)
 for(let i=1;i<=96;i++){
  car.speed=-Math.min(i*.052,2.49)
  car.x+=Math.sin(car.yaw)*car.speed*dt;car.z+=Math.cos(car.yaw)*car.speed*dt
  step()
  peak=Math.max(peak,camera.position.distanceTo(last))
  high=Math.max(high,camera.position.y)
  last.copy(camera.position)
  const tail=car.length/2+3
  if(i>=56)near=Math.min(near,road.set(car.x-tail*Math.sin(car.yaw),0,car.z-tail*Math.cos(car.yaw)).project(camera).y)
 }
 t.diagnostic(JSON.stringify({peak,high,near}))
 assert.ok(near>-.80&&high<4.65&&peak<.145)
})
