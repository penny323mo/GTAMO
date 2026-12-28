import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import test from 'node:test'
import {Scene,Vector3,PerspectiveCamera} from 'three'
import {StreetNetwork,testCircuit} from '../src/world/network.ts'
import {CityIndex} from '../src/world/index.ts'
import {gradedRoads} from '../src/world/street.ts'
import {actor,baseHeight} from './height-fixture.mjs'
import {Walker} from '../src/sim/walk.ts'
import {Physics} from '../src/sim/physics.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {StreetPlay} from '../src/life/street-play.ts'
import {walkFloor} from '../src/world/walks.ts'

await Physics.init()
const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const map=new CityIndex(city),altitude=gradedRoads(city.roads)
const circuit=new StreetNetwork(city).routeThrough(testCircuit),dt=1/60

// Use the actual StreetPlay, StreetLife and shared vehicle sight path.
// Keep a single resident stationary so we can compare the solver byte for
// byte. Insert each obstruction after the damage tick, just before drawing.
function trace(mode){
 const world=new Physics(),p=new Walker(world,24,-10.56),scene=new Scene()
 p.place(24,-10.56,walkFloor(24,-10.56));p.yaw=Math.PI/2
 const life=new StreetLife(scene,circuit),{rig}=actor(baseHeight)
 const play=new StreetPlay(world,p,life,rig,scene,()=>false,assert.fail)
 const cam=new PerspectiveCamera(60,1.2,.05,140)
 cam.position.set(21,1.55,-11)
 cam.lookAt(26,1,-10.56)
 cam.updateMatrixWorld(true)
 scene.add(rig.root)
 try{
  life.updateDistrict({district:map.select(24,-10.56,220),altitude,x:24,z:-10.56},[])
  const traffic=life.traffic,people=traffic.people
  const n=people.find(n=>n.activity==='walk')
  Object.assign(n,{x:26.26,y:p.y,z:p.z,speed:0,action:'idle',yaw:-Math.PI/2})
  people.splice(0,people.length,n)
  traffic.cars.length=0
  const prop=play.props.nearest(p)
  const keys={yaw:p.yaw,pitch:.085,down:()=>false,reset(){},take:k=>tap&&k==='KeyE'}
  let tap=false,damage,impact,peak=0
  const path=[],physics=[]
  for(let i=0;i<130;i++){
   tap=i===0||i===60
   play.input(keys)
   play.advance(dt)
   physics.push([...prop.position.toArray(),...prop.velocity.toArray(),...prop.mesh.quaternion.toArray()])
   if(mode==='skip'&&i%3&&!play.encounters.impactFrame)continue
   rig.root.position.set(p.x,p.y,p.z);rig.root.rotation.y=p.yaw
   rig.pose({time:(i+1)/60,action:'idle',speed:0})
   play.pose(dt,rig.root)
   life.draw(cam,(i+1)/60,0)
   if(play.encounters.impactFrame){
    impact=i;damage=play.encounters.hud.impact?.damage
    assert.equal(play.encounters.hud.impact?.id,n.id)
    const obstacle={x:prop.position.x+.04,y:0,z:prop.position.z,width:.02,depth:3,height:2.1,yaw:0}
    if(mode==='wall')world.replace([obstacle])
    if(mode==='car')traffic.cars.push({x:obstacle.x,y:0,z:obstacle.z,yaw:0,kind:'car',width:1.4,length:3.9})
    if(mode==='other')people.push({...n,id:966,x:prop.position.x+.02})
   }
   play.props.presentImpact()
   scene.updateMatrixWorld(true)
   if(impact===i){traffic.cars.length=0;people.splice(1)}
   const delta=prop.mesh.getWorldPosition(new Vector3()).sub(prop.position)
   assert.ok(Math.abs(delta.y)<1e-6)
   const move=prop.mesh.getWorldPosition(new Vector3()).distanceTo(prop.position)
   path.push([i,move,prop.position.x])
   peak=Math.max(peak,move)
  }
  assert.equal(prop.mesh.matrixAutoUpdate,true)
  assert.deepEqual(prop.mesh.getWorldPosition(new Vector3()).toArray(),prop.position.toArray())
  return {mode,impact,damage,peak,physics,path:path.filter(x=>x[1]>.0005)}
 }finally{play.dispose();rig.dispose();life.dispose();world.dispose()}
}

test('StreetPlay applies a throw exactly once after StreetLife poses the resident, even on sparse draws',()=>{
 const every=trace('plain'),sparse=trace('skip')
 assert.deepEqual(every.physics,sparse.physics)
 for(const run of [every,sparse]){
  assert.equal(run.impact,90)
  assert.equal(run.damage,8)
  assert.ok(run.peak>.08&&run.peak<.36)
  assert.equal(run.path[0][0],run.impact)
  for(let i=1;i<run.path.length;i++)assert.ok(run.path[i][1]<run.path[i-1][1])
  assert.ok(run.path.at(-1)[0]<run.impact+8)
 }
 for(const row of sparse.path)assert.deepEqual(row,every.path.find(r=>r[0]===row[0]))
})
for(const mode of ['wall','car','other'])test('no extra throw excursion across a newly occupied corridor: '+mode,()=>{
 const guarded=trace(mode)
 assert.equal(guarded.impact,90)
 assert.equal(guarded.damage,8)
 assert.equal(guarded.peak,0)
})
