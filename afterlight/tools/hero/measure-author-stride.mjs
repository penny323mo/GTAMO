// The licensed Grab3D walk and run are in-place. This independently measures
// distance from the backward stroke of the loaded ankle on the Long skeleton.
// For non-in-place ACCAD root deltas use source-stride.mjs instead.
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from '../../tests/height-fixture.mjs'
import {captureJoints} from '../../src/actors/player-takes.ts'
import {authorTakes} from '../../src/actors/author-takes.ts'
import {authorStride} from '../../src/actors/author-ground.ts'

const channels=3+captureJoints.length*4
const measure=(values,key)=>{
 const average=k=>values.reduce((sum,v)=>sum+v[k],0)/values.length
 const x=average('phase'),y=average(key)
 const offset=values.reduce((sum,v)=>sum+(v.phase-x)*(v[key]-y),0)
 const variance=values.reduce((sum,v)=>sum+(v.phase-x)**2,0)
 const distance=-offset/variance
 const residual=values.reduce((sum,v)=>sum+(v[key]-y+distance*(v.phase-x))**2,0)
 return {distance,rms:Math.sqrt(residual/values.length)}
}
const avatar=actor(baseHeight)
const {rig,root}=avatar
const position=key=>rig.joints[key].getWorldPosition(new Vector3())
const legs=['L','R'].map(s=>position('thigh.'+s).distanceTo(position('knee.'+s))
 +position('knee.'+s).distanceTo(position('foot.'+s)))
const ratio=(legs[0]+legs[1])/(2*.818)
const report={model:'Long',height:baseHeight,legRatio:ratio,framesPerCycle:240,tracks:{}}
try{
 rig.setLocomotion('D')
 for(const [action,speed,clip,window]of [['walk',2.2,'GrabWalk',[.055,.42]],['run',5.4,'GrabRun',[.064,.188]]]){
  const samples=atob(authorTakes[clip].data).length/(2*channels)
  const duration=(samples-1)/24
  const sides={}
  for(const s of ['L','R']){
   const frames=[]
   for(let i=0;i<report.framesPerCycle;i++){
    const phase=i/report.framesPerCycle
    const clock=(phase+(s==='R'?.5:0))%1
    rig.pose({action,time:clock,phase:clock,speed})
    root.updateMatrixWorld(true)
    const ankle=position('foot.'+s),toe=position('toes.'+s)
    const low=Math.min(...avatar.controls[s].outsole().map(p=>p.y))
    frames.push({phase,ankle:ankle.z,toe:toe.z,ankleY:ankle.y,toeY:toe.y,low})
   }
   const selected=frames.filter(v=>v.phase>=window[0]&&v.phase<=window[1])
   sides[s]={count:selected.length,ankle:measure(selected,'ankle'),toe:measure(selected,'toe')}
   if(process.argv.includes('--frames'))sides[s].frames=frames
  }
  const distance=(sides.L.ankle.distance+sides.R.ankle.distance)/2
  const accepted=authorStride(action==='run'?1:0,ratio)
  assert.ok(Math.abs(accepted-distance)<.00051,JSON.stringify({action,distance,accepted}))
  report.tracks[clip]={samples,rate:24,duration,window,sides,distance,accepted,
   nativeSpeed:distance/duration,controlledSpeed:speed,controlledPeriod:accepted/speed}
 }
}finally{rig.dispose()}
console.log(JSON.stringify(report,null,2))
