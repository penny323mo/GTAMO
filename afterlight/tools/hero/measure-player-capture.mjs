// All differences after final skeleton evaluation, in the common character
// frame. A single Walker supplies identical physical positions for A, B and C.
import {Quaternion,Vector3} from 'three'
import {actor,baseHeight} from '../../tests/height-fixture.mjs'
import {Walker} from '../../src/sim/walk.ts'
import {captureJoints as joints} from '../../src/actors/player-takes.ts'
const scenarios={
 walk:[[120,1.4,0]],brisk:[[120,2.2,0]],jog:[[120,3.6,0]],sprint:[[120,5.4,0]],
 firstWalk:[[15,0,0],[46,2.2,0],[30,0,0]],
 firstRun:[[15,0,0],[46,5.4,0],[30,0,0]],
 pace:[[90,1.4,0],[60,5.4,0],[60,1.4,0]],
 left:[[90,5.4,0],[45,5.4,90]],right:[[90,5.4,0],[45,5.4,-90]],
 turnaround:[[90,5.4,0],[50,5.4,180]],
 ready:[[90,5.4,0],[38,0,0,true]]
}
const frame=1/60,ground=()=>0
const summarize=values=>{
 const a=values.slice().sort((a,b)=>a-b)
 return {mean:a.reduce((x,y)=>x+y,0)/a.length,p95:a[Math.floor(a.length*.95)],max:a.at(-1)}
}
function simulate(legs){
 const w=new Walker({move:(_,d)=>d},0,0),data={A:[],B:[],C:[]}
 w.yaw=0
 const rigs=Object.keys(data).map(mode=>{
  const a=actor(baseHeight),origin={}
  a.rig.setLocomotion(mode)
  for(const k of joints)origin[k]=a.rig.joints[k].getWorldQuaternion(new Quaternion()).invert()
  return {...a,mode,origin}
 })
 let tick=0
 try{
  for(const [count,speed,degrees,ready=false] of legs)for(let i=0;i<count;i++){
   w.step({groundResponse:'direct',forward:speed/(speed>2.2?5.4:2.2),run:speed>2.2,yaw:degrees*Math.PI/180},frame)
   for(const {root,rig,mode,origin,controls} of rigs){
    root.position.set(w.x,w.y,w.z);root.rotation.y=w.yaw
    rig.pose({time:tick*frame,speed:w.speed,action:w.action,ground,ready})
    root.updateMatrixWorld(true)
    const inverse=root.quaternion.clone().invert(),angles={},positions={}
    for(const k of joints){
     const bone=rig.joints[k]
     angles[k]=bone.getWorldQuaternion(new Quaternion()).premultiply(inverse).multiply(origin[k])
     positions[k]=bone.getWorldPosition(new Vector3()).sub(root.position).applyQuaternion(inverse)
    }
    const shoes=['L','R'].map(s=>Math.min(...controls[s].outsole().map(v=>v.y)))
    const capture=rig.capture
    data[mode].push({tick,angles,positions,shoes,action:w.action,clip:capture.clip,weight:capture.influence,
      targets:mode==='B'?Object.fromEntries(joints.map(k=>[k,capture.target[k].clone()])):null})
   }
   tick++
  }
 }finally{for(const {rig} of rigs)rig.dispose()}
 return data
}
const report={}
for(const [name,route]of Object.entries(scenarios)){
 const data=simulate(route),first=route.length===1?60:route[0][0]
 const table=report[name]={frames:data.A.length-first,clips:{},modes:{}}
 for(const b of data.B.slice(first))table.clips[b.clip]=Math.max(table.clips[b.clip]??0,b.weight)
 for(const [mode,frames]of Object.entries(data)){
  const rows=frames.slice(first)
  const stats=table.modes[mode]={
   headMm:summarize(rows.map(r=>r.positions.head.y*1000)),pelvisMm:summarize(rows.map(r=>r.positions.pelvis.y*1000)),
   minSoleMm:Math.min(...rows.flatMap(r=>r.shoes))*1000,joints:{}
  }
  for(const k of joints){
   const degrees=rows.map(r=>180/Math.PI*r.angles[k].angleTo(data.B[r.tick].targets[k]))
   const offset=rows.map(r=>1000*r.positions[k].distanceTo(data.B[r.tick].positions[k]))
   const velocity=rows.map(r=>180/Math.PI*r.angles[k].angleTo(frames[r.tick-1].angles[k]))
   const excursion=rows.map(r=>1000*r.positions[k].distanceTo(frames[r.tick-1].positions[k]))
   stats.joints[k]={errorDeg:summarize(degrees),offsetMm:summarize(offset),stepDeg:summarize(velocity),
    stepMm:summarize(excursion),maxAt:rows[excursion.indexOf(Math.max(...excursion))].tick,
    rawFrames:degrees.filter(x=>x<.01).length}
  }
 }
}
console.log(JSON.stringify(report,(_key,n)=>typeof n==='number'?Math.round(n*10000)/10000:n,1))
