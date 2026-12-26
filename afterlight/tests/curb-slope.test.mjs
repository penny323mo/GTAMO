import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Color,Group,Matrix4,Vector3} from 'three'
import {createParked} from '../src/roma/parked.ts'
import {dimensions,handles} from '../src/roma/curb-access.ts'
import {identifier,strokes} from '../src/roma/parked-plates.ts'
import {VehicleSupport} from '../src/sim/vehicle-support.ts'
import {Physics} from '../src/sim/physics.ts'
import {Walker} from '../src/sim/walk.ts'
import {StreetFleet} from '../src/life/player-fleet.ts'

import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {frames} from '../src/roma/straits-frames.ts'
import {refineMarineRoads,isMarineRoad} from '../src/world/marine-roads.ts'
import {gradedRoads,surface} from '../src/world/street.ts'
import {CityIndex} from '../src/world/index.ts'
import {selectView} from '../src/world/district.ts'
import {Motor} from '../src/sim/motor.ts'
import {MarineMotion} from '../src/sim/marine-motion.ts'

await Physics.init()
const seed=334,color=0x075989
const origin={seed,color,x:4,y:0,z:15,yaw:-.12,style:1}
const slope=(rise=.102,base=8)=>({
  district:{roads:[{id:722,nodes:[2,3],points:[[800,680],[800,920]],bridge:true,width:20,layer:1}],land:[],water:[]},
  altitude:new Map([[2,base-120*rise],[3,base+120*rise]])
})
const matrix=(v,p)=>{
  const rig=new Group()
  rig.rotation.set(p.pitch,v.yaw,p.roll,'YXZ')
  rig.position.set(v.x,p.y,v.z)
  rig.updateMatrix()
  return rig.matrix
}
const batch=(fleet,label)=>fleet.children.find(m=>m.name==='roma.parked.'+label)
const body=fleet=>fleet.children.filter(m=>m.visible&&m.isInstancedMesh&&!m.name.endsWith('.marks')&&!m.name.endsWith('.contact'))
const near=(actual,expected,why='matrix',eps=.00006)=>{
  for(let i=0;i<16;i++)assert.ok(Math.abs(actual.elements[i]-expected.elements[i])<eps,
    why+' element '+i+' differs by '+Math.abs(actual.elements[i]-expected.elements[i]))
}
// The instance attribute is Float32. Demand exact storage for all 16
// entries, including far-world translations where one ULP exceeds 0.1 mm.
function packed(actual,expected,why){
  for(let i=0;i<16;i++)assert.equal(actual.elements[i],Math.fround(expected.elements[i]),why+' element '+i)
}
function check(fleet,kind,want,ink=true){
  const shadow=batch(fleet,'contact'),plate=batch(fleet,'marks'),read=new Matrix4()
  const [width,depth]=dimensions[kind]
  const layers=body(fleet)
  assert.ok(layers.length>=2)
  for(const layer of layers){
    assert.equal(layer.count,1)
    layer.getMatrixAt(0,read)
    packed(read,want,layer.name)
    if(layer.name.endsWith('.coat')){
      const paint=new Color()
      layer.getColorAt(0,paint)
      assert.equal(paint.getHex(),color)
    }
  }
  assert.equal(shadow.count,1)
  const expected=want.clone().multiply(new Matrix4().makeTranslation(0,.011,0)).scale(new Vector3(width*1.47,1,depth*1.18))
  shadow.getMatrixAt(0,read)
  packed(read,expected,'shadow')
  const bars=strokes(kind,seed,want)
  assert.equal(plate.count,ink?bars.length:0)
  if(ink)for(let j=0;j<bars.length;j++){
    plate.getMatrixAt(j,read)
    packed(read,bars[j],'registration '+j)
  }
}
for(const kind of ['car','van','scooter'])for(const explicit of [false,true]){
  test(kind+' rebatched slope, '+(explicit?'before rendering':'after rendering')+', restores plates, shadows, LOD and boarding',t=>{
    const fleet=createParked([{kind,...origin}]),support=new VehicleSupport()
    t.after(()=>fleet.dispose())
    const camera=new Vector3(4,1.5,16)
    fleet.update(camera,0,0)
    const initial=fleet.children.slice()
    const target={x:800,y:8,z:800,yaw:2.42,steer:0,damage:.37,speed:0}
    const m={...target,kind:kind==='scooter'?'bike':'car'}
    const active=fleet.take(seed)
    const pose=support.update(m,slope(),0,active.root)
    // A small visual offset is standard on a bridge's rendered asphalt.
    const frame={pitch:pose.pitch,roll:pose.roll,y:pose.y-.007}
    const want=matrix(m,frame)
    camera.set(m.x,m.y+1.7,m.z+2)
    fleet.update(camera,.9,.78)
    if(!explicit){
      active.sync(m)
      support.apply(m,active.root)
      active.root.position.y=frame.y
      active.root.updateMatrix()
      near(active.root.matrix,want,'pre-handoff',1e-9)
    }
    assert.ok(fleet.park(m,explicit?frame:undefined))
    frame.y=0;frame.pitch=0;frame.roll=0
    assert.equal(fleet.active,undefined)
    assert.equal(active.root.parent,null)
    assert.equal(fleet.colliders[0].base,m.y)
    assert.equal(fleet.colliders[0].yaw,m.yaw)
    assert.equal(fleet.colliders[0].height,dimensions[kind][2])
    check(fleet,kind,want)
    for(const d of [7,33,120,6,1]){
      camera.z=m.z+d
      fleet.update(camera,d<10?1:0,d/100)
      if(d>90){
        assert.equal(body(fleet).length,0)
        assert.equal(batch(fleet,'marks').count,0)
        assert.equal(batch(fleet,'contact').count,0)
      }else check(fleet,kind,want,d<12)
    }
    assert.equal(initial.length,fleet.children.length)
    assert.ok(initial.every((c,i)=>fleet.children[i]===c))
    const again=fleet.take(seed)
    assert.equal(again.target.plate,identifier(seed))
    assert.equal(again.target.damage,.37)
    assert.equal(again.target.y,8)
    again.root.updateMatrix()
    near(again.root.matrix,want,'retake',1e-9)
    again.sync(m)
    again.root.updateMatrix()
    near(again.root.matrix,want,'retake sync',1e-9)
    assert.equal(fleet.colliders[0].height,0)
    assert.equal(batch(fleet,'contact').count,0)
    assert.equal(batch(fleet,'marks').count,0)
    const back={...m,x:4,y:0,z:15,yaw:-.12}
    again.sync(back)
    fleet.update(camera.set(4,1.1,15),0,0)
    assert.ok(fleet.park(back))
    check(fleet,kind,new Matrix4().makeRotationY(back.yaw).setPosition(4,0,15))
  })
}

test('rejecting invalid support is atomic and a distant fallback never borrows a stale tilt',t=>{
  const fleet=createParked([{...origin,kind:'car'}]),initial=fleet.take(seed)
  t.after(()=>fleet.dispose())
  const m={x:800,y:8,z:800,yaw:0,damage:.37,speed:0}
  initial.sync(m)
  initial.root.rotation.set(-.1,0,.03,'YXZ')
  const valid={pitch:-.1,roll:.03,y:8}
  for(const invalid of [{y:NaN},{pitch:Infinity},{roll:NaN},{pitch:Math.PI/2},{y:.85}]){
    assert.equal(fleet.park(m,{...valid,...invalid}),false)
    assert.equal(fleet.active,initial)
    assert.equal(fleet.colliders[0].height,0)
    assert.equal(fleet.colliders[0].x,origin.x)
    assert.equal(batch(fleet,'marks').count,0)
    assert.equal(batch(fleet,'contact').count,0)
  }
  fleet.update(new Vector3(4,1,15),0,0)
  assert.ok(fleet.park(origin))
  check(fleet,'car',new Matrix4().makeRotationY(origin.yaw).setPosition(origin.x,origin.y,origin.z))
})

for(const kind of ['car','van','scooter']){
  test(kind+' drives on a grade and reboards with the actual StreetFleet, Rapier and door rules',t=>{
    const physical=new Physics(),scene=new Group(),hero=new Group(),support=new VehicleSupport()
    const p={...origin,kind,x:800,y:8,z:800,yaw:.49},parked=createParked([p]),view=slope()
    t.after(()=>{parked.dispose();physical.dispose()})
    scene.add(hero,parked)
    const player=new Walker(physical,0,0)
    const refresh=()=>physical.replace(parked.colliders)
    refresh()
    const cars=[],fleet=new StreetFleet(physical,player,hero,scene,cars,parked,refresh)
    const side=kind==='scooter'?.94:1.46
    const approach=(v,u,w)=>{
      const x=v.x+Math.cos(v.yaw)*u+Math.sin(v.yaw)*w,z=v.z-Math.sin(v.yaw)*u+Math.cos(v.yaw)*w
      const y=support.exitHeight(v,view,{x,z})
      assert.ok(Number.isFinite(y))
      assert.ok(physical.isClear(x,y,z))
      player.place(x,z,y)
      player.yaw=v.yaw
      return {x,y,z}
    }
    approach(p,-side,kind==='scooter'?-.19:handles[kind][1])
    parked.update(new Vector3(player.x,player.y+1.5,player.z),0,0)
    const first=fleet.nearest()
    assert.equal(first.target.seed,p.seed)
    const motor=fleet.board(first),model=parked.active
    assert.ok(motor.seated&&hero.parent===model.seat)
    assert.equal(parked.colliders[0].height,0)
    let frame
    for(let i=0;i<136;i++){
      motor.step(i<83?{forward:.64}:{brake:true},1/60)
      motor.y=8+(motor.z-800)*.102
      frame=support.update(motor,view,1/60,model.root)
      model.sync(motor)
      support.apply(motor,model.root)
    }
    assert.equal(motor.speed,0)
    assert.ok(motor.distance>3.4)
    assert.ok(Math.abs(frame.pitch)>.075)
    model.root.updateMatrix()
    const parkedAt=model.root.matrix.clone()
    parked.update(new Vector3(motor.x,motor.y+1.45,motor.z),.8,.2)
    assert.ok(fleet.exit(motor))
    assert.equal(hero.parent,scene)
    assert.equal(parked.active,undefined)
    assert.equal(cars.length,0)
    check(parked,kind,parkedAt)
    assert.ok(!physical.isClear(motor.x,motor.y,motor.z))
    assert.ok(physical.isClear(p.x,p.y,p.z))
    const ground=support.exitHeight(motor,view,player)
    assert.ok(Math.abs(ground-(8+(player.z-800)*.102))<1e-6)
    player.place(player.x,player.z,ground)
    const reenter=fleet.nearest()
    assert.equal(reenter?.target.seed,p.seed)
    const next=fleet.board(reenter)
    assert.ok(next.seated)
    assert.ok(physical.isClear(next.x,next.y,next.z))
    const again=parked.active
    again.root.updateMatrix()
    near(again.root.matrix,parkedAt,'first active frame',1e-7)
    support.update(next,view,0,again.root)
    support.apply(next,again.root)
    again.root.updateMatrix()
    near(again.root.matrix,parkedAt,'support recalibration',1e-7)
    assert.ok(fleet.exit(next))
    for(const u of [side,-side])for(const w of kind==='scooter'?[-.19]:handles[kind]){
      const who=approach(next,u,w),door=fleet.nearest()
      assert.equal(door?.target.seed,p.seed)
      const handle=door.target.door
      const offset=(handle.x-next.x)*Math.sin(next.yaw)+(handle.z-next.z)*Math.cos(next.yaw)
      assert.ok(Math.abs(offset-w)<.001)
      const wall={x:(who.x+handle.x)/2,z:(who.z+handle.z)/2,width:.038,depth:1.75,yaw:next.yaw,
        base:next.y-.4,height:2.7}
      physical.replace([...parked.colliders,wall])
      assert.equal(fleet.nearest(),undefined)
      refresh()
    }
    t.diagnostic(JSON.stringify({kind,distance:motor.distance,rise:motor.y-p.y,exitedAt:ground,doorChecks:kind==='scooter'?2:4}))
  })
}

test('Carvalho road: drive, brake, park, leave the view and board again on the original OSM deck',t=>{
  const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
  const roads=refineMarineRoads(city.roads),alt=gradedRoads(roads)
  const road=roads.find(r=>r.id===22988070),s=frames('carvalho',[road],alt).at(442)
  const [x,y,z]=s.p(.32,0),yaw=Math.atan2(s.dx,s.dz)
  const view=selectView(new CityIndex({...city,roads}),alt,{id:1,x,z})
  const motion=new MarineMotion(roads.filter(isMarineRoad),alt),world=new Physics()
  const fleet=createParked([{...origin,kind:'car',x,y,z,yaw}])
  const support=new VehicleSupport(),camera=new Vector3(x,y+1.7,z)
  t.after(()=>{world.dispose();fleet.dispose()})
  const update=()=>world.replace([...motion.near(x,z),...fleet.colliders])
  update()
  const player=new Walker(world,x,z)
  const door=s.p(-1.14,0,.149)
  player.place(door[0],door[2],door[1])
  fleet.update(camera,.1,.4)
  const doorTarget=fleet.nearest(player,world)
  assert.equal(doorTarget?.seed,seed)
  const model=fleet.take(seed),motor=new Motor(world,'car',x,z,yaw,doorTarget)
  motor.y=y
  update()
  assert.ok(motor.enter(player))
  let pose
  for(let j=0;j<171;j++){
    const oldX=motor.x,oldZ=motor.z
    motor.step(j<93?{forward:.73}:{brake:true},1/60)
    const h=motion.settle(motor,oldX,oldZ,surface(view.district,alt,motor.x,motor.z,motor.y))
    assert.equal(h.kind,'road')
    motor.y=h.y
    pose=support.update(motor,view,1/60,model.root)
    model.sync(motor)
    support.apply(motor,model.root)
  }
  assert.ok(motor.distance>6&&motor.y>y+.3&&motor.speed===0)
  assert.ok(pose.pitch<-.04)
  const want=matrix(motor,pose)
  assert.ok(motor.exit(player))
  const landing=support.exitHeight(motor,view,player)
  assert.ok(Number.isFinite(landing))
  player.place(player.x,player.z,landing)
  fleet.update(camera.set(motor.x,motor.y+1.4,motor.z),.83,.19)
  assert.ok(fleet.park(motor,pose))
  update()
  assert.ok(!world.isClear(motor.x,motor.y,motor.z))
  assert.ok(world.isClear(motor.x,motor.y-7.15,motor.z))
  assert.ok(world.isClear(x,y,z))
  check(fleet,'car',want)
  fleet.update(new Vector3(24,1.68,-10.56),0,0)
  assert.equal(body(fleet).length,0)
  fleet.update(camera,.1,.9)
  check(fleet,'car',want)
  const target=fleet.nearest(player,world)
  assert.equal(target?.plate,identifier(seed))
  const again=fleet.take(target.seed)
  update()
  const fresh=new Motor(world,'car',target.x,target.z,target.yaw,target)
  fresh.y=target.y
  assert.ok(fresh.enter(player))
  again.sync(fresh)
  again.root.updateMatrix()
  near(again.root.matrix,want,'Carvalho first display',1e-8)
  support.update(fresh,view,0,again.root)
  support.apply(fresh,again.root)
  again.root.updateMatrix()
  near(again.root.matrix,want,'Carvalho after calibration',1e-6)
  t.diagnostic(JSON.stringify({road:road.id,x:motor.x,y:motor.y,z:motor.z,delta:motor.y-y,pitch:pose.pitch,
    visualOffset:pose.y-motor.y,landing,distance:motor.distance,plate:target.plate}))
})
