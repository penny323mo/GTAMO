import test from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {DriverEscape} from '../src/life/driver-escape.ts'

const car={kind:'car',x:0,y:0,z:0,yaw:0,width:1.82,length:4.48}
const body=()=>({root:Object.assign(new Group(),{userData:{id:3}}),pose(){},act(){},dispose(){}})
const flat=()=>0
function run(cars,wall=()=>false,seconds=12){
 const e=new DriverEscape(car,body(),{isClear:(x,y,z)=>!wall(x,z)},flat);e.flees=true
 const player={x:-1.5,y:0,z:-.3,visible:true}
 let idle=0
 for(let i=0;i<seconds*60;i++){
  const x=e.x,z=e.z
  e.update(1/60,cars,[e],player)
  if(e.settled)break
  assert.ok(Math.hypot(e.x-x,e.z-z)<=4.4/60)
  if(i>60&&e.speed<.3)idle++
 }
 return {e,idle,gap:Math.hypot(e.x-player.x,e.z-player.z)}
}
test('a driver boxed in by queued cars runs around them instead of waiting',()=>{
 // A van directly behind and a car alongside, as in the filmed takeover.
 const queue=[{...car,x:-2.9,z:-4.2},{...car,z:-6.2},{...car,x:-2.9,z:1.6},{...car,x:2.9,z:-4}]
 const {idle,gap}=run(queue)
 assert.ok(gap>18,'only '+gap.toFixed(1)+' m away')
 assert.ok(idle<30,idle+' idle ticks')
})
test('a driver never runs through a wall and stops only when enclosed',()=>{
 const wall=(x,z)=>x<-4||z<-9
 const {e,gap}=run([],wall)
 assert.ok(!wall(e.x,e.z)&&gap>18)
 const shut=run([],(x,z)=>Math.hypot(x+1.6,z+1.6)>.5,2)
 assert.ok(shut.gap<3)
})
