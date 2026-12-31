import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Resident} from '../src/life/traffic.ts'

/** A car drives straight at someone on a footway that runs the same way. */
function near(id,speed,{open=()=>true,dodge=true,gap=40}={}){
 const n=new Resident({id,kind:'walk',x:0,z:0,ux:0,uz:1,length:40,min:-1,max:1,score:0})
 for(let i=0;i<30;i++)n.advance(1/30,i/30,{x:900,y:0,z:0,yaw:0,speed:0,driving:false},[],[n],[])
 const car={x:n.x+.3,y:0,z:n.z-gap,yaw:0,speed,driving:true,kind:'car',width:1.82,length:4.48}
 let hit=false,step=0
 for(let i=0;i<30*(gap/speed+3);i++){
  const x=n.x,z=n.z
  if(!dodge||!n.dodge(1/30,[car],open))n.advance(1/30,i/30,car,[],[n],[])
  step=Math.max(step,Math.hypot(n.x-x,n.z-z));car.z+=speed/30
  if(Math.abs(n.x-car.x)<.91+.2&&Math.abs(n.z-car.z)<2.24+.2)hit=true
 }
 return {hit,step,n}
}
const ids=Array.from({length:40},(_,i)=>700+i)
test('people jump clear of a car coming at them along the pavement',()=>{
 const before=ids.filter(i=>near(i,12,{dodge:false}).hit).length,after=ids.filter(i=>near(i,12).hit).length
 assert.ok(before>=20);assert.ok(after<=2)
 // Appearing right behind somebody at speed leaves them no time.
 assert.ok(ids.some(i=>near(i,16,{gap:5}).hit))
})
test('nobody is teleported, and a wall on one side sends them the other way',()=>{
 for(const id of ids.slice(0,10)){
  const r=near(id,12,{open:x=>x<.6})
  assert.ok(r.step<.25,'moved '+r.step);assert.ok(r.n.x<.7)
 }
 assert.ok(near(700,3).n.x<1.1,'a crawling car is walked round')
})
test('someone standing about steps aside for a car that is only creeping',()=>{
 for(const id of ids)for(const speed of [1,2,3.5]){
  const n=new Resident({id,kind:'walk',x:0,z:0,ux:0,uz:1,length:40,min:-1,max:1,score:0})
  n.settle({along:20,side:1.7,yaw:1,stance:'talk_a'})
  const car={x:n.x+.2,y:0,z:n.z-6,yaw:0,speed,driving:true,kind:'car',width:1.82,length:4.48}
  let hit=false,step=0
  for(let i=0;i<30*(9/speed);i++){
   const x=n.x,z=n.z
   if(!n.dodge(1/30,[car],()=>true))n.advance(1/30,i/30,{...car,driving:false,x:900},[],[n],[])
   step=Math.max(step,Math.hypot(n.x-x,n.z-z));car.z+=speed/30
   if(Math.abs(n.x-car.x)<.91+.1&&Math.abs(n.z-car.z)<2.24+.1)hit=true
  }
  assert.ok(!hit,`${id} at ${speed}`);assert.ok(step<.12,'no jump at walking pace')
 }
})
