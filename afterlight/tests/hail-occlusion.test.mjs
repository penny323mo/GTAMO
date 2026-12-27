import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {setup} from './hail-world.mjs'
import {StreetFleet} from '../src/life/player-fleet.ts'
import {approaching,Hail} from '../src/life/hail.ts'
import {Physics} from '../src/sim/physics.ts'
import {walkFloor} from '../src/world/walks.ts'

test('the rear corner of reparked Roma van 6701 screens incoming bike 2 on the footway',t=>{
  const f=setup(),{scene,physics,life,player,zone}=f
  t.after(f.close)
  const fleet=new StreetFleet(physics,player,new Group(),scene,[],zone.roma.parked,()=>physics.replace(zone.obstacles))
  fleet.onParking=(seed,motor)=>life.parkCurb(seed,motor)
  player.place(89.65,-5.45,walkFloor(89.65,-5.45))
  const door=fleet.nearest()
  assert.equal(door.target.seed,6701)
  assert.equal(door.target.kind,'van')
  const van=fleet.board(door)
  assert.ok(van.seated&&fleet.exit(van))
  assert.equal(van.length,4.81)
  assert.equal(van.width,1.768)

  // Walk round the rear with normal collision and the actual moving fleet.
  for(let i=0;i<78;i++)f.walk(Math.PI,1)
  for(let i=0;i<39;i++)f.walk(Math.PI/2+.023,1)
  for(let i=0;i<40;i++)f.walk()
  assert.ok(physics.isClear(player.x,player.y,player.z)&&player.y>0)
  const bike=approaching(player,physics,life.traffic,[])
  assert.equal(bike?.id,2)
  assert.ok(bike.kind==='bike'&&bike.speed>0)
  // The raw Rapier ray narrowly clears the 0.884 m half-width. At the
  // measured bumper it enters the 0.935 m safety envelope used by traffic.
  const s=Math.sin(van.yaw),c=Math.cos(van.yaw)
  const along=p=>(p.x-van.x)*s+(p.z-van.z)*c
  const side=p=>(p.x-van.x)*c-(p.z-van.z)*s
  const at=depth=>{
    const u=(-depth-along(player))/(along(bike)-along(player))
    assert.ok(u>0&&u<1)
    return Math.abs(side(player)+(side(bike)-side(player))*u)
  }
  t.diagnostic(JSON.stringify({van:door.target.seed,bike:bike.id,old:at(2.25),rear:at(van.length/2)}))
  assert.ok(at(2.25)>.935&&at(van.length/2)<.935&&at(van.length/2)>van.width/2)
  assert.equal(life.canHail(player,physics),false)
  assert.equal(life.hail(player,physics),undefined)
  assert.equal(bike.pickup,undefined)
})

test('door handoff checks both ends of a transferred van or saloon without a static collider',t=>{
  const physics=new Physics()
  t.after(()=>physics.dispose())
  const player={x:-1.32,y:0,z:0,yaw:0,speed:0}
  const car={id:9,kind:'car',x:2,y:0,z:0,yaw:0,speed:0,distance:0,offset:0,
    lane:{box:{bar:2.25}},stoppedFor:'signal'}
  const request=new Hail(car,player)
  const take=v=>request.canTake(player,physics,{cars:[car]},[v])
  assert.equal(request.status.phase,'waiting')
  for(const [width,length] of [[1.768,4.81],[1.794,4.72]])for(const sign of [-1,1]){
    const v={kind:'car',x:0,y:0,z:sign*2.32,yaw:0,width,length}
    assert.equal(take(v),false)
    assert.equal(take({...v,z:sign*(length/2+.01)}),true)
    assert.equal(take({...v,seated:true}),true)
    assert.equal(take({...v,y:3.5}),true)
  }
})

test('undersized proxies keep the original minimum sight margins, including the bus side',t=>{
  const physics=new Physics()
  t.after(()=>physics.dispose())
  const player={x:-5.5,y:0,z:0,yaw:0,speed:0}
  const car={id:9,kind:'car',x:5.5,y:0,z:0,yaw:0,speed:0,distance:0,offset:0,
    lane:{box:{bar:2.25}},stoppedFor:'signal'}
  for(const [kind,half,side] of [['car',2.25,.935],['bike',1.04,.43],['bus',4.65,1.21]]){
    for(const [yaw,edge] of [[0,half],[Math.PI/2,side]]){
      const blocked=z=>approaching(player,physics,{cars:[car]},[{kind,x:0,y:0,z,yaw,width:.2,length:.3}])===undefined
      assert.ok(blocked(edge-.002),kind+' margin lost at '+edge)
      assert.ok(!blocked(edge+.002),kind+' margin grew at '+edge)
    }
  }
})
