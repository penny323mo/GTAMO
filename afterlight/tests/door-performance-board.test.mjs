import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Vector3,PerspectiveCamera,Matrix4} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {createVehicle} from '../src/actors/vehicle.ts'
import {DoorBoard} from '../src/actors/door-board.ts'
import {pullLocal} from '../src/actors/door-pull.ts'

const at=o=>o.getWorldPosition(new Vector3())
const names=['pelvis','head','knee.L','knee.R','foot.R','foot.L','hand.R','hand.L','elbow.L','elbow.R']
function fixture(t,h=baseHeight){
  const {rig,controls}=actor(h),car=createVehicle('car'),p=pullLocal(1),motor={kind:'car',x:0,y:0,z:0,yaw:0,seated:false,door:1}
  t.after(()=>{rig.dispose();car.dispose()})
  const camera=new PerspectiveCamera(63,.77,.05,200),focus=new Vector3(-1.8,1.23,-.285)
  camera.position.set(-1.8,2.46,-4.22);camera.lookAt(focus)
  const snapshot=()=>names.map(k=>at(rig.joints[k]))
  const walker={...p,y:0}
  rig.root.position.set(walker.x,0,walker.z);rig.root.rotation.y=p.yaw
  rig.pose({time:0,speed:0,action:'idle'})
  const initial=snapshot(),board=new DoorBoard(motor)
  const begin=()=>{
    car.seat.add(rig.root);rig.root.position.setScalar(0);rig.root.rotation.set(0,0,0)
    motor.seated=true
    assert.ok(board.begin(motor,rig,walker,camera,focus))
    rig.reset()
  }
  function step(k){
    if(k)board.tick(1/60,walker)
    rig.pose({time:k/60,speed:0,action:'drive',vehicle:'car'})
    board.pose()
    car.pose({door:motor.door,distance:0,steer:0})
    car.root.updateMatrixWorld(true)
    return snapshot()
  }
  return {rig,controls,car,motor,walker,camera,focus,initial,board,begin,step}
}

for(const h of [1.55,baseHeight,1.81,1.86,1.92,1.98])test('transfer into the same seat with a continuous crouch at '+h+' m',t=>{
  const {rig,controls,car,motor,initial,board,begin,step}=fixture(t,h)
  const size=rig.root.scale.clone(),door=car.root.getObjectByName('door')
  const v=new Vector3(),undo=new Matrix4(),skin=[]
  rig.root.traverse(m=>{if(m.isSkinnedMesh)skin.push(m)})
  let prev=initial,max=0,low=Infinity,open=0,aboveSill=false,feetInside=false,firstDoorClose
  let contact=0,clipped=0,first
  begin()
  for(let k=0;k<=75;k++){
    const joints=step(k)
    assert.ok(rig.root.scale.equals(size)&&rig.root.parent===car.seat)
    const moves=joints.map((p,i)=>p.distanceTo(prev[i]))
    max=Math.max(max,...moves)
    if(!k)assert.ok(max<.001,'first boarding frame jumped')
    prev=joints
    if(board.locked)assert.ok(motor.door>.99)
    if(motor.door<.999&&firstDoorClose===undefined)firstDoorClose=k
    if(motor.door>.99)open++
    if(k<=14&&Math.min(...controls.R.outsole().map(p=>p.y))<.01)contact++
    const feet=['L','R'].map(s=>at(rig.joints['foot.'+s]))
    if(feet[0].x>-.79&&feet[1].x< -1.06&&feet[0].y>.41)aboveSill=true
    if(feet.every(q=>q.x>-.72&&q.z>.22))feetInside=true
    if(motor.door<.98)assert.ok(feetInside,'closing on the trailing leg')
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
  const data={h,max,low,open,firstDoorClose,contact,clipped,first,aboveSill,feetInside}
  t.diagnostic(JSON.stringify(data))
  assert.ok(max<.125&&low>-.006&&open>=34&&contact>=13&&aboveSill&&feetInside)
  assert.equal(clipped,0)
  assert.ok(!board.locked&&motor.door===0&&Math.abs(rig.root.rotation.y)<1e-5)
})

test('an unrelated or distant seat never inherits the pending transfer',t=>{
  const {motor,board,walker,rig,camera,focus}=fixture(t)
  assert.equal(board.begin({...motor,seated:true},rig,walker,camera,focus),false)
  assert.equal(board.tick(1/60,{...walker,z:-4}),false)
})

test('the rear view tracks the boarding body then hands back to the locked chassis without a cut',t=>{
  const {board,begin,camera,focus,walker,motor}=fixture(t)
  begin()
  const previous=camera.position.clone(),rear=new Vector3(0,3.36,-7.71),aim=new Vector3(0,1.53,0)
  let peak=0
  for(let k=0;k<=73;k++){
    if(k)board.tick(1/60,walker)
    camera.position.copy(rear);focus.copy(aim);camera.lookAt(focus)
    board.camera(camera,focus,[])
    peak=Math.max(peak,camera.position.distanceTo(previous))
    assert.ok(Math.abs(Math.atan2(focus.x-camera.position.x,focus.z-camera.position.z)-motor.yaw)<1e-6)
    previous.copy(camera.position)
  }
  assert.ok(peak<.17)
  assert.ok(camera.position.equals(rear)&&focus.equals(aim))
  motor.seated=false
  assert.equal(board.tick(1/60,walker),false)
})

test('a blocked intermediate camera path keeps the verified chase eye and does not alternate',t=>{
  const {begin,board,camera,focus}=fixture(t)
  begin()
  const rear=new Vector3(0,3.36,-7.71),aim=new Vector3(0,1.53,0)
  const obstruction={x:-1.8,z:-2.41,width:.35,depth:.63,base:.2,height:2.7,yaw:0}
  for(const obstacles of [[obstruction],[]]){
    camera.position.copy(rear);focus.copy(aim);camera.lookAt(focus)
    board.camera(camera,focus,obstacles)
    assert.ok(camera.position.equals(rear)&&focus.equals(aim))
  }
})
