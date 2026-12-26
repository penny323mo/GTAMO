import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Scene,Vector3} from 'three'
import {Sky} from '../src/render/sky.ts'
import {createParked} from '../src/roma/parked.ts'

function rig(){
 // No raster data are needed to check the actual light, sky and fog paths.
 const grad={addColorStop(){}}
 const ctx=new Proxy({createLinearGradient:()=>grad,createRadialGradient:()=>grad},{get:(o,k)=>o[k]??(()=>{})})
 const doc=globalThis.document
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 try{
  const scene=new Scene(),sky=new Sky(scene)
  const key=scene.children.find(o=>o.isDirectionalLight),dome=scene.children.find(o=>o.isMesh&&o.geometry.type==='SphereGeometry')
  const at=(hour,wet=0,x=24)=>sky.update(new Vector3(x,2,-10),new Vector3(x,1,-10),hour,wet,1/60)
  const direction=()=>key.position.clone().sub(key.target.position).normalize()
  return {scene,sky,key,dome,at,direction}
 }finally{if(doc)globalThis.document=doc;else delete globalThis.document}
}
test('clear NAPE retains two blocks, gives the skyline a gradual atmospheric falloff and lower visibility in rain',()=>{
 const {at,sky,scene}=rig()
 try{
  at(15.9)
  const through=m=>Math.exp(-((m*scene.fog.density)**2))
  assert.ok(scene.fog.isFogExp2)
  assert.ok(through(200)>.9&&through(500)>.52&&through(500)<.92&&through(1500)<.14)
  const far=through(500);at(15.9,1)
  assert.ok(through(500)<far*.55&&through(90)>.82)
 }finally{sky.dispose()}
})
test('sun moves from east to west and models more than one light level',()=>{
 const {at,direction,key,sky}=rig()
 try{
  at(8);assert.ok(direction().x>.55)
  at(15.9);const d=direction(),light=key.intensity
  assert.ok(d.x<-.62&&d.y>.34&&d.y<.68&&d.z>.05)
  at(15.9,1);assert.ok(key.intensity<light*.35)
  at(20);assert.ok(key.intensity<light*.24)
  for(let t=0;t<=24;t+=.125){at(t);assert.ok(direction().y>0&&Number.isFinite(key.intensity))}
 }finally{sky.dispose()}
})
test('stationary lighting reuses sky data, casts a stable shadow, and shows varying cloud cover at fixed altitude',()=>{
 const {at,dome,sky,key}=rig()
 try{
  at(15.9);const {color:c,position:p}=dome.geometry.attributes
  const id=c.version,v=key.target.position.clone()
  at(15.9,0,24.0001)
  assert.equal(c.version,id)
  assert.ok(key.target.position.distanceTo(v)<1e-7)
  assert.equal(dome.material.depthWrite,false)
  const reds=[]
  for(let i=0;i<c.count;i++){
   const t=p.getY(i)/dome.geometry.parameters.radius
   if(t>.16&&t<.45&&p.getX(i)>0)reds.push(c.getX(i))
  }
  assert.ok(Math.max(...reds)-Math.min(...reds)>.13)
  at(19);assert.ok(c.version>id)
 }finally{sky.dispose()}
})
test('parked cars at a walking approach distance still occlude daylight',()=>{
 const p=createParked([{kind:'car',seed:20,x:0,z:0,yaw:0}])
 try{
  p.update(new Vector3(10,1.6,0),0,0)
  let n=0
  p.traverseVisible(o=>{if(o.isMesh&&o.count>0&&o.castShadow)n++})
  assert.ok(n>=1)
 }finally{p.dispose()}
})

test('zero-alpha lamp halos leave the daylight render queue and return at dusk without reallocation',()=>{
 const {scene,sky,at}=rig()
 try{
  sky.use({lamps:[{x:24,z:-9,y:8.5},{x:19,z:-31,y:12.7}]})
  const visible=()=>{const lights=[];scene.traverseVisible(o=>{if(o.isSprite)lights.push(o)});return lights}
  at(21,.7)
  const old=visible()
  assert.equal(old.length,2)
  assert.equal(scene.children.filter(o=>o.isPointLight&&o.intensity>0).length,2)
  at(15.9)
  assert.equal(visible().length,0)
  at(22)
  assert.ok(visible().every((lamp,i)=>lamp===old[i]))
  assert.equal(visible().length,2)
  sky.use({lamps:[]});at(22)
  assert.equal(visible().length,0)
 }finally{sky.dispose()}
})
