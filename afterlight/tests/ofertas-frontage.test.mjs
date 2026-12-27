import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Box3,Raycaster,Vector3} from 'three'
import {createSightline} from '../src/roma/sightline.ts'
import {contains} from '../src/world/index.ts'
import {projectToSegment} from '../src/world/types.ts'
import {Physics} from '../src/sim/physics.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const hall=city.buildings.find(b=>b.id===192179909)
const build=b=>{const g=createSightline([b]);g.update(new Vector3(159,1.65,-3),0,0);g.updateMatrixWorld(true);return g}
const g=build(hall),hallRoot=g.getObjectByName('roma:museum')
const actual=(name,root=g)=>{const o=root.getObjectByName(name);assert.ok(o,name);return o}
const cast=(o,p,d,length=200)=>new Raycaster(new Vector3(...p),new Vector3(...d).normalize(),0,length).intersectObject(o,true)
const bounds=o=>new Box3().setFromObject(o)
after(()=>g.dispose())

test('southern exhibition face has its own recessed display, bounded three-dimensional relief and no image map',()=>{
 const m=actual('museum:harbour-relief')
 const box=bounds(m),size=box.getSize(new Vector3())
 assert.ok(size.x>26&&size.x<26.35&&size.y>=12.48&&size.y<12.55)
 assert.ok(size.z>.068&&size.z<.5&&box.min.z>64.61&&box.max.z<65.12)
 assert.ok(box.min.y>=4.49&&box.max.y<20.8)
 assert.ok(!m.material.map&&m.geometry.getAttribute('color'))
 assert.ok(cast(m,[184,10,75],[0,0,-1]).length>=1)
 assert.ok(!cast(m,[184,1.6,75],[0,0,-1]).length)
})

test('the north return, street lintel, dark eastern screen and public route remain distinct',()=>{
 const finish=actual('museum:stone-returns'),court=actual('museum:east-screen')
 assert.ok(cast(finish,[179,10,-78],[0,0,1],6).length)
 assert.ok(cast(finish,[179,2,-78],[0,0,1],6).length)
 assert.ok(cast(finish,[180,1.67,-1.48],[0,1,0],2.84).length)
 assert.ok(cast(court,[198,9,-6],[ -1,0,0],6.25).length)
 assert.ok(!cast(hallRoot,[149,1.67,-1.48],[1,0,0],48).length)
 assert.ok(!cast(hallRoot,[161.12,1.67,73.53],[1,0,0],36).length)
})

test('the paired trellises stay over the cultural square planting and outside every path',async()=>{
 const square=actual('roma:ofertas-square')
 const columns=g.colliders.filter(b=>b.x>200&&b.height>9)
 assert.ok(columns.length>=8&&columns.length<=24)
 const lawns=[692801656,692801659].map(id=>city.parks.find(p=>p.id===id))
 for(const lawn of lawns)assert.ok(columns.filter(b=>contains(b.x,b.z,lawn.points)).length>=4)
 for(const b of columns){
   assert.ok(cast(square,[b.x,.2,b.z],[0,1,0],21).length)
   for(const r of [...city.paths,...city.roads].filter(r=>!r.bridge&&!r.tunnel&&!r.layer))
     for(let i=1;i<r.points.length;i++)
       assert.ok(projectToSegment(b.x,b.z,r.points[i-1],r.points[i]).distance>r.width*.5+.65,'post intrudes on '+r.id)
 }
 await Physics.init();const physics=new Physics()
 try{
   physics.replace(g.colliders)
   for(const col of columns)assert.ok(!physics.isClear(col.x,0,col.z))
   for(const id of [722739510,722739503,417921687,708184736,722739508,708184476,417921689,708184471]){
     const r=city.paths.find(r=>r.id===id)
     for(let i=1;i<r.points.length;i++)for(let k=0;k<=80;k++){
       const [x,z]=r.points[i].map((v,j)=>v*k/80+r.points[i-1][j]*(1-k/80))
       assert.ok(physics.isClear(x,0,z),'blocked '+[id,x,z])
     }
   }
 }finally{physics.dispose()}
})

test('new work stays on the verified pack and rejects moved, restaged or incomplete geometry',()=>{
 const shifted=structuredClone(hall);shifted.points[3][0]+=.4
 for(const b of [shifted,{...hall,height:25},{...hall,points:hall.points.slice(1)},{...hall,base:3}]){
   const other=build(b)
   try{
     assert.equal(other.getObjectByName('museum:harbour-relief'),undefined)
     assert.equal(other.getObjectByName('roma:ofertas-square'),undefined)
   }finally{other.dispose()}
 }
})

test('detail is culled, weather responds, frame costs are bounded and GPU resources release once',()=>{
 const source=JSON.stringify(hall),copy=build(hall),m=actual('museum:harbour-relief',copy)
 function count(x){
   copy.update(new Vector3(x,1.7,-3),0,0)
   let batches=0,faces=0
   for(const name of ['roma:museum','roma:ofertas-square'])actual(name,copy).traverseVisible(o=>{
     if(!o.isMesh)return
     batches++
     const geom=o.geometry
     for(const key of ['position','normal'])assert.ok(geom.getAttribute(key).array.every(Number.isFinite))
     faces+=(geom.index?.count??geom.getAttribute('position').count)/3*(o.isInstancedMesh?o.count:1)
   })
   return {batches,faces}
 }
 const near=count(160),far=count(475)
 assert.ok(near.batches<=20&&far.batches<=17)
 assert.ok(near.faces<=7408+18000&&far.faces<=5440+5000&&near.faces>far.faces)
 const rough=m.material.roughness
 copy.update(new Vector3(158,1.7,-8),1,1)
 assert.ok(m.material.roughness<rough-.03)
 let disposed=0
 for(const r of [m.geometry,m.material])r.addEventListener('dispose',()=>disposed++)
 copy.dispose();copy.dispose();assert.equal(disposed,2)
 assert.equal(JSON.stringify(hall),source)
})
