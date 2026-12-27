import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Group,Matrix4,PerspectiveCamera,Texture,Vector3} from 'three'
import {createPerson} from '../src/actors/index.ts'
import {DepotFleet} from '../src/life/depot-fleet.ts'
import {StreetFleet} from '../src/life/player-fleet.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {StreetPlay} from '../src/life/street-play.ts'
import {arrivalFixtures,resolveArrival} from '../src/life/arrival.ts'
import {ChaseCamera} from '../src/render/chase.ts'
import {MotorCamera} from '../src/render/motor-camera.ts'
import {Waterfront,Zone} from '../src/render/zone.ts'
import {Physics} from '../src/sim/physics.ts'
import {VehicleSupport} from '../src/sim/vehicle-support.ts'
import {Walker} from '../src/sim/walk.ts'
import {napePreload,selectView} from '../src/world/district.ts'
import {CityIndex} from '../src/world/index.ts'
import {isMarineRoad,refineAmaralApproach,refineMarineRoads} from '../src/world/marine-roads.ts'
import {StreetNetwork,testCircuit} from '../src/world/network.ts'
import {gradedRoads,makeKernel,surface} from '../src/world/street.ts'
import {walkFloor,walks} from '../src/world/walks.ts'

import {createHash} from 'node:crypto'
import {createSouthYards} from '../src/roma/south-yards.ts'
const report={schema:1,scope:'yard only, CPU-visible geometry before frustum culling, no renderer, no animation clock or hardware performance',fpsSimulated:60,sha256:{},experiments:[]}
for(const src of ['src/life/arrival.ts','src/life/throwable-city.ts','src/main.ts','src/roma/south-yards.ts','src/roma/south-layout.ts','src/roma/parked-coaches.ts','src/life/depot-fleet.ts','src/render/motor-camera.ts','src/render/chase.ts','src/render/zone.ts','public/macao.json.gz','tests/south-boarding.test.mjs']){
  report.sha256[src]=createHash('sha256').update(readFileSync(src)).digest('hex')
}
function observe(yard){
  const panel=['close','middle','distance'].map(s=>yard.getObjectByName('Zona B · coach '+s))
  const shade=yard.getObjectByName('Zona B · parked shade')
  const samples=[],high=[0,0,0],transitions={};let last=new Map(),peak={triangles:-1},maxDraws=0,prevPoint,arc=0,maxStep=0
  function sample(pos,seed,active=false,continuity=true){
    let triangles=0,draws=0
    yard.traverseVisible(o=>{
      if(!o.isMesh)return
      ++draws
      triangles+=((o.geometry.index?.count??o.geometry.attributes.position.count)/3)*(o.isInstancedMesh?o.count:1)
    })
    const ids=new Map()
    for(let i=0;i<3;i++){
      const p=panel[i];high[i]=Math.max(high[i],p.count)
      assert.equal(p.count,p.userData.drawn.length)
      for(const id of p.userData.drawn){
        assert.ok(!ids.has(id),'duplicate parked shell')
        ids.set(id,i)
        if(continuity&&last.has(id)&&last.get(id)!==i){
          assert.equal(Math.abs(last.get(id)-i),1,'skipped a level of detail')
          const key=last.get(id)+'>'+i
          transitions[key]=(transitions[key]??0)+1
        }
      }
    }
    assert.equal(shade.count,ids.size)
    assert.equal(new Set(shade.userData.drawn).size,ids.size)
    for(const id of shade.userData.drawn)assert.ok(ids.has(id))
    if(active)assert.ok(!ids.has(seed),'parked shell not retired')
    if(continuity&&prevPoint){const d=prevPoint.distanceTo(pos);arc+=d;maxStep=Math.max(d,maxStep)}
    if(continuity)prevPoint=pos.clone()
    last=ids
    if(triangles>peak.triangles)peak={triangles,draws,point:pos.toArray(),seed,levels:panel.map(p=>p.count),sample:samples.length}
    samples.push(triangles)
    maxDraws=Math.max(draws,maxDraws)
    assert.ok(draws>3&&draws<28&&triangles<305000,JSON.stringify(peak))
  }
  return {sample,result(){
    const sorted=samples.toSorted((a,b)=>a-b)
    const q=n=>sorted[Math.min(sorted.length-1,Math.floor(n*sorted.length))]
    return {samples:samples.length,peak,triangles:{min:q(0),p50:q(.5),p95:q(.95),p99:q(.99)},maxDraws,high,transitions,cameraArc:arc,maxCameraStep:maxStep}
  }}
}
function resources(yard){
  const meshes=new Set(),owned=new Set(),arrays=new Set(),shared=new Set()
  yard.traverse(o=>{
    if(!o.isMesh)return
    meshes.add(o)
    owned.add(o.geometry);owned.add(o.material)
    if(o.isInstancedMesh)owned.add(o)
    const collect=a=>{if(a)arrays.add(a.array.buffer)}
    Object.values(o.geometry.attributes).forEach(collect)
    collect(o.geometry.index);collect(o.instanceMatrix);collect(o.instanceColor)
    for(const tex of Object.values(o.material)){
      if(!tex?.isTexture)continue
      if(tex.userData.sharedSurface)shared.add(tex)
      else owned.add(tex)
    }
  })
  return {meshes,owned,arrays,shared}
}
function lifecycle(scenery,mats){
  const counts=[],far=new Vector3(24,2,-10.56),near=new Vector3(-624.68,2,453)
  for(let iteration=0;iteration<5;iteration++){
    const yard=createSouthYards(scenery,mats),release=new Map(),events=new Map()
    yard.update(near,0,0)
    const initial=resources(yard)
    for(const obj of [...initial.owned,...initial.shared]){
      const on=()=>release.set(obj,(release.get(obj)??0)+1)
      events.set(obj,on);obj.addEventListener('dispose',on)
    }
    for(let i=0;i<100;i++){
      yard.update(far,0,0)
      assert.equal(yard.visible,false)
      let draws=0
      yard.traverseVisible(o=>{if(o.isMesh)draws++})
      assert.equal(draws,0)
      yard.update(near,i%2,(i>>1)%2)
      assert.equal(yard.visible,true)
      const current=resources(yard)
      for(const key of ['meshes','owned','arrays','shared']){
        assert.equal(current[key].size,initial[key].size)
        for(const r of current[key])assert.ok(initial[key].has(r),'resource drift '+key)
      }
      assert.equal(release.size,0)
    }
    yard.dispose();yard.dispose()
    assert.equal(yard.children.length,0)
    for(const r of initial.owned)assert.equal(release.get(r),1)
    for(const r of initial.shared)assert.equal(release.has(r),false)
    for(const [obj,fn]of events)obj.removeEventListener('dispose',fn)
    counts.push({roundTrips:100,meshCount:initial.meshes.size,buffers:initial.arrays.size,
      typedBytes:[...initial.arrays].reduce((n,a)=>n+a.byteLength,0),
      owned:initial.owned.size,releasedOnce:release.size,shared:initial.shared.size,sharedReleased:0,farDraws:0})
  }
  return counts
}

test('198 coaches, ChaseCamera, MotorCamera and repeated release',async t=>{
  await Physics.init()
  const data=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
  data.roads=refineAmaralApproach(refineMarineRoads(data.roads))
  const index=new CityIndex(data),heights=gradedRoads(data.roads)
  const {scenery,resident}=napePreload(index,heights,data.roads.filter(isMarineRoad))
  const mgm=walks.find(w=>w.id==='mgm'),view=selectView(index,heights,{id:1,x:mgm.point[0],z:mgm.point[1]})
  const texture=new Texture();texture.userData.sharedSurface=true
  const tex={color:texture,normal:texture,arm:texture},mats={road:tex,walk:tex,slab:tex}
  const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
  t.after(()=>texture.dispose())
  const yards=createSouthYards(scenery,mats)
  report.lifecycle=lifecycle(scenery,mats)
  const auditor=observe(yards),point=new Vector3()
  assert.equal(yards.buses.length,198)
  for(const bus of yards.buses)for(const i of [-7,-5,-2,0,2,5,7])for(const k of [-7,-5,-3,0,3,5,7]){
    point.set(bus.x+i,2,bus.z+k);yards.update(point,.5,.3)
    auditor.sample(point,bus.seed,false,false)
  }
  report.static=auditor.result()
  assert.equal(report.static.samples,9702)
  yards.dispose()
  for(const [width,height] of [[1067,602],[602,1067],[430,932],[932,430],[768,900],[900,768]])await t.test(width+'x'+height,t=>{
    const city=new Waterfront(scenery,kernel,mats)
    const zone=new Zone(view,kernel,mats,true,resident,city),{yards}=city
    t.after(()=>{zone.dispose();city.dispose()})
    function setup(t,hero){
      const world=new Physics(),player=new Walker(world,...mgm.point),support=new VehicleSupport()
      const scene=new Group(),cars=[],sync=()=>world.replace(zone.obstacles)
      const fleet=new StreetFleet(world,player,hero,scene,cars,city.roma.parked,sync)
      fleet.depot=new DepotFleet(yards.buses,world,sync,support)
      t.after(()=>{for(const c of cars)c.model.dispose();world.dispose()})
      sync()
      return {world,player,support,scene,cars,fleet}
    }

    const walkProbe=observe(yards),rideProbe=observe(yards)
    const hero=createPerson({variant:0}),{world,player,support,scene,cars,fleet}=setup(t,hero.root)
    const life=new StreetLife(scene,new StreetNetwork(data).routeThrough(testCircuit)),warnings=[]
    const ground=p=>surface(view.district,view.altitude,p.x,p.z,p.y)
    const play=new StreetPlay(world,player,life,hero,scene,(x,z,y)=>ground({x,z,y}).kind==='sea',s=>warnings.push(s))
    t.after(()=>{play.dispose();life.dispose();hero.dispose()})
    play.fleet=fleet;life.support=support
    life.updateDistrict(view,arrivalFixtures(mgm,[...zone.street.obstacles,...(zone.roma?.colliders??city.roma.parked.colliders),
      ...yards.colliders,...city.gates.colliders].filter(o=>Math.abs(o.x-view.x)<235&&Math.abs(o.z-view.z)<235&&o.height!==0)))
    // The scheduled route runs outside this view while the local fleet is active.
    const service=life.traffic.service.find(c=>c.kind==='bus'),from=[service.x,service.z]
    fleet.onParking=(seed,motor)=>life.parkCurb(seed,motor)
    fleet.exitFloor=(motor,p)=>{
      const y=support.exitHeight(motor,view,p)
      if(y!==undefined&&life.doorFree(p.x,y,p.z,motor))return y
    }
    const camera=new PerspectiveCamera(59,width/height,.055,6200),focus=new Vector3()
    const orbit=new MotorCamera(),chase=new ChaseCamera(),dt=1/60
    const keys={yaw:mgm.yaw,pitch:.087,down:()=>false,take:()=>false,reset:()=>{}}
    function interact(current){
      let used=false
      const motor=play.input({...keys,take:key=>key==='KeyE'&&!used&&(used=true)},current)
      if(motor){keys.yaw=motor.yaw;keys.pitch=.18;orbit.reset();chase.reset()}
      return motor
    }
    function tick(motor,forward,brake=false){
      const actor=motor??player,previous={x:actor.x,z:actor.z}
      if(motor)motor.step({forward,brake},dt)
      else{play.input(keys);player.step({yaw:keys.yaw,forward,run:true},dt)}
      const h=ground(actor),y=walkFloor(actor.x,actor.z)??h.y
      assert.notEqual(h.kind,'sea')
      if(motor)motor.y=y
      else player.followGround(y)
      life.step(dt,player,motor,previous);play.advance(dt,motor)
      if(motor){
        support.update(motor,view,dt,cars[0].model.root)
        orbit.update(camera,focus,motor,keys,zone.obstacles,zone.roma?.cameraBounds,dt)
      }else chase.update(camera,focus,player,keys,1,zone.obstacles,dt)
      assert.ok(motor?orbit.safe:chase.safe,'blocked camera')
      yards.update(camera.position,.5,.25)
      ;(motor?rideProbe:walkProbe).sample(camera.position,220050,!!motor)
      assert.ok(Math.hypot(actor.x-previous.x,actor.z-previous.z)<=Math.abs(motor?.speed??5.4)*dt+.001,'position jump')
    }
    const seed=220050
    function parked(count){
      yards.update(camera.position,.5,.25)
      const shade=yards.getObjectByName('Zona B · parked shade'),ids=shade.userData.drawn
      const bodies=['close','middle','distance'].flatMap(lod=>yards.getObjectByName('Zona B · coach '+lod).userData.drawn)
      assert.equal(bodies.filter(n=>n===seed).length,count)
      assert.equal(ids.filter(n=>n===seed).length,count)
      if(count){
        const matrix=new Matrix4()
        shade.getMatrixAt(ids.indexOf(seed),matrix)
        return new Vector3().setFromMatrixPosition(matrix)
      }
    }
    const startPoint=resolveArrival(mgm,view,world,(x,y,z)=>life.doorFree(x,y,z),[...city.roma.parked.colliders,...yards.buses.map(b=>b.solid)])
    assert.ok(startPoint)
    assert.deepEqual([startPoint.x,startPoint.z],mgm.point)
    player.place(startPoint.x,startPoint.z,startPoint.y)
    for(const [x,z] of [[-460,401],[-476.16,399.74]]){
      keys.yaw+=Math.round((Math.atan2(x-player.x,z-player.z)-keys.yaw)/.006)*.006
      for(let i=0;i<400&&(x-player.x)*Math.sin(keys.yaw)+(z-player.z)*Math.cos(keys.yaw)>.57;i++)tick(undefined,1)
      for(let i=0;i<18;i++)tick(undefined,0)
      assert.ok(Math.hypot(player.x-x,player.z-z)<1,'missed waypoint')
    }
    const start=parked(1)
    assert.deepEqual([start.x,start.z],[-478,396])
    assert.equal(play.state().near,'depot-'+seed)
    assert.ok(!world.isClear(start.x,0,start.z))
    const bus=interact()
    assert.equal(bus?.kind,'bus')
    assert.equal(play.state(bus).depot,seed)
    assert.equal(cars.length,1);parked(0)
    assert.ok(Math.hypot(bus.x-start.x,bus.z-start.z)<.001&&cars[0].model.root.parent===scene)
    assert.ok(world.isClear(start.x,0,start.z))
    for(let i=0;i<240&&bus.z-start.z<10;i++)tick(bus,1)
    for(let i=0;i<70;i++)tick(bus,0,true)
    assert.ok(bus.z-start.z>10)
    assert.deepEqual([bus.speed,bus.damage,life.stats.contacts],[0,0,0])
    assert.ok(life.traffic.cars.length&&life.traffic.people.length)
    assert.ok(life.traffic.service.includes(service)&&Math.hypot(service.x-from[0],service.z-from[1])>1)
    assert.equal(interact(bus),undefined)
    assert.equal(cars.length,0)
    const stop=parked(1)
    assert.ok(Math.hypot(stop.x-bus.x,stop.z-bus.z)<.001)
    assert.ok(world.isClear(start.x,0,start.z)&&!world.isClear(stop.x,bus.y,stop.z))
    assert.ok(world.isClear(player.x,player.y,player.z))
    assert.equal(play.state().near,'depot-'+seed)
    const again=interact()
    assert.equal(play.state(again).depot,seed)
    assert.ok(again.seated&&cars.length===1&&world.isClear(stop.x,again.y,stop.z))
    assert.ok(Math.hypot(again.x-stop.x,again.z-stop.z)<.001)

    parked(0)
    const turnaround=again.z
    const reverse=observe(yards)
    for(let i=0;i<320&&again.z-start.z>1.25;i++){
      tick(again,-1);reverse.sample(camera.position,seed,true)
    }
    for(let i=0;i<70;i++){
      tick(again,0,true);reverse.sample(camera.position,seed,true)
    }
    assert.ok(Math.abs(again.z-start.z)<.4,'failed to return to the original bay')
    assert.deepEqual([again.speed,again.damage,life.stats.contacts],[0,0,0])
    assert.equal(interact(again),undefined)
    assert.equal(cars.length,0)
    const back=parked(1)
    assert.ok(Math.hypot(back.x-again.x,back.z-again.z)<.001)
    assert.equal(play.state().near,'depot-'+seed)
    assert.deepEqual(warnings,[])
    report.experiments.push({width,height,startZ:start.z,turnaroundZ:turnaround,returnZ:back.z,damage:again.damage,contacts:life.stats.contacts,
      walk:walkProbe.result(),driveIncludingReturn:rideProbe.result(),returnOnly:reverse.result()})
  })
  assert.equal(report.experiments.length,6)
  const poses=report.experiments.map(e=>[e.startZ,e.turnaroundZ,e.returnZ])
  for(const pose of poses)assert.deepEqual(pose,poses[0])
  const file=process.env.COACH_REPORT
  if(file)writeFileSync(file,JSON.stringify(report,null,2)+'\n',{flag:'wx'})
})
