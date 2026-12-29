// Offline. node tools/hero/bake-cmu-motion.mjs <pinned BVH directory> [--check]
import {AnimationMixer,LoopOnce,Quaternion,Vector3} from 'three'
import {BVHLoader} from 'three/addons/loaders/BVHLoader.js'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {authorParents} from '../../src/actors/author-takes.ts'
import {captureJoints} from '../../src/actors/player-takes.ts'

const [dir,mode]=process.argv.slice(2)
assert.ok(dir&&(!mode||mode==='--check'))
// Subjects 07 and 16, BVH edition by Bruce Hahne. Files at
// github.com/una-dinosauria/cmu-mocap/tree/09a07f54f3bbb58797325f009282d0b2048a2871/data/
const hashes={
 '07_09':'ef9fab9da4885fd4d9a224771632cfaba38cb1a3119cc8e5c79efba3bb0c453f',
 '16_35':'d20d54a9ccebd7aaf4aa6c4d7662c4905d47009401895de216a914edecf287be',
 '16_36':'bc99c89352df21f9fed601b4529f430e364c174b6e87527144b6143e04005caf',
 '16_45':'6c179f799f3b2f766ce41cf962caaae08d9342ce73fc32fbc15648bf6589e872',
 '16_46':'3cb60c5b83b15a8ad51e8911e2566d0cdd8dfe4186bdbbe237c19ab97d36bb35'
}
// The added bind pose is frame zero. Mark load transfer from low ankle
// and toe speed, not the farthest forward point of the swing.
const cycles=[
 ['CMUWalk1','07_09',12,78,136,false],['CMUWalk2','07_09',136,206,269,false],
 ['CMUJog1','16_35',5,53,102,false],['CMUJog2','16_36',87,132,180,false],
 ['CMURun1','16_45',14,58,99,true],['CMURun2','16_46',20,62,102,true]
]
const names=['Hips','LowerBack','Spine','Spine1','Neck','Head',...['Left','Right'].flatMap(side=>
 ['UpLeg','Leg','Foot','ToeBase','Shoulder','Arm','ForeArm','Hand'].map(s=>side+s))]
assert.equal(names.length,captureJoints.length)
const down=new Vector3(0,-1,0),up=new Vector3(0,1,0)
const coordinates=j=>j.getWorldPosition(new Vector3())
const angle=j=>j.getWorldQuaternion(new Quaternion())
function take([key,file,from,switchAt,to,mirror]){
 const buf=readFileSync(join(dir,file+'.bvh'))
 assert.equal(createHash('sha256').update(buf).digest('hex'),hashes[file],file)
 const {clip,skeleton}=new BVHLoader().parse(buf.toString('utf8'))
 const joints=names.map(k=>skeleton.getBoneByName(k))
 assert.ok(joints.every(Boolean)&&from>0&&from<switchAt&&switchAt<to&&to<clip.tracks[0].times.length)
 const root=joints[0],mixer=new AnimationMixer(root)
 const action=mixer.clipAction(clip).setLoop(LoopOnce,1)
 action.clampWhenFinished=true;action.play()
 function sample(frame){
  mixer.setTime(frame*clip.tracks[0].times[1]);root.updateMatrixWorld(true)
  return coordinates(root)
 }
 sample(0)
 const rest=joints.map(coordinates)
 const ratio=(rest[6].distanceTo(rest[7])+rest[7].distanceTo(rest[8]))/.818
 const inverse=joints.map(j=>angle(j).invert())
 function align(i,a,b){
  const dir=rest[b].clone().sub(rest[a]).normalize()
  inverse[i].multiply(new Quaternion().setFromUnitVectors(down,dir))
 }
 for(const i of [6,14]){
  align(i,i,i+1);align(i+1,i+1,i+2);align(i+5,i+5,i+6)
  align(i+6,i+6,i+7);align(i+7,i+6,i+7)
 }
 const start=sample(from),finish=sample(to)
 const stride=finish.clone().sub(start);stride.y=0
 const heading=new Quaternion().setFromAxisAngle(up,-Math.atan2(stride.x,stride.z))
 const split=Math.round((switchAt-from)/2),end=split+Math.round((to-switchAt)/2)
 const frames=[]
 // Preserve the two original step durations, interpolating local BVH
 // transforms at approximately 60 Hz. Remove only horizontal route drift.
 const neutral=rest[0].distanceTo(rest[8])/ratio
 const yRest=(rest[0].y-rest[8].y)/ratio
 let floor=Infinity
 for(let i=from;i<=to;i++){
  sample(i)
  floor=Math.min(floor,coordinates(joints[8]).y,coordinates(joints[16]).y)
 }
 assert.ok(yRest>.85&&neutral<1)
 const centre=new Vector3()
 for(let i=0;i<=end;i++){
  const f=i<=split?from+(switchAt-from)*i/split:switchAt+(to-switchAt)*(i-split)/(end-split)
  const fraction=(f-from)/(to-from)
  const hip=sample(f).divideScalar(ratio)
  hip.y-=floor/ratio+yRest
  hip.x-=(start.x+fraction*stride.x)/ratio
  hip.z-=(start.z+fraction*stride.z)/ratio
  hip.applyQuaternion(heading)
  const world=joints.map((j,i)=>angle(j).multiply(inverse[i]).premultiply(heading).normalize())
  if(mirror){
   hip.x*=-1
   for(let j=6;j<14;j++)[world[j],world[j+8]]=[world[j+8],world[j]]
   for(const q of world){q.y*=-1;q.z*=-1}
  }
  centre.add(hip)
  const local=world.map((q,i)=>authorParents[i]<0?q:world[authorParents[i]].clone().invert().multiply(q).normalize())
  frames.push({hip,local})
 }
 centre.multiplyScalar(1/frames.length);centre.y=0
 for(const p of frames)p.hip.sub(centre)
 mixer.stopAllAction();mixer.uncacheRoot(root)
 return {key,split,frames,length:stride.length()/ratio}
}
const takes=cycles.map(take)
// Join neighbouring strides over 50 ms on each side. Do not average
// corresponding poses across the two strides, or erase their asymmetry.
for(let t=0;t<takes.length;t++){
 const a=takes[t].frames,b=takes[t%2?t-1:t+1].frames
 const first=b[0],last=a.at(-1)
 const offset=first.hip.clone().sub(last.hip)
 const rotations=first.local.map((q,i)=>q.clone().multiply(last.local[i].clone().invert()))
 for(let i=0;i<3;i++){
  const f=1-i/3,rate=.5*f*f*(3-2*f)
  const tail=a.at(-1-i),head=b[i]
  tail.hip.addScaledVector(offset,rate);head.hip.addScaledVector(offset,-rate)
  for(const [j,q]of rotations.entries()){
   const shift=new Quaternion().slerp(q,rate)
   tail.local[j].premultiply(shift);head.local[j].premultiply(shift.invert())
  }
 }
}
const lines=['// Generated by tools/hero/bake-cmu-motion.mjs. CMU Graphics Lab, NSF EIA-0196217.',
 '// Filtered, retargeted selections. See design/hero/motion-credits.txt.',
 'export const cmuTakes={']
for(const {key,frames,split,length}of takes){
 const bytes=Buffer.alloc(frames.length*(3+names.length*4)*2)
 let offset=0
 const write=v=>{
  assert.ok(Number.isFinite(v)&&Math.abs(v)<1.00001)
  bytes.writeInt16LE(Math.round(v*32767),offset);offset+=2
 }
 for(const frame of frames){
  for(const v of frame.hip.toArray())write(v)
  for(const q of frame.local)for(const v of q.toArray())write(q.w<0?-v:v)
 }
 assert.equal(offset,bytes.length)
 console.log(key,frames.length,split,length.toFixed(4),bytes.length)
 lines.push('  '+key+':{split:'+split+',metres:'+length.toFixed(6)+',data:"'+bytes.toString('base64')+'"},')
}
lines.push('} as const','')
const path=new URL('../../src/actors/cmu-takes.ts',import.meta.url)
if(mode==='--check')assert.equal(readFileSync(path,'utf8'),lines.join('\n'))
else writeFileSync(path,lines.join('\n'))
