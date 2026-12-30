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
  play.encounters.hud.hp=100
  play.input(keys);play.advance(1/60,undefined,people);play.pose(1/60,hero.root)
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
