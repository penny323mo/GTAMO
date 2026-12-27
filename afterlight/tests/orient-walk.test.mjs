import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Matrix4,Raycaster,Texture,Vector3} from 'three'
import {Avenue} from '../src/render/avenue.ts'
import {Physics} from '../src/sim/physics.ts'
import {napePreload,selectView} from '../src/world/district.ts'
import {CityIndex} from '../src/world/index.ts'
import {gradedRoads,makeKernel,ribbonData} from '../src/world/street.ts'
import {createLandmarkPlaza} from '../src/roma/landmark-plaza.ts'
import {createOrientWalk} from '../src/roma/orient-walk.ts'

const packed=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
const index=new CityIndex(packed),alt=gradedRoads(packed.roads),{scenery}=napePreload(index,alt)
const atHotel=new Vector3(-300.15,1.7,-293.77),owners=new Set([205784373,205784375])
const drives=[830717361,830717359,830717362],paths=[830717360,830717363]
const roads=[...scenery.roads,...scenery.ground.paths].filter(r=>[...drives,...paths,1231146592].includes(r.id))
function make(t){
 const g=createOrientWalk(scenery,owners)
 t.after(()=>g.dispose())
 g.update(atHotel,0,0);g.updateMatrixWorld(true)
 return g
}
function shot(g,x,z,y=1.65){
 const hits=new Raycaster(new Vector3(x,y,z),new Vector3(0,-1,0),0,y+.05)
 return hits.intersectObjects(g.children,false)[0]
}

test('a single hotel frontage retains both entries and rejects incomplete or superseded map data',t=>{
 const g=make(t)
 assert.equal(g.colliders.length,9)
 assert.ok(g.children.length>=3)
 const path=scenery.ground.paths.find(r=>r.id===830717363)
 const service=scenery.roads.find(r=>r.id===830717359)
 const synthetic={...service,id:-795,nodes:[1,2],points:[[-340,-312],[-240,-309]]}
 function reject(d,ids=owners){
  const next=createOrientWalk(d,ids)
  next.update(atHotel,.7,.2)
  assert.equal(next.children.length+next.colliders.length,0)
  next.dispose();next.dispose()
 }
 reject(scenery,new Set([205784373]));reject(scenery,new Set([205784375]))
 reject({...scenery,ground:undefined})
 reject({...scenery,roads:[...scenery.roads,service]})
 reject({...scenery,roads:[...scenery.roads,synthetic]})
 reject({...scenery,buildings:[...scenery.buildings,{...scenery.buildings[0],id:0,points:[[-302,-309],[-282,-316],[-280,-310],[-289,-308]]}]})
 reject({...scenery,ground:{...scenery.ground,paths:[...scenery.ground.paths,synthetic]}})
 reject({...scenery,ground:{...scenery.ground,paths:scenery.ground.paths.map(r=>r===path?{...path,width:3.7}:r)}})
 for(const id of [1231146592,...drives]){
  const road=scenery.roads.find(r=>r.id===id)
  const points=structuredClone(road.points);points[1][1]-=.01
  for(const edit of [{width:road.width+.01},{points},{oneway:false},{bridge:true}]){
   reject({...scenery,roads:scenery.roads.map(r=>r===road?{...road,...edit}:r)})
  }
  reject({...scenery,roads:scenery.roads.filter(r=>r!==road)})
  reject({...scenery,altitude:new Map(alt).set(road.nodes[0],.01)})
 }
})

test('there are two hedge levels, four individually planted palms and a flat two-tone approach',t=>{
 const g=make(t)
 for(const [x,z] of [[-330,-304.38],[-315,-304.31],[-258,-304.23]]){
  const a=shot(g,x,z+.36),b=shot(g,x,z-.36)
  assert.ok(a&&b&&a.point.y>.38&&b.point.y>a.point.y+.12)
 }
 const crowns=g.children.find(m=>m.isInstancedMesh)
 assert.equal(crowns.count,4)
 const eyes=[],m=new Matrix4()
 for(let i=0;i<crowns.count;i++){
  crowns.getMatrixAt(i,m)
  const v=new Vector3().setFromMatrixPosition(m)
  assert.ok(v.z< -308.45&&v.z> -311.1)
  assert.ok(g.colliders.some(o=>o.height>4&&Math.hypot(v.x-o.x,v.z-o.z)<.002))
  assert.ok(eyes.every(other=>other.distanceTo(v)>5.2))
  eyes.push(v)
 }
 assert.equal(eyes.filter(p=>p.x< -303).length,2)
 let stone=0,basalt=0,changes=0,prior
 for(let i=0;i<500;i++){
  const hit=shot(g,-299+26*i/499,-304.91)
  assert.ok(hit&&Math.abs(hit.point.y)<.006)
  const pale=hit.object.geometry.attributes.color.getX(hit.face.a)>.45
  if(pale)stone++;else basalt++
  if(prior!==undefined&&pale!==prior)changes++
  prior=pale
 }
 assert.ok(stone>160&&basalt>35&&changes>=12,JSON.stringify({stone,basalt,changes}))
 for(const z of [-309.11,-311,-316])for(const x of [-294,-282.88,-275]){
  const hit=shot(g,x,z,4)
  assert.ok(hit&&Math.abs(hit.point.y)<.006,'do not obstruct the central court')
 }
})

// Complete separating-axis test. Do not infer safety just from the centre
// of a bed or triangle. Ribbons use the same mitered joins as the street.
function separated(a,b){
 for(const p of [a,b])for(let j=0;j<p.length;j++){
  const [x,z]=p[j],[u,v]=p[(j+1)%p.length]
  const axis=([s,t])=>(s-x)*(z-v)+(t-z)*(u-x)
  const q=a.map(axis),r=b.map(axis)
  if(Math.max(...q)<=Math.min(...r)||Math.max(...r)<=Math.min(...q))return true
 }
 return false
}
function bounds(p){
 return {p,l:Math.min(...p.map(v=>v[0])),r:Math.max(...p.map(v=>v[0])),a:Math.min(...p.map(v=>v[1])),b:Math.max(...p.map(v=>v[1]))}
}
function free(shape,cells){
 const {p,l,r,a,b}=bounds(shape)
 return cells.every(o=>r<=o.l||l>=o.r||a>=o.b||b<=o.a||separated(p,o.p))
}
function rect({x,z,width,depth,yaw}){
 const s=Math.sin(yaw),c=Math.cos(yaw)
 return [[-1,-1],[-1,1],[1,1],[1,-1]].map(([a,b])=>[x+(a*c*width+b*s*depth)/2,z+(b*c*depth-a*s*width)/2])
}
test('WASM road faces, mapped walks and existing lamps stay clear of the entire planted footprint',t=>{
 const g=make(t),cells=[]
 assert.equal(roads.length,6)
 for(const road of roads){
  const strip=ribbonData(kernel,road,alt,-road.width/2,road.width/2)
  const pt=i=>[strip[i],strip[i+2]]
  for(let i=7;i<strip.length;i+=7){
   cells.push(bounds([pt(i-7),pt(i-4),pt(i)]),bounds([pt(i),pt(i-4),pt(i+3)]))
  }
 }
 assert.ok(cells.length>50)
 const texture=new Texture();texture.userData.sharedSurface=true
 const surf={color:texture,normal:texture,arm:texture}
 const street=new Avenue(selectView(index,alt,{id:1,x:-298,z:-309}),kernel,{road:surf,slab:surf,walk:surf})
 t.after(()=>{street.dispose();texture.dispose()})
 const nearby=street.obstacles.filter(o=>o.z< -302&&o.z> -317&&o.x> -335&&o.x< -249).map(o=>bounds(rect(o)))
 assert.ok(nearby.length>=5)
 for(const item of g.colliders){
  assert.ok(free(rect(item),[...cells,...nearby]))
 }
 let count=0
 for(const m of g.children){
  const {index,attributes:{position:p}}=m.geometry
  const matrix=new Matrix4(),v=new Vector3()
  for(let n=0;n<(m.count??1);n++){
   if(m.isInstancedMesh)m.getMatrixAt(n,matrix)
   const vertices=Array.from({length:p.count},(_,j)=>v.fromBufferAttribute(p,j).applyMatrix4(matrix).toArray())
   for(let i=0;i<index.count;i+=3){
    const tri=[0,1,2].map(j=>vertices[index.getX(i+j)])
    if(tri.every(p=>p[1]>3.75))continue
    assert.ok(free(tri.map(([x,,z])=>[x,z]),cells),m.name+' / '+i)
    count++
   }
  }
 }
 assert.ok(count>1200)
 console.log('Orient walk',{lowTriangles:count,roadCells:cells.length,fixtures:nearby.length})
})

test('Rapier access stays open for the full two paths, the centre and all 23 service road segments',async t=>{
 await Physics.init()
 const g=make(t),hotel=createLandmarkPlaza(scenery.buildings),world=new Physics()
 t.after(()=>{hotel.dispose();world.dispose()})
 world.replace([...hotel.colliders,...g.colliders])
 let passages=0,arcs=0
 for(const r of roads)for(let i=1;i<r.points.length;i++){
  const [x,z]=r.points[i-1],[a,b]=r.points[i],dx=a-x,dz=b-z,len=Math.hypot(dx,dz)
  if(paths.includes(r.id)){
   const n=Math.ceil(len*12)
   for(let j=0;j<=n;j++)for(const side of [-1.2,0,1.2]){
    const u=x+dx*j/n-dz/len*side,v=z+dz*j/n+dx/len*side
    if(u< -333||u> -251)continue
    assert.ok(world.isClear(u,0,v,.37),'path blocked '+[u,v])
    passages++
   }
  }
  if(drives.includes(r.id)){
   const move=world.move({x,y:0,z},{x:dx,y:0,z:dz},undefined,{width:1.94,length:4.7,roof:1.88,yaw:Math.atan2(dx,dz)})
   assert.ok(Math.hypot(move.x-dx,move.z-dz)<.015,'service segment '+[r.id,i])
   arcs++
  }
 }
 assert.equal(arcs,23);assert.ok(passages>1200)
 for(let i=0;i<65;i++)for(const z of [-305,-309.11,-316]){
  assert.ok(world.isClear(-298+.389*i,0,z,.395))
 }
 for(const f of g.colliders)assert.ok(!world.isClear(f.x,0,f.z))
 console.log('Orient walk samples',{passages,arcs})
})

test('day and wet night use the same bounded meshes, retire by coverage and release once',t=>{
 const g=make(t),assets=new Map()
 let tris=0
 for(const m of g.children){
  const mat=m.material
  for(const a of [mat,mat.map,mat.bumpMap,m.geometry,m.isInstancedMesh?m:null])if(a&&!assets.has(a)){
    assets.set(a,0);a.addEventListener('dispose',()=>assets.set(a,assets.get(a)+1))
  }
  assert.ok(mat.vertexColors&&mat.depthWrite&&m.receiveShadow)
  tris+=m.geometry.index.count/3*(m.count??1)
 }
 assert.ok(tris<32000&&g.children.length<=5)
 const near=Array.from(g.children),stone=shot(g,-282.88,-309.11).object.material
 const dry=stone.roughness
 g.update(atHotel,1,1);assert.ok(stone.roughness<dry)
 let prior=near.map(()=>1)
 for(let i=0;i<=900;i++){
  g.update(new Vector3(-286+i,1.7,-311),0,0)
  for(const [j,m] of near.entries()){
   const a=m.visible&&g.visible?m.material.opacity:0
   assert.ok(prior[j]>=a&&prior[j]-a<.05)
   if(i<=45)assert.equal(a,1)
   if(i>=840)assert.equal(a,0)
   prior[j]=a
  }
 }
 g.update(atHotel,0,0)
 assert.ok(near.every((m,i)=>m===g.children[i]&&m.visible&&m.material.opacity===1))
 assert.equal(stone.roughness,dry)
 console.log('Orient walk batches',{tris,draws:near.length})
 g.dispose();g.dispose()
 assert.equal(g.children.length,0)
 for(const [a,n] of assets)assert.equal(n,1,a.name)
})

test('a stale claim cannot create detached planting on an absent or replaced hotel',()=>{
 for(const buildings of [
  scenery.buildings.filter(b=>b.id!==205784373),
  scenery.buildings.map(b=>b.id!==205784375?b:{...b,zh:'辦公樓'}),
 ]){
  const g=createOrientWalk({...scenery,buildings},owners)
  assert.equal(g.children.length+g.colliders.length,0)
  g.dispose()
 }
})

test('the resident limestone tile may be shared without ownership or material changes',()=>{
 const tile=new Texture()
 let releases=0
 tile.addEventListener('dispose',()=>releases++)
 const g=createOrientWalk(scenery,owners,tile)
 const stone=shot(g,-282.88,-309.11).object.material
 assert.equal(stone.map===tile&&stone.bumpMap===tile,true)
 assert.ok(!tile.userData.sharedSurface)
 g.update(atHotel,.9,1)
 g.dispose();g.dispose()
 assert.equal(releases,0)
 tile.dispose()
 assert.equal(releases,1)
})
