import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createEncounters} from '../src/life/encounters.ts'
import {readMotions} from '../src/actors/figure-gait.ts'

const dt=1/60
const physics={sight:(a,b)=>Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)}
const make=options=>createEncounters({physics,...options})
const person=(x,z,id=1)=>({id,x,y:0,z,yaw:0,visible:true,activity:'walk',speed:0})
const player=()=>({x:0,y:0,z:0,yaw:0,speed:0})

test('every recorded fighting take has a licence, and a blow has a landing moment',async()=>{
 const book=JSON.parse(await readFile('tools/people/motions.json','utf8'))
 const file=await readFile('public/assets/people-action.bin')
 const set=readMotions(file.buffer.slice(file.byteOffset,file.byteOffset+file.length))
 assert.deepEqual([...set.clips.keys()].sort(),book.takes.map(t=>t.id).sort())
 for(const t of book.takes){
  assert.ok(book.sources[t.licence],t.id)
  if(!t.blow)continue
  const c=set.clips.get(t.id)
  assert.ok(c.hit>.1&&c.hit<c.seconds-.2,t.id)
  assert.ok(Math.hypot(c.reach[0],c.reach[2])>.2,t.id)
 }
})
test('a neutral blow turns to the only person near, but prefers the one ahead',()=>{
 for(const kick of [false,true]){
  const all=make({stepIn:.95,allRound:true}),old=make({})
  for(const [x,z] of [[0,1.2],[1.2,0],[-1.2,0],[0,-1.2]])
   assert.ok(all.nearest(player(),[person(x,z)],{yaw:0,kick}))
  assert.equal(old.nearest(player(),[person(0,-1.2)],{yaw:0,kick}),undefined)
  const ahead=person(0,1.3,2)
  assert.equal(all.nearest(player(),[person(0,-.9),ahead],{yaw:0,kick}),ahead)
  assert.equal(all.nearest(player(),[person(0,-2.6)],{yaw:0,kick}),undefined)
 }
})
test('a blow from beyond arm reach lands only if the feet close the gap',()=>{
 const run=step=>{
  const e=make({stepIn:.95}),p=player(),n=person(0,1.9)
  for(let i=0;i<30;i++){
   e.step(dt,p,[n],i?{}:{punch:true})
   if(step&&e.closing)p.z=Math.min(.9,p.z+6.6*dt)
  }
  return e.hud.targetHp
 }
 assert.equal(run(true),46)
 assert.notEqual(run(false),46)
})
