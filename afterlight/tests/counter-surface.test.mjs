import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {createPerson} from '../src/actors/person.ts'
import {createEncounters} from '../src/life/encounters.ts'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {createNpcEncounterPose} from '../src/actors/npc-impact.ts'
import {presentSteps} from '../src/sim/presentation.ts'
import {strikeProbe} from '../src/actors/strike-probe.ts'

function contact({height=baseHeight,variant=3,gap=1.3378689184501715,delay=0,guard='guard',rise=0,lod='high',hz=60}={}){
 const {rig:a}=actor(height),b=createPerson({variant,lod})
 const overlay=createEncounterPose(a),other=createNpcEncounterPose(b)
 const game=createEncounters({physics:{sight:()=>50},kickScale:()=>a.root.scale.y})
 const p={x:0,y:0,z:0,yaw:0},n={id:7,x:0,y:rise,z:gap,yaw:Math.PI,variant,visible:true}
 b.root.position.set(0,rise,gap)
 const el=b.joints
 const point=o=>o.getWorldPosition(new Vector3())
 let remaining=0,i=-1,shown=-1
 try{
  for(let k=0;k<85*hz/60;k++){
   remaining=presentSteps(remaining+1/hz,1/60,()=>{
    i++
    game.step(1/60,p,[n],{punch:i===0||i===50+delay,[guard]:i>=40&&i<=49})
    return game.impactFrame
   },undefined,1/hz)
   if(i===shown)continue
   const dt=(i-shown)/60
   shown=i
   const hero=game.playerPose,resident=game.npcPose(n.id)
   a.root.rotation.y=game.turns.hero??hero?.yaw??0
   b.root.rotation.y=game.turns.other(n)??resident?.yaw??Math.PI
   a.pose({time:(i+24)/60,speed:0,action:'idle'})
   b.pose({time:(i+24)/60,speed:0,action:'idle'})
   overlay.apply(dt,hero);other.apply(dt,resident)
   a.root.updateMatrixWorld(true);b.root.updateMatrixWorld(true)
   if(hero?.action!=='counter')continue
   if(!game.impactFrame)continue
   const hit=strikeProbe(a,b,hero,resident)
   const head=point(el.head),chest=point(el.chest)
   return {tick:i,damage:game.hud.impact.damage,hp:game.hud.targetHp,
    gap:hit.surface?.gap,knuckle:hit.surface?.knuckle,hand:hit.knuckle,
    chest:chest.toArray(),head:head.toArray(),aim:hero.contact?.counterAim}
  }
 }finally{a.dispose();b.dispose();other.dispose()}
}

for(const delay of [0,5,12,19]){
 test('the counter meets the returning resident on the damage frame, wait '+delay,t=>{
  const r=contact({delay})
  t.diagnostic(JSON.stringify(r))
  assert.equal(r.tick,56+delay);assert.equal(r.hp,16);assert.equal(r.damage,30)
  assert.ok(Number.isFinite(r.gap)&&r.gap<.012,'counter must touch a torso or head surface')
  assert.ok(r.knuckle<.082,'the glove cannot have travelled through the resident')
 })
}

function verify(t,scenarios){
 let count=0,maxGap=0,maxKnuckle=0,minFront=Infinity
 for(const params of scenarios){
  const r=contact(params),message=JSON.stringify({params,r})
  assert.ok(r,message)
  assert.equal(r.tick,56+params.delay,message)
  assert.equal(r.hp,16,message);assert.equal(r.damage,30,message)
  assert.ok(Number.isFinite(r.gap)&&r.gap<.012,message)
  assert.ok(r.knuckle<.03,message)
  // A near-zero unsigned distance can also occur when exiting a mesh.
  // Keep the knuckle on the incoming side of both the head and torso.
  const front=Math.min(r.chest[2],r.head[2])-r.hand[2]
  assert.ok(front>.02,message)
  maxGap=Math.max(r.gap,maxGap);maxKnuckle=Math.max(r.knuckle,maxKnuckle)
  minFront=Math.min(minFront,front);count++
 }
 t.diagnostic(JSON.stringify({count,maxGap,maxKnuckle,minFront}))
 return count
}

test('counter follows the jacket or jaw across heights, strides and return times',t=>{
 const cases=[]
 for(const height of [1.55,baseHeight,1.98])for(let variant=0;variant<8;variant++)
  for(const gap of [.82,.99,1.08,1.23,1.337])for(const delay of [0,5,12,19])
   cases.push({height,variant,gap,delay})
 assert.equal(verify(t,cases),480)
})

test('present the actual counter on kerbs, at 30, 60 and 120 Hz, after a guard or dodge',t=>{
 const cases=[]
 for(const hz of [30,60,120])for(const guard of ['guard','dodge'])for(const delay of [0,7,13,18])
  for(const variant of [0,1,3,5,6,7])for(const [height,rise,gap] of [[1.55,.11,1.32],[baseHeight,0,1.08],[1.98,-.09,1.21]]){
   const lod=[0,6,3].includes(variant)?'low':'high'
   cases.push({height,variant,gap,delay,guard,rise,hz,lod})
  }
 assert.equal(verify(t,cases),432)
})

for(const reason of ['departure','recycled id','wall']){
 test('a counter cannot retain a predicted contact after '+reason,()=>{
  let blocked=false
  const g=createEncounters({physics:{sight:()=>blocked?0:100}})
  const p={x:0,y:0,z:0,yaw:0},n={id:32,x:0,y:0,z:1.19,yaw:Math.PI,visible:true,variant:2}
  let people=[n]
  for(let k=0;k<=62;k++){
   if(k===52){
    if(reason==='departure')n.z=3
    if(reason==='recycled id')people=[{...n}]
    if(reason==='wall')blocked=true
   }
   g.step(1/60,p,people,{punch:k===0||k===50,guard:k>=40&&k<=49})
   if(k===51)assert.ok(g.playerPose.contact?.counterAim)
   if(k>=52){assert.equal(g.playerPose?.contact?.counterAim,undefined);assert.equal(g.impactFrame,false)}
  }
 })
}
