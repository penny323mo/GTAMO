import assert from 'node:assert/strict'
import test from 'node:test'
import {AnimationMixer,Quaternion,Vector3} from 'three'
import {createPerson} from '../src/actors/person.ts'
import {createNpcEncounterPose} from '../src/actors/npc-impact.ts'
import {createEncounters} from '../src/life/encounters.ts'
import {reactionTake} from '../src/actors/reaction-take.ts'
import {reactionClips,reactionKeys} from '../src/actors/reaction-keys.ts'
import {pose} from '../src/life/encounters-pose.ts'

function replay(t,down,bodyHook=false,side=1,variant=3,lod='high'){
 const a=createPerson({variant,lod}),o=createNpcEncounterPose(a)
 t.after(()=>{o.dispose();a.dispose()})
 const point=k=>a.root.worldToLocal(a.joints[k].getWorldPosition(new Vector3()))
 const frames=[]
 for(let i=0;i<=(down?170:17);i++){
  const p=down?pose('down',0,i,0,110,60):{...pose('hit',0,i,0,6,11),recoil:side,bodyHook}
  a.pose({time:i/60,speed:0,action:'idle'})
  o.apply(1/60,p)
  const head=point('head'),tilt=a.joints.head.quaternion.clone()
  frames.push({head,tilt,hip:point('pelvis'),left:point('hand.L'),right:point('hand.R')})
  o.apply(0,p)
  assert.ok(point('head').distanceTo(head)<1e-7,'repaint drift')
 }
 return frames
}
test('a head blow whips the neck beyond the initial contact and regains the guard',t=>{
 for(const side of [1,-1]){
  const rows=replay(t,false,false,side)
  assert.ok(rows[7].tilt.angleTo(rows[17].tilt)>.32,'the neck must carry through the strike')
  assert.ok(rows[7].tilt.angleTo(rows[3].tilt)>.14,'the head follows the ribs')
  assert.ok(Math.min(rows[16].left.y,rows[16].right.y)>1.1)
 }
})
test('the resident shifts to one side to lift off the pavement, with the feet still under the body',t=>{
 for(const lod of ['high','low']){
  const rows=replay(t,true,false,1,4,lod)
  assert.ok(rows[139].head.x-rows[139].hip.x>.13,'weight transfers over the bracing arm')
  assert.ok(rows[139].right.y>rows[139].left.y+.12,'the free arm swings ahead of the other')
  assert.ok(Math.abs(rows[169].head.x-rows[169].hip.x)<.03)
 }
})
test('the five-hit encounter really samples the two separate hit clips, the fall and the recovery',t=>{
 const mixer=t.mock.method(AnimationMixer.prototype,'setTime')
 const a=createPerson({variant:1}),o=createNpcEncounterPose(a)
 t.after(()=>{o.dispose();a.dispose()})
 const player={x:0,y:0,z:0,yaw:0},person={x:0,y:0,z:1.1,yaw:Math.PI,id:17,visible:true}
 const game=createEncounters({physics:{sight:()=>50}})
 for(let i=0;i<303;i++){
  game.step(1/60,player,[person],{punch:i===0||i<120&&i%30===19})
  a.pose({time:i/60,speed:0,action:'idle'})
  o.apply(1/60,game.npcPose(person.id))
 }
 for(const name of ['Hit_to_the_head','Hit_to_the_chest','Death_fall_backwards','Move_get_up_from_the_ground']){
  const times=mixer.mock.calls.filter(c=>c.this.getRoot().name===name).map(c=>c.arguments[0])
  assert.ok(new Set(times).size>=10,name+' must be sampled through the game loop')
 }
})
test('absolute seeking reproduces each source frame, including after another resident seeks backwards',()=>{
 for(const [index,clip] of reactionClips.entries()){
  const data=reactionKeys[index]
  assert.equal(data.length,clip.frames*24)
  for(let i=clip.frames-1;i>=0;i--){
   const hit=index===1?2:3,end=clip.frames-1
   const t=index===2?(i<27?i*.34/27:i<35?.34+(i-27)*.17/8:.51+(i-35)*.49/36):
     index===3?1:Math.min(1,i/hit)
   const u=index===3?Math.max(1e-10,i/end):index===2?0:Math.max(0,(i-hit)/(end-hit))
   reactionTake(index>1,index===1,.7,index===3?.85:0)
   const sample=reactionTake(index>1,index===1,t,u)
   for(const [j,k] of ['torso','axis','left','right'].entries()){
    const ref=new Vector3().fromArray(data,i*24+j*3).multiplyScalar(.0001)
    assert.ok(ref.distanceTo(sample[k])<.00001,clip.name+' '+i+' '+k)
   }
   for(const [j,k] of ['spine','chest','head'].entries()){
    const ref=new Quaternion().fromArray(data,i*24+12+4*j).normalize()
    assert.ok(ref.angleTo(sample[k].clone().normalize())<.0001,clip.name+' '+i+' '+k)
   }
  }
 }
})
