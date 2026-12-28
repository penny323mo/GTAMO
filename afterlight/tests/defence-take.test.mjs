import test from 'node:test'
import assert from 'node:assert/strict'
import {AnimationMixer,Euler,Quaternion,Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {defenceClips,defenceKeys} from '../src/actors/defence-keys.ts'
import {sample} from '../src/life/encounters-pose.ts'

function play(action,hz=60,height=baseHeight){
 const {root,rig}=actor(height),overlay=createEncounterPose(rig)
 const point=k=>root.worldToLocal((rig.joints[k]??root.getObjectByName(k)).getWorldPosition(new Vector3()))
 const frames=[]
 try{
  root.position.set(41,1.05,-20);root.rotation.y=1.26;root.updateMatrix()
  const world=root.matrix.clone()
  const end=action==='guard'?30:31
  for(let i=0;i<=(end+15)*hz/60;i++){
   const tick=Math.floor(i*60/hz)
   rig.pose({time:tick/60,speed:0,action:'idle'})
   overlay.apply(1/hz,tick<end?sample({name:action,age:tick,yaw:1.26,landed:false}):undefined)
   root.updateMatrixWorld(true)
   assert.deepEqual(root.matrix.elements,world.elements)
   frames[tick]={L:point('LeftHandMiddle1'),R:point('RightHandMiddle1'),head:point('head'),elbow:point('elbow.L'),
     chest:point('chest'),hips:point('pelvis'),feet:[point('foot.L'),point('foot.R')]}
  }
  return frames
 }finally{rig.dispose()}
}
test('the forearms follow through after the first block instead of freezing at full guard',()=>{
 const seq=play('guard')
 const span=(a,b,k)=>seq[a][k].distanceTo(seq[b][k])
 assert.ok(span(9,27,'L')>.055&&span(9,27,'R')>.055,'guard must carry the forearms through the block')
 assert.ok(span(10,26,'chest')>.015,'the chest must follow the captured weight transfer')
})
test('the lead slips to the left, turns the shoulder and returns using the whole active interval',()=>{
 const seq=play('dodge'),rest=seq.at(-1)
 assert.ok(seq[11].head.x-rest.head.x>.20,'left of the local facing axis')
 assert.ok(seq[11].head.y<rest.head.y-.155)
 assert.ok(seq[11].head.distanceTo(seq[5].head)>.07,'head still moving after the guard opens')
 assert.ok(seq[11].elbow.distanceTo(seq[5].elbow)>.055,'the elbow follows the slip')
})
test('the dressed rig actually samples both performed takes with the Three.js mixer',t=>{
 const calls=t.mock.method(AnimationMixer.prototype,'setTime')
 play('guard');play('dodge')
 const frames=calls.mock.calls.filter(c=>c.this.getRoot().name==='ACCAD')
 assert.ok(frames.length>=60)
 assert.ok(new Set(frames.map(c=>c.arguments[0])).size>20)
})
test('source frames reach all three spine joints, including a second guard after a dodge',()=>{
 const {rig}=actor(baseHeight),overlay=createEncounterPose(rig)
 const segments=['spine','chest','head'],pins=[[.116,-.061,0],[.043,-.127,0],[-.085,.126,0]]
 try{
  for(const index of [0,1,0]){
   const clip=defenceClips[index],data=defenceKeys[index]
   assert.equal(data.length,(clip.end-clip.start+1)*27)
   for(let frame=clip.start;frame<=clip.end;frame++){
    const age=index===0?(frame-10)/.75:frame<24?(frame-14)/2:frame<42?5+(frame-24)*13/18:18+(frame-42)*13/12
    const p=sample({name:index?'dodge':'guard',age,yaw:0,landed:false})
    const w=p.stage==='recovery'?1-p.stagePhase**2*(3-2*p.stagePhase):1
    overlay.reset()
    rig.pose({time:age/60,speed:0,action:'idle'})
    const base=segments.map(k=>rig.joints[k].quaternion.clone())
    overlay.apply(.15,p)
    for(const [i,k] of segments.entries()){
     const delta=new Quaternion().fromArray(data,(frame-clip.start)*27+3+4*i).normalize()
     const want=base[i].clone()
     if(index===0)want.multiply(new Quaternion().setFromEuler(new Euler(...pins[i],'YXZ')))
     want.multiply(delta).slerp(base[i],1-w)
     assert.ok(want.angleTo(rig.joints[k].quaternion)<.0005,clip.name+' '+frame+' '+k)
    }
   }
  }
 }finally{rig.dispose()}
})
test('replay and planted foot positions agree over the three supported heights and display rates',()=>{
 for(const name of ['guard','dodge'])for(const height of [1.55,baseHeight,1.98]){
  const reference=play(name,60,height)
  for(const hz of [30,60,120]){
   const sequence=hz===60?reference:play(name,hz,height)
   for(const pose of sequence.filter(Boolean))for(const i of [0,1])
    assert.ok(pose.feet[i].distanceTo(reference.at(-1).feet[i])<.009,name+' foot at '+hz+' Hz')
   for(let tick=8;tick<=28;tick+=2)for(const k of ['L','R','head','hips','chest','elbow'])
    assert.ok(sequence[tick][k].distanceTo(reference[tick][k])<.0001,name+' '+k+' '+tick+' at '+hz+' Hz')
  }
 }
})
test('a supplied wall hit still constrains the knuckles through the return to idle',()=>{
 for(const height of [1.55,baseHeight,1.98])for(const name of ['guard','dodge']){
  const {rig,root}=actor(height),overlay=createEncounterPose(rig),wall=.39
  try{
   const hands=['LeftHandMiddle1','RightHandMiddle1'].map(k=>root.getObjectByName(k))
   for(let age=0;age<=39;age++){
    rig.pose({time:age/60,speed:0,action:'idle'})
    const pose=age<30?{...sample({name,age,yaw:0,landed:false}),obstacle:wall}:undefined
    overlay.apply(1/60,pose)
    for(const hand of hands)assert.ok(hand.getWorldPosition(new Vector3()).z<wall-.04,name+' '+age)
   }
  }finally{rig.dispose()}
 }
})
