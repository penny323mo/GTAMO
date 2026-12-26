import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {Walker} from '../src/sim/walk.ts'
import {Physics} from '../src/sim/physics.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {StreetPlay} from '../src/life/street-play.ts'
import {walkFloor} from '../src/world/walks.ts'

await Physics.init()

// Exercise the actual StreetPlay path used by Game.step and Game.draw. The
// two taps and the simulation never move. Only the rendering clock varies.
function replay(renderHz,secondTap){
 const world=new Physics(),p=new Walker(world,24,-10.56),scene=new Group()
 p.place(24,-10.56,walkFloor(24,-10.56));p.yaw=Math.PI/2
 const life=new StreetLife(scene,[]),{rig}=actor(baseHeight)
 const play=new StreetPlay(world,p,life,rig,scene,()=>false,assert.fail)
 try{
   const can=play.props.nearest(p)
   assert.equal(can.id,'N-can-24.48')
   const start=can.position.clone()
   let tap=false,draw=0,last=0,release,land,moved
   const keys={yaw:p.yaw,pitch:.085,down:()=>false,reset(){},take:k=>tap&&k==='KeyE'}
   for(let i=0;i<600;i++){
     tap=i===0||i===secondTap
     play.input(keys)
     if(!i)moved=start.distanceTo(can.position)
     play.advance(1/60,undefined,[])
     if(i>=secondTap&&!play.props.held&&!release)release=[i, ...can.position.toArray()]
     if(release&&can.state==='rest'){land=can.position.toArray();break}
     draw+=renderHz
     if(draw>=60){
       draw-=60
       rig.root.position.set(p.x,p.y,p.z);rig.root.rotation.y=p.yaw
       rig.pose({time:(i+1)/60,action:'idle',speed:0})
       play.pose((i+1-last)/60,rig.root)
       last=i+1
     }
   }
   assert.equal(play.state().thrown,1)
   assert.equal(release?.[0],secondTap+23)
   assert.ok(land&&land[0]>p.x+2)
   return {moved,release,land}
 }finally{play.dispose();rig.dispose();life.dispose();world.dispose()}
}

for(const delay of [72,1])test('street can flight ignores skipped draws, tap interval '+delay+' ticks',()=>{
 const a=replay(10,delay),b=replay(20,delay)
 assert.deepEqual(a.land,b.land)
 assert.equal(a.moved,0,'reserving a can must leave it on the ground')
 for(const hz of [0,13,30,60])assert.deepEqual(replay(hz,delay),a)
})
