import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {Physics} from '../src/sim/physics.ts'
import {createThrowables} from '../src/life/throwable-street.ts'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {createThrowableAction} from '../src/life/throwable-action.ts'

await Physics.init()
const pt=(x=24,z=-10.56)=>({x,y:.105,z,yaw:Math.PI/2,speed:0})
const stages=[1.55,baseHeight,1.98]
function setup(height=baseHeight){
  const physics=new Physics(),hits=[]
  const props=createThrowables({physics,city:true,onHit:h=>hits.push(h)})
  const {rig,controls}=actor(height),overlay=createEncounterPose(rig),action=createThrowableAction(props,overlay)
  const p=pt(),item=action.nearest(p),home=item.position.clone()
  const draw=(t,dt=1/60)=>{
    rig.root.position.set(p.x,p.y,p.z);rig.root.rotation.y=action.yaw??p.yaw
    rig.pose({action:'idle',time:t,speed:0})
    overlay.apply(dt,undefined,action.carry)
    rig.root.updateMatrixWorld(true)
    return rig.root.getObjectByName('RightHandMiddle1').getWorldPosition(new Vector3())
  }
  const close=()=>{action.cancel();props.dispose();rig.dispose();physics.dispose()}
  return {physics,hits,props,rig,controls,action,p,item,home,draw,close}
}

test('pick reserves the real street can, reaches it before lift, and keeps the planted root',()=>{
 for(const height of stages){
  const {action,p,home,item,draw,rig,props,controls,close}=setup(height)
  try{
    assert.ok(action.pickup(p));assert.equal(props.held,item)
    assert.equal(item.position.distanceTo(home),0)
    let best=Infinity,first=0,last=home.clone(),delta=0,palm,jerk=0,min=Infinity
    for(let k=1;k<=72;k++){
      assert.equal(action.advance(1/60,p,[]),false)
      const hand=draw(k/60)
      if(palm)jerk=Math.max(jerk,palm.distanceTo(hand))
      palm=hand
      if(!first)best=Math.min(best,hand.distanceTo(home))
      if(!first&&item.position.distanceTo(home)>.002)first=k
      delta=Math.max(delta,last.distanceTo(item.position));last.copy(item.position)
      for(const s of ['L','R'])for(const sole of controls[s].contact())min=Math.min(min,sole.y-p.y)
      assert.ok(rig.root.position.distanceTo(p)<1e-8)
    }
    console.log(JSON.stringify({height,best,first,delta,jerk,min}))
    assert.ok(first>16&&first<40)
    assert.ok(best<.078,'palm missed ground can '+best)
    assert.ok(delta<.18,'object jumped '+delta);assert.ok(jerk<.24,'arm jumped '+jerk)
    assert.ok(min>-.026,'foot crossed grade '+min)
    assert.ok(item.position.y>p.y+.75);assert.equal(action.busy,false)
  }finally{close()}
 }
})

function flight(height,hz,drawEvery,hit,kind='can',block=false){
 const {action,props,physics,p,draw,hits,close}=setup(height)
 const item=props.items.find(i=>i.kind===kind&&i.position.z<0)
 try{
   if(kind!=='can'){p.x=item.position.x;p.z=item.position.z-.88;p.yaw=0}
   const wall=p.x+1.01
   if(block)physics.replace([{x:wall,z:p.z,width:.018,depth:4,height:3,yaw:0}])
   assert.ok(action.pickup(p));assert.equal(props.held.kind,kind)
   for(let k=0;k<hz;k++){
     action.advance(1/hz,p,[])
     if(drawEvery&&k%drawEvery===0)draw(k/hz,drawEvery/hz)
   }
   assert.ok(action.throw(p,p.yaw,-.085));assert.equal(action.throw(p,p.yaw,0),false)
   const people=hit?[{x:p.x+2.16,y:p.y,z:p.z,id:401}]:[]
   let n=0,release,peak=-Infinity
   for(let k=1;k<=hz*8;k++){
     if(action.advance(1/hz,p,people)){
       n++;assert.equal(k,Math.ceil(.4*hz));release=item.position.clone()
     }
     if(drawEvery&&k%drawEvery===0)draw(1+k/hz,drawEvery/hz)
     peak=Math.max(peak,item.position.x)
   }
   assert.equal(n,1);assert.equal(action.busy,false)
   if(block)assert.ok(peak<wall,'tunnelled through wall')
   if(hit&&!block){assert.equal(hits.length,1);assert.equal(hits[0].id,401)}
   return {release,land:item.position.clone(),hits}
 }finally{close()}
}

test('fixed release and full landing are independent of render frequency and a skipped release draw',()=>{
 for(const h of stages)for(const kind of ['can','crate','bin']){
   const ref=flight(h,60,1,false,kind)
   for(const [hz,draw] of [[60,0],[60,6],[30,2],[120,4],[13,1]]){
     const f=flight(h,hz,draw,false,kind)
     if(hz!==13)assert.ok(ref.release.distanceTo(f.release)<1e-5)
     assert.ok(ref.land.distanceTo(f.land)<.002,JSON.stringify({h,kind,hz,ref,f}))
   }
 }
})
test('a real NPC is hit once, independent of draws, and a narrow wall blocks the shot',()=>{
 const a=flight(baseHeight,60,0,true),b=flight(baseHeight,60,6,true)
 assert.deepEqual(a.hits,b.hits)
 assert.equal(flight(baseHeight,60,4,true,'can',true).hits.length,0)
})
test('rapid double interaction still releases on tick 24, cancellation and a low rail cannot steal an object',()=>{
 const {physics,action,p,props,home,item,close}=setup()
 try{
   physics.replace([{x:p.x+.24,z:p.z+.68,width:2,depth:.04,height:.28,yaw:0}])
   assert.equal(action.nearest(p),undefined)
   assert.equal(action.pickup(p),false)
   physics.replace([])
   assert.ok(action.pickup(p));action.advance(.17,p)
   action.cancel();action.cancel()
   assert.ok(item.position.equals(home)&&item.state==='rest'&&!props.held)
   assert.ok(action.pickup(p));action.advance(1/60,p)
   assert.ok(action.throw(p,p.yaw,0))
   for(let k=1;k<=48;k++){
     assert.equal(action.advance(1/60,p),k===24)
     if(k===23)assert.equal(props.held,item)
     if(k===24)assert.equal(props.held,undefined)
   }
   assert.equal(action.busy,false)
   props.reset();assert.ok(action.pickup(p));action.advance(.95,p)
   assert.ok(action.throw(p,p.yaw,0));action.advance(.35,p)
   action.cancel();assert.equal(action.advance(.24,p),false)
   assert.equal(props.held,undefined)
 }finally{close()}
})
