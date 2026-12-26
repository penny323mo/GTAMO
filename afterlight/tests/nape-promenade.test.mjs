import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Raycaster} from 'three'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {CityIndex} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
import {projectToSegment} from '../src/world/types.ts'
import {createPublicWalks} from '../src/roma/public-walks.ts'
const data=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const {scenery}=napePreload(new CityIndex(data),gradedRoads(data.roads))
test('Jardim das Artes retains its widened brick link, the cross paths and 12 metre northern crossing',()=>{
 const scene=createPublicWalks(scenery)
 try{
  scene.update(new Vector3(-479,1.64,-285),0,0)
  scene.updateMatrixWorld(true)
  const red=scene.getObjectByName('藝園 · red pavers')
  assert.ok(red?.isMesh&&red.material.map?.isTexture&&red.material.bumpMap?.isTexture)
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,4)
  for(let i=-58;i<=58;i++){
    ray.ray.origin.set(-479.13+i/10,1,-288.2)
    assert.ok(ray.intersectObject(red,false).length,'missing paving at '+i)
  }
  const crossing=scene.getObjectByName('藝園 · crossings')
  assert.ok(crossing?.isMesh)
  const a=crossing.geometry.attributes.position
  const list=[]
  for(let i=0;i<a.count;i++)if(a.getZ(i)<-292)list.push(a.getX(i))
  assert.ok(Math.abs(Math.max(...list)-Math.min(...list)-12)<.025)
  for(const id of [1445982402,421505302,1031306884,709204020]){
    const {points}=data.paths.find(p=>p.id===id)
    for(const o of scene.colliders)for(let j=1;j<points.length;j++)
      assert.ok(projectToSegment(o.x,o.z,points[j-1],points[j]).distance>.65+Math.hypot(o.width,o.depth)/2,'blocked '+id+' by '+JSON.stringify(o))
  }
 }finally{scene.dispose()}
})
test('trees never sprout on vehicle lanes, public footways or a marked starting corridor',()=>{
 const f=createPublicWalks(scenery)
 try{
  assert.ok(f.trees.length>100)
  for(const {x,z} of f.trees){
    for(const r of [...scenery.roads,...scenery.ground.paths]){
      if(r.tunnel||r.bridge||r.layer!==0)continue
      for(let i=1;i<r.points.length;i++){
        const a=r.points[i-1],b=r.points[i]
        if(Math.min(a[0],b[0])>x+12||Math.max(a[0],b[0])<x-12||Math.min(a[1],b[1])>z+12||Math.max(a[1],b[1])<z-12)continue
        const d=projectToSegment(x,z,a,b).distance
        assert.ok(d>r.width*.5+.28,'tree '+[x,z]+' in '+r.id)
      }
    }
  }
 }finally{f.dispose()}
})
test('moving between three promenades reuses meshes, changes wet roughness and frees resources once',()=>{
 const f=createPublicWalks(scenery),resources=new Map()
 const remember=o=>{
  if(!o||resources.has(o))return
  resources.set(o,0)
  o.addEventListener('dispose',()=>resources.set(o,resources.get(o)+1))
 }
 const visit=()=>f.traverse(o=>{
  if(!o.isMesh)return
  remember(o.geometry);remember(o.material)
  for(const key of ['map','alphaMap','aoMap','bumpMap'])remember(o.material[key])
  if(o.isInstancedMesh)remember(o)
 })
 visit()
 const n=resources.size,tiles=f.getObjectByName('藝園 · red pavers').material
 const dry=tiles.roughness
 f.update(new Vector3(-479,2,-271),1,1)
 assert.ok(tiles.roughness<dry-.2)
 for(let i=0;i<360;i++){
   const [x,z]=[[-479,-270],[-715,-272],[202,84],[-503,372],[25,-11]][i%5]
   f.update(new Vector3(x,1.7,z),i/360,(i/32)%1)
   visit()
 }
 assert.equal(resources.size,n)
 f.dispose();f.dispose()
 assert.ok([...resources.values()].every(v=>v===1))
})
