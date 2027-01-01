import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {attachCrossingTags} from '../src/world/crossing-tags.ts'
import {refineMarineRoads} from '../src/world/marine-roads.ts'
import {CityIndex} from '../src/world/index.ts'
import {gradedRoads} from '../src/world/street.ts'
import {selectView} from '../src/world/district.ts'
import {StreetNetwork,testCircuit} from '../src/world/network.ts'
import {Traffic} from '../src/life/traffic.ts'
import {Hail} from '../src/life/hail.ts'
import {contacts} from '../src/life/contacts.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
attachCrossingTags(city)
city.roads=refineMarineRoads(city.roads)
const index=new CityIndex(city),alt=gradedRoads(city.roads)
const network=new StreetNetwork(city),circuit=network.routeThrough(testCircuit)
const view=(x,z)=>selectView(index,alt,{id:1,x,z})
const start=v=>new Traffic(v.district,circuit,v.altitude,[],v)
const ways=[488299629,488299630,138279930,138279932,377881820,321628336,138279928,321628431]
const road=r=>city.roads.find(w=>w.id===r)
const point=c=>[c.id,c.slot,c.x,c.y,c.z,c.yaw,c.speed,c.distance]
const edges=c=>[...new Set(c.lane.samples.map(p=>p.edge))]
const route=c=>[...new Set(edges(c).map(e=>e.road.id))]
const budget=sim=>{
  assert.ok(sim.cars.length<=9)
  for(const k of ['id','slot'])assert.equal(new Set(sim.cars.map(c=>c[k])).size,sim.cars.length)
  assert.equal(new Set(sim.signals.map(s=>s.id)).size,sim.signals.length)
}


// During an avoidance manoeuvre the tyre path and the displayed body are
// offset. Streaming must transfer the same car, including its lateral motion.
for(const [kind,forward,change] of [['bike',15,0],['car',10,-69],['bike',9,16],['bike',15,-42]]){
  test('avoidance survives a district change at '+forward+' m from a parked '+kind+' with delta '+change,()=>{
    const v=view(-678,333),sim=start(v)
    const driver=sim.cars.find(c=>c.roadId===488299629)
    assert.ok(driver)
    const player={x:-678,y:0,z:333,yaw:0,speed:0,driving:false}
    const obstacle={kind,x:driver.x+forward*Math.sin(driver.yaw),z:driver.z+forward*Math.cos(driver.yaw),
      y:driver.y,yaw:driver.yaw,seated:false}
    sim.setParked([obstacle])
    for(let frame=0;frame<60;frame++)sim.step(1/60,player)
    const old=point(driver),next=view(v.x+change,change===-42?350:v.z)
    const path=driver.lane.samples[driver.lane.index(driver.offset)]
    assert.ok(Math.hypot(path.x-driver.x,path.z-driver.z)>.45)
    sim.updateDistrict(next.district,next.altitude,[],next)
    const kept=sim.cars.find(c=>c.slot===driver.slot)
    assert.ok(kept===driver,'driver replaced at '+[driver.x,driver.z]+' by '+[kept?.x,kept?.z])
    assert.deepEqual(point(kept),old)
    budget(sim)
    sim.step(1/60,player)
    assert.ok(Math.hypot(driver.x-old[2],driver.z-old[4])<.25)
    assert.ok(Math.abs(driver.yaw-old[5])<.08)
    assert.ok(driver.distance>=old[7])
  })
}

// Measured WebKit district changes, seconds in simulation time. Reproduce the
// original stopping points with real Traffic, a hail and the normal body sweep.
const checkpoints=[[0,-445.5,255],[10,-437.054,249.487],[18.35,-526.449,272.424],
  [24.05,-602.422,303.231],[29.6,-678.966,332.955],[34.983,-756.395,360.364],[40.217,-837.701,371.036]]
for(const [id,end,x,z,yaw] of [[488299629,31.9,-710.476,347.428,-1.2],[488299630,43.817,-895.136,366.857,-1.71]]){
  test('a westbound driver clears the old artificial end of '+id+' while the district streams',()=>{
    const sim=start(view(-445.5,255))
    const hero={x:-445.5,z:255,y:0,yaw:0,speed:0,driving:false,kind:'car',distance:0,damage:0,impact:0}
    const path=[...checkpoints.filter(([t])=>t<end),[end,x,z]]
    let hail,driver
    for(let i=1;i<path.length;i++){
      const [a,b,c]=path[i-1],[t,m,n]=path[i]
      const steps=Math.round(60*(t-a))
      for(let tick=1;tick<=steps;tick++){
        if(i===1&&tick===420){
          const saloon=sim.cars.find(d=>d.roadId===708078919&&d.stoppedFor==='signal')
          assert.ok(saloon)
          hail=new Hail(saloon,hero)
        }
        if(i>1){
          hero.x=b+(m-b)*tick/steps;hero.z=c+(n-c)*tick/steps
          hero.yaw=Math.atan2(m-b,n-c)
          hero.speed=Math.hypot(m-b,n-c)/(t-a)
        }
        sim.step(1/60,hero)
      }
      if(i===1){assert.ok(sim.release(hail.car));hero.driving=true}
      else if(i<path.length-1){
        const v=view(m,n),saved=driver&&point(driver)
        sim.updateDistrict(v.district,v.altitude,[],v)
        if(driver)assert.deepEqual(point(sim.cars.find(d=>d.slot===driver.slot)),saved)
        driver??=sim.cars.find(d=>d.roadId===id)
        budget(sim)
      }
    }
    assert.ok(driver&&sim.cars.includes(driver))
    const advance=d=>({x:x+Math.sin(yaw)*d,z:z+Math.cos(yaw)*d})
    const hit=contacts(sim,[],hero,{...hero,...advance(.35),yaw,speed:15},advance(-.35))
    assert.ok(!hit,'collision with '+hit?.car?.id+' stopped for '+hit?.car?.stoppedFor)
    // Surrounding traffic may hold the driver up briefly, never at the old end.
    const aside={...hero,x:hero.x+30,z:hero.z-60,speed:0}
    for(let i=0;i<20*60&&driver.roadId===id;i++)sim.step(1/60,aside)
    assert.notEqual(driver.roadId,id)
    assert.notEqual(driver.stoppedFor,'end')
    assert.ok(driver.speed>5)
  })
}

test('each westbound join uses legal directed edges and preserves the deck, motion and traffic budget',()=>{
  for(let i=0;i<ways.length-1;i++){
    const r=road(ways[i]),[x,z]=r.points.at(-1)
    const focus={x:x+50,z:z+16,y:0,speed:0,driving:false,yaw:0}
    // Load the approach first, then observe from the verge. A fixed 16 m
    // offset alone can rank the road behind nine neighbouring streets.
    const v=view(focus.x,z),sim=start(v)
    const driver=sim.cars.find(d=>d.roadId===r.id)
    assert.ok(driver,'missing driver '+r.id)
    const actual=route(driver)
    assert.equal(actual[actual.indexOf(r.id)+1],ways[i+1],'broken join after '+r.id)
    const path=edges(driver)
    for(const [j,e] of path.entries()){
      assert.equal(e.road.oneway,true)
      assert.equal(e.road.kind,'primary')
      assert.ok(network.edgesFrom(e.from,path[j-1]).some(a=>a.to===e.to&&a.road.id===e.road.id))
      if(j){assert.equal(e.from,path[j-1].to);assert.deepEqual(e.a,path[j-1].b)}
    }
    for(let tick=0;tick<22*30&&driver.roadId===r.id;tick++){
      const prev=point(driver)
      sim.step(1/30,focus)
      assert.ok(Math.hypot(driver.x-prev[2],driver.z-prev[4])<.36)
      // Level with the street, or on the way down to the underpass: never a step.
      assert.ok(driver.y<=0&&driver.y>-11&&Math.abs(driver.y-prev[3])<.06,'step '+driver.y+' after '+prev[3])
      assert.ok(driver.distance>=prev[7])
    }
    assert.equal(driver.roadId,ways[i+1],'blocked '+r.id+' for '+driver.stoppedFor)
    budget(sim)
  }
})

test('a newly unavailable continuation overrides a cached lane before the driver enters it',()=>{
  const v=view(-678,333),d=v.district,from=ways[0],to=ways[1],node=road(from).nodes.at(-1)
  const restriction={id:1,rule:'no_straight_on',except:'',members:[['from','w',from],['via','n',node],['to','w',to]]}
  const changed=patch=>({roads:d.roads.map(r=>r.id===to?{...r,...patch}:r)})
  for(const invalid of [
    {roads:d.roads.filter(r=>r.id!==to)},changed({access:'private'}),changed({oneway:false}),
    changed({layer:1,bridge:true}),changed({nodes:[9000000,...road(to).nodes.slice(1)]}),
    changed({points:[[-723,351],...road(to).points.slice(1)]}),
    {restrictions:undefined},{restrictions:[...d.restrictions,restriction]},
    {restrictions:[...d.restrictions,{...restriction,rule:'only_left_turn',members:[...restriction.members.slice(0,2),['to','w',99]]}]}
  ]){
    const sim=start(v),driver=sim.cars.find(c=>c.roadId===from)
    assert.ok(route(driver).includes(to))
    sim.updateDistrict({...d,...invalid},v.altitude,[],v)
    assert.ok(sim.cars.length>=8)
    for(const c of sim.cars){const r=route(c);assert.ok(!r.includes(from)||r[r.indexOf(from)+1]!==to)}
    budget(sim)
  }
})

test('a following player can keep the same car across eight westbound ways without nearby materialisation',()=>{
  const initial=view(-676,330),sim=start(initial),driver=sim.cars.find(c=>c.roadId===ways[0])
  const actor={x:driver.x+19,z:driver.z,y:0,yaw:driver.yaw,speed:0,driving:true,kind:'car'}
  let centre=initial,updates=0
  const visited=new Set(),changes=[]
  for(let tick=0;tick<150*30&&driver.x> -1840;tick++){
    if(Math.hypot(actor.x-centre.x,actor.z-centre.z)>=82){
      centre=view(actor.x,actor.z);updates++
      const nearby=c=>ways.includes(c.roadId)&&Math.hypot(c.x-actor.x,c.z-actor.z)<115
      const before=new Map(sim.cars.filter(nearby).map(c=>[c,point(c)]))
      sim.updateDistrict(centre.district,centre.altitude,[],centre)
      budget(sim)
      for(const [c,p] of before){
        assert.ok(sim.cars.includes(c),'lost nearby driver '+c.id)
        assert.deepEqual(point(c),p)
      }
      for(const c of sim.cars.filter(nearby))if(!before.has(c))changes.push([c.id,c.x,c.z])
    }
    sim.step(1/30,actor)
    assert.ok(sim.cars.includes(driver))
    assert.notEqual(driver.stoppedFor,'end')
    actor.x=driver.x-19*Math.sin(driver.yaw);actor.z=driver.z-19*Math.cos(driver.yaw)
    actor.speed=driver.speed;actor.yaw=driver.yaw
    visited.add(driver.roadId)
  }
  assert.ok(updates>=14&&driver.distance>1100)
  assert.deepEqual([...visited],ways)
  assert.deepEqual(changes,[])
})

test('two drivers sharing the same through route obey one downstream red light',()=>{
  const v=view(-678,333),d=v.district,r=road(ways[1])
  // The sixth node after the join is clear of parallel approaches and the
  // trailing driver will reach it during the simulated red phase.
  const marker={id:r.nodes[6],p:r.points[6],zh:'',pt:''}
  const sim=start({...v,district:{...d,lights:[...d.lights,marker]}})
  const drivers=sim.cars.filter(c=>ways.includes(c.roadId))
  assert.equal(drivers.length,2)
  assert.ok(drivers[0].lane===drivers[1].lane,'duplicate lane controls')
  const controls=drivers[0].lane.controls.filter(c=>c.signal.markerId===marker.id)
  assert.equal(controls.length,1)
  assert.equal(sim.signals.filter(s=>s.markerId===marker.id).length,1)
  const actor={x:-678,z:349,y:0,yaw:0,speed:0,driving:false}
  const before=controls[0].at-2.12-2.25
  let stopped=false
  for(let tick=0;tick<40*30;tick++){
    const gap=before-drivers[0].offset
    sim.step(1/30,actor)
    if(gap>0&&controls[0].signal.state==='red')assert.ok(drivers[0].offset<=before+.001)
    if(drivers[0].stoppedFor==='signal'&&drivers[0].speed===0)stopped=true
  }
  assert.ok(stopped&&drivers[0].offset>before+5)
})

test('via-way restrictions and changed heights cannot be mistaken for the checked westbound branch',()=>{
  const v=view(-678,333),d=v.district,from=ways[0],to=ways[1]
  const source=road(from),turn={id:2,rule:'no_left_turn',except:'',
    members:[['from','w',from],['via','w',to],['to','w',ways[2]]]}
  const joined=(rules,altitude=v.altitude)=>{
    const sim=start({...v,district:{...d,restrictions:[...d.restrictions,...rules]},altitude})
    return route(sim.cars.find(c=>c.roadId===from)).includes(to)
  }
  assert.ok(joined([]),'the actual via-way no-U-turn on another branch stays in force')
  assert.ok(!joined([turn]))
  assert.ok(joined([{...turn,except:'motorcar'}]))
  assert.ok(!joined([{...turn,rule:'only_right_turn',members:[turn.members[0],['via','w',99],turn.members[2]]}]))
  assert.ok(!joined([],new Map(v.altitude).set(source.nodes[1],1.5)))
})
