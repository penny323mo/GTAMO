import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {ChaseCamera} from '../src/render/chase.ts'
import {EncounterFraming} from '../src/render/encounter-framing.ts'
import {baseLook,proportions} from '../src/actors/appearance.ts'
import {setup} from './hail-world.mjs'

// Camera-only replay. Same controls and position as the street take with
// a post-kick 145 px swipe at the tree. Never move the scene or the eye.
const mark={x:39.722839304071385,y:.105,z:-10.258618359202233,ground:.105,speed:0,yaw:3.7325}
const resident={x:38.89,y:.105,z:-11.5}
const changes=[886,891,896,900,904,908,912,916,920,924,928,932,936,940]
const {scale}=proportions(baseLook)
const degrees=180/Math.PI

function replay(world,hz,interrupt=false,rebase=false){
  const {zone,physics}=world
  const cam=new PerspectiveCamera(59,951/585,.055,6200),rig=new ChaseCamera(),focus=new Vector3()
  const framing=new EncounterFraming(),last=new Vector3(),step=60/hz
  let high=0,low=90,peak=0,final=0,advance=0,atPress=0,drop=0,error=0,maxTilt=0
  for(let n=750;n<=1150;n+=step){
    const count=changes.filter(k=>n>=k).length
    const again=interrupt&&n>=1030
    const yaw=count?-1.2650150854911741-.006*145*count/14:Math.PI/2
    const look={yaw,pitch:.087-(again?.12:0),dragOrigin:rebase&&count>0?1:0}
    const aided=framing.update(1/hz,mark,look,n<886?resident:undefined,cam.aspect)
    last.copy(cam.position)
    rig.update(cam,focus,mark,aided,scale,zone.obstacles,1/hz,again||n>=886&&n<=973)
    assert.ok(rig.safe,'no safe framing at '+n)
    if(n>960)assert.ok(physics.sight(last,cam.position)+.001>=last.distanceTo(cam.position),'wall at '+n)
    const pitch=Math.asin((cam.position.y-focus.y)/cam.position.distanceTo(focus))*degrees
    if(n>=940){
      const view=Math.atan2(focus.x-cam.position.x,focus.z-cam.position.z)
      error=Math.max(error,Math.abs(Math.atan2(Math.sin(view-yaw),Math.cos(view-yaw)))*degrees)
    }
    if(n>=886)maxTilt=Math.max(maxTilt,pitch)
    if(n>=1000&&!again){
      high=Math.max(high,pitch)
      low=Math.min(low,pitch)
      if(n>1000)peak=Math.max(peak,(final-pitch)*hz)
      if(final-pitch>.05)drop+=1/hz
    }
    if(n<1030)atPress=pitch
    else if(n<=1040)advance=Math.max(advance,atPress-pitch)
    final=pitch
  }
  return {hz,high,low,peak,final,drop,advance,error,maxTilt}
}
test('after a stationary street fight the overhead avoidance arc eases down without a sudden plunge',t=>{
  const world=setup()
  t.after(world.close)
  const rates=[30,60,120].map(hz=>replay(world,hz))
  t.diagnostic(JSON.stringify(rates))
  for(const row of rates){
    assert.ok(row.high>38&&row.final>8&&row.final<11,'same avoidance path and resting sightline')
    assert.ok(row.peak<=75,'uncommanded tilt velocity '+row.peak)
    assert.ok(row.drop>.42&&row.drop<1.15,'time spent lowering '+row.drop)
  }
})

test('a new downward drag within the return window moves the lens at manual rate',t=>{
  const world=setup()
  t.after(world.close)
  for(const hz of [30,60,120]){
    const interrupted=replay(world,hz,true)
    t.diagnostic(JSON.stringify(interrupted))
    assert.ok(interrupted.advance>=14,'manual drag is not throttled by the return rate')
    assert.ok(interrupted.final<4,'new user pitch wins')
  }
})

test('a drag measured from the presented fight view consumes the shoulder correction exactly once',t=>{
  const world=setup()
  t.after(world.close)
  for(const hz of [30,60,120]){
    const controlled=replay(world,hz,false,true)
    t.diagnostic(JSON.stringify(controlled))
    assert.ok(controlled.error<1,'the lens must finish on the actual swipe bearing')
    assert.ok(controlled.maxTilt<14,'the requested arc has a clear line of sight past the tree')
    assert.ok(controlled.peak<5,'no delayed frame correction on release')
  }
})
