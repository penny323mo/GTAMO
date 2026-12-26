import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createVehicle} from '../src/actors/vehicle.ts'
import {createParked} from '../src/roma/parked.ts'
import {groundHeight,roadEdge} from '../src/roma/road-profile.ts'
import {VehicleSupport} from '../src/sim/vehicle-support.ts'

const wheels=root=>{
  const nodes=[]
  root.traverse(o=>{
    if(o.name==='wheel-roll'||o.name.startsWith('wheel.'))nodes.push({o,radius:o.parent.position.y})
  })
  return nodes
}
const wheelError=(w,height)=>Math.max(...w.map(({o,radius})=>{
  const hub=o.getWorldPosition(new Vector3())
  const contact=hub.add(new Vector3(0,-radius,0).applyQuaternion(o.parent.parent.getWorldQuaternion(o.quaternion.clone())))
  return Math.abs(contact.y-height(contact.x,contact.z))
}))
const slope=(rise,base=8)=>{
  const road={id:722,nodes:[2,3],points:[[800,680],[800,920]],kind:'residential',bridge:true,width:12,layer:1}
  const altitude=new Map([[2,base-120*rise],[3,base+120*rise]])
  const district={roads:[road],land:[],water:[]}
  return {altitude,district}
}
const modelFor=(t,kind)=>{
  if(kind.startsWith('curb.')){
    const style=kind.slice(5)
    const fleet=createParked([{x:800,y:8,z:800,yaw:0,kind:style,seed:421,style:1}])
    t.after(()=>fleet.dispose())
    const active=fleet.take(421)
    return {root:active.root,kind:active.target.motorKind,pose:m=>active.sync(m)}
  }
  const model=createVehicle(kind,0x344454)
  t.after(()=>model.dispose())
  return {...model,kind}
}

for(const entry of ['car','bus','bike','curb.car','curb.van','curb.scooter']){
  test('the real '+entry+' axle nodes follow a road in either direction, retaining wheel phase and yaw',t=>{
    const {root,kind,pose}=modelFor(t,entry),support=new VehicleSupport()
    const hubs=wheels(root)
    assert.equal(hubs.length,kind==='bike'?2:4)
    let worst=0,unadjusted=0
    for(const grade of [0,.103,-.075])for(const yaw of [0,Math.PI,.42,-.76,Math.PI/2]){
      const v={x:800,y:8,z:800,yaw,kind,steer:0,distance:115.6,speed:6,damage:.18}
      const state={...v},view=slope(grade)
      pose(v)
      root.rotation.set(0,yaw,0,'YXZ');root.position.set(v.x,v.y,v.z)
      const plane=(x,z)=>8+(z-800)*grade
      unadjusted=Math.max(unadjusted,wheelError(hubs,plane))
      const before=hubs.map(w=>w.o.rotation.x)
      support.update(v,view,0,root)
      support.apply(v,root)
      assert.deepEqual(v,state)
      assert.deepEqual(hubs.map(w=>w.o.rotation.x),before)
      assert.equal(root.rotation.y,yaw)
      assert.equal(root.rotation.order,'YXZ')
      const delta=wheelError(hubs,plane)
      assert.ok(delta<.003,JSON.stringify({entry,grade,yaw,delta}))
      worst=Math.max(worst,delta)
      root.updateMatrix()
      const stopped=root.matrix.clone()
      for(let i=0;i<13;i++)support.apply(v,root)
      root.updateMatrix()
      assert.ok(root.matrix.equals(stopped))
      support.reset(v)
    }
    assert.ok(unadjusted>.06)
    t.diagnostic(JSON.stringify({entry,worst,unadjusted}))
  })
}

test('one tyre on a Roma kerb uses suspension travel while the other three stay grounded',t=>{
  const {root}=modelFor(t,'curb.van'),support=new VehicleSupport(),hubs=wheels(root)
  const v={x:31.4,y:0,z:roadEdge(31.4,'north')+1.53,yaw:.51,kind:'car'}
  const view={district:{roads:[]},altitude:new Map()}
  support.update(v,view,0,root)
  support.apply(v,root)
  const raised=hubs.filter(({o})=>{
    const w=o.getWorldPosition(new Vector3())
    return groundHeight(w.x,w.z)>.095
  })
  assert.equal(raised.length,1)
  const err=wheelError(hubs,groundHeight)
  assert.ok(err<.002,'one-wheel step '+err)
  for(const {o,radius} of hubs){
    const travel=Math.abs(o.parent.position.y-radius)
    assert.ok(travel>.018&&travel<=.045)
  }
  support.reset(v)
  assert.ok(hubs.every(({o,radius})=>o.parent.position.y===radius))
})

test('low-speed kerb movement never snaps the chassis to a new angle or height',t=>{
  const {root}=modelFor(t,'car'),support=new VehicleSupport(),hubs=wheels(root)
  const edge=roadEdge(31.4,'north')
  const v={x:31.4,y:0,z:edge+2.5,yaw:Math.PI,kind:'car'}
  const view={district:{roads:[]},altitude:new Map()}
  let dy=0,da=0,peak=0
  for(let i=0;i<185;i++){
    v.z=edge+2.5-Math.min(150,i)*.03
    const y=root.position.y,p=root.rotation.x
    support.update(v,view,1/60,root)
    support.apply(v,root)
    dy=Math.max(dy,Math.abs(root.position.y-y))
    da=Math.max(da,Math.abs(root.rotation.x-p))
    peak=Math.max(peak,Math.abs(root.rotation.x))
  }
  assert.ok(peak>.03)
  assert.ok(dy<.016&&da<.012,JSON.stringify({dy,da,peak}))
  assert.ok(wheelError(hubs,groundHeight)<.001)
  assert.ok(Math.abs(root.position.y-.105)<.001)
  t.diagnostic(JSON.stringify({dy,da,peak}))
})

test('a missing road window, sea or low underpass cannot pull a supported vehicle to the lower level',t=>{
  const model=modelFor(t,'car'),root=model.root,support=new VehicleSupport()
  const v={x:800,y:8,z:800,yaw:0,kind:'car'}
  const road=slope(.086),water={district:{roads:[],land:[],water:[]},altitude:new Map()}
  support.update(v,road,0,root)
  support.apply(v,root)
  const initial=root.rotation.x
  for(const view of [water,slope(.09,0),water]){
    const p=support.update(v,view,1/60,root)
    support.apply(v,root)
    assert.equal(p.grounded,false)
    assert.equal(root.position.y,8)
    assert.equal(root.rotation.x,initial)
  }
  v.y=0
  support.update(v,slope(-.093,0),1/60,root)
  support.apply(v,root)
  assert.ok(Math.abs(root.position.y)<1e-6&&root.rotation.x>.08)
})

test('a side-door exit uses the actual standing height and rejects a sea gap or another level',()=>{
  const v={x:800,y:8,z:800,yaw:Math.PI/2,kind:'car'},support=new VehicleSupport()
  const view=slope(.103),other=slope(.103,0)
  const p={x:v.x,z:v.z+1.53}
  support.update(v,view,0)
  const level=support.exitHeight(v,view,p)
  assert.ok(Math.abs(level-(8+1.53*.103))<1e-6)
  assert.equal(support.exitHeight(v,other,p),undefined)
  assert.equal(support.exitHeight(v,{district:{roads:[],land:[],water:[]},altitude:new Map()},p),undefined)
  assert.equal(support.exitHeight(v,view,{x:800,z:818}),undefined)
  assert.equal(v.y,8)
})

test('a driver handover cannot compound or reset the new owner’s suspension',t=>{
  const {root}=modelFor(t,'car'),support=new VehicleSupport(),hubs=wheels(root)
  const npc={x:31.4,y:0,z:roadEdge(31.4,'north')+1.42,yaw:.51,kind:'car'}
  const view={district:{roads:[]},altitude:new Map()}
  support.update(npc,view,0,root)
  support.apply(npc,root)
  assert.ok(hubs.some(({o,radius})=>Math.abs(o.parent.position.y-radius)>.018))
  const player={...npc}
  support.update(player,view,0,root)
  support.apply(player,root)
  support.reset(npc)
  support.apply(player,root)
  assert.ok(wheelError(hubs,groundHeight)<.002)
  support.reset(player)
  assert.ok(hubs.every(({o,radius})=>o.parent.position.y===radius))
})

test('deformed tyre vertices, including the rolling tread, contact the ramp for all six rigs',t=>{
  const contact=new Vector3()
  const results=[]
  for(const entry of ['car','bus','bike','curb.car','curb.van','curb.scooter']){
    const {root,kind,pose}=modelFor(t,entry),support=new VehicleSupport(),view=slope(.103)
    const v={x:800,y:8,z:800,yaw:.58,kind,steer:.21,distance:0,speed:4,damage:.08}
    let gap=0,sink=0,vertices=0
    const rig=wheels(root)
    const parts=rig.map(({o})=>{
      if(!o.isBone){
        const geometry=[]
        o.traverse(m=>{if(m.isMesh)geometry.push(m)})
        return geometry.map(m=>[m,Array.from({length:m.geometry.attributes.position.count},(_,i)=>i)])
      }
      const mesh=root.getObjectByName('body'),skin=mesh.geometry.attributes.skinIndex
      const id=mesh.skeleton.bones.indexOf(o),indices=[]
      for(let i=0;i<skin.count;i++)if(skin.getX(i)===id)indices.push(i)
      return [[mesh,indices]]
    })
    for(const d of [0,.143,.34,.918,2.7,12.26]){
      v.distance=d
      pose(v)
      support.update(v,view,0,root)
      support.apply(v,root)
      root.updateMatrixWorld(true)
      for(const subset of parts){
        let low=Infinity
        for(const [mesh,indices] of subset)for(const i of indices){
          mesh.getVertexPosition(i,contact).applyMatrix4(mesh.matrixWorld)
          low=Math.min(low,contact.y-(8+(contact.z-800)*.103))
          vertices++
        }
        gap=Math.max(gap,low);sink=Math.max(sink,-low)
      }
    }
    results.push({entry,gap,sink,vertices})
    assert.ok(gap<.006&&sink<.003,JSON.stringify(results))
  }
  t.diagnostic(JSON.stringify(results))
})
