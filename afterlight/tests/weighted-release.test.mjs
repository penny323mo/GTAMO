import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {Walker} from '../src/sim/walk.ts'

const ground=()=>0
const sides=['L','R']
const p=new Vector3()
function replay(mode,rate,run,hold=1.6,restart=Infinity){
 const a=actor(baseHeight),w=new Walker({move:(_,d)=>d},0,0)
 const rows=[]
 try{
  w.yaw=0
  a.rig.setLocomotion(mode)
  const stop=Math.round((.5+hold)*rate)
  for(let i=0;i<stop+rate*1.1;i++){
   const t=(i-stop)/rate,held=i>=Math.round(rate*.5)&&(t<0||t>=restart)
   w.step({yaw:0,forward:+held,run,groundResponse:'capture'},1/rate)
   a.root.position.set(w.x,w.y,w.z);a.root.rotation.y=w.yaw
   a.rig.pose({time:i/rate,speed:w.speed,action:w.action,ground,groundTravel:w.travel})
   a.root.updateMatrixWorld(true)
   const sample=a.rig.capture,j=a.rig.joints
   const sole=sides.map(s=>Math.min(...a.controls[s].outsole().map(q=>q.y)))
   const feet=sides.map(s=>j['foot.'+s].getWorldPosition(new Vector3()))
   rows.push({t,z:w.z,v:w.speed,clip:sample.clip,influence:sample.influence,
     y:j.pelvis.getWorldPosition(p).y,head:j.head.getWorldPosition(p).y,feet,sole,stance:sides.map(s=>sample.contact[s])})
  }
 }finally{a.rig.dispose?.()}
 return rows
}
const peak=(a,f)=>Math.max(...a.map(f)),low=(a,f)=>Math.min(...a.map(f))
const report=rows=>{
 const release=rows.filter(r=>r.t>=0),settled=release.filter(r=>r.v<.01)
 const after=settled.filter(r=>r.t<.52),end=rows.at(-1)
 const travel=rows.slice(1).map((r,i)=>peak(sides,(_,j)=>r.feet[j].distanceTo(rows[i].feet[j])))
 return {
   clips:[...new Set(rows.map(p=>p.clip))],
   low:low(release,r=>Math.min(...r.sole)),high:peak(settled,r=>Math.min(...r.sole)),
   dip:end.y-low(release,r=>r.y),head:end.head-low(release,r=>r.head),
   foot:peak(after,r=>Math.max(...r.sole)),free:after.filter(p=>Math.max(...p.sole)>.025).length,
   step:Math.max(...travel),last:end.clip
 }
}
for(const hz of [30,60,120])for(const run of [false,true]){
 test('recorded weight transfer survives standstill and never steers Walker '+hz+' '+(run?'sprint':'walk'),t=>{
  const old=replay('H',hz,run),native=replay('I',hz,run),rows=replay('J',hz,run)
  const a=report(old),b=report(native),c=report(rows)
  t.diagnostic(JSON.stringify({a,b,c},(_,v)=>typeof v==='number'?+v.toFixed(4):v))
  for(const trial of [native,rows]){
   assert.deepEqual(trial.map(p=>[p.z,p.v]),old.map(p=>[p.z,p.v]))
   assert.ok(trial.some(p=>p.clip===(run?'CMUStartRun':'CMUStartWalk')&&p.influence>.8))
   assert.ok(trial.some(p=>p.clip===(run?'CMUStopRun':'CMUStopWalk')&&p.influence>.8))
  }
  assert.ok(c.low>=-.003,'toe or heel through floor')
  assert.ok(c.high<=.003,'no loaded foot after stop')
  assert.ok(c.free/hz>=.08,'gathering foot pinned under both legs')
  assert.ok(c.foot>=.036,'recovery step missing from final skin')
  if(run)assert.ok(c.dip>.093&&c.head>.105,'mass does not settle')
  assert.equal(c.last,'TevyIdle')
 })
}
test('a fresh movement request interrupts the residual stop on the first input sample',()=>{
 const mode='J',rate=60
 const rows=replay(mode,rate,true,1.48,.2)
 const restart=rows.find(r=>r.t>=.2)
 assert.ok(restart.v>0)
 assert.notEqual(restart.clip,'CMUStopRun')
 assert.ok(rows.some(r=>r.t>.25&&r.t<.55&&r.clip==='CMUStartRun'))
})

test('a stop on either lead does not strand a foot ahead of the body or trap the player in a crouch',()=>{
 for(const seconds of [1.32,1.44,1.60,1.73,1.88,2]){
  const rows=replay('J',60,true,seconds),start=rows[20],end=rows.at(-1)
  const lag=Math.abs(start.y-end.y)
  assert.ok(lag<.035,'idle height difference '+lag+' after '+seconds)
  assert.ok(end.feet.every(f=>Math.abs(f.z-end.z)<.24),'brake left the foot too far forward')
 }
})

for(const rate of [30,60,120])test('the free foot cannot warp past the body on a launch or gather at '+rate+' Hz',t=>{
 for(const run of [false,true])for(const seconds of [1.32,1.44,1.60,1.73,1.88,2]){
  const rows=replay('J',rate,run,seconds)
  const speeds=rows.slice(1).map((r,i)=>({at:r.t,v:rate*peak(sides,(_,j)=>r.feet[j].distanceTo(rows[i].feet[j]))}))
  const limit=run?16:9
  const worst=speeds.sort((a,b)=>b.v-a.v)[0]
  assert.ok(worst.v<limit,JSON.stringify({rate,run,seconds,worst}))
 }
})
