// node tools/hero/bake-author-motion.mjs grab.glb tevy-lod0.glb [--check]
import {AnimationMixer,LoopOnce,Matrix3,Quaternion,Vector3} from 'three'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {authorSource} from './author-source.mjs'

const [grabPath,tevyPath,mode]=process.argv.slice(2)
assert.ok(grabPath&&tevyPath&&(!mode||mode==='--check'))
const grab=await authorSource(grabPath,'grab'),tevy=await authorSource(tevyPath,'tevy')
const down=new Vector3(0,-1,0)
function bake(source,name,hz,end){
 const {joints,parents,animations,scene}=source
 const clip=animations.find(c=>c.name===name)
 assert.ok(Math.abs(clip.duration-end/hz)<1e-6)
 if(source===grab){
  // The original sampler uses native 24 Hz. Preserve both distinct endpoints
  // and each authored key. Any cycle join belongs to the playback layer.
  for(const track of clip.tracks){
   const t=track.times
   assert.ok(t.length===end+1||t.length===2)
   assert.ok(t.every((v,i)=>Math.abs(v-(t.length===2?i*clip.duration:i/hz))<1e-6))
  }
 }
 scene.updateMatrixWorld(true)
 const origins=joints.map(j=>j.getWorldPosition(new Vector3()))
 const leg=(a,b,c)=>origins[a].distanceTo(origins[b])+origins[b].distanceTo(origins[c])
 const ratio=(leg(6,7,8)+leg(14,15,16))/(2*.818)
 const inverse=joints.map(j=>j.getWorldQuaternion(new Quaternion()).invert())
 function align(k,a,b){
  const dir=origins[b].clone().sub(origins[a]).normalize()
  inverse[k].multiply(new Quaternion().setFromUnitVectors(down,dir))
 }
 for(const k of [6,14]){
  align(k,k,k+1);align(k+1,k+1,k+2)
  align(k+5,k+5,k+6);align(k+6,k+6,k+7);align(k+7,k+6,k+7)
 }
 const bytes=Buffer.alloc((end+1)*91*2)
 let offset=0
 const write=value=>{
  assert.ok(Number.isFinite(value)&&Math.abs(value)<1.00001)
  bytes.writeInt16LE(Math.round(value*32767),offset);offset+=2
 }
 const mixer=new AnimationMixer(scene),action=mixer.clipAction(clip).setLoop(LoopOnce,1)
 action.clampWhenFinished=true;action.play()
 for(let frame=0;frame<=end;frame++){
  mixer.setTime(frame/hz)
  scene.updateMatrixWorld(true)
  const pelvis=joints[0].getWorldPosition(new Vector3()).sub(origins[0]).divideScalar(ratio)
  for(const p of pelvis.toArray())write(p)
  // Interpolate parent-relative rotations, not absolute orientations. The
  // source's local slerp then survives the conversion between bind axes.
  const world=joints.map((j,k)=>j.getWorldQuaternion(new Quaternion()).multiply(inverse[k]).normalize())
  for(const [k,rot]of world.entries()){
   const p=parents[k]
   const local=p<0?rot:world[p].clone().invert().multiply(rot).normalize()
   for(const v of local.toArray())write(local.w<0?-v:v)
  }
 }
 mixer.stopAllAction();mixer.uncacheRoot(scene)
 assert.equal(offset,bytes.length)
 console.log(name,hz,end+1,clip.duration,bytes.length,source.sha256)
 return bytes.toString('base64')
}
// The two clips share a small authored translation at the hip sockets.
// Retain it independently of the animated pelvis and the target bone roll.
const sockets=[6,14].map(k=>{
 const {joints,animations}=grab,j=joints[k]
 const ratio=(joints[6].getWorldPosition(new Vector3()).distanceTo(joints[7].getWorldPosition(new Vector3()))+
   joints[7].getWorldPosition(new Vector3()).distanceTo(joints[8].getWorldPosition(new Vector3()))+
   joints[14].getWorldPosition(new Vector3()).distanceTo(joints[15].getWorldPosition(new Vector3()))+
   joints[15].getWorldPosition(new Vector3()).distanceTo(joints[16].getWorldPosition(new Vector3())))/(2*.818)
 const shift=animations.map(a=>{
  const track=a.tracks.find(t=>t.name===j.name+'.position')
  assert.equal(track.times.length,2)
  return new Vector3().fromArray(track.values).sub(j.position).applyMatrix3(new Matrix3().setFromMatrix4(j.parent.matrixWorld))
 })
 assert.ok(shift[0].distanceTo(shift[1])<.000001)
 return shift[0].divideScalar(ratio).toArray()
})
const lines=[
 '// Generated from the original CC0 clips by tools/hero/bake-author-motion.mjs.',
 '// Source hashes, skeleton order and provenance in design/hero/author-motion.md.',
 'export const authorParents='+JSON.stringify(grab.parents)+' as const',
 'export const authorSockets='+JSON.stringify(sockets)+' as const',
 'export const authorTakes={'
]
for(const [id,source,name,hz,end]of [['GrabWalk',grab,'walk',24,24],['GrabRun',grab,'run',24,15],['TevyIdle',tevy,'idle',30,151]]){
 lines.push('  '+id+':{split:0,data:"'+bake(source,name,hz,end)+'"},')
}
lines.push('} as const','')
const path=new URL('../../src/actors/author-takes.ts',import.meta.url)
if(mode==='--check')assert.equal(readFileSync(path,'utf-8'),lines.join('\n'))
else writeFileSync(path,lines.join('\n'))
