import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {Walker} from '../src/sim/walk.ts'
import {isLocomotionMode} from '../src/actors/player-capture.ts'

function measure(hz,mode,hold){
 const {rig,root,controls}=actor(baseHeight),dt=1/hz,ground=()=>0
 const w=new Walker({move:(_,d)=>d,railAhead:()=>null},0,0)
 w.yaw=0
 rig.setLocomotion(mode)
 let start,origin,low=Infinity,minAngle=90,lowest=Infinity,peak=0,prev,prevFeet
 let time=0,anklePeak=0,visible=0
 const joint=k=>rig.joints[k].getWorldPosition(new Vector3())
 try{
  for(let i=-Math.round((hold+.5)*hz);i<=hz;i++){
   const run=i>-Math.round(hold*hz)&&i<=0
   w.step({run,forward:+run,groundResponse:'capture',strideBrake:mode!=='N',bodyGround:ground},dt)
   root.position.set(w.x,w.y,w.z);root.rotation.y=w.yaw
   rig.pose({time:time+=dt,speed:w.speed,action:w.action,ground,groundTravel:w.travel})
   if(i<0)continue
   root.updateMatrixWorld(true)
   const p=joint('pelvis'),h=joint('head'),v=joint('chest').sub(p)
   const feet=['L','R'].map(s=>joint('foot.'+s))
   if(!i){start=p.y;origin=w.z}
   if(prev)peak=Math.max(peak,h.distanceTo(prev)*hz)
   if(prevFeet)for(let j=0;j<2;j++)anklePeak=Math.max(anklePeak,feet[j].distanceTo(prevFeet[j])*hz)
   prev=h;prevFeet=feet
   if(rig.capture.clip==='CMUBrake143')visible++
   low=Math.min(low,p.y)
   if(i*dt<=.3)minAngle=Math.min(minAngle,Math.atan2(v.z,v.y)*180/Math.PI)
   const floor=Math.min(...['L','R'].flatMap(s=>controls[s].outsole().map(pt=>pt.y)))
   lowest=Math.min(floor,lowest)
   if(i*dt>.16)assert.ok(floor<.003)
  }
  return {mode,depth:start-low,minAngle,peak,anklePeak,visible,distance:w.z-origin,lowest}
 }finally{rig.dispose()}
}

for(const hz of [30,60,120])test('the returning foot and the loaded upper body share a continuous stop at '+hz+' Hz',t=>{
 assert.ok(isLocomotionMode('X'))
 for(const hold of [1.4,1.6]){
  const [base,pass,load]=['N','W','X'].map(m=>measure(hz,m,hold))
  t.diagnostic(JSON.stringify({hz,hold,base,pass,load}))
  assert.ok(load.visible&&load.visible===pass.visible)
  assert.equal(load.distance,base.distance)
  assert.ok(load.lowest>-.002)
  assert.ok(load.anklePeak<12&&load.peak<=base.peak*1.05)
  assert.ok(load.depth>pass.depth&&load.depth<base.depth)
  assert.ok(load.minAngle<pass.minAngle-3&&load.minAngle>base.minAngle)
 }
})

test('the first heel on the ground does not skate into a later contact key',()=>{
 for(const hold of [1.2,1.21667,1.55,1.66667,1.675,1.86667]){
  const {rig,root,controls}=actor(baseHeight)
  const w=new Walker({move:(_,d)=>d,railAhead:()=>null},0,0)
  w.yaw=0
  rig.setLocomotion('X')
  let prev,time=0
  try{
   const first=-Math.round(60*hold)
   for(let i=first-29;i<=14;i++){
    const run=i>first&&i<=0
    w.step({run,forward:+run,groundResponse:'capture',strideBrake:true,bodyGround:()=>0},1/60)
    root.position.set(w.x,w.y,w.z)
    root.rotation.y=w.yaw
    rig.pose({time:++time/60,speed:w.speed,action:w.action,ground:()=>0,groundTravel:w.travel})
    if(i<0)continue
    root.updateMatrixWorld(true)
    const next=['L','R'].map(s=>controls[s].outsole())
    if(prev)for(const [side,points] of next.entries()){
      let best=Infinity
      for(const [j,p] of points.entries()){
        const old=prev[side][j]
        if(Math.max(old.y,p.y)<.003)best=Math.min(best,Math.hypot(p.x-old.x,p.z-old.z))
      }
      assert.ok(!Number.isFinite(best)||best<.035,JSON.stringify({hold,i,side,best}))
    }
    prev=next
   }
  }finally{rig.dispose()}
 }
})
