import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Vector3} from 'three'
import {createParked} from '../src/roma/parked.ts'
import {romaParking} from '../src/roma/parked-layout.ts'
import {romaCurb} from '../src/roma/furnish-layout.ts'

const cars=romaParking(romaCurb)
const saloon=cars.find(p=>p.kind==='car')
const twin=cars.find(p=>p.kind==='car'&&p.style===saloon.style&&p.seed!==saloon.seed)
const panels=root=>{
 const meshes=[]
 root.traverse(m=>{if(m.isMesh&&!m.isInstancedMesh)meshes.push(m)})
 return meshes
}
const coat=root=>root.children.find(m=>m.name.endsWith('.coat'))
const lamps=root=>root.children.find(m=>Array.isArray(m.material)).material.slice(1)
const plate=root=>root.children.find(m=>m.isInstancedMesh)
function releases(resources){
 const counts=new Map()
 for(const item of new Set(resources)){
  counts.set(item,0)
  item.addEventListener('dispose',()=>counts.set(item,counts.get(item)+1))
 }
 return expected=>{for(const count of counts.values())assert.equal(count,expected)}
}

test('same-shape saloons reuse only the warmed geometry through repeated transfers and independent repairs',t=>{
 const fleet=createParked(cars)
 t.after(()=>fleet.dispose())
 fleet.update(new Vector3(saloon.x,1,saloon.z),.7,.6)
 const sample=fleet.driveSample(),warm=panels(sample),body=coat(sample)
 const geometry=warm.map(m=>m.geometry),retired=releases(geometry)
 assert.equal(geometry.length,12)
 assert.equal(new Set(geometry).size,geometry.length)
 const dent=body.geometry.morphAttributes.position[0],original=body.geometry.attributes.position
 const index=Array.from({length:dent.count},(_,i)=>i).find(i=>dent.getY(i)<original.getY(i)-.01)
 assert.ok(index>=0)
 const position=m=>m.getVertexPosition(index,new Vector3()).y
 const undamaged=position(body),sampleLights=lamps(sample).map(m=>m.emissiveIntensity)
 const damage=new Map([[saloon.seed,0],[twin.seed,0]])
 for(let i=0;i<16;i++){
  const car=i%2?twin:saloon,ride=fleet.take(car.seed)
  const meshes=panels(ride.root),skin=coat(ride.root)
  assert.equal(meshes.length,warm.length)
  for(const [j,mesh] of meshes.entries()){
   assert.notEqual(mesh,warm[j])
   assert.ok(mesh.geometry===geometry[j],'duplicate warmed geometry '+mesh.name+' #'+j)
  }
  assert.notEqual(skin.morphTargetInfluences,body.morphTargetInfluences)
  assert.notEqual(skin.material,body.material)
  assert.equal(skin.material.color.getHex(),car.color)
  assert.equal(ride.target.damage,damage.get(car.seed))
  assert.equal(skin.morphTargetInfluences[0],damage.get(car.seed))
  assert.notEqual(plate(ride.root).instanceMatrix,plate(sample).instanceMatrix)
  if(car===twin)assert.notDeepEqual(plate(ride.root).instanceMatrix.array,plate(sample).instanceMatrix.array)
  const lights=lamps(ride.root)
  lights.forEach((m,j)=>assert.notEqual(m,lamps(sample)[j]))
  const freed=releases([...meshes,skin.material,...lights,plate(ride.root)])
  const next=i%4<2?(i%2?.5:1):0
  ride.sync({...ride.target,damage:next,speed:-.5,signal:1,steer:.5,distance:1.23},true)
  assert.ok(Math.abs(position(skin)-(undamaged+next*(dent.getY(index)-undamaged)))<1e-6)
  assert.equal(position(body),undamaged)
  assert.deepEqual(lamps(sample).map(m=>m.emissiveIntensity),sampleLights)
  assert.ok(lights.find(m=>m.name==='left').emissiveIntensity>1)
  assert.ok(fleet.park(ride.target))
  damage.set(car.seed,next)
  retired(0);freed(1)
  ride.sync({...ride.target,damage:1-next})
  assert.equal(ride.target.damage,next)
  assert.equal(fleet.driveSample(),sample)
 }
 const active=fleet.take(saloon.seed),freed=releases(panels(active.root))
 fleet.dispose();fleet.dispose()
 retired(1);freed(1)
})

test('unprepared drives and alternate shapes release their own geometry without invalidating the sample',t=>{
 const fleet=createParked(cars)
 t.after(()=>fleet.dispose())
 const first=fleet.take(saloon.seed),cold=panels(first.root).map(m=>m.geometry),released=releases(cold)
 const warm=new Set(panels(fleet.driveSample()).map(m=>m.geometry))
 assert.ok(cold.every(g=>!warm.has(g)))
 assert.ok(fleet.park(first.target));released(1)
 const retained=releases(warm)
 for(const car of [cars.find(p=>p.kind==='car'&&p.style!==saloon.style),cars.find(p=>p.kind==='van'),cars.find(p=>p.kind==='scooter')]){
  const ride=fleet.take(car.seed),different=panels(ride.root).map(m=>m.geometry)
  assert.ok(different.length&&different.every(g=>!warm.has(g)))
  const freed=releases(different)
  assert.ok(fleet.park(ride.target))
  freed(1);retained(0)
 }
 fleet.dispose()
 retained(1);released(1)
})
