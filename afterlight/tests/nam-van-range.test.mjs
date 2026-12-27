import test from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {Frustum,Matrix4,PerspectiveCamera,Vector3} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads,surface} from '../src/world/street.ts'
import {createLakeYards} from '../src/roma/lake-yards.ts'
import {createPublicWalks} from '../src/roma/public-walks.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const alt=gradedRoads(city.roads),{scenery}=napePreload(new CityIndex(city),alt)

function yard(t){
 const g=createLakeYards(scenery)
 t.after(()=>g.dispose())
 g.updateMatrixWorld(true)
 return g
}

test('visible lake yards remain through both ends of the 415 m boundary on a real street',t=>{
 const g=yard(t),deck=g.getObjectByName('Lake yards · asphalt')
 const camera=new PerspectiveCamera(59,1902/1170,.055,6200)
 const frustum=new Frustum(),proj=new Matrix4()
 let previous
 for(const x of [-1911,-1913,-1911]){
  assert.equal(surface(city,alt,x,330,0).kind,'road')
  camera.position.set(x,1.5,330);camera.lookAt(-1308,.01,430)
  camera.updateMatrixWorld()
  frustum.setFromProjectionMatrix(proj.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  assert.ok(frustum.intersectsObject(deck))
  g.update(camera.position,x===-1913?1:0,x===-1913?1:0)
  const meshes=[]
  g.traverseVisible(o=>{if(o.isMesh&&o.material.opacity>0)meshes.push(o.uuid)})
  assert.ok(meshes.length>=4&&meshes.includes(deck.uuid),'whole car park lost at '+x)
  if(previous)assert.deepEqual(previous,meshes)
  previous=meshes
  assert.equal(deck.material.roughness<.5,x===-1913)
 }
})

test('the lakeside path and return retain both paving and planting through the former 490 m cut',t=>{
 const walks=createPublicWalks(scenery)
 t.after(()=>walks.dispose())
 for(const d of [489,491,489]){
   walks.update(new Vector3(-1236+d,1.74,342),0,.8)
   for(const label of ['inlet edge','green corridor approach','low planting']){
     const m=walks.getObjectByName('Nam Van · '+label)
     assert.ok(m?.visible&&m.material.opacity===1,label+' missing at '+d)
   }
 }
})

test('each ground layer has a continuous reversible fade, bounded rendering and stable resources',t=>{
 const g=yard(t),walks=createPublicWalks(scenery),p=new Vector3()
 t.after(()=>walks.dispose())
 const core=walks.children.filter(m=>m.isMesh&&/^Nam Van · (inlet edge|green corridor approach|low planting)$/.test(m.name))
 assert.equal(core.length,3)
 const lists=[[g,g.children,-1497,430],[walks,core,-1236,342]]
 for(const [group,items,origin,z] of lists){
   const states=items.map(m=>({m,id:m.material.uuid,version:m.material.version,mesh:m.geometry.uuid,alpha:[],mixed:0}))
   for(const direction of [1,-1])for(let i=0;i<=1100;i++){
     const d=direction>0?i:1100-i
     group.update(p.set(origin-d,1.7,z),.7,.3,0)
     for(const s of states){
       const {m}=s,mat=m.material,value=group.visible&&m.visible?mat.opacity:0
       assert.ok(value>=0&&value<=1&&mat.depthWrite&&!mat.transparent)
       if(direction>0){
         const step=(s.alpha[d-1]??1)-value
         assert.ok(step>=0&&step<.052,m.name+' changes by '+step+' at '+d)
         if(value>0&&value<1){assert.ok(mat.alphaHash);s.mixed++}
         s.alpha.push(value)
       }else assert.equal(value,s.alpha[d],m.name)
       if(d<=40)assert.equal(value,1)
       if(d>=1060)assert.equal(value,0)
       assert.ok(mat.uuid===s.id&&m.geometry.uuid===s.mesh&&mat.version===s.version)
     }
   }
   assert.ok(states.every(s=>s.mixed>=30))
 }
})
