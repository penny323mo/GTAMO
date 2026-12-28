import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {artsRoute,artsPose} from '../tools/roma/arts-walk-path.mjs'

const map=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
test('the Arts Garden walk passes all four shelters without jumping or warping',()=>{
 const path=artsRoute(map.paths)
 assert.deepEqual(path.parts.map(p=>p.id),[405596034,421505279])
 assert.equal(path.points.length,15)
 assert.deepEqual(path.points[0].xz,[-762.39,-267.99])
 assert.deepEqual(path.points.at(-1).xz,[-565.24,-273.93])
 assert.ok(path.length>197&&path.length<199)
 const seen=new Set()
 let prev
 for(let s=0;s<path.length+.325;s+=.325){
  const p=artsPose(path,s)
  assert.equal(p.y,1.67)
  if(prev){
   assert.ok(Math.hypot(p.x-prev.x,p.z-prev.z)<=.325001)
   assert.ok(Math.abs(p.yaw-prev.yaw)<.27)
  }
  for(const b of map.buildings.filter(b=>[405596035,405596040,405596045,405596046].includes(b.id))){
   const [x,z]=b.points.reduce(([x,z],[a,c])=>[x+a/b.points.length,z+c/b.points.length],[0,0])
   if(Math.hypot(x-p.x,z-p.z)<14&&Math.abs(Math.atan2(x-p.x,z-p.z)-p.yaw)<.35)seen.add(b.id)
  }
  prev=p
 }
 assert.equal(seen.size,4)
 assert.equal(prev.s,path.length)
 assert.throws(()=>artsRoute(map.paths.filter(p=>p.id!==421505279)),/Missing ground/)
 const copy=map.paths.filter(p=>p.id===405596034||p.id===421505279).map(p=>structuredClone(p))
 copy.find(p=>p.id===421505279).nodes[0]++
 assert.throws(()=>artsRoute(copy),/Disconnected/)
})
