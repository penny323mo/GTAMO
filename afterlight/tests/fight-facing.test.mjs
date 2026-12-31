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
const off=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))
function brawl(t){
 const f={guard:false}
 const world=new Physics(),player=new Walker(world,24,-10.56),scene=new Group()
 const hero=createPerson({variant:0}),parked=createParked([{x:0,z:0,yaw:0,kind:'car',seed:441}])
 hero.fight=()=>false
 const life=new StreetLife(scene,[]),play=new StreetPlay(world,player,life,hero,scene,()=>false,()=>{})
 play.fleet=new StreetFleet(world,player,hero.root,scene,[],parked,()=>world.replace(parked.colliders))
 scene.add(hero.root)
 const held={forward:0,right:0},pressed=new Set(),people=[]
 // The camera looks south all along; the rivals stand behind and beside.
 const keys={yaw:0,pitch:.085,get forward(){return held.forward},get right(){return held.right},down:k=>k==='KeyQ'&&f.guard,take:k=>pressed.delete(k),reset(){pressed.clear()}}
 for(const [i,a] of [Math.PI,1.7,-1.7].entries())
  people.push({id:900+i,x:player.x+Math.sin(a)*1.15,y:player.y,z:player.z+Math.cos(a)*1.15,yaw:a+Math.PI,visible:true,activity:'walk',speed:0,variant:0})
 player.yaw=0
 const tick=(...tap)=>{
  for(const k of tap)pressed.add(k)
  if(!f.mortal)play.encounters.hud.hp=100
  play.input(keys)
  // As in the game, whose legs carry a run-in.
  if(play.rushing&&!play.locked)player.step({yaw:play.approach,forward:1,right:0,run:true},1/60)
  play.advance(1/60,undefined,people);play.pose(1/60,hero.root)
 }
 for(const n of people)play.encounters.provoke(player,n)
 t.after(()=>{play.dispose();hero.dispose();parked.dispose();world.dispose()})
 return Object.assign(f,{play,player,people,hero,tick,held})
}
test('every blow in a three-on-one lands with the drawn fighter facing the person it hits',t=>{
 const f=brawl(t);let hits=0,landed=false
 for(let i=0;i<900;i++){
  f.tick(...i%22===0?['KeyF']:[])
  const m=f.play.encounters.move
  if(m?.landed&&!landed&&m.name==='strike'){
   const n=f.people.find(q=>q.id===m.target)
   assert.ok(off(f.hero.root.rotation.y,Math.atan2(n.x-f.player.x,n.z-f.player.z))<.17,`hit ${hits} landed facing away`)
   hits++
  }
  landed=!!m?.landed
 }
 assert.ok(hits>=6,`only ${hits} blows landed`)
})
test('between blows the player stays turned to an opponent, but a held stick still walks away',t=>{
 const f=brawl(t)
 for(let i=0;i<60;i++)f.tick()
 const near=()=>Math.min(...f.people.map(n=>off(f.player.yaw,Math.atan2(n.x-f.player.x,n.z-f.player.z))))
 assert.ok(near()<.1,'stands with his back to them')
 const before=f.player.yaw=0
 f.held.forward=1
 for(let i=0;i<20;i++)f.tick()
 assert.equal(f.player.yaw,before)
})
test('a held guard stops blows from beside and behind, wherever the camera looks',t=>{
 const f=brawl(t);let hits=0,blocks=0
 // One opponent at the right shoulder, 90 degrees from the camera.
 for(const n of f.people.splice(0,3))f.play.encounters.others.delete(n.id)
 const n={id:950,x:f.player.x+1.15,y:f.player.y,z:f.player.z,yaw:-Math.PI/2,visible:true,activity:'walk',speed:0,variant:0}
 f.people.push(n);f.play.encounters.provoke(f.player,n);f.guard=true
 for(let i=0;i<900;i++){
  f.tick()
  if(f.play.encounters.impactFrame){if(f.play.encounters.playerPose?.action==='hit'||f.play.encounters.move?.name==='hit')hits++;else blocks++}
 }
 assert.ok(blocks>=4,`only ${blocks} blocked`)
 assert.ok(hits<=1,`${hits} blows got through the guard`)
})

/** Fight on for up to a minute, pressing the next button of a pattern whenever the body is free. */
function bout(t,rhythm,{men=1,tough=false,wait=0}={}){
 const f=brawl(t);f.mortal=true
 for(const n of f.people.splice(men))f.play.encounters.others.delete(n.id)
 for(const n of f.people)n.tough=tough
 const out=new Set();let was=false,next=0,i=0,parries=0,falls=0,last=100,taken=0
 for(let k=0;k<wait*3;k++)f.tick()
 for(;i<3600;i++){
  const e=f.play.encounters,free=!e.move&&i%4===0
  f.tick(...free?[rhythm[next++%rhythm.length]]:[])
  const hp=e.hud.hp
  const up=[...e.others.values()].some(q=>q.parry>0);if(up&&!was)parries++;was=up
  for(const n of f.people)if(e.others.get(n.id)?.hp===0)out.add(n.id)
  if(hp<last)taken+=last-hp
  last=hp
  if(e.playerPose?.action==='down'){falls++;break}
  if(out.size===men)break
 }
 return {ticks:i,parries,falls,taken,out:out.size}
}
test('repeating one blow is read and answered, and mixing them is not',t=>{
 const mash=bout(t,['KeyF'],{men:3}),mixed=bout(t,['KeyF','KeyF','KeyG'],{men:3})
 const boss=bout(t,['KeyF'],{tough:true}),man=bout(t,['KeyF','KeyF','KeyG']),chief=bout(t,['KeyF','KeyF','KeyG'],{tough:true})
 assert.ok(mash.parries>=2);assert.equal(mixed.parries,0)
 assert.ok(mash.taken>mixed.taken||mash.ticks>mixed.ticks*1.3)
 assert.ok(boss.parries>=2);assert.ok(chief.ticks>man.ticks*1.3,'the ringleader goes down as fast as anyone')
})
test('opponents step out from between the camera and the player',t=>{
 const f=brawl(t)
 for(const n of f.people)n.shove=(x,z)=>{n.x+=x;n.z+=z}
 // The camera looks south, so whoever stands to the north is in the way.
 const hidden=()=>f.people.filter(n=>Math.abs(off(Math.atan2(n.x-f.player.x,n.z-f.player.z),Math.PI))<.6&&Math.hypot(n.x-f.player.x,n.z-f.player.z)<3).length
 assert.ok(hidden()>=1);let late=0
 for(let i=0;i<900;i++){f.tick();if(i>240&&hidden())late++}
 assert.ok(late<130,`in the way for ${late} of 660 frames`)
})
test('the ringleader outlasts any one of his men by far and answers a long combination',t=>{
 const man=bout(t,['KeyF','KeyF','KeyG']),chief=bout(t,['KeyF','KeyF','KeyG'],{tough:true}),mash=bout(t,['KeyF'],{tough:true})
 assert.ok(chief.ticks>man.ticks*2.2,`${chief.ticks} against ${man.ticks}`);assert.ok(chief.ticks>600,'down after '+chief.ticks/60)
 assert.ok(chief.parries>=2);assert.ok(chief.taken>man.taken);assert.ok(mash.falls||mash.ticks>chief.ticks||mash.taken>chief.taken)
 t.diagnostic(JSON.stringify({man,chief,mash}))
})
test('against the ringleader a mixed attack pays better than hammering one button, whenever it starts',t=>{
 const sum=rhythm=>{let ticks=0,taken=0;for(let wait=0;wait<6;wait++){const b=bout(t,rhythm,{tough:true,wait});ticks+=b.ticks/6;taken+=b.taken/6;assert.equal(b.falls,0)}return {ticks,taken}}
 const mixed=sum(['KeyF','KeyF','KeyG']),mash=sum(['KeyF'])
 t.diagnostic(JSON.stringify({mixed,mash}));assert.ok(mixed.ticks<mash.ticks*.9&&mixed.ticks>420,JSON.stringify({mixed,mash}))
})
