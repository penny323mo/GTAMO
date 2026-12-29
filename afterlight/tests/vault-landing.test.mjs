import test from 'node:test'
import assert from 'node:assert/strict'
import {Walker} from '../src/sim/walk.ts'
import {Physics} from '../src/sim/physics.ts'

await Physics.init()
const bed={x:0,yaw:0,z:1.82,width:4,depth:1.8,height:.76,vault:true}
const wall={x:0,yaw:0,z:2.7,width:4,depth:.1,height:3.8}
for(const hz of [30,60,120])for(const end of ['leave','demolish','jump','turn'])
 test('interrupted vault regains its footing, '+end+' '+hz+' Hz',t=>{
  const world=new Physics();t.after(()=>world.dispose())
  world.replace([bed])
  let trigger=false
  const p=new Walker(world,0,0)
  const advance=(input={},floor=0)=>{
   p.step({yaw:0,groundResponse:'capture',...input},1/hz)
   p.followGround(floor)
   assert.ok(world.isClear(p.x,p.y,p.z,.307),'capsule inside a solid')
  }
  for(let i=0;i<2*hz;i++){
   if(p.z>1.3&&!trigger){trigger=true;world.replace([bed,wall])}
   advance({jump:i===0,forward:1})
   if(!i)assert.equal(p.action,'vault')
  }
  assert.ok(trigger)
  const held=p.y
  assert.ok(held>=.76&&held<.79)
  let airborne=0
  for(let i=0;i<Math.round(hz*.6);i++){
   advance()
   if(p.action==='jump')airborne++
  }
  t.diagnostic(JSON.stringify({held,ground:p.ground,airborne,z:p.z,action:p.action}))
  assert.equal(airborne,0,'replays airborne pose on solid ground')
  assert.equal(p.action,'idle')
  assert.ok(Math.abs(p.ground-held)<.002&&Math.abs(p.y-held)<.002)
  if(end==='leave')world.replace([bed])
  if(end==='demolish')world.replace([wall])
  let peak=p.y,landed=0,framesOff=0
  for(let i=0;i<2*hz;i++){
   advance(end==='jump'?{jump:i===0}:end==='leave'?{forward:1}:end==='turn'?{forward:-1}:{})
   if(p.action==='jump')framesOff++
   peak=Math.max(peak,p.y)
   if(p.y<.01)landed++
  }
  if(end==='jump'){
   assert.ok(peak>=held+.7,'the top must support a second jump')
   assert.equal(p.action,'idle')
   assert.ok(Math.abs(p.ground-held)<.002)
  }else{
   assert.ok(landed>hz*.5&&framesOff>0)
   assert.ok(Math.abs(p.y)<.001&&Math.abs(p.ground)<.001)
   if(end==='leave')assert.ok(p.z>3.72)
   if(end==='turn')assert.ok(p.z<.25)
  }
 })

import {Vector3} from 'three'
import {figure} from './figure-ground-sample.mjs'
import {FootClearance} from '../src/actors/foot-clearance.ts'

const street=()=>0
street.step=()=>0
for(const rig of ['natural','tee'])test('both soles stay above the interrupted landing after returning to '+rig,async t=>{
 const body=await figure(rig,1.785669)
 const {hero,mesh,root,ids}=body
 const world=new Physics(),room=new FootClearance(world)
 t.after(()=>{world.dispose();hero.dispose()})
 const point=new Vector3()
 for(const hz of [30,60,120]){
  world.replace([bed])
  const w=new Walker(world,0,0);w.yaw=0
  hero.reset();hero.setLocomotion('K')
  let triggered=false,step=0,low=Infinity,rest=Infinity,prior,hipRate=0,legRate=0
  for(let i=-Math.ceil(hz*.4);i<2.15*hz;i++){
   if(w.z>1.3&&!triggered){triggered=true;world.replace([bed,wall])}
   w.step({yaw:0,forward:i>=0&&i<1.43*hz?1:0,jump:i===0,groundResponse:'capture'},1/hz)
   w.followGround(0)
   root.position.set(w.x,w.y,w.z);root.rotation.y=w.yaw
   const airborne=w.action==='vault'||w.action==='jump'
   hero.pose({time:1+i/hz,speed:w.speed,action:w.action,groundTravel:w.travel,
    ground:w.supportPlane??street,clearance:w.action==='vault'?undefined:room.at(w),
    phase:airborne?w.phase:undefined,vaultSeconds:w.vaultLanding?.seconds,vaultSupport:w.vaultSupport})
   root.updateMatrixWorld(true)
   const pose=['pelvis','foot.L','foot.R'].map(k=>hero.joints[k].getWorldPosition(new Vector3()).sub(root.position))
   if(triggered&&w.action!=='vault'){
    if(prior)for(const [j,p] of pose.entries()){
     const rate=p.distanceTo(prior[j])*hz
     if(j===0)hipRate=Math.max(hipRate,rate)
     else legRate=Math.max(legRate,rate)
    }
    let min=Infinity
    for(const indices of [ids.L,ids.R])for(const id of indices){
     mesh.getVertexPosition(id,point).applyMatrix4(mesh.matrixWorld)
     if(Math.abs(point.z-bed.z)<bed.depth/2)min=Math.min(min,point.y-bed.height)
    }
    step++
    low=Math.min(low,min)
    if(i>hz*1.95)rest=Math.min(rest,min)
   }
   prior=pose
  }
  const stats={hz,step,low,rest,legRate,hipRate}
  t.diagnostic(JSON.stringify(stats))
  assert.ok(step>hz*.65&&w.action==='idle')
  assert.ok(low>=-.003&&rest<=.004,JSON.stringify(stats))
  assert.ok(legRate<16&&hipRate<6,JSON.stringify(stats))
 }
})
