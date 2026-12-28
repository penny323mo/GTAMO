// Convert the three CC0 Quaternius/KinemIQ clips to the canonical street rig.
// node tools/hero/bake-jump.mjs /directory/containing/GLBs [--check]
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {AnimationMixer,Euler,LoopOnce,Quaternion,Vector3} from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'

const [source,mode]=process.argv.slice(2)
assert.ok(source&&(!mode||mode==='--check'))
const sha=b=>createHash('sha256').update(b).digest('hex')
const clips=[
 {name:'Jump_take_off',sha256:'a210e6bff6e9de6571d08b96c4c6797992a5d3cb7f77fb9191a0a6775452e642',
  frames:[0,1,2,3,4,5,6,7,9,11,14,18,22,26,30,34,37]},
 {name:'Jump_in_the_air',sha256:'9d06a413a8f196a51b96bde20d41344f8a51c03b6a014582aab862f266e91de2',
  frames:[0,15,30,45,60,75]},
 {name:'Jump_landing',sha256:'17bc8dc499983f1de5bd4117bcab42810e63a51dd27ac526911a73d54dfa1621',
  frames:[0,1,2,3,4,5,6,8,10,12,14,16,18,21,24,27,30,33,37]}
]
const angles=(x,y,z)=>new Quaternion().setFromEuler(new Euler(x,y,z,'YXZ'))
const tilt=v=>Math.atan2(v.z,v.y)
const yaw=v=>Math.atan2(-v.z,v.x)
const roll=v=>Math.asin(v.y/v.length())
const swing=(rest,target)=>new Quaternion().setFromUnitVectors(rest.normalize(),target.normalize())
const local=(q,parent)=>parent.clone().invert().multiply(q).normalize()
async function extract({name,sha256,frames}){
 const bytes=readFileSync(join(source,name+'.glb'))
 assert.equal(sha(bytes),sha256)
 const {scene,animations}=await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'')
 assert.equal(animations.length,1)
 const clip=animations[0]
 assert.equal(clip.name,name);assert.equal(clip.tracks.length,67)
 assert.equal(Math.round(clip.duration*30),frames.at(-1))
 const mixer=new AnimationMixer(scene),action=mixer.clipAction(clip)
 action.clampWhenFinished=true
 action.setLoop(LoopOnce,1);action.play()
 const p=n=>scene.getObjectByName(n).getWorldPosition(new Vector3())
 const diff=(a,b)=>p(a).sub(p(b))
 const sample=frame=>{
  mixer.setTime(Math.min(clip.duration,frame/30))
  scene.updateMatrixWorld(true)
  const hip=p('pelvis'),base=diff('thigh_l','thigh_r'),bar=diff('upperarm_l','upperarm_r')
  const up=diff('neck_01','pelvis'),face=diff('head_leaf','Head')
  // Export local quaternions. Use directions rather than source bone
  // axes: the delivery mesh uses a different arm spread and bind roll.
  const pelvis=angles(.24*tilt(up),yaw(base),roll(base))
  const chest=angles(tilt(up),yaw(bar),roll(bar))
  const spine=pelvis.clone().slerp(chest,.52)
  const head=angles(tilt(face),yaw(bar)*.44,Math.atan2(-face.x,face.y))
  const rot=[pelvis,local(spine,pelvis),local(chest,spine),local(head,chest)]
  const legs=[]
  for(const side of ['l','r']){
   const s=side==='l'?1:-1
   const v=(a,b)=>diff(a+'_'+side,b+'_'+side)
   const upper=v('lowerarm','upperarm'),fore=v('hand','lowerarm')
   // The base jump is a wide star jump. Keep its unequal arm arcs
   // while angling them fore/aft and down for the narrower street rig.
   const balance=Math.max(0,Math.min(1,(s*upper.x-.086)/.132))
   const plane=angles(0,(s>0?.42:.69)*balance,-s*.39*balance)
   upper.applyQuaternion(plane)
   fore.applyQuaternion(plane)
   const humerus=swing(new Vector3(s*.046,-.289,-.024),upper)
   const radius=swing(new Vector3(s*.011,-.255,.074),fore)
   const hand=swing(fore,v('middle_01','hand').applyQuaternion(plane))
   // Preserve the relaxed palm basis on long.glb, retaining wrist flex.
   const wrist=new Quaternion().slerp(hand,.43).multiply(radius)
   rot.push(local(humerus,chest),local(radius,humerus),local(wrist,radius))
   // Preserve the recorded knee bend and fore/aft ankle direction.
   // Reduce the source frog stance by rotating the flexion plane
   // about each leg, rather than pulling the shoe in across the knee.
   const thigh=v('calf','thigh'),calf=v('foot','calf'),ankle=v('foot','thigh')
   const flex=thigh.angleTo(calf)
   const pitch=Math.atan2(-ankle.z,-ankle.y)-Math.atan2(.398*Math.sin(flex),.42+.398*Math.cos(flex))
   const splay=Math.asin(thigh.x/thigh.length())*.146
   const femur=angles(pitch,s*.063,splay)
   const shin=femur.clone().multiply(angles(flex,0,0))
   const toe=v('ball','foot')
   // As the toe points down, its XZ projection shrinks to zero. Read
   // foot yaw from the transverse component to avoid a half-turn flip.
   const shoe=angles(Math.atan2(-toe.y,toe.z)-.48,Math.asin(toe.x/toe.length()),0)
   legs.push(local(femur,pelvis),local(shin,femur),local(shoe,shin))
  }
  const values=[hip.x,hip.y,hip.z,...[...rot,...legs].flatMap(q=>q.toArray())]
  assert.ok(values.length===67&&values.every(v=>Number.isFinite(v)&&Math.abs(v)<1.2))
  return values.map(v=>Math.round(v*20000))
 }
 const rows=frames.map(sample)
 mixer.stopAllAction();mixer.uncacheRoot(scene)
 return rows.map(row=>'  '+row.join(',')+',').join('\n')
}
const chunks=await Promise.all(clips.map(extract))
const content=[
 '// Generated from Quaternius / KinemIQ CC0 clips by tools/hero/bake-jump.mjs.',
 '// Hip XYZ and 16 local XYZW rotations, units 1/20000. See design/hero/jump-clip.md.',
 'export const jumpClips='+JSON.stringify(clips)+' as const',
 'export const jumpKeys=[',
 ...chunks.map(chunk=>' new Int16Array([\n'+chunk+'\n ]),'),
 '] as const',''
].join('\n')
const file='src/actors/jump-keys.ts'
if(mode==='--check')assert.equal(sha(readFileSync(file)),sha(content))
else writeFileSync(file,content,{flag:'wx'})
console.log(mode==='--check'?'verified':'baked',sha(content),clips.map(c=>c.frames.length))
