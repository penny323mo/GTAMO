import assert from 'node:assert/strict'
import test from 'node:test'
import {Group,PerspectiveCamera,Vector3} from 'three'
import {createPerson} from '../src/actors/person.ts'
import {createNpcEncounterPose} from '../src/actors/npc-impact.ts'
import {createEncounters} from '../src/life/encounters.ts'
import {pose} from '../src/life/encounters-pose.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {presentSteps} from '../src/sim/presentation.ts'

// Rua de Roma, the fifth punch interrupts a raised guard. Playing 'down'
// from an idle rig alone misses the outgoing arms' blend entirely.
function exchange(hz,variant){
 const dt=1/60,id=1181122989,life=new StreetLife(new Group(),[])
 const n={id,variant,x:27.1055,y:.105,z:-9.69,yaw:-Math.PI/2,visible:true,
  activity:'walk',speed:0,action:'idle'}
 const p={x:26.749999901046976,y:n.y,z:-10.56,yaw:Math.PI/2,speed:0}
 const game=createEncounters({physics:{sight:()=>100}})
 const camera=new PerspectiveCamera(63,1,.05,100)
 camera.position.set(p.x+2,2,p.z+7);camera.lookAt(n.x,.95,n.z);camera.updateMatrixWorld(true)
 life.traffic={people:[n],cars:[]};life.encounters=game
 let k=-33,backlog=0,prev,steps=0,repaints=0,jump=0,drift=0
 const hits=[],rows=[]
 try{
  while(k<302){
   backlog=presentSteps(backlog+1/hz,dt,()=>{
    k++
    if(k<=10){n.x=27.1055+(10-k)*.026;n.speed=1.56;n.action='walk'}
    else{n.speed=0;n.action='idle'}
    if(k<0)return false
    game.step(dt,p,[n],{yaw:Math.atan2(n.x-p.x,n.z-p.z),punch:k===0||k<120&&k%30===19})
    if(game.impactFrame)hits.push([k,game.hud.impact.chain,game.hud.targetHp])
    return game.impactFrame
   })
   life.draw(camera,(k+122)*dt,.5)
   if(k<130)continue
   const rig=life.residentModel(id),point=key=>rig.joints[key].getWorldPosition(new Vector3())
   const r={k,action:game.npcPose(id)?.action,head:point('head'),hip:point('pelvis'),
    L:point('hand.L'),R:point('hand.R'),feet:[point('foot.L'),point('foot.R')]}
   if(prev)for(const key of ['L','R','head']){
    const d=r[key].distanceTo(prev[key])
    if(k===prev.k)assert.ok(d<1e-7,'a repaint advanced the fall')
    else if(k<=146)jump=Math.max(jump,d/(k-prev.k))
   }
   if(k===prev?.k){repaints++;continue}
   if(k<300)for(const [i,v] of r.feet.entries()){
    drift=Math.max(drift,v.distanceTo((rows[0]??r).feet[i]));steps++
   }
   rows.push(r);prev=r
  }
  assert.deepEqual(hits,[[10,1,46],[40,2,32],[70,3,18],[100,4,4],[130,5,0]])
  assert.equal(game.hud.hp,100)
  const at=t=>rows.find(r=>r.k>=t),start=at(130),lying=at(216),push=at(251),up=at(300)
  assert.equal(start.k,130)
  assert.equal(start.action,'down')
  assert.ok(Math.min(start.L.y,start.R.y)>n.y+1.1)
  assert.ok(at(137).head.distanceTo(start.head)>.22,'impact missing')
  assert.ok(lying.head.y<n.y+.27&&Math.max(lying.L.y,lying.R.y)<n.y+.06)
  assert.ok(push.head.y>lying.head.y+.14&&Math.abs(push.hip.y-lying.hip.y)<.032)
  assert.ok(Math.max(push.L.distanceTo(lying.L),push.R.distanceTo(lying.R))<.006)
  assert.ok(up.head.y>n.y+1.36&&up.action===undefined)
  assert.ok(steps>=160&&drift<.009,'support changed during the fall')
  if(hz===120)assert.ok(repaints>160)
  const rebound=key=>{
   let low=start[key].y,worst=0
   for(const r of rows){
    if(r.k>146)break
    low=Math.min(low,r[key].y)
    worst=Math.max(worst,Math.min(start[key].y,r[key].y)-low)
   }
   return worst
  }
  return {variant,left:rebound('L'),right:rebound('R'),jump,drift}
 }finally{life.dispose()}
}
for(const hz of [30,60,120])test('the fifth impact carries the guard into the fall without a waist-to-chest rebound at '+hz+' Hz',t=>{
 const rows=Array.from({length:8},(_,variant)=>exchange(hz,variant))
 t.diagnostic(JSON.stringify(rows))
 for(const r of rows){
  assert.ok(Math.max(r.left,r.right)<.09,'guard dropped and came back up '+JSON.stringify(r))
  assert.ok(r.jump<.132,'abrupt entry into the fall '+JSON.stringify(r))
 }
})


test('the entry arm pose survives repaints and is released on reset',t=>{
 const rig=createPerson({variant:5}),reaction=createNpcEncounterPose(rig)
 t.after(()=>{reaction.dispose();rig.dispose()})
 const hands=()=>['hand.L','hand.R'].map(k=>rig.joints[k].getWorldPosition(new Vector3()))
 const draw=(i,sample)=>{
  rig.pose({time:i/60,speed:0,action:'idle'})
  reaction.apply(1/60,sample)
  const before=hands()
  reaction.apply(0,sample)
  assert.deepEqual(hands(),before)
  return before
 }
 const down=i=>pose('down',0,i,0,110,60)
 const direct=draw(5,down(5))
 reaction.reset()
 for(let i=0;i<16;i++)draw(i,pose('guard',0,i,0,60,0))
 const start=draw(16,down(0)),during=draw(21,down(5))
 for(const [i,hand] of during.entries())assert.ok(hand.y>start[i].y-.12)
 reaction.reset()
 assert.deepEqual(draw(5,down(5)),direct)
})
