// Offline conversion of the original KinemIQ v1.0 GLBs. See design/hero/reaction-take.md.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {AnimationMixer,Quaternion,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

const [src,mode]=process.argv.slice(2)
assert.ok(src&&(!mode||mode==='--check'))
const sha=x=>createHash('sha256').update(x).digest('hex')
const clips=[
 {name:'Hit_to_the_head',frames:14,rest:13,sha256:'7c3b23e96d624392daedbe9bc5a624d98a04e481bbb71eea59f251a0f197ba81'},
 {name:'Hit_to_the_chest',frames:11,rest:10,sha256:'a66c2e4415b2b6c002b3f4627d4ea5438f650a7d8e5c2a2a58cfe96e48bd386d'},
 {name:'Death_fall_backwards',frames:72,rest:0,sha256:'92e1a5e1d7d66351b4dc746d5fc6d3e8ad67a70112aabcbedcad2d7744cc5399'},
 {name:'Move_get_up_from_the_ground',frames:46,rest:45,sha256:'c73f732d845d57bff54ac07bf034310582b37c7ee3ecaaeb63bc6ae4780ec714'}
]
async function bake({name,frames,rest,sha256}){
 const raw=readFileSync(join(src,name+'.glb'))
 assert.equal(sha(raw),sha256,name)
 const {animations,scene}=await new GLTFLoader().parseAsync(Uint8Array.from(raw).buffer,'')
 assert.equal(animations.length,1)
 const clip=animations[0]
 assert.equal(clip.name,name)
 assert.equal(clip.tracks.length,67)
 for(const track of clip.tracks){
  assert.equal(track.times.length,frames)
  assert.ok(track.times.every((t,i)=>Math.abs(t-i/30)<.000001))
 }
 // Keep the final key available for sampling the rest pose before frame zero.
 clip.duration=frames/30
 const mixer=new AnimationMixer(scene)
 mixer.clipAction(clip).play()
 function seek(i){mixer.setTime(clip.tracks[0].times[i]);scene.updateMatrixWorld(true)}
 const p=k=>scene.getObjectByName(k).getWorldPosition(new Vector3())
 const v=(k,base='pelvis')=>p(k).sub(p(base))
 const q=k=>scene.getObjectByName(k).getWorldQuaternion(new Quaternion())
 const bones=['spine_03','neck_01','Head'],hands=['hand_l','hand_r']
 seek(rest)
 const inverse=bones.map(k=>q(k).invert()),wrist=hands.map(k=>v(k))
 const rows=[]
 for(let frame=0;frame<frames;frame++){
  seek(frame)
  const markers=[v('neck_01'),v('upperarm_l','upperarm_r').normalize(),...hands.map((k,i)=>v(k).sub(wrist[i]))]
  const row=markers.flatMap(m=>m.toArray())
  const world=bones.map((k,i)=>q(k).multiply(inverse[i]).normalize())
  // Remove the mannequin bind basis, then subtract the parent joint rotation.
  for(const [i,r] of world.entries()){
   const local=i?r.clone().premultiply(world[i-1].clone().invert()):r
   row.push(...local.toArray().map(x=>local.w<0?-x:x))
  }
  assert.ok(row.length===24&&row.every(x=>Number.isFinite(x)&&Math.abs(x)<3.27))
  rows.push('  '+row.map(x=>Math.round(x*10000)).join(',')+',')
 }
 mixer.stopAllAction();mixer.uncacheRoot(scene)
 return rows.join('\n')
}
const rows=await Promise.all(clips.map(bake))
const payload=[
 '// Generated from Quaternius / KinemIQ CC0 by tools/hero/bake-reaction.mjs.',
 '// Torso, shoulder axis, wrist offsets and three local quaternions × 10000.',
 'export const reactionClips='+JSON.stringify(clips)+' as const',
 'export const reactionKeys=[',
 ...rows.map(chunk=>' new Int16Array([\n'+chunk+'\n ]),'),
 '] as const',''
].join('\n')
const out='src/actors/reaction-keys.ts'
if(mode==='--check')assert.equal(sha(readFileSync(out)),sha(payload))
else writeFileSync(out,payload,{flag:'wx'})
console.log(mode==='--check'?'verified':'baked',sha(payload),clips.map(c=>c.frames))
