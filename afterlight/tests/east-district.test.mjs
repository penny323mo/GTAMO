import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Vector3,Raycaster,Box3} from 'three'
import {Physics} from '../src/sim/physics.ts'
import {createEastDistrict,eastIds} from '../src/roma/east-district.ts'
import {sightlineIds} from '../src/roma/sightline.ts'
import {hangKeiIds} from '../src/roma/hang-kei.ts'
const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const byId=id=>city.buildings.find(b=>b.id===id)
const scene=t=>{const root=createEastDistrict(city.buildings);t.after(()=>root.dispose());root.updateMatrixWorld(true);return root}
function budget(root){
 let draws=0,faces=0
 root.traverseVisible(o=>{if(o.isMesh){draws++;faces+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1)}})
 return {draws,faces}
}
function bounds(o){const b=new Box3().setFromObject(o);assert.ok(!b.isEmpty());return b}
function ray(root,origin,direction,distance=1e3){
 const r=new Raycaster(new Vector3(...origin),new Vector3(...direction).normalize(),0,distance)
 const live=[];root.traverseVisible(o=>{if(o.isMesh)live.push(o)})
 return r.intersectObjects(live,false)
}
test('one owner, same city snapshot, and no duplicated handover hall or Hang Kei',t=>{
 assert.equal(city.meta.sha256,'6e71567d04fb55ea667bf888b5b48dd37f9074f6d6e4afcd6f952420bf8ff175')
 assert.equal(byId(192179917).zh,'澳門文化中心')
 assert.ok(eastIds.includes(192179917))
 assert.ok(!eastIds.some(n=>sightlineIds.includes(n)||hangKeiIds.includes(n)))
 const s=scene(t),again=createEastDistrict([byId(192179917),byId(192179917),byId(328757037)])
 t.after(()=>again.dispose())
 assert.deepEqual(budget(s),budget(again))
 const empty=createEastDistrict([{id:192179917,points:[[0,NaN],[1,0],[2,2]]}]);t.after(()=>empty.dispose())
 assert.deepEqual([empty.children.length,empty.colliders.length],[0,0])
 const a=bounds(s.getObjectByName('east:mam')),b=bounds(s.getObjectByName('east:ccm'))
 assert.ok(a.min.z>87&&a.max.z>=213&&a.min.x>157&&a.max.x<195)
 assert.ok(b.min.z>76&&b.max.z>=213&&b.min.x>203&&b.max.x<312)
 assert.equal(ray(s,[123.41,1.65,0],[1,0,0]).length,0)
})
test('the omitted OSM art museum, the foyer, soffit and curved fly roof survive a 500 metre view',t=>{
 const s=scene(t)
 s.update(new Vector3(-372,1.65,0),0,0)
 const far=budget(s)
 assert.ok(far.draws<=10&&far.faces>140&&far.faces<=5000,JSON.stringify(far))
 assert.ok(ray(s,[135,12,105],[1,0,0],40).length)
 assert.ok(ray(s,[200,6,170],[1,0,0],27).length)
 const top=(x,z)=>ray(s,[x,60,z],[0,-1,0])[0]?.point.y
 assert.ok(top(178,110)>20&&top(178,175)>19)
 assert.ok(top(253,103)>top(253,152)+2.5)
 assert.ok(top(253,207)>top(253,152)+2.5)
 s.update(new Vector3(204,2,151),0,0)
 const near=budget(s)
 assert.ok(near.faces>far.faces*2&&near.draws<=35&&near.faces<=60000,JSON.stringify(near))
 assert.equal(ray(s,[159.72,1.6,153.11],[1,0,0],29.7).length,0)
 assert.ok(ray(s,[159.72,1.6,153.11],[0,1,0],12).length)
 s.update(new Vector3(-372,1.65,0),.92,.85)
 assert.deepEqual(budget(s),far)
})
test('valid surfaces, actual thickness, weather, stable release and no vendor textures',t=>{
 const s=scene(t),mats=new Set(),geo=new Set()
 s.update(new Vector3(192,1,140),0,0)
 s.traverse(o=>{
  if(!o.isMesh)return
  assert.ok(o.material.isMeshStandardMaterial&&!o.material.map)
  assert.ok(!o.geometry.boundingSphere||o.geometry.boundingSphere.radius>0)
  for(const a of ['position','normal','color'])assert.ok(o.geometry.attributes[a].array.every(Number.isFinite))
  const n=o.geometry.attributes.normal
  for(let i=0;i<n.count;i++)assert.ok(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<.0001)
  mats.add(o.material);geo.add(o.geometry)
 })
 const rough=[...mats].map(m=>m.roughness),glow=[...mats].map(m=>m.emissive.getHex())
 s.update(new Vector3(192,1,140),1,1)
 assert.ok([...mats].some((m,i)=>m.roughness<rough[i]))
 assert.ok([...mats].some((m,i)=>m.emissive.getHex()!==glow[i]))
 const released=new Map()
 for(const r of [...mats,...geo])r.addEventListener('dispose',()=>released.set(r,(released.get(r)??0)+1))
 s.dispose();s.dispose();s.update(new Vector3(),1,1)
 assert.equal(s.children.length,0);assert.equal(s.colliders.length,0)
 for(const r of [...mats,...geo])assert.equal(released.get(r),1)
})
test('actual Rapier capsule fits Rua de Roma, the museum passage, the covered link and arterial roads',async t=>{
 await Physics.init()
 const s=scene(t),p=new Physics()
 t.after(()=>p.dispose());p.replace(s.colliders)
 for(const id of [170528195,297728952,722739505,170528197,347053154,722739507,673661069,1029642990,
   722739511,1029642991,1029642992,673661072,673661073,770372404,722739506,347053165,417921688,417921687,
   1133861446,1029642988,760213535,347053234]){
  const way=[...city.roads,...city.paths].find(w=>w.id===id);assert.ok(way)
  for(let i=1;i<way.points.length;i++){
    const [a,b]=way.points[i-1],[x,z]=way.points[i],n=Math.ceil(Math.hypot(x-a,z-b)*2)
    for(let j=0;j<=n;j++)assert.ok(p.isClear(a+(x-a)*j/n,0,b+(z-b)*j/n),id+' at '+i+' / '+j)
  }
 }
 for(const [x,z] of [[178,108],[177,168],[253,130],[254,182]])assert.ok(!p.isClear(x,0,z))
 const strip=bounds(s.getObjectByName('east:return'))
 assert.ok(strip.min.x>=132.84&&strip.max.x<=134.12&&strip.max.z<=-17.19)
})
test('minified stone detail is locally generated, shared across sites and released exactly once',t=>{
 const s=scene(t),maps=new Set()
 s.traverse(o=>{
  if(!o.isMesh||!o.name.endsWith(':stone'))return
  const m=o.material
  assert.ok(m.bumpMap?.isDataTexture&&m.bumpMap.generateMipmaps)
  assert.equal(m.aoMap,m.bumpMap)
  assert.equal(m.roughnessMap,m.bumpMap)
  const uv=o.geometry.attributes.uv
  assert.ok(uv.count===o.geometry.attributes.position.count&&uv.array.every(Number.isFinite))
  maps.add(m.bumpMap)
 })
 assert.equal(maps.size,1)
 const [map]=maps
 assert.ok(map.image.width>=128&&map.image.width<=512&&new Set(map.image.data).size>=30)
 let calls=0;map.addEventListener('dispose',()=>calls++)
 s.dispose();s.dispose();assert.equal(calls,1)
})
test('gallery planting is batched, its screen clears both public paths and is absent in the far pass',async t=>{
 await Physics.init()
 const s=scene(t),p=new Physics();t.after(()=>p.dispose());p.replace(s.colliders)
 s.update(new Vector3(142,2,129),0,0)
 const leaf=s.getObjectByName('east:gallery-leaf')
 assert.ok(leaf?.isInstancedMesh&&leaf.count>=5&&leaf.material.alphaTest>.3)
 assert.ok(leaf.visible)
 for(const z of [100,126,150,166,190,211])assert.ok(p.isClear(159.8,0,z))
 for(let z=150.7;z<=155.4;z+=.2)assert.ok(p.isClear(156.86,0,z))
 s.update(new Vector3(-360,2,143),0,0);assert.ok(!leaf.visible)
})
test('the real Xian Xing Hai viewpoints see the museum before the theatre and never lose pavement to a park polygon',t=>{
 const s=scene(t)
 for(const [x,y,z,tx,ty,tz] of [[137,1.67,86,141,2,152],[137,1.64,102,227,10,120]]){
   s.update(new Vector3(x,y,z),0,0)
   const hit=ray(s,[x,y,z],[tx-x,ty-y,tz-z],90)[0]
   if(z===86){
     assert.equal(hit,undefined)
     const side=ray(s.getObjectByName('east:mam'),[x,y,z],[.67,.21,1],88)[0]
     assert.ok(side?.point.x<169)
   }else assert.ok(hit?.object.name.startsWith('east:mam:'),hit?.object.name)
 }
 const land=city.parks.find(p=>p.id===1012327622);assert.ok(land)
 for(const [x,z] of [[166,153.11],[178,153.11],[155,153],[160.2,115],[164,118],[187.3,153.11],[212,162]]){
   const h=ray(s,[x,.46,z],[0,-1,0],.53)[0]?.point.y
   assert.ok(h>-.014&&h<=.014,'walkable paving at '+x+','+z+' got '+h)
 }
 for(const [x,z] of [[144,112],[146,178],[152.95,171]]){
   const surface=ray(s,[x,.42,z],[0,-1,0],.455)[0]
   assert.equal(surface,undefined,'do not pave over mapped grass or service access')
 }
})
test('the Hang Kei and theatre level-of-detail overlap stays in the same near ceiling',t=>{
 const s=scene(t)
 for(const x of [140,152,170,181,196])for(const z of [35,45,51,56]){
   s.update(new Vector3(x,1.65,z),0,0)
   const eye=budget(s)
   assert.ok(eye.draws<=35&&eye.faces<=60000,JSON.stringify({x,z,...eye}))
 }
})
test('the two grass islands stay distinct and gallery poles keep the footway and emergency accesses open',async t=>{
 await Physics.init()
 const s=scene(t),p=new Physics();t.after(()=>p.dispose());p.replace(s.colliders)
 s.update(new Vector3(137,1.64,102),0,0)
 for(const id of [805212877,805212878]){
   const ring=city.parks.find(p=>p.id===id).points
   for(let i=0;i<ring.length;i++){
     const [x,z]=ring[i],[u,v]=ring[(i+1)%ring.length]
     assert.ok(ray(s,[(x+u)/2,.23,(z+v)/2],[0,-1,0],.225).length,id+' segment '+i)
   }
 }
 for(const z of [119.4,125.8,132.2,173.2,179.6,186,192.4,198.8]){
   assert.ok(ray(s,[160,8,z],[1,0,0],3.5).length,'mast at '+z)
   assert.ok(!p.isClear(162.45,0,z))
   assert.ok(p.isClear(159.81,0,z))
 }
 for(const [x,z] of [[149.09,117.06],[166.11,93.46],[159.72,153.11]])assert.ok(p.isClear(x,0,z))
})
