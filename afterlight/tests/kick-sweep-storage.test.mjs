import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {registerHooks} from 'node:module'
import {moves} from '../src/life/encounters-pose.ts'

// Observe the real barrier call, without adding a diagnostic API to the game.
// Counting object identities avoids thresholds based on wall time or V8 GC.
const file=new URL('../src/actors/kick-contact.ts',import.meta.url)
const probe=file.href+'?sweep-storage'
const instrumentation=`
const pathFor=sweepPath,fit=kickPath
export const tables=new Set(),points=new Set(),outputs=new Set(),originals=[]
sweepPath=(...args)=>{
 const path=pathFor(...args)
 if(!tables.size)for(const sample of path)originals.push(JSON.stringify(sample))
 tables.add(path)
 for(const sample of path)points.add(sample)
 return path
}
kickPath=(...args)=>{
 const result=fit(...args)
 outputs.add(result??args[0])
 return result
}
`
const hook=registerHooks({load(url,context,next){
 if(url!==probe)return next(url,context)
 return {format:'module-typescript',shortCircuit:true,source:readFileSync(file,'utf8')+instrumentation}
}})
const {kickBarrier,tables,points,outputs,originals}=await import(probe).finally(()=>hook.deregister())
const [lead,active,back]=moves.kick,ticks=lead+active+back

test('moving targets and alternating feet reuse all trajectory samples without overwriting older references',t=>{
 const position={x:0,y:.105,z:0}
 const post={x:-.15,z:1,width:.1,depth:.12,base:.67,height:.55,yaw:0}
 const scene={visitSolids(_c,_h,visit){visit(post)},sight:()=>Infinity}
 for(let i=0;i<ticks;i++){
  const cue={gap:1.75-i*.002,rise:.1*Math.sin(i*.17),yaw:0},side=i%2?1:-1,size=1+i*.001
  const limit=kickBarrier(scene,position,cue,size,side)
  assert.ok(side<0?Math.abs(limit-.94)<1e-12:limit===Infinity)
 }
 t.diagnostic(JSON.stringify({plans:ticks,tables:tables.size,points:points.size,projectionObjects:outputs.size}))
 assert.equal(points.size,ticks+1,'allocated a new set of samples when the plan changed')
 assert.equal(tables.size,1)
 assert.ok(outputs.size>0&&outputs.size<=ticks,'allocated more than one output point per query')
 assert.deepEqual([...points].map(p=>JSON.stringify(p)),originals)
})

test('a nested geometry query cannot replace the outer kick between two obstacles',()=>{
 const p={x:0,y:.105,z:0},cue={gap:1.75,rise:0,yaw:0}
 const post={x:-.23,z:1,width:.1,depth:.12,base:.67,height:.55,yaw:0}
 const inner={sight:()=>Infinity,visitSolids(_c,_h,visit){visit(post)}}
 const outer={sight:()=>Infinity,visitSolids(_c,_h,visit){
  visit({...post,x:.34})
  assert.equal(kickBarrier(inner,p,{...cue,gap:1.32},1,1),Infinity)
  visit(post)
 }}
 assert.equal(kickBarrier(outer,p,cue,1,-1),.94)
})
