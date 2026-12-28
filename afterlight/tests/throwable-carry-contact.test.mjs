import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {Physics} from '../src/sim/physics.ts'
import {createThrowables} from '../src/life/throwable-street.ts'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {createThrowableAction} from '../src/life/throwable-action.ts'
import {assistedThrow} from '../src/life/throwable-aim.ts'

await Physics.init()
const heights=[1.55,baseHeight,1.98]
const kinds=['can','crate','bin']

// Run the existing input -> fixed physics -> overlay -> skinned bones order.
// Check the actual rigid body's coordinate system, not the facing of the player.
function track(kind,height,{angle=0,d=.88,fast=false,hz=60}={}){
 const physics=new Physics(),hits=[]
 const props=createThrowables({physics,ground:()=>.105,onHit:h=>hits.push(h)})
 const {rig,root}=actor(height),overlay=createEncounterPose(rig),action=createThrowableAction(props,overlay)
 const item=props.items.find(q=>q.kind===kind&&q.position.z<0)
 const home=item.position.clone(),sides=kind==='can'?['Right']:['Left','Right']
 const p={x:home.x-d*Math.sin(angle),z:home.z-d*Math.cos(angle),y:.105,speed:0,yaw:angle}
 if(kind==='can'&&angle===0)Object.assign(p,{x:24,z:-10.56,yaw:Math.PI/2})
 const n={x:p.x+2.26*Math.sin(p.yaw),y:p.y,z:p.z+2.26*Math.cos(p.yaw),id:23,visible:true,onCamera:true}
 const dt=1/hz,start=fast?1:hz,previous={},before=item.position.clone(),initial=item.mesh.quaternion.clone()
 let first,release,receiptGap=Infinity,gap=0,worst=0,peak=0,swing=0,rotation=0,last=initial.clone()
 const signs={}
 try{
  assert.ok(action.pickup(p));assert.equal(item,props.held)
  for(let k=1;k<=start+Math.ceil(1.2*hz);k++){
    if(k===start+1){
      const aim=assistedThrow(p,item,[n],physics,p.yaw,-.085)
      assert.equal(aim?.id,n.id)
      assert.ok(action.throw(p,aim.yaw,aim.pitch))
    }
    const fired=action.advance(dt,p,[n])
    root.position.set(p.x,p.y,p.z);root.rotation.y=action.yaw??p.yaw
    rig.pose({time:k*dt,speed:0,action:'idle'})
    const grip=overlay.apply(dt,undefined,action.carry)
    root.updateMatrixWorld(true)
    if(fired){
      assert.equal(release,undefined)
      release=k-start;receiptGap=grip.distanceTo(item.position)
    }
    if(item.reserved){
      assert.ok(home.distanceTo(item.position)<1e-6)
      assert.ok(initial.angleTo(item.mesh.quaternion)<1e-6)
    }else first??=k
    if(!release||fired){
      peak=Math.max(peak,item.position.distanceTo(before)*hz/60)
      rotation=Math.max(rotation,item.mesh.quaternion.angleTo(last)*hz/60)
    }
    before.copy(item.position);last.copy(item.mesh.quaternion)
    for(const side of sides){
      const hand=root.getObjectByName(side+'HandMiddle1').getWorldPosition(new Vector3())
      if(previous[side]&&(!release||fired))swing=Math.max(swing,hand.distanceTo(previous[side])*hz/60)
      previous[side]=hand
      if(!first||release&&!fired)continue
      const local=hand.clone().sub(item.position).applyQuaternion(item.mesh.quaternion.clone().invert()).divideScalar(item.size)
      signs[side]??=Math.sign(local.x)
      const offset=kind==='can'?Math.hypot(Math.hypot(local.z,local.x)-.039,local.y):
        local.distanceTo(new Vector3(signs[side]*.303,kind==='bin'?.286:.102,kind==='bin'?.02:0))
      if(offset>gap){gap=offset;worst=k}
    }
  }
  if(kind!=='can')assert.equal(signs.Left,-signs.Right)
  assert.equal(release,Math.ceil(.4*hz))
  assert.equal(hits.length,1,JSON.stringify({kind,height,angle,d,fast,hz,hits}))
  assert.equal(hits[0].id,n.id)
  return {kind,height,angle,d,fast,hz,first,release,gap,worst,peak,swing,rotation,receiptGap}
 }finally{action.cancel();props.dispose();rig.dispose();physics.dispose()}
}

test('Both hands follow the real rotated grips from first lift through release, even when approached from behind',()=>{
 const rows=[]
 for(const h of heights)for(const k of ['bin','crate'])for(const [angle,d] of
    [k==='bin'?[-1.1,1.51]:[.87,1.35],[Math.PI-.08,.85],[0,.88]])rows.push(track(k,h,{angle,d}))
 console.log('rotated grips',JSON.stringify(rows))
 for(const r of rows){
   assert.ok(r.gap<.056,JSON.stringify(r))
   assert.ok(r.rotation<.24,JSON.stringify(r))
   assert.ok(r.peak<.18&&r.swing<.24,JSON.stringify(r))
 }
})

test('The receipt still coincides with the physical release centre after leaving the held state',()=>{
 for(const h of heights)for(const k of kinds)for(const hz of [30,60,120]){
   const r=track(k,h,{hz})
   assert.ok(r.receiptGap<1e-5,JSON.stringify(r))
 }
})

test('A rapid second tap does not teleport the hand or the object and still releases after 0.4 s',()=>{
 const rows=[]
 for(const h of heights)for(const k of kinds)rows.push(track(k,h,{fast:true}))
 console.log('rapid pickups',JSON.stringify(rows))
 for(const r of rows){
   assert.ok(r.gap<.056&&r.peak<.18&&r.swing<.24,JSON.stringify(r))
   assert.ok(r.receiptGap<1e-5,JSON.stringify(r))
 }
})
