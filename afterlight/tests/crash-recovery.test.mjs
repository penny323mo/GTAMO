import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {streetHUD} from '../src/ui/street-play.ts'
import {updateService} from '../src/ui/service.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {Physics} from '../src/sim/physics.ts'
import {Motor} from '../src/sim/motor.ts'
import {Pedals} from '../src/ui/pedals.ts'
import {Controls} from '../src/ui/input.ts'
import {contacts} from '../src/life/contacts.ts'
import {Garage,ownerSeed} from '../src/life/garage.ts'

await Physics.init()
const gas='ShiftLeft',reverse='BrakeReverse',stop='Space'
const wall=(z,x=0)=>({x,z,width:36,depth:1,height:4,yaw:0})
const parked=(z,yaw=0)=>({kind:'car',x:0,z,y:0,yaw,speed:0,seated:false})
function rig(t,{kind='car',hz=60,x=0,z=0,yaw=0,solids=[],cars=[],park=[],people=[],clearTurn}={}){
 const physics=new Physics(),v=new Motor(physics,kind,x,z,yaw),pedals=new Pedals(),dt=1/hz
 const pad={right:0,forward:0,held:new Set(),pressed:new Set(),down:Controls.prototype.down,take:Controls.prototype.take}
 physics.replace(solids)
 t.after(()=>physics.dispose())
 v.seated=true
 function tick(key,n=1){
  if(!pad.held.has(key)){
   pad.held.clear()
   if(key){pad.held.add(key);pad.pressed.add(key)}
  }
  for(let i=0;i<n;i++){
   const {x,z,speed}=v
   v.step(pedals.command(pad,speed,dt),dt,undefined,clearTurn)
   contacts({cars,people},park,{},v,{x,z})
   assert.ok(speed*v.speed>=0,'gear change without stopping')
   assert.ok(Math.hypot(v.x-x,v.z-z)<=Math.max(Math.abs(speed),Math.abs(v.speed))*dt+.002,'unexpected jump')
  }
 }
 function crash(speed){
  v.speed=speed
  for(let i=0;i<hz*2&&!v.damage;i++)tick(gas)
  assert.ok(v.damage>0,'missed target')
  tick(stop,hz)
  assert.equal(v.speed,0)
 }
 return {v,pad,tick,crash,hz,physics}
}

for(const kind of ['car','bike','bus'])for(const hz of [30,60,120]){
 test('hold the same brake after a total-loss '+kind+' collision then pull away at '+hz+' Hz',t=>{
  const oncoming={...parked(14,Math.PI),speed:10}
  const {v,crash,tick}=rig(t,{kind,hz,cars:[oncoming]})
  crash(12)
  assert.equal(oncoming.speed,0)
  assert.equal(v.damage,1)
  const at=v.z
  let wait=0
  for(;wait<hz;wait++){
   tick(reverse)
   if(v.speed<0)break
   assert.equal(v.z,at)
  }
  assert.ok(wait/hz>=.25&&wait/hz<=.32,'no reverse after '+wait/hz+' s')
  tick(reverse,4*hz)
  assert.ok(v.z<at-4.5&&v.speed< -1.5&&v.speed>=-2.5,JSON.stringify([at,v.z,v.speed]))
  tick(undefined,hz)
  const back=v.z
  assert.equal(v.speed,0)
  tick(gas,2*hz)
  assert.ok(v.z>back+1.8&&v.speed>1.5&&v.speed<=4,'cannot drive away')
  assert.equal(v.damage,1)
  assert.equal(v.repairCost,120)
 })
}

for(const target of ['wall','oblique wall','parked','angled parked']){
 test(target+' can stop a vehicle but cannot lock the reverse pedal after a hard hit',t=>{
  const staticTarget=target.includes('wall'),yaw=target==='oblique wall'?.27:0
  const {v,crash,tick}=rig(t,{yaw,solids:staticTarget?[wall(7)]:[],park:staticTarget?[]:[parked(10,target==='parked'?0:Math.PI/2)]})
  crash(22)
  assert.equal(v.damage,1)
  const at={x:v.x,z:v.z}
  // Back far enough to measure a two-second launch BEFORE the second impact.
  tick(reverse,200)
  assert.ok(v.z<at.z-5,JSON.stringify([target,at.z,v.z]))
  tick(undefined,30)
  assert.equal(v.speed,0)
  const back=v.z
  tick(gas,120)
  assert.ok(v.z>at.z-2.35&&v.z>back+4&&v.speed>1&&v.speed<=4)
  tick(gas,360)
  assert.ok(v.z<=at.z+.08&&Math.abs(v.speed)<.2)
  assert.equal(v.damage,1)
 })
}

for(const side of [-1,1]){
 test('reverse from a tight corner without swinging a bumper through the side wall '+side,t=>{
  const {v,tick,pad}=rig(t,{solids:[wall(2.76),{x:1.43*side,z:0,width:1,depth:40,height:3,yaw:0}]})
  pad.right=-side
  for(let i=0;i<120;i++){
   tick(reverse)
   const extent=Math.abs(Math.cos(v.yaw))*v.width/2+Math.abs(Math.sin(v.yaw))*v.length/2
   assert.ok(v.x*side+extent<=.931,'side penetration '+(v.x*side+extent-.93)+' m at '+i)
  }
  assert.ok(v.z< -2)
  assert.equal(v.damage,0)
 })
}

test('partial damage preserves ordinary reverse, including an initially touching nose',t=>{
 const {v,tick}=rig(t,{solids:[wall(2.74)]})
 v.damage=.3
 tick(reverse,180)
 assert.ok(v.z< -6&&v.speed< -4)
 assert.equal(v.damage,.3)
})

for(const rear of ['wall','parked','pedestrian']){
 test('a real '+rear+' behind the player still blocks low-speed recovery',t=>{
  const park=[],people=[]
 const {v,tick,crash,physics}=rig(t,{solids:[wall(7)],park,people})
  crash(23)
  const at=v.z
  // A rear obstruction arrives once the car has finished its run-up.
  const obstacle=rear==='wall'?wall(-3):rear==='parked'?parked(-4):{x:0,y:0,z:-2,yaw:0,speed:0}
  if(rear==='wall')physics.replace([wall(7),obstacle])
  else if(rear==='parked')park.push(obstacle)
  else people.push(obstacle)
  tick(reverse,240)
  assert.ok(v.z<at-2.5&&v.z> -1,'rear obstacle bypassed or failed to back out '+v.z)
  assert.ok(Math.abs(v.speed)<.1)
  assert.equal(v.damage,1)
 })
}

test('tow removes collision recovery until a paid repair restores normal power',t=>{
 const x=35.295,z=-6.099
 const {v,tick,crash,physics}=rig(t,{x,z:z-3,solids:[wall(z+2.74,x)]})
 crash(23)
 const garage=new Garage()
 assert.equal(garage.state(v,ownerSeed).canTow,true)
 tick(reverse,48)
 assert.ok(v.speed<-.4)
 tick(undefined,48)
 const before=v.z
 assert.equal(garage.tow(v,ownerSeed,()=>false).paid,0)
 assert.equal(v.z,before)
 assert.equal(garage.tow(v,ownerSeed,()=>true).paid,35)
 assert.equal(v.damage,1)
 physics.replace([])
 const bay=[v.x,v.z]
 tick(gas,60);tick(reverse,60)
 assert.deepEqual([v.x,v.z],bay)
 assert.equal(garage.repair(v,ownerSeed).paid,120)
 assert.equal(v.damage,0)
 tick(gas,120)
 assert.ok(v.speed>8)
})

test('a continuous full throttle run-up into a wall can be reversed without a separate stop input',t=>{
 const {v,tick}=rig(t,{solids:[wall(36)]})
 tick(gas,300)
 assert.equal(v.damage,1)
 assert.ok(v.z>33&&v.z<=33.26&&v.speed<.1)
 const hit=v.z
 tick(gas,90)
 assert.ok(Math.abs(v.z-hit)<.01,'drove through wall under power')
 tick(reverse,120)
 assert.ok(v.z<hit-2&&v.speed< -1.5,JSON.stringify({hit,z:v.z,speed:v.speed}))
 assert.equal(v.damage,1)
})

for(const side of [1,-1])for(const object of ['parked','traffic','pedestrian']){
 test('back out with steering held beside '+object+' on side '+side,t=>{
  const obstacle=object==='pedestrian'?{x:side*1.274,y:0,z:.55,yaw:0,speed:0}:
   {...parked(0),x:side*1.894}
  const fixed=object==='parked'?[obstacle]:[]
  const life=new StreetLife(new Scene(),[],fixed)
  t.after(()=>life.dispose())
  const district={roads:[],paths:[],buildings:[],water:[],parks:[],land:[],coast:[],stops:[],lights:[],crossings:[]}
  life.updateDistrict({district,altitude:new Map(),x:0,z:0})
  if(object==='pedestrian')life.traffic.people.push(obstacle)
  if(object==='traffic')life.traffic.cars.push(obstacle)
  const {v,pad,tick}=rig(t,{solids:[wall(2.76)],park:fixed,cars:life.traffic.cars,people:life.traffic.people,clearTurn:life.clearTurn})
  pad.right=object==='pedestrian'?side:-side
  for(let i=0;i<120;i++){
   tick(reverse)
   if(object==='pedestrian'){
    const x=obstacle.x-v.x,z=obstacle.z-v.z,s=Math.sin(v.yaw),c=Math.cos(v.yaw)
    const dx=Math.max(0,Math.abs(x*c-z*s)-.935),dz=Math.max(0,Math.abs(x*s+z*c)-2.25)
    assert.ok(Math.hypot(dx,dz)>=.315,'bumper hit pedestrian')
   }
   if(v.z> -1.8){
    const extent=.935*Math.abs(Math.cos(v.yaw))+2.25*Math.abs(Math.sin(v.yaw))
    assert.ok(side*v.x+extent<=.96,'body turned through side contact')
   }
  }
  assert.ok(v.z< -2,JSON.stringify({object,side,z:v.z,speed:v.speed}))
  assert.equal(v.damage,0)
 })
}

test('the driving panel shows recovery without hiding the quote or changing the balance',t=>{
 const elements=new Map(),previous=globalThis.document,media=globalThis.matchMedia
 globalThis.matchMedia=()=>({matches:true})
 globalThis.document={getElementById(id){
  if(!elements.has(id))elements.set(id,{style:{},dataset:{controls:'drive'},querySelector(){return this},classList:{toggle(){}},toggleAttribute(){},
   setAttribute(name,value){this[name]=value},getAttribute(name){return this[name]}})
  return elements.get(id)
 }}
 t.after(()=>{
  if(previous)globalThis.document=previous;else delete globalThis.document
  if(media)globalThis.matchMedia=media;else delete globalThis.matchMedia
 })
 const x=35.295,z=-6.099
 const {v,crash}=rig(t,{x,z:z-3,solids:[wall(z+2.74,x)]}),garage=new Garage()
 const update=()=>{
  streetHUD({hp:100,maxHp:100},v)
  updateService({...garage.state(v,ownerSeed),save:'loaded',stop:'roma'},v,0,true)
 }
 crash(23)
 update()
 assert.equal(elements.get('bodywork').textContent,'車況 0% · 慢駛')
 assert.match(elements.get('wallet').textContent,/自用.*300/)
 assert.match(elements.get('serviceDistance').textContent,/拖車 35.*維修 120/)
 v.speed=-1
 update()
 assert.match(elements.get('serviceDistance').textContent,/維修.*m/)
 assert.doesNotMatch(elements.get('serviceDistance').textContent,/範圍以外/)
 v.speed=0
 assert.equal(garage.tow(v,ownerSeed,()=>true).paid,35)
 update()
 assert.equal(elements.get('bodywork').textContent,'車況 0%')
 assert.match(elements.get('wallet').textContent,/自用.*265/)
 assert.equal(elements.get('service').textContent,'維修')
})
