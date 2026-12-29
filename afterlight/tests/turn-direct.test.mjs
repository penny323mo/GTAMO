import test from 'node:test'
import assert from 'node:assert/strict'
import {Quaternion,Vector3} from 'three'
import {Walker} from '../src/sim/walk.ts'
import {actor,baseHeight} from './height-fixture.mjs'

const ground=()=>0
const up=new Vector3(0,1,0)
const cases=[[30,1.55,5.4,-180,33],[60,1.98,1.4,-135,90],[120,1.55,1.4,180,156],
 [120,1.98,1.4,-90,120],[60,baseHeight,5.4,180,84],[60,baseHeight,5.4,-90,84]]
for(const [hz,height,speed,heading,cut]of cases)test('F reads the first direct turn from measured motion '+[hz,height,speed,heading].join(' '),t=>{
 const {root,rig,controls}=actor(height)
 const w=new Walker({move:(_,d)=>d},0,0)
 const q=()=>rig.joints.head.getWorldQuaternion(new Quaternion()).normalize()
 const bind=q().invert(),run=speed>2.2,prior={}
 const about=Math.abs(heading)>=135
 const clip=about?(run?'C16':'B15'):run?(heading>0?'C11':'C14'):(heading>0?'B9':'B12')
 const turns=new Set()
 let support=0,peak=0,lead=0,last,drift=0
 w.yaw=0;rig.setLocomotion('F')
 try{
  for(let i=-15;i<cut+Math.ceil(hz*.9);i++){
   w.step({forward:i<0?0:speed/(run?5.4:2.2),run,yaw:i<cut?0:heading*Math.PI/180,groundResponse:'direct'},1/hz)
   root.position.set(w.x,w.y,w.z);root.rotation.y=w.yaw
   rig.pose({time:(i+15)/hz,speed:w.speed,action:w.action,ground,groundTravel:w.travel})
   if(i<cut-1)continue
   root.updateMatrixWorld(true)
   const axis=new Vector3(0,0,1).applyQuaternion(q().multiply(bind)).applyAxisAngle(up,-rig.motion.yaw)
   const look=Math.atan2(axis.x,axis.z)*180/Math.PI
   if(i>=cut){
    peak=Math.max(peak,Math.abs(look-last))
    lead=Math.max(lead,Math.sign(heading)*look)
    if(!rig.capture.clip.startsWith('Grab'))turns.add(rig.capture.clip)
   }
   last=look
   let held=false
   for(const s of ['L','R']){
    const down=rig.motion[s].planted,points=controls[s].outsole(),old=prior[s]
    if(old?.down&&down){
     for(const [j,p]of points.entries()){
      const d=p.distanceTo(old.points[j])
      drift=Math.max(drift,d)
      if(p.y<.012&&old.points[j].y<.012&&d<.001)held=true
     }
    }
    prior[s]={points,down}
   }
   if(held)support++
  }
  t.diagnostic(JSON.stringify({turns:[...turns],lead,peak,support,drift}))
  assert.deepEqual([...turns],[clip])
  assert.ok(lead>6&&peak<hz**-1*1200)
  assert.ok(drift<.001&&support>=hz*(run?.16:.45))
 }finally{rig.dispose()}
})
