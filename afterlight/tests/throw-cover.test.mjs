import test from 'node:test'
import assert from 'node:assert/strict'
import {streetImpact} from '../src/life/throwable-contact.ts'
import {Physics} from '../src/sim/physics.ts'
import {createThrowables} from '../src/life/throwable-street.ts'
import {createEncounters} from '../src/life/encounters.ts'

await Physics.init()
const rail={x:27,z:-8.7,yaw:0,width:.025,depth:3,height:1.11,base:0}
const dt=1/60
function run(obstacle,withPerson=true,pitch=0,retry=false){
 const physics=new Physics(),hits=[],damage=[],frames=[]
 physics.replace(obstacle?[obstacle]:[])
 const enc=createEncounters({physics})
 let tick=0
 const props=createThrowables({physics,city:true,onHit:h=>{
   hits.push([tick,h.id,h.y]);enc.onHit(h)
 }})
 try{
  const item=props.items.find(o=>o.id==='N-bin-25.54')
  const p={x:item.position.x-.51,y:.105,z:item.position.z-.14,yaw:Math.PI/2,speed:0}
  const n={id:33,x:27.5,y:.105,z:-8.7,yaw:-Math.PI/2,visible:true,variant:1}
  const people=withPerson?[n]:[]
  const sight=physics.sight({...p,y:p.y+1.17},{...n,y:n.y+1.17})
  assert.ok(props.pickup(p));assert.equal(props.held,item);assert.ok(props.throw(p.yaw,pitch))
  for(;tick<44;tick++){
   if(retry&&tick===11){
    props.reset();physics.replace([])
    assert.ok(props.pickup(p));assert.equal(props.held,item);assert.ok(props.throw(p.yaw))
   }
   enc.step(dt,p,people,{})
   props.step(dt,p,people);props.presentImpact()
   if(enc.impactFrame)damage.push([tick,enc.hud.impact.id,enc.hud.impact.damage])
   frames.push([...item.position.toArray(),...item.velocity.toArray(),...item.mesh.quaternion.toArray()])
  }
  return {sight,hits,damage,frames}
 }finally{props.dispose();physics.dispose()}
}

for(const [label,wall] of [
 ['thin railing',rail],
 ['short rail spanning the contact line',{...rail,z:-8.675,depth:.06}],
 ['slanted railing',{...rail,yaw:.28}],
 ['suspended rail below the centre',{...rail,base:.99,height:.12}],
]){
 test('a '+label+' separates the bin and resident even with clear eye sight',t=>{
  const a=run(wall),b=run(wall,false)
  t.diagnostic(JSON.stringify({label,sight:a.sight,hits:a.hits,damage:a.damage,x:a.frames[11][0]}))
  assert.ok(a.sight>2.46)
  assert.deepEqual(a.damage,[])
  assert.deepEqual(a.hits,[])
  assert.deepEqual(a.frames,b.frames,'no hidden bounce from a screened pedestrian')
 })
}
for(const [label,wall] of [
 ['open',undefined],
 ['low kerb',{...rail,height:.73}],
 ['lateral',{...rail,z:-7.9,depth:.46,yaw:.49}],
 ['overhead',{...rail,base:2.2,height:.09}],
 ['behind',{...rail,x:27.96}],
]){
 test('a clear throw retains the original contact and damage: '+label,t=>{
  const a=run(wall)
  t.diagnostic(JSON.stringify({label,hits:a.hits,damage:a.damage}))
  assert.equal(a.hits.length,1)
  assert.equal(a.hits[0][0],10)
  assert.ok(a.hits[0][2]>rail.height)
  assert.deepEqual(a.damage,[[11,33,28]])
 })
}

test('a higher arc clears the same rail at the same instant as the open throw',()=>{
 const clear=run(undefined,true,.3),above=run(rail,true,.3)
 assert.deepEqual(above.damage,[[13,33,27]])
 assert.deepEqual(above.hits,clear.hits)
 // After striking the resident the falling barrel hits the same rail
 // on its way back. Check both the free approach and that real rebound.
 assert.deepEqual(above.frames.slice(0,32),clear.frames.slice(0,32))
 assert.ok(above.frames[32][3]>0&&clear.frames[32][3]<0)
})
test('a fresh throw can hit the same resident after a screened approach',()=>{
 const again=run(rail,true,0,true)
 assert.deepEqual(again.damage,[[22,33,28]])
 assert.equal(again.hits.length,1)
})

test('a sideways barrel with its lowest rim above the head cannot hit',()=>{
 const world=new Physics()
 const p={x:0,y:0,z:0,id:1}
 const prop={kind:'bin',position:{x:-.7,y:2.1,z:0},half:{x:.3,y:.505,z:.354}}
 const q=Math.SQRT1_2,body={
  translation:()=>({x:-.63,y:2.1,z:0}),linvel:()=>({x:6,y:0,z:0}),
  rotation:()=>({x:0,y:0,z:q,w:q}),setTranslation:()=>assert.fail('false hit above head')
 }
 const seen=new Set(),covered=new Set()
 try{
  streetImpact(prop,body,[p],seen,covered,world)
  assert.equal(seen.size+covered.size,0)
 }finally{world.dispose()}
})
