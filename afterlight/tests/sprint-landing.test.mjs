import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {Walker} from '../src/sim/walk.ts'

const ground=()=>0
function landings(t,hz,height,run){
 const {rig,root,controls}=actor(height)
 t.after(()=>rig.dispose())
 rig.setLocomotion('N')
 const w=new Walker({railAhead:()=>null,move:(_,d)=>d},0,0)
 w.yaw=0
 const point=k=>rig.joints[k].getWorldPosition(new Vector3()).sub(root.position).divideScalar(root.scale.y)
 let flying=false,contact,prior
 const loads=[]
 for(let i=-hz;i<hz*3;i++){
  w.step({forward:1,run,jump:i===0||i===hz*1.5,groundResponse:'capture'},1/hz)
  root.position.set(w.x,w.y,w.z)
  const air=w.action==='jump'
  const state={time:2+i/hz,action:w.action,speed:w.speed,ground,
    phase:air?w.phase:undefined,groundTravel:w.travel}
  rig.pose(state)
  root.updateMatrixWorld(true)
  assert.deepEqual(root.position.toArray(),[w.x,w.y,w.z])
  if(flying&&!air){
   assert.equal(rig.capture.clip,'B18')
   assert.ok(Math.abs(w.speed-(run?5.4:2.2))<.001)
   contact=i;prior=undefined
   loads.push([])
  }
  flying=air
  if(air||contact===undefined||i-contact>.62*hz)continue
  const hip=point('pelvis'),head=point('head'),L=point('hand.L'),R=point('hand.R')
  const knee=point('knee.L'),shoe=controls.L.contact()
  const planted=rig.motion.L.planted
  const flex=180-point('thigh.L').sub(knee).angleTo(point('foot.L').sub(knee))*180/Math.PI
  const lean=Math.atan2(head.z-hip.z,head.y-hip.y)
  const left=Math.min(...controls.L.outsole().map(p=>p.y))
  const low=Math.min(left,...controls.R.outsole().map(p=>p.y))
  if(planted)assert.ok(Math.abs(left)<.003,'planted lead tread missed the floor')
  const slip=planted&&prior?.planted?Math.max(...shoe.map((p,j)=>p.distanceTo(prior.shoe[j]))):0
  const sweep=prior?Math.max(L.distanceTo(prior.L),R.distanceTo(prior.R))*hz:0
  prior={shoe,planted,L,R}
  loads.at(-1).push({time:(i-contact)/hz,hip:hip.y,lean,flex,low,slip,sweep,planted,span:L.x-R.x,clip:rig.capture.clip})
  rig.pose(state)
  assert.ok(hip.distanceTo(point('pelvis'))<1e-6&&L.distanceTo(point('hand.L'))<1e-6)
 }
 assert.equal(loads.length,2)
 return loads.map(rows=>{
  const entry=rows[0],low=rows.reduce((a,b)=>a.hip<b.hip?a:b)
  const release=rows.findIndex(r=>!r.planted)
  assert.ok(release>0,'lead support must start on contact and release')
  const support=rows.slice(0,release)
  return {at:low.time,drop:entry.hip-low.hip,flex:low.flex,lean:low.lean-entry.lean,spread:entry.span-low.span,
   rebound:rows[Math.round(.2*hz)].hip-low.hip,held:support.filter(r=>entry.hip-r.hip>.10).length/hz,planted:low.planted,
   sole:Math.min(...rows.map(r=>r.low)),slip:Math.max(...support.map(r=>r.slip)),
   sweep:Math.max(...rows.filter(r=>r.time<=.4).map(r=>r.sweep)),release:rows.at(-1).hip-low.hip,clip:rows.at(-1).clip}
 })
}
for(const hz of [30,60,120])for(const height of [1.55,baseHeight,1.98])
test('N absorbs consecutive sprint jumps on the first support at '+hz+' Hz, '+height+' m',t=>{
 const walk=landings(t,hz,height,false),sprint=landings(t,hz,height,true)
 t.diagnostic(JSON.stringify({walk:walk[0],sprint:sprint[0]},(_,v)=>typeof v==='number'?+v.toFixed(4):v))
 for(const r of [...walk,...sprint]){
  assert.ok(r.drop>.14&&r.drop<.25&&r.release>.14&&r.clip!=='B18')
  assert.ok(r.sole>-.003&&r.slip<.002&&r.sweep<7.2)
 }
 for(const r of sprint){
  assert.ok(r.planted&&r.at>=.066&&r.at<=.125&&r.held>=.05,'peak loading must precede the first toe-off')
  assert.ok(r.rebound>.045,'the hips must already be driving upward during the next stride')
  assert.ok(r.flex>82&&r.lean>.18&&r.spread>.12,'the supporting knee, chest and arms must absorb the impact together')
 }
 assert.ok(walk.every(r=>r.at>=.16&&r.at<=.25&&r.planted),'preserve the longer walking support')
})
