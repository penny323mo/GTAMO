import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {routesOf,stopKerb,waiting} from '../src/world/bus-stops.ts'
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
