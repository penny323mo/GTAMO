import test from 'node:test'
import assert from 'node:assert/strict'
import {Traffic} from '../src/life/traffic.ts'
const {wideWalks}=await import('../src/city/wide-walks.ts').catch(()=>({}))
// One street whose map tag bars walking on the carriageway, a deep pavement with
// flats behind it on one side and open ground on the other.
const street={id:77,kind:'residential',zh:'',pt:'',width:6.2,widthSource:'mapped',lanes:1,points:[[0,0],[130,0]],nodes:[1,2],oneway:true,bridge:false,tunnel:false,layer:0,access:'',foot:'no',maxspeed:50}
const flats=depth=>({id:5,points:[[0,-3.1-depth],[130,-3.1-depth],[130,-60],[0,-60]],height:20,levels:6,base:0})
const town=(depth,extra={})=>({id:'t',roads:[street],paths:[],buildings:[flats(depth)],land:[],water:[],parks:[],crossings:[],signals:[],lights:[],lines:[],labels:[],restrictions:[],...extra})
const room={cars:0,people:120,crossing:0}
const crowd=d=>new Traffic(d,[],new Map(),[],{x:65,z:-6},room).people
test('people walk the pavements of a street where only the carriageway is barred to them',()=>{
 const people=crowd(town(12)),north=people.filter(p=>p.z<-3.1)
 assert.ok(north.length>=8,north.length+' people')
 assert.ok(people.every(p=>p.z<0),'nobody on the side without houses')
 assert.ok(people.some(p=>p.z<-10),'some keep to the shop fronts');assert.ok(people.every(p=>p.z>-15.1),'nobody in the flats')
 assert.equal(crowd(town(12,{buildings:[]})).length,0,'a bare road stays empty')
})
test('a deep pavement gets seats and trees with both ways past them open; a narrow one does not',()=>{
 const any=()=>true,{things,marks}=wideWalks(town(12),any,any,[])
 assert.ok(things.length>=8);assert.ok(new Set(things.map(t=>t.kind)).size>=3);assert.ok(marks.length>=8)
 for(const t of things){assert.ok(t.z<-3.1-1.6&&t.z>-15.1+2.6,t.kind+' '+t.z)}
 for(const m of marks)assert.ok(m.z<-3.1&&m.z>-15.1)
 const slim=wideWalks(town(5),any,any,[]);assert.equal(slim.things.length,0);assert.ok(slim.marks.length>0)
 const path={id:1,points:[[0,-6.7],[130,-6.7]]};assert.equal(wideWalks(town(12,{paths:[path]}),any,any,[]).things.length,0,'kept off a mapped footpath')
})
