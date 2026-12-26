import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,PerspectiveCamera,Vector3} from 'three'
import {setup} from './hail-world.mjs'
import {VehicleSupport} from '../src/sim/vehicle-support.ts'
import {createParked} from '../src/roma/parked.ts'
import {romaParking} from '../src/roma/parked-layout.ts'
import {romaCurb} from '../src/roma/furnish-layout.ts'
import {strokes} from '../src/roma/parked-plates.ts'

test('all 53 real parked rigs can drive and rejoin their original flat batch without tilting or changing plates',t=>{
  const spots=romaParking(romaCurb),fleet=createParked(spots),support=new VehicleSupport()
  t.after(()=>fleet.dispose())
  const view={district:{roads:[]},altitude:new Map()},eye=new Vector3()
  const meshCount=()=>fleet.children.filter(o=>o.isInstancedMesh).length
  const batches=meshCount()
  assert.equal(spots.length,53)
  let count=0
  for(const spot of spots){
    fleet.update(eye.set(spot.x,1.3,spot.z),.2,.6)
    const active=fleet.take(spot.seed),m={...active.target,kind:active.target.motorKind,speed:0,distance:0,steer:0}
    const ink=active.root.getObjectByName(active.root.name+'.marks')
    const marks=ink.instanceMatrix.array.slice()
    active.sync(m)
    const pose=support.update(m,view,0,active.root)
    support.apply(m,active.root)
    active.root.updateMatrix()
    const flat=new Matrix4().makeRotationY(m.yaw).setPosition(m.x,m.y,m.z)
    assert.ok(active.root.matrix.elements.every((n,i)=>Math.abs(n-flat.elements[i])<1e-7),JSON.stringify({spot,pose}))
    assert.deepEqual(ink.instanceMatrix.array,marks)
    const plate=active.target.plate
    assert.ok(fleet.park(m))
    assert.equal(meshCount(),batches)
    const returned=fleet.take(spot.seed)
    assert.equal(returned.target.plate,plate)
    assert.ok(fleet.park(m))
    support.reset(m)
    count++
  }
  t.diagnostic(JSON.stringify({count,batches}))
})

test('a sloped whole-car transform carries all registration strokes at the same angle',t=>{
  const support=new VehicleSupport()
  for(const kind of ['car','van','scooter']){
    const fleet=createParked([{kind,x:800,y:8,z:800,yaw:.45,seed:76,style:0}])
    t.after(()=>fleet.dispose())
    const active=fleet.take(76),m={...active.target,kind:active.target.motorKind}
    const road={id:722,nodes:[2,3],points:[[800,680],[800,920]],kind:'residential',bridge:true,width:12,layer:1}
    const view={altitude:new Map([[2,-4],[3,20]]),district:{roads:[road]}}
    const root=active.root,ink=root.getObjectByName(root.name+'.marks')
    support.update(m,view,0,root);active.sync(m);support.apply(m,root)
    root.updateMatrixWorld(true)
    const expected=strokes(kind,76,root.matrix)
    assert.equal(ink.count,expected.length)
    assert.ok(Math.abs(root.rotation.x)>.08)
    for(let i=0;i<ink.count;i++){
      const matrix=new Matrix4()
      ink.getMatrixAt(i,matrix);matrix.premultiply(ink.matrixWorld)
      assert.ok(matrix.elements.every((n,j)=>Math.abs(n-expected[i].elements[j])<1e-6))
    }
  }
})

for(const [kind,seconds] of [['car',13],['bike',28]])test('real '+kind+' stays on the street through hail, first drive, exit and re-entry',t=>{
  const {life,player,physics,view,walk,drive,close}=setup()
  t.after(close)
  const support=new VehicleSupport(),camera=new PerspectiveCamera(63,1.6,.05,500)
  let i=0
  while(player.x<31.65&&i++<420)walk(Math.PI/2,1)
  while(player.z< -4.21&&i++<610)walk(0,1)
  while(i++<60*seconds)walk()
  const requested=life.hail(player,physics)
  assert.equal(requested?.kind,kind)
  const c=life.traffic.cars.find(c=>c.id===requested.id)
  camera.position.set(player.x,player.y+1.55,player.z)
  camera.lookAt(c.x,c.y+.9,c.z)
  camera.updateMatrixWorld()
  life.draw(camera,seconds,0)
  const root=life.root.children.find(o=>o.userData.id===c.id&&o.userData.role==='traffic-vehicle')
  assert.ok(root)
  for(let j=0;j<600&&life.hailing?.phase==='braking';j++){
    walk()
    support.update(c,view,1/60,root)
    support.apply(c,root)
  }
  root.updateMatrix()
  const parked=root.matrix.clone()
  const {motor,model}=life.takeHail(player,physics)
  t.after(()=>model.dispose())
  assert.equal(root,model.root)
  support.update(motor,view,0,root)
  support.apply(motor,root)
  root.updateMatrix()
  assert.ok(root.matrix.equals(parked))
  for(let j=0;j<171;j++){
    drive(motor,j<108?{forward:.68}:{brake:true})
    support.update(motor,view,1/60,root)
    model.pose(motor)
    support.apply(motor,root)
    assert.ok(Math.abs(root.position.y)<.001)
  }
  assert.ok(motor.exit(player))
  assert.equal(support.exitHeight(motor,view,player),player.y)
  walk()
  assert.ok(motor.enter(player))
  assert.equal(motor.damage,0)
})
