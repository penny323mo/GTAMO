import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Robbery,loot,thanks} from '../src/life/robbery.ts'

function town(){
 const said=[],notes=[];let cash=0,calls=0
 const street={room:()=>true,paved:()=>true,floor:()=>0,clear:()=>true,say:l=>said.push(...l.map(x=>x[1])),earn:n=>{cash+=n},note:t=>notes.push(t),report:()=>calls++}
 const sim={actors:[],take(p){const i=this.actors.indexOf(p);if(i>=0)this.actors.splice(i,1)},*kerbs(at,near,far){for(let z=-400;z<=400;z+=40)for(const x of [-6,6]){const d=Math.hypot(x-at.x,z-at.z);if(d>near&&d<far)yield {x,z,yaw:0}}}}
 const r=new Robbery(street,()=>.5),me={x:0,y:0,z:0,yaw:0,speed:0,driving:false,width:.5,length:.5}
 const run=(s,each,free=true)=>{for(let i=0;i<s*60;i++){each?.();r.step(1/60,sim,me,free);for(const a of [...sim.actors])a.advance(1/60,i/60,me,[],sim.actors.filter(o=>o!==a),[])}}
 return {r,me,sim,run,said,notes,cash:()=>cash,calls:()=>calls}
}
const chase=(t,pace)=>()=>{const g=t.r.target;if(!g)return;const d=Math.hypot(g.x-t.me.x,g.z-t.me.z)||1,m=Math.min(d,pace/60);t.me.x+=(g.x-t.me.x)/d*m;t.me.z+=(g.z-t.me.z)/d*m}
const begin=t=>{for(let i=0;i<80&&t.r.phase!=='flight';i++)t.run(1);assert.ok(t.r.thief);assert.equal(t.r.phase,'flight')}
test('a thief snatches a bag in front of the player and can be run down on foot',()=>{
 const t=town();begin(t);let hit=false
 t.run(75,()=>{chase(t,5.6)();const g=t.r.thief;if(!hit&&g&&t.r.phase==='flight'&&Math.hypot(g.x-t.me.x,g.z-t.me.z)<1.2){hit=true;assert.ok(t.r.struck(g.id))}})
 assert.ok(hit);assert.equal(t.r.returned,1);assert.equal(t.cash(),thanks);assert.equal(t.calls(),0)
})
test('the bag can be kept, and then the owner rings the police',()=>{
 const t=town();begin(t);t.run(5);t.r.struck(t.r.thief.id);assert.equal(t.r.phase,'dropped')
 t.run(32,()=>{if(t.r.phase==='dropped')chase(t,5)();else if(t.r.phase==='carried')t.me.z+=8/60})
 assert.equal(t.r.kept,1);assert.equal(t.cash(),loot);assert.equal(t.calls(),1)
})
test('nobody has to help: he gets away, and it costs nothing',()=>{
 const t=town();begin(t);t.run(80);assert.equal(t.r.phase,'quiet');assert.equal(t.cash(),0);assert.equal(t.calls(),0)
})
test('it never happens during a job, and one under way ends when a job begins',()=>{
 const t=town();t.run(200,undefined,false);assert.equal(t.sim.actors.length,0);begin(t);t.run(1,undefined,false);assert.equal(t.r.phase,'quiet')
 assert.equal(t.r.struck(123),false)
})
