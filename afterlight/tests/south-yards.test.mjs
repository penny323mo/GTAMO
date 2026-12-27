import test from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {Raycaster,Texture,Vector3} from 'three'
import {CityIndex,contains} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
import {zoneB} from '../src/roma/zone-b-data.ts'
import {createSouthYards} from '../src/roma/south-yards.ts'
import {publicLot} from '../src/roma/south-layout.ts'
import {Physics} from '../src/sim/physics.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const {scenery}=napePreload(new CityIndex(city),gradedRoads(city.roads))
function make(){
 const t=new Texture();t.userData.sharedSurface=true
 const tex={color:t,normal:t,arm:t},yard=createSouthYards(scenery,{road:tex,slab:tex,walk:tex})
 return {t,yard}
}
test('five mapped parcels cover the actual before-run surface, with asphalt below road grade and no paving in water',()=>{
 const {yard}=make()
 const ground=yard.getObjectByName('Zona B · parking courts')
 assert.ok(ground?.isMesh&&ground.receiveShadow&&ground.material.map&&ground.material.normalMap)
 const ray=new Raycaster(),down=new Vector3(0,-1,0)
 yard.updateMatrixWorld(true)
 const hit=(x,z)=>{ray.set(new Vector3(x,1,z),down);return ray.intersectObject(ground,false)}
 for(const [x,z] of [[-480,423],[-516,432],[-590,470],[-636,480],[-795,514],[-900,528],[-370,336],[-581,550]]){
   const list=hit(x,z)
   assert.equal(list.length,1,[x,z].join(','))
   assert.ok(list[0].point.y>-.019&&list[0].point.y<-.014)
 }
 for(const [x,z] of [[-460,401],[-444,365],[-435,492],[24,-10],[-990,672]])assert.equal(hit(x,z).length,0)
 yard.dispose()
})
test('public coaches and curb fleet are reachable without overlaying a depot or access aisle',async()=>{
 await Physics.init()
 const {yard}=make(),sim=new Physics()
 try{
   const seeds=new Set()
   sim.replace([...yard.colliders,...yard.curb.map(p=>({x:p.x,z:p.z,yaw:p.yaw,width:p.kind==='scooter'?.645:1.794,depth:p.kind==='scooter'?1.974:4.72,height:1.4}))])
   const publicArea=zoneB.parking.find(l=>l.id===publicLot)
   assert.ok(yard.buses.some(v=>v.public)&&yard.buses.some(v=>!v.public))
   for(const b of yard.buses){
     assert.ok(yard.colliders.includes(b.solid))
     assert.equal(b.public,contains(b.x,b.z,publicArea.points))
     assert.ok(!seeds.has(b.seed));seeds.add(b.seed)
     assert.ok(!sim.isClear(b.x,b.y,b.z))
     if(!b.public)continue
     const u=1.84,v=3.74,c=Math.cos(b.yaw),s=Math.sin(b.yaw)
     assert.ok(sim.isClear(b.x+c*u+s*v,0,b.z-s*u+c*v,.4),'door '+b.seed)
   }
   assert.ok(yard.curb.some(c=>c.kind==='car')&&yard.curb.some(c=>c.kind==='scooter'))
   for(const c of yard.curb){
     assert.ok(!seeds.has(c.seed));seeds.add(c.seed)
     if(contains(c.x,c.z,publicArea.points))assert.equal(c.kind,'scooter')
   }
 }finally{sim.dispose();yard.dispose()}
})
test('the moving camera sees detailed local coaches, cheap distant fleets, persistent contact and no abandoned graphics',()=>{
 const {t,yard}=make(),objects=new Set(),releases=new Map()
 const b=yard.buses.find(b=>b.public)
 const update=(x,z)=>yard.update(new Vector3(x,2,z),.78,.7)
 const seen=()=>{let draws=0,triangles=0;yard.traverseVisible(o=>{
    if(o.isMesh){draws++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1)}
 });return {draws,triangles}}
 update(b.x,b.z)
 assert.equal(yard.visible,true)
 assert.ok(yard.getObjectByName('Zona B · coach close')?.count>0)
 assert.ok(yard.getObjectByName('Zona B · coach distance')?.count>0)
 assert.ok(yard.getObjectByName('Zona B · parked shade')?.count>0)
 for(const [x,z] of [[b.x,b.z],[-516,432],[-636,480],[-925,535],[-772,497],[-385,327]]){
   update(x,z)
   const {draws,triangles}=seen()
   assert.ok(draws>3&&draws<28&&triangles<305000,JSON.stringify({x,z,draws,triangles}))
 }
 const count=yard.buses.length,before=yard.children.length
 for(let i=0;i<5;i++){
   b.active=true;update(b.x,b.z)
   assert.equal(yard.getObjectByName('Zona B · coach close').userData.drawn.includes(b.seed),false)
   b.active=false;update(b.x,b.z)
   assert.equal(yard.getObjectByName('Zona B · coach close').userData.drawn.includes(b.seed),true)
   update(24,-10.56);assert.equal(seen().draws,0)
   assert.equal(yard.buses.length,count);assert.equal(yard.children.length,before)
 }
 yard.traverse(o=>{if(o.isMesh){objects.add(o.geometry);objects.add(o.material);if(o.isInstancedMesh)objects.add(o)}})
 for(const obj of [...objects,t])obj.addEventListener('dispose',()=>releases.set(obj,(releases.get(obj)??0)+1))
 yard.dispose();yard.dispose()
 assert.equal(releases.has(t),false)
 for(const obj of objects)assert.equal(releases.get(obj),1)
})
