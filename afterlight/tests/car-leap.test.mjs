import test from 'node:test'
import assert from 'node:assert/strict'
import {CarLeap,driverHurt,overRail} from '../src/sim/car-leap.ts'

const car=(o={})=>({x:0,y:8,z:0,yaw:0,speed:0,length:4.5,width:1.8,damage:0,impact:0,limping:false,wear:{harm:v=>v*.02},...o})
/** A deck 8 m up that ends at z=10, with a railing there; a street or the sea below. */
const world=(below,rail=true)=>({ground:(x,z,y)=>z<10&&y>6?{kind:'road',y:8}:below,solids:(c,h,f)=>{if(rail&&Math.abs(c.z-10)<h.z+.2)f({x:0,z:10,width:60,depth:.3,yaw:0,base:7.9,height:1.2,rail:true})},move:(m,x,z)=>({x,z})})
const dt=1/60
const fall=(l,m,w,most=600)=>{let n=0;while(l.state==='air'&&n++<most)l.step(m,w,dt);return n}

test('a fast car goes over a railing and comes down hurt on the street below',()=>{
  const w=world({kind:'road',y:0}),m=car({z:7.6,speed:18}),l=new CarLeap();assert.ok(l.ahead(m,w));const n=fall(l,m,w)
  assert.equal(l.state,'ground');assert.equal(m.y,0);assert.ok(n>70&&n<150,'ticks '+n);assert.ok(m.z>20&&m.z<45,'landed at '+m.z);assert.ok(m.damage>.15,'damage '+m.damage);assert.ok(l.blow>10)
})
test('a slow car is held, and so is one beside a railing between two carriageways',()=>{
  assert.ok(!new CarLeap().ahead(car({z:7.6,speed:overRail-1}),world({kind:'road',y:0})));assert.ok(!new CarLeap().ahead(car({z:7.6,speed:25}),world({kind:'road',y:8})))
  assert.ok(!new CarLeap().ahead(car({z:8.5,speed:20,yaw:Math.PI/2}),world({kind:'road',y:0})),'along the rail')
})
test('a railing on level ground gives way to a hop, a wall behind it does not',()=>{
  const w=world({kind:'land',y:8}),m=car({z:7.6,speed:16}),l=new CarLeap();assert.ok(l.ahead(m,w));fall(l,m,w);assert.equal(m.y,8);assert.ok(m.z>14)
  const own=w.solids;w.solids=(c,h,f)=>{own(c,h,f);if(c.z>11)f({x:0,z:13,width:30,depth:3,yaw:0,height:20})};assert.ok(!new CarLeap().ahead(car({z:7.6,speed:16}),w))
})
test('with one wheel on the quay it stands, with none it falls, floats and sinks',()=>{
  const w={...world({kind:'sea',y:-1.5},false),ground:(x,z)=>z<10?{kind:'land',y:0}:{kind:'sea',y:-1.5}},l=new CarLeap(),m=car({y:0,z:10.5,speed:6});assert.ok(!l.over(m,w));m.z=12;assert.ok(l.over(m,w));fall(l,m,w)
  assert.equal(l.state,'afloat');let top=-9;for(let i=0;i<60;i++){l.step(m,w,dt);top=Math.max(top,m.y)}assert.ok(top>-3,'floats at '+top);for(let i=0;i<500;i++)l.step(m,w,dt);assert.ok(m.y<-7,'sunk to '+m.y);assert.ok([m.x,m.y,m.z].every(Number.isFinite))
})
test('the driver feels a fall by its height, less in water',()=>{
  const v=h=>Math.sqrt(2*9.81*h);assert.equal(driverHurt(v(4),false),0);assert.ok(driverHurt(v(10.4),false)>20&&driverHurt(v(10.4),false)<45);assert.ok(driverHurt(v(26),false)>=100);assert.ok(driverHurt(v(26),true)<50)
})
