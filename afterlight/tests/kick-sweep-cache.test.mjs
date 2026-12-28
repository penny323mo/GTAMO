import test from 'node:test'
import assert from 'node:assert/strict'
import {LinearInterpolant} from 'three'
import {kickBarrier} from '../src/actors/kick-contact.ts'
import {moves} from '../src/life/encounters-pose.ts'

const p={x:0,y:.105,z:0},cue={gap:1.75,rise:0,yaw:0}
const [lead,live,back]=moves.kick
const ticks=lead+live+back

test('changing kick plans share a single source take but still query live solids and all sight strips',t=>{
 const sample=t.mock.method(LinearInterpolant.prototype,'evaluate')
 const post={x:-.15,z:1,width:.10,depth:.12,base:.67,height:.55,yaw:0}
 const far={...post,x:.34}
 let visits=0,rays=0,rayOnly=false
 const world={
  visitSolids(_centre,_half,visit){visits++;visit(far);visit(post)},
  sight(){rays++;return rayOnly&&rays%9===0?.28:Infinity}
 }
 for(let i=0;i<ticks;i++){
  const side=i%2?1:-1,active=i%3===0
  post.x=active?side*.15:.34
  rayOnly=i%3===2
  const plan={...cue,gap:cue.gap-i*.002}
  const limit=kickBarrier(world,p,plan,1,side)
  assert.equal(limit,active?.94:rayOnly?.28:Infinity,'tick '+i)
 }
 assert.equal(visits,ticks);assert.equal(rays,ticks*9)
 const calls=sample.mock.callCount()
 t.diagnostic(JSON.stringify({ticks,visits,rays,sourceSamples:calls}))
 assert.ok(calls<=ticks+1,'the clip was re-evaluated for each obstacle query')
})

test('a small fitting distinguishes side, scale, rise and gap without reviving the previous plan',()=>{
 const box={x:-.21,z:.2,width:.02,depth:.02,base:.65,height:.04,yaw:0}
 const world={visitSolids(_c,_h,visit){visit(box)},sight:()=>Infinity}
 const blocked=(change={},scale=1,side=-1)=>Number.isFinite(kickBarrier(world,p,{...cue,...change},scale,side))
 assert.equal(blocked(),false)
 assert.equal(blocked({gap:1.6}),true)
 assert.equal(blocked({gap:1.6},1,1),false)
 assert.equal(blocked(),false)
 box.x=-.12
 assert.equal(blocked(),false);assert.equal(blocked({rise:.105}),true);assert.equal(blocked(),false)
 box.x=-.24;box.base=.3
 assert.equal(blocked(),false);assert.equal(blocked({},1.1),true);assert.equal(blocked(),false)
})
