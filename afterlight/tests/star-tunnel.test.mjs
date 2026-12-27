// StarWorld first steps. OSM 1031306894 is closed both to vehicles and to
// pedestrians. Its two shared portal nodes do not define a street-level deck.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Raycaster,Texture,Vector3} from 'three'
import {Avenue} from '../src/render/avenue.ts'
import {Horizon} from '../src/render/horizon.ts'
import {pedestrianFloor} from '../src/life/pedestrian-floor.ts'
import {attachCrossingTags} from '../src/world/crossing-tags.ts'
import {napePreload,selectView} from '../src/world/district.ts'
import {CityIndex} from '../src/world/index.ts'
import {refineMarineRoads} from '../src/world/marine-roads.ts'
import {attachNamVan} from '../src/world/nam-van.ts'
import {clipNamVanBank} from '../src/world/nam-van-bank.ts'
import {drivable,StreetNetwork} from '../src/world/network.ts'
import {gradedRoads,makeKernel,ribbonData,roadAt,surface} from '../src/world/street.ts'
import {findWalk} from '../src/world/walks.ts'

test('StarWorld closed tunnel stays below the walk in near, distant and NPC surfaces',async t=>{
  const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
  await attachNamVan(city)
  await clipNamVanBank(city)
  attachCrossingTags(city)
  city.roads=refineMarineRoads(city.roads)
  const target=1031306894,tunnel=city.roads.find(r=>r.id===target)
  assert.deepEqual([tunnel.kind,tunnel.tunnel,tunnel.layer,tunnel.access,tunnel.foot],['service',true,-1,'no','no'])
  assert.deepEqual(tunnel.nodes,[9505105715,9505105698])
  const alt=gradedRoads(city.roads),graph=new StreetNetwork(city)
  assert.ok(!drivable(tunnel))
  for(const id of tunnel.nodes){
    assert.equal(alt.get(id),0,'do not lower either surface junction')
    assert.equal(graph.edgesFrom(id).length,0,'no route via the closed service lane')
  }
  // Replay the measured WebKit path, not a camera guess. The forward
  // component was 4.04059 m. The lateral motion was 0.10361 m.
  const [x,z]=findWalk('star').point
  assert.deepEqual([x,z],[-479.15,-287.5])
  const end=[-477.86283877827225,-283.6685094423592]
  const index=new CityIndex(city),view=selectView(index,alt,{id:1,x,z})
  const {district,altitude}=view,{scenery}=napePreload(index,alt)
  const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
  // Do not hide a working grade or another category of road. In particular,
  // accessibility on its own must never delete the adjacent service strips.
  const graded=new Map(alt).set(tunnel.nodes[1],-4.5)
  for(const [road,heights] of [[tunnel,graded],[{...tunnel,access:''},alt],[{...tunnel,foot:'yes'},alt],
    [{...tunnel,kind:'primary'},alt],[{...tunnel,layer:0,tunnel:false},alt]]){
    const strip=ribbonData(kernel,road,heights,-road.width/2,road.width/2)
    assert.equal(strip.length,14)
    assert.equal(strip[8],heights.get(tunnel.nodes[1]))
  }
  const tex=new Texture()
  tex.userData.sharedSurface=true
  const m={color:tex,arm:tex,normal:tex}
  const street=new Avenue(view,kernel,{road:m,slab:m,walk:m})
  const roadIds=[target,1031306888,408278871]
  const horizon=new Horizon({...scenery,roads:scenery.roads.filter(r=>roadIds.includes(r.id)),
    buildings:scenery.buildings.filter(b=>b.id===205784478)},kernel,new Set())
  t.after(()=>{street.dispose();horizon.dispose();tex.dispose()})
  street.updateMatrixWorld(true);horizon.updateMatrixWorld(true)
  const far=horizon.getObjectByName('NAPE road continuations')
  assert.ok(far)
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,.5)
  const floor=pedestrianFloor(view)({x,z,y:0,plan:{}})
  assert.ok(floor)
  const faults={surface:0,nearest:0,pavement:0,horizon:0,npc:0}
  for(let i=0;i<=100;i++){
    const u=x+(end[0]-x)*i/100,v=z+(end[1]-z)*i/100
    const contact=surface(district,altitude,u,v,0)
    if(contact.kind!=='land'||contact.y!==0)faults.surface++
    if(roadAt(district,u,v)?.road.id===target)faults.nearest++
    if(![0,80,81,90,100].includes(i))continue
    ray.ray.origin.set(u,.25,v)
    const near=ray.intersectObject(street,true)[0]?.point.y
    assert.ok(Number.isFinite(near),'missing pavement')
    if(Math.abs(near-(i===100?-.019:-.014))>.0001)faults.pavement++
    if(ray.intersectObject(far,false).length)faults.horizon++
    if(Math.abs(near-floor(u,v))>.001)faults.npc++
  }
  // The flanking at-grade service lanes must not disappear.
  for(const [u,v,way] of [[-506,-282.48,1031306888],[-308,-282.75,408278871]]){
    assert.equal(surface(district,altitude,u,v,0).road?.id,way)
    ray.ray.origin.set(u,.25,v)
    assert.ok(ray.intersectObject(far,false).length)
  }
  assert.deepEqual(faults,{surface:0,nearest:0,pavement:0,horizon:0,npc:0})
})
