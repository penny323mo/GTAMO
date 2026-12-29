import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {figure} from './figure-ground-sample.mjs'
import {Walker} from '../src/sim/walk.ts'
import {presentSteps} from '../src/sim/presentation.ts'

async function reversal(hz,solveIntermediate=true){
 const {root,hero}=await figure('casual',1.785669)
 try{
  const mesh=root.getObjectByName('StreetBody'),pos=mesh.geometry.attributes.position
  const knee=hero.joints['knee.R'].getWorldPosition(new Vector3()),point=new Vector3()
  let vertex=-1,best=Infinity
  for(let j=0;j<pos.count;j++){
   const d=point.fromBufferAttribute(pos,j).distanceToSquared(knee)
   if(d<best){vertex=j;best=d}
  }
  const dt=1/60,interval=1/hz,ground=()=>0,walker=new Walker({move:(_,d)=>d},0,0)
  ground.step=()=>0
  walker.yaw=0;hero.setLocomotion('L')
  let tick=0,age=0,rest=0
  const advance=()=>{
   walker.step({yaw:tick<60?0:Math.PI,forward:1,groundResponse:'capture'},dt)
   tick++;age+=dt
   return false
  }
  const pose=()=>{
   root.position.set(walker.x,walker.y,walker.z);root.rotation.y=walker.yaw
   hero.pose({time:age,action:walker.action,speed:walker.speed,ground,groundTravel:walker.travel})
  }
  const frames=new Map()
  for(let i=0;i<2*hz;i++){
   rest=presentSteps(rest+interval,dt,advance,solveIntermediate?pose:undefined,interval,interval)
   pose();root.updateMatrixWorld(true)
   frames.set(tick,{root:root.position.clone(),clip:hero.capture.clip,
    knee:mesh.getVertexPosition(vertex,new Vector3()).applyMatrix4(mesh.matrixWorld),locked:hero.motion.R.locked})
  }
  return frames
 }finally{hero.dispose()}
}
test('a 30 Hz display keeps the same skinned right knee on a loaded 180 degree turn',async t=>{
 const native=await reversal(60),mobile=await reversal(30),skipped=await reversal(30,false)
 assert.equal(mobile.size,60);assert.equal(native.size,120)
 assert.equal(native.get(62).clip,'B15')
 for(const [tick,p] of mobile){
  assert.deepEqual(p,native.get(tick))
  assert.deepEqual(p.root,skipped.get(tick).root)
 }
 const distance=frames=>frames.get(64).knee.distanceTo(frames.get(62).knee)
 const observed=distance(mobile),missing=distance(skipped)
 t.diagnostic(JSON.stringify({observed,missing}))
 assert.ok(observed<.12,'a false right-foot plant snaps the knee on release')
})
