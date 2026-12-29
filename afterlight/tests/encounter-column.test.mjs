import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Raycaster,Vector3} from 'three'
import {ChaseCamera} from '../src/render/chase.ts'
import {EncounterFraming} from '../src/render/encounter-framing.ts'
import {setup} from './hail-world.mjs'

// Rua de Roma. The original camera reported safe and the resident was
// classified visible even with a painted Hang Kei column 68 cm in front.
const look=Object.freeze({yaw:Math.PI/2,pitch:.087})
const dt=1/60
const from={x:49.90786,z:-10.81391},to={x:50.427727,z:-11.03188}
const resident={x:51.445,y:.105,z:-11.5}
const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))
test('the second Roma duel shows both actors around the actual Hang Kei column',t=>{
 const {zone,physics,close}=setup()
 t.after(close)
 const wall=zone.roma.hangKei,ray=new Raycaster(),body=new Vector3(),direction=new Vector3()
 wall.updateMatrixWorld(true)
 // The facade and the two actors can be still for several seconds.
 // Share only exact repeated segments against this immutable geometry.
 const checked=new Map()
 function visible(eye,point){
  const key=eye.toArray().join(',')+'/'+point.toArray().join(',')
  if(checked.has(key))return checked.get(key)
  ray.set(eye,direction.subVectors(point,eye).normalize())
  ray.far=eye.distanceTo(point)-.04
  const clear=!ray.intersectObject(wall,true).length&&physics.sight(eye,point)+.04>=eye.distanceTo(point)
  checked.set(key,clear)
  return clear
 }
 const old=new Vector3(49.16848,2.37291,-12.6371)
 assert.equal(visible(old,body.set(resident.x,1.23,resident.z)),false,'street geometry changed')
 const cases=[]
 for(const [w,h] of [[951,585],[390,844],[669,867],[932,348]]){
   const chase=new ChaseCamera(),framing=new EncounterFraming(),focus=new Vector3()
   const ratio=w/h,camera=new PerspectiveCamera(ratio<.78?69:ratio>1.85?56:59,ratio,.055,6200)
   const player={...from,y:.105,ground:.105,yaw:1.991,speed:0}
   let blocked=0,clipped=0,overlap=0,peak=0,late=0,first
   const prior=new Vector3(),hero=new Vector3()
   for(let frame=0;frame<260;frame++){
     const progress=Math.min(1,Math.max(0,(frame-47)/16))
     player.x=from.x+(to.x-from.x)*progress
     player.z=from.z+(to.z-from.z)*progress
     player.speed=progress>0&&progress<1?2.1:0
     const shot=framing.update(dt,player,look,frame?resident:undefined,ratio)
     chase.update(camera,focus,player,shot,1,zone.obstacles,dt)
     assert.ok(chase.safe)
     const eye=camera.position
     if(frame){
       peak=Math.max(peak,eye.distanceTo(prior))
       assert.ok(physics.sight(prior,eye)+.001>=prior.distanceTo(eye),'camera crossed masonry')
       if(frame>145)late=Math.max(late,eye.distanceTo(prior))
     }
     prior.copy(eye)
     if(frame<20)continue
     for(const actor of [player,resident]){
       for(const y of [.05,.86,1.25,1.72]){
         body.set(actor.x,actor.y+y,actor.z)
         if(!visible(eye,body)){blocked++;first??=frame}
         body.project(camera)
         if(Math.max(Math.abs(body.x),Math.abs(body.y),Math.abs(body.z))>=1)clipped++
       }
     }
     hero.set(player.x,player.y+1.2,player.z).project(camera)
     body.set(resident.x,resident.y+1.2,resident.z).project(camera)
     if(Math.abs(hero.x-body.x)*w<.08*w)overlap++
   }
   cases.push({w,h,blocked,clipped,overlap,first,peak,late})
 }
 t.diagnostic(JSON.stringify(cases))
 for(const {blocked,clipped,overlap,peak,late} of cases){
   assert.equal(blocked+clipped+overlap,0)
   assert.ok(peak<.4&&late<.005)
 }
})

test('a player drag overrides the assisted duel view and releases its occlusion target',()=>{
 const framing=new EncounterFraming(),player={...to,y:.105}
 let shot
 for(let i=0;i<90;i++)shot=framing.update(dt,player,look,resident,1.6)
 assert.ok(shot.opponent)
 const input={yaw:look.yaw+.14,pitch:look.pitch-.04}
 const drag=framing.update(dt,player,input,resident,1.6)
 assert.equal(drag.opponent,undefined)
 assert.ok(Math.abs(delta(drag.yaw,shot.yaw)-.14)<1e-7&&Math.abs(drag.pitch-shot.pitch+.04)<1e-7)
 for(let i=0;i<36;i++)assert.deepEqual(framing.update(dt,player,input,resident,1.6),drag)
 framing.reset()
 assert.deepEqual(framing.update(dt,player,input,undefined,1.6),input)
})

test('the first drag follows the displayed, collision-corrected heading',t=>{
 const {zone,close}=setup()
 t.after(close)
 const camera=new PerspectiveCamera(59,951/585,.055,6200),focus=new Vector3()
 const chase=new ChaseCamera(),framing=new EncounterFraming()
 const player={...to,y:.105,ground:.105}
 const raw={...look}
 const tick=(manual,other)=>{
  const shot=framing.update(dt,player,raw,other,camera.aspect)
  chase.update(camera,focus,player,shot,1,zone.obstacles,dt,manual)
  assert.ok(chase.safe)
  return Math.atan2(focus.x-camera.position.x,focus.z-camera.position.z)
 }
 let bearing=tick(false)
 for(let i=0;i<96;i++)bearing=tick(false,resident)
 for(let i=0;i<8;i++){
  raw.yaw+=.025
  const next=tick(true,resident)
  assert.ok(Math.abs(delta(next,bearing)-.025)<.0001,'manual movement was opposed by the prior automatic correction')
  bearing=next
 }
})
