import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Walker,wrap} from '../src/sim/walk.ts'

const scene={move:(_,delta)=>delta,railAhead:()=>undefined}
const tune={yaw:0,groundResponse:'capture'}
function runFor(hz,motion){
 const w=new Walker(scene,0,0)
 w.yaw=0
 const step=(input={},count=1)=>{
   for(let i=0;i<count;i++)w.step({...tune,...input},1/hz)
   return w
 }
 motion(w,step)
}
for(const hz of [30,60,120]){
 for(const run of [false,true]){
  const top=run?5.4:2.2
  const go={forward:1,run}
  test('recorded '+(run?'sprint':'walk')+' makes a finite last step after release '+hz,()=>{
    runFor(hz,(w,advance)=>{
      advance(go)
      assert.ok(w.speed>.025&&w.speed<top*.45)
      advance(go,Math.floor(.1*hz)-1)
      assert.ok(w.speed>top*.11&&w.speed<top*.82,'100 ms from rest '+w.speed)
      advance(go,hz)
      assert.ok(Math.abs(w.speed-top)<.001)
      const z=w.z
      advance()
      assert.ok(w.speed>0&&w.speed<top-.01)
      advance({},Math.ceil(.22*hz)-1)
      const travel=w.z-z
      assert.ok(travel>(run?.16:.04)&&travel<(run?.39:.17),'gather '+travel)
      assert.equal(w.speed,0)
      assert.equal(w.action,'idle')
      const after=w.z
      advance({},hz)
      assert.equal(w.z,after)
    })
  })
  test('opposite thumb unloads the old stance then changes direction '+run+' '+hz,()=>{
    runFor(hz,(w,advance)=>{
      advance(go,hz)
      const z=w.z
      const back={forward:-1,run}
      advance(back)
      assert.ok(w.speed<top-.01&&w.z>z&&Math.abs(w.yaw)>0)
      let v=w.z,min=top
      for(let k=1;k<Math.ceil(.20*hz);k++){
        v=w.z
        advance(back)
        min=Math.min(min,w.speed)
      }
      assert.ok(w.z<v&&Math.abs(wrap(w.yaw-Math.PI))<.78,'slow turnaround '+(w.z-v)+' yaw '+w.yaw)
      assert.ok(min<top*.31,'pivot minimum '+min)
      advance(back,hz)
      assert.ok(w.z<z-.5&&Math.abs(w.speed-top)<.001)
    })
  })
 }
}
test('a held stick cannot store motion in a wall or pull out after a stop',()=>{
 let blocked=false
 const w=new Walker({...scene,move:(_,delta)=>blocked?{...delta,z:0}:delta},0,0)
 const go={...tune,forward:1,run:true}
 for(let i=0;i<50;i++)w.step(go,1/60)
 blocked=true
 for(let i=0;i<20;i++)w.step(go,1/60)
 const z=w.z
 assert.equal(w.speed,0)
 blocked=false
 w.step(tune,1/60)
 assert.equal(w.z,z)
 w.step(go,1/60)
 assert.ok(w.speed>0&&w.speed<.95)
})
test('a surface change drops the whole release tail and a small analogue tap never drifts',()=>{
 runFor(60,(w,advance)=>{
   advance({forward:.1},2)
   const near=w.z
   advance({},30)
   assert.ok(w.z-near<.008)
   advance({forward:1,run:true},51)
   advance()
   const z=w.z
   w.stopOnSurfaceChange()
   advance({},30)
   assert.equal(w.z,z)
   assert.equal(w.action,'idle')
 })
})
test('the existing direct release and recorded mode share takeoff height, but not ground deceleration',()=>{
 const rows=[]
 for(const response of ['direct','capture']){
  const w=new Walker(scene,0,0)
  const advance=input=>w.step({...tune,groundResponse:response,...input},1/60)
  for(let i=0;i<65;i++)advance({forward:1,run:true})
  const start=w.z
  advance({jump:true,forward:1,run:true})
  let top=0,air=0
  while(w.y>0&&air<90){top=Math.max(w.y,top);air++;advance({})}
  const land=w.z
  for(let i=0;i<15;i++)advance({})
  rows.push({air,top,flight:land-start,tail:w.z-land})
 }
 assert.equal(rows[0].air,rows[1].air)
 assert.equal(rows[0].top,rows[1].top)
 assert.ok(rows[0].flight>3&&Math.abs(rows[0].flight-rows[1].flight)<.001)
 assert.equal(rows[0].tail,0)
 assert.ok(rows[1].tail>.16&&rows[1].tail<.39)
})
