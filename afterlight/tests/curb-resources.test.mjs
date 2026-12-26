import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Vector3} from 'three'
import {createParked} from '../src/roma/parked.ts'
import {romaParking} from '../src/roma/parked-layout.ts'
import {romaCurb} from '../src/roma/furnish-layout.ts'

function own(group){
 const resources=new Map()
 function watch(r){
  if(!r||resources.has(r))return
  resources.set(r,0)
  r.addEventListener('dispose',()=>resources.set(r,resources.get(r)+1))
 }
 group.traverse(m=>{
  if(!m.isMesh)return
  watch(m.geometry)
  if(m.isInstancedMesh)watch(m)
  for(const mat of Array.isArray(m.material)?m.material:[m.material]){
   watch(mat)
   for(const value of Object.values(mat))if(value?.isTexture)watch(value)
  }
 })
 return resources
}
test('repeated boarding retires only the moving buffers and keeps the 53 parked instances batched',()=>{
 const cars=romaParking(romaCurb),fleet=createParked(cars)
 const shared=own(fleet),eye=new Vector3()
 const meshes=[...fleet.children]
 let peakBytes=0,peakDraws=0,peakTri=0
 const all=[]
 for(let j=0;j<18;j++){
  const p=cars[(j*7)%cars.length]
  fleet.update(eye.set(p.x,1.7,p.z),.04,.56)
  const active=fleet.take(p.seed)
  const dynamic=own(active.root)
  all.push(dynamic)
  let bytes=0,draws=0,tris=0
  active.root.traverse(o=>{
   if(!o.isMesh)return
   const g=o.geometry
   for(const a of [o.instanceMatrix,o.instanceColor,g.index,...Object.values(g.attributes)])if(a)bytes+=a.array.byteLength
   draws+=Array.isArray(o.material)?g.groups.length:1
   tris+=g.index.count/3*(o.isInstancedMesh?o.count:1)
  })
  peakBytes=Math.max(peakBytes,bytes);peakDraws=Math.max(peakDraws,draws);peakTri=Math.max(peakTri,tris)
  for(let i=0;i<32;i++){
   active.sync({...active.target,steer:Math.sin(i)*.45,distance:i*.062},i>26)
   fleet.update(eye,i/31,1-i/31)
  }
  if(j<17){
   assert.ok(fleet.park(active.target))
   for(const [resource,count] of dynamic)assert.equal(count,shared.has(resource)?0:1)
   assert.equal(fleet.children.length,meshes.length)
   meshes.forEach((m,i)=>assert.equal(fleet.children[i],m))
   for(const n of shared.values())assert.equal(n,0)
   assert.equal(fleet.colliders.filter(c=>c.height>0).length,53)
  }
 }
 assert.ok(peakBytes<2100000&&peakDraws<=18&&peakTri<44000,JSON.stringify({peakBytes,peakDraws,peakTri}))
 console.log({peakBytes,peakDraws,peakTri})
 const released=fleet.active
 fleet.dispose();fleet.dispose()
 released.sync({...released.target,x:900})
 assert.notEqual(released.root.position.x,900);assert.equal(fleet.active,undefined)
 for(const resources of [shared,...all])for(const n of resources.values())assert.equal(n,1)
})
