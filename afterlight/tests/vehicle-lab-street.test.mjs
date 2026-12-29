import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Vector3} from 'three'
import {createVehicle} from '../src/actors/vehicle.ts'
import {VehicleSupport} from '../src/sim/vehicle-support.ts'
import {StreetDrive,driveFloor} from '../src/sim/street-drive.ts'
import {Physics} from '../src/sim/physics.ts'
import {Motor,garage} from '../src/sim/motor.ts'
import {MarineMotion} from '../src/sim/marine-motion.ts'
import {Pedals} from '../src/ui/pedals.ts'
import {roadEdge,groundHeight} from '../src/roma/road-profile.ts'
import {walkFloor} from '../src/world/walks.ts'
import {CityIndex} from '../src/world/index.ts'
import {selectView} from '../src/world/district.ts'
import {gradedRoads,surface} from '../src/world/street.ts'
import {refineMarineRoads} from '../src/world/marine-roads.ts'

const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const roads=refineMarineRoads(city.roads),alt=gradedRoads(roads),index=new CityIndex({...city,roads})
const viewAt=(x,z)=>selectView(index,alt,{x,z,id:1})
const dt=1/60
await Physics.init()
function setup(t,x=26,z=-4.5,yaw=Math.PI/2,y=0,solids=[]){
 const physics=new Physics(),geometry=createVehicle('car'),support=new VehicleSupport(),motion=new MarineMotion(roads,alt)
 const drive=new StreetDrive(support),m=new Motor(physics,'car',x,z,yaw)
 m.seated=true;m.y=y
 let view=viewAt(x,z)
 const replace=()=>physics.replace([...motion.near(m.x,m.z),...solids])
 replace()
 t.after(()=>{geometry.dispose();physics.dispose()})
 const step=(cmd={},manual=true)=>{
  if(Math.hypot(m.x-view.x,m.z-view.z)>82){view=viewAt(m.x,m.z);replace()}
  const {x,z}=m
  m.step({...cmd,stick:true},dt,view,undefined,manual?drive:undefined)
  const ground=surface(view.district,view.altitude,m.x,m.z,m.y)
  const h=motion.settle(m,x,z,ground)
  if(h.kind==='sea'){m.x=x;m.z=z;m.speed=0}
  else m.y=driveFloor(m.x,m.z,h.y)
  support.update(m,view,dt,geometry.root)
  geometry.pose(m);support.apply(m,geometry.root)
  return h
 }
 return {physics,m,drive,step,root:geometry.root,support,view}
}
test('Roman street height never steals an elevated or underground deck',()=>{
 const x=31,z=roadEdge(x,'north')-.45
 assert.ok(walkFloor(x,z)>.1)
 assert.equal(driveFloor(x,z,0),walkFloor(x,z))
 assert.equal(driveFloor(x,z,6.4),6.4)
 assert.equal(driveFloor(x,z,-4.5),-4.5)
})
test('D reads all four real Roma tyre contacts and moves a loaded body without stepping the static query world again',t=>{
 const {m,drive,step,root,physics}=setup(t)
 const stepWorld=physics.world.step.bind(physics.world)
 let count=0
 physics.world.step=(...args)=>{count++;return stepWorld(...args)}
 let pitch=0,roll=0,largestGap=0,contacts=0
 const foot=new Vector3()
 for(let i=0;i<137;i++){
  step({forward:1,right:i<80?0:.45*Math.sin((i-80)/57*Math.PI*2)})
  assert.equal(drive.body.sampleCount,4)
  pitch=Math.max(pitch,-root.rotation.x)
  roll=Math.max(roll,Math.abs(root.rotation.z))
  root.updateMatrixWorld(true)
  root.traverse(n=>{
   if(!n.name.startsWith('wheel.'))return
   foot.set(0,-.316,0).applyMatrix4(n.parent.matrixWorld)
   const h=groundHeight(foot.x,foot.z)
   if(h===undefined)return
   contacts++
   largestGap=Math.max(largestGap,Math.abs(foot.y-h))
  })
 }
 assert.equal(count,0)
 assert.ok(m.speed>13)
 assert.ok(pitch>.01&&roll>.012)
 assert.ok(contacts===548&&largestGap<.021,JSON.stringify({contacts,largestGap}))
 assert.ok(root.getObjectByName('wheel.front.L').rotation.x!==0)
 // The final sine sample is inside the deadzone. Verify centring and
 // apply a non-zero steering sample before checking the handwheel.
 assert.ok(Math.abs(m.steer)<.001)
 step({right:1})
 assert.ok(root.getObjectByName('steering').quaternion.angleTo(root.getObjectByName('chassis').quaternion)>.001)
 t.diagnostic(JSON.stringify({pitch,roll,largestGap,contacts,count,speed:m.speed}))
})
test('real Rua de Roma kerb gives different tyre loads and settles without a height reset',t=>{
 const x=33,z=roadEdge(x,'north')
 const {m,drive,step,root}=setup(t,x,z,Math.PI/2,walkFloor(x,z))
 let shift=0
 for(let i=0;i<90;i++){
  step({brake:true})
  assert.equal(drive.body.sampleCount,4)
  shift=Math.max(shift,Math.abs(drive.body.loadLeft-.5))
 }
 assert.ok(Math.abs(root.rotation.z)>.05)
 assert.ok(shift>.02)
 assert.ok(Math.hypot(m.x-x,m.z-z)<.02)
 t.diagnostic(JSON.stringify({shift,roll:root.rotation.z,heights:[...drive.body.heights]}))
})
test('wall recovery, low speed escape after full live damage, repair, and no restart for parked wrecks',t=>{
 const {m,step,drive}=setup(t,26,-4.5,Math.PI/2,0,[{x:42,z:-4.5,width:.6,depth:18,height:3,yaw:0}])
 m.speed=21
 let hit=false,peak=0
 for(let i=0;i<80;i++){
  step({forward:1})
  peak=Math.max(peak,drive.body.normalImpulse)
  hit||=m.damage===1
  assert.ok(m.x<39.55)
 }
 assert.ok(hit&&m.limping&&peak>15000)
 const x=m.x,pedals=new Pedals()
 const pad={right:0,forward:0,down:(...keys)=>keys.includes('BrakeReverse')}
 for(let i=0;i<100;i++)step(pedals.command(pad,m.speed,dt))
 assert.ok(x-m.x>1.8&&m.speed>=-2.5,JSON.stringify({x,now:m.x,speed:m.speed,body:drive.body}))
 const backed=m.x
 for(let i=0;i<50;i++)step({brake:true})
 assert.equal(m.speed,0)
 for(let i=0;i<42;i++)step({forward:1})
 assert.ok(m.x>backed+.25&&m.speed<=4)
 for(let i=0;i<50;i++)step({brake:true})
 assert.ok(garage(m,{cash:500},{x:m.x,z:m.z}))
 assert.equal(m.damage,0)
 m.damage=1;m.limping=false
 for(let i=0;i<60;i++)step({forward:1})
 assert.equal(m.speed,0)
 t.diagnostic(JSON.stringify({peak,away:x-backed}))
})
test('switching to the legacy solver clears dynamic motion and retaining the same vehicle does not drift',t=>{
 const {m,step,root}=setup(t)
 for(let i=0;i<80;i++)step({right:.5,forward:1})
 assert.ok(Math.abs(root.rotation.z)>.01)
 for(let i=0;i<80;i++)step({brake:true},false)
 assert.equal(m.speed,0)
 const x=m.x,z=m.z
 for(let i=0;i<30;i++)step({brake:true})
 assert.ok(Math.hypot(m.x-x,m.z-z)<.01)
})

import {frames} from '../src/roma/straits-frames.ts'
import {contacts} from '../src/life/contacts.ts'

test('four tyre heights follow the real Carvalho deck through a streamed window change',t=>{
 const section=frames('carvalho',[roads.find(r=>r.id===22988070)],alt)
 const first=section.at(485),[x,y,z]=first.p(1.43,0)
 const {m,step,drive,root}=setup(t,x,z,Math.atan2(first.dx,first.dz),y)
 m.speed=50/3.6
 let samples=0,min=Infinity,max=-Infinity,maxDrift=0,miss=0
 const foot=new Vector3()
 let view=viewAt(x,z),swaps=0
 for(let i=0;i<545;i++){
  const ahead=section.at(m.z+9),[ax,,az]=ahead.p(1.43,0)
  const err=Math.atan2(ax-m.x,az-m.z)-m.yaw
  const right=-Math.sign(err)*Math.min(1,Math.abs(err)*2.8)
  const h=step({right,forward:Math.max(0,Math.min(1,.08+50/3.6-m.speed))})
  assert.notEqual(h.kind,'sea')
  if(Math.hypot(m.x-view.x,m.z-view.z)>82){view=viewAt(m.x,m.z);swaps++}
  samples+=drive.body.sampleCount
  min=Math.min(min,m.y);max=Math.max(max,m.y)
  root.updateMatrixWorld(true)
  root.traverse(n=>{
   if(!n.name.startsWith('wheel.'))return
   foot.set(0,-.316,0).applyMatrix4(n.parent.matrixWorld)
   const deck=surface(view.district,view.altitude,foot.x,foot.z,m.y)
   if(deck.kind!=='road'){miss++;return}
   maxDrift=Math.max(maxDrift,Math.abs(foot.y-deck.y))
  })
 }
 const evidence={samples,swaps,maxDrift,min,max,miss,z:m.z,drive:m.distance}
 t.diagnostic(JSON.stringify(evidence))
 assert.ok(swaps>=1&&m.distance>110&&max-min>3)
 assert.equal(samples,2180)
 assert.ok(miss===0&&maxDrift<.025,JSON.stringify(evidence))
})
test('a stopped traffic contact rejects stale dynamic motion and still permits the same brake pedal to reverse',t=>{
 const {m,drive,step}=setup(t)
 const bus={kind:'bus',speed:0,x:43,z:m.z,y:0,yaw:Math.PI/2}
 const traffic={cars:[bus],people:[]},pad={right:0,forward:0,down:(...keys)=>keys.includes('BrakeReverse')}
 const pedals=new Pedals()
 m.speed=22
 let hit=false
 for(let i=0;i<80;i++){
  const from={x:m.x,z:m.z}
  step({forward:1})
  hit||=!!contacts(traffic,[],{},m,from)
  if(hit)break
 }
 assert.ok(hit&&m.damage===1)
 assert.equal(m.speed,0)
 const x=m.x
 for(let i=0;i<115;i++){
  const from={x:m.x,z:m.z}
  step(pedals.command(pad,m.speed,dt))
  contacts(traffic,[],{},m,from)
  assert.ok(m.x<=x+.001,'drive re-applied stale pre-impact speed')
 }
 assert.ok(x-m.x>2.5&&drive.body.u< -2)
 t.diagnostic(JSON.stringify({away:x-m.x,damage:m.damage}))
})
test('D retains the same torque and wet response in the real StreetDrive hook',t=>{
 const distances=[]
 for(const wet of [0,1]){
  const {m,drive,step}=setup(t)
  drive.wet=wet
  m.speed=50/3.6
  for(let i=0;i<240;i++)step({brake:true})
  distances.push(m.distance)
  assert.equal(m.speed,0)
 }
 assert.ok(distances[0]>10&&distances[0]<10.3)
 assert.ok(distances[1]>17.6&&distances[1]<18)
 t.diagnostic(JSON.stringify({distances}))
})
test('the inside front hub steers further, actual wheel arcs differ, rear wheels lock and release on the handbrake',t=>{
 const {step,root,m}=setup(t)
 m.speed=8
 const fl=root.getObjectByName('steer.front.L'),fr=root.getObjectByName('steer.front.R')
 const spin=n=>n.children[0].rotation.x
 for(let i=0;i<20;i++)step({right:-.78,forward:.21})
 assert.ok(fl.rotation.y>fr.rotation.y+.01&&fr.rotation.y>0)
 assert.ok(Math.abs(spin(fl)-spin(fr))>.1)
 const rl=root.getObjectByName('steer.rear.L'),rr=root.getObjectByName('steer.rear.R')
 const before=[spin(rl),spin(rr),spin(fl)]
 for(let i=0;i<8;i++)step({handbrake:true})
 assert.equal(spin(rl),before[0]);assert.equal(spin(rr),before[1])
 assert.ok(Math.abs(spin(fl)-before[2])>.1)
 step({forward:1})
 assert.notEqual(spin(rl),before[0])
 assert.notEqual(spin(rr),before[1])
})

import {turnClips} from '../src/life/contacts.ts'
for(const sign of [1,-1])test('reverse with full steering beside a close parked car on side '+sign,t=>{
 const {m,drive,physics,view}=setup(t,29,-3.5,0)
 const parked={x:m.x+sign*1.894,z:m.z,y:0,kind:'car',speed:0,yaw:0}
 const pad={right:-sign,forward:0,down:(...keys)=>keys.includes('BrakeReverse')},pedals=new Pedals()
 const start=m.z
 for(let i=0;i<120;i++){
  const from={x:m.x,z:m.z}
  m.step(pedals.command(pad,m.speed,dt),dt,view,(v,yaw)=>!turnClips(v,yaw,parked),drive)
  contacts({cars:[],people:[]},[parked],{},m,from)
  if(m.z>start-1.8){
   const extent=.935*Math.abs(Math.cos(m.yaw))+2.25*Math.abs(Math.sin(m.yaw))
   assert.ok(sign*(parked.x-m.x)-extent>=.934,'side clipping '+JSON.stringify({i,z:m.z,x:m.x,side:sign*(parked.x-m.x)-extent,angle:m.yaw,v:drive.body.v,u:drive.body.u,r:drive.body.r}))
  }
 }
 assert.ok(start-m.z>2,JSON.stringify({moved:start-m.z,x:m.x,speed:m.speed}))
})
test('reversing into a second wall cannot tunnel through or move into the damaging obstacle',t=>{
 const {m,step}=setup(t,30,-3.4,Math.PI/2,0,[
  {x:41,width:.6,z:-3.4,depth:10,yaw:0,height:2},
  {x:26,width:.6,z:-3.4,depth:10,yaw:0,height:2}
 ])
 const pad={right:0,forward:0,down:(...keys)=>keys.includes('BrakeReverse')},pedals=new Pedals()
 m.speed=22
 for(let i=0;i<90;i++)step({forward:1})
 assert.equal(m.damage,1)
 for(let i=0;i<370;i++){
  step(pedals.command(pad,m.speed,dt))
  assert.ok(m.x>=28.53&&m.x<=38.47)
 }
 assert.ok(m.x<28.9&&Math.abs(m.speed)<.08,JSON.stringify({x:m.x,speed:m.speed}))
})
