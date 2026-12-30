import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Vector3} from 'three'
import {createParked} from '../src/roma/parked.ts'
import {strokes} from '../src/roma/parked-plates.ts'

test('plate fades only upload live rows, even when a camera skips over several tiers before drawing',t=>{
 const group=[
   {kind:'car',seed:13,x:0,z:0,yaw:.2},
   {kind:'van',seed:7,x:6,z:0,yaw:-.2},
   {kind:'scooter',seed:12,x:14,z:0,yaw:.6},
   {kind:'car',seed:21,x:68,z:0,yaw:0},
 ]
 const fleet=createParked(group)
 t.after(()=>fleet.dispose())
 const marks=fleet.getObjectByName('roma.parked.marks')
 const {instanceMatrix:matrix,instanceColor:color}=marks
 function check(x){
   fleet.update(new Vector3(x,.7,0),0,0)
   const rows=[],rgb=[]
   for(const p of group){
     const bike=p.kind==='scooter'
     const u=Math.min(1,Math.max(0,((bike?14:24)-Math.abs(x-p.x))/(bike?7:12)))
     const ink=Math.round(32*u*u*(3-2*u))/32
     if(!ink)continue
     for(const m of strokes(p.kind,p.seed,new Matrix4().makeRotationY(p.yaw).setPosition(p.x,0,0))){
       rows.push(...m.elements)
       rgb.push(ink,ink,ink)
     }
   }
   assert.equal(marks.count,rows.length/16)
   assert.equal(marks.visible,rows.length>0)
   assert.deepEqual(matrix.array.subarray(0,rows.length),new Float32Array(rows))
   assert.deepEqual(color.array.subarray(0,rgb.length),new Float32Array(rgb))
   if(!marks.visible)return
   for(const a of [matrix,color])assert.deepEqual(a.updateRanges,[{start:0,count:marks.count*a.itemSize}])
 }
 check(2)
 const frame=matrix.version,fade=color.version
 check(3)
 assert.equal(matrix.version,frame)
 assert.ok(color.version>fade)
 check(23)
 check(72)
 check(90)
 check(120)
 check(1)
})
