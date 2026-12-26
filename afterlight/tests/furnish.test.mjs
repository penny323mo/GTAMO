import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {gunzipSync} from 'node:zlib'
import {Box3,Group,Vector3} from 'three'
import {createFurnishings,romaCurb,furnishingPlan,furnishingEvidence} from '../src/roma/furnish.ts'

const root=process.env.GTAMO_SOURCE_ROOT??fileURLToPath(new URL('../',import.meta.url))
const city=JSON.parse(gunzipSync(readFileSync(resolve(root,'public/macao.json.gz'))))
const data=city.buildings.filter(b=>b.id===192179930||b.id===328757037)
assert.equal(data.length,2)
const at=(x=24,z=-5.65)=>new Vector3(x,1.6,z)
function stats(g){
  let count=0,triangles=0,instances=0
  g.traverseVisible(o=>{
    if(!o.isMesh)return
    count++
    const n=o.isInstancedMesh?o.count:1
    instances+=n
    triangles+=n*(o.geometry.index?.count??o.geometry.attributes.position.count)/3
  })
  return {count,triangles,instances}
}
function span(b){
  const w=(Math.abs(Math.cos(b.yaw))*b.width+Math.abs(Math.sin(b.yaw))*b.depth)/2
  const d=(Math.abs(Math.sin(b.yaw))*b.width+Math.abs(Math.cos(b.yaw))*b.depth)/2
  return {left:b.x-w,right:b.x+w,near:b.z-d,far:b.z+d}
}
test('inventory, provenance and separate sides of the actual street',()=>{
  assert.deepEqual(city.roads.find(r=>r.id===170528195).points.at(-1),[137.68,0])
  const plan=furnishingPlan(data)
  assert.ok(plan.length>38)
  assert.equal(new Set(plan.map(p=>p.id)).size,plan.length)
  assert.deepEqual(plan,furnishingPlan([...data,...data].reverse()))
  for(const p of plan){
    assert.equal(p.estimated,true)
    const proof=furnishingEvidence[p.source]
    assert.equal(proof.reviewed,'2026-12-26')
    assert.ok(proof.url.startsWith('https://'))
    for(const k of ['captured','published','uploaded','updated','rights','gap'])assert.ok(k in proof,k)
    assert.ok(p.x>=4&&p.x<134&&Math.abs(p.z)>3.5)
    assert.ok(p.side==='north'?p.z<0:p.z>0)
  }
  for(const kind of ['tree','sapling','hydrant','post','twin','arm','bin','meter','cabinet'])assert.ok(plan.some(p=>p.kind===kind),kind)
  assert.equal(plan.filter(p=>p.kind==='bin').length,3)
  assert.equal(plan.filter(p=>p.kind==='cabinet').length,1)
  assert.ok(plan.filter(p=>p.kind==='tree').length>=10)
  assert.deepEqual(furnishingPlan([]),[])
  for(const b of data)assert.ok(furnishingPlan([b]).every(p=>p.side===(b.id===192179930?'south':'north')))
})

test('curbs are adjustable by side with a separate height and lateral offset',()=>{
  const plan=furnishingPlan(data),moved=furnishingPlan(data,{
    curb:(x,side)=>romaCurb(x,side)+(side==='north'?.19:-.26),offsetZ:.075,grade:.19,
  })
  assert.equal(plan.length,moved.length)
  for(const [i,p] of moved.entries()){
    assert.equal(p.id,plan[i].id);assert.equal(p.y,.19)
    assert.ok(Math.abs(p.z-plan[i].z-(p.side==='north'?.265:-.185))<1e-8)
  }
  for(const bad of [{grade:NaN},{curb:()=>Infinity},{offsetZ:NaN}])assert.throws(()=>furnishingPlan(data,bad))
})

test('street, gates, two crosswalks and the existing spawn are free of rigid bodies',()=>{
  const g=createFurnishings(data)
  assert.ok(g instanceof Group)
  assert.ok(g.colliders.length>=furnishingPlan(data).length)
  for(const b of g.colliders){
    assert.ok(Number.isFinite(b.x+b.z+b.width+b.depth+b.height+b.yaw+b.base)&&b.width>0&&b.depth>0&&b.height>0)
    const {left,right,near,far}=span(b)
    assert.ok(far< -3.22||near>3.22)
    for(const x of [9.17,123.41])assert.ok(left>x+1.05||right<x-1.05)
    if(far<0)for(const [x0,x1] of [[58.2,64.8],[75.7,82.1]])assert.ok(right<x0||left>x1)
    if(near>0)assert.ok(right<48.3||left>54.9)
    const dx=Math.max(0,left-24,24-right),dz=Math.max(0,near+5.65,-5.65-far)
    assert.ok(Math.hypot(dx,dz)>=1.8)
  }
  for(let i=0;i<g.colliders.length;i++)for(const other of g.colliders.slice(0,i)){
    const a=span(g.colliders[i]),b=span(other)
    assert.ok(a.left>=b.right||a.right<=b.left||a.far<=b.near||a.near>=b.far)
  }
  g.dispose()
})
test('real foliage and finite geometry at every LOD, bounded mobile scene and stable return trips',()=>{
  const source=JSON.stringify(data),g=createFurnishings(data)
  const seen=new Set()
  let vertices=0,leaves=0
  g.traverse(o=>{
    if(!o.isMesh)return
    assert.ok(!o.isSprite&&!o.isPoints&&!o.isLine)
    assert.ok(!o.material.map)
    if(o.isInstancedMesh)assert.ok(o.instanceMatrix.array.every(Number.isFinite))
    const geo=o.geometry
    if(seen.has(geo))return
    seen.add(geo)
    const p=geo.getAttribute('position'),n=geo.getAttribute('normal')
    assert.ok(p&&n&&n.count===p.count&&p.array.every(Number.isFinite)&&n.array.every(Number.isFinite),o.name)
    for(let i=0;i<n.count;i++)assert.ok(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<.002,o.name)
    const index=geo.index
    assert.ok(index&&index.count%3===0)
    for(const i of index.array)assert.ok(i<p.count)
    const a=new Vector3(),b=new Vector3(),c=new Vector3()
    for(let i=0;i<index.count;i+=3){
      a.fromBufferAttribute(p,index.getX(i));b.fromBufferAttribute(p,index.getX(i+1));c.fromBufferAttribute(p,index.getX(i+2))
      assert.ok(c.sub(a).cross(b.sub(a)).lengthSq()>1e-18,o.name)
    }
    vertices+=p.count
    if(o.name.includes('foliage')){
      const extent=new Box3().setFromBufferAttribute(p).getSize(new Vector3())
      assert.ok(extent.x>1&&extent.y>1&&extent.z>1)
      leaves+=index.count/3
    }
  })
  assert.ok(leaves>2500&&vertices>6000)
  g.update(at(),0,0);const start=stats(g)
  assert.ok(start.triangles>8000&&start.count<68)
  for(let step=0;step<280;step++){
    g.update(at(step*.5),step/280,.44)
    const s=stats(g);assert.ok(s.count<68&&s.triangles<235000)
  }
  g.update(at(-230),0,0);assert.ok(stats(g).triangles<start.triangles*.7)
  g.update(at(),0,0);assert.deepEqual(stats(g),start)
  assert.equal(JSON.stringify(data),source)
  g.dispose()
})
test('night lamp response, wet bark and metal response, independent idempotent release',()=>{
  const empty=createFurnishings([]);empty.update(at(),1,1)
  assert.equal(empty.children.length,0);assert.equal(empty.colliders.length,0);empty.dispose()
  const a=createFurnishings(data),b=createFurnishings(data)
  const objects=new Set(),mats=new Set()
  a.update(at(),0,0);b.update(at(),0,0)
  a.traverse(o=>{
    if(!o.isMesh)return
    objects.add(o.geometry);objects.add(o.material);mats.add(o.material)
    if(o.isInstancedMesh)objects.add(o)
  })
  const baseline=[...mats].map(m=>[m.roughness,m.emissiveIntensity])
  a.update(at(),1,1)
  assert.ok([...mats].some((m,i)=>m.emissiveIntensity>baseline[i][1]+.5))
  assert.ok([...mats].filter((m,i)=>m.roughness<baseline[i][0]-.1).length>=2)
  let released=0
  for(const o of objects)o.addEventListener('dispose',()=>released++)
  a.dispose();a.dispose();a.update(at(),0,0)
  assert.equal(released,objects.size);assert.equal(a.children.length,0);assert.equal(a.colliders.length,0)
  assert.ok(stats(b).triangles>8000);b.dispose()
})
