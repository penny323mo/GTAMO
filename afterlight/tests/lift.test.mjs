import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Lift,allowance,hospitals,thanks} from '../src/life/lift.ts'
function town(){
 const said=[],notes=[];let cash=0
 const curb={room:()=>true,paved:()=>true,floor:()=>0,say:l=>said.push(...l.map(x=>x[1])),earn:n=>{cash+=n},note:t=>notes.push(t)}
 const sim={actors:[],take(p){const i=this.actors.indexOf(p);if(i>=0)this.actors.splice(i,1)},*kerbs(at,near,far){for(let z=-1600;z<=0;z+=20)for(const x of [-355,-343]){const d=Math.hypot(x-at.x,z-at.z);if(d>near&&d<far)yield {x,z,yaw:0}}}}
 const car={x:-349,y:0,z:-1000,yaw:0,speed:8,damage:0},lift=new Lift(curb,()=>.4)
 const run=(s,each,stars=0,drive=true)=>{for(let i=0;i<s*30;i++){each?.();lift.step(1/30,sim,drive?car:undefined,car,stars);for(const a of [...sim.actors])a.advance(1/30,i/30,{...car,speed:0,driving:true,width:1.8,length:4},[],[],[])}}
 return {lift,sim,car,run,said,notes,cash:()=>cash}
}
const board=t=>{for(let i=0;i<400&&t.lift.phase!=='waiting';i++)t.run(1);assert.equal(t.lift.phase,'waiting')
 const w=t.lift.caller;assert.ok(w.z>t.car.z,'ahead of the car');t.car.z=w.z;t.car.speed=0;for(let i=0;i<20&&t.lift.phase!=='riding';i++)t.run(1);assert.equal(t.lift.phase,'riding');assert.equal(t.sim.actors.length,0);assert.ok(t.lift.aboard)}
test('a sick person is picked up, brought to the nearest hospital and pays by the seconds in hand',()=>{
 const t=town();board(t);assert.equal(t.lift.target.zh,'仁伯爵綜合醫院');t.run(5);const left=t.lift.job.left
 Object.assign(t.car,{x:hospitals[0].x,z:hospitals[0].z});t.run(.05);assert.equal(t.lift.phase,'idle');assert.equal(t.lift.saved,1);assert.ok(Math.abs(t.cash()-thanks(left))<=2);assert.equal(t.sim.actors.length,1,'out on the pavement')
 t.run(200);assert.equal(t.lift.phase,'idle','not one after the other')
})
test('a crash costs time, and too late means an ambulance and no money',()=>{
 const t=town();board(t);const before=t.lift.job.left;t.car.damage=.2;t.run(.05);assert.ok(before-t.lift.job.left>7.9)
 t.run(200);assert.equal(t.lift.phase,'idle');assert.equal(t.cash(),0);assert.ok(t.notes.some(n=>n.includes('趕唔切')))
})
test('driving on is no crime: somebody else helps, and nobody is left waiting for ever',()=>{
 const t=town();for(let i=0;i<400&&t.lift.phase!=='waiting';i++)t.run(1);t.run(52);assert.equal(t.lift.phase,'idle');assert.ok(t.notes.some(n=>n.includes('白車')));t.car.z+=300;t.run(.1);assert.equal(t.sim.actors.length,0)
})
test('the time allowed can be kept by car',()=>{for(const m of [250,900,2500])assert.ok(m*1.5/allowance(m)<10.6)})
