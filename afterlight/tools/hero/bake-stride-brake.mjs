// Offline. node tools/hero/bake-stride-brake.mjs <pinned BVH directory> [--check]
// CMU Graphics Lab, NSF EIA-0196217. Bruce Hahne's BVH v1.1 conversion.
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
// github.com/una-dinosauria/cmu-mocap/blob/09a07f54f3bbb58797325f009282d0b2048a2871/data/143/143_02.bvh
const file='143_02.bvh',from=58,to=134,hz=120
const buf=readFileSync(join(dir,file))
assert.equal(createHash('sha256').update(buf).digest('hex'),
 'c816373e42cfcc411d2eac4a70e163fe76289bfec46fe98a58e033030f612d82')
const {clip,skeleton}=new BVHLoader().parse(buf.toString('utf8'))
const names=['Hips','LowerBack','Spine','Spine1','Neck','Head',...['Left','Right'].flatMap(side=>
 ['UpLeg','Leg','Foot','ToeBase','Shoulder','Arm','ForeArm','Hand'].map(s=>side+s))]
const joints=names.map(k=>skeleton.getBoneByName(k))
const times=clip.tracks[0].times
assert.ok(joints.every(Boolean)&&joints.length===captureJoints.length&&joints.length===authorParents.length)
assert.ok(times.length===209&&times.every((t,i)=>Math.abs(t-i/hz)<1e-5))
const root=joints[0],mixer=new AnimationMixer(root)
const action=mixer.clipAction(clip).setLoop(LoopOnce,1)
action.clampWhenFinished=true;action.play()
const coordinates=j=>j.getWorldPosition(new Vector3())
const angle=j=>j.getWorldQuaternion(new Quaternion())
function sample(frame){
 action.paused=false
 mixer.setTime(times[frame]);root.updateMatrixWorld(true)
 return coordinates(root)
}
// Same rest axes, reference leg length and parent layout as bake-cmu-motion.
sample(0)
const down=new Vector3(0,-1,0),up=new Vector3(0,1,0)
const rest=joints.map(coordinates)
const ratio=(rest[6].distanceTo(rest[7])+rest[7].distanceTo(rest[8]))/.818
const yRest=(rest[0].y-rest[8].y)/ratio
const inverse=joints.map(j=>angle(j).invert())
function align(i,a,b){
 const dir=rest[b].clone().sub(rest[a]).normalize()
 inverse[i].multiply(new Quaternion().setFromUnitVectors(down,dir))
}
for(const i of [6,14]){
 align(i,i,i+1);align(i+1,i+1,i+2);align(i+5,i+5,i+6)
 align(i+6,i+6,i+7);align(i+7,i+6,i+7)
}
// Keep the flight before the right catch. Stop before the performer's
// small backward sway, with both feet still loaded. The heading is the
// same chord for pelvis displacement and every root-relative pose.
const start=sample(from),stride=sample(to).sub(start)
stride.y=0
const axis=stride.clone().normalize()
const heading=new Quaternion().setFromAxisAngle(up,-Math.atan2(axis.x,axis.z))
const count=to-from+1
const path=[],hips=[],feet=[],markers=[8,9,16,17]
for(let f=from-3;f<=to+3;f++){
 const p=sample(f).sub(start)
 feet[f]=markers.map(i=>coordinates(joints[i]).divideScalar(ratio))
 if(f<from||f>to)continue
 path.push(+(p.dot(axis)*1000/ratio).toFixed(3))
 // The body keeps lateral sway and hip height. Physics owns every
 // millimetre of forward travel, including the last fractional key.
 p.applyQuaternion(heading).divideScalar(ratio)
 p.z=0;p.y+=start.y/ratio
 hips.push(p)
}
assert.ok(path[0]===0&&path.length===count&&path.every((v,i)=>!i||v>path[i-1]))
const minima=markers.map((_,i)=>Math.min(...feet.slice(from,to+1).map(row=>row[i].y)))
const floor=Math.min(minima[0],minima[2])
const centre=hips.reduce((sum,p)=>sum+p.x,0)/count
// A low heel or toe with little horizontal motion is an opportunity
// for support. These intervals are estimates, not force measurements.
function contacts(side){
 const spans=[]
 for(let f=from;f<=to;f++){
  const planted=[side,side+1].some(i=>{
   const a=feet[f-3][i],b=feet[f+3][i]
   return feet[f][i].y-minima[i]<=.03&&Math.hypot(b.x-a.x,b.z-a.z)*hz/6<=.45
  })
  if(!planted)continue
  const span=spans.at(-1)
  if(span&&span[1]===f-1)span[1]=f
  else spans.push([f,f])
 }
 return spans
}
const support={L:contacts(0),R:contacts(2)}
assert.deepEqual(support,{L:[[89,134]],R:[[70,74],[92,134]]})
const bytes=Buffer.alloc(count*(3+names.length*4)*2)
let offset=0
function write(v){
 assert.ok(Number.isFinite(v)&&Math.abs(v)<1.00001)
 bytes.writeInt16LE(Math.round(v*32767),offset);offset+=2
}
for(let f=from;f<=to;f++){
 sample(f)
 const hip=hips[f-from]
 write(hip.x-centre);write(hip.y-floor-yRest);write(0)
 const world=joints.map((j,i)=>angle(j).multiply(inverse[i]).premultiply(heading).normalize())
 for(const [i,q] of world.entries()){
  const parent=authorParents[i]
  const local=parent<0?q:world[parent].clone().invert().multiply(q).normalize()
  for(const v of local.toArray())write(local.w<0?-v:v)
 }
}
assert.equal(offset,bytes.length)
const entry=sample(from+4).sub(start).dot(axis)*hz/(4*ratio)
mixer.stopAllAction();mixer.uncacheRoot(root)
const header=[
 '// Generated by tools/hero/bake-stride-brake.mjs. CMU Graphics Lab, NSF EIA-0196217.',
 '// 143_02.bvh, frames '+from+'–'+to+' at '+hz+' Hz. See design/hero/motion-credits.txt.'
]
function emit(name,lines){
 const file=new URL('../../src/'+name+'.ts',import.meta.url)
 const text=[...header,...lines,''].join('\n')
 if(mode==='--check')assert.equal(readFileSync(file,'utf8'),text)
 else writeFileSync(file,text)
}
emit('actors/stride-brake-take',[
 'export const strideBrakeTake={',
 '  CMUBrake143:{split:0,metres:'+(path.at(-1)/1000).toFixed(6)+',data:"'+bytes.toString('base64')+'"},',
 '} as const'
])
emit('sim/stride-brake-path',[
 'export const strideBrakeFirst='+from,
 'export const strideBrakeLast='+to,
 'export const strideBrakeHz='+hz,
 '// Mean projected speed in m/s over the first four intervals.',
 'export const strideBrakeEntrySpeed='+entry.toFixed(6),
 '// Inclusive source frames, before mirroring, from low ankle or toe speed.',
 'export const strideBrakeContacts='+JSON.stringify(support)+' as const',
 '// Absolute projected travel in mm at each source frame, including both endpoints.',
 'export const strideBrakePath='+JSON.stringify(path)+' as const'
])
console.log('CMUBrake143',count,'samples, mm',path.at(-1),'entry m/s',entry.toFixed(6),'bytes',bytes.length)
