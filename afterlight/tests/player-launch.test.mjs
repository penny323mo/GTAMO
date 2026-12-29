import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {Walker} from '../src/sim/walk.ts'
const flat={move:(_,d)=>d,railAhead:()=>null},ground=()=>0,dt=1/60
const mode={groundResponse:'direct'}
function player(){
 const w=new Walker(flat,0,0)
 w.yaw=0
 return w
}
function leap(run,prepare,held,hz){
 const w=player()
 for(let i=0;i<prepare;i++)w.step({...mode,run,forward:1},1/hz)
 const z=w.z
 for(let i=0;i<hz;i++){
  w.step({...mode,jump:i===0,run,forward:i===0?1:held},1/hz)
  if(w.y===0)return w.z-z
 }
 assert.fail('did not land')
}
for(const hz of [30,60,120])test('ground push and unpowered flight preserve the launch, '+hz+' Hz',t=>{
 const tap=leap(false,0,0,hz),short=leap(false,Math.round(hz*.05),0,hz)
 const hold=leap(true,hz,1,hz),released=leap(true,hz,0,hz),braked=leap(true,hz,-1,hz)
 t.diagnostic(JSON.stringify({hz,tap,short,hold,released,braked}))
 assert.ok(tap>1&&short>=tap-.02)
 assert.ok(released>=.9*hold&&braked<.65*hold&&hold>3.5)
})
test('early landing input is consumed once with the direction of the tap',()=>{
 const w=player()
 let launches=0,firstZ=0
 for(let i=0;i<130;i++){
  const prior=w.y
  w.step({...mode,jump:i===0||i===38,forward:i===38?1:0},dt)
  if(prior===0&&w.y>.03){launches++;if(launches===2)firstZ=w.z}
 }
 assert.equal(launches,2)
 assert.ok(w.z-firstZ>1)
})
test('only a genuine walk-off has brief edge grace, and place clears buffered jumps',()=>{
 for(const ticks of [4,10]){
  const w=player()
  w.step({...mode,forward:1},dt)
  w.followGround(-1)
  for(let i=0;i<ticks;i++)w.step({...mode,forward:1},dt)
  const y=w.y
  w.step({...mode,forward:1,jump:true},dt)
  assert.equal(w.y>y,ticks===4)
 }
 const w=player()
 w.step({...mode,jump:true},dt)
 for(let i=0;i<38;i++)w.step(mode,dt)
 w.step({...mode,jump:true},dt);w.place(0,0)
 w.step(mode,dt)
 assert.equal(w.action,'idle')
})
test('combat, a spent leap and a vault cannot leak into another automatic jump',()=>{
 const w=player()
 let flights=0
 for(let i=0;i<100;i++){
  const y=w.y
  w.step({groundResponse:i>39?'combat':'direct',jump:i===0||i===4||i===38},dt)
  if(w.y>.02&&y===0)flights++
 }
 assert.equal(flights,1)
 const rail=new Walker({...flat,railAhead:()=>({handle:1,dist:1.7})},0,0)
 for(let i=0;i<60;i++){
  rail.step({...mode,forward:1,jump:i===0||i===36},dt)
  if(i<37)assert.equal(rail.action,'vault')
  if(i>39)assert.equal(rail.action,'walk')
 }
})

function markers(root,id,part){
 const mesh=root.getObjectByName(id),ids=mesh.geometry.attributes.skinIndex
 const indices=[]
 for(let i=0;i<ids.count;i++)if(mesh.skeleton.bones[ids.getX(i)].name===part)indices.push(i)
 assert.ok(indices.length>100)
 return ()=>{
  const sum=new Vector3(),v=new Vector3()
  for(const i of indices)sum.add(mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld))
  return sum.divideScalar(indices.length)
 }
}
for(const height of [1.55,baseHeight,1.98])for(const run of [false,true]){
 test('skinned palms and trainers lead the jump at '+height+' m, run='+run,t=>{
  const a=actor(height),w=player()
  t.after(()=>a.rig.dispose())
  const L=markers(a.root,'BodySkin','LeftHand'),R=markers(a.root,'BodySkin','RightHand')
  const A=markers(a.root,'Trainers','LeftFoot'),B=markers(a.root,'Trainers','RightFoot')
  const knee=s=>a.rig.joints['knee.'+s].getWorldPosition(new Vector3())
  let hands,feet,split
  for(let i=-60;i<13;i++){
   w.step({...mode,forward:+(i>=-8),run,jump:i===0},dt)
   a.root.position.set(w.x,w.y,w.z);a.root.rotation.y=w.yaw
   a.rig.pose({time:(i+60)*dt,ground,speed:w.speed,action:w.action,phase:w.action==='jump'?w.phase:undefined})
   a.root.updateMatrixWorld(true)
   if(i===5)hands=R().z-L().z
   if(i===12){feet=A().z-B().z;split=knee('L').z-knee('R').z}
  }
  t.diagnostic(JSON.stringify({height,run,hands,feet,split}))
  assert.ok(hands*split>0&&hands*feet>0,'opposite arm and driving knee')
  assert.ok(Math.abs(hands)>height*.15&&Math.abs(feet)>height*.13&&Math.abs(split)>height*.065)
 })
}

test('a low step down has a lighter landing than a full jump',t=>{
 function load(step){
  const w=player(),a=actor(baseHeight)
  t.after(()=>a.rig.dispose())
  let rest,low=Infinity,first=-1
  for(let i=-60;i<80;i++){
   if(i===0&&step)w.followGround(-.18)
   w.step({...mode,jump:i===0&&!step},dt)
   a.root.position.set(w.x,w.y,w.z)
   a.rig.pose({time:(i+60)*dt,ground:()=>w.ground,speed:w.speed,action:w.action,phase:w.action==='jump'?w.phase:undefined})
   const y=a.rig.joints.pelvis.getWorldPosition(new Vector3()).y-w.y
   if(i===-1)rest=y
   if(i>0&&w.y===w.ground){if(first<0)first=i;low=Math.min(low,y)}
  }
  assert.ok(first>0)
  return rest-low
 }
 const full=load(false),step=load(true)
 t.diagnostic(JSON.stringify({full,step}))
 assert.ok(full>.12&&step<full*.65&&step>.01)
})
