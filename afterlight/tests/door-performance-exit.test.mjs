import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Vector3,PerspectiveCamera,Matrix4} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {createVehicle} from '../src/actors/vehicle.ts'
import {DoorExit} from '../src/actors/door-exit.ts'

const at=o=>o.getWorldPosition(new Vector3())
const names=['pelvis','head','knee.L','knee.R','foot.R','foot.L','hand.R','hand.L','elbow.L','elbow.R']

function scene(t,h=baseHeight,yaw=0){
  const {rig,controls}=actor(h),car=createVehicle('car')
  const motor={kind:'car',x:0,y:0,z:0,yaw,seated:false,door:1,steer:0,width:1.82}
  const walker={x:-1.53*Math.cos(yaw),y:0,z:1.53*Math.sin(yaw),yaw}
  t.after(()=>{rig.dispose();car.dispose()})
  const camera=new PerspectiveCamera(63,.77,.05,200),focus=new Vector3(0,1.529,0)
  camera.position.set(-7.712*Math.sin(yaw),3.359,-7.712*Math.cos(yaw));camera.lookAt(focus)
  const snapshot=()=>names.map(k=>at(rig.joints[k]))
  car.root.rotation.y=yaw
  car.seat.add(rig.root)
  rig.root.position.setScalar(0);rig.root.rotation.set(0,0,0)
  rig.pose({time:0,speed:0,action:'drive',vehicle:'car',steer:motor.steer})
  car.root.updateMatrixWorld(true)
  const initial=snapshot()
  rig.root.removeFromParent()
  const exit=DoorExit.begin(motor,walker,rig,camera,focus)
  assert.ok(exit)
  rig.reset()
  function step(elapsed,dt){
    const playing=exit.tick(dt)
    rig.root.position.set(walker.x,walker.y,walker.z);rig.root.rotation.set(0,yaw,0)
    rig.pose({time:elapsed,speed:0,action:'idle'})
    if(playing)exit.pose()
    car.pose({door:motor.door,distance:0,steer:0})
    car.root.updateMatrixWorld(true);rig.root.updateMatrixWorld(true)
    return snapshot()
  }
  return {rig,controls,car,motor,initial,exit,step,camera,focus,walker}
}

for(const h of [1.55,baseHeight,1.81,1.86,1.92,1.98])test('a right-side exit clears the moving door and lands both feet at '+h+' m',t=>{
  const {rig,controls,car,motor,initial,exit,step}=scene(t,h)
  const size=rig.root.scale.clone(),door=car.root.getObjectByName('door')
  const v=new Vector3(),undo=new Matrix4(),skin=[]
  rig.root.traverse(m=>{if(m.isSkinnedMesh)skin.push(m)})
  let prev=initial,max=0,which,low=Infinity,open=0,clipped=0,first,closed,inside=0
  let right,left,arm
  for(let k=0;k<=101;k++){
    const joints=step(k/60,k?1/60:0)
    assert.ok(rig.root.scale.equals(size)&&!rig.root.parent)
    const moves=joints.map((p,i)=>p.distanceTo(prev[i]))
    if(Math.max(...moves)>max){max=Math.max(...moves);which=[k,names[moves.indexOf(max)]]}
    if(!k)assert.ok(max<.001,'first exit frame jumped: '+max)
    prev=joints
    if(motor.door>.99)open++
    if(open&&motor.door<.99&&closed===undefined)closed=k
    if(joints[4].x<-.97&&Math.min(...controls.R.outsole().map(p=>p.y))<.018)right??=k
    if(joints[5].x<-.97&&Math.min(...controls.L.outsole().map(p=>p.y))<.018)left??=k
    if(joints[6].x<-.79&&motor.door>.25)arm??=k
    if(closed&&joints[0].x>-1.09)inside++
    undo.copy(door.matrixWorld).invert()
    for(const m of skin)for(let j=0;j<m.geometry.attributes.position.count;j++){
      m.getVertexPosition(j,v).applyMatrix4(m.matrixWorld)
      const {x,y,z}=v
      low=Math.min(y,low)
      const roof=x>-.687&&x<.687&&y>1.38&&z>-.61&&z<.39
      const pillar=y>.947&&y<1.375&&Math.hypot(x+.831-(y-.944)*.347,z+.089)<.035
      const rear=x>-.9&&x<-.783&&z<-.10&&z>-.95&&y>.31&&y<.94
      const sill=x>-.921&&x<-.791&&z>-.94&&z<.95&&y<.305
      v.applyMatrix4(undo).add(door.position)
      const panel=v.y>.315&&v.y<.936&&v.x>-.909&&v.x<-.772&&v.z>-.082&&v.z<.961
      const glass=v.y>=.936&&v.y<1.36&&Math.abs(v.x+.837-(v.y-.952)*.39)<.015&&v.z>-.087&&v.z<.963-(v.y-.952)*1.23
      if(roof||pillar||rear||sill||panel||glass){
        clipped++
        first??={k,m:m.name,x,y,z,roof,pillar,rear,sill,panel,glass}
      }
    }
  }

  const data={h,max,which,low,open,right,left,arm,closed,inside,clipped,first}
  t.diagnostic(JSON.stringify(data))
  assert.ok(max<.125&&low>-.006&&open>=30&&right<left&&arm<left&&inside===0&&closed>left)
  assert.equal(clipped,0)
  assert.ok(exit.progress===1&&motor.door===0&&Math.abs(rig.root.rotation.y)<1e-5)
})

test('a blocked driver side never borrows a door on the other side',t=>{
  const {motor,walker,rig,camera,focus}=scene(t)
  for(const m of [{seated:true},{kind:'bus'},{kind:'bike'},{x:4},{yaw:Math.PI}]){
    assert.equal(DoorExit.begin({...motor,...m},walker,rig,camera,focus),undefined)
  }
  assert.equal(DoorExit.begin(motor,{...walker,y:.6},rig,camera,focus),undefined)
})

for(const hz of [24,30,60,90,120])test('at '+hz+' Hz the camera and driver settle at the validated landing without a cut',t=>{
  const yaw=1.57
  const {exit,motor,camera,focus,walker,step,rig}=scene(t,baseHeight,yaw)
  const to=new Vector3(-2.622,1.693,1.622),target=new Vector3(0,1.002,1.622)
  let max=0,prev=camera.position.clone(),locked=0
  const solids=[]
  for(let k=0;k<2*hz;k++){
    step(k/hz,k?1/hz:0)
    camera.position.copy(to);focus.copy(target)
    exit.camera(camera,focus,solids)
    max=Math.max(max,camera.position.distanceTo(prev)*hz/60)
    prev.copy(camera.position)
    if(exit.progress<1)locked++
  }
  assert.ok(max<.39&&locked/hz>1&&locked/hz<1.68)
  assert.equal(motor.door,0)
  assert.ok(camera.position.distanceTo(to)<.001&&focus.distanceTo(target)<.001)
  assert.ok(rig.root.position.distanceTo(new Vector3(walker.x,walker.y,walker.z))<.001)
})

// A 120 Hz renderer may present the same 60 Hz tick twice. The second
// rendering sees the first camera as input. A second blend moves the viewer.
for(const h of [1.55,baseHeight,1.98])test('presenting the same exit tick twice does not move the lens or skin at '+h,t=>{
  const env=scene(t,h,Math.PI/2)
  const {exit,step,camera,focus}=env,empty=[]
  let eye=0,aim=0,body=0
  for(let k=1;k<=93;k++){
    const a=step(k/60,1/60)
    camera.position.set(-2.62,1.69,1.62);focus.set(0,1,1.62)
    exit.camera(camera,focus,empty)
    const from=camera.position.clone(),target=focus.clone()
    const b=step(k/60,0)
    exit.camera(camera,focus,empty)
    eye=Math.max(eye,from.distanceTo(camera.position))
    aim=Math.max(aim,target.distanceTo(focus))
    body=Math.max(body,...a.map((p,i)=>p.distanceTo(b[i])))
  }
  t.diagnostic(JSON.stringify({h,eye,aim,body}))
  assert.ok(eye<1e-7&&aim<1e-7&&body<1e-7,'double applied camera or animation')
})
