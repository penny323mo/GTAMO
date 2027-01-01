import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {BufferGeometry,MeshStandardMaterial,Sphere,Vector3} from 'three'
import {FigureAction} from '../src/actors/figure-action.ts'
import {buildFigure} from '../src/actors/figures.ts'
import {unpack} from '../src/actors/figure-pack.ts'
import {readMotions} from '../src/actors/figure-gait.ts'

const dt=1/60,open=async n=>{const b=await readFile('public/assets/'+n);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}
const {meta}=unpack(await open('person-male-10.bin')),motions=readMotions(await open('people-action.bin'))
function body(){
 const shape=new BufferGeometry();shape.boundingSphere=new Sphere()
 const f=buildFigure({id:'male-10',sex:'m',bones:meta.bones,height:meta.height,levels:[shape,shape,shape],material:new MeshStandardMaterial()})
 return {f,a:new FigureAction(motions,f),at:n=>{f.root.updateMatrixWorld(true);return f.bones[f.rest.findIndex(b=>b[0]===n)].getWorldPosition(new Vector3())}}
}
test('the very first picture of a landed blow already shows the body giving way',()=>{
 for(const pose of [{action:'hit',phase:0,recoil:1},{action:'down',phase:0}]){
  const {a,at}=body();for(let i=0;i<40;i++)a.apply(dt,{pose:{action:'guard',phase:i/60},foe:true})
  const before=at('Head');a.apply(dt,{pose,foe:true,downSeconds:5})
  assert.ok(before.z-at('Head').z>.045,pose.action+' '+(before.z-at('Head').z).toFixed(3))
 }
})
test('a blow draws the shoulders back, then throws them in the way the fist goes',()=>{
 for(const [pose,hand,way] of [[{action:'strike'},'LeftHand',1],[{action:'strike',offhand:true},'RightHand',-1],[{action:'counter'},'RightHand',-1]]){
  const {a,at}=body();for(let i=0;i<40;i++)a.apply(dt,{alert:true})
  const turn=()=>{const l=at('LeftArm'),r=at('RightArm');return Math.atan2(r.z-l.z,r.x-l.x)}
  const play=(stage,n,from)=>Array.from({length:n},(_,i)=>{a.apply(dt,{pose:{...pose,stage,stagePhase:i/n,phase:(from+i)/30}});return {turn:turn(),hand:at(hand).z}})
  const wind=play('windup',10,0),hit=play('active',5,10),back=play('recovery',15,15),reach=Math.max(...hit.map(h=>h.hand))
  const name=JSON.stringify(pose),d=hit[1].turn-wind[3].turn,swing=way*Math.atan2(Math.sin(d),Math.cos(d))
  // The bare recording swung 15 to 40 degrees here.
  assert.ok(swing>(way>0?.38:.9),name+' '+swing.toFixed(2));assert.ok(reach-wind[2].hand>.2,name)
  assert.ok(reach-back[4].hand>.08,`${name} still out by ${back[4].hand.toFixed(2)} of ${reach.toFixed(2)}`)
 }
})
test('someone knocked out comes to rest with both hands and the head near the ground, and stays still',()=>{
 for(const variant of [0,1]){
  const {a,at}=body();for(let i=0;i<240;i++)a.apply(dt,{pose:{action:'down',phase:Math.min(.25,i/60/60)},downSeconds:60,foe:true,variant})
  for(const [n,most] of [['LeftHand',.3],['RightHand',.3],['Head',.3],['LeftFoot',.25],['RightFoot',.25]])assert.ok(at(n).y<most,`${variant} ${n} ${at(n).y.toFixed(2)}`)
  const rest=at('Head');for(let i=0;i<60;i++)a.apply(dt,{pose:{action:'down',phase:.07+i/3600},downSeconds:60,foe:true,variant})
  assert.ok(at('Head').distanceTo(rest)<.01)
 }
})
test('somebody knocked out loses the knees before the back goes down',()=>{
  const {a,at}=body();let bent=Math.PI,sole=0
  const first=Math.min(at('LeftToeBase').y,at('RightToeBase').y)
  for(let i=0;i<32;i++){
    a.apply(1/60,{pose:{action:'down',phase:i/60/5},foe:true,downSeconds:5})
    if(i<8||at('Hips').y<.5)continue
    for(const s of ['Left','Right']){const k=at(s+'Leg');bent=Math.min(bent,at(s+'UpLeg').sub(k).angleTo(at(s+'Foot').sub(k)))}
    sole=Math.min(sole,Math.min(at('LeftToeBase').y,at('RightToeBase').y)-first)
  }
  assert.ok(bent<1.45,'sharpest knee '+bent.toFixed(2));assert.ok(sole>-.05,'shoe '+sole.toFixed(3))
})
