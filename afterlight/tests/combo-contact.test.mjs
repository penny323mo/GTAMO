import {test} from 'node:test'
import assert from 'node:assert/strict'
import {actor} from './height-fixture.mjs'
import {createPerson} from '../src/actors/person.ts'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {createNpcEncounterPose} from '../src/actors/npc-impact.ts'
import {createEncounters} from '../src/life/encounters.ts'
import {strikeProbe} from '../src/actors/strike-probe.ts'

// Public diagnostic samples from Rua de Roma. At frames 121 and 181,
// respectively, a two-tick draw interrupted the resident's counter windup.
const dt=1/60,id=1181122989
const roma={x:27.22666654898785,z:-10.560000000000313,nx:27.729500000000023,start:98}
const staggered={x:27.15333321853541,z:-10.560000000000306,nx:27.573500000000024,start:104}
function replay(skip,route=roma,repeat=new Set(),variant=5,height=1.79,lod='high'){
 const player={x:route.x,y:.105,z:route.z,yaw:Math.PI/2}
 const n={x:route.nx,y:.105,z:-9.69,yaw:Math.PI,visible:true,variant,id}
 const h=actor(height).rig,b=createPerson({variant,lod})
 const swing=createEncounterPose(h),react=createNpcEncounterPose(b)
 const g=createEncounters({physics:{sight:()=>Infinity}})
 const yaw=Math.atan2(n.x-player.x,n.z-player.z),hits=[]
 h.root.position.set(player.x,player.y,player.z)
 b.root.position.set(n.x,n.y,n.z)
 let last=-1
 try{
  for(let k=0;k<=130;k++){
   g.step(dt,player,[n],{yaw,punch:k===0||k%30===19})
   if(skip.has(k))continue
   const p=g.playerPose,q=g.npcPose(n.id),age=(k+route.start)*dt
   h.pose({time:age,speed:0,action:'idle'})
   b.pose({time:age+id%223*.042,speed:0,action:'idle'})
   h.root.rotation.y=g.turns.hero??p?.yaw??player.yaw
   b.root.rotation.y=g.turns.other(n)??q?.yaw??n.yaw
   swing.apply((k-last)*dt,p);react.apply((k-last)*dt,q);last=k
   if(repeat.has(k)){swing.apply(0,p);react.apply(0,q)}
   if(!g.impactFrame)continue
   h.root.updateMatrixWorld(true);b.root.updateMatrixWorld(true)
   const hit=strikeProbe(h,b,p,q)
   assert.equal(p.stagePhase,0)
   hits.push({k,chain:g.hud.impact.chain,hp:g.hud.targetHp,hand:hit.hand,
    body:hit.bodyHook,fold:hit.fold,head:hit.head,knuckle:hit.knuckle,gap:hit.surface.gap??Infinity})
  }
 }finally{b.dispose();h.dispose()}
 return hits
}
const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
for(const k of [40,100])test('a skipped windup draw preserves the first contact at '+k,t=>{
 const baseline=replay(new Set()),actual=replay(new Set([k-1]))
 assert.deepEqual(actual.map(r=>[r.k,r.hp,r.chain]),[[10,46,1],[40,32,2],[70,18,3],[100,4,4],[130,0,5]])
 assert.deepEqual(actual.map(r=>r.body&&r.fold),[false,false,true,false,false])
 const a=baseline.find(r=>r.k===k),b=actual.find(r=>r.k===k)
 assert.equal(b.hand,'LeftHand')
 const head=dist(a.head,b.head),glove=dist(a.knuckle,b.knuckle)
 t.diagnostic(JSON.stringify({k,continuous:a.gap,skipped:b.gap,head,glove}))
 assert.ok(a.gap<.012&&b.gap<.012)
 assert.ok(head<.002&&glove<.001)
})
// A repeated frame followed by two simulation ticks on both the fourth
// contact (simulation 202 -> 204) and the final knockdown (232 -> 234).
test('WebKit repeated samples before the fourth hit and the knockdown',t=>{
 const baseline=replay(new Set(),staggered)
 const actual=replay(new Set([99,129]),staggered,new Set([98,128]))
 const rows=[3,4].map(i=>{
  const a=baseline[i],b=actual[i]
  assert.deepEqual([b.k,b.hp,b.chain,b.hand],i===3?[100,4,4,'LeftHand']:[130,0,5,'RightHand'])
  return {k:b.k,continuous:a.gap,skipped:b.gap,head:dist(a.head,b.head),glove:dist(a.knuckle,b.knuckle)}
 })
 t.diagnostic(JSON.stringify(rows))
 for(const row of rows){
  assert.ok(row.continuous<.012&&row.skipped<.012)
  assert.ok(row.head<.002&&row.glove<.001)
 }
})

test('all eight near residents keep contact through repeated skipped windup draws',t=>{
 let count=0,worst=0,head=0
 for(let variant=0;variant<8;variant++){
  const skip=new Set()
  for(const k of [40,70,100,130])for(let j=0;j<=variant;j++)skip.add(k-1-j)
  const base=replay(new Set(),staggered,new Set(),variant)
  const delayed=replay(skip,staggered,new Set(),variant)
  assert.equal(delayed.length,5)
  for(let i=1;i<5;i++){
   const a=base[i],b=delayed[i]
   assert.deepEqual([b.k,b.chain,b.hp,b.hand],[a.k,a.chain,a.hp,a.hand])
   assert.ok(dist(a.knuckle,b.knuckle)<.001)
   worst=Math.max(worst,b.gap)
   head=Math.max(head,dist(a.head,b.head))
   count++
  }
 }
 t.diagnostic(JSON.stringify({count,worst,head}))
 assert.ok(count===32&&worst<.012&&head<.002)
})

test('reset drops a former resident’s windup before an unrelated impact',()=>{
 function initial(reset){
  const n=createPerson({variant:5}),overlay=createNpcEncounterPose(n)
  const idle={action:'idle',time:1,speed:0}
  try{
   if(reset){
    n.pose(idle)
    overlay.apply(dt,{action:'strike',stage:'windup',phase:.22,stagePhase:.5,windupEnd:.44,activeEnd:.56,yaw:0})
    overlay.reset()
   }
   n.pose(idle)
   overlay.apply(2*dt,{action:'hit',stage:'active',phase:0,stagePhase:0,windupEnd:0,activeEnd:6/17,yaw:0,recoil:1})
   n.root.updateMatrixWorld(true)
   return ['head','hand.L','hand.R','pelvis'].map(k=>n.joints[k].matrixWorld.toArray())
  }finally{n.dispose()}
 }
 assert.deepEqual(initial(true),initial(false))
})
