import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {gaitCadence} from '../src/actors/locomotion.ts'
import {Walker} from '../src/sim/walk.ts'

const up=new Vector3(0,1,0),sides=['L','R']
const flat={move:(_w,delta)=>delta}
const heights=[1.55,baseHeight,1.98]
const world=(a,k)=>a.joints[k].getWorldPosition(new Vector3())
const local=(a,k)=>world(a,k).sub(world(a,'pelvis')).applyAxisAngle(up,-a.motion.yaw).divideScalar(a.root.scale.x)
function measure(a,record){
  for(const s of sides){
    const leg=s==='L'?1:-1
    const hip=local(a,'thigh.'+s).x*leg,knee=local(a,'knee.'+s).x*leg,ankle=local(a,'foot.'+s).x*leg
    record.inside=Math.max(record.inside,(hip+ankle)*.5-knee)
    record.knee=Math.min(record.knee,knee)
    record.shoe=Math.min(record.shoe,ankle)
  }
}

test('walking pace, a brisk full-stick walk and a sprint have distinct step lengths without changing Walker speed',()=>{
  for(const [run,speed,min,max] of [[false,1,97,111],[false,1.4,113,129],[false,2.2,155,164],[true,5.4,190,203]]){
    const w=new Walker(flat,0,0),{rig:a}=actor(baseHeight)
    w.yaw=0
    try{
      let steps=0,last=0,begin
      for(let i=0;i<=540;i++){
        w.step({forward:run?1:speed/2.2,run},1/60)
        a.root.position.set(w.x,0,w.z)
        a.pose({time:i/60,speed:w.speed,action:w.action})
        const half=Math.floor(a.motion.phase*2)
        if(i===60)begin=w.z
        if(i>60&&half!==last)steps++
        last=half
      }
      const stride=gaitCadence(w.action,w.speed)
      assert.ok(Math.abs((w.z-begin)/8-speed)<1e-5,'actual controller speed')
      assert.ok(stride*120>=min&&stride*120<=max,'steps/min '+speed+' '+stride*120)
      assert.ok(Math.abs(steps-stride*16)<1,'foot clock and cadence disagree')
      assert.ok(Math.abs(a.motion.stepLength*steps-(w.z-begin))<a.motion.stepLength)
    }finally{a.dispose()}
  }
})

test('knees track the shoe line and stay outside the pelvis centre on both tight bends',()=>{
 for(const height of heights)for(const turn of [-3.82,3.82]){
   const {root,rig:a}=actor(height),r=2.2/turn,record={inside:0,knee:1,shoe:1}
   try{
     for(let i=0;i<=360;i++){
       const time=i/120,yaw=time*turn
       root.position.set(r*(1-Math.cos(yaw)),0,r*Math.sin(yaw));root.rotation.y=yaw
       a.pose({time,speed:2.2,action:'walk'})
       if(i>60)measure(a,record)
     }
     assert.ok(record.inside<.018&&record.knee>.055&&record.shoe>.022,JSON.stringify({height,turn,...record}))
   }finally{a.dispose()}
 }
})

test('a real Walker reversal releases the old anchor before either knee crosses the centre line',()=>{
 for(const height of heights)for(const hz of [30,60,120])for(const run of [false,true]){
   const {root,rig:a}=actor(height),w=new Walker(flat,0,0),record={inside:0,knee:1,shoe:1}
   w.yaw=0
   try{
     for(let i=0;i<3*hz;i++){
       const time=i/hz
       w.step({forward:time<.25?0:1,yaw:time<1.42?0:Math.PI,run},1/hz)
       root.position.set(w.x,0,w.z);root.rotation.y=w.yaw
       a.pose({time,speed:w.speed,action:w.action})
       if(time>1.22&&time<2.13)measure(a,record)
     }
     assert.ok(record.knee>.044&&record.shoe>.008,JSON.stringify({height,hz,run,...record}))
   }finally{a.dispose()}
 }
})

test('stopping a walk gathers one leg at a time instead of lifting both trainers together',()=>{
 for(const height of heights)for(const hz of [30,60,120]){
   const {root,rig:a,controls}=actor(height)
   try{
     const ground=(x,z)=>.044*z-.01*x
     for(let j=0;j<12;j++){
       const phase=(j+.19)/12
       a.reset();root.position.set(0,0,0)
       const time=phase*root.scale.y/gaitCadence('walk',2.2)
       a.pose({time,action:'walk',speed:2.2,ground})
       let full=0
       for(let i=1;i<=Math.ceil(hz*.43);i++){
         a.pose({time:time+i/hz,action:'idle',speed:0,ground})
         const floor=sides.map(s=>{const v=controls[s].sole();return v.y-ground(v.x,v.z)})
         if(floor.every(y=>Math.abs(y)<.004))full++
         assert.ok(Math.min(...floor)<.004&&Math.min(...floor)>-.004,'unsupported stop '+[height,hz,j,i,...floor])
       }
       assert.ok(full>=2,'must settle both shoes')
     }
   }finally{a.dispose()}
 }
})

test('sprint starts and stops do not drag tread across the floor during the weight transfer',()=>{
 const {root,rig:a,controls}=actor(1.79),ground=()=>0
 try{
  // Start with the recorded release, then sweep the final stride.
  for(const cut of [570,554,557,560,563,566,569,572,575,578,581,584,587]){
   const previous={},ankles={},w=new Walker(flat,0,0)
   w.yaw=0
   a.reset()
   let worst=0,at='',support=0
   for(let i=-60;i<Math.max(600,cut+36);i++){
     // Reproduce both braking windows from the 600-tick camera comparison.
     const stop=i>=444&&i<474||i>=cut,turn=Math.max(0,Math.min(1,(i-482)/46))
     w.step({yaw:turn*Math.PI*.56,forward:stop?0:1,run:i>=228&&i<444||i>=527&&i<cut},1/60)
     root.position.set(w.x,w.y,w.z);root.rotation.y=w.yaw
     a.pose({time:(i+61)/60,speed:w.speed,action:w.action,ground})
     root.updateMatrixWorld(true)
     let floor=Infinity
     for(const s of sides){
       // Measure free shoes too. A defect can otherwise disappear from
       // the tread test by lifting both feet off the ground on the bad tick.
       const ankle=world(a,'foot.'+s)
       if(i===cut+11){
         const jump=Math.hypot(ankle.x-ankles[s].x,ankle.z-ankles[s].z)
         assert.ok(jump<.05,'last braking step '+[cut,i,s,jump])
       }
       ankles[s]=ankle
       const pts=controls[s].outsole()
       let slip=Infinity
       pts.forEach((p,k)=>{
         floor=Math.min(floor,p.y)
         const prior=previous[s]?.[k]
         if(prior?.y<.012&&p.y<.012)slip=Math.min(slip,Math.hypot(p.x-prior.x,p.z-prior.z))
       })
       previous[s]=pts
       if(Number.isFinite(slip)&&i>=0){
         support++
         if(slip>worst){worst=slip;at=s+' tick '+i}
       }
     }
     if(i>=cut+15)assert.ok(Math.abs(floor)<.004,'floating support '+[cut,i,floor])
   }
   assert.ok(support>=380&&worst<.015,'release '+cut+' '+at+' moved '+worst+' over '+support+' near-ground samples')
  }
 }finally{a.dispose()}
})
