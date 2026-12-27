import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Matrix4,PerspectiveCamera,Scene,Vector3,WebGLCoordinateSystem,WebGPUCoordinateSystem} from 'three'
import {attachCrossingTags} from '../src/world/crossing-tags.ts'
import {refineMarineRoads} from '../src/world/marine-roads.ts'
import {CityIndex} from '../src/world/index.ts'
import {gradedRoads} from '../src/world/street.ts'
import {selectView} from '../src/world/district.ts'
import {StreetNetwork,testCircuit} from '../src/world/network.ts'
import {entryPoint} from '../src/world/walks.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {ContactPools} from '../src/render/ground-light.ts'
import {newMotion} from '../src/actors/locomotion.ts'
import {designs} from '../src/actors/chassis.ts'

const data=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
attachCrossingTags(data)
data.roads=refineMarineRoads(data.roads)
const index=new CityIndex(data),altitude=gradedRoads(data.roads)
const circuit=new StreetNetwork(data).routeThrough(testCircuit)
function points(mesh){
 const matrix=new Matrix4()
 return Array.from({length:mesh.count},(_,i)=>{
  mesh.getMatrixAt(i,matrix)
  return new Vector3().setFromMatrixPosition(matrix)
 })
}
function junction(t,where='sun-yat-sen'){
 const start=entryPoint(where),[x,z]=start.point
 const scene=new Scene(),pools=new ContactPools(scene),life=new StreetLife(scene,circuit)
 t.after(()=>{life.dispose();pools.dispose()})
 life.updateDistrict(selectView(index,altitude,{id:1,x,z}))
 const player={x,z,y:0,ground:0,speed:0,yaw:start.yaw}
 for(let i=0;i<411;i++)life.step(1/60,player)
 const camera=new PerspectiveCamera(59,594/368,.055,6200)
 function frame(actor,distance,system,behind=false){
  camera.coordinateSystem=system
  camera.updateProjectionMatrix()
  camera.position.set(actor.x+Math.sqrt(distance**2-1.6**2),actor.y+1.6,actor.z)
  camera.lookAt(behind?camera.position.x+10:actor.x,actor.y+.95,actor.z)
  camera.updateMatrixWorld()
  pools.begin(.8,0);life.draw(camera,6.85,.8,pools);pools.end()
  return points(pools.contact)
 }
 return {life,frame}
}
const systems=[WebGLCoordinateSystem,WebGPUCoordinateSystem]
test('Sun resident keeps stance through 29 m to the rig cutoff in both projection conventions',t=>{
 const {life,frame}=junction(t)
 const actor=life.traffic.people.find(p=>p.id===4062899193)
 assert.ok(actor)
 for(const system of systems)for(const distance of [21,28.9,29.1,35.1,73.99,74.01]){
  const stamps=frame(actor,distance,system).filter(p=>Math.hypot(p.x-actor.x,p.z-actor.z)<.54)
  const model=life.residentModel(actor.id)
  assert.equal(!!model.root.parent,distance<74)
  assert.equal(model.root.children[0].castShadow,false)
  const planted=Number(model.motion.L.planted)+Number(model.motion.R.planted)
  assert.ok(planted>=1)
  assert.equal(stamps.length,distance<74?1+planted:0,'body and stance at '+distance+' m')
 }
})
test('retained encounters stay attached, with no contact behind the camera',t=>{
 const {life,frame}=junction(t)
 const actor=life.traffic.people.find(p=>p.id===4062899193)
 life.encounters={holds:id=>actor.id===id}
 const stamps=frame(actor,21,WebGLCoordinateSystem,true)
 assert.ok(life.residentModel(actor.id).root.parent)
 assert.equal(stamps.filter(p=>Math.hypot(p.x-actor.x,p.z-actor.z)<.54).length,0)
})
for(const [kind,range] of [['car',110],['bike',82],['bus',142]]){
 test(kind+' keeps axle contact through 45 m to the vehicle cutoff',t=>{
  const {life,frame}=junction(t,kind==='bus'?'roma':'sun-yat-sen')
  const car=life.traffic.cars.find(c=>c.kind===kind&&c.y===0)
  assert.ok(car)
  const {front,rear,halfTrack}=designs[kind],c=Math.cos(car.yaw),s=Math.sin(car.yaw)
  for(const system of systems)for(const distance of [32.1,44.9,45.1,range-.01,range+.01]){
   const stamps=frame(car,distance,system)
   const model=life.root.children.find(o=>o.userData.role==='traffic-vehicle'&&o.userData.id===car.id)
   assert.equal(!!model,distance<range)
   if(model)assert.equal(model.children[0].castShadow,false)
   const check=(across,along)=>{
    const x=car.x+across*c+along*s,z=car.z-across*s+along*c
    assert.equal(stamps.some(p=>Math.hypot(p.x-x,p.z-z)<.001),distance<range,
     kind+' contact at '+distance+' m, '+across+', '+along)
   }
   check(0,(front+rear)*.5)
   for(const axle of [front,rear])for(const side of halfTrack?[-halfTrack,halfTrack]:[0])check(side,axle)
  }
 })
}

test('a saturated parked fleet leaves all active contacts and lamps intact in the fixed pools',t=>{
 const pools=new ContactPools(new Scene()),motion=newMotion()
 t.after(()=>pools.dispose())
 const contact=pools.contact.instanceMatrix,spill=pools.spill.instanceMatrix
 assert.equal(contact.count,500)
 assert.equal(spill.count,180)
 motion.L.planted=motion.R.planted=true
 motion.L.previous.set(-.15,0,0);motion.R.previous.set(.15,0,0)
 const car={x:-200,y:0,z:200,yaw:0,kind:'car'}
 pools.begin(1,1)
 for(let i=0;i<200;i++)pools.atBody({...car,x:-200-i*4,seated:false},true)
 pools.atBody({...car,x:100,seated:true},true)
 for(let i=0;i<20;i++)pools.resident(110+2*i,0,200,0,motion)
 for(let i=0;i<9;i++)pools.atBody({...car,x:160+4*i},true)
 pools.street({lamps:[],obstacles:[]},[],[],car)
 pools.end()
 const active=mesh=>points(mesh).filter(p=>p.x>0)
 assert.equal(active(pools.contact).length,5+20*3+9*5)
 assert.equal(active(pools.spill).length,2+9*2)
 assert.equal(pools.contact.count,500)
 assert.equal(pools.spill.count,180)
 pools.begin(0,0);pools.end()
 assert.equal(pools.contact.count+pools.spill.count,0)
 assert.equal(pools.contact.instanceMatrix,contact)
 assert.equal(pools.spill.instanceMatrix,spill)
})

test('the far receiver still rejects raised and tilted vehicles, then recovers on flat asphalt',t=>{
 const {life,frame}=junction(t)
 const car=life.traffic.cars.find(c=>c.kind==='car'&&c.y===0)
 const check=()=>frame(car,60,WebGPUCoordinateSystem).filter(p=>Math.hypot(p.x-car.x,p.z-car.z)<1.7).length
 assert.equal(check(),5)
 car.y=2.2
 assert.equal(check(),0)
 car.y=0
 let pitch=.09
 life.support={update(){},apply(c,root){if(c===car)root.rotation.x=pitch}}
 assert.equal(check(),0)
 pitch=0
 assert.equal(check(),5)
})

test('parked motors still flush without street furniture and cannot leak into a restarted frame',t=>{
 const pools=new ContactPools(new Scene())
 t.after(()=>pools.dispose())
 const parked={kind:'car',x:250,y:0,z:225,yaw:0,seated:false}
 pools.begin(1,0)
 pools.atBody(parked,true)
 pools.end()
 assert.equal(pools.contact.count,5)
 assert.equal(pools.spill.count,2)
 pools.begin(1,0)
 pools.atBody(parked,true)
 pools.begin(1,0)
 pools.end()
 assert.equal(pools.contact.count+pools.spill.count,0)
})
