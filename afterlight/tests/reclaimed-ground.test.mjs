import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Matrix4,Raycaster,Vector3} from 'three'
import {CityIndex,contains} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
import {projectToSegment} from '../src/world/types.ts'
import {zoneB} from '../src/roma/zone-b-data.ts'
import {createReclaimedGround} from '../src/roma/reclaimed-ground.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const {scenery}=napePreload(new CityIndex(city),gradedRoads(city.roads))
const closed=[...zoneB.parking,...zoneB.water,...zoneB.buildings]
const ways=scenery.roads.filter(r=>zoneB.roads.includes(r.id))
const markedClear=(x,z,margin)=>{
 assert.ok(contains(x,z,zoneB.grass.points),'outside the mapped grass '+[x,z])
 for(const f of closed)assert.ok(!contains(x,z,f.points),'reclaimed cover on '+f.id+' at '+[x,z])
 for(const r of ways)for(let i=1;i<r.points.length;i++){
   const a=r.points[i-1],b=r.points[i]
   if(x<Math.min(a[0],b[0])-5||x>Math.max(a[0],b[0])+5||z<Math.min(a[1],b[1])-5||z>Math.max(a[1],b[1])+5)continue
   assert.ok(projectToSegment(x,z,a,b).distance>r.width/2+margin,'too close to '+r.id+' at '+[x,z])
 }
}

test('Zone B ground retains textured clear land and cuts the five overlapping car parks, channels, buildings and service lanes',()=>{
 const g=createReclaimedGround(scenery)
 try{
  assert.equal(ways.length,40)
  const mesh=g.getObjectByName('Zona B · rough grass')
  assert.ok(mesh?.isMesh&&mesh.receiveShadow&&mesh.material.map.isDataTexture&&mesh.material.bumpMap)
  assert.ok(mesh.geometry.index.count<3000,'bounded overlay')
  const a=mesh.geometry.attributes.position,idx=mesh.geometry.index.array
  let area=0
  for(let i=0;i<idx.length;i+=3){
    const [u,v,w]=idx.slice(i,i+3)
    const x=a.getX(u),z=a.getZ(u),ax=a.getX(v)-x,az=a.getZ(v)-z,bx=a.getX(w)-x,bz=a.getZ(w)-z
    area+=(az*bx-ax*bz)/2
    markedClear(x+(ax+bx)/3,z+(az+bz)/3,.86)
  }
  assert.ok(area>53000&&area<57000,'clipped area in square metres '+area)
  for(let i=0;i<a.count;i++)markedClear(a.getX(i),a.getZ(i),.86)
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,3)
  const painted=([x,z])=>{ray.ray.origin.set(x,1,z);return ray.intersectObject(mesh,false).length!==0}
  // First three points are reachable on foot from MGM, beside the public parking polygon.
  for(const p of [[-460.334,381.08],[-460,401],[-465,414],[-441.5,459.5],[-670.1,434.4],[-627.4,514.4],[-762.6,516.1]])
    assert.ok(painted(p),'unpainted verge '+p)
  for(const p of [[-480,423],[-516,432],[-590,470],[-636,480],[-795,514],[-900,528],[-600,558],[-920,564],[-357,342],[-436,497],[-454.99,432.32]])
    assert.ok(!painted(p),'incorrect ground '+p)
 }finally{g.dispose()}
})

test('close vegetation uses one bounded instance draw, clears the access lanes and disappears at range',()=>{
 const g=createReclaimedGround(scenery)
 try{
  const tufts=g.getObjectByName('Zona B · tussocks')
  assert.ok(tufts?.isInstancedMesh)
  const origin=new Vector3(),m=new Matrix4()
  let observed=0
  for(const [x,z] of [[-460,401],[-416,375],[-675,380],[-638,615],[-929,555],[-870,390],[-300,302]]){
    g.update(origin.set(x,2,z),.3,.55)
    assert.ok(tufts.count<=1024&&tufts.count*tufts.geometry.index.count/3<=42000)
    for(let i=0;i<tufts.count;i++){
      tufts.getMatrixAt(i,m)
      const px=m.elements[12],pz=m.elements[14]
      assert.ok(Math.hypot(px-x,pz-z)<48)
      markedClear(px,pz,1.2)
      observed++
    }
  }
  assert.ok(observed>100,'nearby tuft coverage '+observed)
  g.update(origin.set(19,2,-5),0,0)
  assert.ok(!tufts.visible&&!g.visible)
 }finally{g.dispose()}
})

test('weather, approach, departure and shutdown reuse and release Zone B resources exactly once',()=>{
 const g=createReclaimedGround(scenery),resources=new Map(),camera=new Vector3(-465,2,414)
 const track=o=>{
   if(!o||resources.has(o))return
   resources.set(o,0);o.addEventListener('dispose',()=>resources.set(o,resources.get(o)+1))
 }
 const visit=()=>g.traverse(o=>{
   if(!o.isMesh)return
   track(o.geometry);track(o.material)
   if(o.isInstancedMesh)track(o)
   for(const k of ['map','bumpMap','aoMap','alphaMap'])track(o.material[k])
 })
 visit()
 const size=resources.size,mat=g.getObjectByName('Zona B · rough grass').material
 g.update(camera,0,0)
 const dry=mat.roughness
 g.update(camera,1,1)
 assert.ok(g.visible&&mat.roughness<dry-.2)
 for(let i=0;i<96;i++){
   g.update(camera.set(i%2?-670:25,1.88,i%2?436:-6),i/96,(i%16)/16)
   visit()
 }
 assert.equal(resources.size,size)
 g.dispose();g.dispose();g.update(camera,1,1)
 assert.ok(g.children.length===0&&[...resources.values()].every(n=>n===1))
 for(const source of [{...scenery,ground:undefined},{...scenery,ground:{...scenery.ground,parks:[]}}]){
   const empty=createReclaimedGround(source)
   empty.update(camera,1,1)
   assert.equal(empty.children.length,0)
   empty.dispose()
 }
})
