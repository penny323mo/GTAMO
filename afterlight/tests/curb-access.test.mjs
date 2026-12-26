import assert from 'node:assert/strict'
import {test} from 'node:test'
import {createParked} from '../src/roma/parked.ts'
import {identifier} from '../src/roma/parked-plates.ts'
import {Physics} from '../src/sim/physics.ts'

const car={kind:'car',x:11,y:.06,z:-6,yaw:Math.PI/2,seed:114,style:1,reversed:true,color:0x528a8c}
const driver={x:10.85,y:0,z:-7.52}
test('a reversed car can be taken at a front door, never through a wall, the boot or another floor',async()=>{
 await Physics.init()
 const scene=new Physics(),fleet=createParked([car])
 try{
  scene.replace(fleet.colliders)
  const target=fleet.nearest(driver,scene)
  assert.equal(target.seed,car.seed)
  assert.equal(target.kind,'car')
  assert.equal(target.motorKind,'car')
  assert.equal(target.style,1)
  assert.equal(target.color,car.color)
  assert.equal(target.plate,identifier(car.seed))
  assert.equal(target.damage,0)
  assert.ok(Math.sin(target.yaw)<-.999)
  assert.ok(target.distance>.45&&target.distance<.82)
  assert.ok(Math.abs(target.door.x-10.851)<.02&&target.door.z<-6.89)
  assert.equal(fleet.nearest({...driver,y:2.8},scene),undefined)
  assert.equal(fleet.nearest({x:14,y:0,z:-6},scene),undefined)
  assert.equal(fleet.nearest({...driver,x:NaN},scene),undefined)
  assert.equal(fleet.nearest({x:11,y:0,z:-10},scene),undefined)
  scene.replace([...fleet.colliders,{x:11,z:-7.23,yaw:0,width:2,depth:.08,height:2.2}])
  assert.equal(fleet.nearest(driver,scene),undefined)
 }finally{scene.dispose();fleet.dispose()}
})

import {Color,Group,Matrix4,Vector3} from 'three'
import {strokes} from '../src/roma/parked-plates.ts'

test('take and park exchange the exact car, plate, shadow and live Rapier solid without another update',async()=>{
 await Physics.init()
 const scene=new Physics(),fleet=createParked([Object.freeze({...car})])
 const camera=new Vector3(driver.x,1.7,driver.z)
 const current=[...fleet.colliders]
 const parked=label=>fleet.children.find(m=>m.name.endsWith('.'+label))
 const count=()=>fleet.children.filter(m=>m.visible&&m.isMesh).reduce((s,m)=>s+m.count,0)
 try{
  scene.replace(current)
  fleet.update(camera,.2,.4)
  const first=count(),plate=parked('marks'),shade=parked('contact'),ink=plate.count
  assert.ok(!scene.isClear(car.x,0,car.z))
  assert.ok(first>3&&ink>20&&shade.count===1)
  const available=fleet.nearest(driver,scene)
  assert.equal(fleet.take(0),undefined)
  const drive=fleet.take(available.seed)
  assert.equal(fleet.active,drive)
  assert.ok(drive.seat instanceof Group&&drive.seat.parent)
  assert.equal(drive.root.parent,fleet)
  assert.equal(drive.target.plate,available.plate)
  assert.equal(drive.target.color,car.color)
  assert.ok(Math.sin(drive.root.rotation.y)<-.999)
  assert.equal(count(),0)
  assert.equal(plate.count,0);assert.equal(shade.count,0)
  assert.equal(fleet.take(car.seed),undefined)
  assert.equal(fleet.nearest(driver,scene),undefined)
  scene.replace(current)
  assert.ok(scene.isClear(car.x,0,car.z))
  const far={x:560,y:3.48,z:-805,yaw:-.615,damage:.37,speed:0}
  drive.sync(far)
  camera.set(far.x,far.y+1.7,far.z)
  fleet.update(camera,.86,.32)
  assert.ok(drive.root.position.distanceTo(far)<.0001&&drive.root.visible)
  assert.equal(count(),0)
  assert.equal(fleet.park({...far,x:NaN}),false)
  assert.equal(fleet.park({...far,speed:6}),false)
  assert.equal(fleet.active,drive)
  assert.equal(fleet.park(far),true)
  scene.replace(current)
  assert.equal(drive.root.parent,null);assert.equal(fleet.active,undefined)
  assert.equal(count(),first)
  assert.ok(scene.isClear(car.x,0,car.z))
  assert.ok(!scene.isClear(far.x,far.y,far.z))
  assert.equal(plate.count,ink);assert.equal(shade.count,1)
  const mat=new Matrix4().makeRotationY(far.yaw).setPosition(far.x,far.y,far.z)
  const expected=strokes(car.kind,car.seed,mat),world=new Matrix4()
  assert.equal(expected.length,ink)
  for(const [i,letter] of expected.entries()){
    plate.getMatrixAt(i,world)
    assert.ok(world.elements.every((v,j)=>Math.abs(v-letter.elements[j])<.00005))
  }
  const paint=new Color()
  const coats=fleet.children.filter(m=>m.visible&&m.name.endsWith('.coat'))
  assert.equal(coats.length,1);assert.equal(coats[0].count,1)
  coats[0].getColorAt(0,paint)
  assert.equal(paint.getHex(),car.color)
  fleet.update(new Vector3(24,1.8,-10.56),0,0)
  assert.equal(count(),0)
  fleet.update(camera,0,0)
  assert.equal(count(),first)
  const nt=fleet.nearest({x:far.x-1.53*Math.cos(far.yaw),y:far.y,z:far.z+1.53*Math.sin(far.yaw)},scene)
  assert.equal(nt.plate,available.plate);assert.equal(nt.seed,available.seed)
  assert.equal(nt.damage,.37)
  assert.equal(nt.yaw,far.yaw)
  assert.equal(fleet.park(car),false)
  const second=fleet.take(nt.seed)
  assert.equal(second.target.damage,.37)
  assert.equal(second.root.rotation.y,far.yaw)
  assert.equal(fleet.park(nt),true)
  assert.equal(plate.count,ink)
  fleet.dispose()
  assert.equal(fleet.take(nt.seed),undefined)
  assert.equal(fleet.park(nt),false)
 }finally{scene.dispose();fleet.dispose()}
})
