import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Group,Matrix4,Texture,Vector3} from 'three'
import {StreetFleet} from '../src/life/player-fleet.ts'
import {Waterfront,Zone} from '../src/render/zone.ts'
import {Physics} from '../src/sim/physics.ts'
import {Walker} from '../src/sim/walk.ts'
import {napePreload,selectView} from '../src/world/district.ts'
import {CityIndex,contains} from '../src/world/index.ts'
import {gradedRoads,makeKernel,surface} from '../src/world/street.ts'
import {entryPoint} from '../src/world/walks.ts'
import {createLakeYards} from '../src/roma/lake-yards.ts'
import {dimensions} from '../src/roma/curb-access.ts'
import {identifier} from '../src/roma/parked-plates.ts'
import {romaParking} from '../src/roma/parked-layout.ts'
import {romaCurb} from '../src/roma/furnish.ts'
import {projectToSegment} from '../src/world/types.ts'

const data=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const index=new CityIndex(data),heights=gradedRoads(data.roads),{scenery,resident}=napePreload(index,heights)
const book=JSON.parse(readFileSync('public/GEODATA.txt','utf8').split('--- ODbL supplement / JSON ---\n')[1]).lakeYards
const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
const mat=new Texture()
mat.userData.sharedSurface=true
const surfaceSet={color:mat,normal:mat,arm:mat},mats={road:surfaceSet,slab:surfaceSet,walk:surfaceSet}
const loc=(p,u,v)=>[p.x+u*Math.cos(p.yaw)+v*Math.sin(p.yaw),p.z-u*Math.sin(p.yaw)+v*Math.cos(p.yaw)]
function cars(yard){
 const group=yard.curb
 assert.ok(group?.length>=24&&group.length<=36,'no interactive vehicles at the lake')
 return group
}

test('the lake fleet uses the general lot, the stamped stalls and a separate plate range',t=>{
 const city=new Waterfront(scenery,kernel,mats)
 t.after(()=>city.dispose())
 const fleet=cars(city.lakeYards)
 const known=[...city.yards.curb,...city.yards.buses,...romaParking(romaCurb)]
 const seeds=new Set(known.map(v=>v.seed)),plates=new Set(known.map(v=>identifier(v.seed)))
 const roads=new Set(),indices=new Set()
 for(const b of fleet){
  assert.ok(!seeds.has(b.seed)&&!plates.has(identifier(b.seed)),'duplicate vehicle '+b.seed)
  seeds.add(b.seed);plates.add(identifier(b.seed))
  assert.ok(b.kind==='van'||b.kind==='car')
  const [w,l]=dimensions[b.kind]
  for(const u of [-1,1])for(const v of [-1,1]){
   const [x,z]=loc(b,w*u/2,l*v/2)
   assert.ok(contains(x,z,book[1265047723].points))
   assert.ok(!contains(x,z,book[275266744].points)&&!contains(x,z,book[1265047725].points))
   assert.ok(!scenery.buildings.some(c=>contains(x,z,c.points)))
   assert.equal(surface(data,heights,x,z,0).kind,'land')
  }
  for(const c of fleet)if(c!==b)assert.ok(Math.hypot(b.x-c.x,b.z-c.z)>5.19,'blocked adjoining space')
  const matches=[]
  for(const [id,i,side,start,n] of [[289161727,0,1,7,18],[289161727,0,-1,9,17],
   [495057829,0,1,8,17],[495057829,0,-1,8,17],[372591211,3,1,9,15],[372591211,3,-1,8,16],
   [372591211,0,-1,6,13],[372591207,2,-1,22,14]]){
   const {points:p}=data.roads.find(r=>r.id===id)
   const q=projectToSegment(b.x,b.z,p[i],p[i+1])
   if(Math.abs(q.distance-5.75)>.001)continue
   const dx=p[i+1][0]-p[i][0],dz=p[i+1][1]-p[i][1]
   const station=(q.t*Math.hypot(dx,dz)-start)/2.65-.5,k=Math.round(station)
   if(k>=0&&k<n&&Math.abs(station-k)<.001&&Math.sign(dx*(b.z-q.z)-dz*(b.x-q.x))===side){
     assert.ok(Math.abs(Math.cos(b.yaw)*dx-Math.sin(b.yaw)*dz)>Math.hypot(dx,dz)*.9999)
     matches.push([id,i,side,k])
   }
  }
  assert.equal(matches.length,1,b.seed)
  indices.add(matches[0].join(' '))
  roads.add(matches[0].slice(0,3).join(' '))
  assert.equal(city.roma.parked.colliders.filter(o=>o.x===b.x&&o.z===b.z).length,1)
 }
 assert.equal(roads.size,8);assert.equal(indices.size,fleet.length)
 assert.equal(new Set(fleet.map(b=>b.kind)).size,2)
 const stale=createLakeYards({...scenery,roads:scenery.roads.filter(r=>r.id!==289161727)})
 t.after(()=>stale.dispose())
 assert.deepEqual(stale.curb,[])
 console.log(fleet.length,'accessible vehicles in',roads.size,'rows, no duplicate plates')
})

test('each lake vehicle can be entered at a real door, parked, driven to an aisle and recovered after streaming',async t=>{
 await Physics.init()
 const start=entryPoint('nam-van'),city=new Waterfront(scenery,kernel,mats),world=new Physics(),scene=new Group()
 const player=new Walker(world,...start.point),lead=new Group()
 world.sizePerson(1.98,.393)
 let zone,serial=0
 const parked=city.roma.parked
 const refresh=()=>world.replace(zone.obstacles)
 const fleet=new StreetFleet(world,player,lead,scene,[],parked,refresh)
 t.after(()=>{zone?.dispose();city.dispose();world.dispose()})
 function travel(x,z){
  const v=selectView(index,heights,{x,z,id:++serial})
  const last=zone
  zone=new Zone(v,kernel,mats,true,resident,city)
  refresh();last?.dispose()
  parked.update(new Vector3(x,1.63,z),.4,.5);parked.updateMatrixWorld(true)
 }
 travel(...start.point)
 const list=cars(city.lakeYards)
 const contact=parked.getObjectByName('roma.parked.contact')
 function count(x,z){
  let n=0
  const m=new Matrix4()
  for(let i=0;i<contact.count;i++){
   contact.getMatrixAt(i,m)
   if(Math.hypot(m.elements[12]-x,m.elements[14]-z)<.002)n++
  }
  return n
 }
 function enter(seed){
   const door=fleet.nearest()
   assert.equal(door?.target?.seed,seed)
   const motor=fleet.board(door)
   assert.ok(motor?.seated)
   return motor
 }
 let driven=0
 for(const [i,b] of list.entries()){
   parked.update(new Vector3(b.x,1.6,b.z),0,0)
   assert.equal(count(b.x,b.z),1,'absent vehicle '+b.seed)
   const [x,z]=loc(b,-1.61,.14)
   assert.ok(world.isClear(x,0,z,.41),'obstruction at door '+b.seed)
   player.place(x,z,0)
   const m=enter(b.seed)
   assert.equal(count(b.x,b.z),0,'duplicate after taking '+b.seed)
   assert.ok(world.isClear(b.x,0,b.z))
   assert.ok(fleet.exit(m),'exit blocked '+b.seed)
   const v=enter(b.seed)
   const back=!!b.reversed
   for(let j=0;j<52;j++)v.step({forward:back?-1:1},1/60)
   for(let j=0;j<40;j++)v.step({brake:true},1/60)
   assert.ok(Math.hypot(v.x-b.x,v.z-b.z)>1.7&&v.damage===0&&v.speed===0,'stuck '+b.seed)
   const moved=Math.hypot(v.x-b.x,v.z-b.z)
   assert.ok(moved<5)
   if(i===0)v.damage=.41
   assert.ok(fleet.exit(v))
   if(i===0){
    travel(33,-12)
    assert.equal(count(v.x,v.z),0)
    travel(...start.point)
    assert.equal(count(v.x,v.z),1)
   }
   const same=enter(b.seed)
   assert.ok(Math.hypot(same.x-v.x,same.z-v.z)<.002&&same.damage===v.damage)
   assert.ok(fleet.exit(same))
   driven++
 }
 assert.equal(driven,list.length)
 console.log('Door, drive, exit, repeat',driven)
})
