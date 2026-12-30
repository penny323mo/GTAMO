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
function ride(t,kind,speed){
 const wall={x:0,z:9,width:30,depth:1,height:6,base:0,yaw:0}
 const parked=createParked([{x:0,z:0,yaw:0,kind,seed:441}])
 const world=new Physics();world.replace([wall,...parked.colliders])
 const player=new Walker(world,1.15,0),scene=new Group(),hero=createPerson({variant:0})
 hero.fight=()=>false
 const life=new StreetLife(scene,[]),play=new StreetPlay(world,player,life,hero,scene,()=>false,()=>{})
 play.fleet=new StreetFleet(world,player,hero.root,scene,[],parked,()=>world.replace([wall,...parked.colliders]))
 scene.add(hero.root)
 t.after(()=>{play.dispose();hero.dispose();parked.dispose();world.dispose()})
 const keys={yaw:0,pitch:.1,forward:0,right:0,down:()=>false,take:()=>false,reset(){}}
 player.yaw=-Math.PI/2
 const door=play.fleet.nearest();assert.ok(door);let drive=play.fleet.board(door);assert.ok(drive)
 drive.speed=speed
 let down=0
 for(let i=0;i<420;i++){
  drive?.step({forward:drive.speed<speed?1:0},1/60)
  drive=play.input(keys,drive)
  play.advance(1/60,drive,[]);if(!drive)play.pose(1/60,hero.root)
  if(play.encounters.playerPose?.action==='down')down++
 }
 return {drive,down,hp:play.encounters.hud.hp,player,parked,play}
}
test('a fast motorcycle that hits a wall throws its rider, who gets up beside it',t=>{
 const r=ride(t,'scooter',14)
 assert.equal(r.drive,undefined);assert.ok(r.down>120);assert.ok(r.hp<100&&r.hp>=12)
 assert.ok(r.player.z<8.5,'through the wall');assert.equal(r.play.encounters.playerPose,undefined)
 const b=r.parked.colliders[0];r.player.place(b.x-1,b.z);r.player.yaw=Math.PI/2
 assert.ok(r.play.fleet.nearest(),'the machine can be picked up again')
})
test('a gentle bump and a car crash leave the driver seated',t=>{
 assert.ok(ride(t,'scooter',4).drive);assert.ok(ride(t,'car',14).drive)
})
