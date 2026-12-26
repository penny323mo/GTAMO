import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import {setup} from './hail-world.mjs'

const dt=1/60
const pose=p=>[p.x,p.y,p.z,p.yaw].map(v=>+v.toFixed(3))
for(const [kind,after] of [['car',13],['bike',28]])test('Rua de Roma on foot from the public start to a moving '+kind,t=>{
  const {physics,scene,life,player,walk,drive,close,zone}=setup()
  t.after(close)
  const log={kind,spawn:pose(player),obstacles:zone.obstacles.length}
  let i=0
  assert.deepEqual([player.x,player.z],[24,-10.56])
  while(player.x<31.65&&i++<420)walk(Math.PI/2,1)
  assert.ok(player.x>=31.65)
  log.turn=pose(player)
  while(player.z< -4.21&&i++<610)walk(0,1)
  assert.ok(player.z>=-4.21)
  log.curb=pose(player)
  while(i++<60*(after+6)){
    walk()
    if(!life.canHail(player,physics)||i<60*after)continue
    break
  }
  const status=life.hail(player,physics)
  assert.equal(status?.kind,kind,JSON.stringify({...log,i,status,here:pose(player)}))
  const c=life.traffic.cars.find(c=>c.id===status.id)
  log.approach={time:i*dt,player:pose(player),id:c.id,pose:pose(c),speed:c.speed}
  const camera=new PerspectiveCamera(63,1.6,.05,500)
  function aim(time){
    camera.position.set(player.x,player.y+1.55,player.z)
    camera.lookAt(c.x,c.y+.9,c.z)
    camera.updateMatrixWorld()
    life.draw(camera,time,0)
    return life.root.children.find(o=>o.userData.id===c.id&&o.userData.role==='traffic-vehicle')
  }
  const live=aim(i*dt),seat=live.getObjectByName('driver-seat')
  const driver=seat.children.find(o=>o.userData.role==='driver')
  assert.equal(live.name,kind)
  assert.ok(driver)
  assert.equal(status.phase,'braking')
  assert.ok(c.speed>1)
  assert.equal(life.takeHail(player,physics),undefined)
  let braking=0
  while(life.hailing?.phase==='braking'&&braking++<600){
    const before=c.speed,x=c.x,z=c.z
    walk()
    assert.ok(c.speed<=before+.001,'pickup accelerates')
    assert.ok(Math.hypot(c.x-x,c.z-z)<(before+.3)*dt+.008,'car changed position beyond the speed of a tick')
  }
  log.stop={time:(i+braking)*dt,pose:pose(c),speed:c.speed,reason:c.stoppedFor,range:Math.hypot(player.x-c.x,player.z-c.z)}
  assert.equal(life.hailing?.phase,'waiting',JSON.stringify(log))
  assert.equal(c.speed,0)
  assert.ok(life.canTake(player,physics),JSON.stringify(log))
  assert.equal(aim((i+braking)*dt),live)
  const {motor,model,id}=life.takeHail(player,physics)
  t.after(()=>model.dispose())
  assert.equal(id,c.id)
  assert.equal(model.root,live)
  assert.equal(model.seat,seat)
  assert.equal(model.root.parent,scene)
  assert.equal(driver.parent,null)
  log.ownership={sameMesh:model.root===live,sameSeat:model.seat===seat,oldDriverAttached:!!driver.parent}
  assert.deepEqual(pose(motor),pose(c))
  assert.ok(motor.seated)
  assert.ok(!life.traffic.cars.includes(c))
  for(let j=0;j<108;j++)drive(motor,{forward:.68})
  for(let j=0;j<63;j++)drive(motor,{brake:true})
  assert.ok(motor.x>c.x+3,JSON.stringify({...log,motor:pose(motor)}))
  assert.equal(motor.speed,0)
  assert.ok(motor.exit(player))
  log.drive={stopped:pose(motor),exit:pose(player),damage:motor.damage,contacts:life.stats.contacts}
  assert.ok(physics.isClear(player.x,player.y,player.z))
  walk()
  assert.ok(motor.enter(player))
  assert.equal(life.takeHail(player,physics),undefined)
  t.diagnostic(JSON.stringify(log))
})
