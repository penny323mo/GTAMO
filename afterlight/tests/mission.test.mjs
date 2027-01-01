import test from 'node:test'
import assert from 'node:assert/strict'
import {Mission,stages,lastBoat,failures} from '../src/life/mission.ts'
import {Police} from '../src/life/police.ts'
import {Patrol} from '../src/life/patrol.ts'
import {Actor} from '../src/life/actor.ts'
import {Getaway} from '../src/life/getaway.ts'
import {Traffic,Resident} from '../src/life/traffic.ts'
import {createEncounters} from '../src/life/encounters.ts'

const calm={x:0,z:0,driving:false,met:false,rivals:3,bag:false,stars:0,busted:false,beaten:false}
/** The facts that complete each kind of stage. */
const deeds={meet:{met:true},ride:{driving:true},fight:{rivals:0},stop:{stopped:true},pickup:{bag:true},swap:{driving:true,swapped:true}}
function finish(m){
  const s=m.stage
  if(s.goal==='lose'){m.step(1,{...calm,stars:2});return m.step(1,calm)}
  return m.step(1,{...calm,...s.at,...deeds[s.goal]})
}
test('the mission runs from the first word to a paid result',()=>{
  const m=new Mission(),order=[]
  assert.equal(m.step(1,calm),undefined)
  assert.equal(m.seconds,0,'the clock waits for the job to be taken')
  while(m.status!=='passed'){const s=finish(m);assert.ok(s,'stage '+m.stage.id);order.push(s.id)}
  assert.deepEqual(order,stages.map(s=>s.id))
  assert.ok(m.outcome.passed&&m.outcome.pay>=200&&m.outcome.grade==='S')
})
test('arrest, a knockout and the clock each fail it, and a retry keeps the stage',()=>{
  for(const [fact,why] of [['busted','busted'],['beaten','beaten']]){
    const m=new Mission();finish(m);finish(m)
    m.step(1,{...calm,[fact]:true})
    assert.equal(m.status,'failed');assert.equal(m.failure,why);assert.ok(failures[why])
    const at=m.index;m.retry()
    assert.equal(m.index,at);assert.equal(m.status,'running');assert.equal(m.outcome.pay,0)
  }
  const m=new Mission();while(m.stage.goal!=='deliver')finish(m)
  for(let i=0;i<=lastBoat;i++)m.step(1,calm)
  assert.equal(m.failure,'late')
  m.retry();assert.equal(m.left,lastBoat)
})
test('nobody hands over the parcel with the police behind, or from the car',()=>{
  const m=new Mission();while(m.stage.goal!=='deliver')finish(m)
  const at={...calm,...m.stage.at}
  assert.equal(m.step(1,{...at,stars:1}),undefined)
  assert.equal(m.step(1,{...at,driving:true}),undefined)
  assert.ok(m.step(1,at))
})
test('the ringleader can get away, and only while being chased',()=>{
  const m=new Mission()
  m.step(1,{...calm,lost:true});assert.equal(m.status,'offered')
  while(m.stage.goal!=='stop')finish(m)
  m.step(1,{...calm,lost:true});assert.equal(m.failure,'lost')
})
test('losing the police needs a pursuit first',()=>{
  const m=new Mission();while(m.stage.goal!=='lose')finish(m)
  assert.equal(m.step(1,calm),undefined)
})

const n=(i,j)=>1+i*10+j,roads=[]
for(let j=0;j<5;j++)for(const across of [true,false])roads.push({id:1000+j*2+(across?0:1),zh:'',pt:'',kind:'residential',width:9,lanes:2,
  points:[0,1,2,3,4].map(i=>across?[i*60,j*60]:[j*60,i*60]),nodes:[0,1,2,3,4].map(i=>across?n(i,j):n(j,i)),oneway:across&&j===2,bridge:false,tunnel:false,layer:0,access:'',maxspeed:50})
const district={id:'grid',roads,paths:[],buildings:[],land:[],water:[],parks:[],crossings:[],signals:[],lights:[],lines:[],labels:[],restrictions:[]}
const grid=()=>new Traffic(district,[],new Map(),[],{x:120,z:120},{cars:0,people:0,crossing:0})
const suspect=o=>({x:120,y:0,z:124,yaw:0,speed:0,driving:false,...o})
function force(sim,over={}){
  return new Police({traffic:sim,open:()=>true,clear:()=>true,damage:()=>0,ram:()=>{},floor:()=>0,...over})
}
const run=(sim,p,me,seconds,each)=>{for(let i=0;i<seconds*60;i++){const s=typeof me==='function'?me(i/60):me;p.step(1/60,s,0);sim.step(1/60,s);if(each?.(i/60))return i/60}}

test('a siren may use a one-way street either way',()=>{
  const sim=grid(),lane=sim.plan({x:240,z:120},{x:0,z:120})
  assert.ok(lane);assert.ok(lane.metres<420)
})
test('offences add up to stars and a patrol car arrives and arrests a waiting suspect',()=>{
  const sim=grid(),p=force(sim),me=suspect()
  p.report('assault',me);assert.equal(p.stars,0)
  p.report('assault',me);assert.equal(p.stars,1)
  const start=run(sim,p,me,20,()=>p.cars.length)
  assert.ok(start<6);assert.ok(Math.hypot(p.cars[0].x-me.x,p.cars[0].z-me.z)>60,'arrives from a distance')
  const caught=run(sim,p,me,60,()=>p.busted)
  assert.ok(caught>3,'takes time to reach the suspect');assert.equal(p.officers.length,1)
  p.clear();assert.equal(sim.guests.length+sim.actors.length+sim.cars.length+p.stars,0)
})
test('patrol cars never pass through a wall or the suspect on foot',()=>{
  // A long wall across the middle with the streets as its only gaps.
  const solid=(x,z)=>Math.abs(z-90)<1.5&&[0,60,120,180,240].every(s=>Math.abs(x-s)>5)
  const sim=grid(),p=force(sim,{open:(x,_y,z)=>!solid(x,z)}),me=suspect({x:150,z:122})
  p.want(3,me)
  run(sim,p,me,40,()=>{
    for(const c of p.cars){
      assert.ok(!solid(c.x,c.z),'inside a wall at '+c.x+','+c.z)
      const dx=me.x-c.x,dz=me.z-c.z,s=Math.sin(c.yaw),k=Math.cos(c.yaw)
      assert.ok(Math.abs(dx*s+dz*k)>2.2||Math.abs(dx*k-dz*s)>.9,'over the suspect')
    }
    return p.busted
  })
  assert.ok(p.busted)
})
test('the getaway car keeps to open ground, tires with a car behind it and stops',()=>{
  const sim=grid(),me={x:120,y:0,z:118,yaw:0,speed:0,driving:true}
  const run=new Getaway({traffic:sim,open:(x,_y,z)=>x>-15&&x<255&&z>-15&&z<255,clear:()=>false,damage:()=>0,ram(){}})
  assert.ok(run.start(me));const from={x:run.car.x,z:run.car.z}
  let far=0,t=0
  for(;t<120&&!run.stopped;t+=1/60){
    const c=run.car,d=Math.hypot(c.x-me.x,c.z-me.z)
    // A steady driver ten metres behind.
    if(d>10){me.x+=(c.x-me.x)/d*Math.min(d-10,14/60);me.z+=(c.z-me.z)/d*Math.min(d-10,14/60)}
    sim.step(1/60,{...me,x:-999,z:-999});run.step(1/60,me);far=Math.max(far,Math.hypot(c.x-from.x,c.z-from.z))
  }
  assert.ok(run.stopped,'gives up');assert.ok(t>25&&t<80,'after '+t);assert.ok(far>60,'went only '+far)
  run.clear();assert.equal(sim.guests.length,0)
})
test('a ringleader left alone gets out of reach',()=>{
  const sim=grid(),run=new Getaway({traffic:sim,open:()=>true,clear:()=>false,damage:()=>0,ram(){}})
  const me=suspect();assert.ok(run.start(me))
  const away=suspect({x:900,z:900})
  for(let i=0;i<600;i++){sim.step(1/60,away);run.step(1/60,away)}
  assert.ok(run.lost)
})
test('onlookers stop, turn to the fight and later walk on',()=>{
  const plan={id:9,kind:'walk',x:0,z:0,ux:0,uz:1,length:60,min:-1,max:1,score:0},p=new Resident(plan,9,.5)
  const alone=suspect({x:500,z:500}),go=n=>{for(let i=0;i<n*60;i++)p.advance(1/60,0,alone,[],[p],[])}
  const z=p.z,at={x:p.x+10,z:p.z};p.watch(at,3);go(1.5)
  assert.equal(p.z,z);assert.ok(Math.abs(p.yaw-Math.PI/2)<.05);go(4);assert.ok(Math.abs(p.z-z)>1)
  p.watch(at,9);p.alarm(at,3);go(.5);assert.ok(p.speed>2,'fear comes first')
})
test('out of sight long enough, the search ends and the street empties',()=>{
  const sim=grid();let hidden=false
  const p=force(sim,{clear:()=>!hidden}),me=suspect({driving:true,speed:12})
  p.want(2,me);run(sim,p,me,12,()=>p.seen)
  assert.equal(p.evaded,0);hidden=true;run(sim,p,me,p.patience+20)
  assert.equal(p.stars,0);assert.equal(p.evaded,1,'the player is told of it, once')
  const away=suspect({x:900,z:900});run(sim,p,away,1)
  assert.equal(p.cars.length,0);assert.equal(sim.guests.length,0)
})
test('traffic keeps guests and actors through a district update, and nobody jacks a patrol car',()=>{
  const sim=grid(),lane=sim.plan({x:0,z:0},{x:120,z:120})
  const car=new Patrol(9e10,lane,{at:suspect(),seen:false,stars:1,plan:()=>undefined,open:()=>true,clear:()=>false,ram(){},damage:()=>0})
  const who=new Actor(9e10+1,2,{x:120,z:120,yaw:0},()=>true)
  sim.enter(car);sim.actors.push(who)
  sim.updateDistrict(district,new Map(),[],{x:125,z:120})
  assert.ok(sim.cars.includes(car));assert.equal(sim.cars.filter(c=>c===car).length,1)
  assert.ok(sim.people.includes(who));assert.equal(car.free,true)
  sim.take(who);sim.leave(car)
  assert.ok(!sim.cars.includes(car)&&!sim.actors.includes(who))
})
test('a brawler walks round an obstacle, closes in and starts the fight',()=>{
  const open=(x,_y,z)=>!(Math.abs(z-3)<.5&&Math.abs(x)<2),who=new Actor(7,2,{x:0,z:6,yaw:Math.PI},open)
  const player={x:0,y:0,z:0,yaw:0,speed:0,driving:false}
  who.errand='hunt'
  let i=0;for(;i<900&&Math.hypot(who.x,who.z)>1.31;i++){who.advance(1/60,0,player,[],[],[]);assert.ok(open(who.x,0,who.z))}
  assert.ok(i<600)
  const e=createEncounters({physics:{sight:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)},replyDamage:9})
  assert.ok(e.provoke(player,who));assert.ok(!e.provoke(player,who),'only once')
  for(let k=0;k<240;k++)e.step(1/60,player,[who])
  assert.ok(e.hud.hp<100&&(100-e.hud.hp)%9===0)
})
test('a car boxed in by police and rocking to and fro is arrested, not left in a stalemate',()=>{
  const sim=grid(),me=suspect({driving:true}),police=force(sim)
  police.want(1,me)
  let t=0
  for(;t<150&&!police.busted;t+=1/30){
    // Never quite stopped, never getting anywhere.
    me.speed=1.6*Math.sin(t*2.2);me.z=124+.7*Math.cos(t*2.2)
    police.step(1/30,me,0)
    const c=police.cars[0];if(c&&!c.gone){c.x=124;c.z=124;c.speed=0}
  }
  assert.ok(police.busted,'still in a stalemate after '+Math.round(t)+' s')
})
test('a pursuit restarted from its checkpoint gives a head start, and gets easier each time',()=>{
  const sim=grid(),me=suspect({driving:true}),police=force(sim)
  police.want(2,me,9)
  for(let t=0;t<8.5;t+=1/30)police.step(1/30,me,0)
  assert.equal(police.cars.length,0,'the police were already on their way')
  const first=police.patience
  police.mercy=2;assert.ok(police.patience<first*.7)
  for(let t=0;t<30;t+=1/30){me.speed=9;police.step(1/30,me,0)}
  assert.ok(police.cars.length<=1)
})
test('an officer hemmed in between two cars still finds a way round to the player',()=>{
  // The arrangement found in the game: one car behind, one across the front.
  const cars=[{x:-557.6,z:55,yaw:1.57,kind:'car'},{x:-557.1,z:56.9,yaw:1.57,kind:'car'},{x:-565,z:54.3,yaw:1.57,kind:'car'},{x:-561.2,z:57.4,yaw:1.2,kind:'car'}]
  const inside=(p,ease)=>cars.some(c=>{const dx=p.x-c.x,dz=p.z-c.z,s=Math.sin(c.yaw),k=Math.cos(c.yaw);return Math.abs(dx*s+dz*k)<2.24-ease&&Math.abs(dx*k-dz*s)<.91-ease})
  for(const at of [{x:-557.4,z:55.95},{x:-562.3,z:54.4},{x:-560,z:53.6}]){
    const who=new Actor(5,0,{...at,yaw:0},()=>true),me={x:-565,y:0,z:56.4,yaw:0,speed:0,driving:false}
    who.errand='hunt';who.near=.95;who.haste=4.7
    let t=0,step=0
    for(;t<14&&Math.hypot(who.x-me.x,who.z-me.z)>1.4;t+=1/60){
      const x=who.x,z=who.z;who.advance(1/60,t,me,cars,[who],[]);step=Math.max(step,Math.hypot(who.x-x,who.z-z))
      assert.ok(!inside(who,.25),'walked through a car')
    }
    assert.ok(t<14,'never got there from '+at.x);assert.ok(step<.1)
  }
})
test('no patrol breaks into a staged fight, and before the pursuit one patient car is the most',()=>{
  const police=force(grid()),me=suspect()
  police.ceiling=0
  for(let i=0;i<6;i++)police.report('officer',me)
  police.want(3,me);assert.equal(police.stars,0)
  police.ceiling=1;for(let i=0;i<4;i++)police.report('knockdown',me)
  assert.equal(police.stars,1)
  // A fight that starts while someone is being looked for calls the search off.
  police.ceiling=0;police.step(1/30,me,0);assert.equal(police.stars,0);assert.equal(police.busted,false)
  police.ceiling=3;police.want(2,me);assert.equal(police.stars,2)
})
test('three rivals take turns, so every blow can be read',()=>{
  const sight=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z),player={x:0,y:0,z:0,yaw:0,speed:0,driving:false}
  const bout=spacing=>{
    const e=createEncounters({physics:{sight},replyDamage:9,spacing}),three=[0,1,2].map(i=>new Actor(7+i,2,{x:Math.sin(i*.7-.7),z:Math.cos(i*.7-.7),yaw:Math.PI},()=>true))
    for(const who of three)assert.ok(e.provoke(player,who))
    const starts=[];let up=new Set()
    for(let k=0;k<900&&e.hud.hp;k++){
      e.step(1/60,player,three)
      const now=new Set([...e.poses].filter(([,p])=>p.stage==='windup'&&p.action!=='guard').map(([id])=>id))
      for(const id of now)if(!up.has(id))starts.push(k)
      up=now
    }
    return {hp:e.hud.hp,gap:Math.min(...starts.slice(1).map((v,i)=>v-starts[i])),n:starts.length}
  }
  const together=bout(0),turns=bout(76)
  assert.ok(turns.n>=7,'they still press the attack '+turns.n);assert.ok(turns.gap>=74,'gap '+turns.gap);assert.ok(together.gap<40)
})
test('a pile-up earns one star at a time, but hurting an officer counts at once',()=>{
  const sim=grid(),p=force(sim),me=suspect()
  for(let i=0;i<4;i++)p.report('knockdown',me)
  assert.equal(p.stars,1)
  p.report('officer',me);assert.equal(p.stars,2)
  for(let i=0;i<10*30;i++)p.step(1/30,me,0)
  p.report('knockdown',me);assert.equal(p.stars,3)
})
test('a ringleader mixes pairs and heavy kicks: a guard only halves the kick, a dodge beats it',()=>{
  const sight=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z),player={x:0,y:0,z:0,yaw:0,speed:0,driving:false}
  const bout=input=>{
    const e=createEncounters({physics:{sight},replyDamage:9,spacing:76,styles:true}),who=new Actor(9,2,{x:0,z:1.1,yaw:Math.PI},()=>true);who.tough=true
    assert.ok(e.provoke(player,who))
    const losses=[],waits=[];let hp=100,since=0,kinds=new Set()
    for(let k=0;k<620;k++){
      const pose=e.poses.get(who.id),act=pose?.stage==='windup'&&pose.action!=='guard'
      since=act?since+1:0
      e.step(1/60,player,[who],input(pose,since,e))
      if(act&&pose.heavy)kinds.add('heavy');if(act&&pose.offbeat)kinds.add('pair')
      if(e.hud.hp<hp){losses.push(hp-e.hud.hp);e.hud.hp=100}
      hp=e.hud.hp
    }
    return {losses,kinds,e}
  }
  const open=bout(()=>({}))
  assert.deepEqual([...open.kinds].sort(),['heavy','pair']);assert.ok(open.losses.includes(16)&&open.losses.includes(9),open.losses.join())
  const held=bout(()=>({guard:true}))
  assert.ok(held.losses.length>=1&&held.losses.every(v=>v===7),held.losses.join())
  const slip=bout((p,n)=>({guard:!(p?.heavy),dodge:!!p?.heavy&&n>27}))
  assert.equal(slip.losses.length,0,slip.losses.join())
})
test('officers come to the side of a stopped car, never into its bodywork',()=>{
  const sim=grid(),p=force(sim),me=suspect({driving:true,kind:'car',width:1.8,length:4.72});let inside=0,close=99
  p.want(2,me)
  run(sim,p,me,40,()=>{for(const {who} of p.officers){
    const dx=who.x-me.x,dz=who.z-me.z;close=Math.min(close,Math.hypot(dx,dz))
    if(Math.abs(dx)<.9&&Math.abs(dz)<2.36)inside++
  }return p.busted})
  assert.ok(p.busted);assert.equal(inside,0);if(p.officers.length)assert.ok(close<2.6,'came to '+close)
})
test('a chase that nobody can finish ends instead of standing still for ever',()=>{
  // A fence all round: they can see the player and never get to him.
  const me=suspect({x:120,z:138}),open=(x,_y,z)=>Math.abs(Math.hypot(x-me.x,z-me.z)-12)>1
  const sim=grid(),p=force(sim,{open});p.want(1,me)
  let out=false
  const t=run(sim,p,me,150,()=>{out||=p.officers.length>0;return !p.stars||p.busted})
  assert.ok(out,'an officer gets out even though the car stopped short');assert.ok(t<110,'still going after '+t);assert.equal(p.busted,false)
})

test('a police car that keeps station behind a moving suspect never loses them',()=>{
  const sim=grid(),me=suspect({driving:true,speed:9}),police=force(sim)
  police.want(1,me)
  for(let t=0;t<70;t+=1/30){
    me.x=120+40*Math.sin(t/5);me.z=120+40*Math.cos(t/5)
    police.step(1/30,me,0)
    const c=police.cars[0];if(c&&!c.gone){c.x=120+40*Math.sin(t/5-.17);c.z=120+40*Math.cos(t/5-.17);c.speed=8}
    if(t>3)assert.equal(police.stars,1,'gave up after '+t.toFixed(0)+' s with a car on the bumper')
  }
})
test('a pursuit is not over before the police have seen the suspect once',()=>{
  const sim=grid(),me=suspect({driving:true,speed:9}),police=force(sim,{clear:()=>false})
  police.want(2,me)
  for(let t=0;t<40;t+=1/30)police.step(1/30,me,0)
  assert.equal(police.stars,2)
  for(let t=0;t<45;t+=1/30)police.step(1/30,me,0)
  assert.equal(police.stars,0,'yet it cannot last for ever')
})

for(const visible of [false,true])test('a getaway car shut in '+(visible?'before the player gives up':'out of sight carries on from another corner'),()=>{
  const sim=grid(),me=suspect({x:120,z:118,driving:true})
  const run=new Getaway({traffic:sim,open:()=>true,clear:()=>visible,damage:()=>0,ram(){}})
  assert.ok(run.start(me))
  const first=run.car,at={x:first.x,z:first.z};me.x=at.x+(at.x>120?-40:40);me.z=at.z
  for(let t=0;t<16&&run.car===first&&!run.stopped;t+=1/60){
    // It shuffles to and fro without ever standing still.
    first.x=at.x+3*Math.sin(t);first.z=at.z;first.speed=3*Math.cos(t);if(run.nerve<=.02)first.speed=0
    run.step(1/60,me)
  }
  if(visible)assert.ok(run.stopped)
  else{assert.notEqual(run.car,first);assert.ok(Math.hypot(run.car.x-me.x,run.car.z-me.z)>=28);assert.equal(sim.guests.length,1)}
})
test('a driver who keeps the getaway car in sight without ever reaching it still ends the chase in good time, and it starts ahead of the bonnet',()=>{
  for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]){
    const sim=grid(),me={x:120,y:0,z:118,yaw,speed:0,driving:true}
    const run=new Getaway({traffic:sim,open:()=>true,clear:()=>false,damage:()=>0,ram(){}})
    assert.ok(run.start(me));assert.ok((run.car.x-me.x)*Math.sin(yaw)+(run.car.z-me.z)*Math.cos(yaw)>-8,'behind for '+yaw)
    let t=0
    for(;t<200&&!run.stopped;t+=1/60){
      const c=run.car;me.x=c.x+70;me.z=c.z
      sim.step(1/60,{...me,x:-999,z:-999});run.step(1/60,me)
    }
    assert.ok(t>60&&t<165,'after '+t);run.clear()
  }
})
test('parking up does not win the chase: the robber gets away instead',()=>{
  const sim=grid(),me={x:120,y:0,z:118,yaw:0,speed:0,driving:true}
  const run=new Getaway({traffic:sim,open:()=>true,clear:()=>false,damage:()=>0,ram(){}});assert.ok(run.start(me))
  let t=0;for(;t<150&&!run.stopped&&!run.lost;t+=1/60){sim.step(1/60,{...me,x:-999,z:-999});run.step(1/60,me)}
  assert.ok(!run.stopped,'gave up by itself after '+t);assert.ok(run.lost)
})
test('the ringleader follows his way out leg by leg and is spent at the end of it',()=>{
  const sim=grid(),me={x:120,y:0,z:118,yaw:0,speed:12,driving:true}
  const run=new Getaway({traffic:sim,open:()=>true,clear:()=>false,damage:()=>0,ram(){}})
  run.course=[{x:240,z:120},{x:240,z:240},{x:0,z:240}];assert.ok(run.start(me))
  const near=run.course.map(()=>Infinity);let t=0
  for(;t<150&&!run.stopped;t+=1/60){
    const c=run.car;me.x=c.x+60;me.z=c.z
    run.course.forEach((p,i)=>near[i]=Math.min(near[i],Math.hypot(p.x-c.x,p.z-c.z)))
    sim.step(1/60,{...me,x:-999,z:-999});run.step(1/60,me)
  }
  assert.ok(run.stopped);assert.ok(near.every(d=>d<50),near.map(Math.round).join())
})
test('a getaway car jammed on the far side of the block gives up, and a ragged pursuit still ends',()=>{
  // Nobody near and nobody in sight: the car only rocks to and fro in one place.
  const make=damage=>{const sim=grid(),run=new Getaway({traffic:sim,open:()=>true,clear:()=>false,damage:()=>damage,ram(){}});assert.ok(run.start({x:0,y:0,z:0,yaw:0,speed:0,driving:true}));return run}
  const jam=make(0),home={x:jam.car.x,z:jam.car.z}
  for(let i=0;i<30*4&&jam.nerve>0;i++)jam.step(.25,{x:home.x+25,y:0,z:home.z+(i%2)*9,yaw:0,speed:9,driving:true})
  assert.ok(jam.nerve<1e-9,'jammed for thirty seconds')
  // Always 160 m behind: too far to frighten, near enough not to be lost.
  const run=make(0);let time=0
  for(;time<240&&run.nerve>0;time+=.25){run.car.x=time*12;run.car.z=0;run.step(.25,{x:time*12-160,y:0,z:0,yaw:0,speed:12,driving:true})}
  assert.ok(!run.lost&&time>150&&time<200,String(time))
})

test('in the story a robber followed from afar slows down but only stops for somebody close by',()=>{
  const sim=grid(),me={x:120,y:0,z:118,yaw:0,speed:12,driving:true}
  const run=new Getaway({traffic:sim,open:()=>true,clear:()=>false,damage:()=>0,ram(){}},true)
  assert.ok(run.start(me));let t=0,fast=0,late=0
  for(;t<260;t+=1/60){
    const c=run.car;me.x=c.x+70;me.z=c.z
    sim.step(1/60,{...me,x:-999,z:-999});run.step(1/60,me)
    assert.ok(!run.stopped,'stopped with nobody near after '+t)
    if(t<60)fast=Math.max(fast,c.speed);else if(t>230)late=Math.max(late,c.speed)
  }
  assert.ok(run.beat);assert.ok(late<fast*.75,late+' of '+fast)
  for(t=0;t<20&&!run.stopped;t+=1/60){const c=run.car;me.x=c.x+9;me.z=c.z;sim.step(1/60,{...me,x:-999,z:-999});run.step(1/60,me)}
  assert.ok(run.stopped,'caught, but drove on')
})
test('once out of sight the search goes by what the police last saw, not by where the player really is',()=>{
  // Two players vanish at the same place and heading. Where each then hides must not steer the search.
  const hunt=hide=>{
    const sim=grid();let hidden=false
    const p=force(sim,{clear:()=>!hidden}),me=suspect({driving:true,speed:12});p.want(2,me);run(sim,p,me,14,()=>p.seen)
    hidden=true;run(sim,p,me,4.5)
    const at={...me,...hide},goals=[];run(sim,p,at,9,()=>{goals.push(Math.round(p.orders.at.x)+','+Math.round(p.orders.at.z))})
    return {goals:[...new Set(goals)],stars:p.stars,cooling:p.cooling}
  }
  const a=hunt({x:62,z:180}),b=hunt({x:180,z:62})
  assert.deepEqual(a.goals,b.goals);assert.ok(a.goals.length>1,'nobody looked anywhere')
  assert.ok(a.stars===0||a.cooling>0)
})
test('the robber does not set off down a street too narrow to pass anything in',()=>{
  const me={x:120,y:0,z:118,yaw:0,speed:0,driving:true}
  const start=(near,open)=>{const run=new Getaway({traffic:grid(),open,clear:()=>false,damage:()=>0,ram(){}},near);assert.ok(run.start(me));return run.car.route.samples}
  const first=start(true,()=>true)
  // Railings close on both sides of the very street he would have taken.
  const railed=(x,_y,z)=>{const d=Math.min(...first.map(p=>Math.hypot(p.x-x,p.z-z)));return d<1.5||d>2.4}
  const tight=route=>route.filter(p=>p.s-route[0].s<80).some(p=>[-1.7,1.7].some(k=>!railed(p.x+Math.cos(p.yaw)*k,0,p.z-Math.sin(p.yaw)*k)))
  assert.ok(tight(first));assert.ok(!tight(start(true,railed)))
  // With nowhere better he goes all the same.
  assert.ok(start(true,(x,_y,z)=>false).length)
})

test('after the police the job goes on: another car, back to the hotel without them, a fight and the ticket',()=>{
  const m=new Mission();while(m.stage.id!=='swap')assert.ok(finish(m))
  assert.equal(m.step(1,{...calm,driving:true}),undefined,'the same car will not do')
  assert.equal(m.step(1,{...calm,driving:true,swapped:true}).id,'swap')
  assert.equal(m.step(1,{...calm,...m.stage.at,stars:1}),undefined,'police in tow')
  assert.equal(m.step(1,{...calm,...m.stage.at}).id,'back')
  assert.equal(m.step(1,{...calm,rivals:1}),undefined);assert.equal(finish(m).id,'guard')
  assert.equal(finish(m).id,'ticket');assert.equal(m.stage.id,'pier');assert.equal(m.left,lastBoat)
})

test('after a failed escape there is longer to get a stopped car moving again',()=>{
  const held=mercy=>{const sim=grid(),p=force(sim),me=suspect({driving:true,speed:0});p.mercy=mercy;p.want(2,me)
    const from=run(sim,p,me,60,()=>p.grip>.01),took=run(sim,p,me,60,()=>p.busted);assert.ok(from>0&&took>0);return took}
  const first=held(0),third=held(2)
  assert.ok(third>first*1.4,third+' after '+first);assert.ok(first>4&&third<14)
})

test('a player whose car is finished can still catch the robber',()=>{
  const far=limping=>{
    const sim=grid(),me={x:120,y:0,z:118,yaw:0,speed:8,driving:true,limping}
    const run=new Getaway({traffic:sim,open:()=>true,clear:()=>false,damage:()=>0,ram(){}},true);assert.ok(run.start(me))
    let v=0,n=0
    for(let t=0;t<40;t+=1/60){const c=run.car;me.x=c.x+60;me.z=c.z;sim.step(1/60,{...me,x:-999,z:-999});run.step(1/60,me);if(t>10){v=Math.max(v,c.speed);n++}}
    return v
  }
  assert.ok(far(true)<7,'too fast for a limping car: '+far(true));assert.ok(far(false)>9)
})
