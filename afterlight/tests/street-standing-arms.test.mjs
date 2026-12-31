import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Quaternion,Vector3} from 'three'
import {readMotions} from '../src/actors/figure-gait.ts'
import {posts} from '../src/life/standing.ts'
const file=process.env.STAND_BIN??new URL('../public/assets/people-stand.bin',import.meta.url)
const raw=readFileSync(file),set=readMotions(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength))
const above={Spine:'Hips',Spine1:'Spine',Spine2:'Spine1',Neck:'Spine2',Head:'Neck'}
for(const s of ['Left','Right'])Object.assign(above,{[s+'UpLeg']:'Hips',[s+'Leg']:s+'UpLeg',[s+'Foot']:s+'Leg',[s+'ToeBase']:s+'Foot',[s+'Shoulder']:'Spine2',[s+'Arm']:s+'Shoulder',[s+'ForeArm']:s+'Arm',[s+'Hand']:s+'ForeArm'})
const parent=set.bones.map(b=>set.bones.indexOf(above[b]))
/** The highest a part of either arm points in a clip: 1 straight up, -1 straight down. */
function highest(clip,part){
 const size=3+set.body*4;let top=-1
 for(let f=0;f<clip.frames;f++){
  const world=[]
  for(let j=0;j<set.body;j++){const k=clip.at+f*size+3+j*4,q=new Quaternion(...[0,1,2,3].map(i=>set.data[k+i]/32767)).normalize();world.push(parent[j]>=0?world[parent[j]].clone().multiply(q):q)
   if(set.bones[j]==='Left'+part||set.bones[j]==='Right'+part)top=Math.max(top,new Vector3(1,0,0).applyQuaternion(world[j]).y)}
 }
 return top
}
test('people who chat, listen or wait keep their arms down',()=>{
 for(const id of ['talk_a','talk_b','wait_a','wait_b']){
  const clip=set.clips.get(id);assert.ok(clip,id+' is missing');assert.ok(clip.seconds>7,id+' repeats at once')
  assert.ok(highest(clip,'Arm')<-.35,id+' raises an arm to '+highest(clip,'Arm').toFixed(2))
  assert.ok(highest(clip,'ForeArm')<.4,id+' throws a hand up to '+highest(clip,'ForeArm').toFixed(2))
 }
})
test('every way of standing has a recording, and a group has at most two who talk',()=>{
 const line={x:0,z:0,ux:0,uz:1,length:40,min:-1,max:1};let groups=0
 for(let seed=1;seed<400;seed++){
  const list=posts(line,20,seed,()=>true);if(!list.length)continue
  for(const p of list)assert.ok(p.stance==='rest'||set.clips.has(p.stance),p.stance)
  if(list.length>1){groups++;assert.ok(list.filter(p=>p.stance.startsWith('talk')).length<3)}
 }
 assert.ok(groups>100)
})
