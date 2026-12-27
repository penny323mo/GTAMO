import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Box3,Raycaster,Texture,Vector3} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {gradedRoads,makeKernel} from '../src/world/street.ts'
import {napePreload} from '../src/world/district.ts'
import {Waterfront} from '../src/render/zone.ts'
import {createFootprintBlock} from '../src/city/footprint.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const {scenery}=napePreload(new CityIndex(city),gradedRoads(city.roads))
const ids=[823044815,826813135,826813136,826813158,572077913,572077915]
const parcels=ids.map(id=>scenery.buildings.find(b=>b.id===id))
const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
const eye=new Vector3(-841.97,1.68,-363.38)
const all=(model,camera=eye)=>{
 model.update(camera,1,.4)
 model.updateMatrixWorld(true)
 const visible=[]
 model.traverseVisible(m=>{if(m.isMesh)visible.push(m)})
 return visible
}
test('the six low forecourt roofs do not become apartments at either side of a stream swap',t=>{
 const tex=new Texture();tex.userData.sharedSurface=true
 const mat={color:tex,arm:tex,normal:tex}
 const cityRoot=new Waterfront(scenery,kernel,{road:mat,walk:mat,slab:mat})
 const generic=createFootprintBlock(parcels.filter(b=>!cityRoot.claimed.has(b.id)),city.roads,eye)
 t.after(()=>{generic.dispose();cityRoot.dispose();tex.dispose()})
 assert.ok(parcels.every(b=>b.heightSource==='unknown'))
 assert.deepEqual(generic.solids.filter(b=>b.height>5).map(s=>[s.id,s.height]),[])
 for(const id of ids){
   assert.ok(cityRoot.claimed.has(id))
   assert.ok(!cityRoot.horizon.visibleBuilding(id))
 }
 const mesh=all(cityRoot.covers)
 const box=new Box3().setFromObject(cityRoot.covers)
 assert.ok(box.max.y<=4.6&&box.max.y>3)
 for(const [x,z] of [[-844.57,-451.13],[-862.16,-397.43],[-860.2,-394.1],[-765,-459.5],[-801.1,-298.83],[-833.2,-343.47]]){
   const top=new Raycaster(new Vector3(x,6,z),new Vector3(0,-1,0),0,6).intersectObjects(mesh,false)[0]
   assert.ok(top&&top.point.y>2.34&&top.point.y<=4.6,'missing pitched glass at '+[x,z])
 }
})
test('a shifted roof or new measured height is returned intact to the ordinary map renderer',async t=>{
 const {createLargoCovers}=await import('../src/roma/largo-covers.ts')
 for(const id of ids){
   const items=structuredClone(parcels),p=items.find(b=>b.id===id)
   if(id%2)p.points[0][1]+=.48
   else p.height=6
   const root=createLargoCovers({...scenery,buildings:items})
   assert.ok(!root.claimed.has(id))
   assert.ok([...root.claimed].every(n=>ids.includes(n)))
   root.dispose()
 }
 const g=createLargoCovers(scenery)
 t.after(()=>g.dispose())
 const draws=all(g),submitted=draws.reduce((n,m)=>n+m.geometry.index.count/3,0)
 console.log('canopies',draws.length,submitted)
 assert.ok(3<=draws.length&&draws.length<=5&&submitted>1100&&submitted<15500)
 const {material}=draws.find(m=>m.material.transparent)
 const dry=material.roughness
 g.update(eye,1,1)
 assert.ok(material.roughness<dry)
 assert.ok(draws.every(m=>m.material.fog&&m.material.depthTest))
 const distant=all(g,new Vector3(790,1.8,400))
 assert.ok(distant.length<=2&&distant.reduce((n,m)=>n+m.geometry.index.count/3,0)<3300)
 assert.equal(all(g).length,draws.length)
 const owned=new Set(draws.flatMap(m=>[m.geometry,m.material]))
 let n=0
 for(const m of owned)m.addEventListener('dispose',()=>n++)
 g.dispose();g.dispose()
 assert.equal(n,owned.size)
})
test('the two opposed walkway mouths stay open, including the bend at Avenida de Lisboa',async t=>{
 const {createLargoCovers}=await import('../src/roma/largo-covers.ts')
 const g=createLargoCovers(scenery),m=all(g)
 t.after(()=>g.dispose())
 let samples=0
 for(const way of [...city.roads,...city.paths]){
   if(![192182433,297728773,826813139,826813140,826813141,823044814,823044813,823044816,792954598].includes(way.id))continue
   const free=way.kind==='footway'?.42:way.width/2+.12
   for(let j=1;j<way.points.length;j++){
     const [x,z]=way.points[j-1],[u,v]=way.points[j]
     const n=Math.ceil(Math.hypot(x-u,z-v)/.14)
     for(let k=0;k<=n;k++){
       const a=x+(u-x)*k/n,b=z+(v-z)*k/n
       for(const o of g.colliders){
          const c=Math.cos(o.yaw),s=Math.sin(o.yaw)
          const dx=Math.max(0,Math.abs(c*(a-o.x)-s*(b-o.z))-o.width/2)
          const dz=Math.max(0,Math.abs(s*(a-o.x)+c*(b-o.z))-o.depth/2)
          assert.ok(Math.hypot(dx,dz)>free,'blocked '+[way.id,a,b])
       }
       if(k%5===0){
         assert.ok(!new Raycaster(new Vector3(a,.21,b),new Vector3(0,1,0),0,way.kind==='footway'?1.94:4.89).intersectObjects(m,false).length,'low roof '+[way.id,a,b])
       }
       samples++
     }
   }
 }
 console.log('clear ground',samples)
 assert.ok(samples>2000)
})
