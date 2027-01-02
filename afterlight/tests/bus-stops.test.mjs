import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {operatorOf,routesOf,stopKerb,waiting} from '../src/world/bus-stops.ts'
import {waitForBus} from '../src/life/standing.ts'
import {Traffic} from '../src/life/traffic.ts'
import {busStops} from '../src/city/bus-stops.ts'
import {drain} from '../src/world/steps.ts'

const map=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const sanMaLou=map.stops.filter(s=>s.zh.startsWith('新馬路/'))
test('the four stops of San Ma Lo stand at its kerbs, on both sides, and are the busiest in town',()=>{
 assert.equal(sanMaLou.length,4)
 const kerbs=sanMaLou.map(s=>stopKerb(s,map.roads))
 for(const [i,k] of kerbs.entries()){
  assert.ok(k&&Math.hypot(k.x-sanMaLou[i].p[0],k.z-sanMaLou[i].p[1])<9,sanMaLou[i].zh)
  // The pavement is on the left of the way the bus goes.
  assert.ok(Math.abs(k.nx-k.uz)<1e-9&&Math.abs(k.nz+k.ux)<1e-9||map.roads.some(r=>r.oneway))
  assert.ok(waiting(k.id)>=16);assert.ok(k.routes.length)
 }
 assert.ok(map.stops.every(s=>waiting(s.id)<=22)&&map.stops.filter(s=>waiting(s.id)>11).length===4)
 assert.ok(kerbs.every(k=>k.covered),'under the houses on pillars')
 assert.ok(routesOf(2165427716).includes('33'))
})
test('people at a stop pack round the pole, leave a lane to walk through and look for the bus',()=>{
 const line={x:0,z:0,ux:1,uz:0,length:3,min:-.2,max:.2}
 // Pavement from the kerb at z=0 to the wall at z=-3.6.
 const list=waitForBus(line,1,20,7,(x,z)=>z<-.3&&z>-3.5)
 assert.equal(list.length,20)
 for(const [i,a] of list.entries()){
  assert.ok(a.side<1.5||a.side>2.55,'in the lane at '+a.side)
  for(const b of list.slice(i+1))assert.ok(Math.hypot(a.along-b.along,a.side-b.side)>=.56)
 }
 const up=list.filter(p=>Math.sin(p.yaw)<0).length
 assert.ok(up>=14,up+' of 20 look up the street')
 assert.ok(waitForBus(line,1,20,7,(x,z)=>z<-.3&&z>-1).every(p=>p.side<1),'a narrow pavement takes one row')
})
test('a street with a bus stop has its crowd on arrival and keeps it',()=>{
 const road={id:100,kind:'secondary',zh:'',pt:'',width:9,widthSource:'mapped',lanes:2,points:[[0,120],[240,120]],nodes:[1,2],oneway:false,bridge:false,tunnel:false,layer:0,access:'',maxspeed:50}
 const district={id:'grid',roads:[road],paths:[],buildings:[],land:[],water:[],parks:[],crossings:[],signals:[],lights:[],lines:[],labels:[],restrictions:[],stops:[{id:2165427716,zh:'新馬路/華僑',pt:'',p:[120,114]}]}
 const move=(d,o)=>({...d,roads:d.roads.map(r=>({...r,points:r.points.map(([x,z])=>[x+o,z])})),stops:d.stops.map(s=>({...s,p:[s.p[0]+o,s.p[1]]}))})
 const d=move(district,1000),t=new Traffic(d,[],new Map(),[],{x:1120,z:120},{cars:0,people:90,crossing:0,standing:true}),me={x:1120,y:0,z:128,yaw:0,speed:0,driving:false}
 t.inSight=()=>true
 const there=()=>t.people.filter(p=>Math.hypot(p.x-1120,p.z-114)<9).length
 t.step(1/60,me);assert.ok(there()>=16,there()+' waiting')
 for(let i=0;i<60*20;i++)t.step(1/60,me)
 assert.ok(there()>=16,there()+' left after a while')
})
test('each pole has a solid and its boards can be read from both ways along the street',()=>{
 const k=stopKerb(sanMaLou[0],map.roads),{group,solids}=drain(busStops([k]))
 assert.equal(solids.length,1);assert.ok(Math.hypot(solids[0].x-k.x,solids[0].z-k.z)<.5);assert.ok(group.children.length>=1)
})
test('a bus calls at the stop, some get on and others get off, and the crowd is still there afterwards',()=>{
 const road=(id,z)=>({id,kind:'secondary',zh:'',pt:'',width:9,widthSource:'mapped',lanes:2,points:[[0,z],[240,z]],nodes:[id*2,id*2+1],oneway:false,bridge:false,tunnel:false,layer:0,access:'',maxspeed:50})
 const district={id:'grid',roads:[road(100,120)],paths:[],buildings:[],land:[],water:[],parks:[],crossings:[],signals:[],lights:[],lines:[],labels:[],restrictions:[],stops:[{id:2165427716,zh:'新馬路/華僑',pt:'',p:[120,114]}]}
 const d={...district,roads:district.roads.map(r=>({...r,points:r.points.map(([x,z])=>[x+1000,z])})),stops:district.stops.map(s=>({...s,p:[s.p[0]+1000,s.p[1]]}))}
 let boarded=0,pulled=0
 for(const at of [1075,1100,1120]){
  const t=new Traffic(d,[],new Map(),[],{x:at,z:120},{cars:8,people:90,crossing:0,standing:true}),me={x:at,y:0,z:131,yaw:0,speed:0,driving:false}
  t.inSight=()=>true
  for(let i=0;i<60*50;i++){
   t.step(1/60,me)
   for(const c of t.cars)if(c.kind==='bus'&&c.stopId===2165427716){
    pulled++
    // The door is at the kerb, a step short of the pole.
    const x=c.x+Math.sin(c.yaw)*3.74,pole=t.footways.find(f=>f.halt)
    assert.ok(Math.abs(x-pole.x)<2.2,'door '+(x-pole.x)+' from the pole')
   }
   boarded=Math.max(boarded,...t.cars.map(c=>c.boardings))
  }
  const n=t.people.filter(p=>p.plan.halt).length
  assert.ok(n>=14,n+' at the stop at the end')
 }
 assert.ok(pulled>300,pulled+' steps at the stop');assert.ok(boarded>=2,boarded+' got on')
})
test('people at a stop who take fright run from where they stand',()=>{
 const road={id:100,kind:'secondary',zh:'',pt:'',width:9,widthSource:'mapped',lanes:2,points:[[1000,120],[1240,120]],nodes:[1,2],oneway:false,bridge:false,tunnel:false,layer:0,access:'',maxspeed:50}
 const d={id:'grid',roads:[road],paths:[],buildings:[],land:[],water:[],parks:[],crossings:[],signals:[],lights:[],lines:[],labels:[],restrictions:[],stops:[{id:2165427716,zh:'',pt:'',p:[1120,114]}]}
 const t=new Traffic(d,[],new Map(),[],{x:1120,z:120},{cars:0,people:90,crossing:0,standing:true}),me={x:1120,y:0,z:130,yaw:0,speed:0,driving:false}
 t.inSight=()=>true;t.step(1/60,me)
 const who=t.people.filter(p=>p.plan.halt);assert.ok(who.length>10)
 for(const p of who){const {x,z}=p;p.alarm({x:1120,z:118},6);t.step(1/60,me);assert.ok(Math.hypot(p.x-x,p.z-z)<.2,'jumped '+Math.hypot(p.x-x,p.z-z))}
 for(let i=0;i<240;i++)t.step(1/60,me)
 assert.ok(who.filter(p=>Math.hypot(p.x-1120,p.z-114)>6).length>who.length/2)
})

test('most TCM buses are the newer orange ones, whatever step the car numbers come in',async()=>{
 const {cityBus}=await import('../src/life/street-life.ts'),{cityPaint}=await import('../src/actors/transit.ts')
 const old=Array.from({length:400},(_,i)=>cityBus('3',2.1e10+i*4)).filter(c=>c===cityPaint.tcmOld).length
 assert.ok(old>20&&old<140,String(old));assert.equal(cityBus('33',2.1e10),cityPaint.transmac)
})
test('each line goes out in the colours of the company that runs it',async()=>{
 const {cityPaint,transit}=await import('../src/actors/transit.ts'),{chassis}=await import('../src/actors/chassis.ts'),{Surface}=await import('../src/actors/mesh.ts')
 for(const r of ['3','11','18','2','28B'])assert.equal(operatorOf(r),'tcm',r)
 for(const r of ['33','26A','4','16','9','5X'])assert.equal(operatorOf(r),'transmac',r)
 const tones=paint=>{const a={body:new Surface(),windows:new Surface(),lamps:new Surface(),rig:chassis('bus'),paint};transit(a,true);const g=a.body.geometry(),c=g.getAttribute('color'),n=new Set();for(let i=0;i<c.count;i++)n.add([c.getX(i),c.getY(i),c.getZ(i)].map(v=>v.toFixed(2)).join());return n}
 const has=(set,r)=>[...set].some(t=>{const [x,y,z]=t.split(',').map(Number);return r(x,y,z)})
 const tcm=tones(cityPaint.tcm),yellow=tones(cityPaint.transmac)
 assert.ok(has(tcm,(r,g,b)=>r>.5&&g<.2&&b<.1)&&has(tcm,(r,g,b)=>r>.7&&g>.7&&b>.7),'orange red and white')
 assert.ok(has(yellow,(r,g,b)=>r>.6&&g>.3&&b<.1)&&has(yellow,(r,g,b)=>r>.7&&g>.7&&b>.7),'yellow and white')
})
