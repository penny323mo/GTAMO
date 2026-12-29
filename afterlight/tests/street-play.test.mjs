import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {Walker} from '../src/sim/walk.ts'
import {Physics} from '../src/sim/physics.ts'
import {StreetPlay} from '../src/life/street-play.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {StreetFleet} from '../src/life/player-fleet.ts'
import {createParked} from '../src/roma/parked.ts'
import {createPerson} from '../src/actors/index.ts'

await Physics.init()
function fixture(t){
 const world=new Physics(),player=new Walker(world,24,-10.56)
 const scene=new Group(),hero=createPerson({variant:0}),parked=createParked([{x:0,z:0,yaw:0,kind:'car',seed:441}])
 const life=new StreetLife(scene,[]),notices=[],msgs=x=>notices.push(x)
 const play=new StreetPlay(world,player,life,hero,scene,()=>false,msgs)
 const sync=()=>world.replace(parked.colliders)
 sync()
 play.fleet=new StreetFleet(world,player,hero.root,scene,[],parked,sync)
 scene.add(hero.root,parked)
 const people=[]
 let drive
 const held=new Set(),pressed=new Set()
 const keys={yaw:Math.PI/2,pitch:.085,down:(...codes)=>codes.some(c=>held.has(c)),
  take:key=>pressed.delete(key),reset:()=>{held.clear();pressed.clear()}}
 const tick=(count=1,...tap)=>{
   for(const k of tap)pressed.add(k)
   for(let i=0;i<count;i++){
    drive=play.input(keys,drive)
    play.advance(1/60,drive,people)
   }
 }
 t.after(()=>{play.dispose();hero.dispose();parked.dispose();world.dispose()})
 return {play,world,scene,life,tick,people,keys,player,notices,held,get drive(){return drive}}
}
test('a free hand tap turns towards a visible resident without a talk prompt and releases framing after a cancel',t=>{
 const f=fixture(t),p=f.player
 p.yaw=f.keys.yaw=0
 const n={id:804,x:p.x+1.06,y:p.y,z:p.z+.54,yaw:-1,visible:true,activity:'walk',speed:0}
 f.people.push(n)
 f.tick();f.tick(1,'KeyF')
 assert.equal(f.play.opponent,n)
 f.tick(10)
 assert.equal(f.play.state().targetHp,46)
 assert.equal(f.play.state().impact?.kind,'strike')
 f.play.cancelActions()
 assert.equal(f.play.opponent,undefined)
 n.z=p.z-.46
 f.tick(12,'KeyG');f.tick(7)
 assert.equal(f.play.state().hostiles,0)
 assert.equal(f.play.state().impact,undefined)
})
test('the same assisted aim drives HUD and live prop contact, and never selects behind the camera',t=>{
 const f=fixture(t),p=f.player
 p.yaw=f.keys.yaw=Math.PI/2
 const n={id:806,x:p.x+4.15,y:p.y,z:p.z-.62,yaw:0,visible:true,activity:'walk',speed:0}
 f.people.push(n)
 f.tick(1,'KeyE');f.tick(50)
 assert.equal(f.play.props.held?.kind,'can')
 assert.equal(f.play.aim?.id,n.id)
 f.keys.yaw+=Math.PI;f.tick();assert.equal(f.play.aim,undefined)
 f.keys.yaw-=Math.PI;f.tick(1,'KeyE')
 const contacts=[]
 for(let i=0;i<70;i++){
  f.tick()
  if(f.play.state().impact?.kind==='throw')contacts.push(f.play.state().targetId)
 }
 assert.ok(contacts.length>0)
 assert.deepEqual([...new Set(contacts)],[n.id])
 assert.equal(f.play.state().thrown,1)
})

test('a low rail screening the nearest can leaves a reachable bin selectable and collectible',t=>{
 const f=fixture(t),p=f.player
 p.place(24.7,-9.9,.105)
 p.yaw=f.keys.yaw=0
 f.world.replace([{x:24.5,z:-9.42,width:.18,depth:.025,height:.28,yaw:0}])
 assert.equal(f.play.props.nearest(p)?.id,'N-can-24.48')
 assert.equal(f.play.props.reachable(p)?.id,'N-bin-25.54')
 assert.equal(f.play.state().near,'N-bin-25.54')
 f.tick(1,'KeyE')
 assert.equal(f.play.props.held?.id,'N-bin-25.54')
 f.play.cancelActions()
 assert.equal(f.play.props.held,undefined)
 f.world.replace([])
 assert.equal(f.play.state().near,'N-can-24.48')
})

test('touch controls change with the grip, throw and cancellation on the same step',t=>{
 const {play,tick}=fixture(t)
 assert.equal(play.handMode,'free')
 tick(1,'KeyE')
 assert.equal(play.handMode,'carry')
 tick(1,'KeyH')
 assert.equal(play.handMode,'free')
 tick(1,'KeyE')
 play.cancelActions()
 assert.equal(play.handMode,'free')
 tick(1,'KeyE');tick(1,'KeyE')
 assert.equal(play.handMode,'throw')
 play.cancelActions()
 assert.equal(play.handMode,'free')
 tick(1,'KeyE');tick(1,'KeyE')
 assert.equal(play.handMode,'throw')
 tick(23)
 assert.equal(play.handMode,'recovery')
 assert.equal(play.state().pose,'throw')
 tick(45)
 assert.equal(play.handMode,'free')
 assert.equal(play.state().thrown,1)
})
test('fixed-step throw, recovery, drop and travel never duplicate a carried prop',t=>{
 const {play,tick,player}=fixture(t)
 assert.equal(play.state().near,'N-can-24.48')
 tick(1,'KeyE')
 assert.equal(play.props.held.id,'N-can-24.48')
 tick(1,'KeyE')
 tick(22)
 assert.ok(play.props.held)
 assert.equal(play.state().thrown,0)
 tick()
 assert.equal(play.props.held,undefined)
 assert.equal(play.state().thrown,1)
 tick(5,'KeyE')
 tick(32)
 assert.equal(play.state().thrown,1)
 assert.equal(play.state().pose,null)
 const bin=play.props.items.find(o=>o.id==='N-bin-25.54')
 player.place(bin.position.x,bin.position.z-.77)
 tick(1,'KeyE')
 assert.equal(play.props.held,bin)
 tick(1,'KeyH')
 assert.equal(play.props.held,undefined)
 tick(90)
 tick(1,'KeyE')
 assert.ok(play.props.held)
 play.leave()
 assert.equal(play.props.held,undefined)
 assert.equal(play.state().pose,null)
})
test('enter locks out stale movement and attacks, only a stopped motor exits',t=>{
 const f=fixture(t)
 f.player.place(-1.51,.16)
 f.held.add('ShiftLeft')
 f.tick(1,'KeyE','KeyF','Space')
 assert.equal(f.drive?.kind,'car')
 assert.equal(f.held.size,0)
 assert.equal(f.play.state(f.drive).pose,null)
 f.drive.speed=3
 f.tick(1,'KeyE')
 assert.ok(f.drive.seated&&f.notices.length)
 f.drive.speed=0
 f.tick(1,'KeyE')
 assert.equal(f.drive,undefined)
 assert.equal(f.play.state().prompt,'上車')
 f.tick(1,'KeyE')
 assert.equal(f.drive.kind,'car')
 f.play.leave(f.drive)
 assert.ok(!f.drive.seated&&!f.play.fleet.curb)
})
test('exit is only offered after decelerating in either direction',t=>{
 const f=fixture(t)
 f.player.place(-1.51,.16)
 f.tick(1,'KeyE')
 for(const v of [8,-3.25,-1.001,1.001]){
   f.drive.speed=v
   assert.equal(f.play.state(f.drive).action,'none')
   assert.equal(f.play.state(f.drive).prompt,'')
   f.tick(1,'KeyE')
   assert.ok(f.drive.seated)
 }
 for(const v of [-1,0,.75,1]){
   f.drive.speed=v
   assert.equal(f.play.state(f.drive).action,'exit')
   assert.equal(f.play.state(f.drive).prompt,'落車')
 }
})
test('conversation is stable, attack, guard and counter use a real resident with a pose',t=>{
 const f=fixture(t)
 f.player.place(11,-7)
 f.people.push({id:5,variant:2,x:12.05,y:0,z:-7,yaw:-Math.PI/2,visible:true,activity:'walk'})
 f.tick()
 f.tick(2,'KeyE')
 const first=f.play.encounters.hud.dialogue
 assert.ok(first)
 assert.ok(f.life.encounters.holds(5))
 assert.equal(f.play.state().pose,'talk')
 f.tick(2,'KeyE')
 assert.notEqual(f.play.encounters.hud.dialogue,first)
 f.tick(12,'KeyF')
 assert.equal(f.play.encounters.hud.hostiles,1)
 assert.equal(f.play.encounters.hud.targetHp,46)
 f.held.add('KeyQ')
 let waited=0
 while(!f.play.encounters.hud.canCounter&&++waited<132)f.tick()
 assert.ok(f.play.encounters.hud.canCounter)
 f.tick(10,'KeyF')
 assert.equal(f.play.encounters.hud.targetHp,16)
 assert.equal(f.play.state().pose,'counter')
 f.play.leave()
 assert.equal(f.play.encounters.hud.hostiles,0)
 assert.equal(f.life.encounters.holds(5),false)
})

test('a nearby conversation partner moving sideways remains in front during a block and counter',t=>{
 const f=fixture(t)
 f.player.place(26.897,-10.56,.105)
 const n={id:1181122989,variant:2,x:27.625,y:.105,z:-9.69,yaw:-Math.PI/2,visible:true,activity:'walk'}
 f.people.push(n)
 f.tick();f.tick(2,'KeyE')
 assert.equal(f.play.state().pose,'talk')
 f.tick(1,'KeyF')
 n.x=27.3655
 f.tick(12)
 assert.equal(f.play.encounters.hud.targetHp,46)
 f.held.add('KeyQ')
 let waited=0
 while(!f.play.encounters.hud.canCounter&&++waited<110)f.tick()
 assert.ok(f.play.encounters.hud.canCounter)
 assert.equal(f.play.encounters.hud.hp,100)
 f.tick(10,'KeyF')
 assert.equal(f.play.encounters.hud.targetHp,16)
 assert.equal(f.keys.yaw,Math.PI/2)
})

function crossingFighter(f){
 const p=f.player
 p.x=27.19;p.z=-10.56;p.yaw=f.keys.yaw=Math.PI/2
 const n={id:1181122989,x:27.5735,y:p.y,z:-9.69,yaw:-Math.PI/2,visible:true,activity:'walk',speed:1.56}
 f.people.push(n);f.tick()
 // StreetLife moves the resident once before the first windup frame.
 n.x-=n.speed/60
 return n
}

for(const delay of [16,23,29])test('a buffered side combo keeps the actual first contact bearing at recovery '+delay,t=>{
 const f=fixture(t),n=crossingFighter(f)
 f.tick(1,'KeyF')
 for(let i=0;i<10;i++){n.x-=1.56/60;f.tick()}
 n.speed=0
 for(let hit=1;hit<=5;hit++){
  const {targetHp,impact}=f.play.state(),pose=f.play.encounters.playerPose
  assert.equal(impact?.chain,hit)
  assert.equal(targetHp,Math.max(0,60-14*hit))
  assert.equal(!!pose.offhand,hit%2===0)
  assert.equal(!!pose.bodyHook,hit===3)
  assert.equal(f.keys.yaw,Math.PI/2)
  if(hit===5)break
  f.tick(delay-11);f.tick(1,'KeyF');f.tick(40-delay)
 }
 assert.ok(f.play.state().impact.down)
})

for(const mode of ['first','turn','range','wall'])test('a side follow-up cannot manufacture a contact after '+mode,t=>{
 const f=fixture(t),n=crossingFighter(f)
 if(mode==='first'){
  n.x=27.2875;f.tick(1,'KeyF');f.tick(12)
  assert.equal(f.play.state().impact,undefined);return
 }
 f.tick(1,'KeyF')
 for(let i=0;i<10;i++){n.x-=1.56/60;f.tick()}
 assert.equal(f.play.state().impact.chain,1)
 f.tick(9);f.tick(1,'KeyF')
 if(mode==='turn')f.keys.yaw=Math.PI
 if(mode==='range')n.z+=2
 if(mode==='wall')f.world.replace([{x:27.25,z:-10.1,width:3,depth:.16,y:0,height:3,yaw:0}])
 f.tick(20)
 assert.ok((f.play.state().impact?.chain??0)<2)
 assert.notEqual(f.play.state().targetHp,32)
})

for(const mode of ['nearer','slot reused','departed'])test('a side-facing follow-up stays with its actual opponent, '+mode,t=>{
 const f=fixture(t),n=crossingFighter(f)
 f.tick(1,'KeyF')
 for(let i=0;i<10;i++){n.x-=1.56/60;f.tick()}
 assert.equal(f.play.state().impact.id,n.id)
 f.tick(9);f.tick(1,'KeyF')
 const passer={...n,id:mode==='slot reused'?n.id:555,x:27.2,z:-9.84}
 f.people.push(passer)
 if(mode!=='nearer')f.people.shift()
 f.tick(20)
 const hit=f.play.state().impact
 if(mode==='nearer'){
   assert.equal(hit?.id,n.id)
   assert.equal(hit?.chain,2)
   assert.equal(f.play.state().targetHp,32)
 }else{
   assert.ok(!hit||hit.chain===1&&hit.id===n.id)
   assert.equal(f.play.encounters.holds(passer.id),false)
 }
})

for(const action of ['kick','dodge','guard'])test('a strike leaving recovery cannot swivel a '+action+' at a side target',t=>{
 const f=fixture(t),n=crossingFighter(f)
 f.tick(1,'KeyF')
 for(let i=0;i<10;i++){n.x-=1.56/60;f.tick()}
 assert.equal(f.play.state().impact.id,n.id)
 assert.equal(f.play.state().targetHp,46)
 if(action==='kick'){
   f.tick(9);f.tick(1,'KeyG');f.tick(10)
 }else{
   f.tick(19)
   if(action==='guard')f.held.add('KeyQ')
   f.tick(1,...(action==='dodge'?['KeyC']:[]))
 }
 const pose=f.play.encounters.playerPose
 assert.equal(pose?.action,action)
 if(action==='kick'){
   f.tick(18)
   assert.equal(f.play.state().targetHp,46)
   assert.notEqual(f.play.state().impact?.kind,'kick')
 }
 assert.equal(pose.yaw,f.keys.yaw)
 assert.equal(f.keys.yaw,Math.PI/2)
})

// A second F edge may coincide with contact. It must not advance the pose,
// steer the camera or grant aim assist before the original recovery window.
function sideContact(f,delay){
 const n=crossingFighter(f)
 f.tick(1,'KeyF')
 for(let i=1;i<=delay;i++){
  if(i<=10)n.x-=n.speed/60
  f.tick(1,...(i===delay?['KeyF']:[]))
 }
 n.speed=0
 const duel=f.play.encounters
 assert.equal(duel.hud.impact?.id,n.id)
 assert.equal(duel.hud.impact?.chain,1)
 assert.equal(duel.hud.targetHp,46)
 assert.equal(duel.playerPose?.stage,'active')
 assert.equal(duel.recoveryBearing(n),undefined)
 return n
}

for(const delay of [10,11,14])test('a side punch tapped at contact tick '+delay+' keeps all five impacts on time',t=>{
 const f=fixture(t),n=sideContact(f,delay),duel=f.play.encounters
 for(let tick=delay+1;tick<=130;tick++){
  const age=tick%30
  f.tick(1,...(age===delay&&tick<120?['KeyF']:[]))
  const pose=duel.playerPose
  assert.equal(f.keys.yaw,Math.PI/2)
  assert.equal(duel.impactFrame,age===10,'contact at tick '+tick)
  if(age<15)assert.equal(duel.recoveryBearing(n),undefined)
  else{
   assert.ok(Number.isFinite(pose?.contact?.yaw))
   assert.equal(duel.recoveryBearing(n),pose.contact.yaw)
  }
  if(age!==10)continue
  const hit=1+Math.floor(tick/30)
  assert.equal(duel.hud.impact?.id,n.id)
  assert.equal(duel.hud.impact?.chain,hit)
  assert.equal(duel.hud.targetHp,Math.max(0,60-hit*14))
  assert.equal(!!pose.offhand,hit%2===0)
  assert.equal(!!pose.bodyHook,hit===3)
 }
 assert.equal(duel.hud.impact?.down,true)
})

for(const mode of ['turn','wall','range','departed','slot reused'])test('an active side punch cannot follow through after '+mode,t=>{
 const f=fixture(t),n=sideContact(f,11)
 if(mode==='turn')f.keys.yaw=Math.PI
 if(mode==='wall')f.world.replace([{x:27.25,z:-10.1,width:3,depth:.16,y:0,height:3,yaw:0}])
 if(mode==='range')n.z+=2
 if(mode==='departed'||mode==='slot reused'){
  f.people.splice(0,1,{...n,id:mode==='departed'?555:n.id,x:f.player.x+1,z:f.player.z})
 }
 const yaw=f.keys.yaw
 for(let tick=12;tick<=45;tick++){
  f.tick()
  assert.equal(f.play.encounters.impactFrame,false)
  assert.equal(f.keys.yaw,yaw)
 }
 assert.notEqual(f.play.encounters.hud.targetHp,32)
 if(f.people[0]!==n)assert.equal(f.play.encounters.holds(f.people[0].id),false)
})

for(const action of ['guard','kick','dodge'])test('a later '+action+' supersedes an active side tap without adopting its aim',t=>{
 const f=fixture(t)
 sideContact(f,11)
 f.tick(7)
 if(action==='guard')f.held.add('KeyQ')
 f.tick(11,...(action==='kick'?['KeyG']:[]))
 f.tick(1,...(action==='dodge'?['KeyC']:[]))
 const pose=f.play.encounters.playerPose
 assert.equal(pose?.action,action)
 assert.equal(pose.yaw,Math.PI/2)
 assert.equal(f.keys.yaw,Math.PI/2)
 f.tick(17)
 assert.equal(f.play.encounters.hud.impact?.chain,1)
 f.tick()
 assert.equal(f.play.encounters.hud.impact,undefined)
 assert.equal(f.play.encounters.hud.targetHp,46)
})
