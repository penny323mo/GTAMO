import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Vector3,Raycaster} from 'three'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const ids=[405596035,405596040,405596045,405596046]
const sites=ids.map(id=>city.buildings.find(o=>o.id===id))
const eye=new Vector3(-654,1.67,-275)
async function fixture(t,buildings=sites){
 const {createArtsShelters}=await import('../src/roma/arts-shelters.ts')
 const g=createArtsShelters(buildings)
 g.update(eye,0,0);g.updateMatrixWorld(true)
 t.after(()=>g.dispose())
 return g
}
test('four low canopies, verified independently and never assigned twice',async t=>{
 const g=await fixture(t)
 assert.deepEqual([...g.claimed],ids)
 const r=JSON.parse(readFileSync('design/roma/landmark-register.json'))
 for(const b of sites){
  const rest=sites.filter(a=>a.id!==b.id)
  const pts=b.points.map(([x,z],k)=>[x+(k===1?.011:0),z])
  const bad=[{points:pts},{points:[...b.points].reverse()},{levels:2},{base:7},{height:3.9},
    {kind:'shed'},{heightSource:'height'},{zh:'測試'},{pt:'Outros'}]
  for(const change of bad){
   const q=await fixture(t,[{...b,...change}])
   assert.equal(q.claimed.size,0)
   assert.equal(q.colliders.length+q.children.length,0)
  }
  const q=await fixture(t,[b,b,...rest])
  assert.deepEqual([...q.claimed],rest.map(a=>a.id))
  const m=r.sites.find(s=>s.id===b.id)
  assert.equal(m.module,'artsShelters');assert.equal(m.visualApproval,false)
  assert.equal(m.heightInputM,null);assert.equal(m.points,b.points.length)
  const ref=r.references[m.ref]
  assert.ok(ref.gap&&ref.works&&ref.photos.length>=2)
  assert.ok(ref.photos.every(p=>p.captured&&p.uploadedUTC&&p.licence&&p.published===null&&!p.inGame))
 }
})
test('the eave stations follow the four original outlines, leaving separate braces and reveal depth',async t=>{
 const g=await fixture(t),v=new Vector3()
 let stations=0
 for(const b of sites){
   const x=b.points.reduce((sum,q)=>sum+q[0],0)/b.points.length
   const z=b.points.reduce((sum,q)=>sum+q[1],0)/b.points.length
   const top=[],diag=[]
   for(const m of g.children){
    const {index,attributes:{position:p}}=m.geometry
    for(let i=0;i<p.count;i++){
     v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld)
     if(Math.abs(v.x-x)<15&&v.y>=3.25)top.push(v.clone())
    }
    for(let j=0;j<index.count;j+=3){
     const points=[0,1,2].map(k=>new Vector3().fromBufferAttribute(p,index.getX(j+k)).applyMatrix4(m.matrixWorld))
     if(Math.abs(points[0].x-x)>15)continue
     const a=points.sort((p,q)=>p.y-q.y)
     if(a[0].y<.82&&a[2].y>3.1&&Math.hypot(a[0].x-a[2].x,a[0].z-a[2].z)>1.6)diag.push(a)
    }
   }
   const height=Math.max(...top.map(p=>p.y))
   assert.ok(height>3.45&&height<5.3)
   if(b.id===405596035||b.id===405596040)assert.ok(height>4.14)
   assert.ok(diag.length>=48)
   for(const [a,c] of b.points){
    assert.ok(top.some(p=>Math.hypot(p.x-a,p.z-c)<.065))
    stations++
   }
   const wall=(h,angle)=>{
    const dx=Math.cos(angle),dz=Math.sin(angle)
    const ray=new Raycaster(new Vector3(x+15*dx,h,z+15*dz),new Vector3(-dx,0,-dz),0,15)
    return ray.intersectObjects(g.children,false)
   }
   let layered=0
   for(let j=0;j<32;j++){
    const hits=wall(1.43,j*Math.PI/16)
    if(hits.length>1&&hits.at(-1).distance-hits[0].distance>.018)layered++
   }
   assert.ok(layered>=24,'thin wall skin at '+b.id+' '+layered)
 }
 assert.equal(stations,75)
})
test('four covers share static wet-weather material batches with stable normals and one release',async t=>{
 const g=await fixture(t)
 assert.ok(g.children.length<=6)
 let tris=0,dispose=0
 const a=new Vector3(),b=new Vector3(),c=new Vector3(),p=new Vector3()
 const buffers=g.children.map(m=>m.geometry)
 for(const m of g.children){
  const {index,attributes:{position:v,normal:n}}=m.geometry
  tris+=index.count/3
  for(let i=0;i<n.count;i++)assert.ok(Math.abs(p.fromBufferAttribute(n,i).length()-1)<.002)
  for(let i=0;i<index.count;i+=3){
   a.fromBufferAttribute(v,index.getX(i));b.fromBufferAttribute(v,index.getX(i+1));c.fromBufferAttribute(v,index.getX(i+2))
   assert.ok(b.sub(a).cross(c.sub(a)).lengthSq()>1e-13)
  }
  m.geometry.addEventListener('dispose',()=>dispose++)
  m.material.addEventListener('dispose',()=>dispose++)
  assert.ok(m.material.isMeshStandardMaterial&&m.receiveShadow)
 }
 t.diagnostic(JSON.stringify({batches:buffers.length,tris,solids:g.colliders.length}))
 assert.ok(tris<32000)
 assert.ok(g.children.some(m=>m.castShadow))
 const dry=g.children.map(m=>m.material.roughness)
 g.update(eye,1,1)
 assert.ok(g.children.some((m,i)=>m.material.roughness<dry[i]))
 for(let j=0;j<60;j++){
  g.update(j%2?eye:new Vector3(503,2,104),.71,.95)
  const visible=g.children.filter(m=>m.visible)
  assert.ok(visible.length&&(j%2?visible.length===buffers.length:visible.length<buffers.length))
  g.children.forEach((m,i)=>assert.equal(m.geometry,buffers[i]))
 }
 g.dispose();g.dispose();g.update(eye,1,1)
 assert.equal(dispose,2*buffers.length)
 assert.equal(g.children.length+g.colliders.length,0)
})
