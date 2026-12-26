import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {ChaseCamera} from '../src/render/chase.ts'
import {frameWalks,pinPositions} from '../src/ui/chart.ts'
import {regions,walks} from '../src/world/walks.ts'
import {duo} from '../tools/hero/duo-sizes.mjs'

test('the 44px square hit areas are separated in all three districts at folded, open and split sizes',()=>{
 for(const region of regions)for(const [w,h] of [[382,218],[382,256],[348,314],[348,352],[385,209],[385,247],[423,813],[632,531],[648,527]]){
   const stops=walks.filter(s=>s.region===region)
   const pins=pinPositions(frameWalks(w,h,stops),stops)
   for(const [i,[x,y]] of pins.entries())for(const [a,b] of pins.slice(i+1)){
     assert.ok(Math.max(Math.abs(x-a),Math.abs(y-b))>=44,[region,w,h,x,y,a,b].join(' '))
   }
 }
})
test('the camera keeps its distance while the top or bottom browser controls collapse',()=>{
 const distance=({width,height})=>{
   const camera=new PerspectiveCamera(69,width/height,.055,6200),focus=new Vector3(),rig=new ChaseCamera()
   const p={x:0,y:0,z:0,ground:0,yaw:0,speed:0}
   const walls=[]
   for(let i=0;i<60;i++)rig.update(camera,focus,p,{yaw:0,pitch:.14},1,walls,1/60)
   return camera.position.distanceTo(focus)
 }
 for(let i=0;i<duo.length;i+=2)assert.ok(Math.abs(distance(duo[i])-distance(duo[i+1]))<.005,duo[i].id)
})
test('fold and split reset stale input, toolbar transitions preserve running',async()=>{
 const {changedSurface}=await import('../src/ui/surface.ts')
 for(const a of duo)for(const b of duo)assert.equal(changedSurface(a.width,a.height,b.width,b.height),a.width!==b.width,a.id+' to '+b.id)
 assert.ok(changedSurface(669,902,669,420))
})

test('changing displays stops a planted walker at the same point, without cancelling an airborne arc',async()=>{
 const {Walker}=await import('../src/sim/walk.ts')
 const w=new Walker({move:(_,delta)=>delta,railAhead:()=>undefined},3,11)
 const run={forward:1,run:true,yaw:.5}
 for(let i=0;i<45;i++)w.step(run,1/60)
 const at=[w.x,w.y,w.z,w.yaw]
 assert.equal(w.action,'run')
 w.stopOnSurfaceChange()
 w.step({},1/60)
 assert.deepEqual([w.x,w.y,w.z,w.yaw],at)
 assert.equal(w.speed,0)
 assert.equal(w.action,'idle')
 w.step({...run,jump:true},1/60)
 const y=w.y
 w.stopOnSurfaceChange()
 w.step({},1/60)
 assert.equal(w.action,'jump')
 assert.ok(w.y>y)
})
