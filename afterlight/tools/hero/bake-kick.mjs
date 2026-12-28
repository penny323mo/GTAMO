// Offline only. node tools/hero/bake-kick.mjs /path/to/Male2_G2_FrontKick.bvh [--check]
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {AnimationClip,AnimationMixer,LoopOnce,Vector3} from 'three'
import {BVHLoader} from 'three/examples/jsm/loaders/BVHLoader.js'

const [file,mode]=process.argv.slice(2)
assert.ok(file&&(!mode||mode==='--check')&&process.argv.length<=4)
const sha=data=>createHash('sha256').update(data).digest('hex')
const raw=readFileSync(file)
const info={name:'Male2_G2_FrontKick',sha256:'2a811aed679dca3df98bf4dc1cdd39ae1353aa49dd64210ab7df32ec02dd8592',
 fps:30,frames:70,first:14,hit:22,release:23,last:33,width:5}
assert.equal(sha(raw),info.sha256,'expected the original ACCAD Male 2 BVH')
const {clip,skeleton}=new BVHLoader().parse(raw.toString('utf8'))
assert.ok(clip instanceof AnimationClip&&clip.validate())
const root=skeleton.bones[0],offset=root.position.clone()
assert.equal(root.name,'Hips')
for(const track of clip.tracks){
 assert.equal(track.times.length,info.frames)
 assert.ok(track.times.every((t,i)=>Math.abs(t-i/info.fps)<.000003))
}
const mixer=new AnimationMixer(root),action=mixer.clipAction(clip)
action.clampWhenFinished=true;action.setLoop(LoopOnce,1);action.play()
const point=name=>root.getObjectByName(name).getWorldPosition(new Vector3()).sub(offset).multiplyScalar(.01)
const at=i=>{
 mixer.setTime(clip.tracks[0].times[i])
 root.updateMatrixWorld(true)
 const ankle=point('RightFoot')
 return {ankle,relative:ankle.clone().sub(point('Hips')),knee:point('RightLeg'),toe:point('RightToeBase').sub(ankle)}
}
// Remove the captured room heading and approach. +Z is the strike bearing.
// BVHLoader folds the root offset into its position tracks, so remove it once.
const forward=at(info.hit).relative.setY(0).normalize()
const across=new Vector3().crossVectors(new Vector3(0,1,0),forward)
const rows=[]
for(let i=info.first;i<=info.last;i++){
 const {ankle,relative,knee,toe}=at(i)
 const values=[relative.dot(across),ankle.y,relative.dot(forward),knee.y,Math.atan2(-toe.y,toe.dot(forward))]
 assert.ok(values.every(n=>Number.isFinite(n)&&Math.abs(n)<3.27))
 rows.push('  '+values.map(n=>Math.round(n*10000)).join(',')+',')
}
mixer.stopAllAction();mixer.uncacheRoot(root)
const data=[
 '// Open Motion Project, ACCAD / The Ohio State University. CC BY 3.0 Unported.',
 '// Cropped and reoriented by tools/hero/bake-kick.mjs. See design/hero/kick-take.md.',
 '// Ankle lateral, height, forward, knee height and toe pitch in metres/radians × 10000.',
 'export const kickClip='+JSON.stringify(info)+' as const',
 'export const kickKeys=new Int16Array([',...rows,'])','',
].join('\n')
const out='src/actors/kick-keys.ts'
if(mode==='--check')assert.equal(sha(readFileSync(out)),sha(data))
else writeFileSync(out,data,{flag:'wx'})
console.log(mode==='--check'?'verified':'baked',info.name,sha(data))
