import {actor,baseHeight} from '../tests/height-fixture.mjs'
import {Vector3} from 'three'
import {writeFileSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {performance} from 'node:perf_hooks'
import assert from 'node:assert/strict'
const check=path=>createHash('sha256').update(readFileSync(path)).digest('hex')
const paths=['flat','climb','downhill','bend-left','bend-right','stop','corner','reverse']
const tests=[],sid=['L','R']
function trial(h,hz,mode,early){
 const {root,rig,controls}=actor(h,early),dt=1/hz
 let vx=0,vz=0,yaw=0,x=12,z=15
 const ramp=(x,z)=>mode==='flat'?0:.37+(mode==='downhill'||mode==='bend-left'?-.105:.105)*z-.03*x
 const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
 const held={},prev={}
 let lastAct='idle'
 const result={height:h,hz,mode,early,frames:0,anchors:0,actualSoleSamples:0,plantedProbes:0,maxDrift:0,maxAnchor:0,maxGround:0,maxSoleResidual:0,minimumClearance:100,maxHip:0,maxStopJump:0,maxHandOnAction:0,maxFootOnAction:0,maxSwing:0}
 const speedLimit=(mode.startsWith('bend')?2.2:5.4)
 const curved=mode==='bend-left'?-3.82:mode==='bend-right'?3.82:0
 for(let i=0;i<hz*4;i++){
  const time=i*dt
  result.frames++
  let speed
  if(curved){
    yaw=time*curved;x=12+speedLimit*(1-Math.cos(yaw))/curved;z=15+speedLimit*Math.sin(yaw)/curved
    speed=speedLimit
  }else{
    const v=time<.3||time>=3.15?0:speedLimit
    const target=time<1.51?0:mode==='corner'?Math.PI/2:mode==='reverse'?Math.PI:0
    if(v)yaw+=wrap(target-yaw)*(1-Math.exp(-18*dt))
    const approach=x=>Math.min(dt*26,Math.max(-dt*26,x))
    vx+=approach(v*Math.sin(target)-vx);vz+=approach(v*Math.cos(target)-vz)
    if(mode==='stop' && time>=3.15)vx=vz=0
    x+=vx*dt;z+=vz*dt
    speed=Math.hypot(vx,vz)
  }
  const action=speed>3?'run':speed>.1?'walk':'idle'
  root.position.set(x,ramp(x,z),z);root.rotation.y=yaw
  rig.pose({time,speed,action,ground:ramp})
  root.updateMatrixWorld(true)
  const hip=rig.joints.pelvis.getWorldPosition(new Vector3())
  for(const side of sid){
   const foot=rig.motion[side],shoe=controls[side]
   const centre=shoe.sole(),hand=rig.joints['hand.'+side].getWorldPosition(new Vector3())
   const marks=shoe.contact()
   if(foot.planted){
    result.anchors++
    held[side]??=marks.map(p=>p.clone())
    for(const [j,p] of marks.entries()){
     result.maxDrift=Math.max(result.maxDrift,p.distanceTo(held[side][j]))
     result.plantedProbes++
    }
    result.maxAnchor=Math.max(result.maxAnchor,centre.distanceTo(foot.anchor))
    for(const a of [-.06,0,.176]){
     const p=shoe.sole(a)
     result.maxGround=Math.max(result.maxGround,Math.abs(p.y-ramp(p.x,p.z)))
    }
   }else held[side]=undefined
   if(i%6===0){
    const points=shoe.outsole()
    result.actualSoleSamples+=points.length
    const min=Math.min(...points.map(p=>p.y-ramp(p.x,p.z)))
    result.minimumClearance=Math.min(result.minimumClearance,min)
    if(foot.planted)result.maxSoleResidual=Math.max(result.maxSoleResidual,Math.abs(min))
   }
   if(prev[side]){
    const q=prev[side],distance=centre.distanceTo(q.centre)
    if(q.planted && action==='idle' && lastAct!=='idle')result.maxStopJump=Math.max(result.maxStopJump,distance)
    result.maxHip=Math.max(result.maxHip,Math.abs(q.hip.y-hip.y)*hz)
    result.maxSwing=Math.max(result.maxSwing,distance*hz)
    if(action!==lastAct){
     result.maxHandOnAction=Math.max(result.maxHandOnAction,q.hand.distanceTo(hand)*hz)
     result.maxFootOnAction=Math.max(result.maxFootOnAction,distance*hz)
    }
   }
   prev[side]={centre,hand,hip,planted:foot.planted}
  }
  lastAct=action
 }
 rig.dispose()
 return result
}
const start=performance.now()
for(const h of [1.55,1.68,baseHeight,1.91,1.98])for(const hz of [30,60,120])for(const mode of paths)tests.push(trial(h,hz,mode,tests.length%3===1))
const elapsed=performance.now()-start
const total=k=>tests.reduce((n,t)=>n+t[k],0)
const peak={}
for(const k of Object.keys(tests[0]).filter(k=>k.includes('max')||k.includes('min'))){
 const worst=tests.reduce((a,b)=>(a[k]>b[k])===k.startsWith('max')?a:b)
 peak[k]={value:worst[k],route:worst.mode,h:worst.height,hz:worst.hz}
}
const files=['public/assets/long.glb','src/actors/humanoid.ts','src/actors/locomotion.ts','tools/height-probe.mjs','tests/height-fixture.mjs']
const summary={tests:tests.length,elapsedMs:elapsed,frames:total('frames'),anchors:total('anchors'),actualSoleSamples:total('actualSoleSamples'),plantedProbes:total('plantedProbes'),peak}
const report={unit:'m',source:Object.fromEntries(files.map(path=>[path,check(path)])),summary,tests}
writeFileSync(process.argv[2]??'evidence/height/trajectories.json',JSON.stringify(report,null,2))
console.log(JSON.stringify(summary,null,2))
for(const t of tests){
 const ref=t.height+' '+t.mode+' '+t.hz+' Hz '
 assert.ok(t.anchors>t.hz,ref+'sparse contact')
 assert.ok(t.maxDrift<.006 && t.maxAnchor<.003,ref+'drift '+[t.maxDrift,t.maxAnchor])
 assert.ok(t.maxGround<.003 && t.maxSoleResidual<.003 && t.minimumClearance>-.009,ref+'incline residual '+[t.maxGround,t.maxSoleResidual,t.minimumClearance])
 assert.ok(t.maxStopJump<.003,ref+'stop '+t.maxStopJump)
 assert.ok(t.maxHip<4 && t.maxHandOnAction<13 && t.maxFootOnAction<13,ref+'movement spike '+[t.maxHip,t.maxHandOnAction,t.maxFootOnAction])
}
