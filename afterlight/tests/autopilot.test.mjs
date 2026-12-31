import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DrivePilot,Progress,WalkPilot,detour} from '../src/sim/autopilot.ts'
const dt=1/60,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
function walk(route,{free=()=>true,cars=()=>[],open=()=>true,limit=120}={}){
 const p={x:route[0][0],z:route[0][1],yaw:0,speed:0},pilot=new WalkPilot(route)
 for(let t=0;t<limit;t+=dt){
  const n=pilot.step(p,{free,open,cars:cars(t,p)},dt)
  if(typeof n==='string')return {n,t,p}
  p.speed=n.push*1.55;p.yaw=n.yaw
  const x=p.x+Math.sin(n.yaw)*p.speed*dt,z=p.z+Math.cos(n.yaw)*p.speed*dt
  if(free(x,z)){p.x=x;p.z=z}
 }
 return {n:'late',t:limit,p}
}
test('he walks a bent way to its end',()=>{
 const r=walk([[0,0],[0,20],[15,20]]);assert.equal(r.n,'there');assert.ok(Math.hypot(r.p.x-15,r.p.z-20)<1.3&&r.t<27,'t '+r.t)
})
test('he goes round a wall across the way instead of pushing at it',()=>{
 const free=(x,z)=>!(z>9&&z<10.5&&x>-5&&x<3)
 const r=walk([[0,0],[0,20]],{free});assert.equal(r.n,'there');assert.ok(r.t<24,'t '+r.t+' '+r.p.x+' '+r.p.z)
 assert.ok(detour({x:0,z:0},{x:0,z:8},(x,z)=>Math.hypot(x,z)<1)===undefined,'walled in')
})
test('he gives up on a way that is shut, rather than pushing for ever',()=>{
 const r=walk([[0,0],[0,40]],{free:(x,z)=>!(z>9&&z<10)});assert.equal(r.n,'stuck');assert.ok(r.t<40)
})
test('he finds the mouth of a railed ramp that lies behind him, farther off than a detour looks',()=>{
 // Rails on three sides, as at the ramp by Alameda Dr. Carlos d'Assumpção; open 28 m back.
 const rail=(x,z)=>z>-28&&z<1.7&&Math.abs(Math.abs(x)-2)<.35||Math.abs(x)<2.35&&z>1&&z<1.7
 let calls=0,most=0,last=0;const free=(x,z)=>{calls++;return !rail(x,z)}
 const r=walk([[0,0],[0,40]],{free,cars:()=>{most=Math.max(most,calls-last);last=calls;return []}})
 assert.equal(r.n,'there',r.n+' '+r.p.x+' '+r.p.z);assert.ok(r.t<90,'t '+r.t)
 assert.ok(most<4000,'looks in one tick '+most)
})
test('he lets a car go by, yet a steady stream does not hold him for good',()=>{
 let near=Infinity
 const one=walk([[0,0],[0,20]],{cars:(t,p)=>{const c={x:-30+9*t,z:8,yaw:Math.PI/2,speed:9};if(Math.abs(p.z-8)<1)near=Math.min(near,Math.abs(p.x-c.x));return [c]}})
 assert.equal(one.n,'there');assert.ok(near>2.6,'near '+near)
 // Drivers who brake for whoever is in front of them, one after another.
 const list=Array.from({length:40},(_,i)=>({x:-12-i*13,z:8,yaw:Math.PI/2,speed:7}))
 const many=walk([[0,0],[0,20]],{cars:(t,p)=>{list.forEach((c,i)=>{const lead=list[i-1],gap=Math.min(p.z>6&&p.z<10&&c.x<p.x?p.x-c.x-3.5:99,lead?lead.x-c.x-6:99);const want=gap<c.speed*c.speed/8+1?0:7;c.speed+=Math.max(-5*dt,Math.min(3*dt,want-c.speed));c.x+=c.speed*dt});return list}})
 assert.equal(many.n,'there');assert.ok(many.t<40,'t '+many.t)
})
test('he goes round a car that has stopped across his way, without pushing at it',()=>{
 for(const yaw of [0,.6,1.57,2.67]){
  const car={x:.3,z:10,yaw,speed:0},inside=(x,z,m)=>{const dx=x-car.x,dz=z-car.z,s=Math.sin(yaw),c=Math.cos(yaw);return Math.abs(dx*c-dz*s)<.95+m&&Math.abs(dx*s+dz*c)<2.4+m}
  const p={x:0,z:0,yaw:0,speed:0},pilot=new WalkPilot([[0,0],[0,20]]);let end,t=0
  for(;t<60&&!end;t+=dt){
   const n=pilot.step(p,{free:()=>true,open:(x,z)=>!inside(x,z,.35),cars:[car]},dt)
   if(typeof n==='string'){end=n;break}
   p.speed=1.55*n.push;const x=p.x+Math.sin(n.yaw)*p.speed*dt,z=p.z+Math.cos(n.yaw)*p.speed*dt
   if(!inside(x,z,.05)){p.x=x;p.z=z}
  }
  assert.equal(end,'there','yaw '+yaw);assert.ok(t<30,'yaw '+yaw+' took '+t)
 }
})
function drive(route,{cars=[],signals=()=>[],limit=90}={}){
 const m={x:route[0][0],z:route[0][1],yaw:Math.atan2(route[1][0]-route[0][0],route[1][1]-route[0][1]),speed:0},pilot=new DrivePilot(route),seen=[];let off=0,close=Infinity
 for(let t=0;t<limit;t+=dt){
  const n=pilot.step(m,{cars,people:[],signals:signals(t)},dt)
  if(typeof n==='string')return {n,t,m,off,close,seen}
  m.speed+=(n.brake?-Math.sign(m.speed)*Math.min(Math.abs(m.speed),6*dt):(n.forward??0)*4*dt)
  m.yaw=wrap(m.yaw-(n.right??0)*Math.min(1,Math.abs(m.speed)/6)*Math.sign(m.speed)*1.1*dt)
  m.x+=Math.sin(m.yaw)*m.speed*dt;m.z+=Math.cos(m.yaw)*m.speed*dt
  off=Math.max(off,pilot.astray);for(const c of cars)close=Math.min(close,Math.hypot(c.x-m.x,c.z-m.z));seen.push([t,m.z,m.speed])
 }
 return {n:'late',t:limit,m,off,close,seen}
}
test('the car takes a corner in its lane and stops at the end',()=>{
 const route=[[0,0],[0,72],[.8,76],[4,79.2],[8,80],[80,80]],r=drive(route)
 assert.equal(r.n,'there');assert.ok(r.off<2.3,'off '+r.off);assert.ok(Math.abs(r.m.speed)<.2&&Math.hypot(r.m.x-80,r.m.z-80)<5);assert.ok(r.t<35,'t '+r.t)
})
test('it waits at a red lamp and goes on at green',()=>{
 const r=drive([[0,0],[0,120]],{signals:t=>[{x:3,z:60,yaw:0,state:t<20?'red':'green'}]})
 assert.equal(r.n,'there');const at=r.seen.find(([t])=>t>19.5);assert.ok(at[1]<59&&at[1]>48&&at[2]<.5,String(at))
})
test('it goes round a car left standing in the lane without touching it',()=>{
 const r=drive([[0,0],[0,120]],{cars:[{x:0,z:50,yaw:0,speed:0}]})
 assert.equal(r.n,'there');assert.ok(r.close>1.95,'close '+r.close)
})
test('progress never skips to a street that only passes near by',()=>{
 const w=new Progress([[0,0],[0,100],[6,100],[6,0]]);w.update({x:3,z:10});assert.ok(w.left>150)
})
