import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Walker} from '../src/sim/walk.ts'
import {brakePath} from '../src/sim/anchor-keys.ts'
import {Physics} from '../src/sim/physics.ts'

const sprint={run:true,forward:1}
const near=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,a+' expected '+b)
function replay(hz,scene={},bodyTravel=true,yaw=0){
 let calls=0
 const w=new Walker({railAhead(){},isClear:scene.isClear?.bind(scene),move(p,d){
   ++calls
   return scene.move?scene.move(p,d):d
 }},0,0)
 w.yaw=yaw
 const step=(input={},dt=1/hz)=>{
   const before=calls
   w.step({groundResponse:'capture',bodyTravel,yaw,...input},dt)
   assert.equal(calls,before+1)
   return [w.x,w.z,w.speed,w.yaw,w.action,w.travel.clip,w.travel.phase]
 }
 const hold=(input=sprint,seconds=1)=>{for(let i=0;i<Math.round(hz*seconds);i++)step(input)}
 return {w,step,hold}
}

for(const hz of [30,60,120])test('V sweeps all 127_20 release keys once at '+hz+' Hz',t=>{
 const yaw=.81,{w,step,hold}=replay(hz,{},true,yaw)
 hold()
 const {x,z}=w
 let last=0
 for(let tick=1;tick<=112*hz/120;tick++){
   step({yaw:-2.2})
   assert.equal(w.travel.bodyBraking,true)
   assert.equal(w.travel.clip,'C2')
   assert.equal(w.travel.anchor,undefined)
   near(w.travel.phase,tick*120/(112*hz))
   near(w.yaw,yaw)
   const next=Math.hypot(w.x-x,w.z-z)
   assert.ok(next>last)
   near((next-last)*hz,w.speed)
   last=next
   const index=tick*30/hz
   if(Number.isInteger(index))near(next,brakePath[index]/1000)
 }
 near(w.x-x,Math.sin(yaw)*.785)
 near(w.z-z,Math.cos(yaw)*.785)
 const end=w.z
 step()
 assert.equal(w.travel.bodyBraking,false)
 assert.equal(w.travel.clip,undefined)
 assert.equal(w.action,'idle')
 hold({})
 assert.equal(w.z,end)
 const n=replay(hz,{},false)
 n.hold()
 const start=n.w.z
 n.hold({})
 t.diagnostic(JSON.stringify({hz,measured:last,N:n.w.z-start}))
})

for(const hz of [30,60,120])test('V yields to the first new command and discards a blocked sweep at '+hz+' Hz',()=>{
 for(const kind of ['jump','combat','run','side','reverse','blocked','fold','place']){
   let blocked=false
   const {w,step,hold}=replay(hz,{move:(_,d)=>blocked?{...d,z:.002}:d})
   hold();hold({},.1)
   assert.equal(w.travel.bodyBraking,true)
   const z=w.z
   if(kind==='fold')w.stopOnSurfaceChange()
   else if(kind==='place')w.place(3,4)
   else{
     blocked=kind==='blocked'
     step(({jump:{jump:true},combat:{groundResponse:'combat'},run:sprint,side:{right:1},reverse:{forward:-1,run:true}})[kind])
   }
   assert.equal(w.travel.bodyBraking,false,kind)
   if(kind==='jump')assert.equal(w.action,'jump')
   if(kind==='combat')assert.equal(w.travel.clip,undefined)
   if(kind==='run')assert.ok(w.z>z&&w.speed>1.89)
   if(kind==='side')assert.ok(w.x<0)
   if(kind==='reverse'){
     assert.ok(Math.abs(w.yaw)>0)
     assert.equal(w.travel.clip,'C16')
     let reverse
     for(let j=2;j<=Math.ceil(.25*hz);j++){
       const before=w.z
       step({forward:-1,run:true})
       if(w.z<before)reverse??=j/hz
     }
     assert.ok(reverse<=.2&&w.z<z)
   }
   if(kind==='blocked'||kind==='fold'||kind==='place'){
     blocked=false
     step()
     near(w.z,kind==='place'?4:z+(kind==='blocked'?.002:0))
     assert.equal(w.speed,0)
   }
 }
})

test('V leaves slow, short, turning, sloping and obstructed releases on N',()=>{
 for(const kind of ['slow','short','turn','slope','gap','wall','landing']){
   const scene={isClear:(x,y,z)=>kind!=='wall'||z<start+.5}
   const n=replay(60,scene,false),v=replay(60,scene)
   for(const r of [n,v]){
     r.hold(kind==='slow'?{forward:1}:sprint,kind==='short'?.25:1)
     if(kind==='turn')r.step({right:1,run:true})
     if(kind==='landing'){
       r.step({jump:true})
       while(r.w.y>0)r.step()
     }
   }
   const start=v.w.z
   const bodyGround=(x,z)=>kind==='slope'?.05*x:kind==='gap'&&z>start+.4?undefined:0
   for(let i=0;i<65;i++)assert.deepEqual(v.step({bodyGround}),n.step({bodyGround}),kind)
 }
})

test('V clips an uneven last tick and sheds all residual velocity',()=>{
 const {w,step,hold}=replay(60)
 hold({forward:.8,run:true})
 const start=w.z
 for(const dt of [.027,.041,.008,.033,.024,.012,.073,.073,.169,.119,.163,.11,.11])step({},dt)
 near(w.z-start,.785*.8)
 assert.equal(w.travel.phase,1)
 const end=w.z
 step({jump:true})
 assert.equal(w.action,'jump')
 assert.equal(w.z,end)
})

test('V consumes late real Rapier contact without carrying the rest of the path',async()=>{
 await Physics.init()
 for(const hz of [30,60,120]){
   const scene=new Physics()
   try{
     const {w,step,hold}=replay(hz,scene)
     hold();step()
     assert.equal(w.travel.bodyBraking,true)
     const start=w.z,face=start+.31+.018+.083
     scene.replace([{x:0,z:face+.1,width:3,depth:.2,height:2,yaw:0}])
     for(let i=0;i<.2*hz&&w.travel.bodyBraking;i++)step()
     assert.equal(w.travel.bodyBraking,false)
     assert.ok(w.z>start&&w.z+.31<=face&&scene.isClear(w.x,w.y,w.z))
     const z=w.z
     scene.replace([]);step()
     assert.equal(w.z,z)
     step({forward:-1})
     assert.ok(w.z<z)
   }finally{scene.dispose()}
 }
})
