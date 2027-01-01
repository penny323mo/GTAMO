import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {BufferGeometry,MeshStandardMaterial,Sphere,Vector3} from 'three'
import {readMotions} from '../src/actors/figure-gait.ts'
import {FigureAction} from '../src/actors/figure-action.ts'
import {buildFigure} from '../src/actors/figures.ts'
import {unpack} from '../src/actors/figure-pack.ts'

const open=async n=>{const b=await readFile(new URL('../public/assets/'+n,import.meta.url));return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}
const {meta}=unpack(await open('person-male-10.bin')),shape=new BufferGeometry();shape.boundingSphere=new Sphere()
const f=buildFigure({id:'male-10',sex:'m',bones:meta.bones,height:meta.height,levels:[shape,shape,shape],material:new MeshStandardMaterial()})
const set=readMotions(await open('people-action.bin')),dt=1/60
const at=n=>f.bones[f.rest.findIndex(b=>b[0]===n)].getWorldPosition(new Vector3())
const run=(speed,air=36)=>{
  const a=new FigureAction(set,f),log=[],tick=(part,input)=>{a.apply(dt,input);f.root.updateMatrixWorld(true);log.push({part,hips:at('Hips').y,hand:at('RightHand').z-at('RightArm').z,legs:at('LeftFoot').z-at('RightFoot').z,lean:at('Neck').z-at('Hips').z})}
  for(let i=0;i<40;i++)tick('before',{alert:true})
  if(!speed)for(let i=0;i<6;i++)tick('coil',{leap:{phase:i/6-1,speed}})
  for(let i=0;i<=air;i++)tick('air',{leap:{phase:i/air,speed}})
  for(let i=0;i<30;i++)tick('land',{moving:speed>0})
  return n=>log.filter(l=>l.part===n)
}
test('a standing jump draws the arms back, throws them forward and lands on bent knees',()=>{
  const of=run(0),back=Math.min(...of('coil').map(l=>l.hand)),out=Math.max(...of('air').map(l=>l.hand))
  assert.ok(back<-.12,'hands only '+back.toFixed(2)+' behind the shoulder in the crouch')
  assert.ok(out>.2,'hands only '+out.toFixed(2)+' in front on the way up')
  const touch=of('land')[0].hips,low=Math.min(...of('land').map(l=>l.hips)),end=of('land').at(-1).hips
  assert.ok(touch-low>.05,'hips sink '+(touch-low).toFixed(3));assert.ok(end-low>.04,'and come back up')
})
test('a step off a kerb does not end in a crouch',()=>{
  const l=run(0,5)('land').map(l=>l.hips),full=run(0)('land').map(l=>l.hips)
  assert.ok(Math.min(...l)>Math.min(...full)+.02)
})
test('a running jump strides over the ground and does not lean back to land',()=>{
  const air=run(4)('air')
  assert.ok(Math.max(...air.slice(8,18).map(l=>Math.abs(l.legs)))>.3,'feet together')
  assert.ok(air.at(-1).lean>-.05,'neck '+air.at(-1).lean.toFixed(2)+' behind the hips')
})
test('slipping a blow keeps both fists by the head',()=>{
  const a=new FigureAction(set,f);for(let i=0;i<40;i++)a.apply(dt,{alert:true})
  for(let round=0;round<2;round++){
    let far=0
    for(let i=0;i<=24;i++){
      a.apply(dt,{pose:{action:'dodge',stage:'active',phase:i/24,stagePhase:i/24}});f.root.updateMatrixWorld(true)
      if(i>8)for(const s of ['Left','Right'])far=Math.max(far,at(s+'Hand').distanceTo(at('Head')))
    }
    assert.ok(far<.48,'a hand '+far.toFixed(2)+' m from the head')
    for(let i=0;i<20;i++)a.apply(dt,{alert:true})
  }
})
test('the knees come up and reach down again in a standing jump, and take the landing at once',()=>{
  const a=new FigureAction(set,f),apply=i=>{a.apply(dt,i);f.root.updateMatrixWorld(true)},knee=()=>['Left','Right'].map(s=>at(s+'UpLeg').sub(at(s+'Leg')).angleTo(at(s+'Foot').sub(at(s+'Leg'))))
  for(let i=0;i<30;i++)apply({})
  for(let i=0;i<8;i++)apply({leap:{phase:-1+i/8,speed:0}})
  const air=[],down=[]
  for(let i=0;i<38;i++){apply({leap:{phase:i/38,speed:0}});air.push(Math.min(...knee()))}
  const sole=at('LeftToeBase').y
  for(let i=0;i<30;i++){apply({});down.push({bent:Math.min(...knee()),sole:at('LeftToeBase').y})}
  const top=Math.min(...air.slice(12,26)),deg=v=>Math.round(v*57.3)
  const told=`push ${deg(air[3])} top ${deg(top)} reach ${deg(air[36])} landed ${down.slice(0,12).map(d=>deg(d.bent))}`
  assert.ok(top<1.95&&air[3]-top>.6&&air[36]-top>.5,told)
  assert.ok(down[7].bent<1.9,told)
  for(const d of down.slice(6))assert.ok(d.sole>-.02&&d.sole<.13,'sole '+d.sole.toFixed(3)+' from '+sole.toFixed(3))
})
