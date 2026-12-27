import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Group,Matrix4,PerspectiveCamera,Texture,Vector3} from 'three'
import {createPerson} from '../src/actors/index.ts'
import {DepotFleet} from '../src/life/depot-fleet.ts'
import {StreetFleet} from '../src/life/player-fleet.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {StreetPlay} from '../src/life/street-play.ts'
import {ChaseCamera} from '../src/render/chase.ts'
import {MotorCamera} from '../src/render/motor-camera.ts'
import {Waterfront,Zone} from '../src/render/zone.ts'
import {Physics} from '../src/sim/physics.ts'
import {VehicleSupport} from '../src/sim/vehicle-support.ts'
import {Walker} from '../src/sim/walk.ts'
import {napePreload,selectView} from '../src/world/district.ts'
import {CityIndex} from '../src/world/index.ts'
import {isMarineRoad,refineMarineRoads} from '../src/world/marine-roads.ts'
import {StreetNetwork,testCircuit} from '../src/world/network.ts'
import {gradedRoads,makeKernel,surface} from '../src/world/street.ts'
import {walkFloor,walks} from '../src/world/walks.ts'

test('Zona B coach access in the assembled MGM district',async t=>{
  await Physics.init()
  const data=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
  data.roads=refineMarineRoads(data.roads)
  const index=new CityIndex(data),heights=gradedRoads(data.roads)
  const {scenery,resident}=napePreload(index,heights,data.roads.filter(isMarineRoad))
  const mgm=walks.find(w=>w.id==='mgm'),view=selectView(index,heights,{id:1,x:mgm.point[0],z:mgm.point[1]})
  const texture=new Texture();texture.userData.sharedSurface=true
  const tex={color:texture,normal:texture,arm:texture},mats={road:tex,walk:tex,slab:tex}
  const kernel=await makeKernel(readFileSync('public/ribbon.wasm')),city=new Waterfront(scenery,kernel,mats)
  const zone=new Zone(view,kernel,mats,true,resident,city),{yards}=city
  t.after(()=>{zone.dispose();city.dispose();texture.dispose()})
  function setup(t,hero){
    const world=new Physics(),player=new Walker(world,...mgm.point),support=new VehicleSupport()
    const scene=new Group(),cars=[],sync=()=>world.replace(zone.obstacles)
    const fleet=new StreetFleet(world,player,hero,scene,cars,city.roma.parked,sync)
    fleet.depot=new DepotFleet(yards.buses,world,sync)
    t.after(()=>{for(const c of cars)c.model.dispose();world.dispose()})
    sync()
    return {world,player,support,scene,cars,fleet}
  }

  await t.test('all 86 public doors allow exit and re-entry, 112 restricted buses stay unavailable',t=>{
    const {world,player,support,fleet}=setup(t,new Group())
    let open=0,restricted=0
    for(const b of yards.buses){
      const c=Math.cos(b.yaw),s=Math.sin(b.yaw),x=b.x+c*1.84+s*3.74,z=b.z-s*1.84+c*3.74
      player.place(x,z,b.y) // Static door survey only, separate from the walking replay.
      const door=fleet.nearest()
      if(!b.public){assert.notEqual(door?.seed,b.seed);restricted++;continue}
      const local=selectView(index,heights,{id:b.seed,x,z})
      fleet.exitFloor=(motor,p)=>support.exitHeight(motor,local,p)
      assert.ok(world.isClear(x,b.y,z),'blocked door '+b.seed)
      assert.equal(door?.seed,b.seed)
      const bus=fleet.board(door)
      assert.ok(bus?.seated&&fleet.exit(bus),'board or exit '+b.seed)
      const next=fleet.nearest()
      assert.equal(next?.seed,b.seed)
      const again=fleet.board(next)
      assert.ok(again?.seated,'reboard '+b.seed)
      fleet.detach(again)
      open++
    }
    assert.deepEqual([open,restricted],[86,112])
  })

  await t.test('run from MGM, drive, brake, leave and reboard the same coach with live traffic',t=>{
    const hero=createPerson({variant:0}),{world,player,support,scene,cars,fleet}=setup(t,hero.root)
    const life=new StreetLife(scene,new StreetNetwork(data).routeThrough(testCircuit)),warnings=[]
    const ground=p=>surface(view.district,view.altitude,p.x,p.z,p.y)
    const play=new StreetPlay(world,player,life,hero,scene,(x,z,y)=>ground({x,z,y}).kind==='sea',s=>warnings.push(s))
    t.after(()=>{play.dispose();life.dispose();hero.dispose()})
    play.fleet=fleet;life.support=support
    life.updateDistrict(view,[...zone.street.obstacles,...(zone.roma?.colliders??city.roma.parked.colliders),
      ...yards.colliders,...city.gates.colliders].filter(o=>Math.abs(o.x-view.x)<235&&Math.abs(o.z-view.z)<235&&o.height!==0))
    // The scheduled route runs outside this view while the local fleet is active.
    const service=life.traffic.service.find(c=>c.kind==='bus'),from=[service.x,service.z]
    fleet.onParking=(seed,motor)=>life.parkCurb(seed,motor)
    fleet.exitFloor=(motor,p)=>{
      const y=support.exitHeight(motor,view,p)
      if(y!==undefined&&life.doorFree(p.x,y,p.z,motor))return y
    }
    const camera=new PerspectiveCamera(59,1067/602,.055,6200),focus=new Vector3()
    const orbit=new MotorCamera(),chase=new ChaseCamera(),dt=1/60
    const keys={yaw:mgm.yaw,pitch:.087,down:()=>false,take:()=>false,reset:()=>{}}
    function interact(current){
      let used=false
      const motor=play.input({...keys,take:key=>key==='KeyE'&&!used&&(used=true)},current)
      if(motor){keys.yaw=motor.yaw;keys.pitch=.18}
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
      assert.ok(Math.hypot(actor.x-previous.x,actor.z-previous.z)<=(motor?.speed??5.4)*dt+.001,'position jump')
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
    player.place(...mgm.point,walkFloor(...mgm.point)??ground(player).y)
    for(const [x,z] of [[-460,401],[-476.16,399.74]]){
      keys.yaw+=Math.round((Math.atan2(x-player.x,z-player.z)-keys.yaw)/.006)*.006
      for(let i=0;i<400&&(x-player.x)*Math.sin(keys.yaw)+(z-player.z)*Math.cos(keys.yaw)>.57;i++)tick(undefined,1)
      for(let i=0;i<18;i++)tick(undefined,0)
      assert.ok(Math.hypot(player.x-x,player.z-z)<1,'missed waypoint')
    }
    const start=parked(1)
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
    parked(0);fleet.detach(again)
    assert.deepEqual(warnings,[])
  })
})
