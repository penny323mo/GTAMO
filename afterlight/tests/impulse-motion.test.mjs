import test from 'node:test'
import assert from 'node:assert/strict'
import {actor,baseHeight} from './height-fixture.mjs'
import {Vector3,Quaternion} from 'three'
import {Walker} from '../src/sim/walk.ts'

const ground=()=>0
const names=['pelvis','chest','head','knee.L','knee.R','elbow.L','elbow.R']
const q=new Quaternion()
function run(mode,rate,sprint,commands,all=false,height=baseHeight){
 const a=actor(height),w=new Walker({move:(_,d)=>d},0,0)
 const poses=[]
 try{
  w.yaw=0
  a.rig.setLocomotion(mode)
  let i=0
  for(const [seconds,forward,yaw=0,run=sprint,options={}] of commands){
   for(let k=0;k<Math.round(seconds*rate);k++){
    const t=(i++)/rate
    w.step({forward,yaw,run,groundResponse:'capture'},1/rate)
    a.root.position.set(w.x,w.y,w.z);a.root.rotation.y=w.yaw
    a.rig.pose({time:t,speed:w.speed,action:w.action,ground,groundTravel:w.travel,...options})
    a.root.updateMatrixWorld(true)
    const j=a.rig.joints
    const joints=names.map(n=>j[n].getWorldPosition(new Vector3()).sub(a.root.position))
    const rot=names.map(n=>j[n].getWorldQuaternion(q).normalize().clone())
    const soles=['L','R'].map(s=>{
     const p=all?a.controls[s].outsole():a.controls[s].contact()
     return Math.min(...p.map(x=>x.y))
    })
    const {clip,influence,progress,contact}=a.rig.capture
    const feet=['L','R'].map(s=>j['foot.'+s].getWorldPosition(new Vector3()))
    poses.push({t,action:w.action,root:w.travel.clip,clip,influence,progress,x:w.x,z:w.z,v:w.speed,
     soles,rot,joints,feet,locked:[contact.L,contact.R],stance:[a.rig.motion.L.planted,a.rig.motion.R.planted]})
   }
  }
 }finally{a.rig.dispose?.()}
 return poses
}
const isImpulse=p=>/^[BC][0-9]/.test(p.clip)
const max=(ps,f)=>Math.max(...ps.map(f))
const min=(ps,f)=>Math.min(...ps.map(f))
function report(ps){
 const start=ps.findIndex(p=>p.v>.1)
 const stop=ps.findLastIndex(p=>p.v>.1)+1
 const end=ps.slice(stop)
 const moving=ps.slice(start,stop)
 const acc=ps.slice(1).map((p,i)=>[
    Math.abs(p.joints[0].y-ps[i].joints[0].y),...p.feet.map((v,k)=>v.distanceTo(ps[i].feet[k])),...p.rot.map((r,k)=>r.angleTo(ps[i].rot[k]))])
 const fmt=v=>+v.toFixed(4)
 return {
 clips:[...new Set(ps.map(p=>p.clip))],
 low:fmt(min(ps,p=>Math.min(...p.soles))),dip:fmt(ps.at(-1).joints[0].y-min(ps.slice(stop-4,stop+10),p=>p.joints[0].y)),
 post:fmt(max(end,p=>p.rot[5].angleTo(ps.at(-1).rot[5]))),
 stance:fmt(max(end,p=>Math.min(...p.soles))),
 launch:fmt(max(moving,p=>isImpulse(p)?p.influence:0)),release:fmt(max(end,p=>isImpulse(p)?p.influence:0)),
 hops:[0,1,2,3,4,6,7,8,9].map(i=>fmt(max(acc,p=>p[i])))}
}

for(const rate of [30,60,120])for(const sprint of [false,true]){
 test('H takes the first and last step from capture, and unloads after the physical stop at '+rate+' Hz '+(sprint?'running':'walking'),t=>{
  const controls=[[.4,0],[1.5,1],[1,0]]
  const old=run('G',rate,sprint,controls)
  const now=run('H',rate,sprint,controls,true)
  const details=report(now)
  t.diagnostic(JSON.stringify(details))
  assert.deepEqual(now.map(p=>[p.x,p.z,p.v]),old.map(p=>[p.x,p.z,p.v]))
  const enter=sprint?'C1':'B1',stop=sprint?'C2':'B2'
  for(const id of [enter,stop]){
   const active=now.filter(p=>p.clip===id&&p.influence>.6)
   assert.ok(active.length>=rate*.105,id+' weight-bearing interval')
   assert.ok(active.every((p,i)=>!i||p.progress>=active[i-1].progress))
  }
  const unloading=now.filter(p=>p.clip===stop&&p.action==='idle'&&p.influence>.3)
  assert.ok(unloading.length>=rate*.115,'a planted step can finish after the physical stop')
  const atStop=now.findIndex(p=>p.clip===stop)
  const affected=now.slice(atStop,atStop+Math.floor(rate*.45))
  for(const k of [0,1,3,4,5,6]){
   const change=max(affected,(p,i)=>p.rot[k].angleTo(old[atStop+i].rot[k]))
   assert.ok(change>(k<2?.055:.115),names[k]+' must participate in braking')
  }
  assert.ok(details.low>=-.003,'sole penetrated the floor')
  assert.ok(max(now.filter(p=>p.t>2.2),p=>Math.min(...p.soles))<.003,'both feet floating after landing')
  assert.equal(now.at(-1).clip,'TevyIdle')
  assert.ok(now.at(-1).rot[1].angleTo(old.at(-1).rot[1])<1e-5)
  if(sprint)assert.ok(details.dip>.055,'braking knee does not take weight')
 })
}
test('a short check-step is interruptible for a fresh launch, a reversal and combat',()=>{
 // Six 60 Hz ticks of release leave 1.9 m/s. Require C5 there, plus
 // a separate full stop followed by C1. Both checks use the same clock.
 const short=run('H',60,true,[[.4,0],[1,1],[.1,0],[.45,1]])
 assert.ok(short[90].v>1.5&&short[90].root==='C5'&&short[90].clip==='C5')
 const ps=run('H',60,true,[[.4,0],[.9,1],[.2,0],[.45,1],[.35,1,Math.PI],[.2,0,0,false,{ready:true}]])
 const log=ps.map(p=>p.clip)
 assert.ok(log.includes('C2'))
 assert.ok(log.slice(90,99).includes('C1'))
 assert.ok(log.slice(117,138).includes('C16'))
 assert.ok(log.slice(-12).every(k=>!/^([BC]\d+)$/.test(k)))
})
