import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Vector3} from 'three'
import {Walker} from '../src/sim/walk.ts'
import {figure} from './figure-ground-sample.mjs'

// Follow the actual shoes for a full second after changing direction.
// The first step *after* the recorded corner used to release both soles.
const cases=[
 ['natural',60,90,60],['tee',60,90,60],['casual',60,90,60],
 ['natural',30,90,45],['natural',30,-90,42],['natural',30,-90,45],
 ['natural',60,180,50],['tee',60,180,50],['natural',60,180,72]
]
for(const [name,hz,deg,start] of cases)test('L transfers its support through '+[name,hz,deg,start].join(' '),async t=>{
 const {hero,root,mesh,ids}=await figure(name,1.785669)
 const w=new Walker({move:(_,d)=>d},0,0),ground=()=>0
 ground.step=()=>0
 w.yaw=0;hero.setLocomotion('L')
 const prev={},point=new Vector3(),seen=new Set()
 let low=Infinity,high=-Infinity,drift=0,held=0,knee=0
 try{
  for(let i=0;i<start+hz;i++){
   w.step({yaw:i<start?0:deg*Math.PI/180,forward:1,groundResponse:'capture'},1/hz)
   root.position.set(w.x,w.y,w.z);root.rotation.y=w.yaw
   hero.pose({time:(i+1)/hz,action:w.action,speed:w.speed,ground,groundTravel:w.travel})
   if(i<start-1)continue
   root.updateMatrixWorld(true)
   seen.add(hero.capture.clip)
   let gap=Infinity
   for(const s of ['L','R']){
    const p=hero.joints['knee.'+s].getWorldPosition(new Vector3()),locked=hero.motion[s].locked
    const last=prev[s],anchor=locked&&last?.locked
    if(last)knee=Math.max(knee,p.distanceTo(last.p))
    if(anchor)held++
    const sole=last?.sole??ids[s].map(()=>new Vector3())
    for(const [j,id] of ids[s].entries()){
     mesh.getVertexPosition(id,point).applyMatrix4(mesh.matrixWorld)
     if(anchor)drift=Math.max(drift,point.distanceTo(sole[j]))
     sole[j].copy(point)
     gap=Math.min(gap,point.y)
    }
    prev[s]={sole,p,locked}
   }
   low=Math.min(low,gap);high=Math.max(high,gap)
  }
  t.diagnostic(JSON.stringify({low,high,drift,held,knee,seen:[...seen]}))
  assert.ok([...seen].some(k=>deg===180?k==='B15':k.startsWith('CurveWalk')))
  assert.ok(low>=-.003&&high<=.003,'at least one visible sole stays on the road')
  assert.ok(held>hz*.4&&drift<.001,'the loaded tread stays fixed during the handoff')
  if(hz===60&&deg===90)assert.ok(knee<.12,'world knee jumps after support changes')
  if(deg===180&&start===72)assert.ok(knee<.14,'braking knee snaps on release')
 }finally{hero.dispose()}
})
