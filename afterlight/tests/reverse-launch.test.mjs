import assert from 'node:assert/strict'
import test from 'node:test'
import {Vector3} from 'three'
import {Walker} from '../src/sim/walk.ts'
import {figure} from './figure-ground-sample.mjs'

const floor=()=>0
floor.step=()=>0

async function fixture(t){
 const {hero,root,mesh,ids}=await figure('natural',1.785669)
 t.after(()=>hero.dispose())
 const sole=()=>[...ids.L,...ids.R].map(i=>mesh.getVertexPosition(i,new Vector3()).applyMatrix4(mesh.matrixWorld))
 const start=mode=>{
  hero.reset()
  hero.setLocomotion(mode)
  const walker=new Walker({move:(_,d)=>d},0,0)
  walker.yaw=0
  let time=0
  function step(input){
   walker.step({groundResponse:'capture',...input},1/60)
   time+=1/60
   root.position.set(walker.x,walker.y,walker.z)
   root.rotation.y=walker.yaw
   hero.pose({time,action:walker.action,speed:walker.speed,ground:floor,groundTravel:walker.travel})
   root.updateMatrixWorld(true)
  }
  for(let i=0;i<20;i++)step({})
  for(let i=0;i<36;i++)step({forward:1})
  for(let i=0;i<9;i++)step({})
  return {walker,step}
 }
 return {start,hero,sole}
}

test('a reversed walking start faces the new path without straddling it or altering movement',async t=>{
 const {start,hero}=await fixture(t)
 function sample(mode,yaw,forward){
  const {step,walker}=start(mode),positions=[],widths=[]
  for(let j=0;j<18;j++){
   step({yaw,forward})
   const [left,right]=['L','R'].map(s=>hero.joints['foot.'+s].getWorldPosition(new Vector3()))
   widths.push(Math.abs(left.x-right.x))
   positions.push([walker.x,walker.z,walker.yaw])
  }
  return {positions,widths}
 }
 for(const strength of [.12,1]){
  assert.deepEqual(sample('M',0,strength),sample('L',0,strength))
  for(const yaw of [-Math.PI,Math.PI]){
   const before=sample('L',yaw,strength),after=sample('M',yaw,strength)
   assert.deepEqual(after.positions,before.positions)
   assert.ok(Math.max(...after.widths)<.35)
   assert.ok(Math.max(...after.widths)<Math.max(...before.widths)-.05)
  }
 }
})

test('a brief release during a pivot does not unlock the loaded sole on a straight restart',async t=>{
 const {start,hero,sole}=await fixture(t),{step,walker}=start('M')
 for(let j=0;j<5;j++)step({forward:1,yaw:-Math.PI})
 assert.equal(hero.motion.startTurn,true)
 for(let j=0;j<4;j++)step({})
 assert.equal(walker.travel.clip,'B2')
 const yaw=walker.yaw
 let previous=sole(),measured=0,drift=0
 for(let j=0;j<12;j++){
  step({forward:1,yaw})
  if(!j)assert.equal(walker.travel.clip,'B1')
  assert.ok(hero.motion.L.locked||hero.motion.R.locked,'missing stance on reentry')
  const current=sole()
  for(const [i,p] of current.entries()){
   const old=previous[i]
   if(p.y>=.01||old.y>=.01)continue
   measured++
   drift=Math.max(drift,Math.hypot(p.x-old.x,p.z-old.z))
  }
  previous=current
 }
 assert.ok(measured>0)
 assert.ok(drift<.001,'loaded sole moved '+drift+' m during reentry')
 assert.equal(hero.motion.startTurn,false)
})
