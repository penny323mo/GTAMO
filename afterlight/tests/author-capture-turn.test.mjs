import test from 'node:test'
import assert from 'node:assert/strict'
import {Quaternion,Vector3} from 'three'
import {actor} from './height-fixture.mjs'
import {Walker} from '../src/sim/walk.ts'

// At 30 Hz the first heel strike after C16 can be shorter than one frame.
// A full support interval must actually retain the same material points.
test('E seats the transitioning heel on a 30 Hz capture about-turn and keeps the toe roll',t=>{
 const {rig,root,controls}=actor(1.55)
 const w=new Walker({move:(_,delta)=>delta},0,0)
 const up=new Vector3(0,1,0),foot=rig.joints['foot.R']
 const inverse=foot.getWorldQuaternion(new Quaternion()).normalize().invert()
 const prior={},contact=[]
 let support=0,drift=0,low=1
 w.yaw=0;rig.setLocomotion('E')
 try{
  for(let i=-15;i<69;i++){
   w.step({forward:i<0?0:1,yaw:i<42?0:Math.PI,run:true,groundResponse:'capture'},1/30)
   root.position.set(w.x,w.y,w.z);root.rotation.y=w.yaw
   rig.pose({time:(i+15)/30,speed:w.speed,action:w.action,ground:()=>0})
   if(i<41)continue
   root.updateMatrixWorld(true)
   let held=false
   for(const s of ['L','R']){
    const points=controls[s].outsole(),down=rig.motion[s].planted,old=prior[s]
    let slip=Infinity
    for(const [j,p]of points.entries()){
     low=Math.min(low,p.y)
     const q=old?.points[j]
     if(!q||!down||!old.down)continue
     drift=Math.max(drift,p.distanceTo(q))
     if(p.y<.012&&q.y<.012)slip=Math.min(slip,Math.hypot(p.x-q.x,p.z-q.z))
    }
    if(slip<.001)held=true
    prior[s]={points,down}
   }
   if(held)support++
   if(i>=51&&i<=54){
    const q=foot.getWorldQuaternion(new Quaternion()).normalize().multiply(inverse)
    contact.push({plate:rig.motion.R.planted,tilt:up.clone().applyQuaternion(q).angleTo(up)*180/Math.PI})
   }
  }
  const details=JSON.stringify({support,drift,low,contact})
  t.diagnostic(details)
  assert.ok(support>=30*.16&&drift<.001&&low>-.003,details)
  assert.ok(contact.slice(0,3).every(r=>r.plate&&r.tilt<.00001),details)
  assert.ok(!contact[3].plate&&contact[3].tilt>.01,details)
 }finally{rig.dispose()}
})
