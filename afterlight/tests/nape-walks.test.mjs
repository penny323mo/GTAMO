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
import {walks,findWalk,walkFloor} from '../src/world/walks.ts'

test('a shared start can choose a public viewpoint but never supply coordinates',()=>{
  assert.ok(walks.length>=12)
  assert.equal(walks.length,new Set(walks.map(s=>s.id)).size)
  for(const s of walks){
    assert.equal(findWalk(s.id),s)
    assert.ok(s.pt&&s.zh&&s.region&&Number.isFinite(s.pitch+s.yaw))
    assert.match(s.id,/^[a-z-]+$/)
  }
  for(const id of ['0,0','constructor','__proto__','https://invalid.example',null,''])assert.equal(findWalk(id),undefined)
})

test('all walks start on open ground with the full third person camera and four metres of running room',async t=>{
  await Physics.init()
  const data=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
  const index=new CityIndex(data),heights=gradedRoads(data.roads),texture=new Texture()
  texture.userData.sharedSurface=true
  const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
  const mat={color:texture,arm:texture,normal:texture},mats={road:mat,slab:mat,walk:mat}
  const {resident,scenery}=napePreload(index,heights)
  const city=new Waterfront(scenery,kernel,mats),physics=new Physics()
  physics.sizePerson(1.98,.37)
  let zone,id=0
  try{
    for(const s of walks)await t.test(s.id,()=>{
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
      const p=new Walker(physics,x,z)
      p.place(x,z,walkFloor(x,z)??h.y)
      p.yaw=s.yaw
      assert.ok(physics.isClear(x,p.y,z,.38),'blocked at arrival')
      const camera=new PerspectiveCamera(56,1,.05,6200),chase=new ChaseCamera(),focus=new Vector3()
      chase.update(camera,focus,p,s,1.08,zone.obstacles,0)
      const distance=camera.position.distanceTo(focus)
      assert.ok(chase.safe&&distance>3.1&&camera.position.y>p.y+.9,'camera arm '+distance+' / eye '+camera.position.y)
      for(let i=0;i<64;i++){
        p.step({yaw:s.yaw,forward:1,run:true},1/60)
        const step=surface(d,a,p.x,p.z,p.ground)
        assert.notEqual(step.kind,'sea')
        p.followGround(walkFloor(p.x,p.z)??step.y)
      }
      const across=Math.abs((p.x-x)*Math.cos(s.yaw)-(p.z-z)*Math.sin(s.yaw))
      const forward=(p.x-x)*Math.sin(s.yaw)+(p.z-z)*Math.cos(s.yaw)
      assert.ok(across<.15&&forward>4,'ran '+forward+' with lateral '+across)
    })
  }finally{zone?.dispose();city.dispose();physics.dispose()}
})
