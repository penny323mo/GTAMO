import {test} from 'node:test'
import {serviceDriver,driveToService} from '../tools/hero/service-driver.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Group,Texture} from 'three'
import {Garage,serviceBay,ownerSeed} from '../src/life/garage.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {StreetFleet} from '../src/life/player-fleet.ts'
import {Waterfront,Zone} from '../src/render/zone.ts'
import {Physics} from '../src/sim/physics.ts'
import {VehicleSupport} from '../src/sim/vehicle-support.ts'
import {Walker} from '../src/sim/walk.ts'
import {CityIndex} from '../src/world/index.ts'
import {StreetNetwork,testCircuit} from '../src/world/network.ts'
import {walks,walkFloor} from '../src/world/walks.ts'
import {refineMarineRoads,isMarineRoad} from '../src/world/marine-roads.ts'
import {gradedRoads,makeKernel} from '../src/world/street.ts'
import {napePreload,selectView} from '../src/world/district.ts'
import {romaParking} from '../src/roma/parked-layout.ts'
import {romaCurb} from '../src/roma/furnish.ts'
import {createParked} from '../src/roma/parked.ts'

async function geometry(t){
  await Physics.init()
  const asset=name=>readFileSync(new URL('../public/'+name,import.meta.url))
  const data=JSON.parse(gunzipSync(asset('macao.json.gz')))
  data.roads=refineMarineRoads(data.roads)
  const index=new CityIndex(data),heights=gradedRoads(data.roads),texture=new Texture()
  texture.userData.sharedSurface=true
  const kernel=await makeKernel(asset('ribbon.wasm'))
  const mat={color:texture,arm:texture,normal:texture},mats={road:mat,slab:mat,walk:mat}
  const {resident,scenery}=napePreload(index,heights,data.roads.filter(isMarineRoad))
  const city=new Waterfront(scenery,kernel,mats),[x,z]=walks[0].point
  const view=selectView(index,heights,{id:1,x,z}),zone=new Zone(view,kernel,mats,true,resident,city)
  t.after(()=>{zone.dispose();city.dispose();texture.dispose()})
  const fixed=new Set(city.roma.parked.colliders)
  const obstacles=zone.obstacles.filter(p=>!fixed.has(p))
  const fixtures=[...zone.street.obstacles,...zone.roma.colliders.filter(p=>!fixed.has(p))]
  return {view,obstacles,fixtures,circuit:new StreetNetwork(data).routeThrough(testCircuit)}
}

async function replay({view,obstacles,fixtures,circuit},{delay=0,cadence=6,lag=0}){
  const [x,z]=walks[0].point,dt=1/60,scene=new Group(),actor=new Group()
  const physics=new Physics(),player=new Walker(physics,x,z)
  const parked=createParked(romaParking(romaCurb)),life=new StreetLife(scene,circuit)
  const support=new VehicleSupport(),garage=new Garage()
  const sync=()=>physics.replace([...obstacles,...parked.colliders])
  const fleet=new StreetFleet(physics,player,actor,scene,[],parked,sync)
  scene.add(actor);sync()
  life.updateDistrict(view,[...fixtures,...parked.colliders])
  player.place(x,z,walkFloor(x,z))
  let frames=0
  function walk(forward=0,right=0){
    const prior={x:player.x,z:player.z}
    player.step({yaw:Math.PI/2,forward,right},dt)
    player.followGround(walkFloor(player.x,player.z))
    life.step(dt,player,undefined,prior)
    frames++
  }
  try{
    for(let i=0;i<Math.round(delay*60);i++)walk()
    for(let i=0;i<410&&player.x<33.55;i++)walk(1)
    for(let i=0;i<30&&player.speed>.01;i++)walk()
    for(let i=0;i<210&&player.z<-6.7;i++)walk(0,1)
    for(let i=0;i<30&&player.speed>.01;i++)walk()
    const door=fleet.nearest()
    assert.equal(door?.target?.seed,ownerSeed)
    const m=fleet.board(door)
    assert.equal(m.kind,'car')
    const start=frames/60
    // Playwright's pressed keys and the game's sampled input may differ for
    // several ticks. Send key-up before key-down, as the live driver does.
    const keys=new Set(),pressed=new Set(),pending=[]
    let last,i=0
    const keyboard={
      down(key){
        assert.ok(['w','a','s','d','Space'].includes(key))
        assert.ok(!pressed.has(key))
        pressed.add(key)
        pending.push(()=>keys.add(key))
      },
      up(key){
        assert.ok(pressed.delete(key))
        pending.push(()=>keys.delete(key))
      }
    }
    const read=()=>({age:frames*dt,heading:m.yaw,speed:m.speed,x:m.x,z:m.z,drive:m.kind,
      clear:!life.traffic.cars.some(c=>c.z>-4&&c.z<.4&&c.x>m.x-34&&c.x<m.x+11),
      streetPlay:{curb:fleet.curb.model.target.seed}})
    function tick(){
      const prior={x:m.x,z:m.z}
      const forward=Number(keys.has('w'))-Number(keys.has('s'))
      const right=Number(keys.has('d'))-Number(keys.has('a'))
      m.step({forward,right,brake:keys.has('Space')},dt)
      m.y=walkFloor(m.x,m.z)
      life.step(dt,player,m,prior)
      last=support.update(m,view,dt,fleet.curb.model.root)
      frames++
    }
    function waitForTimeout(){
      const span=Array.isArray(cadence)?cadence[i%cadence.length]:cadence
      const latency=Array.isArray(lag)?lag[i%lag.length]:lag
      for(let f=0;f<span;f++){
        if(f>=latency&&pending.length)pending.shift()()
        if(f===span-1)while(pending.length)pending.shift()()
        tick()
      }
      i++
    }
    const stopped=await driveToService({keyboard,waitForTimeout},read)
    assert.equal(pressed.size,0)
    waitForTimeout()
    assert.equal(keys.size,0)
    assert.equal(stopped.speed,0)
    assert.equal(m.speed,0)
    assert.ok(m.distance>46&&m.distance<53)
    assert.ok(last.grounded)
    assert.ok(Math.hypot(m.x-serviceBay.x,m.z-serviceBay.z)<1.8)
    assert.equal(garage.state(m,ownerSeed).inBay,true)
    assert.equal(life.stats.contacts,0)
    assert.equal(life.stats.impacts,0)
    assert.equal(m.damage,0)
    assert.equal(garage.cash,300)
    return {start,end:stopped.age,x:m.x,z:m.z,distance:m.distance}
  }finally{life.dispose();parked.dispose();physics.dispose()}
}

// Reproduce short and delayed launches, including lane arrivals. Inputs
// change every 4–12 physics ticks (15 to 5 Hz) with 0–3 ticks of latency.
function variation(id){
  let seed=423870+id
  const rand=n=>((seed=(1664525*seed+1013904223)>>>0)>>>4)%n
  const delay=.1*rand(id<80?130:id<144?480:id<234?400:1050)
  const cadence=Array.from({length:61},()=>4+rand(9))
  const lag=Array.from({length:63},()=>rand(4))
  return {delay,cadence,lag}
}

test('sampled directional keys drive the actual B1 car from Roma to the service bay',async t=>{
  const world=await geometry(t),runs=[]
  for(const cadence of [4,6,9,12])runs.push(await replay(world,{cadence,lag:1}))
  const cases=process.env.STREET_DRIVER_STRESS==='1'?Array.from({length:294},(_,i)=>i):
    [81,100,129,142,180,235,240,265,291]
  for(const id of cases){
    try{runs.push(await replay(world,variation(id)))}
    catch(error){throw new Error('B1 driver variation '+id,{cause:error})}
  }
  const range=field=>[Math.min(...runs.map(r=>r[field])),Math.max(...runs.map(r=>r[field]))]
  t.diagnostic(JSON.stringify({runs:runs.length,start:range('start'),x:range('x'),z:range('z'),metres:range('distance')}))
})

test('the keyboard driver rejects a wrong car and releases held keys on interrupted readback',async()=>{
  const seated={age:13.1,x:35.295,z:-6.099,speed:0,heading:.332,drive:'car',streetPlay:{curb:6601}}
  const plan=serviceDriver()
  assert.throws(()=>plan({...seated,streetPlay:{curb:6602}}))
  assert.deepEqual([...plan({...seated,age:8})],['Space'])
  assert.deepEqual([...plan(seated)],['w'])
  assert.deepEqual([...plan(seated)],['w'])
  let n=0
  const log=[]
  const keyboard={down:k=>log.push('down '+k),up:k=>log.push('up '+k)}
  await assert.rejects(driveToService({keyboard,waitForTimeout(){}},()=>{
    if(n++)throw Error('read interrupted')
    return seated
  }),/read interrupted/)
  assert.deepEqual(log,['down w','up w'])
})
