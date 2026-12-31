import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Traffic} from '../src/life/traffic.ts'
const n=(i,j)=>i*5+j+1,roads=[]
for(let j=0;j<5;j++)for(const across of [true,false])roads.push({id:100+j*2+(across?0:1),kind:'residential',zh:'',pt:'',width:9,widthSource:'mapped',lanes:2,
 points:[0,1,2,3,4].map(i=>across?[i*60,j*60]:[j*60,i*60]),nodes:[0,1,2,3,4].map(i=>across?n(i,j):n(j,i)),oneway:false,bridge:false,tunnel:false,layer:0,access:'',maxspeed:50})
const district={id:'grid',roads,paths:[],buildings:[],land:[],water:[],parks:[],crossings:[],signals:[],lights:[],lines:[],labels:[],restrictions:[]}
test('a street the player arrives in already has its share of the traffic, spaced out, and it keeps moving',()=>{
 const seen=(x,z)=>Math.abs(z-120)<8,me={x:120,y:0,z:126,yaw:0,speed:0,driving:false}
 const t=new Traffic(district,[],new Map(),[],{x:120,z:120},{cars:20,people:56,crossing:0,standing:true})
 t.inSight=seen;t.step(1/60,me)
 const view=()=>t.cars.filter(c=>seen(c.x,c.z)&&Math.hypot(c.x-120,c.z-120)<105)
 const first=view();assert.ok(first.length>=5,first.length+' in view on arrival');assert.ok(t.cars.length<=20)
 for(const a of first){assert.ok(Math.hypot(a.x-120,a.z-120)>10);for(const b of first)if(a!==b)assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>9)}
 assert.equal(new Set(t.cars.map(c=>c.id)).size,t.cars.length)
 const still=new Map();let worst=0
 for(let i=0;i<60*90;i++){t.step(1/60,me);for(const c of t.cars){const s=Math.abs(c.speed)<.2?(still.get(c.id)??0)+1/60:0;still.set(c.id,s);worst=Math.max(worst,s)}}
 assert.ok(worst<45,'stood for '+worst)
})
