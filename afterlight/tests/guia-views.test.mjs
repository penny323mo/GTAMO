import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {PerspectiveCamera,Raycaster,Texture,Vector3} from 'three'
import {Physics} from '../src/sim/physics.ts'
import {Walker} from '../src/sim/walk.ts'
import {footprint,trails} from '../src/roma/guia-survey.ts'
import {projectToSegment} from '../src/world/types.ts'
import {walkFloor} from '../src/world/walks.ts'
import {CityIndex} from '../src/world/index.ts'
import {gradedRoads,makeKernel} from '../src/world/street.ts'
import {napePreload,selectView} from '../src/world/district.ts'
import {Waterfront,Zone} from '../src/render/zone.ts'
import {landmarkEyes} from '../tools/roma/landmark-eyes.mjs'

const cases=[
 [230576210,'guia-wall','guia-upper-roof',[48.27,85.64,-842.93],[46.3,93.2,-862.19]],
 [1046208156,'guia-leaves','guia-upper-flat',[108.613,1.64,-789.608],[52.482,93.2,-853.97]]
]
const eye=key=>{
 const rows=landmarkEyes.filter(([k])=>k===key)
 assert.equal(rows.length,1,key)
 return rows[0]
}

for(const [id,control,extra,from,to] of cases)test('keep the obscured '+id+' eye and add a distinct upper-court sightline',()=>{
 assert.deepEqual(eye(control).slice(1),[from,to])
 assert.notDeepEqual(eye(extra)[1],from)
})

function walk(physics,route,fps,run){
 const [x,z]=route[0],walker=new Walker(physics,x,z)
 walker.place(x,z,walkFloor(x,z)??0)
 let frames=0,worst=0
 for(const [u,v]of route){
  let deadline=fps*60
  while(Math.hypot(u-walker.x,v-walker.z)>.10){
   assert.ok(--deadline,'blocked towards '+[u,v])
   const d=Math.hypot(u-walker.x,v-walker.z)
   walker.step({yaw:Math.atan2(u-walker.x,v-walker.z),forward:Math.min(1,d/.3),run:run&&d>1.1},1/fps)
   const height=walkFloor(walker.x,walker.z)??0
   worst=Math.max(worst,Math.abs(height-walker.ground))
   walker.followGround(height)
   assert.ok(Math.abs(height-walker.y)<.002)
   frames++
  }
 }
 assert.ok(worst<=.14)
 return {frames,worst,end:walker.y}
}

// Match the WebKit district harness. Test the first rendered surface, including
// decorative walls and conservative foliage triangles, not only Rapier solids.
function trace(zone,id,name,control){
 const [,from,to]=eye(name),ring=footprint[id]
 const camera=new PerspectiveCamera(57,1060/636,.055,6200)
 camera.position.fromArray(from)
 camera.lookAt(new Vector3(...to))
 camera.updateMatrixWorld()
 zone.update(camera.position,0,0)
 zone.updateMatrixWorld(true)
 const meshes=[],fort=new Set(),ray=new Raycaster()
 zone.traverseVisible(o=>{if(o.isMesh)meshes.push(o)})
 zone.waterfront.guia.traverseVisible(o=>fort.add(o))
 const hits=[]
 for(const x of control?[0]:[-.18,0,.18])for(const y of control?[0]:[-.16,0,.16]){
  ray.setFromCamera({x,y},camera)
  const first=ray.intersectObjects(meshes,false)[0]
  assert.ok(first&&fort.has(first.object),name)
  const p=first.point
  const offset=Math.min(...ring.map((a,i)=>projectToSegment(p.x,p.z,a,ring[(i+1)%ring.length]).distance))
  if(control)assert.ok(offset>10,name)
  else{
   assert.ok(offset<.20&&p.y>90.2&&p.y<(id===230576210?94.43:92.88),name)
  }
  hits.push({x,y,offset,depth:first.distance})
 }
 return hits
}

test('walk from the western ascent into both Guia sightlines and back with the actual district',async t=>{
 const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
 const index=new CityIndex(city),heights=gradedRoads(city.roads)
 const {scenery,resident}=napePreload(index,heights)
 await Physics.init()
 const physics=new Physics(),kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
 const texture=new Texture()
 texture.userData.sharedSurface=true
 const material={color:texture,arm:texture,normal:texture}
 const surfaces={road:material,walk:material,slab:material}
 const water=new Waterfront(scenery,kernel,surfaces)
 // The whole route lies within a single 220 m district.
 const zone=new Zone(selectView(index,heights,{x:38,z:-844,id:1}),kernel,surfaces,true,resident,water)
 t.after(()=>{zone.dispose();water.dispose();physics.dispose();texture.dispose()})
 physics.replace(zone.obstacles)
 const path=[...trails[405470876].toReversed(),...trails[405470875].toReversed(),...trails[713990555],
  ...trails[543517902],...trails[248820801],...trails[755265988]]
 // The corner beyond the stairs is game geometry. No public footway is inferred.
 path.push([15.78,-848.89],[15.55,-855.4],[23.7,-856.8],[21.6,-870.6],[22.35,-872],
  [30,-873.21],[34.4,-873.4],[36.48,-860.3],[39,-853.7])
 for(const [id,control,extra] of cases){
  assert.ok(water.guia.claimed.has(id))
  const [x,y,z]=eye(extra)[1]
  for(const [u,v]of [[x,z],[x+.73,z],[x-.73,z],[x,z-.73],[x,z+.73]]){
   assert.equal(walkFloor(u,v),90)
   assert.equal(y,walkFloor(u,v)+1.64)
   assert.ok(physics.isClear(u,90,v,.36))
  }
  path.push([x,z])
  const [blocked]=trace(zone,id,control,true),hits=trace(zone,id,extra,false)
  assert.equal(hits.length,9)
  t.diagnostic(JSON.stringify({id,blocked,hits:hits.length,worstOffset:Math.max(...hits.map(h=>h.offset))}))
 }
 let frames=0,peak=0
 for(const reverse of [false,true])for(const fps of [30,60])for(const run of [false,true]){
  const result=walk(physics,reverse?path.toReversed():path,fps,run)
  assert.equal(result.end,reverse?0:90)
  frames+=result.frames
  peak=Math.max(peak,result.worst)
 }
 t.diagnostic(JSON.stringify({frames,peak,obstacles:zone.obstacles.length}))
})
