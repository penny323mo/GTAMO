import test from 'node:test'
import assert from 'node:assert/strict'
import {Physics} from '../src/sim/physics.ts'
import {Walker} from '../src/sim/walk.ts'
import {Resident} from '../src/life/traffic.ts'
import {createEncounters} from '../src/life/encounters.ts'

await Physics.init()
const dt=1/60
function person(id,x,z=0,y=0){
 const p=new Resident({id,kind:'walk',x:-10,z,ux:1,uz:0,length:20,min:-1.8,max:1.8,score:0})
 Object.assign(p,{x,y,z,yaw:-Math.PI/2})
 return p
}
function setup(t,walls=[]){
 const physics=new Physics();physics.replace(walls)
 t.after(()=>physics.dispose())
 const player=new Walker(physics,0,0),messages=[]
 const game=createEncounters({physics,notice:line=>messages.push(line)})
 const step=(people,input={},ticks=1)=>{for(let k=0;k<ticks;k++)game.step(dt,player,people,input)}
 return {game,physics,player,messages,step}
}
const wall={x:.54,z:0,width:.028,depth:2.6,base:0,height:3.22,yaw:0}
test('dialogue selects the nearest reachable person, advances once per press, and releases their route when leaving',t=>{
 const {game,physics,player,messages,step}=setup(t,[wall])
 const front=person(2,1.01),back=person(3,-1.32),up=person(4,-.12,0,3.9)
 const hidden=person(5,-.37);hidden.visible=false
 const boarding=person(6,-.44);boarding.activity='board'
 const crowd=[front,up,hidden,boarding,back]
 const origin=[player.x,player.y,player.z,player.yaw,back.x,back.y,back.z,back.yaw]
 assert.equal(game.nearest(player,crowd),back)
 step(crowd,{talk:true})
 assert.equal(game.hud.targetId,3);assert.ok(game.hud.dialogue.length>4)
 assert.equal(game.holds(3),true);assert.equal(game.holds(2),false)
 assert.equal(game.npcPose(3)?.action,'talk');assert.equal(game.playerPose?.action,'talk')
 const first=game.hud.dialogue
 step(crowd,{talk:true},41);assert.equal(game.hud.dialogue,first)
 step(crowd);step(crowd,{talk:true});assert.notEqual(game.hud.dialogue,first)
 assert.deepEqual([player.x,player.y,player.z,player.yaw,back.x,back.y,back.z,back.yaw],origin)
 step(crowd);step(crowd,{talk:true})
 assert.equal(game.hud.dialogue,'');assert.equal(game.holds(3),false)
 step(crowd);step(crowd,{talk:true})
 assert.ok(game.holds(3))
 player.x=-5;step(crowd)
 assert.equal(game.holds(3),false);assert.equal(game.playerPose,undefined)
 assert.equal(game.hud.hostiles,0)
 step(crowd,{talk:true});assert.ok(messages.at(-1)?.length>3)
 player.x=0;physics.replace([]);step(crowd);step(crowd,{talk:true})
 assert.ok(game.holds(2))
 physics.replace([wall]);step(crowd);assert.equal(game.hud.dialogue,'')
})

test('punch and kick use different windows and reach. A held button cannot replay a hit or touch two neighbours',t=>{
 for(const [key,action,wind,live,total,reach,damage] of [
   ['punch','strike',10,5,30,1.22,14],['kick','kick',17,6,43,1.57,22],
 ]){
   const {game,step,player}=setup(t),near=person(11,reach),far=person(12,reach+.035)
   const initial=[near.x,near.z,player.x,player.z]
   for(let i=0;i<total;i++){
     step([far,near],{[key]:true})
     const pose=game.playerPose
     assert.equal(pose?.action,action)
     assert.equal(pose.stage,i<wind?'windup':i<wind+live?'active':'recovery')
     assert.ok(Math.abs(pose.phase-i/total)<1e-6&&pose.stagePhase>=0&&pose.stagePhase<=1)
     assert.equal(pose.windupEnd,wind/total);assert.equal(pose.activeEnd,(wind+live)/total)
     assert.equal(game.hud.targetId,11)
     assert.equal(game.hud.targetHp,i<wind?60:60-damage)
     assert.equal(game.hud.hostiles,i<wind?0:1)
     assert.equal(game.holds(12),false)
     if(i===wind)assert.equal(game.npcPose(11)?.action,'hit')
   }
   step([near,far],{[key]:true})
   assert.notEqual(game.playerPose?.action,action);assert.equal(game.hud.targetHp,60-damage)
   assert.deepEqual([near.x,near.z,player.x,player.z],initial)
 }
})
test('a strike rechecks distance, floor, facing and a newly closed wall at impact instead of following its target',t=>{
 for(const reason of ['wall','range','back','floor','punch-reach','missing']){
   const {game,step,physics}=setup(t),p=person(94,1.08),people=[p]
   step(people,{punch:true})
   if(reason==='wall')physics.replace([wall])
   if(reason==='range')p.x=3.5
   if(reason==='back')p.x=-.94
   if(reason==='floor')p.y=1.44
   if(reason==='punch-reach')p.x=1.57
   if(reason==='missing')people.length=0
   step(people,{},31)
   assert.equal(game.hud.hostiles,0,reason);assert.ok(!game.holds(94))
   assert.ok(!game.hud.targetHp||game.hud.targetHp===60)
   assert.ok(game.hud.hint.length>2)
 }
})

function provoke(step,people){
 step(people,{punch:true});step(people,{},10)
}
function awaitReply(game,step,n,people=[n]){
 for(let i=0;i<90&&game.npcPose(n.id)?.action!=='strike';i++)step(people)
 assert.equal(game.npcPose(n.id)?.action,'strike')
 assert.equal(game.npcPose(n.id).phase,0)
}
test('residents telegraph 22 ticks, attack for six, recover for 22, and check line of sight during the strike',t=>{
 for(const interrupt of ['none','wall','distance']){
   const {game,step,physics,player}=setup(t),n=person(41,1.03)
   step([n],{},240)
   assert.equal(game.hud.hp,100);assert.equal(game.npcPose(41),undefined)
   provoke(step,[n]);assert.equal(game.npcPose(41)?.action,'hit')
   awaitReply(game,step,n)
   for(let i=0;i<50;i++){
     if(i===20&&interrupt==='wall')physics.replace([wall])
     if(i===20&&interrupt==='distance')player.x=-5.7
     if(i)step([n])
     const q=game.npcPose(41)
     if(interrupt==='none'||i<20){
       assert.equal(q?.action,'strike')
       assert.equal(q.stage,i<22?'windup':i<28?'active':'recovery')
       assert.equal(q.windupEnd,.44);assert.equal(q.activeEnd,.56)
       assert.ok(Math.abs(q.phase-i/50)<1e-7)
     }
     assert.equal(game.hud.hp,interrupt==='none'&&i>=22?88:100)
     if(interrupt==='none'&&i===22)assert.equal(game.playerPose?.action,'hit')
   }
   step([n])
   assert.notEqual(game.npcPose(n.id)?.action,'strike')
   if(interrupt!=='none'){assert.equal(game.hud.hostiles,0);assert.equal(game.holds(n.id),false)}
 }
})

test('a facing guard or timed evade creates one counter opening for either punch or counter',t=>{
 for(const defence of ['guard','dodge'])for(const key of ['punch','counter']){
   const {game,step,player}=setup(t),n=person(7,1.12)
   provoke(step,[n]);awaitReply(game,step,n)
   step([n],{},13)
   step([n],{[defence]:true},9)
   assert.equal(game.hud.hp,100);assert.equal(game.hud.canCounter,true)
   assert.equal(game.playerPose.action,defence);assert.equal(game.playerPose.stage,'active')
   assert.ok(game.hud.hint.includes('反擊'))
   step([n],{[key]:true})
   assert.equal(game.playerPose.action,'counter');assert.equal(game.hud.canCounter,false)
   assert.equal(game.playerPose.stage,'windup')
   step([n],{[key]:true},6)
   assert.equal(game.playerPose.stage,'active')
   assert.equal(game.hud.targetHp,16)
   assert.equal(game.npcPose(7).action,'hit')
   step([n],{[key]:true},21);assert.equal(game.hud.targetHp,16)
   assert.deepEqual([player.x,player.z,n.x,n.z],[0,0,1.12,0])
 }
})
test('guarding backwards, a late dodge and an expired counter cannot grant free invulnerability',t=>{
 for(const what of ['behind','late','expired']){
   const {game,player,step}=setup(t),n=person(25,1.05)
   provoke(step,[n]);awaitReply(game,step,n)
   if(what==='behind')player.yaw=-Math.PI/2
   if(what==='late'){step([n],{},21);step([n],{dodge:true})}
   else step([n],{guard:true},22)
   assert.equal(game.hud.hp,what==='expired'?100:88)
   assert.equal(game.hud.canCounter,what==='expired')
   step([n],{},25)
   assert.equal(game.hud.canCounter,false)
   step([n],{counter:true})
   assert.notEqual(game.playerPose?.action,'counter');assert.equal(game.hud.targetHp,46)
 }
})

const impact=(n,kind='crate',impulse=14)=>({id:n.id,item:'street-'+kind,kind,x:n.x-.25,y:n.y+1.12,z:n.z,speed:7.5,impulse})
test('throwable callbacks queue one impact per resident, end a conversation and never damage a stale id through a wall',t=>{
 const {game,step,physics}=setup(t),a=person(20,1.13),b=person(21,1.39,.33),crowd=[a,b]
 step(crowd,{talk:true})
 assert.ok(game.hud.dialogue)
 const send=game.onHit
 send(impact(a));send(impact(a));send(impact(b,'bin',62))
 assert.equal(game.hud.hostiles,0)
 step(crowd)
 assert.equal(game.hud.hostiles,2);assert.equal(game.hud.dialogue,'')
 assert.equal(game.hud.targetId,a.id);assert.equal(game.hud.targetHp,49)
 assert.equal(game.npcPose(a.id).action,'hit');assert.equal(game.npcPose(b.id).action,'hit')
 assert.equal(game.nearest({x:0,y:0,z:0,yaw:Math.PI/2},crowd),undefined)
 step(crowd,{},39);assert.equal(game.hud.hp,88,'one player contact per overlapping active window')
 step([b]);assert.equal(game.holds(a.id),false);assert.equal(game.hud.hostiles,1)
 assert.equal(game.hud.targetHp,32)
 physics.replace([wall]);step(crowd);assert.equal(game.hud.hostiles,0)
 send(impact(a));step(crowd);assert.equal(game.hud.hostiles,0);assert.equal(game.holds(a.id),false)
 physics.replace([]);send({...impact(b),x:14.3});send({...impact(a),impulse:NaN});step(crowd)
 assert.equal(game.hud.hostiles,0)
 send(impact(a));step([]);step(crowd);assert.equal(game.hud.hostiles,0)
})
test('a distant throw plays a short reaction without a remote punch, teleport or lasting route lock',t=>{
 const {game,step}=setup(t),n=person(331,8.32)
 game.onHit(impact(n,'can',4.7));step([n])
 assert.equal(game.npcPose(331)?.action,'hit')
 assert.ok(game.hud.hint.length>4);assert.equal(game.hud.hostiles,0)
 step([n],{},125)
 assert.equal(game.hud.hp,100);assert.equal(game.npcPose(331),undefined)
 assert.deepEqual([n.x,n.z],[8.32,0])
})

test('walking away ends the encounter. Player and resident health recover over time, never immediately on a wall or distance change',t=>{
 const {game,step,player}=setup(t),n=person(43,1.03)
 provoke(step,[n]);awaitReply(game,step,n);step([n],{},22)
 assert.equal(game.hud.hp,88)
 player.x=-5;step([n]);assert.equal(game.hud.hostiles,0)
 assert.equal(game.holds(43),false);assert.equal(game.hud.hp,88)
 step([n],{},45)
 player.x=0;step([n],{talk:true})
 assert.equal(game.hud.targetHp,46)
 player.x=-6;step([n],{},185)
 assert.ok(game.hud.hp>88&&game.hud.hp<100)
 step([n],{},270);assert.equal(game.hud.hp,100)
 player.x=0;step([n],{talk:true})
 assert.equal(game.hud.targetHp,60)
})
test('two sides can stop fighting without blood, forced motion, an endless knockdown or attacking an incapacitated person',t=>{
 const {game,step,player}=setup(t),n=person(40,1.06)
 for(let k=0;k<3;k++){
    step([n],{kick:true});step([n],{},17)
    if(k<2)step([n],{},25)
 }
 assert.equal(game.npcPose(40)?.action,'down');assert.equal(game.hud.hostiles,0)
 assert.equal(game.hud.targetHp,0)
 step([n],{},30);step([n],{punch:true});step([n],{},12)
 assert.equal(game.npcPose(40)?.action,'down');assert.equal(game.hud.hostiles,0)
 step([n],{},148)
 assert.equal(game.holds(40),false);assert.equal(game.playerPose,undefined)
 assert.equal(game.nearest(player,[n]),n)
 assert.deepEqual([player.x,player.z,n.x,n.z],[0,0,1.06,0])
 const b=setup(t),opponent=person(68,1.13)
 provoke(b.step,[opponent])
 let ticks=0
 while(b.game.hud.hp>0&&ticks++<1200)b.step([opponent])
 assert.ok(ticks<1200)
 assert.equal(b.game.hud.hp,0);assert.equal(b.game.playerPose?.action,'down')
 assert.equal(b.game.hud.hostiles,0)
 b.step([opponent],{punch:true},30)
 assert.equal(b.game.playerPose.action,'down')
 b.step([opponent],{},160)
 assert.ok(b.game.hud.hp>0&&b.game.hud.hp<100)
 assert.equal(b.game.playerPose,undefined);assert.equal(b.game.holds(opponent.id),false)
})
test('cancel drains strikes, throw hits and subframe input. Replacing a resident cannot transfer damage across districts',t=>{
 const {game,step,player}=setup(t),n=person(14,.98),replacement=person(14,1.02)
 step([n],{punch:true});step([replacement],{},36)
 assert.equal(game.hud.hostiles,0)
 game.step(1/120,player,[n],{kick:true});game.onHit(impact(n));game.cancel()
 step([n],{kick:true},42)
 assert.equal(game.hud.hostiles,0);assert.equal(game.playerPose,undefined)
 step([n]);provoke(step,[n]);awaitReply(game,step,n);step([n],{},22)
 assert.equal(game.hud.hp,88)
 game.cancel();game.cancel()
 assert.deepEqual([game.hud.hp,game.hud.hostiles,game.hud.hint,game.hud.dialogue],[88,0,'',''])
 assert.equal(game.holds(n.id),false);assert.equal(game.playerPose,undefined)
 game.reset();assert.equal(game.hud.hp,100);assert.equal(game.hud.targetId,undefined)
})

test('30, 60 and 120 Hz input sample the same real-time pose, contact, counter and health history',t=>{
 const run=hz=>{
   const {game,player}=setup(t),n=person(103,1.22),history=[]
   const frames=hz/30
   for(let i=0;i<3*hz;i++){
     const slice=Math.floor(i/frames)
     game.step(1/hz,player,[n],{punch:slice<3||slice>=27&&slice<30,guard:slice>=18&&slice<27})
     if((i+1)%frames===0)history.push({hud:{...game.hud},player:game.playerPose,resident:game.npcPose(n.id)})
   }
   assert.ok(history.some(frame=>frame.hud.canCounter))
   assert.ok(history.some(frame=>frame.player?.action==='counter'&&frame.hud.targetHp===16))
   return history
 }
 const base=run(60)
 assert.deepEqual(run(30),base);assert.deepEqual(run(120),base)
})
test('invalid or paused time does not execute commands and guard must release after cancellation',t=>{
 const {game,step,player}=setup(t),n=person(8,1)
 for(const dt of [0,-.1,NaN,Infinity])game.step(dt,player,[n],{punch:true})
 step([n]);assert.equal(game.playerPose,undefined)
 step([n],{guard:true},9);assert.equal(game.playerPose.action,'guard')
 game.cancel();step([n],{guard:true},9);assert.equal(game.playerPose,undefined)
 step([n]);step([n],{guard:true});assert.equal(game.playerPose.action,'guard')
})
test('two simultaneous attackers offer the closest defended attacker for counter, independent of roster order',t=>{
 for(const reverse of [false,true]){
   const {game,step}=setup(t),near=person(12,.95,-.34),far=person(17,1.31,.52)
   const people=reverse?[near,far]:[far,near]
   for(const p of people)game.onHit(impact(p))
   step(people,{guard:true},40)
   assert.equal(game.hud.hp,100);assert.equal(game.hud.canCounter,true)
   step(people,{punch:true})
   assert.equal(game.playerPose.action,'counter');assert.equal(game.hud.targetId,near.id)
   step(people,{},6)
   assert.equal(game.hud.targetHp,19)
   assert.equal(game.npcPose(far.id).action,'strike')
 }
})
test('a closing wall also removes the HUD target, and a displaced attacker cannot pass a counter opening to another resident',t=>{
 const {game,step,physics}=setup(t),first=person(155,1.08),next=person(155,1.13)
 step([first],{kick:true});assert.equal(game.hud.targetId,first.id)
 physics.replace([wall]);step([first])
 assert.equal(game.hud.targetId,undefined);assert.equal(game.hud.targetHp,undefined)
 physics.replace([]);game.cancel();step([first])
 provoke(step,[first]);awaitReply(game,step,first)
 step([first],{guard:true},22);assert.equal(game.hud.canCounter,true)
 game.onHit(impact(next));step([next],{counter:true})
 assert.notEqual(game.playerPose?.action,'counter');assert.equal(game.hud.canCounter,false)
 assert.equal(game.hud.targetHp,49)
})
test('walking out of retaliation range releases the route even before the immediate distance cutoff',t=>{
 const {game,step,player}=setup(t),n=person(222,1.06)
 provoke(step,[n]);awaitReply(game,step,n)
 player.x=-1.1;step([n],{},95);assert.equal(game.hud.hostiles,1)
 step([n]);assert.equal(game.hud.hostiles,0)
 assert.equal(game.holds(n.id),false);assert.equal(game.hud.hp,100)
})

for(const edge of ['punch','counter'])for(const delay of [20,21]){
 test('the last visible counter beat accepts '+edge+' and expires on the next tick: '+delay,t=>{
   const {game,step}=setup(t),n=person(25,1.05)
   provoke(step,[n]);awaitReply(game,step,n)
   step([n],{guard:true},22)
   assert.equal(game.hud.canCounter,true)
   step([n],{},delay)
   assert.equal(game.hud.canCounter,delay===20)
   step([n],{[edge]:true})
   assert.equal(game.playerPose?.action==='counter',delay===20)
   assert.equal(game.hud.canCounter,false)
 })
}
test('a meal brings strength back quickly, and for a while blows land harder and hurt less',t=>{
 const blow=meal=>{const {game,step}=setup(t),n=person(43,1.03);if(meal)game.feed(meal);step([n],{punch:true});step([n],{},17);const given=60-game.hud.targetHp
  for(let i=0;i<400&&game.hud.hp===100;i++)step([n]);return [given,100-game.hud.hp]}
 const [given,taken]=blow(),[more,less]=blow({heals:0,power:1.3,armour:.5,ticks:3600})
 assert.ok(given>0&&more>given,given+' '+more);assert.ok(taken>0&&less<taken,taken+' '+less)
 const {game,step}=setup(t);game.hud.hp=40;game.feed({heals:30,ticks:120});step([],{},90)
 assert.ok(game.hud.hp>=70&&game.hud.hp<75,String(game.hud.hp));assert.equal(game.hud.full,1);step([],{},60);assert.equal(game.hud.full,0)
})
