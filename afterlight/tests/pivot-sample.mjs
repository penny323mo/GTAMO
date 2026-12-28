import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {Walker} from '../src/sim/walk.ts'

const up=new Vector3(0,1,0),flat={move:(_player,delta)=>delta},ground=()=>0
export function pivot({degrees,speed,hz=60,height=baseHeight,seconds=1.2}){
 const {root,rig,controls}=actor(height),player=new Walker(flat,0,0),prior={}
 const cut=Math.round(hz*seconds),ticks=Math.ceil(hz*.9),heading=degrees*Math.PI/180
 const record={height,hz,degrees,speed,seconds,slip:0,lock:0,air:0,support:0,knee:1,ankle:1,peak:0,low:1}
 let air=0
 player.yaw=0
 try{
  for(let i=-15;i<cut+ticks;i++){
   player.step({forward:i<0?0:speed/(speed>2.2?5.4:2.2),run:speed>2.2,yaw:i<cut?0:heading},1/hz)
   root.position.set(player.x,player.y,player.z);root.rotation.y=player.yaw
   rig.pose({time:(i+15)/hz,speed:player.speed,action:player.action,ground})
   if(i<cut-1)continue
   root.updateMatrixWorld(true)
   const pelvis=rig.joints.pelvis.getWorldPosition(new Vector3())
   let floor=Infinity,support=false
   for(const s of ['L','R']){
    const pts=controls[s].outsole(),f=rig.motion[s],last=prior[s]
    const lateral=name=>rig.joints[name+'.'+s].getWorldPosition(new Vector3()).sub(pelvis)
      .applyAxisAngle(up,-rig.motion.yaw).x*(s==='L'?1:-1)
    record.knee=Math.min(record.knee,lateral('knee'))
    record.ankle=Math.min(record.ankle,lateral('foot'))
    let slip=Infinity
    for(let k=0;k<pts.length;k++){
     const p=pts[k]
     floor=Math.min(floor,p.y)
     const q=last?.pts[k]
     if(f.planted&&last?.down)record.lock=Math.max(record.lock,p.distanceTo(q))
     if(p.y<.012&&q?.y<.012)slip=Math.min(slip,Math.hypot(p.x-q.x,p.z-q.z))
    }
    if(Number.isFinite(slip))record.slip=Math.max(record.slip,slip)
    if(last?.down&&f.planted&&slip<.001)support=true
    prior[s]={pts,down:f.planted}
   }
   if(i<cut)continue
   record.low=Math.min(record.low,floor)
   record.peak=Math.max(record.peak,floor)
   air=floor>.012?air+1:0
   record.air=Math.max(record.air,air/hz)
   if(support)record.support++
  }
  assert.ok(Math.abs(player.speed-speed)<1e-5)
  assert.ok(Math.cos(player.yaw-heading)>.999)
  return record
 }finally{rig.dispose()}
}

export function verify(row){
 const label=JSON.stringify(row)
 if(row.speed>2.2)assert.ok(row.peak>.03&&row.air<=.22&&row.support>=row.hz*.16,label)
 else assert.ok(row.air<=.12&&row.support>=row.hz*.45,label)
 assert.ok(row.slip<.015*60/row.hz&&row.lock<.006,label)
 assert.ok(row.knee>.044&&row.ankle>.008&&row.low>-.003,label)
}

// The wider sweep is opt-in so ordinary unit runs can keep a short
// representative set. It also runs unchanged against the baseline GLB.
if(import.meta.main){
 for(const hz of [30,60,120])for(const run of [false,true]){
  const speeds=run?[3.6,5.4]:[1.4,2.2]
  const rows=[]
  for(const height of [1.55,baseHeight,1.98])for(const speed of speeds){
   for(const seconds of [1,1.1,1.2,1.3,1.4,1.5])for(const degrees of [-180,-135,-90,-45,45,90,135,180]){
    rows.push(pivot({speed,hz,height,seconds,degrees}))
   }
  }
  const max=name=>Math.max(...rows.map(r=>r[name]))
  const min=name=>Math.min(...rows.map(r=>r[name]))
  const worst=rows.reduce((a,b)=>a.slip>b.slip?a:b)
  let failed=0
  for(const row of rows){
   try{verify(row)}
   catch(error){if(!(error instanceof assert.AssertionError))throw error;failed++}
  }
  if(failed)process.exitCode=1
  console.log(JSON.stringify({hz,speeds,trials:rows.length,failed,worst,
   longestFlight:max('air'),minimumSupport:min('support'),
   minimumKnee:min('knee'),minimumAnkle:min('ankle'),maxPlantDrift:max('lock')}))
 }
}
