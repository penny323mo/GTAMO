import test from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {Vector3,Raycaster} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
import {projectToSegment} from '../src/world/types.ts'
import {createPublicWalks} from '../src/roma/public-walks.ts'
import * as stops from '../src/roma/amaral-stops.ts'
import {Form} from '../src/roma/furnish-form.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const {scenery}=napePreload(new CityIndex(city),gradedRoads(city.roads))
const way=scenery.ground.paths.find(p=>p.id===751608924)
const [east,west]=way.points
const at=([x,z])=>new Vector3(x,.18,z)
const tangent=at(east).sub(at(west)).normalize()
const inward=new Vector3(tangent.z,0,-tangent.x)
const down=new Vector3(0,-1,0)
test('G is tied into the existing limestone footway with no new lane or gap behind the cases',t=>{
 const district=createPublicWalks(scenery)
 t.after(()=>district.dispose())
 const tiles=district.getObjectByName('NAPE · limestone wave')
 assert.ok(tiles.material.map&&tiles.material.bumpMap===tiles.material.map)
 district.update(at(west),0,0,0);district.updateMatrixWorld(true)
 assert.ok(tiles.visible)
 const reaches=p=>new Raycaster(p,down,0,.2).intersectObject(tiles,false)[0]?.point.y
 let samples=0
 for(let i=1;i<74;i++){
  const p=at(east).lerp(at(west),i/74)
  for(const d of [-1.17,0,1.17]){
   const h=reaches(p.clone().addScaledVector(inward,d))
   assert.ok(h>-.014&&h<.015,'missing stone at '+i+' / '+d)
   samples++
  }
  assert.equal(reaches(p.clone().addScaledVector(inward,1.26)),undefined)
 }
 const u=new Vector3(5.4,0,-1.23).normalize(),n=new Vector3(u.z,0,-u.x)
 for(let i=-12;i<=12;i++){
  const edge=at([-916.16,-325.75]).addScaledVector(u,i*.25).addScaledVector(n,2.08)
  for(let j=1;j<=10;j++){
   assert.ok(Number.isFinite(reaches(edge.clone().addScaledVector(n,j*.1))))
   samples++
  }
 }
 const dry=tiles.material.roughness
 district.update(at(east),.38,1,0)
 assert.ok(tiles.visible&&tiles.material.roughness<dry)
 t.diagnostic(JSON.stringify({samples}))
})
test('only the registered G segment is surfaced and all added stone stays out of road ribbons',t=>{
 const build=d=>{
  const f=new Form();stops.paveG(d,f)
  if(f.empty)return null
  const g=f.geometry();t.after(()=>g.dispose());return g
 }
 const g=build(scenery),v=g.attributes.position
 assert.ok(v.count>=12&&v.count<=80)
 let clearance=Infinity
 for(let i=0;i<v.count;i++)for(const r of city.roads){
  if(r.tunnel||r.bridge||r.layer)continue
  for(let j=1;j<r.points.length;j++){
   const gap=projectToSegment(v.getX(i),v.getZ(i),r.points[j-1],r.points[j]).distance-r.width/2
   clearance=Math.min(clearance,gap)
  }
 }
 assert.ok(clearance>.1,String(clearance));t.diagnostic(JSON.stringify({clearance}))
 const altitude=new Map(scenery.altitude);altitude.set(way.nodes[1],.1)
 for(const d of [{altitude},{ground:undefined},{roads:scenery.roads.filter(r=>r.id!==755010905)},
    {roads:scenery.roads.filter(r=>r.id!==799257721)},
    {roads:scenery.roads.map(r=>r.id===799257721?{...r,width:8}:r)},
    ...[{width:2.41},{points:[[-910.41,-330.83],...way.points.slice(1)]},{layer:1},{bridge:true},{tunnel:true}]
    .map(edit=>({ground:{...scenery.ground,paths:scenery.ground.paths.map(p=>p===way?{...p,...edit}:p)}}))]){
  assert.equal(build({...scenery,...d}),null)
 }
})
