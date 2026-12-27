import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Vector3,Raycaster,PerspectiveCamera} from 'three'
import {createFootprintBlock} from '../src/city/footprint.ts'
import {CityIndex} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {Horizon} from '../src/render/horizon.ts'
import {edges,locate} from '../src/roma/sightline-kit.ts'
import {createOneCentral} from '../src/roma/one-central.ts'
import {createOneCentralDeck} from '../src/roma/one-central-deck.ts'

const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const index=new CityIndex(city),{scenery}=napePreload(index,new Map())
const all=[192179923,192179966,192179979,192180002,192179922].map(id=>scenery.buildings.find(b=>b.id===id))
const [deck,enclosed,home,homes,tower]=all
const faces=edges(deck.points),trial=new Vector3(-441.785,.753,256.093),drive=new Vector3(-612.73,4.06,307.5)
function active(root,eye=drive,night=0,rain=0){
 root.update(eye,night,rain);root.updateMatrixWorld(true)
 const meshes=[]
 root.traverseVisible(o=>{if(o.isMesh)meshes.push(o)})
 return meshes
}
function compareWalls(input){
 return input.map(({x,z,base,height,width,depth,yaw})=>[x,z,base,height,width,depth,yaw]).sort((a,b)=>a[0]-b[0]||a[1]-b[1])
}
test('The appearance override keeps the original podium, all 39 walls and no hidden shops',()=>{
 const old=createFootprintBlock(all.slice(0,4),city.roads)
 const snapshot=JSON.stringify(all),root=createOneCentralDeck(scenery.buildings)
 const central=createOneCentral(scenery.buildings)
 const claimed=new Set(central.claimed)
 const normal=all.filter(b=>!claimed.has(b.id))
 assert.deepEqual([...root.facades],[deck.id])
 const block=createFootprintBlock(normal,city.roads,drive,root.facades)
 assert.equal(JSON.stringify(all),snapshot)
 assert.ok(!claimed.has(deck.id)&&claimed.has(tower.id))
 assert.deepEqual(block.solids,old.solids)
 assert.equal(block.solids.find(b=>b.id===enclosed.id).points.length,4)
 assert.ok(!claimed.has(home.id)&&!claimed.has(homes.id))
 assert.equal(block.shops.length,0)
 assert.deepEqual(compareWalls(block.colliders),compareWalls(old.colliders))
 assert.equal(old.colliders.length,39)
 assert.deepEqual(block.solids.filter(s=>s.height===139.8).map(s=>s.base),[20.1,20.1])
 const horizon=new Horizon({buildings:all,roads:[]},undefined,claimed,root.facades)
 assert.equal(horizon.visibleBuilding(tower.id),false)
 assert.equal(horizon.visibleBuilding(home.id),true)
 for(const [x,z] of [[-445.5,255],[-620,310],[-740,333],[-1000,307],[-620,310]]){
   horizon.replace(index.select(x,z,220,220))
   const meshes=active(root,new Vector3(x,2,z))
   for(const [u,v] of [[-736,304],[-701,270],[-689,106],[-723,183]]){
     const ray=new Raycaster(new Vector3(u,55,v),new Vector3(0,-1,0))
     assert.ok(Math.abs(ray.intersectObjects(meshes,false)[0]?.point.y-20.1)<.001)
   }
 }
 horizon.dispose();central.dispose();block.dispose();old.dispose();root.dispose()
})

function probe(meshes,f,s,y){
 const [x,z]=locate(f,s,3)
 return new Raycaster(new Vector3(x,y,z),new Vector3(f.v,0,-f.u),0,5)
   .intersectObjects(meshes,false).map(r=>({depth:r.distance-3,glass:r.object.material.transparent}))
}
test('the replacement hides only generic deck faces, including at the loaded edge',()=>{
 const root=createOneCentralDeck(scenery.buildings),claimed=new Set([tower.id])
 const horizon=new Horizon({buildings:all,roads:[]},undefined,claimed,root.facades)
 const block=createFootprintBlock(all.slice(0,4),city.roads,drive,root.facades)
 try{
   assert.equal(horizon.visibleBuilding(deck.id),false,'double podium at distance')
   assert.ok(horizon.visibleBuilding(home.id))
   assert.equal(block.colliders.length,39)
   const meshes=[]
   block.updateMatrixWorld(true)
   block.traverseVisible(m=>{if(m.isMesh)meshes.push(m)})
   for(const side of [6,7,18])for(const s of [.2,.4,.6,.8]){
     const hits=probe(meshes,faces[side],s*faces[side].l,13.4)
     assert.ok(!hits.some(p=>Math.abs(p.depth)<.1),'ordinary wall still seals the glass '+[side,s])
   }
 }finally{horizon.dispose();block.dispose();root.dispose()}
})

test('the lake bridge retains the podium alongside its permanent tower',()=>{
 const root=createOneCentralDeck(scenery.buildings)
 try{
   for(const [x,z] of [[-2256.098,1174.858],[-2255.85,1179.288],[-2353,1264]]){
     assert.equal(active(root,new Vector3(x,8,z),.3,.15).length,2,'no podium near '+[x,z])
   }
 }finally{root.dispose()}
})

test('The westbound driver sees a tall stone return and real glazing, with recessed retail on the lakeside',()=>{
 const root=createOneCentralDeck(all)
 for(const eye of [trial,drive,new Vector3(-750,2,216)]){
   const meshes=active(root,eye)
   for(const [side,y] of [[6,2.5],[7,3.5],[18,2.5],[19,2.5]]){
     let masonry=0,deep=0,dual=0
     for(let x=.1;x<faces[side].l;x+=.24){
       const row=probe(meshes,faces[side],x,y)
       assert.ok(row.length,'open panel '+side+' '+x)
       if(!row[0].glass&&Math.abs(row[0].depth)<.075)masonry++
       if(row.some(p=>p.depth>.56&&!p.glass))deep++
       const a=row.find(p=>p.glass)
       if(a)assert.ok(Math.abs(a.depth+.01)<.032,'outer glass must coincide with the original wall')
       if(a&&row.some(p=>!p.glass&&p.depth-a.depth>.20))dual++
     }
     assert.ok(masonry>=3&&deep>faces[side].l&&dual>faces[side].l,JSON.stringify({side,masonry,deep,dual}))
   }
   for(const [side,y] of [[6,13.4],[7,15.2],[18,10.1],[20,8.5]]){
     const row=probe(meshes,faces[side],faces[side].l*.37,y)
     assert.ok(row.some(p=>p.glass)&&row.some(p=>!p.glass&&p.depth>.22),JSON.stringify({side,y,row}))
   }
 }
 const camera=new PerspectiveCamera(59,594/368,.055,6200)
 camera.position.copy(drive);camera.lookAt(-620.29,1.21,310.62);camera.updateMatrixWorld()
 const cast=new Raycaster(),meshes=active(root,drive)
 cast.setFromCamera({x:790/594-1,y:1-104/368},camera)
 const hits=cast.intersectObjects(meshes,false)
 assert.ok(hits[0].distance>104&&hits[0].distance<125)
 assert.ok(hits.some(h=>h.object.material.transparent))
 root.dispose()
})

test('The same survey cannot be claimed from missing, clipped, rotated or stale contours',()=>{
 for(const building of [deck,enclosed]){
   const points=building.points
   for(const bad of [{height:31},{levels:3},{base:2},{kind:'roof'},{points:points.slice(1)},
      {points:points.slice(2).concat(points.slice(0,2))},
      ...points.map((_,k)=>({points:points.map(([x,z],j)=>[x,j===k?z+.01:z])}))]){
     const copy={...building,...bad}
     const r=createOneCentralDeck([...all,copy])
     assert.equal(r.facades.size,0,'conflicting data cannot hide the shell')
     assert.equal(active(r).length,0)
     assert.equal(r.facades.has(home.id),false)
     r.dispose()
   }
 }
 const empty=createOneCentralDeck([home,homes,enclosed,tower])
 assert.equal(empty.facades.size+active(empty).length,0)
 empty.dispose()
 const root=createOneCentralDeck([...all,...all])
 assert.deepEqual([...root.facades],[deck.id])
 const moved={...homes,points:homes.points.map(([x,z])=>[x+130,z])}
 assert.equal(root.facades.has(moved.id),false)
 root.dispose()
})

test('The glazed podium stays closed at the turns, has a bounded mobile LOD and updates lamps without rebuilding',()=>{
 const root=createOneCentralDeck(all),close=new Vector3(-720,2,330)
 const cost=eye=>{
   const meshes=active(root,eye)
   return {draws:meshes.length,triangles:meshes.reduce((sum,o)=>sum+o.geometry.index.count/3,0)}
 }
 const far=cost(trial),mid=cost(drive),near=cost(close)
 assert.ok(far.draws>=1&&far.draws<=2&&far.triangles<=5000)
 assert.ok(mid.draws<=3&&mid.triangles>far.triangles&&mid.triangles<14000)
 assert.ok(near.draws<=4&&near.triangles>mid.triangles&&near.triangles<29000)
 const meshes=active(root,close),resources=new Set(),u=new Vector3(),v=new Vector3(),w=new Vector3()
 let bytes=0
 for(const m of meshes){
   const g=m.geometry,p=g.attributes.position,n=g.attributes.normal,ix=g.index.array
   assert.ok(m.material.isMeshStandardMaterial&&m.material.depthTest&&m.material.depthWrite)
   for(let i=0;i<p.count;i++){
     assert.ok(Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i))&&p.getY(i)>-.001&&p.getY(i)<20.101)
     assert.ok(Math.abs(u.fromBufferAttribute(n,i).length()-1)<.001)
   }
   for(let i=0;i<ix.length;i+=3){
     u.fromBufferAttribute(p,ix[i]);v.fromBufferAttribute(p,ix[i+1]);w.fromBufferAttribute(p,ix[i+2])
     assert.ok(v.sub(u).cross(w.sub(u)).lengthSq()>1e-12,m.name+' '+i)
   }
   for(const r of [g,m.material,...Object.values(m.material).filter(v=>v?.isTexture)]){
     if(resources.has(r))continue
     resources.add(r)
     if(r.isBufferGeometry)bytes+=r.index.array.byteLength+Object.values(r.attributes).reduce((s,a)=>s+a.array.byteLength,0)
     if(r.isTexture)bytes+=r.image.data.byteLength
   }
 }
 console.log({near,mid,far,bytes})
 assert.ok(bytes<2400000)
 for(const f of faces){
   for(const y of [1.85,5.91,8.51,14.4,20.02]){
     for(const x of [.03,f.l*.5,f.l-.03]){
       const hits=probe(meshes,f,x,y)
       assert.ok(hits.some(r=>!r.glass&&Math.abs(r.depth)<1.3),'open seam '+JSON.stringify({x,y,edge:f.x}))
     }
   }
 }
 const day=meshes.map(m=>[m.material.roughness,m.material.emissiveIntensity])
 active(root,close,1,1)
 assert.ok(meshes.some((m,i)=>m.material.roughness<day[i][0]))
 assert.ok(meshes.some((m,i)=>m.material.emissiveIntensity>day[i][1]))
 for(let j=0;j<100;j++)active(root,new Vector3(-445-j*6,3,300),j/100,1-j/100)
 assert.ok(active(root,close).every((m,i)=>m.geometry===meshes[i].geometry))
 const freed=new Map()
 for(const r of resources)r.addEventListener('dispose',()=>freed.set(r,(freed.get(r)??0)+1))
 root.dispose();root.dispose()
 assert.equal(freed.size,resources.size)
 assert.ok([...freed.values()].every(n=>n===1))
 assert.equal(active(root,close).length,0)
})

test('Corrupted residential source data cannot be reinterpreted as another supported tower',()=>{
 for(const b of [home,homes]){
   for(const points of [b.points.slice(0,2),b.points.map(([x,z],i)=>[x,i===0?z+.12:z])]){
     const input=all.map(v=>v===b?{...v,points}:v)
     const root=createOneCentralDeck(input)
     assert.equal(root.facades.size+active(root).length,0)
     assert.equal(root.facades.has(b.id),false)
     root.dispose()
   }
 }
})

test('night glass and light strips meet the unlit city shell in the same atmosphere from both directions',t=>{
 const root=createOneCentralDeck(scenery.buildings)
 t.after(()=>root.dispose())
 const witness=(distance,wet,canHandOff)=>{
   const cam=new Vector3(-675+distance,2,197)
   root.update(cam,1,wet,canHandOff)
   const meshes=[]
   root.traverseVisible(o=>{if(o.isMesh)meshes.push(o)})
   for(const {material} of meshes){
     assert.ok(material.fog,'lost atmospheric depth in '+material.name)
     assert.equal(material.color.getHex(),0xffffff,'double distance tint')
   }
   return meshes.find(o=>o.material.name==='inner')?.material.emissiveIntensity
 }
 for(const wet of [0,.48,1]){
   const near=witness(0,wet,true),half=witness(390,wet,true),dim=witness(460,wet,true)
   assert.ok(near>.84&&half>0&&near>half&&half>dim&&dim>=0)
   assert.equal(witness(480,wet,true),0)
   assert.equal(witness(519.99,wet,true),0)
   assert.equal(witness(520,wet,true),undefined)
   assert.equal(witness(480,wet,true),undefined)
   assert.equal(witness(479.9,wet,true)<.00001,true)
   assert.equal(witness(620,wet,false),0,'without a shell keep the fully fogged deck')
 }
})
