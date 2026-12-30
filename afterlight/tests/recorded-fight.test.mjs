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
test('somebody knocked down keeps a shoe on the ground until the hips have dropped',async()=>{
 const {FigureAction}=await import('../src/actors/figure-action.ts'),{buildFigure}=await import('../src/actors/figures.ts')
 const {unpack}=await import('../src/actors/figure-pack.ts'),{BufferGeometry,MeshStandardMaterial,Sphere,Vector3}=await import('three')
 const open=async n=>{const b=await readFile('public/assets/'+n);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}
 const {meta}=unpack(await open('person-male-10.bin')),shape=new BufferGeometry();shape.boundingSphere=new Sphere()
 const f=buildFigure({id:'male-10',sex:'m',bones:meta.bones,height:meta.height,levels:[shape,shape,shape],material:new MeshStandardMaterial()})
 const a=new FigureAction(readMotions(await open('people-action.bin')),f),v=new Vector3()
 const at=n=>f.bones[f.rest.findIndex(b=>b[0]===n)].getWorldPosition(v).clone()
 const input=t=>({pose:{action:'down',phase:t/3.77},downSeconds:3.77})
 for(let i=0;i<8;i++)a.apply(1/60,input(0))
 f.root.updateMatrixWorld(true)
 const start=at('RightFoot'),tall=at('Hips').y;let slid=0,high=0,sat=false
 for(let t=0;t<1.2;t+=1/60){
  a.apply(1/60,input(t));f.root.updateMatrixWorld(true)
  if(at('Hips').y<tall*.4){sat=true;break}
  slid=Math.max(slid,Math.abs(at('RightFoot').z-start.z));high=Math.max(high,Math.min(at('LeftFoot').y,at('RightFoot').y))
 }
 assert.ok(sat);assert.ok(slid<.12,`shoe slid ${slid.toFixed(2)} m`);assert.ok(high<.17,`both shoes ${high.toFixed(2)} m up`)
})
