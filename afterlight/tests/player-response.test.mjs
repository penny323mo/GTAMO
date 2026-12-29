import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {Walker,wrap} from '../src/sim/walk.ts'
import {travelPlayer} from '../src/actors/travel.ts'
import {travelAnimations,channels} from '../src/actors/travel-animations.ts'

const ground=()=>0,flat={move:(_,d)=>d},dt=1/60
const direct={groundResponse:'direct'}
function player(){
 const w=new Walker(flat,0,0)
 w.yaw=0
 return w
}
function pose(a,w,time){
 a.root.position.set(w.x,w.y,w.z);a.root.rotation.y=w.yaw
 a.rig.pose({time,speed:w.speed,action:w.action,ground})
 a.root.updateMatrixWorld(true)
}

for(const run of [false,true]){
 test('street acceleration follows one speed budget in every direction, run='+run,()=>{
  for(const hz of [30,60,120]){
   const first=[0,Math.PI/4,Math.PI*.68,-Math.PI/2].map(yaw=>{
    const w=player()
    w.step({...direct,forward:1,run,yaw},1/hz)
    return w.speed
   })
   assert.ok(Math.min(...first)>0&&Math.max(...first)/Math.min(...first)<1.05,JSON.stringify({hz,first}))
  }
 })
 test('a released street stick stops without moving the final planted spot, run='+run,t=>{
  let worst=0
  for(const hz of [30,60,120])for(const yaw of [0,.6,Math.PI/4,2.7]){
   const w=player()
   for(let i=0;i<hz;i++)w.step({...direct,forward:1,run,yaw},1/hz)
   const start=[w.x,w.z]
   for(let i=0;i<hz/2;i++)w.step({...direct,run,yaw},1/hz)
   worst=Math.max(worst,Math.hypot(start[0]-w.x,start[1]-w.z))
   assert.equal(w.action,'idle')
  }
  t.diagnostic('worst distance after release '+worst)
  assert.ok(worst<=(run?.08:.03))
 })
 test('a continuous street reversal keeps a stepping action through zero velocity, run='+run,()=>{
  const w=player(),seen=new Set()
  for(let i=-60;i<45;i++){
   w.step({...direct,forward:1,run,yaw:i<0?0:Math.PI},dt)
   if(i>=0)seen.add(w.action)
  }
  assert.ok(!seen.has('idle'),[...seen].join(' → '))
  assert.ok(Math.abs(w.speed-(run?5.4:2.2))<.0001)
 })
 test('the visible direction follows the street stick without a second heading delay, run='+run,t=>{
  const rows=[]
  for(const degrees of [45,-45,90,-90,180,-180]){
   const a=actor(baseHeight),w=player(),goal=degrees*Math.PI/180
   let settled=null,lag=0
   try{
    for(let i=-90;i<36;i++){
     w.step({...direct,forward:+(i>=-72),run,yaw:i<0?0:goal},dt)
     pose(a,w,(i+90)*dt)
     if(i<0)continue
     const m=a.rig.motion
     if(Math.abs(wrap(goal-m.yaw))<Math.PI/18)settled??=i+1
     lag=Math.max(lag,Math.abs(wrap(w.yaw-m.yaw)))
    }
   }finally{a.rig.dispose()}
   rows.push({degrees,settled,lag})
  }
  t.diagnostic(JSON.stringify(rows))
  for(const {degrees,settled,lag} of rows){
   assert.ok(settled>0&&settled<=({45:5,90:7,180:12})[Math.abs(degrees)],'heading '+degrees+' took '+settled+' ticks')
   assert.ok(lag<.30,'root and planted body differ by '+lag+' radians')
  }
 })
}

// Perturb just the captured ankle height in memory. Both actors retain
// identical clip weights, backbone, phase, controller travel and foot locks.
const raised=travelAnimations.map(c=>{
 const clip=c.clone(),track=clip.tracks.find(t=>t.name==='.landmarks')
 for(let i=0;i<track.values.length;i+=channels)for(const ix of [16,28])track.values[i+ix]+=.020
 return clip
})
for(const run of [false,true])test('the free ankle still reads its authored height in a corner, run='+run,t=>{
 let n=0,silent=0,response=0,locked=0,drift=0
 for(const degrees of [45,-45,90,-90,180,-180])for(const cut of [60,66,72,78,84,90]){
  const a=actor(baseHeight),b=actor(baseHeight),w=player(),goal=degrees*Math.PI/180
  pose(a,w,0);pose(b,w,0)
  const old=b.rig.motion.travel
  old.dispose();b.rig.motion.travel=travelPlayer(old.legRatio,raised)
  try{
   for(let i=-15;i<cut+15;i++){
    w.step({...direct,forward:i<0?0:1,run,yaw:i<cut?0:goal},dt)
    pose(a,w,(i+16)*dt);pose(b,w,(i+16)*dt)
    if(i<cut)continue
    for(const [s,k]of [['L',16],['R',28]]){
     const y=o=>o.rig.joints['foot.'+s].getWorldPosition(new Vector3()).y
     const difference=y(b)-y(a)
     assert.ok(Math.abs(b.rig.motion.travel.pose[k]-a.rig.motion.travel.pose[k]-.02)<.00001)
     if(a.rig.motion[s].planted&&b.rig.motion[s].planted){
      locked++;drift=Math.max(drift,Math.abs(difference))
     }else if(!a.rig.motion[s].planted&&y(a)>.125){
      n++;response+=difference
      if(Math.abs(difference)<.0001)silent++
     }
    }
   }
  }finally{a.rig.dispose();b.rig.dispose()}
 }
 t.diagnostic(JSON.stringify({run,n,silent,meanMm:response/n*1000,locked,drift}))
 assert.ok(n>250&&response/n>.005&&silent/n<.40)
 assert.ok(locked>70&&drift<.001)
})

test('combat coast remains intentional and distinct from direct braking',()=>{
 const trial=groundResponse=>{
  const w=player()
  for(let i=0;i<60;i++)w.step({forward:1,run:true,groundResponse},dt)
  const z=w.z
  for(let i=0;i<25;i++)w.step({groundResponse},dt)
  return w.z-z
 }
 assert.ok(trial('combat')>.48)
 assert.ok(trial('direct')<=.08)
 assert.equal(trial('combat'),trial(undefined))
})
