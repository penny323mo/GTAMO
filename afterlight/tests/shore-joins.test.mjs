import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Raycaster,Texture,Vector3} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {napePreload,selectView} from '../src/world/district.ts'
import {gradedRoads,makeKernel} from '../src/world/street.ts'
import {isMarineRoad,refineMarineRoads} from '../src/world/marine-roads.ts'
import {attachNamVan} from '../src/world/nam-van.ts'
import {clipNamVanBank} from '../src/world/nam-van-bank.ts'
import {attachCrossingTags} from '../src/world/crossing-tags.ts'
import {Zone,Waterfront} from '../src/render/zone.ts'

const data=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
await attachNamVan(data);await clipNamVanBank(data);attachCrossingTags(data)
data.roads=refineMarineRoads(data.roads)
const index=new CityIndex(data),h=gradedRoads(data.roads)
const {scenery,resident}=napePreload(index,h,data.roads.filter(isMarineRoad))
const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))

function scene(t){
  const tx=new Texture();tx.userData.sharedSurface=true
  const mat={color:tx,arm:tx,normal:tx},m={road:mat,walk:mat,slab:mat,grass:tx}
  const w=new Waterfront(scenery,kernel,m)
  let zone,id=0
  t.after(()=>{zone?.dispose();w.dispose();tx.dispose()})
  function enter(x,z){
    const live=selectView(index,h,{x,z,id:++id})
    if(!zone?.retain(live)){
      const old=zone
      zone=new Zone(live,kernel,m,true,resident,w)
      old?.dispose()
    }
    const eye=new Vector3(x,1.68,z)
    zone.update(eye,.25,.2);zone.updateMatrixWorld(true)
    const all=[]
    zone.traverseVisible(o=>{if(o.isMesh&&!o.isInstancedMesh)all.push(o)})
    return {zone,eye,all}
  }
  return {w,enter}
}

test('the real science centre survives the resident boundary, roundabout and a western round trip',t=>{
  const {w,enter}=scene(t)
  const assignments=[],geos=new Set()
  for(const [x,z] of [[300.73,465.13],[230.56,284.72],[232.34,424.16],[300,383],[300,387]]){
    const {zone,eye,all}=enter(x,z)
    const targets=[[244.53,12,511.94],[350.27,9,511.78]]
    if(x===300.73)targets.push([300.96,2,484.38])
    const parts=new Set()
    w.science?.traverseVisible(o=>{if(o.isMesh){parts.add(o);geos.add(o.geometry)}})
    for(const p of targets){
      const delta=new Vector3(...p).sub(eye)
      const hit=new Raycaster(eye,delta.clone().normalize(),0,delta.length()+.25).intersectObjects(all,false)[0]
      assignments.push([x,z,p[0],parts.has(hit?.object),hit?.object?.name])
    }
    assert.equal(!!zone.resident,z<=385)
  }
  console.log('science approach',JSON.stringify(assignments))
  assert.equal(assignments.length,11)
  assert.ok(assignments.every(a=>a[3]),'blocked or absent '+JSON.stringify(assignments.filter(a=>!a[3])))
  const {all}=enter(-1559,244)
  assert.ok(all.includes(w.tower.children[0]))
  const {zone,all:again}=enter(300.73,465.13)
  assert.ok(again.includes(w.science.children[0]))
  assert.ok(w.science.colliders.length>45&&w.science.colliders.every(c=>zone.obstacles.includes(c)))
  assert.ok([...geos].every(g=>again.some(m=>m.geometry===g)))
})
test('Sun Yat Sen planting overlays generic paving once across streams without changing the central walk',t=>{
  const {w,enter}=scene(t)
  for(const [x,z] of [[-445.5,255],[-515,271],[-622,311],[-445.5,255]]){
    const {all,zone}=enter(x,z)
    for(const [a,b,lawn] of [[-445.5,255,false],[-460,263,true],[-480,271,true],[-523,280,true]]){
      const hit=new Raycaster(new Vector3(a,.5,b),new Vector3(0,-1,0),0,.6).intersectObjects(all,false)
      if(lawn){
        assert.ok(w.verge?.children[0]&&hit[0]?.object===w.verge.children[0],JSON.stringify([x,z,a,b,hit[0]?.object.name]))
        assert.equal(hit.filter(e=>e.object===w.verge.children[0]).length,1)
      }else assert.equal(hit[0]?.object.material,zone.street.sidewalk)
    }
  }
})
