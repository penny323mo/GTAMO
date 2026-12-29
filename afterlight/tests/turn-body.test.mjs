import test from 'node:test'
import assert from 'node:assert/strict'
import {Quaternion,Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {Walker} from '../src/sim/walk.ts'

const up=new Vector3(0,1,0),rad=Math.PI/180
const ground=()=>0
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))/rad
function turn(hz,heading,run){
 const {root,rig}=actor(baseHeight)
 const w=new Walker({move:(_,d)=>d},0,0),cut=Math.round(hz*1.4)
 const pos=k=>rig.joints[k].getWorldPosition(new Vector3())
 const q=k=>rig.joints[k].getWorldQuaternion(new Quaternion()).normalize()
 const bind=Object.fromEntries(['pelvis','chest','head'].map(k=>[k,q(k).invert()]))
 const result=[]
 w.yaw=0;rig.setLocomotion('F')
 try{
  for(let i=-15;i<cut+Math.ceil(hz*.9);i++){
   w.step({forward:i<0?0:1,yaw:i<cut?0:heading*rad,run,groundResponse:'capture'},1/hz)
   root.position.set(w.x,w.y,w.z);root.rotation.y=w.yaw
   rig.pose({time:(i+15)/hz,speed:w.speed,action:w.action,ground,groundTravel:w.travel})
   if(i<cut)continue
   root.updateMatrixWorld(true)
   const yaw=root.rotation.y+rig.motion.yawOffset
   const relative=k=>{
    const front=new Vector3(0,0,1).applyQuaternion(q(k).multiply(bind[k])).applyAxisAngle(up,-yaw)
    return Math.atan2(front.x,front.z)/rad
   }
   const line=pos('shoulder.L').sub(pos('shoulder.R')).normalize()
   result.push({clip:rig.capture.clip,head:relative('head'),chest:relative('chest'),pelvis:relative('pelvis'),
    shoulder:wrap(Math.atan2(-line.z,line.x)-yaw),slope:Math.asin(line.y)/rad})
   assert.ok(root.position.distanceTo(new Vector3(w.x,w.y,w.z))<1e-8&&w.yaw===root.rotation.y)
  }
 }finally{rig.dispose()}
 return result
}

for(const hz of [30,60,120])for(const run of [false,true])for(const angle of [90,180])
 test('F turns the shoulders and hips independently of the root '+[hz,run?'run':'walk',angle].join(' '),t=>{
  const a=turn(hz,angle,run),b=turn(hz,-angle,run)
  const keys=['head','shoulder','slope','chest','pelvis']
  const stats=Object.fromEntries(keys.map(k=>[k,Math.max(...a.map((r,i)=>Math.abs(r[k]-b[i][k])))]))
  const clips=angle===180?(run?['C16','C16']:['B15','B15']):(run?['C11','C14']:['B9','B12'])
  const plus=Math.max(...a.slice(0,Math.ceil(.25*hz)).map(r=>r.head))
  const minus=Math.min(...b.slice(0,Math.ceil(.25*hz)).map(r=>r.head))
  const info=JSON.stringify({stats,plus,minus,a:[...new Set(a.map(v=>v.clip))],b:[...new Set(b.map(v=>v.clip))]})
  t.diagnostic(info)
  assert.ok(stats.shoulder>4&&stats.pelvis>2&&stats.chest>4,info)
  assert.ok(plus>6&&minus< -6,info)
  for(const [i,rows] of [a,b].entries()){
   assert.ok(rows.some(v=>v.clip===clips[i]),info)
   assert.equal(rows.at(-1).clip,run?'GrabRun':'GrabWalk')
  }
 })
