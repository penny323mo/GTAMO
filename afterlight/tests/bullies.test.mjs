import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Bullies,gratitude} from '../src/life/bullies.ts'

function town(){
 const said=[],notes=[];let cash=0,calls=0
 const street={room:()=>true,paved:()=>true,floor:()=>0,clear:()=>true,say:l=>said.push(...l.map(x=>x[1])),earn:n=>{cash+=n},note:t=>notes.push(t),report:()=>calls++}
 const sim={actors:[],take(p){const i=this.actors.indexOf(p);if(i>=0)this.actors.splice(i,1)},*kerbs(at,near,far){for(let z=-400;z<=400;z+=40)for(const x of [-6,6]){const d=Math.hypot(x-at.x,z-at.z);if(d>near&&d<far)yield {x,z,yaw:1.57}}}}
 const b=new Bullies(street,()=>.5),me={x:0,y:0,z:0,yaw:0,speed:0,driving:false,width:.5,length:.5}
 const run=(s,each,free=true)=>{for(let i=0;i<s*60;i++){each?.();b.step(1/60,sim,me,free);for(const a of [...sim.actors])a.advance(1/60,i/60,me,[],sim.actors.filter(o=>o!==a),[])}}
 return {b,me,sim,run,said,notes,cash:()=>cash,calls:()=>calls}
}
const begin=t=>{for(let i=0;i<300&&t.b.phase!=='threat';i++)t.run(1);assert.equal(t.b.phase,'threat');assert.equal(t.b.men.length,2)}
const close=t=>{t.me.x=t.b.victim.x-2.6;t.me.z=t.b.victim.z}
test('two men lean on a shopkeeper; a blow at one brings both, and beating them is thanked',()=>{
 const t=town();begin(t);t.me.x=t.b.victim.x-12;t.me.z=t.b.victim.z;t.run(2);assert.ok(t.said.length);assert.deepEqual(t.b.men.map(m=>m.stance),['talk_b','hips_a'])
 const [p,q]=[...t.b.men];assert.ok(t.b.struck(p.id,false));assert.equal(t.b.phase,'fight');assert.ok([p,q].every(m=>m.errand==='hunt'))
 t.b.struck(p.id,true);t.run(.5);assert.equal(t.b.phase,'fight');t.b.struck(q.id,true);t.run(.1)
 assert.equal(t.b.phase,'quiet');assert.equal(t.b.helped,1);assert.equal(t.cash(),gratitude);assert.equal(t.calls(),0);assert.ok(t.b.struck(p.id,true),'a kick at a beaten man is no new crime')
})
test('whoever stays and watches is warned first and then set upon',()=>{
 const t=town();begin(t);close(t);t.run(1);assert.equal(t.b.phase,'threat');assert.ok(t.said.some(s=>s.includes('行開')));t.run(4);assert.equal(t.b.phase,'fight')
 t.me.z+=90;t.run(.2);assert.equal(t.b.phase,'quiet');assert.equal(t.cash(),0)
})
test('walking on is no crime: they take the money and go',()=>{
 const t=town();begin(t);t.run(60);assert.equal(t.b.phase,'quiet');assert.equal(t.b.paid,1);assert.equal(t.cash(),0);assert.equal(t.calls(),0)
})
test('it waits while there is something else on, and everybody is taken away again',()=>{
 const t=town();t.run(400,undefined,false);assert.equal(t.sim.actors.length,0);begin(t);t.b.clear(t.sim);assert.equal(t.sim.actors.length,0);assert.equal(t.b.struck(5,true),false)
})
