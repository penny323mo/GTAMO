import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {VehicleSupport} from '../src/sim/vehicle-support.ts'
import {saloon} from '../src/sim/axle-dynamics.ts'
import {replay,runs} from '../tools/vehicle-lab/roma-route.mjs'

const deg=180/Math.PI
const delta=a=>a.slice(1).map((v,i)=>v-a[i])
const absMax=a=>Math.max(...a.map(Math.abs))
// Observe the existing replay AFTER the final support application. No new
// inputs, initial state, camera, traffic edits or contact overrides.
async function run(scenario,mode){
 const original=VehicleSupport.prototype.apply,skin=[],tip=new Vector3()
 let paint,base,tyres,pulse,tipIndex
 const priorY=[]
 VehicleSupport.prototype.apply=function(m,root){
   original.call(this,m,root)
   if(root.name!=='curb.car.6601'||skin.length>=31)return
   if(!paint){
     paint=root.children.find(o=>o.name.endsWith('.coat'))
     base=paint.geometry.attributes.position.array.slice()
     tipIndex=0
     for(let i=0;i<base.length;i+=3)if(base[i+2]<-2.23&&(!tipIndex||base[i+1]>base[tipIndex+1]))tipIndex=i
     tyres=[]
     root.traverse(o=>{
       if(o.parent?.name==='wheel-roll'&&o.isMesh)tyres.push(o)
     })
   }
   if(m.damage===0){
     // Include both approach samples when measuring the change at impact.
     root.updateMatrixWorld(true)
     priorY.push(tip.fromArray(base,tipIndex).applyMatrix4(paint.matrixWorld).y-m.y)
     if(priorY.length>2)priorY.shift()
     return
   }
   root.updateMatrixWorld(true)
   const hit=m.ride.sprung?.pulse
   if(hit&&!pulse)pulse={...hit}
   let left=0,right=0,leftWing=0,rightWing=0,tail=0,globalY=0
   for(let i=0;i<base.length;i+=3){
     const x=base[i],y=base[i+1],z=base[i+2]
     paint.getVertexPosition(i/3,tip)
     const d=Math.hypot(tip.x-x,tip.y-y,tip.z-z)
     if(z>1.65){
       if(x>.4)leftWing=Math.max(leftWing,d)
       if(x<-.4)rightWing=Math.max(rightWing,d)
       if(x>0)left=Math.max(left,d);else right=Math.max(right,d)
     }else if(z<0)tail=Math.max(tail,d)
     if(i===tipIndex)globalY=tip.applyMatrix4(paint.matrixWorld).y-m.y
   }
   const tread=tyres.map(o=>{
     let bottom=Infinity
     const p=o.geometry.attributes.position
     for(let i=0;i<p.count;i++)bottom=Math.min(bottom,tip.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).y)
     return bottom-m.y
   })
   skin.push({left,right,leftWing,rightWing,tail,globalY,tread})
 }
 let r
 try{r=await replay(scenario,mode)}finally{VehicleSupport.prototype.apply=original}
 const {rows,summary}=r,f=rows.slice(298,331),body=f.map(v=>v.body)
 assert.equal(skin.length,31)
 assert.ok(skin.every(o=>o.tread.length===4))
 const peak=a=>Math.max(...a)
 const info={mode:mode??'hybrid',...summary,entry:rows[299].speed,exit:rows[300].speed,
  pitch:peak(body.map(z=>z.pitch*deg)),roll:absMax(body.map(z=>z.roll*deg)),
  noseDrop:body[1].nose-Math.min(...body.map(z=>z.nose)),
  pitchStep:absMax(delta(body.map(z=>z.pitch*deg))),pitchDelta2:absMax(delta(delta(body.map(z=>z.pitch*deg)))),
  riseMM:peak(body.map(z=>z.y*1000)),riseDelta2MM:absMax(delta(delta(body.map(z=>z.y*1000)))),
  rearDelta2MM:absMax(delta(delta([...priorY,...skin.map(z=>z.globalY)].map(y=>y*1000)))),
  extensionMM:peak(body.flatMap(v=>v.patches.map(p=>p.extension*1000))),
  compressionMM:-Math.min(...body.flatMap(v=>v.patches.map(p=>p.extension*1000))),
  treadMM:absMax(skin.flatMap(v=>v.tread.map(g=>g*1000))),
  initial:skin[0],settled:skin.at(-1),pulse}
 return {info,rows}
}
for(const scenario of runs)test('B1 '+scenario.name+' uses the same accepted vehicle path and resolves the impact on the visible shell',async t=>{
 const d=await run(scenario,undefined),e=await run(scenario,'sprung'),c=await run(scenario,'crush')
 for(const r of [d,e,c])t.diagnostic(JSON.stringify(r.info))
 assert.equal(c.rows.length,601)
 for(const key of ['speed','x','z','yaw','v','r','damage','steer','impulse','loads','heights','wheels','keys','cmd'])
   assert.deepEqual(c.rows.map(v=>v[key]),e.rows.map(v=>v[key]),key)
 const {info:s}=c,hit=s.pulse
 assert.ok(s.impact===scenario.impactTick&&s.minStaticGap>=0&&s.minTrafficGap>=0&&s.retreat>3.3&&s.relaunch>.9)
 assert.ok(s.pitch>2&&s.pitch<4.1&&s.noseDrop>.1&&s.noseDrop<.19)
 assert.ok(scenario.corner?s.roll>1.6&&s.roll<4:s.roll<.01)
 assert.ok(s.pitchDelta2<e.info.pitchDelta2*.65&&s.pitchStep<1.3)
 assert.ok(s.rearDelta2MM<e.info.rearDelta2MM*.6&&s.riseDelta2MM<e.info.riseDelta2MM)
 assert.ok(s.compressionMM<=50&&s.extensionMM<=130&&s.treadMM<1.2)
 assert.ok(s.initial.left<s.settled.left*.3&&s.settled.left>.08&&s.settled.tail<1e-6)
 assert.ok(scenario.corner?s.settled.left>s.settled.right*1.65&&s.settled.leftWing>3*s.settled.rightWing:Math.abs(s.settled.left-s.settled.right)<.004)
 assert.ok(.5*(saloon.pitchInertia*hit.pitch**2+saloon.rollInertia*hit.roll**2)<=.015*hit.work+1e-6)
})
