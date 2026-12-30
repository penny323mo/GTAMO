import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Traffic} from '../src/life/traffic.ts'

const road={id:100,kind:'residential',zh:'',pt:'',width:11,widthSource:'mapped',lanes:2,points:[0,1,2,3,4,5,6].map(i=>[i*60,0]),nodes:[1,2,3,4,5,6,7],oneway:false,bridge:false,tunnel:false,layer:0,access:'',maxspeed:50}
const district={id:'one',roads:[road],paths:[],buildings:[],land:[],water:[],parks:[],crossings:[],signals:[],lights:[],lines:[],labels:[],restrictions:[]}
const blow=o=>({x:0,z:0,yaw:0,vx:0,vz:0,spin:0,hold:14,hard:true,age:0,fallen:0,side:1,...o})
const me={x:180,y:0,z:14,yaw:0,speed:0,driving:false}
const street=()=>{const t=new Traffic(district,[],new Map(),[],{x:180,z:14},{cars:6,people:0,crossing:0});t.openAt=()=>true;for(let i=0;i<120;i++)t.step(1/60,me);return t}
test('a driver who was hit hard waits, then really drives on',()=>{
 const t=street(),c=t.cars.filter(c=>c.kind==='car').sort((a,b)=>Math.abs(a.x-180)-Math.abs(b.x-180))[0]
 assert.ok(c)
 c.knock=blow({vx:Math.sin(c.yaw)*4,vz:Math.cos(c.yaw)*4+1.5,spin:.8})
 const from=c.distance;for(let i=0;i<60*13;i++)t.step(1/60,me)
 assert.ok(c.distance-from<1,'still shaken')
 for(let i=0;i<60*14;i++)t.step(1/60,me)
 assert.ok(!t.cars.includes(c)||c.distance-from>30,'only '+(c.distance-from)+' m')
})
test('traffic goes round a motorcycle left lying in the road',()=>{
 const t=street(),lead=t.cars.find(c=>Math.sin(c.yaw)>.9&&c.x>120&&c.x<240)??t.cars[0],way=Math.sign(Math.sin(lead.yaw))
 lead.kind='bike';lead.knock=blow({fallen:1,hold:0})
 const x=lead.x;let passed=0;const before=new Set(t.cars.filter(c=>(c.x-x)*way<-6&&Math.sin(c.yaw)*way>.5).map(c=>c.id))
 for(let i=0;i<60*40;i++){t.step(1/60,me)
  for(const c of t.cars)if(c!==lead&&Math.sin(c.yaw)*way>.5){if((c.x-x)*way<-6)before.add(c.id);else if((c.x-x)*way>6&&before.delete(c.id))passed++}}
 assert.ok(t.cars.includes(lead));assert.ok(passed>=1,'nobody got past')
})
