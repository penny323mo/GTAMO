import test from 'node:test'
import assert from 'node:assert/strict'
import {Delivery,thanks,wage} from '../src/life/delivery.ts'

function town(){
  const said=[],notes=[];let cash=0
  const curb={room:()=>true,paved:()=>true,floor:()=>0,say:l=>said.push(...l.map(x=>x[1])),earn:n=>{cash+=n},note:t=>notes.push(t)}
  const sim={actors:[],take(p){const i=this.actors.indexOf(p);if(i>=0)this.actors.splice(i,1)},*kerbs(at,lo=0,hi=90){for(const d of [20,80])if(d>=lo&&d<=hi){yield {x:at.x+4,z:at.z+d,yaw:0};yield {x:at.x-4,z:at.z-d,yaw:Math.PI}}}}
  const job=new Delivery(curb,()=>.5),bike={x:-500,y:0,z:-200,yaw:0,speed:0,damage:0}
  const run=(s,stars=0,b=bike)=>{for(let i=0;i<s*60;i++)job.step(1/60,sim,b,bike,stars)}
  const to=p=>{bike.x=p.x+2;bike.z=p.z}
  const fetch=()=>{while(job.phase==='idle')run(1);to(job.who);run(1)}
  const bring=()=>{to({x:job.order.to.x+30,z:job.order.to.z});run(.1);assert.ok(job.who,'somebody waits at the door');to(job.who);run(1)}
  return {job,bike,sim,run,to,fetch,bring,said,notes,cash:()=>cash}
}
test('a meal is fetched at the kerb, carried across town and paid for at the door',()=>{
  const t=town();t.run(4);assert.equal(t.job.phase,'fetch');t.bike.speed=12;t.to(t.job.who);t.run(1);assert.equal(t.job.phase,'fetch','not in passing')
  t.bike.speed=0;t.run(1);assert.equal(t.job.phase,'carry');const o=t.job.order;t.bring()
  assert.equal(t.job.phase,'idle');assert.equal(t.job.streak,1);assert.ok(t.cash()>wage(o.metres,0));assert.match(t.notes.at(-1),/外賣費/)
})
test('cold or spilt food pays less and ends the run; a run of warm ones pays more',()=>{
  const t=town();t.fetch();t.bring();t.fetch();const o=t.job.order;t.run(o.allowed+1);t.bring();assert.equal(t.job.streak,0);assert.match(t.said.at(-1),/凍/)
  const u=town();u.fetch();for(const d of [.1,.2]){u.bike.damage=d;u.run(.1)}assert.equal(u.job.order.spilt,2);u.bring();assert.equal(u.job.streak,0)
  assert.ok(wage(900,4)>wage(900,0));assert.ok(thanks(50,60,0)>thanks(50,60,1));assert.equal(thanks(0,60,0),0)
})
test('no door opens with the police behind, and leaving the bike gives the order up',()=>{
  const t=town();t.fetch();t.to(t.job.order.to);t.run(.1);t.to(t.job.who);t.run(2,1);assert.equal(t.cash(),0);assert.equal(t.job.phase,'carry')
  t.run(21,0,null);assert.equal(t.job.phase,'idle');t.bike.z+=400;t.run(.1,0,null);assert.equal(t.sim.actors.length,0)
})
