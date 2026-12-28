import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {createVehicle} from '../src/actors/vehicle.ts'
import {StreetFleet} from '../src/life/player-fleet.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {Motor} from '../src/sim/motor.ts'
import {Walker} from '../src/sim/walk.ts'
import {Physics} from '../src/sim/physics.ts'

await Physics.init()

// car-local -X is the actual driver side. These fixtures reproduce the
// clearance failures measured against the rotating door and dressed lead.
const intrusions=[
  [-1.58,.62,.18,.18],[-1.6,.815,.28,.67],[-1.55,-.61,.32,.36],
  [-1.1,.6,.12,.3],[-1.2,-.38,.15,.25],[-2.32,2.73,1.82,4.48],
  [-2.02,2.75,1.82,4.48],[-2.21,-2.73,1.82,4.48],[-1.93,.02,.13,4.4]
]
function fixture(t,{yaw=0,kind='car',level=0}={}){
  const world=new Physics(),scene=new Group(),hero=new Group(),cars=[]
  const m=new Motor(world,kind,35.896,-1.457,yaw),model=createVehicle(kind)
  m.y=level;m.seated=true
  scene.add(hero,model.root)
  const p=new Walker(world,-40,10),life=new StreetLife(scene,[],[m])
  const fleet=new StreetFleet(world,p,hero,scene,cars,{},()=>{})
  const c=Math.cos(yaw),s=Math.sin(yaw)
  const point=(x,z)=>({x:m.x+x*c+z*s,z:m.z-x*s+z*c})
  const local=()=>[(p.x-m.x)*c-(p.z-m.z)*s,(p.x-m.x)*s+(p.z-m.z)*c].map(v=>Math.round(1000*v)+0)
  const box=(x,z,width,depth,height=2.3,base=level,turn=0)=>({...point(x,z),width,depth,base,height,yaw:yaw+turn})
  const probes=[]
  fleet.exitFloor=(v,at,sweep)=>{
    probes.push(!!sweep)
    return life.doorFree(at.x,level,at.z,v,sweep)?level:undefined
  }
  assert.equal(fleet.accept({motor:m,model}),m)
  assert.equal(hero.parent,model.seat)
  const right=point(-1.53,0)
  const clear=()=>world.isClear(right.x,level,right.z)&&life.doorFree(right.x,level,right.z,m)
  const blocked=()=>{
    assert.equal(fleet.exit(m),true,'retain an alternate landing')
    assert.deepEqual(local(),[1530,0],'take the next clear side')
    assert.equal(m.door,0,'the blocked right door must stay shut')
    assert.equal(hero.parent,scene)
    assert.equal(m.seated,false)
    assert.deepEqual(probes,[true,false])
  }
  t.after(()=>{life.dispose();model.dispose();world.dispose()})
  return {world,scene,hero,cars,p,life,fleet,m,model,local,box,probes,clear,point,blocked}
}

for(const yaw of [0,Math.PI/2,-.917,2.57])test('a clear landing does not excuse a blocked sweep at heading '+yaw,t=>{
  for(const shape of intrusions){
    const f=fixture(t,{yaw,level:7.25})
    f.world.replace([f.box(...shape)])
    assert.ok(f.clear(),'fixture should pass the original capsule check '+shape)
    assert.ok(f.fleet.exit(f.m))
    assert.deepEqual(f.local(),[1530,0],shape.join(' '))
    assert.equal(f.m.door,0)
    assert.equal(f.hero.parent,f.scene)
  }
})

for(const kind of ['parked','traffic','claimed','resident','former'])test('the swing avoids a '+kind+' without needing a physics proxy',t=>{
  const f=fixture(t,{yaw:1.18}),{life,point,cars,m}=f
  const vehicle={...point(-2.32,2.73),yaw:m.yaw,y:m.y,kind:'car',length:4.48,width:1.82}
  const person={...point(-1.58,.87),y:m.y}
  if(kind==='parked')life.parkCurb(82,vehicle)
  if(kind==='traffic')life.traffic={cars:[vehicle],people:[]}
  if(kind==='claimed')cars.push({motor:vehicle})
  if(kind==='resident')life.traffic={cars:[],people:[person]}
  if(kind==='former')life.displaced.add({...person,id:87,person:{root:new Group()},dispose(){}})
  assert.ok(f.clear())
  f.blocked()
})

test('other decks, free corners and a side rail outside the envelope stay clear',t=>{
  const {world,box,fleet,m,local,life,point,probes}=fixture(t,{yaw:.827,level:8.1})
  world.replace([box(-1.58,.62,.18,.18,2.1,0),box(-1.58,.62,.18,.18,1.2,10.8),
    box(-2.29,.1,.18,4),box(-1.61,1.36,.26,.26),box(-1.45,-1.05,.47,.35)])
  life.traffic={cars:[{...point(-1.55,0),kind:'bus',yaw:m.yaw,y:0}],people:[{...point(-1.55,0),y:11}]}
  assert.ok(fleet.exit(m))
  assert.deepEqual(local(),[-1530,0])
  assert.deepEqual(probes,[true])
  assert.equal(m.door,1)
})

test('a refused exit preserves the motor, controls and seat until the swept area clears',t=>{
  const f=fixture(t,{yaw:-.61}),{fleet,m,hero,model,world,box}=f
  m.speed=.6;m.damage=.4
  const post=box(-1.58,.62,.18,.18)
  const others=[box(1.53,0,.35,.35),box(0,2.94,.35,.35),box(0,-2.94,.35,.35)]
  world.replace([post,...others])
  assert.ok(f.clear())
  for(let i=0;i<3;i++){
    assert.equal(fleet.exit(m),false)
    assert.ok(m.seated&&m.door===0&&m.speed===.6&&m.damage===.4&&hero.parent===model.seat)
    assert.equal(fleet.roadVehicles.length,1)
  }
  world.replace(others)
  assert.ok(fleet.exit(m))
  assert.deepEqual(f.local(),[-1530,0])
})

test('sweep applies with no optional floor callback, before trying the rear or front',t=>{
  for(const [sign,x] of [[-1,-2.94],[1,2.94]]){
    const f=fixture(t,{yaw:2.03}),{world,box,fleet,m}=f
    fleet.exitFloor=undefined
    const fixed=[box(-1.58,.62,.18,.18),box(1.53,0,.35,.35)]
    if(sign>0)fixed.push(box(0,-2.94,.35,.35))
    world.replace(fixed)
    assert.ok(fleet.exit(m))
    assert.deepEqual(f.local(),[0,x*1000])
    assert.equal(m.door,0)
  }
})

test('motorcycle does not acquire a car door, or lose its normally clear landing',t=>{
  const f=fixture(t,{kind:'bike'}),{world,box,fleet,m}=f
  world.replace([box(-1.58,.62,.18,.18)])
  assert.ok(fleet.exit(m))
  assert.deepEqual(f.local(),[-990,0])
  assert.deepEqual(f.probes,[false])
})

test('clearance follows an angled rail, not its world bounds',t=>{
  const {world,box,fleet,m,local}=fixture(t,{yaw:-1.15})
  // z-x=3.14 at the centre line. Its AABB reaches into the measured
  // sweep, but the rail passes outside the leaf and hand.
  world.replace([box(-2.04,1.1,.09,2.1,2.5,0,Math.PI/4)])
  assert.ok(fleet.exit(m))
  assert.deepEqual(local(),[-1530,0])
  assert.equal(m.door,1)
})

test('the window and elbow can pass over a kerb beyond the shoes',t=>{
  const {world,box,fleet,m,local}=fixture(t,{yaw:1.36})
  world.replace([box(-1.95,.2,.09,2.1,.19)])
  assert.ok(fleet.exit(m))
  assert.deepEqual(local(),[-1530,0])
})

test('a van nose beyond standard saloon length obstructs the hinge',t=>{
  const f=fixture(t,{yaw:.92}),{m,point,life}=f
  const van={...point(-2.32,3.42),yaw:m.yaw,y:m.y,kind:'car',length:5.86,width:1.97}
  life.parkCurb(180,van)
  assert.ok(f.clear())
  f.blocked()
})

test('an unsupported drop cannot become a landing when a sweep is requested',t=>{
  const {fleet,m,hero,model}=fixture(t,{yaw:.13})
  fleet.exitFloor=()=>undefined
  assert.equal(fleet.exit(m),false)
  assert.ok(m.seated&&m.door===0&&hero.parent===model.seat)
})

test('Rua de Roma road and street furniture allow the actual saloon to open',async t=>{
  const {setup}=await import('./hail-world.mjs')
  const {VehicleSupport}=await import('../src/sim/vehicle-support.ts')
  const {physics,life,scene,view,player,close}=setup()
  t.after(close)
  const support=new VehicleSupport()
  for(const x of [35.896,36.54]){
    const m=new Motor(physics,'car',x,-1.457,Math.PI/2),hero=new Group(),model=createVehicle('car')
    m.seated=true
    scene.add(model.root)
    t.after(()=>model.dispose())
    const fleet=new StreetFleet(physics,player,hero,scene,[],{},()=>{})
    fleet.exitFloor=(v,p,sweep)=>{
      const y=support.exitHeight(v,view,p)
      if(y!==undefined&&life.doorFree(p.x,y,p.z,v,sweep))return y
    }
    assert.ok(fleet.accept({motor:m,model}))
    assert.ok(fleet.exit(m))
    assert.ok(Math.hypot(player.x-x,player.z-.073)<.001)
    assert.equal(m.door,1)
  }
})
