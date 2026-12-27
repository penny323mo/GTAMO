import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Vector3,Raycaster} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {createFootprintBlock,normalize} from '../src/city/footprint.ts'
import {edges,locate} from '../src/roma/sightline-kit.ts'

const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const {scenery}=napePreload(new CityIndex(city),new Map())
const load=()=>import('../src/roma/one-central-homes.ts')
const ids=[192180002,192179979,192179966]
const site=[192179923,...ids].map(id=>scenery.buildings.find(b=>b.id===id))
const [deck,north,central,south]=site
const eye=new Vector3(-672,2,210)
function meshes(group,x=eye.x,night=0,wet=0){
 group.update(new Vector3(x,2,210),night,wet)
 group.updateMatrixWorld(true)
 const out=[]
 group.traverseVisible(m=>{if(m.isMesh)out.push(m)})
 return out
}
function distance(parts,b,i,t,y){
 const f=edges(b.points)[i],[x,z]=locate(f,t*f.l,4)
 const ray=new Raycaster(new Vector3(x,y,z),new Vector3(f.v,0,-f.u),0,7)
 return ray.intersectObjects(parts,false)[0]?.distance
}

test('A 17 m generic block disappears within the podium. The three higher elevations keep all 39 original walls.',async()=>{
 assert.equal(normalize(deck).height,20.1)
 assert.deepEqual(site.slice(1).map(b=>normalize(b).height),[139.8,139.8,17])
 const before=JSON.stringify(site)
 const {createLakeHomes}=await load(),group=createLakeHomes(scenery.buildings)
 const original=createFootprintBlock(site,city.roads,eye)
 const block=createFootprintBlock(site,city.roads,eye,new Set([deck.id,...group.facades]))
 try{
   assert.deepEqual([...group.facades].sort(),[...ids].sort())
   assert.equal(JSON.stringify(site),before)
   assert.equal('colliders' in group||'claimed' in group,false)
   assert.deepEqual(block.solids,original.solids)
   assert.deepEqual(block.colliders,original.colliders)
   assert.equal(block.colliders.length,39)
   assert.equal(block.shops.length,0)
 }finally{original.dispose();block.dispose();group.dispose()}
})

test('No partial or contradictory substitution after a map or tag change',async()=>{
 const {createLakeHomes}=await load()
 for(const b of site){
   for(const rows of [site.filter(r=>r!==b),[...site,{...b,base:1}],[...site,{...b,height:57}],
     [...site,{...b,kind:'school'}],[...site,{...b,points:b.points.slice().reverse()}]]){
     const group=createLakeHomes(rows)
     assert.equal(group.facades.size,0);assert.equal(meshes(group).length,0)
     group.dispose()
   }
 }
 const duplicate=createLakeHomes([...site,south])
 assert.deepEqual([...duplicate.facades].sort(),[...ids].sort())
 duplicate.dispose()
})

test('Each viewpoint keeps three different folded crowns, deep paired reveals, a clear gap and the podium join',async()=>{
 const {createLakeHomes}=await load(),group=createLakeHomes(site)
 try{
   for(const x of [-672,-426,465]){
     const parts=meshes(group,x),peaks=[-Infinity,-Infinity,-Infinity]
     let first=Infinity
     for(const m of parts){
       assert.ok(m.material.isMeshStandardMaterial)
       const g=m.geometry,p=g.getAttribute('position'),n=g.getAttribute('normal')
       assert.equal(p.count,n.count)
       for(let i=0;i<p.count;i++){
         const y=p.getY(i),z=p.getZ(i),j=z<177?0:z<239?1:2
         peaks[j]=Math.max(peaks[j],y);first=Math.min(y,first)
         assert.ok(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<.001)
       }
     }
     assert.ok(Math.abs(first-20.1)<.001)
     assert.deepEqual(peaks.map(y=>+y.toFixed(2)),[171.3,167,148.3])
     for(const [b,i] of [[north,0],[central,1],[south,1]]){
       for(const y of [20.12,24.1,45.7,112.6]){
         const distances=[.1,.25,.5,.75,.9].map(t=>distance(parts,b,i,t,y))
         assert.ok(distances.every(Number.isFinite),[b.id,x,y,...distances].join(','))
         if(y>30){
           for(const k of [1,3])assert.ok(distances[k]>.78+distances[2],[b.id,x,y,...distances].join(','))
         }
       }
     }
     for(const z of [177,238]){
       const gap=new Raycaster(new Vector3(-705,200,z),new Vector3(0,-1,0))
       assert.equal(gap.intersectObjects(parts,false).length,0)
     }
   }
 }finally{group.dispose()}
})

test('LOD stays resident across handoffs, uses the night palette, responds to rain and frees each GPU resource once',async()=>{
 const {createLakeHomes}=await load(),group=createLakeHomes(site)
 const all=meshes(group),g=all.find(m=>m.material.name==='glazing')
 const dry=g.material.roughness,off=g.material.emissiveIntensity
 const released=new Map()
 for(const m of all)for(const o of [m.material,m.material.emissiveMap,m.geometry]){
   if(released.has(o))continue
   released.set(o,0);o.addEventListener('dispose',()=>released.set(o,released.get(o)+1))
 }
 for(const [x,draws,limit] of [[-672,4,55000],[-426,3,23000],[465,2,5400],[-672,4,55000]]){
   const parts=meshes(group,x,.9,.87)
   const triangles=parts.reduce((n,m)=>n+m.geometry.index.count/3,0)
   assert.equal(parts.length,draws)
   assert.ok(triangles>0&&triangles<=limit,JSON.stringify({x,triangles,limit}))
   assert.ok(g.material.roughness<dry&&g.material.emissiveIntensity>off)
   assert.ok(parts.every(m=>m.material.emissiveMap.channel===1))
 }
 group.dispose();group.dispose()
 assert.equal(group.children.length,0)
 assert.ok([...released.values()].every(n=>n===1))
})

test('The outer wings turn away from the central bay and the roofline steps across each plate, even from the lake',async()=>{
 const {createLakeHomes}=await load(),group=createLakeHomes(site)
 try{
   const far=meshes(group,-1520)
   for(const [b,i] of [[north,0],[central,3],[south,1]]){
     const crown=t=>{
       let low=130,high=180
       for(let j=0;j<12;j++){
         const y=(low+high)*.5
         if(Number.isFinite(distance(far,b,i,t,y)))low=y
         else high=y
       }
       return low
     }
     assert.ok(Math.abs(crown(.02)-crown(.98))>1.4,'flat top '+b.id)
     const folded=distance(far,b,i,.2,93.51)-distance(far,b,i,.03,93.51)
     assert.ok(folded>.36,'flat side '+b.id)
     const roof=new Raycaster(new Vector3(b.points[0][0]+5,200,b.points[0][1]+(b===north?-6:8)),new Vector3(0,-1,0))
     assert.ok(roof.intersectObjects(far,false)[0]?.point.y>135,'unsealed terrace '+b.id)
   }
   for(const [x,draws] of [[-674,4],[-548,4],[-524,3],[-551,3],[-576,4],[-274,3],[-244,2],[-274,2],[-307,3]]){
     assert.equal(meshes(group,x).length,draws,'unexpected LOD at x='+x)
   }
 }finally{group.dispose()}
})
