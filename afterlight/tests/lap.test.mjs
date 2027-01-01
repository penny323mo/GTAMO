import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import zlib from 'node:zlib'
import {Lap,medals,readBest,stopwatch} from '../src/life/lap.ts'
import {drivable} from '../src/world/network.ts'
import {refineMarineRoads} from '../src/world/marine-roads.ts'
import {along,course,gates,lapLength,stretch} from '../src/world/circuit.ts'

const city=JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const off=(x,z)=>{let m=Infinity;for(const r of city.roads)for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i],l=(b[0]-a[0])**2+(b[1]-a[1])**2||1,t=Math.max(0,Math.min(1,((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/l));m=Math.min(m,Math.hypot(x-a[0]-t*(b[0]-a[0]),z-a[1]-t*(b[1]-a[1]))-(r.width??6)/2)}return m}
const shelf=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}}
const car=()=>{const s=along(0);return {x:s.x,z:s.z,yaw:s.yaw,speed:0,kind:'car'}}
const club=store=>{const said=[];let cash=0;return {said,store,earn(n){cash+=n},note(t){said.push(t)},get cash(){return cash}}}
const ride=(lap,m,metres=22,dt=.1)=>{for(let i=0;i<40;i++)lap.step(.1,m);for(let d=0;lap.active&&d<lapLength+60;d+=metres*dt){const p=along(Math.min(d,lapLength));Object.assign(m,p);lap.step(dt,m)}}

test('the course is the real circuit, on the map’s roads all the way round',()=>{
  assert.ok(lapLength>5400&&lapLength<6400,'length '+lapLength);assert.deepEqual(course[0],course.at(-1))
  for(let m=0;m<lapLength;m+=20){const p=along(m);assert.ok(off(p.x,p.z)<5,`off the road by ${off(p.x,p.z).toFixed(1)} at ${m}`)}
  for(const [i,g] of gates.entries()){assert.ok(off(g.x,g.z)<3,g.zh);if(i)assert.ok(g.at-gates[i-1].at>60,g.zh)}
  assert.ok(stretch(300,900).length>=2)
})
test('the lap never runs against a one-way street',()=>{
  const roads=refineMarineRoads(city.roads).filter(r=>drivable(r)&&!['footway','steps','path','pedestrian','cycleway'].includes(r.kind)),wrong=[]
  for(let m=10;m<lapLength;m+=12){
    const p=along(m),dx=Math.sin(p.yaw),dz=Math.cos(p.yaw);let fits=false,near=false
    for(const r of roads)for(let i=1;i<r.points.length;i++){
      const a=r.points[i-1],b=r.points[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!l)continue
      const t=Math.max(0,Math.min(1,((p.x-a[0])*(b[0]-a[0])+(p.z-a[1])*(b[1]-a[1]))/l/l)),d=Math.hypot(a[0]+t*(b[0]-a[0])-p.x,a[1]+t*(b[1]-a[1])-p.z)
      if(d>(r.width??6)/2+1)continue
      near=true;const dot=((b[0]-a[0])*dx+(b[1]-a[1])*dz)/l;if(r.oneway?dot>-.2:true)fits=true
    }
    if(!near||!fits)wrong.push(Math.round(m)+' '+Math.round(p.x)+','+Math.round(p.z))
  }
  assert.deepEqual(wrong,[])
})
test('a lap counts down, takes every gate in turn, pays once for a medal and keeps the record',()=>{
  const c=club(shelf()),lap=new Lap(c),m=car()
  assert.ok(lap.offer(m,0).ready);assert.ok(!lap.offer({...m,yaw:m.yaw+Math.PI},0).ready);assert.ok(!lap.offer(m,2).ready);assert.equal(lap.offer({...m,x:m.x+60},0),undefined)
  assert.ok(lap.start(m,0));m.speed=9;lap.step(.1,m);assert.equal(m.speed,0);assert.equal(lap.task,'預備 3')
  ride(lap,m,24);assert.ok(!lap.active);assert.ok(Math.abs(lap.best.time-lapLength/24)<4);assert.equal(lap.best.splits.length,gates.length);assert.equal(c.cash,medals[0].pay)
  assert.ok(readBest(c.store).time===lap.best.time)
  Object.assign(m,car());assert.ok(lap.start(m,0));ride(lap,m,24);assert.equal(c.cash,medals[0].pay*1.2)
  Object.assign(m,car());lap.start(m,0);ride(lap,m,10);assert.equal(c.cash,medals[0].pay*1.2);assert.ok(c.said.some(t=>t.includes('未夠快')))
})
test('nobody cuts the course, and leaving the car or an arrest ends it',()=>{
  const c=club(shelf()),lap=new Lap(c),m=car();lap.start(m,0);for(let i=0;i<40;i++)lap.step(.1,m)
  const far=gates[5];Object.assign(m,{x:far.x,z:far.z});lap.step(.1,m);assert.equal(lap.next,0);Object.assign(m,{x:gates.at(-1).x,z:gates.at(-1).z});lap.step(.1,m);assert.equal(lap.next,0)
  for(let i=0;i<240;i++)lap.step(.1);assert.ok(lap.active);for(let i=0;i<20;i++)lap.step(.1);assert.ok(!lap.active)
  Object.assign(m,car());lap.start(m,0);lap.step(.1,m,true);assert.ok(!lap.active);assert.equal(c.cash,0)
})
test('a spoilt record is ignored',()=>{const s=shelf();s.setItem('gtamo.lap.v1','{"time":3,"splits":[]}');assert.equal(readBest(s),undefined);assert.equal(stopwatch(83.47),'1:23.4')})
