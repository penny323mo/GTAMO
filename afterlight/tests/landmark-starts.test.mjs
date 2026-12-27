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
import {projectToSegment} from '../src/world/types.ts'
import {resolveArrival} from '../src/life/arrival.ts'
const expected={"science":708558333,"grand-lisboa":823044814,"ferreira":1060223405,"lisboa":422413313,"macau-tower":1461842507,"tower-venue":578626216,"wynn-lake":709213451,"nam-van":1461842507}

test('both starts inside the park say Parque, with Alameda reserved for the road',()=>{
 const north=entryPoint('alameda'),south=entryPoint('garden')
 assert.match(north.pt,/^Parque Dr\. Carlos/)
 assert.match(south.pt,/^Parque Dr\. Carlos/)
 assert.match(north.zh,/宋玉生公園/)
 assert.match(south.zh,/宋玉生公園/)
 assert.notEqual(north.zh,south.zh)
})
test('each public link resolves on a mapped walk without replacing a saved guide stop',()=>{
 const data=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
 for(const [key,id] of Object.entries(expected)){
   const visit=entryPoint(key)
   assert.ok(visit&&visit.id===key&&visit.zh&&visit.pt,key)
   assert.equal(findWalk(key),undefined)
   const path=data.paths.find(b=>b.id===id)
   assert.ok(path.kind==='footway'&&!path.bridge&&!path.tunnel&&path.layer===0)
   const d=Math.min(...path.points.slice(1).map((q,i)=>projectToSegment(...visit.point,path.points[i],q).distance))
   assert.ok(d<.012,'off the footway '+[id,d])
 }
 assert.equal(entryPoint('constructor'),undefined)
 assert.equal(entryPoint('300,0'),undefined)
 assert.equal(entryPoint('https://example.com'),undefined)
})

test('all public arrivals have a full camera and four metres to run without stepping into traffic',async t=>{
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
    for(const s of Object.keys(expected).map(entryPoint))await t.test(s.id,()=>{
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
      assert.ok(across<.15&&forward>4.3,'ran '+forward+' with lateral '+across)
    })
  }finally{zone?.dispose();city.dispose();physics.dispose()}
})
