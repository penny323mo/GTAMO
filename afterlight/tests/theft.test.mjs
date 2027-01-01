import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Theft,finders} from '../src/life/theft.ts'

function town(){
 const said=[],notes=[];let cash=0
 const street={room:()=>true,paved:()=>true,floor:()=>0,clear:()=>true,say:l=>said.push(...l.map(x=>x[1])),earn:n=>{cash+=n},note:t=>notes.push(t),report(){assert.fail()}}
 const sim={actors:[],take(p){const i=this.actors.indexOf(p);if(i>=0)this.actors.splice(i,1)},*kerbs(at,near,far){yield {x:at.x+5,z:at.z,yaw:1.5};yield {x:at.x-9,z:at.z,yaw:1.5}}}
 const run={car:undefined,stopped:false,lost:false,tries:0,start(me){this.tries++;this.car={x:me.x,z:me.z+40,y:0,yaw:0};return true},step(dt){if(!this.stopped)this.car.z+=12*dt},clear(){this.car=undefined;this.stopped=this.lost=false}}
 const t=new Theft(street,run,()=>.5),me={x:0,y:0,z:0,yaw:0,speed:8,driving:true}
 const go=(s,each,free=true)=>{for(let i=0;i<s*60;i++){each?.();t.step(1/60,sim,me,free);for(const a of [...sim.actors])a.advance(1/60,i/60,me,[],sim.actors.filter(o=>o!==a),[])}}
 return {t,me,sim,run,said,notes,go,cash:()=>cash}
}
const begin=q=>{for(let i=0;i<400&&q.t.phase!=='chase';i++)q.go(1);assert.equal(q.t.phase,'chase')}
test('a car is stolen in front of a driver; run down, the owner pays and the thief bolts',()=>{
 const q=town();begin(q);assert.ok(q.said.some(s=>s.includes('偷車')));assert.equal(q.sim.actors.length,1);const z=q.t.owner.z;q.go(4,()=>{q.me.z=q.run.car.z-12});assert.ok(q.t.owner.z>z+8,'runs after it')
 q.run.stopped=true;q.go(.1);assert.equal(q.cash(),finders);assert.equal(q.t.returned,1);assert.ok(!q.t.active);assert.ok(q.t.struck(q.t.thief.id));assert.ok(q.run.car,'the car stays at the kerb')
 q.me.z+=200;q.go(.5);assert.equal(q.run.car,undefined);assert.equal(q.sim.actors.length,0);assert.equal(q.t.phase,'quiet')
})
test('nobody has to chase it',()=>{const q=town();begin(q);q.go(60);assert.equal(q.t.phase,'quiet');assert.equal(q.t.missed,1);assert.equal(q.cash(),0)})
test('it happens only to somebody driving with nothing else to do, and looking for a street is not tried every picture',()=>{
 const q=town();q.me.driving=false;q.go(300);assert.equal(q.run.tries,0);q.me.driving=true;q.go(60,undefined,false);assert.equal(q.run.tries,0)
 q.run.start=function(){this.tries++;return false};q.go(30);assert.ok(q.run.tries>=3&&q.run.tries<=6)
 const r=town();begin(r);r.go(.1,undefined,false);assert.equal(r.t.phase,'quiet');assert.equal(r.run.car,undefined)
})
