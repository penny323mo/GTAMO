import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Vector3} from 'three'
import {createParked} from '../src/roma/parked.ts'
const inspect=(root,matches)=>{
 const objects=[]
 root.traverseVisible(m=>{if(matches(m))objects.push(m)})
 return objects
}
const meshes=root=>inspect(root,m=>m.isMesh)
const tris=root=>meshes(root).reduce((total,m)=>total+m.geometry.index.count/3*(m.isInstancedMesh?m.count:1),0)
const P=new Vector3()
for(const kind of ['car','van','scooter'])for(const style of [0,1]){
 const bike=kind==='scooter',van=kind==='van'
 const vehicle={x:0,y:0,z:0,yaw:0,seed:125,kind,color:0xa0533d,style}
 test(kind+' '+style+' retains the full-detail skin, individually rolling tyres, steering and registered plate',()=>{
  const fleet=createParked([vehicle])
  try{
   fleet.update(new Vector3(0,1,2),0,0)
   const original=tris(fleet)
   const drive=fleet.take(vehicle.seed)
   const full=tris(drive.root)
   assert.ok(full>=original*.99&&full<=original*1.04,JSON.stringify([full,original]))
   const rollers=inspect(drive.root,o=>o.name==='wheel-roll')
   assert.equal(rollers.length,bike?2:4)
   const controls=drive.root.getObjectByName('driver-control')
   assert.ok(controls?.children.length)
   const ink=meshes(drive.root).find(m=>m.name.endsWith('marks'))
   assert.ok(ink?.isInstancedMesh&&ink.count>19)
   const initial=ink.instanceMatrix.array.slice()
   const stacks=meshes(drive.root).map(m=>[m,m.geometry,m.material])
   const parked=meshes(fleet).find(m=>m.material.isMeshPhysicalMaterial)
   assert.equal(parked.material.color.getHex(),vehicle.color)
   const points=rollers.map(r=>{
    const hub=r.getWorldPosition(new Vector3()),front=hub.z>0
    const radius=bike?(front?.266:.251):van?.326:.317
    const base=meshes(r)[0]
    assert.ok(Math.abs(hub.y-radius)<.001)
    assert.ok(base.geometry.index.count>1900)
    return {r,hub,front,radius,base}
   })
   assert.equal(points.filter(p=>p.front).length,rollers.length/2)
   for(const distance of [0,.3,1.415,-1.253,13.45]){
    const steer=distance===0?0:.39
    drive.sync({...vehicle,steer,distance})
    drive.root.updateMatrixWorld(true)
    assert.ok(Math.abs(bike?controls.rotation.y-steer:controls.rotation.z+steer*1.48)<1e-5)
    for(const {r,hub,front,radius,base} of points){
     const forward=r.parent.localToWorld(new Vector3(0,0,1)).sub(r.getWorldPosition(new Vector3()))
     assert.ok(Math.abs(Math.atan2(forward.x,forward.z)-(front?steer:0))<1e-6)
     // A full tread advance at the top moves forwards on +Z with no speed-dependent alias.
     const top=r.localToWorld(P.set(0,radius,0)).sub(r.getWorldPosition(new Vector3()))
     assert.ok(Math.abs(top.dot(forward)/radius-Math.sin(distance/radius))<1e-5)
     assert.ok(Math.abs(top.y/radius-Math.cos(distance/radius))<1e-5)
     if(!bike||!front)assert.ok(r.getWorldPosition(P).distanceTo(hub)<1e-5)
     const pos=base.geometry.attributes.position
     let y=Infinity
     for(let i=0;i<pos.count;i++)y=Math.min(y,P.fromBufferAttribute(pos,i).applyMatrix4(base.matrixWorld).y)
     assert.ok(Math.abs(y)<.003,'contact '+y)
    }
   }
   assert.deepEqual(ink.instanceMatrix.array,initial)
   for(const [m,g,mat] of stacks){assert.equal(m.geometry,g);assert.equal(m.material,mat)}
   console.log(kind,style,original,full,stacks.length)
  }finally{fleet.dispose()}
 })
}

test('braking, reversing, left and right indicators and night lighting affect only the active lamps',()=>{
 for(const kind of ['car','van','scooter']){
  const vehicle={x:0,y:0,z:0,yaw:0,seed:162,kind}
  const fleet=createParked([vehicle,{...vehicle,x:4,seed:208}])
  try{
   const eye=new Vector3(2,1,2)
   fleet.update(eye,0,0)
   const drive=fleet.take(vehicle.seed)
   const lightSource=meshes(drive.root).find(m=>Array.isArray(m.material))
   assert.ok(lightSource)
   const pick=key=>lightSource.material.find(m=>m.name===key)
   const front=pick('dipped'),rear=pick('tail')
   assert.ok(front&&rear&&pick('left')&&pick('right'))
   for(const group of lightSource.geometry.groups)assert.ok(group.count>0&&group.count%3===0)
   const day=front.emissiveIntensity,off=rear.emissiveIntensity
   fleet.update(eye,1,.9)
   assert.ok(front.emissiveIntensity>day+.5&&rear.emissiveIntensity>off+.15)
   const night=rear.emissiveIntensity
   drive.sync(vehicle,true)
   assert.ok(rear.emissiveIntensity>night+.9)
   drive.sync({...vehicle,signal:1})
   assert.ok(pick('left').emissiveIntensity>1&&pick('right').emissiveIntensity===0)
   drive.sync({...vehicle,signal:-1})
   assert.ok(pick('right').emissiveIntensity>1&&pick('left').emissiveIntensity===0)
   drive.sync({...vehicle,speed:-1})
   if(kind!=='scooter')assert.ok(pick('reverse').emissiveIntensity>1)
   drive.sync(vehicle,false)
   assert.equal(rear.emissiveIntensity,night)
   for(const m of fleet.children)if(m.isMesh&&m.visible&&m.material.emissive)assert.equal(m.material.emissive.getHex(),0)
   fleet.update(eye,0,0)
   assert.equal(rear.emissiveIntensity,off)
   assert.equal(front.emissiveIntensity,day)
  }finally{fleet.dispose()}
 }
})

test('headlamps illuminate the projectors, leaving the centre badge and smoky housing dark',()=>{
 for(const kind of ['car','van','scooter']){
  const fleet=createParked([{x:0,z:0,yaw:0,seed:104,kind,style:1}])
  try{
   const drive=fleet.take(104)
   const optical=meshes(drive.root).find(m=>Array.isArray(m.material))
   const geo=optical.geometry,colors=geo.attributes.color
   const n=optical.material.findIndex(m=>m.name==='dipped')
   const head=geo.groups.find(g=>g.materialIndex===n)
   assert.ok(head.count>60)
   for(let j=0;j<head.count;j++){
    const v=geo.index.array[head.start+j]
    const x=Math.abs(geo.attributes.position.getX(v))
    assert.ok(x>(kind==='scooter'?.02:.31),'badge caught in headlight group '+kind+' '+x)
    assert.ok(colors.getX(v)>.028,'smoked bezel caught in headlight group '+kind)
   }
  }finally{fleet.dispose()}
 }
})
