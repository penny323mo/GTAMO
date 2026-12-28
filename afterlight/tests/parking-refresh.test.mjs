import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {Physics} from '../src/sim/physics.ts'
import {Walker} from '../src/sim/walk.ts'
import {StreetFleet} from '../src/life/player-fleet.ts'
import {DepotFleet} from '../src/life/depot-fleet.ts'
import {createParked} from '../src/roma/parked.ts'

await Physics.init()
function fixture(t,items,slots){
 const physics=new Physics(),calls=[0,0,0]
 t.after(()=>physics.dispose())
 physics.replace(items,new Set(slots))
 for(const [i,key] of ['createCollider','removeCollider','step'].entries()){
  const original=physics.world[key].bind(physics.world)
  physics.world[key]=(...args)=>{calls[i]++;return original(...args)}
 }
 const count=(create,remove,step)=>{
  assert.deepEqual(calls,[create,remove,step],'created, removed and stepped')
  calls.fill(0)
 }
 return {physics,count,refresh:()=>physics.refreshParking()}
}
const solid=(x,z=0)=>({x,z,width:1.8,depth:4.72,height:1.47,yaw:0})
const lane=(p,x,y=0,z=0)=>p.sight({x:x-5,y:y+.8,z},{x:x+5,y:y+.8,z})
const clear=(p,x,y=0,z=0)=>p.isClear(x,y,z)

test('a single car leaves the rest of the 10,630-collider district intact',t=>{
 const blocks=Array.from({length:10628},(_,i)=>solid(28+i%140*6,Math.floor(i/140)*6))
 const car=solid(0),other=solid(12)
 const {physics:p,refresh,count}=fixture(t,[...blocks,car,other],[car,other])
 const before=[...p.solids.keys()],player=p.person
 assert.equal(before.length,10630)
 assert.equal(clear(p,0),false)
 assert.ok(lane(p,0)<4.11)
 car.height=0;refresh()
 count(0,1,1)
 assert.equal(p.person,player)
 assert.equal(p.solids.size,10629)
 assert.equal(before.filter(key=>p.solids.has(key)).length,10629)
 assert.equal(clear(p,0),true)
 assert.equal(clear(p,12),false)
 assert.equal(lane(p,0),10)
 refresh()
 count(0,0,0)
 Object.assign(car,{height:1.47,x:-10,base:4,z:3,yaw:Math.PI/2})
 refresh()
 count(1,0,1)
 assert.equal(clear(p,-10,0,3),true)
 assert.equal(clear(p,-10,4,3),false)
 assert.ok(Math.abs(lane(p,-10,4,3)-2.64)<.001)
 assert.equal(clear(p,0),true)
 const seen=[]
 p.visitSolids({x:-10,y:4,z:3},{x:2,y:1,z:1},box=>seen.push(box))
 assert.deepEqual(seen,[car])
})

test('an absent or reused parking record cannot resurrect a collider from another streamed zone',t=>{
 const a=solid(0),b=solid(20),c=solid(40)
 const {physics:p,refresh}=fixture(t,[a,b],[a,b,c])
 a.height=0;refresh()
 p.replace([a,c],new Set([a,b,c]))
 assert.equal(clear(p,0),true)
 assert.equal(clear(p,20),true)
 assert.equal(clear(p,40),false)
 a.height=1.4;a.x=10
 b.x=30
 refresh()
 assert.equal(clear(p,0),true)
 assert.equal(clear(p,10),false)
 assert.equal(clear(p,30),true)
 c.yaw=Math.PI/2;c.width=.77;c.depth=3
 refresh()
 assert.ok(Math.abs(lane(p,40)-3.5)<.001)
 p.replace([])
 a.height=1.6;refresh()
 assert.equal(p.solids.size,0)
 assert.equal(clear(p,10),true)
})

for(const kind of ['car','van','scooter','bus','blocked'])test('same-tick fleet handoff and rollback: '+kind,t=>{
 const bus=kind==='bus',wall=solid(25)
 const parked=createParked([{x:0,z:0,yaw:0,seed:6601,kind:bus||kind==='blocked'?'car':kind}])
 const plot={seed:76031,x:14,z:0,y:0,yaw:0,public:true,color:0x228465,damage:.16,active:false,
  solid:{x:14,z:0,width:2.42,depth:9.25,base:0,height:3.07,yaw:0}}
 const mobile=[...parked.colliders,plot.solid]
 const items=[wall,...mobile]
 if(kind==='blocked')items.push({x:-.55,z:0,width:.1,depth:1,height:2,yaw:0})
 const {physics:p,refresh,count}=fixture(t,items,mobile)
 const person=new Walker(p,bus?15.84:kind==='scooter'?-.86:-1.44,bus?3.74:0)
 const fleet=new StreetFleet(p,person,new Group(),new Group(),[],parked,refresh)
 fleet.depot=new DepotFleet([plot],p,refresh)
 t.after(()=>parked.dispose())
 const target=bus?14:0
 assert.equal(clear(p,target),false)
 const door=fleet.nearest()
 assert.equal(door?.kind,bus?'depot':'curb')
 const motor=fleet.board(door)
 if(kind==='blocked'){
  assert.equal(motor,undefined)
  assert.equal(parked.active,undefined)
  assert.equal(clear(p,0),false)
  count(1,1,2)
  return
 }
 assert.equal(motor?.seated,true)
 count(0,1,1)
 assert.equal(clear(p,target),true)
 assert.equal(clear(p,25),false)
 assert.equal(fleet.exit(motor),true)
 assert.equal(clear(p,target),false)
 assert.equal(clear(p,person.x,person.y,person.z),true)
 count(1,0,1)
})
