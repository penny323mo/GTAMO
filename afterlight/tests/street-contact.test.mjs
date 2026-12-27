import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {attachCrossingTags} from '../src/world/crossing-tags.ts'
import {refineMarineRoads} from '../src/world/marine-roads.ts'
import {CityIndex} from '../src/world/index.ts'
import {gradedRoads} from '../src/world/street.ts'
import {selectView} from '../src/world/district.ts'
import {StreetNetwork,testCircuit} from '../src/world/network.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {entryPoint} from '../src/world/walks.ts'
import {Scene,PerspectiveCamera,Vector3,Matrix4} from 'three'
import {ContactPools} from '../src/render/ground-light.ts'
import {markLevel} from '../src/render/ground-receiver.ts'
import {newMotion} from '../src/actors/locomotion.ts'
function centres(pool){
 const m=new Matrix4()
 return Array.from({length:pool.contact.count},(_,i)=>{
  pool.contact.getMatrixAt(i,m)
  return new Vector3().setFromMatrixPosition(m)
 })
}

test('Only the planted sole follows a translated and turned low-LOD pose',t=>{
 const scene=new Scene(),pool=new ContactPools(scene),m=newMotion()
 t.after(()=>pool.dispose())
 const buffer=pool.contact.instanceMatrix
 m.root.set(-445,-.024,255)
 m.L.planted=true;m.L.previous.set(-444.85,-.014,255.15)
 m.R.planted=false;m.R.previous.set(-445.15,.18,254.81)
 m.yaw=.37;m.yawOffset=.37
 pool.begin(0,0)
 pool.resident(-444.94,-.024,255,Math.PI/2,m)
 pool.end()
 const points=centres(pool)
 assert.equal(points.length,2)
 assert.ok(points[0].distanceTo(new Vector3(-444.94,markLevel(-444.94,255,-.024),255))<.001)
 assert.ok(points[1].distanceTo(new Vector3(-444.79,markLevel(-444.79,254.85,-.014),254.85))<.001)
 pool.begin(.8,.6)
 pool.resident(-444.94,-.024,255,0)
 pool.end()
 assert.equal(pool.contact.count,1)
 assert.equal(pool.spill.count,0)
 assert.equal(pool.contact.instanceMatrix,buffer)
})

test('Resident support survives the 19 m shadow cutoff and a waiting saloon has tyre contact',t=>{
 const data=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
 attachCrossingTags(data)
 data.roads=refineMarineRoads(data.roads)
 const start=entryPoint('sun-yat-sen'),[x,z]=start.point
 const view=selectView(new CityIndex(data),gradedRoads(data.roads),{id:1,x,z})
 const scene=new Scene(),pool=new ContactPools(scene),life=new StreetLife(scene,new StreetNetwork(data).routeThrough(testCircuit))
 t.after(()=>{life.dispose();pool.dispose()})
 life.updateDistrict(view)
 const p={x,z,y:0,ground:0,speed:0,yaw:start.yaw}
 for(let i=0;i<411;i++)life.step(1/60,p)
 const camera=new PerspectiveCamera(59,594/368,.055,6200)
 const actor=life.traffic.people.find(p=>p.id===4062899193)
 assert.ok(actor)
 const frame=(a,b,dx,dz)=>{
  camera.position.set(a,1.6,b);camera.lookAt(a+dx,1.1,b+dz);camera.updateMatrixWorld()
  pool.begin(.8,0);life.draw(camera,6.85,.8,pool);pool.end()
  return centres(pool)
 }
 const tracked=frame(actor.x+21,actor.z,-21,0)
 const model=life.residentModel(actor.id)
 assert.ok(model.root.parent&&!model.root.children[0].castShadow)
 const feet=tracked.filter(o=>Math.hypot(o.x-actor.x,o.z-actor.z)<.54)
 assert.ok(feet.length>=2,'missing body or stance contact at 21 m')
 assert.ok(feet.every(o=>Math.abs(o.y-markLevel(o.x,o.z,model.root.position.y))<.026))
 const car=life.traffic.cars.find(c=>c.kind==='car'&&c.y===0&&c.speed<.1&&Math.hypot(x-c.x,z-c.z)<15)
 assert.ok(car,'missing stopped saloon')
 const road=frame(car.x+9,car.z,-9,0)
 const wheels=road.filter(o=>{
  const x=o.x-car.x,z=o.z-car.z
  return Math.abs(Math.abs(x*Math.cos(car.yaw)-z*Math.sin(car.yaw))-.768)<.02&&Math.abs(Math.abs(x*Math.sin(car.yaw)+z*Math.cos(car.yaw))-1.33)<.06
 })
 assert.equal(wheels.length,4)
 assert.ok(pool.spill.count>=2)
 assert.equal(frame(9900,9900,0,1).length,0)
 life.dispose()
 assert.equal(frame(car.x+9,car.z,-9,0).length,0)
})
