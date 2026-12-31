import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,PerspectiveCamera,Vector3} from 'three'
import {createPerson} from '../src/actors/person.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {StreetPlay} from '../src/life/street-play.ts'
import {DriverEscape,driverExitPoint} from '../src/life/driver-escape.ts'
import {Walker} from '../src/sim/walk.ts'
import {Physics} from '../src/sim/physics.ts'
import {setup} from './hail-world.mjs'

const dt=1/60
const empty=()=>({roads:[],paths:[],buildings:[],water:[],parks:[],land:[],coast:[],stops:[],lights:[],crossings:[]})
const camera=(x,y,z,tx,ty,tz)=>{
  const c=new PerspectiveCamera(63,1.6,.05,360)
  c.position.set(x,y,z);c.lookAt(tx,ty,tz);c.updateMatrixWorld()
  return c
}
function controller(t,life,player,physics,scene){
  const hero=createPerson({hero:true})
  const play=new StreetPlay(physics,player,life,hero,scene,()=>false,()=>{})
  const pending=new Set(),keys={yaw:0,pitch:.08,down:()=>false,take:k=>pending.delete(k),reset:()=>pending.clear()}
  t.after(()=>{play.dispose();hero.dispose()})
  const act=(...codes)=>{for(const k of codes)pending.add(k);play.input(keys);play.advance(dt)}
  return {act,play,keys}
}
function waitingCar(t){
  const w=setup(),{player:p,life,physics}=w
  let i=0
  while(p.x<31.65&&i++<420)w.walk(Math.PI/2,1)
  while(p.z< -4.21&&i++<610)w.walk(0,1)
  while(i++<60*19){w.walk();if(i>=60*13&&life.canHail(p,physics))break}
  const hail=life.hail(p,physics)
  assert.equal(hail?.kind,'car')
  const car=life.traffic.cars.find(c=>c.id===hail.id)
  while(life.hailing?.phase==='braking'&&i++<60*29)w.walk()
  assert.ok(life.pullRoute(p,physics))
  const c=camera(car.x+4.5,car.y+3.8,car.z+5.6,car.x,car.y+.65,car.z)
  life.draw(c,i*dt,0)
  const model=life.root.children.find(n=>n.userData.role==='traffic-vehicle'&&n.userData.id===car.id)
  const actor=model.getObjectByName('driver-seat').children.find(n=>n.userData.role==='driver')
  t.after(w.close)
  return {...w,car,actor,c}
}

test('a real Roma release keeps one interactive body, culls off camera and cannot disappear in a long camera shot',t=>{
  const f=waitingCar(t),{life,player:p,car,physics,actor,c}=f
  assert.equal(life.beginPull(p,physics),true)
  let taken
  for(let i=0;i<500&&!taken;i++){f.walk();taken=life.stepPull(dt,p,physics)}
  assert.ok(taken);t.after(()=>taken.model.dispose())
  const [e]=life.formerDrivers
  assert.equal(e.person.root,actor)
  assert.equal(e.person.root.userData.id,car.id)
  assert.equal(life.doorFree(e.x,e.y,e.z,taken.motor),false,'driver is missing from the door query')
  assert.equal(life.doorFree(e.x,e.y+4,e.z,taken.motor),true)
  assert.ok(life.residentModel(e.id)?.root===actor)
  const {act,play,keys}=controller(t,life,p,physics,f.scene)
  keys.yaw=Math.atan2(e.x-p.x,e.z-p.z)
  act()
  act('KeyG')
  for(let j=0;j<19;j++){f.walk();act()}
  assert.equal(play.state().impact?.kind,'kick')
  assert.equal(play.state().impact.id,e.id)
  assert.equal(play.target,e)
  assert.equal(play.diagnostics().escaped[0].id,car.id)
  assert.equal(e.distance,0,'a held driver slid through the kick')
  play.cancelActions()
  const body=actor.children[0],skeleton=body.skeleton,high=body.geometry.attributes.position.count
  const original=e.person.pose
  let draws=0
  e.person.pose=(...args)=>{draws++;original(...args)}
  life.draw(c,40,0)
  assert.equal(draws,1)
  const away=camera(e.x,1.1,e.z+10,e.x,.95,e.z+40)
  for(let i=0;i<12;i++){f.walk();life.draw(away,40+(i+1)*dt,0)}
  assert.equal(draws,1,'an off-camera rig still ran locomotion')
  assert.equal(actor.parent,null)
  assert.ok(e.distance>0)
  assert.equal(life.doorFree(e.x,e.y,e.z,taken.motor),false,'turning the camera disabled occupancy')
  const far=camera(e.x,1.1,e.z+50,e.x,.95,e.z)
  for(let i=0;i<60;i++)life.draw(far,41+i*dt,0)
  assert.ok(draws<=15&&draws>1,'low LOD pose rate '+draws)
  assert.ok(body.geometry.attributes.position.count<high*.65)
  assert.equal(actor.parent,life.root)
  assert.equal(body.skeleton,skeleton)
  assert.ok(actor.position.distanceTo(e)<.001)
  const observer={x:e.x+111,y:e.y,z:e.z,yaw:0,speed:0}
  for(let i=0;i<100;i++)life.step(dt,observer)
  assert.equal(life.formerDrivers.length,1,'in-view actor retired by distance alone')
  life.draw(c,45,0)
  assert.equal(actor.parent,life.root)
  assert.equal(body.geometry.attributes.position.count,high)
  life.draw(away,46,0)
  for(let i=0;i<120;i++)life.step(dt,observer)
  assert.equal(life.formerDrivers.length,0)
  assert.equal(actor.parent,null)
})

// Independent collision and lifecycle cases use the same hand-off as a
// completed pull, in a level, traffic-free block with no scenery occlusion.
function block(t){
 const world=new Physics(),scene=new Group(),life=new StreetLife(scene,[])
 life.updateDistrict({x:0,z:0,district:empty(),altitude:new Map()})
 const player=new Walker(world,0,-1.1)
 player.place(0,-1.1)
 let id=10_000_000_000
 const add=(x,z,y=0,settled=true)=>{
   const car={kind:'car',x:0,y,z:0,yaw:0}
   const end=driverExitPoint(car)
   car.x=x-end.x;car.z=z-end.z
   const actor=createPerson({variant:1})
   Object.assign(actor.root.userData,{id:++id,variant:1,role:'driver'})
   const e=new DriverEscape(car,actor,world)
   if(settled)e.update(5,[],[])
   // Translate the empty fixture to put the final standing point at x,z.
   car.x+=x-e.x;car.z+=z-e.z;e.x=x;e.z=z
   life.displaced.add(e)
   return e
 }
 t.after(()=>{life.dispose();world.dispose()})
 return {world,life,scene,player,add}
}

test('the previous driver blocks a second real extraction and clears it on another deck',t=>{
 const w=waitingCar(t),{life,physics,car,player:p}=w
 const actor=createPerson({variant:2})
 actor.root.userData.id=10_000_000_123
 const e=new DriverEscape(car,actor,physics)
 life.displaced.add(e)
 assert.equal(life.pullRoute(p,physics),undefined)
 assert.equal(life.beginPull(p,physics),false)
 assert.equal(life.pulling,undefined)
 e.y+=4
 assert.ok(life.beginPull(p,physics))
 e.y-=4
 // A new obstacle after the approach began still blocks the live hand-off.
 for(let i=0;i<450&&life.pulling;i++)life.stepPull(dt,p,physics)
 assert.equal(life.pulling,undefined)
 assert.ok(life.traffic.cars.includes(car))
 assert.equal(life.formerDrivers.length,1)
})

test('capsules and swept motors stop at a driver, leave overlaps and can pass on another deck',t=>{
 const {life,player:p,add}=block(t)
 const e=add(0,0)
 p.place(0,3)
 life.step(dt,p,undefined,{x:0,z:-4})
 assert.ok(p.z<-.62&&p.z>-.72)
 p.place(0,-1.1);life.step(dt,p,undefined,{x:0,z:-.31})
 assert.equal(p.z,-1.1)
 const drive={kind:'car',yaw:Math.PI/2,x:4,y:0,z:0,speed:15,damage:0,distance:11,impact:0,seated:true}
 life.step(dt,p,drive,{x:-7,z:0})
 assert.ok(drive.x< -2.5&&drive.x> -2.7)
 assert.equal(drive.speed,0)
 assert.equal(drive.damage,0)
 drive.speed=8;drive.x=4;e.y=4
 life.step(dt,p,drive,{x:-7,z:0})
 assert.equal(drive.x,4);assert.equal(drive.speed,8)
})

test('one bounded roster retires only quiet off-screen actors and releases skeletons exactly once',t=>{
 const {life,player:p,add}=block(t)
 const pool=life.displaced,disposed=new Map()
 assert.ok(pool.limit>=4&&pool.limit<=12)
 const track=e=>{
   const s=e.person.root.children[0].skeleton,dispose=s.dispose.bind(s)
   disposed.set(e,0)
   s.dispose=()=>{disposed.set(e,disposed.get(e)+1);dispose()}
   return e
 }
 const initial=Array.from({length:pool.limit},(_,i)=>track(add(12+i*1.2,8)))
 const focus=initial[0],active=initial[1],aimed=initial[2]
 life.aimedAt=aimed.id
 life.encounters={holds:id=>id===active.id,hud:{targetId:focus.id}}
 const visible=camera(15,1.8,-9,15,.82,8),away=camera(15,1.8,-9,15,.82,-40)
 life.draw(visible,0,0)
 for(let i=0;i<301;i++)life.step(dt,p)
 assert.equal(pool.canReserve(p),false)
 assert.equal(pool.reserve(p),false)
 assert.equal(life.formerDrivers.length,pool.limit)
 life.draw(away,6,0)
 for(let i=0;i<8;i++)life.step(dt,p)
 assert.equal(pool.reserve(p),false,'a single turn should not erase the prior street')
 for(let i=0;i<108;i++)life.step(dt,p)
 for(let j=0;j<30;j++){
   assert.equal(pool.reserve(p),true)
   const e=track(add(22+j*.41,10))
   assert.equal(life.formerDrivers.length,pool.limit)
   assert.ok(life.formerDrivers.includes(focus)&&life.formerDrivers.includes(active)&&life.formerDrivers.includes(aimed)&&life.formerDrivers.includes(e))
   life.draw(away,10+j*5,0)
   for(let i=0;i<255;i++)life.step(dt,p)
 }
 assert.equal([...disposed.values()].reduce((s,n)=>s+n,0),30)
 life.dispose();life.dispose()
 assert.ok([...disposed.values()].every(n=>n===1))
})

test('KeyF, retaliation and knockdown change the same skinned driver, with planted recovery and no fresh rig',t=>{
 const {world,life,scene,player:p,add}=block(t),e=add(0,0)
 const {play,act}=controller(t,life,p,world,scene)
 const cameraNear=camera(.4,1.4,-4.5,0,.8,0)
 const actor=e.person,mesh=actor.root.children[0],skin=mesh.skeleton
 let tick=0
 function frame(...buttons){
   life.step(dt,p)
   act(...buttons)
   life.draw(cameraNear,++tick*dt,0)
   return play.state()
 }
 const head=()=>actor.joints.head.getWorldPosition(new Vector3()).y
 frame()
 const standing=head()
 assert.ok(standing>1.35)
 assert.equal(play.state().fight,true)
 frame('KeyF')
 for(let i=0;i<11;i++)frame()
 assert.ok(play.state().impact?.kind==='strike'&&play.state().impact.id===e.id)
 assert.equal(play.opponent,e)
 assert.equal(play.diagnostics().other.pose,'hit')
 const anchor={x:e.x,z:e.z}
 let reply=false,down=false,minimum=Infinity
 // A fresh strike every 31 ticks interrupts the 17-tick stun plus 22-tick
 // counter windup. Leave a window for the driver's actual reply to land.
 for(let i=0;i<58;i++){
   const state=frame()
   if(state.hp<state.maxHp)reply=true
 }
 assert.equal(play.state().hp,88)
 for(let i=0;i<500;i++){
   const state=i%31===21&&!down?frame('KeyF'):frame()
   if(state.hp<state.maxHp)reply=true
   if(play.encounters.npcPose(e.id)?.action==='down'){
     down=true;minimum=Math.min(minimum,head())
     assert.equal(e.x,anchor.x);assert.equal(e.z,anchor.z)
   }else if(down)break
 }
 assert.ok(reply,'the original driver never replied')
 assert.ok(down&&minimum<.55,'head never reached the pavement '+minimum)
 for(let i=0;i<25;i++)frame()
 assert.ok(head()>standing-.1)
 assert.equal(life.residentModel(e.id),actor)
 assert.equal(mesh.skeleton,skin)
})

test('assisted throwing makes physical contact with the driver, not an injected HUD impact',t=>{
 const {world,life,scene,player:p,add}=block(t)
 p.place(24,-10.56,0)
 const e=add(p.x+4.15,p.z-.62,p.y)
 const {play,act,keys}=controller(t,life,p,world,scene)
 p.yaw=keys.yaw=Math.PI/2
 act();act('KeyE')
 for(let i=0;i<50;i++)act()
 assert.equal(play.props.held?.kind,'can')
 assert.equal(play.aim?.id,e.id)
 act('KeyE')
 let impact
 for(let i=0;i<90&&!impact;i++){act();impact=play.state().impact}
 assert.equal(impact?.kind,'throw')
 assert.equal(impact?.id,e.id)
 assert.ok(play.encounters.npcPose(e.id)?.action==='hit')
})

test('a door approach cannot step past a former driver on a slow frame',t=>{
 const {life,add}=block(t)
 const e=add(0,0)
 const start={x:-1.3,y:0,z:0}
 assert.equal(life.displaced.blocks(1.3,0,0),false)
 assert.equal(life.displaced.blocks(1.3,0,0,start),true)
 assert.equal(life.displaced.blocks(1.3,0,1.9,{...start,z:1.9}),false)
 e.y=3.5
 assert.equal(life.displaced.blocks(1.3,0,0,start),false)
})
test('with every place taken a car still knocks people down: the one longest on the ground makes room',t=>{
 const {life,player:p,add}=block(t),pool=life.displaced
 for(let i=0;i<pool.limit;i++)add(30+i*1.2,8)
 for(let i=0;i<200;i++)life.step(dt,p)
 assert.equal(pool.reserve(p,true),false,'only just fallen')
 for(let i=0;i<200;i++)life.step(dt,p)
 const first=life.formerDrivers[0];assert.equal(pool.reserve(p),false);assert.equal(pool.reserve(p,true),true);assert.ok(!life.formerDrivers.includes(first))
})
