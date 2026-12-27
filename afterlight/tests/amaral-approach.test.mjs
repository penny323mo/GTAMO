import test from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {Vector3} from 'three'
import {attachNamVan} from '../src/world/nam-van.ts'
import {clipNamVanBank} from '../src/world/nam-van-bank.ts'
import {attachCrossingTags} from '../src/world/crossing-tags.ts'
import {refineAmaralApproach,refineMarineRoads} from '../src/world/marine-roads.ts'
import {CityIndex,contains} from '../src/world/index.ts'
import {gradedRoads} from '../src/world/street.ts'
import {napePreload} from '../src/world/district.ts'
import {projectToSegment} from '../src/world/types.ts'
import {streetPlanting} from '../src/roma/public-green.ts'
import {createPublicWalks} from '../src/roma/public-walks.ts'
import {frames} from '../src/roma/straits-frames.ts'

const raw=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
await attachNamVan(raw);await clipNamVanBank(raw);attachCrossingTags(raw)
raw.roads=refineAmaralApproach(refineMarineRoads(raw.roads))
const {scenery}=napePreload(new CityIndex(raw),gradedRoads(raw.roads))
const ids=[245055146,406141279,406141280,406141282,406141283,406141288]
const g=scenery.ground,parks=g.parks.filter(p=>ids.includes(p.id))
const stripped={...scenery,ground:{...g,parks:g.parks.filter(p=>!ids.includes(p.id))}}
const old=streetPlanting(stripped),next=streetPlanting(scenery)
const here=(p,o)=>contains(o.x,o.z,p.points)
const visible=(p,x,z)=>contains(x,z,p.points)
const axis=(r,x,z)=>Math.min(...r.points.slice(1).map((q,i)=>projectToSegment(x,z,r.points[i],q).distance))

test('the old bridge approaches use each of the six lawns and preserve unrelated gardens and their RNG',()=>{
 assert.equal(parks.length,6)
 const extra=next.trees.slice(old.trees.length)
 assert.ok(extra.length>=20&&extra.length<=48,'missing crowns on both banks: '+extra.length)
 assert.deepEqual(next.trees.slice(0,old.trees.length),old.trees)
 assert.deepEqual(next.leafy,old.leafy)
 assert.deepEqual(next.palms,old.palms)
 const {beds,palms}=next.approach
 assert.ok(palms.length>=6&&palms.length<=17)
 assert.deepEqual(old.approach,{palms:[],beds:[]})
 for(const p of parks){
   const shrubs=beds.filter(b=>b.id===p.id)
   assert.ok(shrubs.length>=4,'empty grass verge '+p.id)
   for(const b of shrubs){
     assert.ok(here(p,b))
     for(let i=0;i<12;i++){
       const a=i*Math.PI/6
       assert.ok(visible(p,b.x+Math.cos(a)*b.radius,b.z+Math.sin(a)*b.radius),'outside '+p.id)
     }
   }
 }
 assert.ok(extra.filter(o=>here(parks.find(p=>p.id===406141279),o)).length>=6)
 assert.ok(extra.filter(o=>here(parks.find(p=>p.id===406141283),o)).length>=6)
 for(const id of [245055146,406141280,406141282,406141288]){
   const p=parks.find(q=>q.id===id)
   assert.ok(beds.filter(b=>here(p,b)).every(b=>b.height<.8))
 }
 assert.ok(beds.some(o=>Math.hypot(o.x+827.91,o.z+194.66)<10.8),'missing low P2 planting')
})
test('all new positions reserve roads, surface paths, stair heads and the parked camera angles',()=>{
 const q=next.approach
 assert.ok(q)
 const all=[...next.trees.slice(old.trees.length),...q.palms.map(([x,z])=>({x,z})),...q.beds]
 const nearby=r=>!r.bridge&&!r.tunnel&&!r.layer&&r.points.some(([x,z])=>x> -1060&&x< -740&&z> -302&&z<0)
 const roads=scenery.roads.filter(nearby),paths=g.paths.filter(nearby)
 const portals=scenery.buildings.filter(b=>[406141284,406141285,406141286,406141287].includes(b.id))
 const camera=[[-814,-185.64,-827.91,-194.66],[-950.02,-143.13,-929.56,-143.95],[-890.48,-143.12,-908.28,-139.49],
   [-805.4,-200.26,-785.06,-201.94],[-823.66,-197.53,-803.2,-189.1],[-922.21,-119,-908.2,-191.4]]
 for(const {x,z,radius=0} of all){
   assert.ok(next.clear(x,z)&&parks.some(p=>visible(p,x,z)),[x,z].join(','))
   for(const r of roads)assert.ok(axis(r,x,z)>r.width/2+radius+.35,'road '+r.id)
   for(const p of paths)assert.ok(axis(p,x,z)>p.width/2+radius+.1,'footway '+p.id)
   for(const p of portals)assert.ok(!visible(p,x,z)&&axis({...p,points:p.points.concat([p.points[0]])},x,z)>radius+.3,'stair '+p.id)
   for(const [a,b,c,d] of camera){
     assert.ok(Math.hypot(x-a,z-b)>2.8)
     if(!radius)assert.ok(projectToSegment(x,z,[a,b],[c,d]).distance>2.35,'blocked sight line')
   }
 }
})
test('the Macau bridge end has open silver pickets outside the deck lanes and stops at the abutment',()=>{
 const city=createPublicWalks(scenery)
 try{
  const rail=city.getObjectByName('嘉樂庇 · 澳門端欄杆')
  assert.ok(rail?.isMesh,'missing bridge infill')
  const p=rail.geometry.attributes.position
  const bridge=scenery.roads.find(r=>r.id===22988070),run=frames('carvalho',[bridge],scenery.altitude)
  const a=run.at(run.start),sides=[new Set(),new Set()]
  assert.ok(p.count>1500&&rail.geometry.index.count/3<20000)
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),z=p.getZ(i),h=p.getY(i)
   const offset=(x-a.x)*a.dz-(z-a.z)*a.dx,metres=(z-a.z)*a.dz+(x-a.x)*a.dx
   assert.ok(Number.isFinite(h)&&h>.08&&h<3)
   assert.ok(metres>-.14&&metres<80,'do not fence the shore paths or Y junction')
   assert.ok(Math.abs(offset)>4.24&&Math.abs(offset)<4.69,'deck edge '+offset)
   sides[Number(offset>0)].add(Math.floor(metres*4))
  }
  assert.ok(sides.every(set=>set.size>140))
  const close=new Vector3(-937,3.41,-39.26)
  city.update(close,0,0)
  const beds=city.getObjectByName('亞馬喇 · 綠化帶')
  assert.ok(beds?.isMesh&&beds.visible&&rail.visible)
  assert.ok(beds.geometry.index.count/3<35000)
  const dry=rail.material.roughness
  city.update(close,1,1)
  assert.ok(rail.material.roughness<dry)
  city.update(new Vector3(50,2,-20),0,0)
  assert.ok(!rail.visible&&!beds.visible)
  for(const [x,z] of next.approach.palms)assert.ok(city.colliders.some(b=>b.x===x&&b.z===z&&b.height>=4))
 }finally{city.dispose()}
})

test('the approach keeps fine palm leaflets near the player, uses folded fronds beyond and releases both',()=>{
 const city=createPublicWalks(scenery),root=city.getObjectByName('亞馬喇 · 海岸棕櫚')
 let closed=0
 try{
   const pose=(x,z)=>{
    city.update(new Vector3(x,1.7,z),0,0)
    let n=0,fine=0,tris=0
    root.traverseVisible(o=>{
     if(o.isInstancedMesh){
      n+=o.count
      if(o.geometry.index.count/3>1000)fine+=o.count
      tris+=o.count*o.geometry.index.count/3
     }
    })
    return {n,fine,tris}
   }
   const away=pose(-883.81,-340.93)
   assert.equal(away.n,next.approach.palms.length)
   assert.ok(away.fine===0&&away.tris<5200,'distant foliage cost '+JSON.stringify(away))
   const [x,z]=next.approach.palms[0],near=pose(x,z)
   assert.equal(near.n,away.n)
   assert.ok(near.fine>=1&&near.fine<near.n)
   assert.deepEqual(pose(0,0),{n:0,fine:0,tris:0})
   assert.deepEqual(pose(-883.81,-340.93),away)
   root.traverse(o=>{if(o.isInstancedMesh)o.geometry.addEventListener('dispose',()=>closed++)})
 }finally{city.dispose();city.dispose()}
 assert.equal(closed,2)
})

test('emitted hedge vertices and triangle centres remain on their own verge, with a low sight triangle at the split',()=>{
 const city=createPublicWalks(scenery)
 try{
  const geo=city.getObjectByName('亞馬喇 · 綠化帶').geometry
  const p=geo.attributes.position,ids=geo.index.array
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),z=p.getZ(i),y=p.getY(i)
   const lawn=parks.find(k=>visible(k,x,z))
   assert.ok(lawn,'planted outside a lawn')
   if([245055146,406141280,406141282,406141288].includes(lawn.id))assert.ok(y<.8,'stalk above .8 m at the split: '+y)
  }
  for(let i=0;i<ids.length;i+=3){
   const x=(p.getX(ids[i])+p.getX(ids[i+1])+p.getX(ids[i+2]))/3
   const z=(p.getZ(ids[i])+p.getZ(ids[i+1])+p.getZ(ids[i+2]))/3
   assert.ok(parks.some(k=>visible(k,x,z)),'hedge spans a path')
  }
 }finally{city.dispose()}
})
