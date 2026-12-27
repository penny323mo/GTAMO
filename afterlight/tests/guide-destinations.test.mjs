import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {PerspectiveCamera,Texture,Vector3} from 'three'
import {CityIndex,contains} from '../src/world/index.ts'
import {gradedRoads,surface,makeKernel} from '../src/world/street.ts'
import {napePreload,selectView} from '../src/world/district.ts'
import {Waterfront,Zone} from '../src/render/zone.ts'
import {ChaseCamera} from '../src/render/chase.ts'
import {Walker} from '../src/sim/walk.ts'
import {Physics} from '../src/sim/physics.ts'
import {findWalk,walkFloor} from '../src/world/walks.ts'

import {entryPoint} from '../src/world/walks.ts'
import {resolveArrival} from '../src/life/arrival.ts'
import {walks,landmarks,walkAt} from '../src/world/walks.ts'
import {frameWalks,pinPositions} from '../src/ui/chart.ts'
import {duo} from '../tools/hero/duo-sizes.mjs'
const fresh=['presidente','court','forum']
test('new arrivals have a unique name and face their intended building without changing the saved stop',()=>{
 const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
 const register=JSON.parse(readFileSync('design/roma/landmark-register.json'))
 const targets=[205784478,192180013,552850820]
 for(const [i,id] of fresh.entries()){
  const s=entryPoint(id)
  assert.ok(s&&s.id===id,id)
  assert.equal(findWalk(id),undefined)
  assert.equal(walkAt(...s.point),s)
  const b=city.buildings.find(w=>w.id===targets[i])
  const hit=b.points.some(([x,z])=>Math.cos(s.yaw-Math.atan2(x-s.point[0],z-s.point[1]))>.94)
  assert.ok(hit,'facing '+id)
  const record=register.arrivals?.find(w=>w.id===id)
  assert.deepEqual([record?.x,record?.z,record?.zh,record?.pt],[...s.point,s.zh,s.pt])
  assert.ok(record.azimuth>=0&&record.azimuth<360&&record.writesStop===false)
 }
 const path=city.paths.find(s=>s.id===1445982402)
 const [x,z]=entryPoint('presidente').point
 assert.ok(path.points.some(([u,v])=>Math.hypot(x-u,z-v)<.012))
})
test('two pages each contain three groups of four, with unique numbers, existing IDs and usable pins',async()=>{
 const {guidePages,closestGuide,numberOfStop}=await import('../src/ui/guide-index.ts')
 assert.equal(guidePages.length,2)
 const seen=new Set()
 for(const [page,groups] of guidePages.entries()){
  assert.equal(groups.length,3)
  for(const {name,stops} of groups){
   assert.ok(name.length>=2&&name.length<=5)
   assert.equal(stops.length,4)
   for(const s of stops){
    assert.ok(!seen.has(s.id)&&s.pt&&s.zh)
    seen.add(s.id)
    assert.equal(numberOfStop(s),String(seen.size).padStart(2,'0'))
    assert.equal(s,entryPoint(s.id))
    assert.equal(closestGuide(s.point),s)
    assert.equal(!!findWalk(s.id),page===0)
   }
   for(const [w,h] of [[214,170],[268,240],[350,164],[598,309],[700,357],[903,465],...duo.map(({width,height})=>[width,height])]){
    const positions=pinPositions(frameWalks(w,h,stops),stops)
    for(const [j,[x,y]] of positions.entries()){
     assert.ok(x>=22&&y>=22&&x<=w-22&&y<=h-22,name+' '+w+'×'+h)
     assert.ok(positions.slice(0,j).every(([u,v])=>Math.abs(x-u)>=44||Math.abs(y-v)>=44))
    }
   }
  }
 }
 assert.deepEqual(guidePages[0].flatMap(g=>g.stops),walks)
 assert.equal(seen.size,24)
 assert.deepEqual([...seen].sort(),[...walks,...landmarks,...fresh.map(entryPoint),entryPoint('sun-yat-sen')].map(s=>s.id).sort())
})
test('three new landmark arrivals have a full camera and four metres to run without stepping into traffic',async t=>{
  await Physics.init()
  const data=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
  const index=new CityIndex(data),heights=gradedRoads(data.roads),texture=new Texture()
  texture.userData.sharedSurface=true
  const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
  const mat={color:texture,arm:texture,normal:texture},mats={road:mat,slab:mat,walk:mat}
  const {resident,scenery}=napePreload(index,heights)
  const city=new Waterfront(scenery,kernel,mats),physics=new Physics()
  physics.sizePerson(1.98,.393)
  let zone,id=0
  try{
    for(const s of fresh.map(entryPoint))await t.test(s.id,()=>{
      const [x,z]=s.point
      const v=selectView(index,heights,{x,z,id:++id})
      if(!zone?.retain(v)){
        const old=zone
        zone=new Zone(v,kernel,mats,true,resident,city)
        physics.replace(zone.obstacles)
        old?.dispose()
      }
      const {district:d,altitude:a}=zone.data
      const h=surface(d,a,x,z,0)
      assert.equal(h.kind,'land',h.road?.zh||h.kind)
      assert.ok(!d.buildings.some(b=>b.base<2.1&&contains(x,z,b.points)),'inside a building')
      assert.deepEqual(resolveArrival(s,v,physics,()=>true),{x,y:walkFloor(x,z)??h.y,z})
      const p=new Walker(physics,x,z)
      p.place(x,z,walkFloor(x,z)??h.y)
      p.yaw=s.yaw
      assert.ok(physics.isClear(x,p.y,z,.38),'blocked at arrival')
      const camera=new PerspectiveCamera(56,1,.05,6200),chase=new ChaseCamera(),focus=new Vector3()
      chase.update(camera,focus,p,s,1.08,zone.obstacles,0)
      const distance=camera.position.distanceTo(focus)
      assert.ok(chase.safe&&distance>3.9&&camera.position.y>p.y+.9,'camera arm '+distance+' / eye '+camera.position.y)
      for(let i=0;i<64;i++){
        p.step({yaw:s.yaw,forward:1,run:true},1/60)
        const step=surface(d,a,p.x,p.z,p.ground)
        assert.equal(step.kind,'land')
        p.followGround(walkFloor(p.x,p.z)??step.y)
      }
      const across=Math.abs((p.x-x)*Math.cos(s.yaw)-(p.z-z)*Math.sin(s.yaw))
      const forward=(p.x-x)*Math.sin(s.yaw)+(p.z-z)*Math.cos(s.yaw)
      console.log(s.id,'arrival',x,z,'arm',distance.toFixed(3),'ran',forward.toFixed(3))
      assert.ok(across<.15&&Math.abs(p.y-p.ground)<.012)
      assert.ok(across<.15&&forward>4.3,'ran '+forward+' with lateral '+across)
    })
  }finally{zone?.dispose();city.dispose();physics.dispose()}
})
