import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Vector3} from 'three'
import {createAmaralPortals} from '../src/roma/amaral-portals.ts'
import {projectToSegment} from '../src/world/types.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const ids=[406141284,406141285,406141286,406141287,826813152]
const rows=city.buildings.filter(b=>ids.includes(b.id))
const make=buildings=>createAmaralPortals({buildings})
test('each windowed stair cover, P2 and P4 retires only the correct generic shell',()=>{
 const o=make(rows)
 assert.deepEqual([...o.claimed].sort(),ids)
 for(const b of rows){
   const moved=make([{...b,points:b.points.map(([x,z],j)=>[x,z+(j===1?.08:0)])}])
   assert.equal(moved.claimed.size,0)
   moved.dispose()
   const raised=make([{...b,height:10.8}])
   assert.equal(raised.claimed.size,0);raised.dispose()
   const single=make([b])
   assert.deepEqual([...single.claimed],[b.id])
   assert.ok(single.colliders.length>0)
   single.updateMatrixWorld(true)
   let highest=0,panes=0,count=0
   single.traverse(m=>{
     if(!m.isMesh)return
     count+=m.geometry.index.count/3
     const p=new Vector3(),a=m.geometry.attributes.position
     for(let i=0;i<a.count;i++){
       p.fromBufferAttribute(a,i).applyMatrix4(m.matrixWorld)
       assert.ok(b.points.some(([x,z])=>Math.hypot(x-p.x,z-p.z)<7.9))
       highest=Math.max(highest,p.y)
     }
     if(m.material.transparent&&m.material.opacity<.95)panes++
   })
   assert.ok(highest>2.45&&highest<5.01)
   if(b.kind==='roof')assert.ok(panes&&count>200)
   single.dispose()
 }
 o.dispose()
})
test('the five portal approaches leave the bridge arms and roundabout unobstructed',()=>{
 const roads=city.roads.filter(r=>[173871927,183958886].includes(r.id)||r.zh==='亞馬喇前地'&&r.junction==='roundabout'&&!r.layer)
 const o=make(rows)
 for(const {x,z,yaw,width,depth} of o.colliders)for(const a of [-.5,0,.5])for(const b of [-.5,0,.5]){
   const px=x+Math.cos(yaw)*a*width+Math.sin(yaw)*b*depth,pz=z-Math.sin(yaw)*a*width+Math.cos(yaw)*b*depth
   for(const r of roads)for(let i=1;i<r.points.length;i++){
     const d=projectToSegment(px,pz,r.points[i-1],r.points[i]).distance
     assert.ok(d>r.width/2,`obstruction on ${r.id} at ${px},${pz}`)
   }
 }
 o.dispose()
})
test('portal glass and footlights follow rain, time and range, and retire cleanly',()=>{
 const o=make(rows),close=new Vector3(-922,1.65,-119),far=new Vector3(102,1.65,170)
 const owned=new Set(),released=new Set()
 o.traverse(m=>{if(m.isMesh)for(const k of [m.material,m.geometry]){
   owned.add(k);k.addEventListener('dispose',()=>released.add(k))
 }})
 const state=()=>{let n=0,glow=0
   o.traverseVisible(m=>{if(m.isMesh){n++;glow+=m.material.emissiveIntensity*m.material.emissive.getHex()}})
   return {n,glow}
 }
 o.update(close,0,0)
 const day=state()
 assert.ok(day.n>1&&day.n<13)
 o.update(close,1,1)
 assert.ok(state().glow>day.glow)
 o.update(far,0,0);assert.ok(state().n<day.n)
 o.dispose();o.dispose()
 assert.deepEqual(owned,released)
})
