import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Raycaster,Vector3} from 'three'
import {gradedRoads,makeKernel,ribbonData} from '../src/world/street.ts'
import {CityIndex,contains} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {Physics} from '../src/sim/physics.ts'
import {createAmizadeFuel} from '../src/roma/amizade-fuel.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const {scenery:data}=napePreload(new CityIndex(city),gradedRoads(city.roads))
const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
const supplement=JSON.parse(readFileSync('public/GEODATA.txt','utf8').split('--- ODbL supplement / JSON ---\n')[1])
const footprint=[[-415.2,-316.08],[-398.22,-316.37],[-397.89,-301.12],[-414.87,-300.83]]
const near=new Vector3(-420.09,1.7,-293)
const bulbs='Amizade · canopy lamps',eave='Amizade · service canopy'
const frame='Amizade · filling island',housing='Amizade · service bays'
function fixture(t){
 const g=createAmizadeFuel(data,kernel)
 t.after(()=>g.dispose())
 g.update(near,0,0);g.updateMatrixWorld(true)
 return g
}
function draw(g){
 const visible=[]
 g.traverseVisible(m=>{if(m.isMesh)visible.push(m)})
 return visible
}
const ray=(g,x,y,z,dx,dy,dz)=>new Raycaster(new Vector3(x,y,z),new Vector3(dx,dy,dz).normalize(),0,55)
 .intersectObjects(draw(g),false)
const roads=data.roads.filter(r=>[377732399,819061603].includes(r.id))
function strip(r){
 const a=ribbonData(kernel,r,data.altitude,-r.width/2,r.width/2),v=[]
 for(let i=7;i<a.length;i+=7)v.push([[a[i-7],a[i-5]],[a[i-4],a[i-2]],[a[i+3],a[i+5]],[a[i],a[i+2]]])
 return v
}

test('the fuel parcel retains separate source identity and retires if the roads or adjoining plots change',t=>{
 const f=supplement.amizadeFuel?.[572077909]
 assert.deepEqual(f?.points,footprint)
 assert.equal(f.closed,true);assert.equal(f.partial,false)
 assert.equal(f.version,6);assert.equal(f.tags.amenity,'fuel');assert.equal(f.tags.height,'6.4')
 assert.deepEqual(f.nodes,[5496661689,5496661690,5496661691,5496661692,5496661689])
 assert.equal(f.ll.length,5);assert.deepEqual(f.ll.at(-1),f.ll[0])
 assert.ok(!data.buildings.some(b=>b.id===572077909))
 const g=fixture(t)
 assert.ok(draw(g).length>0&&g.colliders.length>0)
 const arm=roads.find(r=>r.id===819061603),back=roads.find(r=>r.id===377732399)
 const across=[[-430,-307],[-389,-307]],west=data.buildings.find(b=>b.id===205784482)
 const swap=(r,patch)=>({...data,roads:data.roads.map(v=>r===v?{...v,...patch}:v)})
 const newPath={...arm,points:across,nodes:[-1,-2],width:1.6,id:-1}
 for(const d of [{...data,ground:undefined},{...data,roads:[...data.roads,arm]},swap(arm,{width:arm.width+.05}),
  swap(arm,{oneway:false}),swap(back,{points:back.points.map(([x,z])=>[x,z+.01])}),
  {...data,roads:data.roads.filter(r=>r!==back)},{...data,altitude:new Map(data.altitude).set(arm.nodes[1],1)},
  {...data,buildings:data.buildings.filter(b=>b!==west)},{...data,roads:[...data.roads,newPath]},
  {...data,ground:{...data.ground,paths:[...data.ground.paths,newPath]}},
  {...data,ground:{...data.ground,parks:[...data.ground.parks,{id:-1,points:footprint}]}},
  {...data,buildings:[...data.buildings,{...west,points:footprint,id:572077909}]}]){
   const old=createAmizadeFuel(d,kernel)
   old.update(near,1,1)
   assert.deepEqual(old.children,[]);assert.deepEqual(old.colliders,[]);assert.equal(old.sourceParcel,undefined)
   old.dispose()
 }
})

test('a cantilevered roof, three pumps, separate rear rooms and both open aisles are genuine 3D surfaces',t=>{
 const g=fixture(t)
 const canopy=g.getObjectByName(eave)
 assert.ok(canopy.isMesh)
 const top=ray(g,-406.54,9,-306,0,-1,0)[0]
 assert.ok(top&&Math.abs(top.point.y-6.4)<.015)
 for(const x of [-412,-406.54,-401]){
   const under=ray(g,x,1.7,-306,0,1,0)[0]
   assert.ok(under?.point.y>=4.84&&under.point.y<5.49)
 }
 for(const x of [-409.11,-406.56,-404.01]){
   const p=ray(g,x,1.45,-304,0,0,-1)[0]
   assert.ok(p?.point.z< -308.65&&p.point.z> -309.7,'dispenser '+x)
 }
 for(const x of [-412,-400.6])assert.ok(ray(g,x,1.6,-311,0,0,-1)[0]?.point.z< -313.14)
 for(const z of [-306.45,-311.81]){
   assert.ok(!ray(g,-418,1.7,z,1,0,0).length)
   assert.ok(!ray(g,-396,1.7,z,-1,0,0).length)
 }
 const lenses=g.getObjectByName(bulbs)
 assert.ok(lenses?.isMesh&&lenses.geometry.index.count>120)
 for(const label of [frame,housing])assert.ok(g.getObjectByName(label)?.isMesh)
 const palette=canopy.geometry.attributes.color
 let red=0,white=0
 for(let i=0;i<palette.count;i++){
   if(palette.getX(i)>.37&&palette.getY(i)<.1&&palette.getZ(i)<.15)red++
   if(palette.getY(i)>.54&&palette.getZ(i)>.42)white++
 }
 assert.ok(red>12&&white>40)
})

test('all vertices and collisions are contained, set back from both WASM ribbons and both existing street fixtures',t=>{
 const g=fixture(t),cells=roads.flatMap(strip)
 assert.equal(cells.length,5)
 const street=[[-410.101,-303.608],[-402.302,-303.83]]
 const check=(x,z)=>{
  assert.ok(contains(x,z,footprint),'outside parcel '+[x,z])
  assert.ok(cells.every(c=>!contains(x,z,c)),'road overlap '+[x,z])
  for(const [u,v] of street)assert.ok(Math.hypot(x-u,z-v)>.41,'lamp or sign '+[x,z])
 }
 let n=0
 const a=new Vector3(),b=new Vector3(),c=new Vector3()
 for(const m of draw(g)){
   const {index,attributes:{position:p,normal:norm}}=m.geometry
   for(let i=0;i<p.count;i++){
     a.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld)
     check(a.x,a.z)
     assert.ok(a.y>=-.02&&a.y<=6.401)
     assert.ok(Math.abs(b.fromBufferAttribute(norm,i).length()-1)<.003)
   }
   for(let i=0;i<index.count;i+=3){
     a.fromBufferAttribute(p,index.getX(i));b.fromBufferAttribute(p,index.getX(i+1));c.fromBufferAttribute(p,index.getX(i+2))
     assert.ok(b.sub(a).cross(c.sub(a)).length()>1e-7,'collapsed '+m.name)
     n++
   }
 }
 for(const o of g.colliders)for(const i of [-1,0,1])for(const j of [-1,0,1]){
   const u=i*o.width/2,v=j*o.depth/2
   check(o.x+u*Math.cos(o.yaw)+v*Math.sin(o.yaw),o.z-u*Math.sin(o.yaw)+v*Math.cos(o.yaw))
 }
 assert.ok(n>1200&&n<20000)
 console.log('Fuel triangles and colliders',n,g.colliders.length)
})

test('Rapier lets pedestrians and cars pass on both sides, not through dispensers, roof, shop or street fixtures',async t=>{
 await Physics.init()
 const g=fixture(t),world=new Physics()
 t.after(()=>world.dispose())
 world.sizePerson(1.98,.393)
 const poles=[[-410.101,-303.608,.235,6.24],[-402.302,-303.83,.296,3.21]]
 world.replace([...g.colliders,...poles.map(([x,z,w,height])=>({x,z,height,width:w,depth:w,yaw:0}))])
 let clear=0,sweeps=0
 for(const z of [-306.45,-311.81]){
   for(let i=0;i<=480;i++){
     const x=-418+i*.05
     assert.ok(world.isClear(x,0,z,.41));clear++
   }
   for(const dir of [-1,1]){
     const delta={x:dir*23,y:0,z:0},start={x:dir>0?-418:-395,y:0,z}
     const move=world.move(start,delta,undefined,{width:1.94,length:4.7,yaw:dir*Math.PI/2,roof:2.05})
     assert.ok(Math.abs(move.x-delta.x)<.008&&Math.abs(move.z)<.008,'blocked car '+[z,dir,move.x,move.z]);sweeps++
   }
 }
 for(const [x,z] of [[-409.11,-309.29],[-406.56,-309.29],[-404.01,-309.29],[-412,-314.4],[-400.6,-314.5]]){
   assert.ok(!world.isClear(x,0,z))
 }
 for(const r of roads)for(const [a,b,c,d] of strip(r)){
   const n=Math.ceil(Math.hypot(a[0]-d[0],a[1]-d[1])/.1)
   for(let i=0;i<=n;i++)for(const [p,q] of [[a,d],[b,c]]){
    const x=p[0]+i/n*(q[0]-p[0]),z=p[1]+i/n*(q[1]-p[1])
    assert.ok(world.isClear(x,0,z,.41),r.id+' edge '+[x,z]);clear++
   }
 }
 const hit=world.sight({x:-406.54,y:1.7,z:-306},{x:-406.54,y:9,z:-306})
 assert.ok(hit>3.1&&hit<3.8)
 console.log('Fuel clear samples and sweeps',clear,sweeps)
})

test('wet canopy and night lamps return to their dry values, with no loss of skyline or leaked resources',t=>{
 const g=fixture(t),seen=new Map(),labels=[]
 for(const m of draw(g))for(const a of [m.material,m.geometry]){
   seen.set(a,0);a.addEventListener('dispose',()=>seen.set(a,seen.get(a)+1))
 }
 const roof=g.getObjectByName(eave),light=g.getObjectByName(bulbs).material
 const dry=roof.material.roughness
 const read=()=>draw(g).reduce(([d,v],m)=>[d+1,v+m.geometry.index.count/3],[0,0])
 const a=read()
 assert.ok(a[0]<=6&&a[1]<20000)
 g.update(near,1,1)
 assert.ok(roof.material.roughness<dry&&light.emissiveIntensity>1)
 for(let i=0;i<32;i++){
  g.update(new Vector3(-551,1.8,-310),0,.5)
  const b=read()
  assert.ok(b[1]<a[1]&&b[0]<=5)
  g.update(new Vector3(-904,1.8,-317),0,0)
  const c=read()
  assert.ok(c[0]<=3&&c[1]>150&&c[1]<b[1]&&draw(g).includes(roof))
  assert.ok(ray(g,-406.54,1.7,-306,0,1,0).length)
  g.update(near,0,0)
  assert.equal(roof.material.roughness,dry);assert.equal(light.emissiveIntensity,0)
  assert.deepEqual(read(),a)
  if(!i)labels.push(a,b,c)
 }
 g.dispose();g.dispose();assert.ok(!g.children.length)
 assert.ok([...seen.values()].every(n=>n===1))
 console.log('Fuel near, middle, far',labels)
})

test('the published parcel, projected survey and historical references are distinct from building assignments',()=>{
 const r=JSON.parse(readFileSync('design/roma/landmark-register.json','utf8'))
 assert.ok(readFileSync('public/GEODATA.txt','utf8').startsWith('GTAmo • 地圖及地形來源\n'))
 const id=572077909,source=supplement.amizadeFuel?.[id]
 assert.deepEqual(Object.keys(supplement.amizadeFuel),[String(id)])
 assert.deepEqual(r.scene.parcels.amizadeFuel,{id,points:source.points})
 assert.equal(r.supplement.amizadeFuel,1)
 assert.ok(!r.sites.some(v=>v.id===id)&&!r.scene.owned.includes(id)&&!r.scene.fronts.includes(id))
 assert.equal(r.parcelSites.filter(v=>v.id===id).length,1)
 const s=r.parcelSites.find(v=>v.id===id)
 assert.equal(s.module,'amizadeFuel')
 assert.deepEqual([s.points,s.version,s.edited,s.heightInputM,s.heightSource],[4,6,'2023-11-18T12:41:46Z',6.4,'height'])
 assert.deepEqual([s.lon,s.lat],[113.5477569,22.1905305])
 assert.ok(r.visits.some(v=>v.id===s.from)&&s.bearing>=0&&s.bearing<360)
 assert.equal(s.visualApproval,false)
 const ref=r.references[s.ref]
 assert.equal(ref.file,'roma/amizade-fuel.md')
 assert.equal(ref.gap,s.gap)
 assert.deepEqual(ref.photos.map(v=>[v.url.split('=').pop(),v.captured.slice(0,10),v.uploadedUTC.slice(0,10)]),[
  ['187278055','2020-04-28','2026-03-28'],['143143488','2023-12-30','2023-12-30'],['143143487','2023-12-30','2023-12-30']])
 assert.ok(ref.photos.every(p=>p.inGame===false&&p.published===null&&p.licence==='CC BY-SA 4.0'))
 assert.equal(ref.photos[0].cameraAzimuth,null)
 assert.ok(ref.photos.every(p=>p.lon>113.5475&&p.lon<113.5478&&p.lat>22.1901&&p.lat<22.1904))
})

test('the resident scene mounts and releases the parcel once and keeps both aisles clear with real street fixtures',async t=>{
 const {Waterfront,Zone}=await import('../src/render/zone.ts')
 const {selectView}=await import('../src/world/district.ts')
 const {Texture}=await import('three')
 const index=new CityIndex(city),alt=gradedRoads(city.roads),{scenery,resident}=napePreload(index,alt)
 const tex=new Texture();tex.userData.sharedSurface=true
 const mat={color:tex,normal:tex,arm:tex},materials={road:mat,walk:mat,slab:mat}
 const root=new Waterfront(scenery,kernel,materials)
 t.after(()=>{root.dispose();tex.dispose()})
 const g=root.amizadeFuel
 assert.ok(g&&g.parent===root)
 assert.deepEqual(g.sourceParcel,{id:572077909,points:footprint})
 assert.equal(g.colliders.length,11)
 assert.ok(!root.claimed.has(g.sourceParcel.id))
 const zone=new Zone(selectView(index,alt,{x:-406.54,z:-306,id:1}),kernel,materials,true,resident,root)
 t.after(()=>zone.dispose())
 for(const v of g.colliders)assert.equal(zone.obstacles.filter(o=>o===v).length,1)
 const light=g.getObjectByName(bulbs).material
 zone.update(near,1,1);assert.ok(light.emissiveIntensity>1)
 zone.update(near,0,0);assert.equal(light.emissiveIntensity,0)
 await Physics.init()
 const world=new Physics();t.after(()=>world.dispose())
 world.sizePerson(1.98,.393);world.replace(zone.obstacles)
 for(const z of [-306.45,-311.81]){
  for(let i=0;i<=400;i++)assert.ok(world.isClear(-417+i*.05,0,z,.41))
  for(const d of [-1,1]){
   const move=world.move({x:d>0?-417:-397,y:0,z},{x:d*20,y:0,z:0},undefined,{width:1.94,length:4.70,yaw:d*Math.PI/2,roof:2.05})
   assert.ok(Math.abs(move.x-d*20)<.008&&Math.abs(move.z)<.008)
  }
 }
 assert.ok(!world.isClear(-406.56,0,-309.29))
 zone.dispose()
 assert.equal(g.parent,root)
 root.dispose()
 assert.equal(g.children.length,0)
})
