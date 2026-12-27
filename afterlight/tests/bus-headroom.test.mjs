import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Box3} from 'three'
import {createVehicle} from '../src/actors/vehicle.ts'
import {createReclaimedGates} from '../src/roma/reclaimed-gates.ts'
import {frames} from '../src/roma/straits-frames.ts'
import {MarineMotion} from '../src/sim/marine-motion.ts'
import {Motor} from '../src/sim/motor.ts'
import {Physics} from '../src/sim/physics.ts'
import {napePreload,selectView} from '../src/world/district.ts'
import {CityIndex} from '../src/world/index.ts'
import {isMarineRoad,marinePart,refineMarineRoads} from '../src/world/marine-roads.ts'
import {gradedRoads,surface} from '../src/world/street.ts'

await Physics.init()
const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const dt=1/60
function scene(t){
  const p=new Physics()
  t.after(()=>p.dispose())
  return p
}

test('a moving coach strikes the Zone B parking sign above the clear post, but its entrance remains open',t=>{
  const world=scene(t)
  const gates=createReclaimedGates(napePreload(new CityIndex(city),gradedRoads(city.roads)).scenery)
  t.after(()=>gates.dispose())
  const sign=gates.colliders.find(o=>o.base>2)
  assert.ok(sign)
  const {x,z,yaw}=sign,u=Math.sin(yaw),v=Math.cos(yaw)
  world.replace(gates.colliders)
  for(const offset of [2.95,1.57]){
    const coach=new Motor(world,'bus',x+v*offset-u*12,z-u*offset-v*12,yaw)
    coach.seated=true;coach.speed=11
    for(let j=0;j<120;j++)coach.step({forward:1},dt)
    const along=(coach.x-x)*u+(coach.z-z)*v
    if(offset===2.95){
      assert.ok(along>10)
      assert.equal(coach.damage,0)
    }else{
      // The 36 cm gap clears the post and plinth, but not the sign plate.
      assert.ok(along<-coach.length/2,'drove through raised parking sign at '+along)
      assert.ok(coach.damage>.1)
    }
  }
})

test('the bus sweep covers the measured roof without claiming extra height for short vehicles',t=>{
  const world=scene(t),model=createVehicle('bus')
  t.after(()=>model.dispose())
  model.root.updateMatrixWorld(true)
  const roof=new Box3().setFromObject(model.root,true).max.y
  assert.ok(roof>3&&roof<=3.09)
  for(const [kind,base,stop] of [['bus',roof-.01,true],['bus',3.15,false],['car',2.2,false],['bike',2.2,false],['bus',2.2,true]]){
    world.replace([{x:0,z:0,width:9,depth:.3,height:.22,yaw:0,base}])
    const v=new Motor(world,kind,0,-14,0)
    v.seated=true;v.speed=10
    for(let j=0;j<120;j++)v.step({forward:1},dt)
    if(stop){
      assert.ok(v.z<-v.length/2&&v.speed<.1&&v.damage>.1,JSON.stringify({kind,base,z:v.z}))
    }else assert.ok(v.z>10&&v.damage===0)
  }
})

test('height is part of the swept shape identity and the 13 cm underbody gap survives',t=>{
  const world=scene(t),p={x:0,y:8,z:-12},d={x:0,y:0,z:24}
  const low={width:2.42,length:9.25,yaw:0}
  const tall={...low,roof:3.09}
  world.replace([{x:0,z:0,width:9,depth:.3,yaw:0,base:10.4,height:.4}])
  for(const vehicle of [low,tall,low,tall]){
    const hit=world.move(p,d,undefined,vehicle)
    if(vehicle===low)assert.ok(hit.z>23.99&&!hit.normalLoss)
    else assert.ok(hit.z<8&&hit.normalLoss>20)
  }
  world.replace([{x:0,z:0,width:9,depth:.3,yaw:0,base:8,height:.085}])
  assert.ok(world.move(p,d,undefined,tall).z>23.99)
  world.sizePerson(1.98,.39)
  world.replace([{x:0,z:0,width:9,depth:.3,yaw:0,base:10.4,height:.4}])
  assert.ok(world.move(p,d).z>23.99)
})

test('Sai Van coach tracks its own sloped deck and can pass under a beam on the other level',t=>{
  const world=scene(t),roads=refineMarineRoads(city.roads),alt=gradedRoads(roads)
  const index=new CityIndex({...city,roads}),sea=roads.filter(isMarineRoad)
  const deck=frames('saiVan',sea.filter(r=>marinePart(r).bridge==='saiVan'),alt)
  const motion=new MarineMotion(sea,alt)
  // A synthetic beam spans both lanes at one height. The grade, rails, roads
  // and deck selection come from the game. No real clearance is inferred.
  for(const z0 of [620,876])for(const lower of [false,true])for(const [beamBelow,headroom,exact] of [
    [!lower,2.4],[lower,2.4],[lower,2.95],[lower,3.2],[lower,3.08,true],[lower,3.18,true],
  ]){
    const s=deck.at(z0),yaw=Math.atan2(s.dx,s.dz)
    const lane=lower?-3:-9
    const [x,y,z]=s.p(lane,lower?-7.15:0,-12)
    const view=selectView(index,alt,{x,z,id:1})
    const [bx,h,bz]=s.p(exact?lane:-6,beamBelow?-7.15:0)
    const deckY=exact?surface(view.district,view.altitude,bx,bz,h).y:h
    assert.ok(Math.abs(deckY-h)<.05)
    const base=deckY+headroom
    world.replace([...motion.near(x,z),{x:bx,z:bz,yaw,base,width:16,depth:.36,height:.4}])
    const v=new Motor(world,'bus',x,z,yaw)
    v.y=y;v.seated=true;v.speed=10
    const floor=()=>surface(view.district,view.altitude,v.x,v.z,v.y)
    v.y=motion.settle(v,x,z,floor()).y
    const initial=v.y
    for(let j=0;j<120;j++){
      const oldX=v.x,oldZ=v.z
      v.step({forward:1},dt,view)
      const ground=motion.settle(v,oldX,oldZ,floor())
      assert.notEqual(ground.kind,'sea')
      assert.ok(Math.abs(ground.y-v.y)<.04)
      v.y=ground.y
    }
    const dist=(v.x-x)*s.dx+(v.z-z)*s.dz
    const msg=JSON.stringify({z0,lower,beamBelow,headroom,dist,dy:v.y-initial})
    assert.ok(Math.abs(v.y-initial)>.15,msg)
    if(lower===beamBelow&&headroom<3.09)assert.ok(dist<8&&v.damage>.1,msg)
    else assert.ok(dist>22&&v.damage===0,msg)
  }
})

test('a bus on a change of grade cannot creep under the beam on renewed throttle and can back away',t=>{
  const world=scene(t),roads=refineMarineRoads(city.roads),alt=gradedRoads(roads)
  const index=new CityIndex({...city,roads}),sea=roads.filter(isMarineRoad)
  const s=frames('saiVan',sea.filter(r=>marinePart(r).bridge==='saiVan'),alt).at(550)
  const motion=new MarineMotion(sea,alt),yaw=Math.atan2(s.dx,s.dz)
  for(const [lane,height] of [[-3,-7.15],[-8.1,0]]){
    const [x,y,z]=s.p(lane,height,-12),[bx,h,bz]=s.p(lane,height)
    const view=selectView(index,alt,{x,z,id:1})
    const floor=(u,v,w)=>surface(view.district,view.altitude,u,w,v)
    const base=floor(bx,h,bz).y+3.08
    world.replace([...motion.near(x,z),{x:bx,z:bz,yaw,base,width:16,depth:.36,height:.4}])
    const v=new Motor(world,'bus',x,z,yaw)
    v.seated=true;v.speed=10;v.y=y
    v.y=motion.settle(v,x,z,floor(x,y,z)).y
    const move=forward=>{
      const px=v.x,pz=v.z
      v.step({forward},dt,view)
      const q=motion.settle(v,px,pz,floor(v.x,v.y,v.z))
      assert.notEqual(q.kind,'sea')
      assert.ok(Math.abs(q.y-v.y)<.04)
      v.y=q.y
    }
    for(let i=0;i<240;i++)move(1)
    const along=()=>(v.x-x)*s.dx+(v.z-z)*s.dz
    const hit=along()
    assert.ok(hit>6.8&&hit<8&&v.damage>.1&&Math.abs(v.speed)<.1,JSON.stringify({lane,hit,speed:v.speed,damage:v.damage}))
    // With damage, two seconds in reverse covers less than an intact vehicle.
    // Compare against exactly the same throttle and damage on a clear surface.
    const free=scene(t),control=new Motor(free,'bus',v.x,v.z,v.yaw)
    control.y=v.y;control.seated=true;control.speed=v.speed;control.damage=v.damage
    const ctrlZ=control.z,ctrlX=control.x
    for(let i=0;i<120;i++){
      move(-1)
      control.step({forward:-1},dt)
    }
    const retreat=Math.hypot(control.x-ctrlX,control.z-ctrlZ)
    assert.ok(retreat>0)
    assert.ok(Math.abs(hit-along()-retreat)<.001)
    assert.ok(Math.abs(v.speed-control.speed)<.001)
    for(let i=0;i<60;i++)move(-1)
    assert.ok(along()<hit-3.5)
  }
})
