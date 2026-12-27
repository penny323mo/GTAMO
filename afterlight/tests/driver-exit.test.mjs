import test from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Vector3} from 'three'
import {createPerson,createVehicle} from '../src/actors/index.ts'
import {createDriverExit,driverLocal} from '../src/actors/driver-exit.ts'
import {smooth} from '../src/actors/encounter-pose-ik.ts'

function fixture(t,variant,lod='high'){
  const car=createVehicle('car'),person=createPerson({variant,lod})
  const {root,joints}=person,body=root.children[0]
  car.seat.add(root);person.pose({action:'drive',vehicle:'car',steer:.29,time:4,speed:0})
  car.root.updateMatrixWorld(true)
  const point=name=>joints[name].getWorldPosition(new Vector3())
  const seated=Object.keys(joints).map(point)
  car.root.add(root)
  const clip=createDriverExit(person)
  const sample=u=>{
    car.pose({distance:0,steer:.29,door:smooth(0,.2,u)})
    clip.apply(u);car.root.updateMatrixWorld(true)
  }
  t.after(()=>{person.dispose();car.dispose()})
  return {car,person,joints,body,point,sample,clip,seated}
}

test('the original driver leaves the steered seat continuously, supports seeks and can be remounted',t=>{
  const {car,person,joints,point,sample,clip,seated}=fixture(t,0)
  const same=expected=>Object.keys(joints).forEach((name,i)=>assert.ok(point(name).distanceTo(expected[i])<1e-6,name))
  sample(0);same(seated)
  sample(.4);const midway=Object.keys(joints).map(point)
  sample(.93);sample(.022);sample(.4);same(midway)
  const turned=car.root.getObjectByName('door')
  assert.ok(turned.rotation.y>1.1)
  const relative=point('hand.R')
  car.root.position.set(27,1.9,-8);car.root.rotation.set(.02,2.3,-.03)
  sample(.4)
  assert.ok(car.root.worldToLocal(point('hand.R')).distanceTo(relative)<1e-6)
  car.root.position.set(0,0,0);car.root.rotation.set(0,0,0)
  clip.reset();car.seat.add(person.root);car.root.updateMatrixWorld(true);same(seated)
})

for(const lod of ['high','low'])for(const variant of [0,1,2,3,4,5,6,7])test(lod+' driver '+variant+' clears the hinged saloon, braces and leaves on foot',t=>{
  const {car,person,joints,body,point,sample}=fixture(t,variant,lod)
  const order=Object.keys(joints),scale=body.scale.clone(),lengths=order.map(n=>joints[n].position.length())
  const door=car.root.getObjectByName('door'),undo=new Matrix4(),qMatrix=new Matrix4(),q=new Vector3(),v=new Vector3()
  const {skinIndex,position}=body.geometry.attributes,names=body.skeleton.bones.map(b=>b.name)
  let prior,step=0,floor=Infinity,knee=Infinity,hand=Infinity,clips=0,roof=0,sill=0,turn=0
  const landing={L:Infinity,R:Infinity}
  for(let frame=0;frame<=99;frame++){
    const u=frame/99
    sample(u)
    const keys=order.map(point),loc=driverLocal(u)
    assert.ok(person.root.position.distanceTo(loc)<1e-7)
    assert.ok(body.scale.equals(scale)&&person.root.scale.equals(new Vector3(1,1,1)))
    for(let i=0;i<keys.length;i++){
      if(prior)step=Math.max(step,keys[i].distanceTo(prior[i]))
      if(order[i]!=='pelvis')assert.ok(Math.abs(joints[order[i]].position.length()-lengths[i])<1e-8)
    }
    prior=keys
    assert.ok(point('foot.R').distanceTo(point('foot.L'))>.15)
    assert.ok(point('knee.R').distanceTo(point('knee.L'))>.13)
    if(u>.29&&u<.57)assert.ok(point('hand.R').x<point('shoulder.R').x)
    if(u>.3&&u<.43)turn=Math.max(turn,-person.root.rotation.y)
    if(u>.6&&u<.8)knee=Math.min(knee,point('knee.R').y)
    // Transform actual skinned vertices into the moving door's closed frame.
    undo.makeTranslation(...door.position.toArray()).multiply(qMatrix.copy(door.matrixWorld).invert())
    for(let i=0;i<position.count;i++){
      body.getVertexPosition(i,v).applyMatrix4(body.matrixWorld)
      const name=names[skinIndex.getX(i)]
      floor=Math.min(floor,v.y)
      if(u>.6&&u<.8&&/^(hand|grip)\.R/.test(name))hand=Math.min(hand,v.y)
      if(u>.43&&u<.7&&v.y<.01&&name.startsWith('foot.'))landing[name.at(-1)]=Math.min(landing[name.at(-1)],u)
      if(u<.2||u>.75)continue
      q.copy(v).applyMatrix4(undo)
      if(q.x<-.80&&q.x>-.89&&q.z>-.075&&q.z<.94&&q.y>.37&&q.y<.87)clips++
      if(v.z<-.10&&v.z>-.95&&v.x<-.778&&v.x>-.91&&v.y>.31&&v.y<.945)clips++
      if(v.y>.944&&v.y<1.382&&Math.hypot(v.x+.831-(v.y-.944)*.347,v.z+.089)<.036)clips++
      if(v.x<-.79&&v.x>-.93&&v.y<.304&&v.z>-.95&&v.z<.94)sill++
      if(u>.265&&v.x>-.70&&v.y>1.38&&v.z>-.7&&v.z<.45)roof++
    }
  }
  const report=JSON.stringify({lod,variant,step,floor,landing,knee,hand,clips,roof,sill,turn})
  assert.ok(turn>1.25&&step<.125,report)
  assert.ok(floor>=-.000005&&knee<.12&&hand<.018,report)
  assert.ok(landing.R>.43&&landing.R<landing.L&&landing.L<.7,report)
  assert.equal(sill+roof+clips,0,report)
  assert.ok(Math.abs(person.root.rotation.y+Math.PI)<1e-6)
  assert.ok(person.root.position.distanceTo(new Vector3(-1.58,0,-1.65))<.001)
  assert.ok(point('head').y>1.35&&point('foot.R').y<.10)
})

test('the rendered driver-side leaf rotates clear before the driver passes the sill',t=>{
  const {car,sample,point}=fixture(t,3)
  const body=car.root.getObjectByName('body'),leaf=car.root.getObjectByName('door')
  const {skinIndex,position}=body.geometry.attributes
  const id=body.skeleton.bones.indexOf(leaf),v=new Vector3()
  function rearEdge(u){
    sample(u)
    let edge=Infinity
    for(let i=0;i<position.count;i++){
      if(skinIndex.getX(i)!==id)continue
      body.getVertexPosition(i,v).applyMatrix4(body.matrixWorld)
      if(v.y>.38&&v.y<.83)edge=Math.min(edge,v.x)
    }
    return edge
  }
  const closed=rearEdge(0),half=rearEdge(.10),open=rearEdge(.20)
  assert.ok(closed>-.95&&half<closed-.4&&open<half-.3)
  assert.ok(point('shoulder.R').x>closed)
  sample(.4)
  assert.ok(point('shoulder.R').x<closed&&point('hand.R').x>open)
  sample(.685)
  assert.ok(point('head').z<-.9&&point('knee.R').y<.13)
})
