import test from 'node:test'
import assert from 'node:assert/strict'
import {Physics} from '../src/sim/physics.ts'
import {Walker} from '../src/sim/walk.ts'
import {vaultAt,vaultPlan} from '../src/sim/vault-arc.ts'
import {figure} from './figure-ground-sample.mjs'
import {routes,sample,stage} from './vault-take-sample.mjs'

const lab=stage()
test.after(lab.close)

// Set the option on the last approach tick, before the shared fixture taps
// jump. Read the actual landing clock, since the fixture's reference plan
// is always the default one. Never retime or reposition a displayed frame.
function stride(body,hz,route,mode){
 let seconds
 const trip=sample(lab,body,hz,route,mode,false,({i,w})=>{
  if(i===-1)w.strideVault=true
  if(i===0){
   assert.equal(w.vaultSupport?.strideVault,true)
   seconds=w.vaultLanding.seconds+1/hz
  }
 })
 return {...trip,seconds}
}

const pelvis=row=>row.y+row.hip
const high=(frames,read)=>Math.max(...frames.map(read))
const low=(frames,read)=>Math.min(...frames.map(read))
for(const rig of ['natural','tee'])test(rig+' runs over the Rua divider with two separately loaded feet',async t=>{
 const body=await figure(rig,1.786)
 t.after(()=>body.hero.dispose())
 const clips=new Set(),results=[]
 for(const hz of [30,60,120])for(const route of routes){
  const old=sample(lab,body,hz,route,'step')
  const control=stride(body,hz,route,'off')
  const {rows,path,result:r,seconds}=stride(body,hz,route,'step')
  const info=JSON.stringify({...r,seconds})
  assert.deepEqual(path,control.path)
  assert.equal(r.clips.length,1,info)
  clips.add(r.clips[0])
  assert.ok(seconds+.06<old.result.seconds&&seconds<1,info)
  if(r.approach>5)assert.ok(seconds>=.8&&seconds<=.95,info)
  assert.ok(r.shoeVertices>50&&r.elbowVertices>10&&Number.isFinite(r.elbowSkin)&&r.elbowSkin>.20,info)
  assert.ok(r.clearance>=-.003&&Math.abs(r.touch)<.003&&r.penetrating===0,info)
  assert.ok(r.lockLow>=-.003&&r.lockGap<.003&&r.drift<.001,info)
  assert.ok(r.held>old.result.held&&r.onCrown>=r.held&&r.crown>=-.003&&r.crown<.003,info)
  assert.ok(rows.filter(f=>f.i>=r.hitFrame&&f.i-r.hitFrame<=.05*hz).every(f=>f.gap<.003),info)
  // Require a physical dip and push through each locked stance. A flag
  // alone, or a static ankle passing below a moving pelvis, is insufficient.
  for(const side of ['L','R']){
   const stance=rows.filter(f=>f['lock'+side])
   assert.ok(stance.length>=2&&stance.length/hz>=.06,info)
   assert.ok(stance.every(f=>f.lockL!==f.lockR&&Math.abs(f.crown)<.003),info)
   const first=stance[0].i,last=stance.at(-1).i
   assert.equal(last-first+1,stance.length,info)
   const approach=rows.filter(f=>f.i<first&&first-f.i<=.075*hz)
   const departure=rows.filter(f=>f.i>last&&f.i-last<=.075*hz)
   const bend=f=>f[side+'bend']
   for(const frames of [approach,departure]){
    assert.ok(high(frames,pelvis)-low(stance,pelvis)>.09,info)
    assert.ok(high(stance,bend)-low(frames,bend)>18,info)
   }
  }
  const float=trip=>trip.rows.filter(f=>f.action==='vault'&&Number.isFinite(f.crown)&&f.crown>.14).length
  assert.ok(float({rows})<float(old),info)
  assert.ok(r.hipRange>control.result.hipRange+.15&&r.leadRange>control.result.leadRange+.05,info)
  assert.ok(r.armRange>control.result.armRange+.045&&r.load>.035&&r.load<.19&&r.maxBend>100,info)
  if(route.seconds>0)assert.ok(r.launchAnkle<control.result.launchAnkle&&r.launchAnkle<12,info)
  assert.ok(r.ankle<16&&r.knee<16&&r.hand<16&&r.head<6&&r.body<6,info)
  assert.equal(body.hero.vaultTake(),undefined)
  results.push({route:route.name,hz,seconds,held:r.held,drift:r.drift,clearance:r.clearance,
   load:r.load,air:float({rows}),oldAir:float(old)})
 }
 assert.deepEqual([...clips].sort(),['127_25','127_26','127_27','127_28'])
 t.diagnostic(JSON.stringify({cases:results.length,maxDrift:high(results,r=>r.drift),
  minGap:low(results,r=>r.clearance),minLandingLoad:low(results,r=>r.load),
  sprint:results.filter(r=>r.route==='sprint'&&r.hz===60)}))
})

const bed={x:0,z:2.31,width:5,depth:2.61,yaw:0,height:.76,vault:true}
const start={x:0,y:0,z:0}
test('a running crossing probes its own ceiling envelope and keeps the landing sweep',t=>{
 const scene=new Physics()
 t.after(()=>scene.dispose())
 const beam={x:0,z:bed.z,width:5,depth:.14,height:.16,base:2.72,yaw:0}
 scene.replace([bed,beam])
 assert.equal(scene.railAhead(start,0,5.4),undefined)
 const hit=scene.railAhead(start,0,5.4,true)
 assert.ok(hit)
 scene.replace([bed,{...beam,base:2.55}])
 assert.equal(scene.railAhead(start,0,5.4,true),undefined)
 scene.replace([bed,{...beam,base:0,z:hit.dist,height:2}])
 assert.equal(scene.railAhead(start,0,5.4,true),undefined)
 for(const depth of [.12,1.8]){
  scene.replace([{...bed,z:1+depth/2,depth}])
  const short=scene.railAhead(start,0,5.4,true)
  assert.ok(short)
  assert.deepEqual(vaultPlan(short,5.4,true),vaultPlan(short,5.4))
 }
})

for(const hz of [30,60,120])test('running contacts keep the sweep and exit velocity at '+hz+' Hz',t=>{
 const scene=new Physics()
 t.after(()=>scene.dispose())
 const input={yaw:0,forward:1,run:true,groundResponse:'capture'}
 for(const block of [false,true]){
  scene.replace([])
  const w=new Walker(scene,0,0)
  for(let i=0;i<hz;i++)w.step(input,1/hz)
  w.strideVault=true
  const from=w.z,barrier={...bed,z:from+bed.z}
  scene.replace([barrier])
  const hit=scene.railAhead(w,0,w.speed,true),plan=vaultPlan(hit,w.speed,true)
  let blocked=false
  for(let i=0;i<2*hz;i++){
   if(block&&!blocked&&w.z>from+1.75){
    scene.replace([barrier,{x:0,z:from+2.77,width:5,depth:.08,height:3.2,yaw:0}])
    blocked=true
   }
   const y=w.y,z=w.z
   w.step({...input,jump:i===0},1/hz)
   assert.equal(w.action,'vault')
   assert.ok(scene.isClear(w.x,w.y,w.z,.309))
   assert.ok((w.z-z)*hz<=6.2&&w.z>=z-.001&&Math.abs(w.y-y)*hz<7)
   if(!block){
    const pose=vaultAt(plan,(i+1)/hz)
    assert.ok(Math.abs(w.z-from-pose.distance)<.001&&Math.abs(w.y-pose.lift)<.001)
   }
   if(w.phase===1)break
  }
  assert.equal(w.phase,1)
  if(block){
   assert.ok(blocked&&w.z<from+2.5&&w.y>=bed.height&&w.supportPlane)
   for(let i=0;i<hz;i++)w.step({},1/hz)
   assert.ok(w.action==='idle'&&w.y>=bed.height)
  }else{
   assert.ok(w.y===0&&Math.abs(w.z-from-hit.dist)<.001&&w.speed>3.45&&w.speed<4.9)
   w.step(input,1/hz)
   assert.ok(w.speed>3.4)
  }
 }
})
