import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Fares,meter,near,stops,tip} from '../src/life/fares.ts'

function town(){
 const said=[],notes=[];let cash=0
 const curb={room:()=>true,paved:()=>true,floor:()=>0,say:l=>said.push(...l.map(x=>x[1])),earn:n=>{cash+=n},note:t=>notes.push(t)}
 const sim={actors:[],take(p){const i=this.actors.indexOf(p);if(i>=0)this.actors.splice(i,1)},*kerbs(at){yield {x:at.x+4,z:at.z+80,yaw:0};yield {x:at.x-4,z:at.z-80,yaw:Math.PI}}}
 const fares=new Fares(curb,()=>.5),cab={x:-500,y:0,z:-200,yaw:0,speed:0,damage:0}
 const run=(s,stars=0,c=cab)=>{for(let i=0;i<s*60;i++){fares.step(1/60,sim,c,cab,stars);for(const a of [...sim.actors])a.advance(1/60,i/60,{...cab,driving:true,width:1.8,length:4.4,kind:'car'},[],[],[])}}
 return {fares,cab,sim,run,said,notes,cash:()=>cash}
}
const pickUp=t=>{t.run(4);assert.equal(t.fares.phase,'waiting');t.cab.x=t.fares.caller.x-3.5;t.cab.z=t.fares.caller.z;t.run(8);assert.equal(t.fares.phase,'riding')}
test('somebody ahead hails the cab, gets in on foot, and pays at the door of the place they asked for',()=>{
 const t=town();pickUp(t);assert.equal(t.sim.actors.length,0)
 const to=t.fares.target;t.cab.speed=14;t.cab.x=to.x;t.cab.z=to.z;t.run(1);assert.equal(t.cash(),0,'not out of a moving car')
 t.cab.speed=0;t.run(1);assert.ok(t.cash()>=21);assert.equal(t.fares.trips,1);assert.equal(t.sim.actors.length,1);assert.match(t.notes.at(-1),/車資/)
 t.cab.z+=200;t.run(1);assert.equal(t.sim.actors.filter(a=>a!==t.fares.caller).length,0)
})
test('driving past costs nothing, and leaving the cab gives the fare up',()=>{
 const t=town();t.run(4);t.cab.z+=400;t.run(1);assert.equal(t.fares.phase,'idle');assert.equal(t.cash(),0)
 const u=town();pickUp(u);u.run(16,0,null);assert.equal(u.fares.phase,'idle');assert.equal(u.cash(),0)
})
test('a passenger wants out when the police come, and a knock costs part of the tip',()=>{
 const t=town();pickUp(t);t.run(1,2);assert.equal(t.fares.phase,'idle');assert.equal(t.cash(),0)
 const u=town();pickUp(u);u.cab.damage=.1;u.run(.1);assert.equal(u.fares.job.knocks,1);assert.match(u.said.at(-1),/小心/)
 assert.ok(tip(60,90,0)>tip(60,90,1));assert.equal(tip(0,90,0),0);assert.ok(meter(1200)>meter(300))
})
test('every stop lies on a street a car can use',async()=>{
 const {readFileSync}=await import('node:fs'),{gunzipSync}=await import('node:zlib')
 const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
 for(const s of stops){
  let best=1e9
  for(const r of city.roads)if(!r.tunnel&&!r.bridge)for(let i=1;i<r.points.length;i++){
   const [a,b]=[r.points[i-1],r.points[i]],dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((s.x-a[0])*dx+(s.z-a[1])*dz)/l))
   best=Math.min(best,Math.hypot(s.x-a[0]-t*dx,s.z-a[1]-t*dz))
  }
  assert.ok(best<near/4,s.zh+' '+best)
 }
})
