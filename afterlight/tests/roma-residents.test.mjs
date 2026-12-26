import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {CityIndex} from '../src/world/index.ts'
import {selectView} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {ChaseCamera} from '../src/render/chase.ts'
import {baseLook,proportions} from '../src/actors/appearance.ts'
import {StreetPlay} from '../src/life/street-play.ts'
import {StreetFleet} from '../src/life/player-fleet.ts'
import {createPerson} from '../src/actors/index.ts'
import {setup} from './hail-world.mjs'
import {walkFloor} from '../src/world/walks.ts'
import {roadEdge} from '../src/roma/road-profile.ts'

function open(t,merged){
  const q=setup()
  t.after(q.close)
  const extra=q.zone.roma.colliders
  const fixtures=merged?[...q.zone.street.obstacles,...extra]:q.zone.street.obstacles
  if(merged)q.life.updateDistrict(q.view,fixtures)
  return {...q,fixtures,traffic:q.life.traffic}
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
function ahead(people,p){
  return people.find(n=>n.plan.kind==='walk'&&n.x-p.x>=3&&distance(n,p)<=8&&
    Math.abs(n.z-p.z)<1.8&&n.z<roadEdge(n.x,'north')-.35)
}
test('the public Roma spawn sees a grounded pedestrian ahead, clear of the straight running line',t=>{
  const {traffic,zone,player,life,physics}=open(t,false)
  const person=ahead(traffic.people,player)
  assert.ok(person,'no resident 3–8 metres ahead on the same pavement')
  assert.ok(Math.abs(person.y-walkFloor(person.x,person.z))<.01)
  assert.ok(Math.abs(person.z-player.z)>.79)
  const camera=new PerspectiveCamera(60,1.6,.05,600)
  camera.position.set(player.x-3.5,player.y+1.8,player.z)
  camera.lookAt(player.x+4,player.y+1,player.z)
  camera.updateMatrixWorld()
  life.draw(camera,0,0)
  const rig=life.residentModel(person.id)
  assert.ok(rig?.root.parent&&rig.root.children[0].isSkinnedMesh)
  assert.ok(Math.abs(rig.root.position.y-person.y)<.001)
  const end={x:person.x,y:person.y+1.25,z:person.z}
  assert.ok(physics.sight(camera.position,end)+.01>=camera.position.distanceTo(end))
  assert.ok(zone.roma.parked.colliders.length>40)
  // A clear static ray alone can still line up exactly behind the hero.
  const {scale,radius}=proportions(baseLook)
  for(const [w,h,fov] of [[390,844,69],[844,390,56],[1366,768,59]]){
    const eye=new PerspectiveCamera(fov,w/h,.055,6200),chase=new ChaseCamera()
    chase.update(eye,new Vector3(),player,{yaw:Math.PI/2,pitch:.087},scale,zone.obstacles,1/60)
    assert.ok(chase.safe)
    life.draw(eye,0,0)
    assert.ok(rig.root.parent)
    const u=(player.x-eye.position.x)/(person.x-eye.position.x)
    const side=Math.abs(eye.position.z+u*(person.z-eye.position.z)-player.z)
    assert.ok(side>radius+.08,JSON.stringify({w,h,side,radius}))
    for(const level of [.08,1.02,1.73]){
      const target=new Vector3(person.x,person.y+level,person.z),ndc=target.clone().project(eye)
      assert.ok(Math.abs(ndc.x)<.92&&Math.abs(ndc.y)<.92&&ndc.z<1)
      assert.ok(physics.sight(eye.position,target)+.01>=eye.position.distanceTo(target))
    }
  }
})
function separation(p,b){
  const dx=p.x-b.x,dz=p.z-b.z,c=Math.cos(b.yaw),s=Math.sin(b.yaw)
  return Math.hypot(Math.max(0,Math.abs(dx*c-dz*s)-b.width/2),
    Math.max(0,Math.abs(dx*s+dz*c)-b.depth/2))
}
for(const merged of [true,false])test('Roma pedestrians stay on the pavement and clear every parked vehicle and fixture '+(merged?'with active colliders':'in the original street view'),t=>{
  const {traffic,zone,player,walk}=open(t,merged)
  assert.ok(ahead(traffic.people,player))
  const obstacles=zone.obstacles.filter(b=>b.height!==0&&!(b.base>2.2)&&
    b.x+Math.hypot(b.width,b.depth)/2>=3&&b.x-Math.hypot(b.width,b.depth)/2<=135&&
    Math.abs(b.z)<17+Math.hypot(b.width,b.depth)/2)
  const positions=new Set(),crossings=new Set(),boardings=new Set(),walks=new Set()
  const bus=traffic.cars.find(c=>c.kind==='bus')
  let checks=0,smallest=Infinity,where,misplaced=0,overlap=0
  for(let tick=0;tick<60*105;tick++){
    walk()
    assert.ok(traffic.people.length<=20)
    for(const p of traffic.people){
      if(p.x<4||p.x>133||p.z< -14||p.z>10)continue
      const floor=walkFloor(p.x,p.z)
      if(floor===undefined)continue
      checks++
      if(Math.abs(floor-p.y)>.01)misplaced++
      if(p.activity==='cross')crossings.add(p.crossingId)
      if(p.activity==='board')boardings.add(p.id)
      if(p.plan.kind==='walk'&&p.x>14&&p.x<120){
        walks.add(p.id)
        const side=p.z<0?'north':'south'
        positions.add(side)
        if((p.z-roadEdge(p.x,side))*(side==='north'?-1:1)<.38)misplaced++
      }
      for(const b of obstacles){
        if(Math.abs(p.x-b.x)>b.width+b.depth+1||Math.abs(p.z-b.z)>b.width+b.depth+1)continue
        const margin=separation(p,b)
        if(margin<.34)overlap++
        if(margin<smallest){smallest=margin;where={tick,id:p.id,activity:p.activity,x:p.x,z:p.z,b}}
      }
    }
  }
  const report={checks,smallest,where,misplaced,overlap,walks:walks.size,positions:[...positions],crossings:[...crossings],
    boardings:[...boardings],lap:bus.lap,passengers:bus.boardings}
  t.diagnostic(JSON.stringify(report))
  assert.ok(smallest>=.34&&!misplaced&&!overlap,JSON.stringify(report))
  assert.ok(checks>20000&&walks.size>=3&&positions.size===2&&crossings.size===2)
  assert.ok(boardings.size&&bus.lap>=1&&bus.boardings>=2)
})
function playable(t){
  const q=open(t,true)
  const {life,physics,scene,zone,player,view}=q
  const lead=createPerson({variant:0}),play=new StreetPlay(physics,player,life,lead,scene,()=>false,()=>{})
  t.after(()=>{play.dispose();lead.dispose()})
  const bins=zone.roma.furnish.colliders.filter(b=>play.props.items.some(p=>p.kind==='bin'&&
    Math.hypot(b.x-p.position.x,b.z-p.position.z)<.001))
  assert.equal(bins.length,3)
  const active=q.fixtures.filter(b=>!bins.includes(b))
  const sync=()=>physics.replace(zone.obstacles.filter(b=>!bins.includes(b)))
  sync()
  life.updateDistrict(view,active)
  play.fleet=new StreetFleet(physics,player,lead.root,scene,[],zone.roma.parked,sync)
  const pressed=new Set()
  const keys={yaw:Math.PI/2,pitch:.087,down:()=>false,take:k=>pressed.delete(k),reset:()=>pressed.clear()}
  function step(forward=0,tap,run=false){
    if(tap)pressed.add(tap)
    assert.equal(play.input(keys),undefined)
    q.walk(keys.yaw,play.locked?0:forward,run)
    play.advance(1/60)
  }
  return {...q,play,step,active}
}
for(const key of ['KeyE','KeyF'])test('standard interaction from spawn after 1.5 s walking east, '+key,t=>{
  const {play,step,traffic,player,life,view,active}=playable(t)
  const person=ahead(traffic.people,player)
  assert.ok(person)
  const start=[person.x,person.y,person.z]
  for(let i=0;i<90;i++)step(1)
  const before=play.state(),at=[player.x,player.y,player.z],near=[person.x,person.y,person.z]
  assert.equal(before.action,'talk',JSON.stringify({at,near,before}))
  assert.equal(before.near,'resident-'+person.id)
  step(0,key)
  if(key==='KeyE'){
    const chat=play.state()
    assert.ok(chat.dialogue&&chat.targetId===person.id&&chat.pose==='talk')
    const here=[person.x,person.y,person.z]
    life.updateDistrict(view,active)
    for(let i=0;i<90;i++)step()
    assert.ok(traffic.people.includes(person))
    assert.deepEqual([person.x,person.y,person.z],here)
    step(0,key)
    assert.ok(play.state().dialogue&&play.state().dialogue!==chat.dialogue)
    step()
    step(0,key)
    assert.equal(play.state().dialogue,'')
    for(let i=0;i<30;i++)step()
    assert.ok(Math.hypot(person.x-here[0],person.z-here[2])>.3)
  }else{
    for(let i=0;i<13;i++)step()
    const hit=play.state()
    assert.ok(hit.hostiles===1&&hit.targetId===person.id&&hit.targetHp<60,JSON.stringify(hit))
  }
  t.diagnostic(JSON.stringify({key,start,at,near,gap:Math.hypot(at[0]-near[0],at[2]-near[2]),action:before.action,target:before.near}))
})
test('running due east for 100 m crosses the real streaming boundary without meeting a pedestrian or stopping',t=>{
  const {life,player,traffic,step,active,zone}=playable(t)
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
  const index=new CityIndex(data),alt=gradedRoads(data.roads)
  const start=player.x
  let minimum=Infinity,at,frames=0,swap=false
  while(player.x<start+100&&frames<1200){
    const before=player.x
    step(1,undefined,true)
    if(++frames>16)assert.ok(player.x-before>.089&&player.action==='run')
    assert.ok(Math.abs(player.z+10.56)<.01&&Math.abs(player.y-walkFloor(player.x,player.z))<.01)
    if(!swap&&player.x-start>=82){
      const v=selectView(index,alt,{x:player.x,z:player.z,id:2})
      assert.ok(zone.retain(v))
      life.updateDistrict(v,active)
      swap=true
    }
    for(const n of traffic.people){
      const d=distance(n,player)
      if(d<minimum){minimum=d;at={id:n.id,x:n.x,z:n.z,playerX:player.x}}
    }
  }
  t.diagnostic(JSON.stringify({start,end:player.x,frames,minimum,at,contacts:life.stats.contacts,swap}))
  assert.ok(swap&&player.x>=124&&frames<1140&&minimum>.72&&life.stats.contacts===0)
})
test('a real obstruction suppresses a blocked path and a retired zero-height proxy no longer does',t=>{
  const {player,traffic,life,view,fixtures}=open(t,true)
  const original=ahead(traffic.people,player)
  assert.ok(original)
  const proxy={x:original.x,z:original.z,yaw:.08,width:2.5,depth:2,height:1.25,base:0}
  life.updateDistrict(view,[...fixtures,proxy])
  for(const n of traffic.people)assert.ok(separation(n,proxy)>.34)
  assert.ok(!traffic.people.includes(original))
  life.updateDistrict(view,[...fixtures,{...proxy,height:0}])
  const next=ahead(traffic.people,player)
  assert.deepEqual([next?.id,next?.x,next?.z],[original.id,original.x,original.z])
})
