import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {BufferGeometry,MeshStandardMaterial,Sphere,Vector3} from 'three'
import {Swimmer,draught} from '../src/sim/swim.ts'
import {FigureSwim} from '../src/actors/figure-swim.ts'
import {unpack} from '../src/actors/figure-pack.ts'
import {buildFigure} from '../src/actors/figures.ts'
import {readMotions} from '../src/actors/figure-gait.ts'

const dt=1/60,level=-1.5
/** Quay along z<0, water beyond; a van stands on the quay where asked. */
const world=(blocked=()=>false)=>({floor:(x,z)=>z<0?{kind:'land',y:0}:{kind:'sea',y:level},clear:(x,y,z)=>!blocked(x,z),slide:(p,x,z)=>({x,z})})
const body=(z=5,yaw=0)=>({x:0,y:level-draught,z,yaw,speed:0})
const north={yaw:Math.PI,forward:1,right:0}

test('a swimmer gathers speed in the water, races when asked and glides to a stop',()=>{
  const s=new Swimmer(),p=body();s.enter(p,level)
  for(let i=0;i<180;i++)s.step(p,{yaw:0,forward:1,right:0},world(),dt)
  assert.ok(Math.abs(p.speed-1.35)<.05,String(p.speed))
  for(let i=0;i<180;i++)s.step(p,{yaw:0,forward:1,right:0,fast:true},world(),dt)
  assert.ok(p.speed>2.2&&s.effort===2)
  s.step(p,{yaw:0,forward:0,right:0},world(),dt);assert.ok(p.speed>2,'no dead stop')
  for(let i=0;i<300;i++)s.step(p,{yaw:0,forward:0,right:0},world(),dt)
  assert.ok(p.speed<.05&&s.effort===0&&Math.abs(p.y-(level-draught))<.01)
})
test('pushing at the quay gets out of the water onto dry ground, without a jump on the way',()=>{
  const s=new Swimmer(),p=body(2);s.enter(p,level);let last={...p},most=0
  for(let i=0;i<600&&s.state!=='dry';i++){s.step(p,north,world(),dt);most=Math.max(most,Math.hypot(p.x-last.x,p.y-last.y,p.z-last.z));last={...p}}
  assert.equal(s.state,'dry');assert.equal(p.y,0);assert.ok(p.z<-.5)
  assert.ok(most<.13,'largest step '+most)
})
test('nobody climbs into what stands on the quay: a clear place beside it, or stays in the water',()=>{
  const van=(x,z)=>z>-2.5&&Math.abs(x)<.6,s=new Swimmer(),p=body(1);s.enter(p,level)
  for(let i=0;i<600&&s.state!=='dry';i++)s.step(p,north,world(van),dt)
  assert.equal(s.state,'dry');assert.ok(!van(p.x,p.z))
  const t=new Swimmer(),q=body(1);t.enter(q,level)
  for(let i=0;i<300;i++)t.step(q,north,world(()=>true),dt)
  assert.equal(t.state,'swim');assert.ok(q.z>=0,'not inside the wall')
})
test('the recorded stroke lies flat when swimming, stands up when treading, and hands come up to the edge',()=>{
  const rd=f=>{const b=fs.readFileSync('public/assets/'+f);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}
  const {meta}=unpack(rd('person-male-10.bin')),g=new BufferGeometry();g.boundingSphere=new Sphere()
  const f=buildFigure({id:'male-10',sex:'m',bones:meta.bones,height:meta.height,levels:[g,g,g],material:new MeshStandardMaterial()}),set=readMotions(rd('people-action.bin')),w=new FigureSwim(set,f)
  const at=n=>{f.root.updateMatrixWorld(true);return f.bones[set.bones.indexOf(n)].getWorldPosition(new Vector3())}
  const show=s=>{for(let i=0;i<30;i++)w.apply(dt,s,draught)}
  for(const effort of [1,2]){show({stroke:.1,effort});const d=at('Head').sub(at('Hips'));assert.ok(d.z>.45&&Math.abs(d.y)<.4,effort+' '+d.toArray());assert.ok(at('Hips').y<draught&&at('Hips').y>draught-.4,'by the surface')}
  show({stroke:.1,effort:0});assert.ok(at('Head').y-at('Hips').y>.5);assert.ok(at('Head').y>draught-.25,'face out of the water')
  show({stroke:.1,effort:0,rise:.22});assert.ok(at('LeftHand').y-at('Head').y>.1&&at('RightHand').y-at('Head').y>.1)
  show({stroke:.1,effort:0,rise:.58});assert.ok(at('LeftHand').y<.3&&at('Hips').y<.75,'hands on the quay')
})
