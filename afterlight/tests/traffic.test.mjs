import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { StreetNetwork, testCircuit } from '../src/world/network.ts'
import { CityIndex } from '../src/world/index.ts'
import { gradedRoads } from '../src/world/street.ts'
import { Traffic } from '../src/life/traffic.ts'

const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const index=new CityIndex(city)
const district=index.select(48,0,220)
const circuit=new StreetNetwork(city).routeThrough(testCircuit)
const altitude=gradedRoads(city.roads)
const player={x:55,y:0,z:8,yaw:0,speed:0,driving:false}
const create=()=>new Traffic(district,circuit,altitude)
const dt=1/30
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const angle=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))
const old=p=>({...p})

test('A2 follows all four legal directions of the 431.694 m NAPE centreline continuously in the left lane',()=>{
  const sim=create()
  const bus=sim.cars.find(c=>c.kind==='bus')
  assert.ok(bus)
  assert.ok(Math.abs(sim.circuitLength-431.694)<.01)
  let prior=old(bus), covered=new Set(), maxYawRate=0
  for(let i=0;i<30*220;i++){
    sim.step(dt,player)
    assert.ok([bus.x,bus.z,bus.y,bus.yaw,bus.speed,bus.distance,bus.steer].every(Number.isFinite))
    assert.ok(Math.abs(bus.y)<.01)
    assert.ok(gap(bus,prior)<.39,'shuttle must not jump between edges or at wraparound')
    assert.ok(bus.distance>=prior.distance && Math.abs(bus.distance-prior.distance-gap(bus,prior))<.013)
    maxYawRate=Math.max(maxYawRate,angle(prior.yaw,bus.yaw)/dt)
    if(bus.x>22 && bus.x<109 && Math.abs(bus.z)<4) {
      assert.ok(Math.abs(bus.z+1.457)<.09 && angle(bus.yaw,Math.PI/2)<.03)
      covered.add('Roma')
    }
    if(bus.x>22 && bus.x<109 && Math.abs(bus.z+78)<4) {
      assert.ok(Math.abs(bus.z+76.72)<.09 && angle(bus.yaw,-Math.PI/2)<.03)
      covered.add('Bruxelas')
    }
    if(bus.z < -21 && bus.z > -58 && bus.x>132){
      assert.ok(bus.x<136.4 && bus.x>135.25 && angle(bus.yaw,Math.PI)<.04)
      covered.add('Xian')
    }
    if(bus.z < -21 && bus.z > -58 && bus.x<4) {
      assert.ok(bus.x>1.21 && bus.x<1.7 && angle(bus.yaw,0)<.04)
      covered.add('Governor')
    }
    prior=old(bus)
  }
  assert.equal(covered.size,4)
  assert.ok(maxYawRate<1.45,'angular speed '+maxYawRate)
  assert.ok(bus.lap>=1 && bus.distance>390,'the shuttle completes the loop')
})

test('NAPE separates fictional service stops and signal timing from mapped crossing locations',()=>{
  const sim=create()
  assert.equal(sim.stops.length,2)
  assert.ok(sim.stops.every(s=>s.source==='scenario' && Number.isFinite(s.x+s.z)))
  const crossings=new Set(district.crossings.map(c=>c.id))
  const controlled=sim.signals.filter(s=>s.source==='scenario')
  assert.equal(controlled.length,2)
  assert.ok(controlled.every(s=>crossings.has(s.markerId)))
  const bus=sim.cars.find(c=>c.kind==='bus')
  const boarded=new Set(),states=new Set()
  let redWait=0,prevDoor=0,maxOpen=0
  for(let i=0;i<30*200;i++){
    sim.step(dt,player)
    for(const signal of controlled){
      states.add(signal.state)
      assert.ok(!signal.walk || signal.state==='red')
    }
    if(bus.door>.01) {
      assert.equal(bus.speed,0)
      assert.equal(bus.stoppedFor,'stop')
      boarded.add(bus.stopId)
      maxOpen=Math.max(maxOpen,bus.door)
    }
    assert.ok(Math.abs(bus.door-prevDoor)<.1,'door movement is continuous')
    prevDoor=bus.door
    if(bus.stoppedFor==='signal' && bus.speed===0)redWait++
  }
  assert.deepEqual(boarded,new Set(sim.stops.map(s=>s.id)))
  assert.equal(maxOpen,1)
  assert.deepEqual(states,new Set(['red','amber','green']))
  assert.ok(redWait>30,'bus waits at least a second for a signal')
  assert.ok(bus.lap>=1)
})

test('a stationary player is protected by the front bumper gap and a different deck is ignored',()=>{
  const sim=create(),bus=sim.cars.find(c=>c.kind==='bus')
  const hazard={...player,x:38,z:-1.457}
  for(let i=0;i<30*9;i++)sim.step(dt,hazard)
  assert.equal(bus.speed,0)
  assert.equal(bus.stoppedFor,'player')
  assert.ok(bus.x>30 && bus.x<32.95,'front bumper must stop clear, actual bus centre '+bus.x)
  const wait=bus.x
  for(let i=0;i<30*3;i++)sim.step(dt,{...hazard,y:5.2})
  assert.ok(bus.x>wait+4)
})

test('locals use pavements, shopfront pauses, real zebra crossings and the fictional shuttle queues',()=>{
  const sim=create()
  assert.ok(sim.people.length>=10 && sim.people.length<=24)
  assert.ok(new Set(sim.people.map(p=>p.variant)).size>=5)
  const bus=sim.cars.find(c=>c.kind==='bus')
  const activities=new Set(),crossings=new Set(district.crossings.map(c=>c.id))
  const seen=new Map()
  let walked=0
  for(let i=0;i<30*110;i++) {
    sim.step(dt,player)
    for(const p of sim.people) {
      const prior=seen.get(p.id)
      if(prior && prior.i===i-1) {
        const d=gap(prior,p)
        assert.ok(d<.154,'walking interpolation jump '+d+' on '+p.id)
        walked+=d
      }
      if(p.activity==='cross')assert.ok(crossings.has(p.crossingId))
      if(p.x>17 && p.x<113 && Math.abs(p.z)<8 && !['board','queue'].includes(p.activity)){
        assert.ok(Math.abs(p.z)>=3.28,'a pedestrian left the pavement on Roma at '+p.x+','+p.z)
      }
      activities.add(p.activity)
      seen.set(p.id,{x:p.x,z:p.z,i})
    }
  }
  assert.ok(walked>220)
  for(const a of ['walk','browse','cross','queue','board'])assert.ok(activities.has(a),'missing '+a)
  assert.ok(bus.boardings>=2)
})

const way=(id,points,extra={})=>({
  id,nodes:points.map((_,i)=>id*10+i),points,kind:'residential',oneway:true,width:6.2,
  lanes:1,layer:0,bridge:false,tunnel:false,maxspeed:30,access:'',foot:'',...extra
})
const empty=()=>({roads:[],paths:[],buildings:[],land:[],parks:[],coast:[],water:[],lights:[],stops:[],crossings:[]})

test('an oncoming pedestrian can step around a stationary player without clipping through them',()=>{
  const d={...empty(),roads:[way(17,[[0,0],[144,0]])]}
  const sim=new Traffic(d,[],new Map())
  const walker=sim.people.find(p=>p.activity==='walk' && p.x>8 && p.x<132)
  assert.ok(walker)
  const start=old(walker),ux=Math.sin(walker.yaw),uz=Math.cos(walker.yaw)
  const obstacle={...player,x:start.x+ux*3.8,z:start.z+uz*3.8}
  let nearest=Infinity,avoided=false,passed=false
  for(let i=0;i<30*12;i++) {
    sim.step(dt,obstacle)
    nearest=Math.min(nearest,gap(walker,obstacle))
    if(walker.activity==='avoid')avoided=true
    if((walker.x-obstacle.x)*ux+(walker.z-obstacle.z)*uz>1)passed=true
  }
  assert.ok(nearest>.68,'closest centre separation '+nearest)
  assert.ok(avoided && passed,'the walker should resume past the obstacle')
})

test('cars and motorcycles follow the same directed loop, queue safely at red and release after the shuttle',()=>{
  const sim=create()
  const loop=sim.cars.filter(c=>[170528195,170528198,297728952,41896782].includes(c.roadId))
  assert.ok(loop.some(c=>c.kind==='car') && loop.some(c=>c.kind==='bike'))
  let queue=false,closest=Infinity,nearFoot=Infinity
  for(let i=0;i<30*220;i++){
    sim.step(dt,player)
    for(const car of loop){
      if(car.stoppedFor==='vehicle' && car.speed===0)queue=true
      const sin=Math.sin(car.yaw),cos=Math.cos(car.yaw)
      const half=car.kind==='bus'?4.65:car.kind==='bike'?1.04:2.25
      const side=car.kind==='bus'?1.202:car.kind==='bike'?.43:.935
      for(const b of loop)if(b!==car) {
        const back=b.kind==='bus'?4.65:b.kind==='bike'?1.04:2.25
        closest=Math.min(closest,gap(car,b)-half-back)
      }
      for(const p of sim.people)if(p.activity!=='board'){
        const dx=p.x-car.x,dz=p.z-car.z
        const d=Math.hypot(Math.max(0,Math.abs(dx*sin+dz*cos)-half),Math.max(0,Math.abs(dx*cos-dz*sin)-side))
        nearFoot=Math.min(nearFoot,d)
      }
    }
  }
  assert.ok(queue,'following vehicles stop behind a stopped leader')
  assert.ok(closest>.42,'minimum longitudinal separation '+closest)
  assert.ok(nearFoot>.32,'minimum pedestrian clearance '+nearFoot)
  for(const car of loop)assert.ok(car.lap>=1 && car.distance>390,car.kind+' failed to circulate')
})

test('streaming retains overlapping walkers and the shuttle clock, and uses legal local roads off the circuit',()=>{
  const sim=create(),bus=sim.cars.find(c=>c.kind==='bus')
  for(let i=0;i<60;i++)sim.step(dt,player)
  const before=new Map(sim.people.map(p=>[p.id,old(p)]))
  const at=old(bus)
  sim.updateDistrict(index.select(86,0,220),altitude)
  assert.equal(sim.cars.find(c=>c.kind==='bus'),bus)
  assert.ok(gap(bus,at)<.001)
  const remaining=sim.people.filter(p=>before.has(p.id))
  assert.ok(remaining.length>=9,'keep nearby pedestrians through a stream boundary')
  for(const p of remaining)assert.ok(gap(p,before.get(p.id))<.001)
  const island=city.roads.find(r=>r.zh.includes('氹仔') && r.points[0][1]>1900)
  const [x,z]=island.points[0]
  const away=index.select(x,z,220)
  sim.updateDistrict(away,altitude)
  for(let i=0;i<120;i++)sim.step(dt,{...player,x,z})
  assert.ok(sim.cars.length>=1 && sim.cars.length<=10)
  assert.ok(sim.people.length>=1 && sim.people.length<=24)
  assert.ok(!sim.cars.includes(bus),'the NAPE shuttle is hidden off-tile')
  assert.ok(sim.cars.every(c=>away.roads.some(r=>r.id===c.roadId)))
  assert.ok(sim.cars.some(c=>c.distance>3))
  assert.equal(new Set(sim.cars.map(c=>c.id)).size,sim.cars.length)
  sim.updateDistrict(district,altitude)
  sim.step(dt,player)
  assert.ok(sim.cars.includes(bus) && bus.distance>at.distance+1,'clock did not reset or freeze')
})

test('background vehicles use directed public lanes, honour speed limits and inherit the graded deck',()=>{
  const open=way(22,[[0,0],[100,0],[250,0]],{maxspeed:15,bridge:true,layer:1})
  const d={...empty(),roads:[open,way(23,[[0,11],[250,11]],{access:'private'}),
    way(24,[[0,22],[250,22]],{kind:'construction'}),way(25,[[0,33],[250,33]],{kind:'busway'})]}
  const sim=new Traffic(d,[],new Map(open.nodes.map(n=>[n,5.2])))
  assert.ok(sim.cars.length>0)
  const car=sim.cars[0]
  const original=old(car)
  for(let i=0;i<30*6;i++) {
    sim.step(dt,{...player,x:original.x+7,y:0,z:original.z})
    assert.ok(sim.cars.every(c=>c.roadId===22))
    assert.ok(car.speed<=15/3.6+.001)
    assert.ok(angle(car.yaw,Math.PI/2)<.001 && car.z<0)
    assert.ok(Math.abs(car.y-5.2)<.01)
  }
  assert.ok(car.x>original.x+12)
})

const bodyHalf = {bus:[4.65,1.202],car:[2.25,.935],bike:[1.04,.43]}
function separation(a,b) {
  const radius=(o,t)=>Math.abs(Math.cos(o.yaw-t))*bodyHalf[o.kind][0]+Math.abs(Math.sin(o.yaw-t))*bodyHalf[o.kind][1]
  let best=-Infinity
  for(const t of [a.yaw,b.yaw,a.yaw+Math.PI/2,b.yaw+Math.PI/2]){
    const d=Math.abs((a.x-b.x)*Math.sin(t)+(a.z-b.z)*Math.cos(t))
    best=Math.max(best,d-radius(a,t)-radius(b,t))
  }
  return best
}
test('Roma traffic clears the actual parked fleet or yields if the corridor is physically blocked',()=>{
  const sim=create()
  const fleet=[['car',29,2.02,Math.PI/2],['car',47,2.02,Math.PI/2],['car',59,2.02,Math.PI/2],
    ['bike',34,-2.44,1.12],['bike',36.4,-2.44,1.12],['bike',38.25,-2.44,1.12]]
    .map(([kind,x,z,yaw])=>({kind,x,z,yaw,y:0,seated:false}))
  sim.setParked(fleet)
  const bus=sim.cars.find(c=>c.kind==='bus')
  let smallest=Infinity,where
  for(let i=0;i<30*130;i++) {
    sim.step(dt,player)
    for(const c of sim.cars)for(const parked of fleet) {
      const gap=separation(c,parked)
      if(gap<smallest){smallest=gap;where=[c.kind,c.x,c.z,parked.kind,parked.x]}
    }
  }
  assert.ok(bus.lap>=1 && bus.boardings>=2)
  assert.ok(smallest>.041,'minimum body clearance '+smallest+' at '+where)
  const blocked=create(),waiting=blocked.cars.find(c=>c.kind==='bus')
  const obstruction={kind:'bus',x:38,y:0,z:.04,yaw:0,seated:false}
  blocked.setParked([obstruction])
  for(let i=0;i<30*8;i++)blocked.step(dt,player)
  assert.equal(waiting.speed,0)
  assert.ok(separation(waiting,obstruction)>.34 && waiting.x>26)
  obstruction.seated=true
  for(let i=0;i<30*6;i++)blocked.step(dt,player)
  assert.ok(waiting.x>40,'vacated berth allows traffic to resume')
})

function crossingDistrict(){
  const east=way(302,[[-82,0],[0,0],[82,0]],{foot:'no',nodes:[501,502,503]})
  const south=way(304,[[0,-82],[0,0],[0,82]],{foot:'no',nodes:[504,502,505]})
  return {...empty(),roads:[east,south]}
}
test('unsignalled junctions grant one approaching street at a time, without a permanent queue',()=>{
  const t=new Traffic(crossingDistrict(),[],new Map(),[],{x:0,z:0})
  assert.equal(t.cars.length,2)
  let nearest=Infinity,yielded=false
  for(let j=0;j<30*28;j++) {
    t.step(dt,player)
    const [a,b]=t.cars
    nearest=Math.min(nearest,separation(a,b))
    if(a.stoppedFor==='junction'||b.stoppedFor==='junction')yielded=true
  }
  assert.ok(yielded,'one approach yields')
  assert.ok(nearest>.45,'separation at an unsignalled junction '+nearest)
  assert.ok(t.cars.every(c=>c.distance>64),'both approach queues clear')
})

test('a mapped signal alternates incompatible traffic movements while preserving pedestrian clearance',()=>{
  const d=crossingDistrict()
  d.lights=[{id:502,p:[0,0],zh:'',pt:''}]
  const t=new Traffic(d,[],new Map(),[],{x:0,z:0})
  assert.equal(t.signals.length,2)
  assert.ok(t.signals.every(s=>s.source==='osm' && s.markerId===502))
  const south=t.cars.find(c=>c.roadId===304)
  let waited=0
  for(let j=0;j<30*28;j++) {
    t.step(dt,player)
    assert.ok(t.signals.filter(s=>s.state==='green').length<=1)
    if(south.stoppedFor==='signal' && south.speed===0)waited++
    if(j<30*16)assert.ok(south.z<-2.99,'crossed a red light at '+south.z)
  }
  assert.ok(waited>30 && south.z>10)
})

test('through traffic remains alive on a long directed road without an in-view U-turn or teleport',()=>{
  const d={...empty(),roads:[way(46,[[-226,0],[0,0],[226,0]],{foot:'no'})]}
  const t=new Traffic(d,[],new Map(),[],{x:0,z:0})
  const focus={...player,x:0,z:-8}
  let last=new Map(t.cars.map(c=>[c.id,old(c)])),passes=0,newArrivals=0
  for(let j=0;j<30*100;j++) {
    t.step(dt,focus)
    const now=new Map(t.cars.map(c=>[c.id,old(c)]))
    for(const [id,p] of last)if(!now.has(id))assert.ok(gap(p,focus)>96,'left in view')
    for(const [id,car] of now){
      const before=last.get(id)
      if(!before){assert.ok(gap(car,focus)>96,'arrived in view');newArrivals++;continue}
      if(before.x<0 && car.x>=0)passes++
      assert.ok(car.x>=before.x && gap(car,before)<.4)
    }
    last=now
  }
  assert.ok(newArrivals>0 && passes>=2,'background traffic stopped after the first car')
})

test('boarding reaches the actual kerbside doorway even after the vehicle shifts around parked bikes',()=>{
  const t=create(),bus=t.cars.find(c=>c.kind==='bus')
  t.setParked([{kind:'bike',x:38.25,z:-2.44,yaw:1.12,y:0}])
  let last=Infinity
  for(let i=0;i<30*15 && !bus.boardings;i++){
    t.step(dt,player)
    const p=t.people.find(p=>p.activity==='board')
    if(p) {
      const ux=Math.sin(bus.yaw),uz=Math.cos(bus.yaw)
      const target={x:bus.x+3.74*ux+1.4*uz,z:bus.z+3.74*uz-1.4*ux}
      last=gap(p,target)
    }
  }
  assert.ok(bus.boardings>=1 && last<.13,'last visible step was '+last+' m from the open doorway')
})

test('walkers and their sidesteps stay on mapped land, including at the shoreline',()=>{
  const shore={id:230,points:[[-10,-10],[158,-10],[158,1],[-10,1]]}
  const d={...empty(),roads:[way(17,[[0,0],[144,0]])],land:[shore]}
  const sim=new Traffic(d,[],new Map())
  assert.ok(sim.people.length>=2)
  for(let i=0;i<30*30;i++){
    sim.step(dt,player)
    for(const p of sim.people)assert.ok(p.z<1,'pedestrian in the sea at '+p.x+','+p.z)
  }
})

test('the shuttle rejects a closed but wrong-way input and keeps legal one-way background traffic',()=>{
  const r=way(402,[[0,0],[80,0],[80,70],[0,70],[0,0]],{nodes:[50,51,52,53,50]})
  const loop=r.points.slice(1).map((a,i)=>({a,b:r.points[i],road:r,from:r.nodes[i+1],to:r.nodes[i],
    length:Math.hypot(a[0]-r.points[i][0],a[1]-r.points[i][1])})).reverse()
  const t=new Traffic({...empty(),roads:[r]},loop,new Map())
  assert.equal(t.circuitLength,0)
  assert.ok(t.cars.length && !t.cars.some(c=>c.kind==='bus'))
  for(const c of t.cars)assert.ok(r.nodes.some((n,i)=>n===c.from && r.nodes[i+1]===c.to))
})

for(const id of [138258230,820104109,138191476,678370102]){
  test('swept car and pedestrian clearance at a streamed interchange near OSM way '+id,()=>{
    const road=city.roads.find(r=>r.id===id)
    const [a,b]=road.points, yaw=Math.atan2(b[0]-a[0],b[1]-a[1])
    const x=a[0]+Math.cos(yaw)*(road.width/2+1.5),z=a[1]-Math.sin(yaw)*(road.width/2+1.5)
    const d=index.select(x,z,220),focus={...player,x,z}
    const sim=new Traffic(d,circuit,altitude,[],focus)
    assert.ok(sim.cars.length>=4 && sim.people.length>0)
    let cars=Infinity,people=Infinity
    for(let j=0;j<45*30;j++) {
      sim.step(dt,focus)
      for(let k=0;k<sim.cars.length;k++) {
        const c=sim.cars[k],ux=Math.sin(c.yaw),uz=Math.cos(c.yaw)
        for(let l=0;l<k;l++)if(Math.abs(sim.cars[l].y-c.y)<1.67)cars=Math.min(cars,separation(c,sim.cars[l]))
        for(const p of sim.people) {
          if(p.activity==='board' || Math.abs(c.y-p.y)>1.67)continue
          const dx=p.x-c.x,dz=p.z-c.z,[half,side]=bodyHalf[c.kind]
          people=Math.min(people,Math.hypot(Math.max(0,Math.abs(dx*ux+dz*uz)-half),Math.max(0,Math.abs(dx*uz-dz*ux)-side)))
        }
      }
    }
    assert.ok(cars>.05,'minimum oriented body gap '+cars)
    assert.ok(people>.32,'minimum pedestrian gap '+people)
    assert.ok(sim.cars.reduce((s,c)=>s+c.distance,0)>100,'vehicles still travel through the district')
  })
}

test('walkers respect the full parked length and orientation of a player-operated bus',()=>{
  const d={...empty(),roads:[way(17,[[0,0],[144,0]])]}
  const t=new Traffic(d,[],new Map())
  const pedestrian=t.people.find(p=>p.activity==='walk' && p.x>8 && p.x<132)
  const bus={...player,kind:'bus',driving:true,yaw:pedestrian.yaw,x:pedestrian.x+Math.sin(pedestrian.yaw)*7.2,z:pedestrian.z}
  let nearest=Infinity
  for(let f=0;f<30*8;f++){
    t.step(dt,bus)
    const dx=Math.abs(pedestrian.x-bus.x),dz=Math.abs(pedestrian.z-bus.z)
    nearest=Math.min(nearest,Math.hypot(Math.max(0,dx-4.65),Math.max(0,dz-1.202)))
  }
  assert.ok(nearest>.31,'walked into the bus nose, clearance '+nearest)
})

test('a parked vehicle remains a pedestrian obstacle after its driver leaves',()=>{
  const d={...empty(),roads:[way(17,[[0,0],[144,0]])]}
  const t=new Traffic(d,[],new Map())
  const walker=t.people.find(p=>p.activity==='walk' && p.x>8 && p.x<132)
  const car={kind:'car',seated:false,y:0,yaw:walker.yaw,x:walker.x+Math.sin(walker.yaw)*5.1,z:walker.z}
  t.setParked([car])
  let nearest=Infinity
  for(let f=0;f<30*8;f++){
    t.step(dt,player)
    const dx=Math.abs(walker.x-car.x),dz=Math.abs(walker.z-car.z)
    nearest=Math.min(nearest,Math.hypot(Math.max(0,dx-2.25),Math.max(0,dz-.935)))
  }
  assert.ok(nearest>.31,'walked into an unattended car, clearance '+nearest)
})
