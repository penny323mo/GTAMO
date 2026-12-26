import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Box3,Raycaster,Vector3,Matrix4} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {gradedRoads} from '../src/world/street.ts'
import {napePreload} from '../src/world/district.ts'
import {Physics} from '../src/sim/physics.ts'
import {sightlineIds} from '../src/roma/sightline.ts'
import {schoolIds} from '../src/roma/school.ts'
import {hangKeiIds} from '../src/roma/hang-kei.ts'
import {createXianDistrict,xianIds} from '../src/roma/xian-district.ts'

const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const {scenery}=napePreload(new CityIndex(city),gradedRoads(city.roads))
const golden=scenery.buildings.find(b=>b.id===192179981)
const eye=(x,z,y=1.65)=>new Vector3(x,y,z)
function fixture(t,buildings=scenery.buildings){
 const s=createXianDistrict(buildings)
 t.after(()=>s.dispose());s.update(eye(138,112),0,0);s.updateMatrixWorld(true)
 return s
}
function rays(root,origin,dir,d=1e3){
 const live=[]
 root.traverseVisible(o=>{if(o.isMesh)live.push(o)})
 return new Raycaster(new Vector3(...origin),new Vector3(...dir).normalize(),0,d).intersectObjects(live,false)
}
function budget(s){
 let groups=0,faces=0
 s.traverseVisible(o=>{if(o.isMesh){
   groups++;faces+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1)
 }})
 return {groups,faces}
}
test('Xian Xing Hai owns only the unclaimed office in the real NAPE scenery, with no fallback towers',t=>{
 assert.equal(city.meta.sha256,'6e71567d04fb55ea667bf888b5b48dd37f9074f6d6e4afcd6f952420bf8ff175')
 assert.deepEqual(xianIds,[192179981])
 assert.deepEqual([golden.zh,golden.levels,golden.height,golden.points.length],['金龍中心',23,91.4,8])
 assert.ok(![...sightlineIds,...schoolIds,...hangKeiIds,192179917,417921692].some(id=>xianIds.includes(id)))
 const initial=structuredClone(golden),s=fixture(t),once=fixture(t,[golden,golden])
 assert.deepEqual(golden,initial)
 assert.deepEqual(budget(s),budget(once))
 assert.deepEqual(once.colliders,s.colliders)
 for(const a of [[],[scenery.buildings.find(b=>b.id===192179909)],[{...golden,points:[[0,0],[0,1],[1,NaN]]}]]){
   const missing=fixture(t,a);assert.equal(missing.children.length,0);assert.equal(missing.colliders.length,0)
 }
 const b=new Box3().setFromObject(s)
 assert.ok(b.min.x>90&&b.max.x<134.7&&b.min.z>81.2&&b.max.z<150)
 assert.ok(Math.abs(b.max.y-91.4)<.05)
 assert.equal(rays(s,[24,1.67,-10.56],[1,0,0]).length,0)
 assert.equal(rays(s,[137,1.67,86],[4,.33,66],90).length,0)
 assert.equal(rays(s,[137,1.64,102],[90,8.36,18],90).length,0)
})
test('material changes survive LOD re-entry and retain a steel crown over a continuous blue curtain wall',t=>{
 const s=fixture(t),near=budget(s),materials=new Set(),geometries=new Set()
 assert.ok(near.groups<=23&&near.faces<=40000&&near.faces>7000,JSON.stringify(near))
 s.traverse(o=>{
   if(!o.isMesh)return
   assert.ok(o.material.isMeshStandardMaterial)
   assert.ok(!o.material.map||o.material.map.isDataTexture)
   materials.add(o.material);geometries.add(o.geometry)
   for(const k of ['normal','position'])assert.ok(o.geometry.attributes[k].array.every(Number.isFinite))
   if(o.isInstancedMesh){
     assert.ok(o.instanceMatrix.array.every(Number.isFinite))
     const m=new Matrix4()
     for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);assert.ok(m.determinant()>0)}
   }
 })
 const dry=[...materials].map(m=>[m.roughness,m.emissive.getHex()])
 s.update(eye(137,114),1,1)
 assert.ok([...materials].some((m,i)=>m.roughness<dry[i][0]))
 assert.ok([...materials].some((m,i)=>m.emissive.getHex()!==dry[i][1]))
 s.update(eye(-482,108),0,0)
 const far=budget(s);assert.ok(far.groups<=8&&far.faces<=3300&&far.faces>130,JSON.stringify(far))
 for(const y of [8,15,39,66,82])assert.ok(rays(s,[145,y,115],[-1,0,0],16).length)
 const skyline=Array.from({length:161},(_,i)=>rays(s,[145,89.31,92+i*.281],[-1,0,0],22).length>0)
 assert.ok(skyline.some(Boolean)&&skyline.some(q=>!q),'continuous wall or missing rooftop cage')
 s.update(eye(137,114),0,0);assert.deepEqual(budget(s),near)
 const released=new Map()
 for(const resource of [...materials,...geometries])resource.addEventListener('dispose',()=>released.set(resource,(released.get(resource)??0)+1))
 s.dispose();s.dispose();s.update(eye(118,103),0,1)
 for(const resource of [...materials,...geometries])assert.equal(released.get(resource),1)
 assert.equal(s.children.length,0);assert.equal(s.colliders.length,0)
})
test('recessed doors, open soffit and straight columns along the real pedestrian arcade',t=>{
 const s=fixture(t)
 const frontage=z=>131.28-(z-88.61)*1.11/53.73
 for(const z of [91,100,113.48,126,136.5,140]){
   const x=frontage(z)-2.13
   assert.equal(rays(s,[x,1.7,z],[0,0,-1],1.9).length,0)
   const soffit=rays(s,[x,1.7,z],[0,1,0],7)[0]?.point.y
   assert.ok(soffit>4.1&&soffit<8.2,'soffit at z='+z+' got '+soffit)
   const pavement=rays(s,[x,.45,z],[0,-1,0],.48)[0]?.point.y
   assert.ok(pavement>=-.015&&pavement<=.018)
 }
 const back=rays(s,[frontage(113.48)-1.2,1.38,113.48],[-1,0,0],7)[0]?.point.x
 assert.ok(back>124.1&&back<127.61,'the glass doors must remain recessed')
 const sills=[]
 for(let z=89;z<142;z+=.2){
   const x=frontage(z)
   const lo=rays(s,[x+.91,.75,z],[-1,0,0],1.94).length>0
   const hi=rays(s,[x+.91,4.1,z],[-1,0,0],1.94).length>0
   if(lo&&hi)sills.push(z)
 }
 assert.ok(sills.length>20&&sills.length<95,'physical pillars alternating with passages')
})
test('Rapier leaves all three streets and the column walk clear, while the office and structural piers block bodies',async t=>{
 await Physics.init()
 const s=fixture(t),physics=new Physics();t.after(()=>physics.dispose());physics.replace(s.colliders)
 for(const id of [297728952,170528197,347053234,722739511,417921691,170528195]){
   const way=[...city.roads,...city.paths].find(w=>w.id===id);assert.ok(way)
   for(let i=1;i<way.points.length;i++){
     const [x,z]=way.points[i-1],[u,v]=way.points[i],n=Math.ceil(Math.hypot(u-x,v-z)*3)
     for(let j=0;j<=n;j++)assert.ok(physics.isClear(x+(u-x)*j/n,0,z+(v-z)*j/n),String(id))
   }
 }
 for(let z=84;z<146;z+=.25){
   assert.ok(physics.isClear(132.68,0,z),'outer walk '+z)
   assert.ok(physics.isClear(131.28-(z-88.61)*1.11/53.73-2.13,0,z),'colonnade '+z)
 }
 for(const [x,z] of [[110,107],[125,113],[98,135]])assert.ok(!physics.isClear(x,0,z))
 const posts=s.colliders.filter(b=>b.width<=1.6&&b.depth<=1.6&&b.height>=5)
 assert.ok(posts.length>=6)
 for(const p of posts)assert.equal(physics.isClear(p.x,0,p.z),false)
})
test('the lobby has a glazed vestibule with depth and the outer paving uses locally generated relief',t=>{
 const s=fixture(t),maps=new Set()
 const glass=[],paved=[],overlays=[]
 s.traverse(o=>{
   if(!o.isMesh)return
   for(const name of ['map','roughnessMap','normalMap','aoMap','envMap','bumpMap']){
     const tex=o.material[name]
     if(!tex)continue
     assert.ok(tex.isDataTexture)
     maps.add(tex)
   }
   if(o.material.transparent&&o.material.opacity<.8)glass.push(o)
   if(o.material.map&&o.material.normalMap&&o.material.roughnessMap)paved.push(o)
   if(o.material.envMap?.isDataTexture)overlays.push(o)
 })
 assert.ok(glass.length&&paved.length&&overlays.length)
 const main=rays(s,[129.49,1.5,113.46],[-1,0,0],8)
 const door=main.find(h=>h.object.material.transparent)
 const rear=main.find(h=>!h.object.material.transparent&&h.point.x<125.9)
 assert.ok(door&&rear&&door.point.x-rear.point.x>1.65)
 const seen=new Map()
 for(const tex of maps)tex.addEventListener('dispose',()=>seen.set(tex,(seen.get(tex)??0)+1))
 s.dispose();s.dispose()
 for(const tex of maps)assert.equal(seen.get(tex),1)
})
test('arcade paving picks up a graded contact shadow beside real posts and an inset display sits behind the glass',t=>{
 const s=fixture(t),p=s.getObjectByName('xian:arcade:terrazzo')
 assert.ok(p?.isMesh&&p.geometry.attributes.color&&p.geometry.attributes.uv)
 const {position,color,normal}=p.geometry.attributes
 let lo=1,hi=0
 for(let i=0;i<position.count;i++){
    assert.ok(normal.getY(i)>.99)
    const v=color.getX(i)
    lo=Math.min(v,lo);hi=Math.max(v,hi)
 }
 assert.ok(hi-lo>.49)
 const at=rays(s,[129.4,1.66,117.94],[-1,0,0],5.5)
 const door=at.find(hit=>hit.object.material.transparent),sign=at.find(hit=>hit.point.x<126.49&&!hit.object.material.transparent)
 assert.ok(door&&sign&&sign.point.x>125.38&&door.point.x-sign.point.x>.25)
})
test('source orientation and start node cannot rotate the portico into the street',t=>{
 const reference=fixture(t,[golden])
 for(const points of [golden.points.toReversed(),[...golden.points.slice(4),...golden.points.slice(0,4)]]){
   const s=fixture(t,[{...golden,points}])
   assert.deepEqual(s.colliders,reference.colliders)
   assert.deepEqual(budget(s),budget(reference))
 }
 const broken=golden.points.map(()=>golden.points[0])
 assert.equal(fixture(t,[{...golden,points:broken}]).children.length,0)
})
