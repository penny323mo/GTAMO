import test from 'node:test'
import assert from 'node:assert/strict'
import {actor,baseHeight} from './height-fixture.mjs'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {createEncounters} from '../src/life/encounters.ts'
import {Physics} from '../src/sim/physics.ts'
import {withTrafficSight} from '../src/life/throwable-aim.ts'
import {kickBarrier} from '../src/actors/kick-contact.ts'

await Physics.init()
const p={x:0,y:.105,z:0,yaw:0},n={id:7,x:0,y:.105,z:1.75,yaw:Math.PI,variant:1,visible:true}
const cue={gap:1.75,rise:0,yaw:0}
function play(physics,advance=()=>{}){
  const {rig,root,controls}=actor(baseHeight),pose=createEncounterPose(rig)
  const g=createEncounters({physics,kickScale:()=>root.scale.y})
  const samples=[],hits=[],inside=[]
  try{
    for(let i=0;i<43;i++){
      const bike=advance(i)
      g.step(1/60,p,[n],{kick:i===0})
      root.position.set(0,p.y,0)
      rig.pose({time:i/60,action:'idle',speed:0})
      pose.apply(1/60,g.playerPose);root.updateMatrixWorld(true)
      const sole=controls.R.outsole()
      samples.push(sole)
      if(bike){
        const xs=sole.filter(v=>Math.abs(v.x-bike.x)<.43&&Math.abs(v.z-bike.z)<1.04&&v.y>.13&&v.y<1.54)
        if(xs.length)inside.push([i,xs.length])
      }
      if(g.impactFrame&&g.hud.impact?.kind==='kick')hits.push([i,g.hud.impact.damage])
    }
    return {samples,hits,inside}
  }finally{rig.dispose()}
}

test('A 10 mm fitting intersects the return between two draws but misses all sampled outsole vertices',()=>{
  const scene=new Physics()
  try{
    const {samples,hits}=play(scene)
    assert.deepEqual(hits,[[17,22]])
    const v=samples[31][110].clone().lerp(samples[32][110],.5)
    let closest=Infinity
    for(const row of samples)for(const q of row)closest=Math.min(closest,v.distanceTo(q))
    assert.ok(closest>.06,'The test must challenge the interval, not a single frame')
    scene.replace([{x:v.x,z:v.z,width:.01,depth:.01,base:v.y-.005,height:.01,yaw:.13}])
    assert.deepEqual(play(scene).hits,[],'A free return path is required before driving the kick')
    scene.replace([])
    assert.deepEqual(play(scene).hits,[[17,22]],'A fresh unblocked kick can connect')
  }finally{scene.dispose()}
})

test('An approaching motorcycle clips the side of a raised shoe but misses all straight sight lines',()=>{
  const scene=new Physics(),bike={kind:'bike',x:-.56,y:0,z:2.42,yaw:0}
  const fleet=[bike],world=withTrafficSight(scene,()=>fleet)
  try{
    const {hits,inside}=play(world,()=>{
      bike.z=Math.max(2.02,bike.z-.032)
      return bike
    })
    assert.deepEqual(inside,[],JSON.stringify({hits,inside}))
    assert.deepEqual(hits,[])
    assert.equal(kickBarrier(scene,p,cue,1),Infinity)
    assert.ok(Number.isFinite(kickBarrier(world,p,cue,1)))
    bike.x=-.94
    assert.equal(kickBarrier(world,p,cue,1),Infinity)
    bike.x=-.56
    assert.ok(Number.isFinite(kickBarrier(world,p,cue,1)))
    fleet.length=0
    assert.deepEqual(play(world).hits,[[17,22]])
  }finally{scene.dispose()}
})

test('One static query and one fresh moving fleet visit, including rotated vehicle extents and deck separation',()=>{
  const centre={x:0,y:.75,z:1},half={x:.42,y:.75,z:1.42}
  const fixed={x:.33,z:1,width:.13,depth:.31,base:0,height:1,yaw:0}
  let queries=0,reads=0
  const raw=Object.freeze({sight:()=>Infinity,visitSolids(c,h,visit){
    assert.equal(c,centre);assert.equal(h,half);queries++;visit(fixed)
  }})
  const bus={kind:'bus',x:4.8,z:1,y:0,yaw:Math.PI/2}
  const fleet=[bus,{...bus,y:5},{...bus,y:-5},{...bus,x:18}]
  const world=withTrafficSight(raw,()=>{reads++;return fleet})
  const boxes=()=>{const result=[];world.visitSolids(centre,half,o=>result.push(o));return result}
  const first=boxes()
  assert.equal(first.length,2)
  assert.equal(first[0],fixed)
  assert.deepEqual([queries,reads],[1,1])
  assert.equal(first[1].yaw,bus.yaw)
  assert.deepEqual([first[1].width,first[1].depth],[2.404,9.3])
  assert.ok(Math.abs(first[1].base-.13)<1e-8&&Math.abs(first[1].height-3.02)<1e-8)
  bus.yaw=0;assert.deepEqual(boxes(),[fixed])
  assert.deepEqual([queries,reads],[2,2])
})
