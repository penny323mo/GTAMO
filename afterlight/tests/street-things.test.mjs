import test from 'node:test'
import assert from 'node:assert/strict'
import {things,kerbPattern,KerbFittings,drawThing} from '../src/city/street-things.ts'
import {StreetPlan} from '../src/city/street-placement.ts'
test('fittings keep clear of the ends of a street, and guard only real corners',()=>{
 for(let seed=0;seed<300;seed++)for(const len of [5,14,40,90])for(const corners of [[true,true],[false,true],[false,false]]){
  const got=[];kerbPattern(4,len,seed,corners,(a,b,k)=>got.push([a,b,k]))
  for(const [a,b,k] of got){assert.ok(a-things[k].u/2>=4&&a+things[k].u/2<=len+4.2,`${k} ${a} ${len}`);assert.ok(b-things[k].v/2>.18&&b<1)}
  if(!corners[0]&&!corners[1])assert.ok(!got.some(g=>g[2]==='rail'))
 }
})
test('every fitting is drawn inside the size that stops a walker',()=>{
 for(const kind of Object.keys(things))for(let seed=0;seed<8;seed++){let n=0
  const see=(x,y,z,w,h,d)=>{n++;assert.ok([x,y,z,w,h,d].every(Number.isFinite));assert.ok(Math.abs(x)+w/2<things[kind].u/2+.34&&y-h/2>-.06&&y-h/2<2.7,kind)}
  drawThing({box:see,pole:(x,y,z,r,h)=>see(x,y,z,r*2,h,r*2),leaf:(x,y,z,w,h,d)=>see(x,y,z,w*2,h*2,d*2)},{kind,x:0,z:0,yaw:0,seed});assert.ok(n>2)}
})
test('only fittings near the viewer are drawn',()=>{
 const k=new KerbFittings(Array.from({length:200},(_,i)=>({kind:'bin',x:i*10,z:0,yaw:0,seed:i})))
 k.update(0,0);assert.equal(k.shown,8);k.update(3,0);assert.equal(k.shown,8);k.update(1000,0);assert.equal(k.shown,15);k.update(1e5,0);assert.equal(k.shown,0);assert.ok(k.children.every(m=>!m.visible));k.dispose()
})
test('fittings give way to lamps, crossings, walls and the road itself',()=>{
 const road={id:1,kind:'residential',zh:'甲',pt:'A',layer:0,width:8,lanes:2,points:[[0,0],[100,0]],nodes:[1,2]}
 const view={x:50,z:0,district:{roads:[road],buildings:[{points:[[60,5],[80,5],[80,20],[60,20]]}],land:[],water:[],stops:[],crossings:[{id:1,p:[30,0]}]}}
 const plan=new StreetPlan(view),bin=x=>({kind:'bin',x,z:4.9,yaw:0,seed:x})
 plan.collect(view,[{x:10,z:4.9,yaw:0,road}],[],[],[bin(10),bin(20),bin(70),{...bin(40),z:3}, {...bin(30),z:4.6}])
 assert.deepEqual(plan.things.map(t=>t.x),[20]);assert.ok(plan.obstacles.some(o=>o.x===20&&o.height===things.bin.h))
})
test('a waterside railing is continuous',()=>{
 const road={id:1,kind:'residential',zh:'甲',pt:'A',layer:0,width:8,lanes:2,points:[[0,0],[100,0]],nodes:[1,2]}
 const view={x:50,z:0,district:{roads:[road],buildings:[],land:[],water:[],stops:[],crossings:[]}},plan=new StreetPlan(view)
 plan.collect(view,[],[],[],Array.from({length:10},(_,i)=>({kind:'quay',x:20+i*2.4,z:30,yaw:0,seed:i})))
 assert.equal(plan.things.length,10);assert.equal(plan.obstacles.length,10)
})
