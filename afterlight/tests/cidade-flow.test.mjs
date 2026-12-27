// Source contract, protected movement, hailing and streaming at the StarWorld arm.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Texture} from 'three'
import {Traffic,TrafficCar,Resident,vehicleFootprint} from '../src/life/traffic.ts'
import {approaching,Hail} from '../src/life/hail.ts'
import {Avenue} from '../src/render/avenue.ts'
import {CityIndex} from '../src/world/index.ts'
import {attachCrossingTags} from '../src/world/crossing-tags.ts'
import {StreetNetwork,testCircuit} from '../src/world/network.ts'
import {gradedRoads,makeKernel} from '../src/world/street.ts'
import {selectView} from '../src/world/district.ts'

const data=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
attachCrossingTags(data)
const index=new CityIndex(data),levels=gradedRoads(data.roads),net=new StreetNetwork(data)
const focus={id:1,x:-468.6,z:-226.3},v=selectView(index,levels,focus)
const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
const crossing=3761482572,road=1476224885,footway=709204021
const leg=v.district.paths.find(r=>r.id===footway)
const [[x0,z0],[x,z]]=leg.points,len=Math.hypot(x-x0,z-z0),u=(x-x0)/len,w=(z-z0)/len
const along=p=>(p.x-x)*u+(p.z-z)*w
const across=p=>(p.z-z)*u-(p.x-x)*w
const hero={...focus,x:-465,z:-234,speed:0,y:0,yaw:0,driving:false}
function make(t){
 const tex=new Texture();tex.userData.sharedSurface=true
 const mat={color:tex,arm:tex,normal:tex},a=new Avenue(v,kernel,{road:mat,slab:mat,walk:mat})
 t.after(()=>{a.dispose();tex.dispose()})
 return new Traffic(v.district,net.routeThrough(testCircuit),v.altitude,a.obstacles,v)
}

test('the source supports a continuous directed approach without a median stop at the StarWorld marker',()=>{
 const raw=v.district.roads.find(r=>r.id===road)
 assert.deepEqual([raw.lanes,raw.width,raw.widthSource,raw.nodes[7]],[4,13.25,'lanes',crossing])
 assert.deepEqual(leg.nodes,[4071460759,crossing])
 const edges=net.routeThrough([5241286718,9507691651,9507691652,1942400757])
 assert.deepEqual([...new Set(edges.map(e=>e.road.id))],[road,1476224886,208241185])
 assert.ok(edges.every(e=>levels.get(e.from)===0&&levels.get(e.to)===0))
})

test('one validated StarWorld crossing can start on the island and complete without competing with the Wynn branch',t=>{
 const sim=make(t)
 assert.ok(sim.people.some(p=>p.crossingId===1942291770),'retain Wynn branch')
 assert.ok(sim.people.filter(p=>p.plan.kind==='cross').length<=3)
 assert.ok(sim.people.length<=20&&sim.cars.length<=9)
 const people=sim.people.filter(p=>p.crossingId===crossing)
 assert.equal(people.length,1,'no protected resident at the StarWorld arm')
 const p=people[0]
 assert.ok(Math.abs(across(p))<.06)
 assert.ok(along(p)<-8.90,'start inside the surviving island rather than its roadside seam')
 let entered=false,arrived=false
 for(let i=0;i<45*60;i++){
  sim.step(1/60,hero)
  const actor=sim.people.find(a=>a.id===p.id)
  assert.ok(actor,'crossing resident disappeared')
  if(actor.activity==='cross')entered=true
  if(entered&&actor.activity==='wait'&&along(actor)>7.05){arrived=true;break}
  if(Math.abs(along(actor))<6.62)assert.equal(actor.activity,'cross','invented mid-lane waiting point')
 }
 assert.ok(entered&&arrived,'did not finish the crossing')
})

test('a directed driver passes the complete four-lane opening without stopping on the paint or using an invented phase',t=>{
 const sim=make(t),cars=sim.cars.filter(c=>c.lane.crosswalks.has(crossing))
 assert.ok(cars.length,'no downstream-connected AI lane at the StarWorld arm')
 assert.ok(!sim.signals.some(s=>s.crossingId===crossing||s.markerId===crossing),'no source for a local signal clock')
 let before=false,after=false
 for(let i=0;i<75*60;i++){
  const active=sim.people.some(p=>p.crossingId===crossing&&p.activity==='cross')
  for(const c of cars){
   const r=vehicleFootprint(c),a=Math.sin(c.yaw),b=Math.cos(c.yaw)
   const half=Math.abs(b*u-a*w)*r.half+Math.abs(a*u+b*w)*r.side
   const at=across(c),margin=Math.abs(at)-half-2.15
   if(at+half< -2.15)before=true
   if(before&&at-half>2.15)after=true
   if(active||c.speed===0)assert.ok(margin>=0,'body is inside the pedestrian opening')
  }
  sim.step(1/60,hero)
 }
 assert.ok(before&&after,'no through movement')
})

const place=(s,t=0)=>({x:x+u*s-w*t,z:z+w*s+u*t,y:0})
const at=(x,z)=>selectView(index,levels,{id:2,x,z})
const cars=sim=>sim.cars.filter(c=>c.lane.crosswalks.has(crossing))
const local=sim=>sim.people.find(p=>p.crossingId===crossing)
const room=(p,kind=p.kind)=>{
  const body=vehicleFootprint({...p,kind}),a=Math.sin(p.yaw),b=Math.cos(p.yaw)
  return Math.abs(across(p))-Math.abs(b*u-a*w)*body.half-Math.abs(a*u+b*w)*body.side-2.15
}
function budget(sim){
 assert.ok(sim.people.length<=20&&sim.cars.length<=9)
 assert.ok(sim.people.filter(p=>p.plan.kind==='cross').length<=3)
 assert.equal(new Set(sim.people.map(p=>p.id)).size,sim.people.length)
 assert.equal(new Set(sim.cars.map(c=>c.slot)).size,sim.cars.length)
}

test('the original road chain survives ordinary 82 m district refreshes and an interrupted crossing',t=>{
 const sim=make(t),p=local(sim),c=cars(sim).find(k=>k.kind==='car')
 assert.ok(p&&c)
 for(let i=0;i<3*60;i++)sim.step(1/60,hero)
 assert.equal(p.activity,'cross')
 const still=[p.x,p.z],driver=[c.id,c.x,c.z,c.speed,c.distance]
 sim.encounters={holds:id=>p.id===id}
 for(const [a,b] of [[-384,-233],[-466,-228],[-548,-241],[-463,-215]]){
  const q=at(a,b)
  sim.updateDistrict(q.district,q.altitude,[],q)
  assert.strictEqual(local(sim),p);assert.strictEqual(cars(sim).find(k=>k.slot===c.slot),c)
  assert.deepEqual(driver,[c.id,c.x,c.z,c.speed,c.distance])
  budget(sim)
 }
 for(let i=0;i<15*60;i++){
  sim.step(1/60,hero)
  assert.deepEqual(still,[p.x,p.z])
  for(const k of cars(sim))assert.ok(room(k)>=0)
 }
 sim.encounters=undefined
 for(let i=0;i<14*60;i++)sim.step(1/60,hero)
 assert.ok(across(c)>4)
})

test('new traffic restrictions, cropped paths and map revisions cannot retain a stale crossing',t=>{
 const change=(id,mutate)=>v.district.roads.map(r=>r.id===id?mutate(r):r)
 const via={id:1,rule:'no_straight_on',except:'',members:[['from','w',road],['via','n',9507691651],['to','w',1476224886]]}
 const wrap=(fields,altitude=v.altitude)=>[{...v.district,...fields},altitude]
 for(const [district,altitude] of [
  wrap({restrictions:[via]}),
  wrap({restrictions:[{...via,members:[['from','w',road],['via','w',1476224886],['to','w',208241185]]}]}),
  wrap({roads:change(1476224886,r=>({...r,oneway:false}))}),
  wrap({roads:change(road,r=>({...r,access:'no'}))}),
  wrap({roads:change(753347549,r=>({...r,access:'private'}))}),
  wrap({roads:change(road,r=>({...r,width:13.3}))}),
  wrap({roads:change(road,r=>({...r,layer:1,bridge:true}))}),
  wrap({roads:change(208241185,r=>({...r,points:r.points.map(([x,z],i)=>[x+Number(i===1),z])}))}),
  wrap({roads:v.district.roads.filter(r=>r.id!==1476224886)}),
  wrap({paths:v.district.paths.filter(p=>p.id!==footway)}),
  wrap({crossings:v.district.crossings.map(m=>m.id===crossing?{...m,crossing:'marked'}:m)}),
  wrap({crossings:v.district.crossings.filter(m=>m.id!==crossing)}),
  wrap({},new Map(v.altitude).set(crossing,4))
 ]){
  const sim=make(t)
  assert.ok(local(sim)&&cars(sim).length)
  sim.updateDistrict(district,altitude,[],v)
  assert.equal(local(sim),undefined)
  assert.equal(cars(sim).length,0)
  budget(sim)
 }
})

test('entrances, the entire walking segment and the road seam still respect real obstacles',t=>{
 const sim=make(t)
 assert.ok(local(sim))
 for(const n of [-9,-6.75,-2.4,0,3,6.22,9]){
  const fixture={...place(n),width:.23,depth:.3,yaw:.6,height:1.3}
  sim.updateDistrict(v.district,v.altitude,[fixture],v)
  assert.equal(local(sim),undefined,'solid at '+n)
  sim.updateDistrict(v.district,v.altitude,[{...fixture,base:4}],v)
  assert.ok(local(sim))
 }
 const r={...v.district.roads.find(r=>r.id===road),id:700000000,nodes:[333,334],points:[[-449,-247],[-449,-206]]}
 sim.updateDistrict({...v.district,roads:[...v.district.roads,r]},new Map(v.altitude).set(333,0).set(334,0),[],v)
 assert.equal(local(sim),undefined)
})

test('a stopped, late or reversing driver cannot invite a resident into the swept body',t=>{
 const sim=make(t),p=local(sim)
 assert.ok(p)
 const reversing={...place(1.68,14),speed:-2,yaw:Math.atan2(-w,u),driving:true,kind:'car'}
 const steady={...place(0),speed:0,yaw:0,driving:true,kind:'car'}
 for(const player of [reversing,steady]){
   const q=new Resident(p.plan)
   q.advance(1/60,0,player,[],[q],[])
   assert.equal(q.activity,'wait')
 }
 const parked={...place(3),yaw:0,kind:'car'}
 sim.setParked([parked])
 for(let i=0;i<6*60;i++)sim.step(1/60,hero)
 assert.equal(p.activity,'wait')
 sim.setParked([])
 for(let i=0;i<18*60&&p.activity==='wait';i++)sim.step(1/60,hero)
 assert.equal(p.activity,'cross')
 for(let i=0;i<2*60;i++)sim.step(1/60,hero)
 sim.setParked([parked,{...parked,...place(-8.9)}])
 for(let i=0;i<9*60;i++){
  sim.step(1/60,hero)
  assert.equal(p.activity,'cross')
  assert.ok(cars(sim).every(c=>room(c)>=0))
 }
 sim.setParked([])
 for(let i=0;i<12*60;i++)sim.step(1/60,hero)
 assert.ok(along(p)>7)
})

test('a fresh pickup reserves the whole car and does not take away the next legal door',t=>{
 const sim=make(t),lane=cars(sim)[0]?.lane
 assert.ok(lane)
 const sight={sight:()=>Infinity}
 for(const kind of ['car','bike']){
  let legal=0,braked=0
  for(let j=-160;j<=160;j+=2){
   const walker={...place(8.155,j*.05),speed:0,yaw:0,driving:false}
   const c=new TrafficCar(9871,kind,lane,lane.crosswalks.get(crossing)-14)
   c.speed=5
   const fleet={cars:[c]}
   if(!approaching(walker,sight,fleet,[]))continue
   const request=new Hail(c,walker)
   legal++
   for(let i=0;i<10*60;i++){
    c.advance(1/60,walker,[],[c],[])
    if(!request.advance(1/60,walker,fleet))break
    if(request.status.phase==='waiting'){
     assert.ok(room(c)>.2)
     braked++
     break
    }
   }
  }
  assert.ok(legal>25&&braked===legal)
 }
})

test('a handed-over through slot stays retired through a local reload and a far trip',t=>{
 const sim=make(t),c=cars(sim).find(c=>c.kind==='car')
 assert.ok(c)
 c.speed=0;c.pickup={at:0,rate:6.7};c.stoppedFor='hail'
 assert.ok(sim.release(c))
 for(const q of [v,at(-452,-178),at(20,0),v]){
  sim.updateDistrict(q.district,q.altitude,[],q)
  assert.ok(!sim.cars.some(k=>k.slot===c.slot))
  budget(sim)
 }
})

for(const kind of ['car','bike'])test('follow the same '+kind+' through all local view changes until the last mapped section',t=>{
 const sim=make(t),driver=cars(sim).find(c=>c.kind===kind)
 assert.ok(driver)
 let centre=focus,refreshes=0,cleared=false
 const point=c=>[c.id,c.slot,c.x,c.z,c.yaw,c.speed,c.distance]
 for(let i=0;i<90*30;i++){
  const pos={...hero,x:driver.x+12*Math.cos(driver.yaw),z:driver.z-12*Math.sin(driver.yaw)}
  if(Math.hypot(pos.x-centre.x,pos.z-centre.z)>=82){
   const q=at(pos.x,pos.z),saved=point(driver)
   sim.updateDistrict(q.district,q.altitude,[],q)
   assert.ok(sim.cars.includes(driver),'lost '+kind+' at '+pos.x+','+pos.z)
   assert.deepEqual(point(driver),saved)
   budget(sim)
   centre=pos;refreshes++
  }
  sim.step(1/30,pos)
  // 208241185 ends on top of the next zebra. Keep the original
  // checkpoint, then require the full body to clear it on the next way.
  if(!cleared&&driver.z>-12){
   assert.equal(driver.roadId,208241185)
   assert.ok(driver.z>-12)
   cleared=true
  }
  if(driver.speed===0&&driver.stoppedFor==='end')break
  if(driver.speed===0&&driver.stoppedFor==='vehicle'&&driver.roadId===893983710){
   // The second driver must queue until the leader is out of view. Let the
   // normal off-screen system clear it, without moving any car by hand.
   const leader=sim.cars.find(c=>c.lane===driver.lane&&c.offset>driver.offset)
   assert.ok(leader&&leader.stoppedFor==='end')
   const id=leader.id,own=driver.id
   for(let k=0;k<100&&leader.id===id;k++)sim.step(1/30,{...pos,z:145})
   assert.notEqual(leader.id,id)
   assert.equal(driver.id,own)
  }
 }
 assert.ok(refreshes>=2&&cleared)
 assert.equal(driver.roadId,893983710)
 assert.ok(driver.z>12)
 assert.equal(driver.stoppedFor,'end')
})

test('the crossing stays live for successive off-screen arrivals at 30 and 60 Hz',t=>{
 for(const dt of [1/30,1/60]){
  const sim=make(t),p=local(sim),pair=cars(sim),ids=new Set(),last=new Map()
  assert.ok(p&&pair.length===2)
  let passages=0,trips=0
  for(let i=0;i<150/dt;i++){
   const prior=p.activity
   sim.step(dt,hero)
   if(prior==='cross'&&p.activity==='wait')trips++
   if(i%Math.round(17/dt)===0)sim.updateDistrict(v.district,v.altitude,[],v)
   for(const c of pair){
    assert.ok(sim.cars.includes(c))
    const k=last.get(c.slot)
    if(k&&k.id!==c.id){
      assert.ok(Math.hypot(c.x-hero.x,c.z-hero.z)>=114.5)
      assert.ok(Math.hypot(k.x-hero.x,k.z-hero.z)>=114.5)
    }
    if(k&&k.id===c.id&&k.d<=2.15&&across(c)>2.15)passages++
    if(p.activity==='cross')assert.ok(room(c)>.40,'lost the line on a later traversal')
    ids.add(c.id)
    last.set(c.slot,{id:c.id,x:c.x,z:c.z,d:across(c)})
   }
   if(i%30===0)budget(sim)
  }
  assert.ok(ids.size>=6&&trips>=6&&passages>=5)
  assert.equal(sim.people.length,20)
  assert.equal(sim.cars.length,9)
 }
})

test('the short downstream extension clears the next mapped zebra before either driver queues',t=>{
 const sim=make(t),pair=cars(sim)
 assert.equal(pair.length,2)
 const q=at(-439,-65)
 sim.updateDistrict(q.district,q.altitude,[],q)
 const downstream=q.district.crossings.find(m=>m.id===4116150445)
 assert.ok(downstream)
 const observer={...hero,x:-438,z:-26}
 for(let i=0;i<85*30;i++){
  sim.step(1/30,observer)
  for(const c of pair)if(c.speed===0)assert.ok(Math.abs(c.z-downstream.p[1])>vehicleFootprint(c).half+1.37,'on downstream zebra')
 }
 for(const c of pair){
  assert.equal(c.roadId,893983710)
  assert.equal(c.speed,0)
  assert.ok(c.z>downstream.p[1]+vehicleFootprint(c).half+1.37)
 }
 assert.ok(pair.some(c=>c.stoppedFor==='end'))
 assert.ok(pair.some(c=>c.stoppedFor==='vehicle'))
})

test('a newly forbidden downstream continuation ends the queue before the zebra, never on it',t=>{
 const sim=make(t),pair=cars(sim),q=at(-439,-65)
 sim.updateDistrict(q.district,q.altitude,[],q)
 assert.ok(pair.every(c=>c.lane.samples.at(-1).edge.road.id===893983710))
 const rule={id:8,rule:'no_straight_on',except:'',members:[['from','w',208241185],['via','n',1942400757],['to','w',893983710]]}
 sim.updateDistrict({...q.district,restrictions:[rule]},q.altitude,[],q)
 for(const c of pair){
  assert.ok(sim.cars.includes(c))
  assert.equal(c.lane.samples.at(-1).edge.road.id,208241185)
 }
 const observer={...hero,x:-438,z:-26}
 for(let i=0;i<85*30;i++)sim.step(1/30,observer)
 for(const c of pair){
  assert.equal(c.roadId,208241185)
  assert.equal(c.speed,0)
  assert.ok(c.z+vehicleFootprint(c).half< -8.51-1.37)
 }
})

test('a new solid during streaming holds the crossing until an unobstructed shore is reached',t=>{
 const sim=make(t),p=local(sim)
 assert.ok(p)
 const barrier=s=>({...place(s),width:.8,depth:.8,yaw:.2,height:1})
 for(let i=0;i<3*60;i++)sim.step(1/60,hero)
 const x=p.x,z=p.z
 assert.equal(p.activity,'cross')
 sim.updateDistrict(v.district,v.altitude,[barrier(-8),barrier(8)],v)
 assert.ok(sim.people.includes(p))
 for(let i=0;i<8*60;i++){
  sim.step(1/60,hero)
  assert.equal(p.activity,'cross')
  assert.ok(cars(sim).every(c=>room(c)>.25))
 }
 assert.deepEqual([p.x,p.z],[x,z])
 sim.updateDistrict(v.district,v.altitude,[barrier(8)],v)
 assert.ok(sim.people.includes(p))
 for(let i=0;i<15*60;i++)sim.step(1/60,hero)
 assert.equal(p.activity,'wait')
 assert.ok(along(p)<-8.90)
 sim.updateDistrict(v.district,v.altitude,[],v)
 assert.ok(sim.people.includes(p))
 for(let i=0;i<10*60&&p.activity==='wait';i++)sim.step(1/60,hero)
 assert.equal(p.activity,'cross')
})

test('the driver cannot be handed over in the opening even after an earlier valid offer',t=>{
 const sim=make(t),c=cars(sim).find(q=>q.kind==='car')
 const sight={sight:()=>Infinity},who={...place(8.155,-7),yaw:0,speed:0,driving:false}
 assert.ok(c)
 c.offset=c.lane.crosswalks.get(crossing)-14
 c.lane.place(c);c.speed=5
 assert.equal(approaching(who,sight,sim,[]),c)
 const h=new Hail(c,who)
 for(let i=0;i<600&&h.status.phase!=='waiting';i++){
   c.advance(1/60,who,[],[c],[])
   assert.ok(h.advance(1/60,who,sim))
 }
 assert.equal(h.status.phase,'waiting')
 c.offset=c.lane.crosswalks.get(crossing);c.lane.place(c)
 const door={...who,x:c.x+1.7,z:c.z}
 assert.equal(h.canTake(door,sight,sim,[]),false)
 assert.equal(sim.release(c),false)
 assert.ok(sim.cars.includes(c))
 h.cancel()
})
