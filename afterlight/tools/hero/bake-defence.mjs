// Offline only. Pass the ACCAD Male 2 BVH directory, with --check for read-only validation.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {AnimationMixer,LoopOnce,Quaternion,Vector3} from 'three'
import {BVHLoader} from 'three/addons/loaders/BVHLoader.js'

const [source,mode]=process.argv.slice(2)
assert.ok(source&&(!mode||mode==='--check'))
const sha=b=>createHash('sha256').update(b).digest('hex')
const clips=[
 {name:'Male2_E17_BlockMiddleHigh',frames:77,start:10,end:25,reference:25,sha256:'c76ee127d998606d1491bfdd83aca5223291c56e78003b80ece30d741f88f2a3'},
 {name:'Male2_E19_DodgeLeft',frames:78,start:14,end:54,reference:14,sha256:'6939bd3ce70ee223ccc416cf34e0036e54337d64b9485e6b53bb91b07b30a7c2'}
]
function bake({name,start,end,reference,frames,sha256}){
 const raw=readFileSync(join(source,name+'.bvh'))
 assert.equal(sha(raw),sha256,name)
 const {clip,skeleton}=new BVHLoader().parse(raw.toString('utf8'))
 assert.equal(clip.tracks.length,44)
 for(const track of clip.tracks){
  assert.equal(track.times.length,frames)
  assert.ok(track.times.every((t,i)=>Math.abs(t-i/30)<.00001))
 }
 const root=skeleton.bones[0],mixer=new AnimationMixer(root)
 const action=mixer.clipAction(clip).setLoop(LoopOnce,1)
 action.clampWhenFinished=true;action.play()
 function seek(f){mixer.setTime(clip.tracks[0].times[f]);root.updateMatrixWorld(true)}
 const vector=name=>root.getObjectByName(name).getWorldPosition(new Vector3()).multiplyScalar(.01)
 seek(0)
 // Calibrate against the hands in the ready stance. The feet are staggered.
 const forward=vector('LeftHand').lerp(vector('RightHand'),.5).sub(vector('Hips'))
 const basis=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),-Math.atan2(forward.x,forward.z))
 const orientation=k=>root.getObjectByName(k).getWorldQuaternion(new Quaternion()).premultiply(basis)
 const coord=k=>vector(k).sub(vector('LeftFoot').lerp(vector('RightFoot'),.5)).applyQuaternion(basis)
 const segments=['Spine','Spine1','Head']
 seek(reference)
 const rest=segments.map(k=>orientation(k).invert())
 const base=coord('Hips')
 const rows=[]
 for(let f=start;f<=end;f++){
  seek(f)
  const hip=coord('Hips'),row=hip.clone().sub(base).toArray()
  // World deltas eliminate MotionBuilder's joint axes. Convert them into
  // local rotations on the courier's neutral spine, chest and head.
  const rotations=segments.map((k,i)=>orientation(k).multiply(rest[i]).normalize())
  for(const [i,q] of rotations.entries()){
   const delta=i?q.clone().premultiply(rotations[i-1].clone().invert()):q
   row.push(...delta.toArray().map(v=>delta.w<0?-v:v))
  }
  for(const side of ['Left','Right']){
   const wrist=coord(side+'Hand'),elbow=coord(side+'ForeArm'),shoulder=coord(side+'Arm')
   row.push(...wrist.sub(hip).toArray(),...elbow.sub(shoulder).toArray())
  }
  assert.ok(row.length===27&&row.every(x=>Number.isFinite(x)&&Math.abs(x)<3.27))
  rows.push('  '+row.map(x=>Math.round(x*10000)).join(',')+',')
 }
 mixer.stopAllAction();mixer.uncacheRoot(root)
 return rows.join('\n')
}
const payload=[
 '// Generated from Open Motion Project by ACCAD / The Ohio State University, CC BY 3.0.',
 '// Calibrated local rotations and metric markers × 10000. See design/hero/defence-take.md.',
 'export const defenceClips='+JSON.stringify(clips)+' as const',
 'export const defenceKeys=[',
 ...clips.map(clip=>' new Int16Array([\n'+bake(clip)+'\n ]),'),
 '] as const',''
].join('\n')
const out='src/actors/defence-keys.ts'
if(mode==='--check')assert.equal(sha(readFileSync(out)),sha(payload))
else writeFileSync(out,payload,{flag:'wx'})
console.log(mode==='--check'?'verified':'baked',sha(payload),clips.map(c=>c.end-c.start+1))
