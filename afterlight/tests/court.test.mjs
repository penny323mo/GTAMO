import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {PerspectiveCamera,Raycaster,Vector3} from 'three'
import {napePreload} from '../src/world/district.ts'
import {CityIndex,contains} from '../src/world/index.ts'
import {projectToSegment} from '../src/world/types.ts'
import {gradedRoads} from '../src/world/street.ts'
import {residentWalls} from '../src/city/footprint.ts'
import {Physics} from '../src/sim/physics.ts'
import {createCourt} from '../src/roma/court.ts'

const data=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const {scenery}=napePreload(new CityIndex(data),gradedRoads(data.roads))
const id=192180013,source=scenery.buildings.find(b=>b.id===id),ring=source.points
const near=new Vector3(-1412,1.68,230)
function fixture(t){
 const g=createCourt(scenery.buildings)
 t.after(()=>g.dispose())
 assert.deepEqual([...g.claimed],[id])
 g.update(near,0,0);g.updateMatrixWorld(true)
 return g
}
function edge(i){
 const [x,z]=ring[i],[a,b]=ring[(i+1)%ring.length],n=Math.hypot(a-x,b-z)
 const u=(a-x)/n,v=(b-z)/n
 return {n,at:(t,h,d=0)=>new Vector3(x+u*t-v*d,h,z+v*t+u*d),inward:new Vector3(v,0,-u)}
}
function visible(g){
 const a=[]
 g.traverseVisible(m=>{if(m.isMesh)a.push(m)})
 return a
}
function ray(g,i,t,y){
 const {at,inward}=edge(i)
 const hit=new Raycaster(at(t,y,1.4),inward,0,7).intersectObjects(visible(g),false)[0]
 assert.ok(hit,'missing elevation '+[i,t,y])
 return {depth:hit.distance-1.4,name:hit.object.name}
}
test('exact survey and identity, with duplicate/conflict and stale-map protection',t=>{
 const g=fixture(t),snap=JSON.stringify(source)
 assert.equal(source.height,20.8)
 assert.equal(g.colliders.length,10)
 const same=createCourt([source,structuredClone(source)])
 assert.equal(same.colliders.length,10);same.dispose()
 for(const changes of [{kind:'hotel'},{height:20.81},{heightSource:'levels'},{levels:4},{base:.1},
   {pt:'Edifício dos Tribunais'},{zh:'終審法院大樓'},{points:ring.slice(1)},
   ...ring.map((_,i)=>({points:ring.map(([x,z],j)=>[x,z+(i===j?.01:0)])}))]){
   const conflict={...source,...changes}
   for(const q of [[conflict],[source,conflict],[conflict,source]]){
     const bad=createCourt(q)
     assert.equal(bad.claimed.size+bad.children.length+bad.colliders.length,0)
     bad.update(near,1,1);bad.dispose();bad.dispose()
   }
 }
 for(const a of [[],[{...source,id:447129340}]]){
   const empty=createCourt(a)
   assert.equal(empty.claimed.size,0);empty.dispose()
 }
 assert.equal(JSON.stringify(source),snap)
})
test('court faces the Praceta, with a deep recessed porch, spanning stone beam and two south office bands',t=>{
 const g=fixture(t)
 assert.ok(ray(g,3,1.38,3).depth<.25)
 assert.ok(ray(g,3,5.6,3).depth>2.1)
 assert.ok(ray(g,3,8.8,6.1).depth<.12)
 assert.ok(ray(g,3,5.6,13).depth<.2)
 for(const y of [8.36,13.7]){
   const panes=[]
   for(let i=0;i<16;i++)panes.push(ray(g,4,3+i*1.24,y))
   assert.ok(panes.filter(s=>s.name==='法院 · 三層玻璃'&&s.depth>.34).length>=11)
 }
 assert.ok(ray(g,4,9,5.28).depth<.2)
 assert.ok(ray(g,4,9,10.82).depth<.21)
 assert.ok(ray(g,0,11,8).depth<1.3)
 const roof=(x,z)=>new Raycaster(new Vector3(x,40,z),new Vector3(0,-1,0)).intersectObjects(visible(g),false)[0]?.point.y
 assert.ok(roof(-1386,232)>15&&roof(-1386,232)<18.7)
 assert.equal(roof(-1396.3,210.4),undefined)
 assert.ok(g.getObjectByName('法院 · 中葡院名').material.map)
})
test('the Praceta opening turns into a glazed joint under the beam, with a solid pier to the left',t=>{
 const g=fixture(t)
 const pane='法院 · 三層玻璃'
 // Compare the filled side wall, the recessed jamb below the sign, and the
 // high return at the back of the V. The stone beam remains in front of it.
 for(const y of [2.8,9.3]){
   const bay=ray(g,3,8.43,y)
   assert.equal(bay.name,pane,'missing inside corner at '+y+' m')
   assert.ok(bay.depth>2.1&&bay.depth<3.36)
   assert.notEqual(ray(g,3,5.83,y).name,pane)
 }
 assert.ok(ray(g,3,8.43,5.66).depth<.1)
 assert.equal(ray(g,1,14.26,7.5).name,pane)
 assert.equal(ray(g,2,2.91,7.5).name,pane)
 assert.ok(ray(g,1,5.74,7.5).depth<.16)
 const reveals=[6.8,7.3,7.85,9.05,9.65,10.2].map(x=>ray(g,3,x,3.36))
 assert.ok(reveals.some(h=>h.name===pane)&&reveals.some(h=>h.name!==pane))
})
test('all castings and facets remain in the concave footprint including the raised, flared lake corner',t=>{
 const g=fixture(t),lo=[],hi=[]
 let top=0
 for(const m of visible(g)){
   const {attributes:{position:p,normal},index}=m.geometry
   for(let i=0;i<p.count;i++){
     const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
     const dist=Math.hypot(x-ring[9][0],z-ring[9][1])
     if(y>20.25)hi.push(dist)
     if(y>1.1&&y<7)lo.push(dist)
     if(!contains(x,z,ring)){
       const gap=Math.min(...ring.map((p,j)=>projectToSegment(x,z,p,ring[(j+1)%ring.length]).distance))
       if(gap>.0002)assert.fail('outside footprint '+m.name+' '+[x,y,z,gap])
     }
     assert.ok(Number.isFinite(normal.getY(i))&&y>=-.08)
     top=Math.max(top,y)
   }
   const a=new Vector3(),b=new Vector3(),c=new Vector3()
   for(let i=0;i<index.count;i+=3){
     a.fromBufferAttribute(p,index.getX(i));b.fromBufferAttribute(p,index.getX(i+1));c.fromBufferAttribute(p,index.getX(i+2))
     if(!(b.sub(a).cross(c.sub(a)).length()>1e-8))assert.fail('degenerate '+m.name+' '+i)
   }
 }
 assert.ok(Math.abs(top-20.8)<.001)
 assert.ok(Math.min(...hi)<.3&&Math.min(...lo)-Math.min(...hi)>.4)
})
test('Rapier keeps ten full wall profiles, the entrance notch and surrounding lane edges open',async t=>{
 const g=fixture(t)
 assert.deepEqual(g.colliders,residentWalls([source],new Set([id]))[0].walls)
 await Physics.init()
 const world=new Physics();t.after(()=>world.dispose())
 world.replace(g.colliders)
 for(let i=0;i<ring.length;i++){
   const {at,n,inward}=edge(i)
   assert.equal(world.isClear(...at(n/2,0).toArray()),false)
   assert.equal(world.isClear(...at(n/2,0,.8).toArray()),true)
   const a=at(n/2,1.6,1.3),b=at(n/2,1.6,-1.3)
   assert.ok(Math.abs(world.sight(a,b)-1.29)<.01)
   for(const car of [undefined,{width:1.84,length:4.1,yaw:Math.atan2(inward.x,inward.z)}]){
     const shift=world.move(at(n/2,0,3),inward.clone().multiplyScalar(5),undefined,car)
     assert.ok(shift.x*inward.x+shift.z*inward.z<(car?1:2.7))
   }
 }
 assert.equal(world.isClear(-1396.3,0,210.4),true)
 const nearby=[167719718,321628291,321628313,321628399,1485574267]
 const routes=[...data.roads,...data.paths].filter(r=>nearby.includes(r.id))
 assert.equal(routes.length,5)
 let samples=0,clearance=Infinity
 for(const r of routes)for(let i=1;i<r.points.length;i++){
   const [x,z]=r.points[i-1],[a,b]=r.points[i],n=Math.ceil(Math.hypot(a-x,b-z)/.16)
   for(let j=0;j<=n;j++){
     const u=x+(a-x)*j/n,v=z+(b-z)*j/n
     for(const [k,p] of ring.entries())clearance=Math.min(clearance,projectToSegment(u,v,p,ring[(k+1)%ring.length]).distance-r.width/2)
     samples++
   }
 }
 assert.ok(samples>1200&&clearance>2.4)
 console.log('Court lane and footpath samples',{samples,clearance})
})
test('kit2b sightlines retain all three glazing tiers, with bounded day, rain and return costs',t=>{
 const g=fixture(t),res=new Map()
 const glass=g.getObjectByName('法院 · 三層玻璃').material,roughness=glass.roughness,power=glass.emissiveIntensity
 for(const m of visible(g))for(const obj of [m.material,m.geometry,m.material.map]){
   if(!obj||res.has(obj))continue
   res.set(obj,0);obj.addEventListener('dispose',()=>res.set(obj,res.get(obj)+1))
 }
 const views=[
   [[-1254.20053,1.04929,307.5428],[-1258.06506,1.263056,307.89158]],
   [[-1189.29168,1.24007,356.69671],[-1193.10479,1.263056,355.94732]],
 ]
 for(const [eye,target] of views){
   const camera=new PerspectiveCamera(59,1902/1170,.055,6200)
   camera.position.set(...eye);camera.lookAt(...target);camera.updateMatrixWorld()
   g.update(camera.position,.17,.4);g.updateMatrixWorld(true)
   const tiers=[0,0,0],p=g.getObjectByName('法院 · 三層玻璃').geometry.attributes.position
   let left=1902,right=0
   for(let i=0;i<p.count;i++){
     const v=new Vector3().fromBufferAttribute(p,i).project(camera)
     if(Math.abs(v.x)>1||Math.abs(v.y)>1||v.z<=0||v.z>=1)continue
     tiers[p.getY(i)<5?0:p.getY(i)<12?1:2]++
     left=Math.min(left,951*(1+v.x));right=Math.max(right,951*(1+v.x))
   }
   assert.ok(tiers.every(n=>n>0)&&right-left>85)
   console.log('Court projections',Math.round(left),Math.round(right),tiers)
 }
 for(const [pos,max,tris] of [[new Vector3(),2,3100],[near,5,12000],[new Vector3(-1190,1.5,354),3,7200],[near,5,12000]]){
   g.update(pos,.93,.91)
   assert.ok(visible(g).every(m=>res.has(m.geometry)&&res.has(m.material)))
   const faces=visible(g).reduce((n,m)=>n+m.geometry.index.count/3,0)
   console.log('Court batches',visible(g).length,faces)
   assert.ok(visible(g).length<=max&&faces<=tris)
   assert.ok(glass.roughness<roughness-.06&&glass.emissiveIntensity>power)
 }
 g.dispose();g.dispose()
 assert.ok([...res.values()].every(n=>n===1))
})

test('east approach has a recessed lower bay, white suspended apron and raised glazed rooflight',t=>{
 const g=fixture(t)
 for(const [y,match] of [[2.7,'三層玻璃'],[5.03,'雲石'],[11.04,'三層玻璃'],[17.04,'三層玻璃']]){
   const samples=[22.1,23.23,24.37,25.13,26.7,27.86].map(x=>ray(g,5,x,y))
   const hits=samples.filter(q=>q.name.includes(match))
   assert.ok(hits.length>=4,'eastern section at '+y+' m')
   if(y===2.7)assert.ok(hits.every(q=>q.depth>.27&&q.depth<.47))
 }
})
