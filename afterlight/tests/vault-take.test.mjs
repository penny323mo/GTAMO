import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Walker} from '../src/sim/walk.ts'
import {Physics} from '../src/sim/physics.ts'
import {figure} from './figure-ground-sample.mjs'
import {actor,baseHeight} from './height-fixture.mjs'
import {routes,sample,stage} from './vault-take-sample.mjs'

const lab=stage()
test.after(lab.close)
for(const name of ['natural','tee'])test(name+' uses four loaded CMU vaults on the Rua de Roma island',async t=>{
 const body=await figure(name,1.786)
 t.after(()=>body.hero.dispose())
 const clips=new Set(),stats=[]
 for(const hz of [30,60,120])for(const route of routes){
  const old=sample(lab,body,hz,route,'off')
  const air=sample(lab,body,hz,route,'air')
  const step=sample(lab,body,hz,route,'step')
  const r=step.result,control=old.result
  const info=JSON.stringify(r)
  assert.deepEqual(old.path,air.path)
  assert.deepEqual(old.path,step.path)
  assert.deepEqual(control.clips,[])
  assert.equal(r.clips.length,1,info)
  assert.deepEqual(air.result.clips,r.clips)
  clips.add(r.clips[0])
  assert.ok(r.shoeVertices>50&&r.elbowVertices>10&&Number.isFinite(r.elbowSkin)&&r.elbowSkin>.20,info)
  assert.ok(r.clearance>=-.003&&Math.abs(r.touch)<.003&&r.penetrating===0,info)
  assert.ok(r.held>=2&&r.lockLow>=-.003&&r.lockGap<.003&&r.drift<.001,info)
  assert.ok(r.onCrown>=r.held&&r.crown>=-.003&&r.crown<.003,info)
  // The loaded shoe cannot detach the instant the walk/run clock resumes.
  const first=step.rows.filter(f=>f.i>=r.hitFrame&&f.i-r.hitFrame<=.05*hz)
  assert.ok(first.every(f=>f.gap<.003),info)
  const down=step.rows.filter(f=>f.lockL||f.lockR)
  assert.ok(down.every(f=>f.lockL!==f.lockR&&f.crown<.003&&f.crown>=-.003),info)
  assert.equal(down.at(-1).i-down[0].i+1,down.length,info)
  assert.ok(air.result.held===0&&air.result.onCrown===0&&air.result.crown>0,info)
  assert.ok(control.held===0&&r.hipRange>control.hipRange+.15,info)
  assert.ok(r.armRange>control.armRange+.045&&r.leadRange>control.leadRange+.05,info)
  assert.ok(r.load>.035&&r.load<.19&&r.maxBend>100,info)
  if(route.seconds>0)assert.ok(r.launchAnkle<control.launchAnkle&&r.launchAnkle<12,info)
  assert.ok(r.ankle<16&&r.knee<16&&r.hand<16&&r.head<6&&r.body<6,info)
  assert.equal(body.hero.vaultTake(),undefined,'return to ground did not release the vault')
  stats.push({hz,route:route.name,clip:r.clips[0],held:r.held,drift:r.drift,clearance:r.clearance,load:r.load,
   oldLaunch:control.launchAnkle,launch:r.launchAnkle,elbowSkin:r.elbowSkin})
 }
 assert.deepEqual([...clips].sort(),['127_25','127_26','127_27','127_28'])
 t.diagnostic(JSON.stringify({cases:stats.length,clips:[...clips],minLoad:Math.min(...stats.map(r=>r.load)),
  clearance:Math.min(...stats.map(r=>r.clearance)),maxDrift:Math.max(...stats.map(r=>r.drift)),
  oldLaunch:Math.max(...stats.map(r=>r.oldLaunch)),launch:Math.max(...stats.map(r=>r.launch))}))
})

const ground=()=>0
const joints=['pelvis','chest','head','foot.L','foot.R','elbow.L','elbow.R']
const visible=rig=>joints.map(k=>rig.joints[k].getWorldPosition(new Vector3()).toArray())

for(const rail of [false,true])test((rail?'narrow rail':'ordinary jump')+' never consumes the broad crossing take',t=>{
 const scene=new Physics()
 t.after(()=>scene.dispose())
 if(rail)scene.replace([{x:0,z:.89,width:2.7,depth:.12,height:.86,yaw:0,vault:true}])
 const w=new Walker(scene,0,0),a=actor(baseHeight),b=actor(baseHeight)
 w.yaw=0
 for(const h of [a,b]){h.rig.setLocomotion('K');t.after(()=>h.rig.dispose())}
 for(let i=-5;i<70;i++){
  w.step({yaw:0,forward:i>=0?1:0,jump:i===0,run:true,groundResponse:'capture'},1/60)
  if(!i)assert.equal(w.action,rail?'vault':'jump')
  assert.equal(w.vaultLanding,undefined)
  const state={time:1+i/60,speed:w.speed,action:w.action,ground,groundTravel:w.travel,
   phase:w.action==='jump'||w.action==='vault'?w.phase:undefined}
  for(const h of [a,b]){
   h.root.position.set(w.x,w.y,w.z);h.root.rotation.y=w.yaw
   h.rig.pose(h===a?state:{...state,vaultSeconds:w.vaultLanding?.seconds,vaultSupport:w.vaultSupport})
   h.root.updateMatrixWorld(true)
   assert.equal(h.rig.vaultTake(),undefined)
  }
  assert.deepEqual(visible(a.rig),visible(b.rig))
 }
})

test('a repeated pose, reset, combat, invalid clock and an unrelated seek cannot keep a stale vault',t=>{
 const {rig,root}=actor(baseHeight)
 t.after(()=>rig.dispose())
 rig.setLocomotion('K')
 const frame={time:1,action:'vault',speed:4,phase:.49,ground,vaultSeconds:.55,
  vaultSupport:{top:.76,rise:.6,descend:3.8,distance:2.2}}
 root.position.y=1.1
 rig.pose(frame)
 const pose=visible(rig)
 assert.ok(rig.vaultTake())
 rig.pose(frame);assert.deepEqual(visible(rig),pose)
 for(const next of [{action:'guard',phase:.3},{action:'jump',phase:.4},{action:'drive',vehicle:'car'},
   {action:'vault',phase:.2},{action:'vault',phase:.4,vaultSeconds:NaN},{action:'idle',phase:.2}]){
  rig.reset();rig.pose(frame)
  assert.ok(rig.vaultTake())
  rig.pose({time:1.01,speed:0,ground,...next})
  assert.equal(rig.vaultTake(),undefined)
 }
 rig.pose(frame);rig.reset();assert.equal(rig.vaultTake(),undefined)
 rig.setLocomotion('A');rig.pose(frame);assert.equal(rig.vaultTake(),undefined)
})
