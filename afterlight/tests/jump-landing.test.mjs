import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Euler,Quaternion,Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {Walker} from '../src/sim/walk.ts'

// Exact 10-second input from the action-reel, sampled at three draw rates.
function replay(t,hz,ground=()=>0){
 const {root,rig,controls}=actor(baseHeight)
 t.after(()=>rig.dispose())
 const player=new Walker({railAhead:()=>null,move:(_,d)=>d},0,0)
 player.yaw=0
 const frames=[]
 const point=k=>rig.joints[k].getWorldPosition(new Vector3()).sub(root.position)
 for(let i=-hz;i<hz*10;i++){
  const tick=i*60/hz
  player.step({yaw:0,forward:tick>=100&&tick<330||tick>=500?1:0,run:tick>=200,
    jump:i>=0&&i%(100*hz/60)===hz/3},1/hz)
  root.position.set(player.x,player.y,player.z)
  rig.pose({time:(i+hz+1)/hz,action:player.action,speed:player.speed,ground,
    phase:player.action==='jump'?player.phase:undefined})
  root.updateMatrixWorld(true)
  const L=point('hand.L'),R=point('hand.R')
  const face=rig.joints.head.getWorldQuaternion(new Quaternion())
  const pitch=new Euler().setFromQuaternion(face,'YXZ').x
  const last=frames.at(-1)
  frames.push({tick,i,L,R,face,pitch,span:L.x-R.x,hip:point('pelvis').y,head:point('head').y,
    sole:tick>=58&&tick<63?Math.min(...controls.L.outsole().concat(controls.R.outsole()).map(p=>p.y)):undefined,
    action:player.action,turn:last?face.angleTo(last.face)*hz:0,
    sweep:last?Math.max(L.distanceTo(last.L),R.distanceTo(last.R))*hz:0})
 }
 return frames
}

for(const hz of [30,60,120])test('airborne balance folds into the landing before ground contact at '+hz+' Hz',t=>{
 const frames=replay(t,hz)
 const contacts=frames.filter((p,i)=>p.action!=='jump'&&frames[i-1]?.action==='jump')
 assert.equal(contacts.length,6)
 for(const c of [contacts[0],contacts[5]]){
  const near=frames.filter(r=>r.i>=c.i-.1*hz&&r.i<=c.i+.12*hz)
  const peak=k=>Math.max(...near.map(r=>r[k]))
  const result={touch:c.tick,spread:c.span,chin:peak('pitch'),turn:peak('turn'),sweep:peak('sweep')}
  t.diagnostic(JSON.stringify(result))
  assert.ok(c.span<.92,'wrists must return under the shoulders before impact')
  assert.ok(result.chin<.56,'eyes still pointed at the ground on touchdown')
  assert.ok(result.turn<4.3,'head snaps back during the first load')
  assert.ok(result.sweep<4.75,'abrupt change of arm path at floor contact')
 }
})

for(const hz of [30,60,120])test('a stationary landing absorbs the drop before the full standing recovery at '+hz+' Hz',t=>{
 const frames=replay(t,hz)
 const c=frames.find((p,i)=>p.action!=='jump'&&frames[i-1]?.action==='jump')
 const at=seconds=>frames[c.i+hz+Math.round(seconds*hz)]
 const rest=frames[hz].hip
 const drop=seconds=>rest-at(seconds).hip
 t.diagnostic(JSON.stringify({contact:c.tick,load:drop(.16),settle:drop(.27),return:drop(.36),end:drop(.6)}))
 assert.ok(drop(.16)>.12&&drop(.27)>.075,'hold the load before standing')
 assert.ok(drop(.36)>.025&&drop(.36)<drop(.27),'ease out over the next part of the step')
 assert.ok(Math.abs(drop(.6))<.012,'return to idle before the next action')
})

test('the idle knees begin flexing before touchdown, with the soles still above the floor',t=>{
 const frames=replay(t,60)
 const c=frames.find((p,i)=>p.action!=='jump'&&frames[i-1]?.action==='jump')
 const h=frames[60].hip
 const bent=h-c.hip,ready=h-frames[c.i+58].hip
 t.diagnostic(JSON.stringify({touch:c.tick,bent,ready}))
 assert.ok(bent>.03&&bent<.08,'extend the ankles without locking both knees')
 assert.ok(ready>.02,'prepare the knee before the weight arrives')
 assert.ok(frames[c.i+58].sole>.08&&Math.abs(c.sole)<.006,'footfalls must still match the floor')
})

test('a missing floor tile during flight does not discard landing preparation',t=>{
 const rows=replay(t,60,()=>undefined)
 const c=rows.find((p,i)=>p.action!=='jump'&&rows[i-1]?.action==='jump')
 assert.ok(c.span<.92&&c.pitch<.56,'falling onto an unloaded tile must keep the same shoulder and gaze path')
})
