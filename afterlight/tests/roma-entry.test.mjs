import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Texture,Vector3} from 'three'
import {Zone} from '../src/render/zone.ts'
import {practiceRail} from '../src/render/avenue.ts'
import {CityIndex} from '../src/world/index.ts'
import {makeKernel,gradedRoads} from '../src/world/street.ts'
import {Physics} from '../src/sim/physics.ts'
import {Walker} from '../src/sim/walk.ts'
const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const index=new CityIndex(city),altitude=gradedRoads(city.roads)
const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
const textures=Array.from({length:9},()=>new Texture())
let disposed=0
for(const t of textures){
 t.userData.sharedSurface=true
 t.addEventListener('dispose',()=>disposed++)
}
const [road,slab,walk]=[0,3,6].map(i=>({color:textures[i],normal:textures[i+1],arm:textures[i+2]}))
function view(x,z){return {event:'view',id:1,x,z,altitude,district:index.select(x,z,220)}}
function create(v,street=true){return new Zone(v,kernel,{road,slab,walk},street)}
test('street entrance owns the two facades once, parked vehicles, lighting and unobstructed north footpath across a district swap',async()=>{
 await Physics.init()
 const physics=new Physics()
 let live
 const player=new Walker(physics,24,-10.56)
 player.place(24,-10.56,.105)
 const visited=[]
 try{
  for(const x of [24,106.1]){
   const v=view(x,-10.56),before=JSON.stringify(v.district)
   const z=create(v)
   live?.dispose();live=z
   assert.ok(z.roma,'a named Rua de Roma section is missing from the actual streamed district')
   assert.equal(JSON.stringify(v.district),before)
   assert.equal(z.street.obstacles.includes(practiceRail),false)
   assert.ok(z.roma.furnish.lamps.length>0&&z.roma.furnish.lamps.every(l=>z.street.lamps.includes(l)))
   assert.equal(z.roma.parked.colliders.length,53)
   assert.equal(z.getObjectsByProperty('name','roma:road').length,1)
   assert.deepEqual(z.roma.ground.children.map(mesh=>mesh.name),['roma:road:asphalt','roma:road:paving','roma:road:stone'])
   assert.ok(z.roma.ground.children.every(m=>m.receiveShadow))
   const localMap=z.roma.ground.children[1].material.map
   let freed=0
   localMap.addEventListener('dispose',()=>freed++)
   z.assertReleased=()=>assert.equal(freed,1)
   assert.ok(z.roma.school.colliders.length&&z.roma.hangKei.colliders.length)
   assert.equal(z.roma.ordinary.some(b=>z.roma.claimed.has(b.id)),false)
   assert.equal(z.roma.ordinary.length+v.district.buildings.filter(b=>z.roma.claimed.has(b.id)).length,v.district.buildings.length)
   physics.replace(z.obstacles)
   z.update(new Vector3(x,1.8,-10),.55,.85)
   const end=x===24?106.1:126
   for(let f=0;f<1060&&player.x<end;f++)player.step({yaw:Math.PI/2,forward:1,run:true},1/60)
   assert.ok(player.x>=end&&Math.abs(player.z+10.56)<.005,'path obstructed at '+player.x+','+player.z)
   visited.push(z)
  }
 }finally{live?.dispose();physics.dispose()}
 for(const zone of visited)zone.assertReleased()
 assert.equal(disposed,0)
 assert.ok(visited.every(z=>!z.children.length))
})
test('lab keeps original props and a distant streamed view never allocates a Roma scene',()=>{
 const lab=create(view(24,-5.65),false),away=create(view(1000,250))
 try{
  assert.ok(!lab.roma&&!away.roma)
  assert.ok(lab.street.obstacles.some(c=>c.vault&&Math.abs(c.x-practiceRail.x)<.01))
 }finally{lab.dispose();away.dispose()}
})
