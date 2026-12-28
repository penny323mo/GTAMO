import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Texture,Vector3,Raycaster,PerspectiveCamera,Vector2} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {gradedRoads,makeKernel,surface} from '../src/world/street.ts'
import {napePreload,selectView} from '../src/world/district.ts'
import {ChaseCamera} from '../src/render/chase.ts'
import {entryPoint,walkFloor} from '../src/world/walks.ts'
import {Waterfront,Zone} from '../src/render/zone.ts'
import {Physics} from '../src/sim/physics.ts'

const ids=[405596035,405596040,405596045,405596046]
const data=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const sites=ids.map(id=>data.buildings.find(b=>b.id===id))
const paths=new Set([405596034,405596036,405596037,405596041,405596047,405596051,
  405596052,405596053,405596054,421505279,421505308,525050162])
const meshes=g=>{const m=[];g.traverseVisible(o=>{if(o.isMesh)m.push(o)});return m}
function testView(t,kernel){
 const city=new CityIndex(data),levels=gradedRoads(data.roads)
 const {resident,scenery}=napePreload(city,levels)
 const tex=new Texture();tex.userData.sharedSurface=true
 const m={color:tex,normal:tex,arm:tex},mats={road:m,slab:m,walk:m}
 const hold=new Waterfront(scenery,kernel,mats)
 const s=entryPoint('wynn'),[x,z]=s.point
 const zone=new Zone(selectView(city,levels,{x,z,id:1}),kernel,mats,true,resident,hold)
 const camera=new PerspectiveCamera(59,1902/1170,.055,6200),target=new Vector3(),arm=new ChaseCamera()
 const {district,altitude}=zone.data,y=walkFloor(x,z)??surface(district,altitude,x,z,0).y
 arm.update(camera,target,{x,y,z,ground:y,yaw:s.yaw},s,1.2630560311/1.26,zone.obstacles,0)
 camera.updateMatrixWorld(true)
 zone.update(camera.position,0,0);zone.updateMatrixWorld(true)
 t.after(()=>{zone.dispose();hold.dispose();tex.dispose()})
 return {hold,zone,camera}
}
function* walking(){
 for(const r of data.paths){
  if(!paths.has(r.id))continue
  for(let i=1;i<r.points.length;i++){
   const [a,b]=r.points[i-1],[c,d]=r.points[i],n=Math.ceil(Math.hypot(c-a,d-b)/.2)
   for(let j=(i===1?0:1);j<=n;j++)yield {id:r.id,x:a+(c-a)*j/n,z:b+(d-b)*j/n}
  }
 }
}

test('four separate surveyed covers replace all storeys at the Wynn approach',async t=>{
 const {zone,hold,camera}=testView(t,await makeKernel(readFileSync('public/ribbon.wasm')))
 const scope=zone.block.solids.filter(b=>ids.includes(b.id))
 const parts=hold.artsShelters?meshes(hold.artsShelters):meshes(zone.block)
 const ray=new Raycaster(),old=[],hits=[]
 for(let a=0;a<5;a++)for(let b=0;b<5;b++){
  // Fixed projected rectangle from the original 156 x 96 street mask.
  ray.setFromCamera(new Vector2(2*25*(a+.5)/5/156-1,1-2*62*(b+.5)/5/96),camera)
  ray.far=38
  const hit=ray.intersectObjects(parts,false)[0]
  if(!hit)continue
  hits.push([a,b]);if(hit.point.y>5.3)old.push([a,b,hit.point.y])
 }
 t.diagnostic(JSON.stringify({ordinary:scope.map(b=>[b.id,b.height]),shots:25,upper:old.length,hits:hits.length}))
 assert.equal(old.length,0)
 assert.equal(scope.length,0)
 assert.ok(hits.length>0,'low site was hidden')
 assert.deepEqual([...hold.artsShelters.claimed],ids)
 for(const id of ids)assert.ok(hold.claimed.has(id)&&!hold.horizon.visibleBuilding(id))
 for(const wall of hold.artsShelters.colliders)assert.equal(zone.obstacles.filter(o=>o===wall).length,1)
})

test('twelve mapped park paths clear the low walls, including the door approach',async t=>{
 const {zone,hold}=testView(t,await makeKernel(readFileSync('public/ribbon.wasm')))
 await Physics.init()
 const w=new Physics();t.after(()=>w.dispose())
 const group=hold.artsShelters
 const walls=group?.colliders??zone.block.colliders.filter(b=>ids.includes(b.id))
 assert.ok(walls.length>0)
 w.replace(walls);w.sizePerson(1.98,.37)
 const touched=new Set(),bad=new Set(),badGeo=new Set(),ray=new Raycaster()
 const list=group?meshes(group):meshes(zone.block)
 let samples=0
 const v=new Vector3(0,1,0),p=new Vector3()
 for(const {id,x,z} of walking()){
  samples++;touched.add(id)
  if(!w.isClear(x,0,z,.37))bad.add(id)
  if(!group)continue
  ray.set(p.set(x,.01,z),v);ray.far=2.02
  if(ray.intersectObjects(list,false).length)badGeo.add(id)
 }
 t.diagnostic(JSON.stringify({samples,paths:touched.size,bad:[...bad],overhead:[...badGeo]}))
 assert.equal(touched.size,paths.size)
 assert.deepEqual([...bad],[])
 assert.deepEqual([...badGeo],[])
})
