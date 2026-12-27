import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {readStride,newStride,clips} from '../src/actors/recorded-stride.ts'
const rad=Math.PI/180
const corr=(a,b)=>{
 const centre=x=>{const m=x.reduce((s,n)=>n+s,0)/x.length;return x.map(v=>v-m)}
 const dot=(x,y)=>x.reduce((s,v,i)=>s+v*y[i],0)
 const p=centre(a),q=centre(b)
 return dot(p,q)/Math.sqrt(dot(p,p)*dot(q,q))
}
const captured=(phase,run)=>readStride(phase,run,newStride())
test('captured loops retain the source files, sample phase and independent sides',()=>{
 assert.deepEqual(clips.map(c=>c.frames),[[188,206,222],[205,220,234]])
 assert.deepEqual(clips.map(c=>c.source),['02-walkforward.fbx','05-running-treadmill.fbx'])
 for(const run of [0,.5,1]){
   const a=captured(-1e-5,run),b=captured(0,run),c=captured(1e-5,run)
   assert.equal(captured(.3,run).length,b.length)
   assert.ok(b.length>=36)
   const x=newStride()
   assert.equal(readStride(1,run,x),x)
   assert.deepEqual(x,b)
   for(const k of x.keys()){
     assert.ok(Number.isFinite(b[k])&&Math.abs(a[k]+c[k]-2*b[k])<.000004,'seam on '+k)
   }
 }
})
for(const [action,speed] of [['walk',2.2],['run',5.4]]){
 test('independent arm, upper body and leg capture drives the dressed '+action+' through both contacts',t=>{
   const {root,rig}=actor(baseHeight)
   t.after(()=>rig.dispose())
   const point=n=>root.getObjectByName(n).getWorldPosition(new Vector3())
   const run=action==='run'?1:0
   const pairs=Array.from({length:9},()=>[[],[]])
   const collect=(k,m,d)=>{pairs[k][0].push(m);pairs[k][1].push(d)}
   for(let i=0;i<120;i++){
     const phase=i/120,row=captured(phase,run)
     rig.pose({action,speed,time:0,phase});root.updateMatrixWorld(true)
     const arms=point('LeftArm').sub(point('RightArm'))
     collect(0,Math.atan2(-arms.z,arms.x),row[5])
     collect(1,Math.asin(arms.y/arms.length()),row[6])
     collect(2,point('Hips').y,row[2])
     for(const [j,s] of ['Left','Right'].entries()){
       const arm=point(s+'ForeArm').sub(point(s+'Arm'))
       const fore=point(s+'Hand').sub(point(s+'ForeArm'))
       collect(3+j,Math.atan2(-arm.z,-arm.y),row[10+j*16])
       collect(5+j,arm.angleTo(fore),row[12+j*16])
       collect(7+j,point(s+'Foot').z-point('Hips').z,row[18+j*16])
     }
   }
   for(const [i,[src,dst]] of pairs.entries()){
     const r=corr(src,dst)
     assert.ok(r>=(i<2?.87:i===2?.4:i<5?.88:i<7?.6:.80),'channel '+i+' motion correlation '+r)
   }
   const left=pairs[3][0],right=pairs[4][0]
   const variance=left.reduce((s,p,i)=>s+(p-right[(i+60)%120])**2,0)/120
   assert.ok(Math.sqrt(variance)>1.5*rad,'mirror-only swing')
 })
}
