import {test} from 'node:test'
import assert from 'node:assert/strict'
import {actor} from './height-fixture.mjs'
import {Walker} from '../src/sim/walk.ts'
import {createPerson} from '../src/actors/person.ts'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {createNpcEncounterPose} from '../src/actors/npc-impact.ts'
import {createEncounters} from '../src/life/encounters.ts'
import {strikeProbe} from '../src/actors/strike-probe.ts'

// Recorded input ticks, not baked bones. One resident walks west at 1.56 m/s.
// The player releases the joystick before the punch and coasts to a stop.
const chromium={first:[0,0,9],next:11,walk:40,release:118,punch:120}
const webkit={first:[0,9,14,15],next:15,walk:27,release:109,punch:109}
const id=1181122989,dt=1/60
function opening(route,height=1.79,variant=5){
 const scene={sight:()=>Infinity,move:(_,v)=>v}
 const player=new Walker(scene,24,-10.56)
 player.place(24,-10.56,.105)
 const other={id,x:30.5375,y:.105,z:-9.69,yaw:-Math.PI/2,visible:true,variant}
 const g=createEncounters({physics:scene})
 const h=actor(height).rig,b=createPerson({variant,lod:'high'})
 const swing=createEncounterPose(h),react=createNpcEncounterPose(b)
 const last=route.punch+10
 const ages=[...route.first,...Array.from({length:last-route.next+1},(_,i)=>route.next+i)]
 let step=0
 try{
  for(const k of ages){
   const elapsed=(k-step)*dt
   while(step<k){
    step++
    player.step({forward:step>=route.walk&&step<route.release?1:0,yaw:Math.PI/2},dt)
    other.x=30.5375-1.56*step*dt
    const yaw=Math.atan2(other.x-player.x,other.z-player.z)
    g.step(dt,player,[other],{yaw,punch:step===route.punch})
    assert.equal(g.impactFrame,step===last)
   }
   h.root.position.set(player.x,player.y,player.z);h.root.rotation.y=player.yaw
   h.pose({speed:player.speed,action:player.action,time:k*dt})
   h.root.rotation.y=g.turns.hero??player.yaw
   swing.apply(elapsed,g.playerPose)
   b.root.position.set(other.x,other.y,other.z)
   b.root.rotation.y=g.turns.other(other)??other.yaw
   b.pose({time:k*dt+id%223*.042,speed:k?1.56:0,action:k?'walk':'idle'})
   const reaction=g.npcPose(id)
   if(reaction)react.apply(elapsed,reaction)
  }
  h.root.updateMatrixWorld(true);b.root.updateMatrixWorld(true)
  const hit=strikeProbe(h,b,g.playerPose,g.npcPose(id))
  assert.equal(g.hud.targetHp,46)
  assert.equal(g.hud.impact.chain,1)
  assert.equal(g.hud.impact.id,id)
  assert.equal(hit.hand,'RightHand')
  assert.equal(hit.stagePhase,0)
  assert.equal(hit.fold,false)
  assert.equal(hit.bodyHook,false)
  return {gap:hit.surface.gap??Infinity,knuckle:hit.knuckle,head:hit.head,phase:b.motion.phase,yaw:hit.heroYaw,
   otherYaw:hit.otherYaw,playerX:player.x,otherX:other.x}
 }finally{b.dispose();h.dispose()}
}

for(const [name,route,phase,yaw,head] of [
 ['Chromium',chromium,.7109426852,.329489007,[27.3040301,1.4951096,-9.7594539]],
 ['WebKit',webkit,.4861755393,.465332011,[27.5188987,1.4528453,-9.7896411]]
])test(name+' opening jab contacts the walking resident without a longer reach',t=>{
 const q=opening(route)
 const reach=(q.knuckle[0]-q.playerX)*Math.sin(q.yaw)+(q.knuckle[2]+10.56)*Math.cos(q.yaw)
 const depth=Math.hypot(q.otherX-q.playerX,.87)-reach
 t.diagnostic(JSON.stringify({...q,depth}))
 assert.ok(Math.abs(q.phase-phase)<.00001)
 assert.ok(Math.abs(q.yaw-yaw)<.00001&&Math.abs(q.yaw-q.otherYaw-Math.PI)<.00001)
 assert.ok(Math.hypot(...head.map((v,i)=>q.head[i]-v))<.0001)
 assert.ok(Math.abs(depth-.124)<.00005)
 assert.ok(q.gap<.004,'opening gap '+q.gap+' m')
})

test('a moving target stays in contact across near rigs and different walking phases',t=>{
 let worst=0,count=0
 for(const route of [chromium,webkit,{first:[0,9,14],next:15,walk:69,release:134,punch:135}]){
  for(const height of [1.55,1.79,1.98])for(let v=0;v<8;v++){
   const {gap}=opening(route,height,v)
   worst=Math.max(worst,gap);count++
  }
 }
 t.diagnostic(JSON.stringify({worst,count}))
 assert.equal(count,72)
 assert.ok(worst<.012,'largest moving gap '+worst+' m')
})
