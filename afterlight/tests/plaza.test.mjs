import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Raycaster,Vector3} from 'three'
import {CityIndex,contains} from '../src/world/index.ts'
import {gradedRoads,surface} from '../src/world/street.ts'
import {plazaWays} from '../src/roma/plaza-data.ts'
const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const d=new CityIndex(city).select(-185,95,222)
const alt=gradedRoads(city.roads)
const routes=[402108665,692801652,692801655,1124912240]
const at=(id,t)=>{
 const [a,b]=plazaWays[id]
 return [a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]
}
const point=(x,z)=>surface(d,alt,x,z,0)
test('the pond and three lake spans are the same geometries as the worker snapshot and never reorient',()=>{
 assert.deepEqual(d.water.find(p=>p.id===402108664).points,plazaWays[402108664])
 assert.equal(Object.keys(plazaWays).length,28)
 for(const id of routes){
  const p=d.paths.find(p=>p.id===id);assert.ok(p.bridge);assert.deepEqual(p.points,plazaWays[id])
 }
})
test('a 31 cm radius pedestrian can traverse the garden axis on land, with a low crown and no hard step or curb in mid-span',()=>{
 for(const id of routes){
  let peak=0,last=0
  for(let i=0;i<=250;i++){
    const [x,z]=at(id,i/250),p=point(x,z)
    assert.equal(p.kind,'land',id+' @ '+i)
    assert.ok(Math.abs(last-p.y)<.09&&p.y>=.02&&p.y<1.2,id+' '+i+' '+p.y)
    last=p.y;peak=Math.max(peak,p.y)
  }
  assert.ok(last<.071)
  if(id===402108665)assert.ok(peak>.29&&peak<.81)
 }
 assert.equal(point(-190,107).kind,'sea')
 assert.equal(point(-190,181).kind,'sea')
 assert.equal(point(-149.6,81).kind,'road')
})
test('modelled deck follows the walkable arches within 8 mm, clear of posts and trees',async()=>{
 const {createPlaza}=await import('../src/roma/plaza.ts')
 const root=createPlaza()
 try{
  root.update(new Vector3(-185,1.68,110),0,0,0)
  root.updateMatrixWorld(true)
  const deck=root.getObjectByName('park · crossings')
  assert.ok(deck?.isMesh)
  const cast=new Raycaster(new Vector3(),new Vector3(0,-1,0))
  for(const id of routes)for(let i=1;i<80;i++){
    const [x,z]=at(id,i/80)
    cast.ray.origin.set(x,4,z)
    const hit=cast.intersectObject(deck,false)[0]
    assert.ok(hit&&Math.abs(hit.point.y-point(x,z).y)<.008,id+' bridge '+i)
    for(const o of root.colliders){
      const c=Math.cos(o.yaw),s=Math.sin(o.yaw),dx=x-o.x,dz=z-o.z
      const u=Math.abs(c*dx-s*dz),v=Math.abs(s*dx+c*dz)
      assert.ok(u>o.width/2+.32||v>o.depth/2+.32,JSON.stringify({id,x,z,o}))
    }
  }
  assert.ok(contains(-190,107,plazaWays[402108664]))
  for(let j=0;j<100;j++){
    const x=-186,z=87-j*1.236
    for(const o of root.colliders)assert.ok(Math.hypot(o.x-x,o.z-z)>.95)
  }
 }finally{root.dispose()}
})
test('repeated viewing, rain, night and fountain motion keep existing buffers and release all owned materials',async()=>{
 const {createPlaza}=await import('../src/roma/plaza.ts')
 const root=createPlaza(),resources=new Map()
 const remember=r=>{if(r&&!resources.has(r)){resources.set(r,0);r.addEventListener('dispose',()=>resources.set(r,resources.get(r)+1))}}
 const visit=()=>root.traverse(o=>{if(o.isMesh){remember(o.geometry);remember(o.material);remember(o.material.map);remember(o.material.normalMap);remember(o.material.alphaMap);if(o.isInstancedMesh)remember(o)}})
 visit();const count=resources.size
 assert.ok(root.colliders.length>40)
 const jets=root.getObjectByName('park · fountain')
 assert.ok(jets?.isMesh)
 root.update(new Vector3(-186,2,166),0,0,.2)
 const pos=jets.geometry.attributes.position,first=pos.array.slice()
 for(let j=1;j<120;j++){
   root.update(new Vector3(-186,2,210-140*Math.sin(j/42)),j/120,1-j/120,.2+j*.033)
   visit()
 }
 assert.notDeepEqual(pos.array,first)
 assert.equal(resources.size,count)
 root.dispose();root.dispose()
 assert.equal(root.children.length,0)
 for(const [o,c] of resources)assert.equal(c,1,(o.name||o.type)+' disposal')
})
