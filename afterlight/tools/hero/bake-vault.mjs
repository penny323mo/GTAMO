// Offline. node tools/hero/bake-vault.mjs <pinned BVH directory> [--check]
// CMU Graphics Lab, subject 127, BVH conversion by Bruce Hahne.
// https://github.com/una-dinosauria/cmu-mocap/tree/09a07f54f3bbb58797325f009282d0b2048a2871/data/127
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

// First and last loaded toe samples, apex, first stable landing, recovery.
// Zero-based BVH indices include the initial bind. No loop seam or mirroring.
const clips=[
 ['127_25','L',39,63,96,135,171,'3e183796d134c2cb9f7de8991d7c629bc4112532519973b7f3c5cceeee214425','f0ecece6b2e27fd34d85d57fde629721e9a21f2a'],
 ['127_26','R',43,65,99,138,174,'23e6ca8d75a0f533e77ef33856ed7861cf3fecfa4f5db524c1071188b552bd8f','ea661369d423befb5296831881742e40dea515c5'],
 ['127_27','R',43,66,95,131,167,'24ee197a0c96c387c06af92f923073b4e4d705061de2d5727c9ebadd6915f205','be7fc70f8377592eb926792d8034463dfcf3d716'],
 ['127_28','L',38,59,88,123,159,'69cf8b3d5b3129c8844e0b775000daff4985bf4409e6051b5d40fd2c5fa05a7b','c654602f9a819ee3d747efc44a3ec0afcf6a099b']
]
const names=['Hips','LowerBack','Spine','Spine1','Neck','Head',...['Left','Right'].flatMap(side=>
 ['UpLeg','Leg','Foot','ToeBase','Shoulder','Arm','ForeArm','Hand'].map(s=>side+s))]
assert.equal(names.length,captureJoints.length)
const up=new Vector3(0,1,0),down=new Vector3(0,-1,0)
const pos=j=>j.getWorldPosition(new Vector3()),angle=j=>j.getWorldQuaternion(new Quaternion())
function bake([id,side,from,release,apex,touch,to,sha,blob]){
 const buf=readFileSync(join(dir,id+'.bvh'))
 assert.equal(createHash('sha256').update(buf).digest('hex'),sha,id)
 assert.equal(createHash('sha1').update('blob '+buf.length+'\0').update(buf).digest('hex'),blob,id)
 const {clip,skeleton}=new BVHLoader().parse(buf.toString('utf8'))
 const joints=names.map(k=>skeleton.getBoneByName(k)),root=joints[0]
 const dt=clip.tracks[0].times[1]
 assert.ok(joints.every(Boolean)&&Math.abs(dt-1/120)<1e-6&&to<clip.tracks[0].times.length)
 const mixer=new AnimationMixer(root),action=mixer.clipAction(clip).setLoop(LoopOnce,1)
 action.clampWhenFinished=true;action.play()
 function sample(frame){
  mixer.setTime(frame*dt);root.updateMatrixWorld(true)
  return pos(root)
 }
 sample(0)
 const rest=joints.map(pos),inverse=joints.map(j=>angle(j).invert())
 const ratio=(rest[6].distanceTo(rest[7])+rest[7].distanceTo(rest[8]))/.818
 // Same downward limb basis and .818 m reference leg as the street gait.
 for(const i of [6,14])for(const k of [i,i+1,i+5,i+6,i+7]){
  const j=k===i+7?k-1:k
  const dir=rest[j+1].clone().sub(rest[j]).normalize()
  inverse[k].multiply(new Quaternion().setFromUnitVectors(down,dir))
 }
 const start=sample(from),end=sample(to),step=end.clone().sub(start);step.y=0
 const yaw=new Quaternion().setFromAxisAngle(up,-Math.atan2(step.x,step.z))
 const records=[]
 for(let i=0;i<=to+1;i++){
  const hip=sample(i).sub(start).applyQuaternion(yaw).divideScalar(ratio)
  const row={hip}
  for(const [s,k]of [['L',6],['R',14]]){
   const [upper,knee,ankle,toe]=joints.slice(k,k+4).map(j=>pos(j).sub(start).applyQuaternion(yaw).divideScalar(ratio))
   const bend=upper.sub(knee).angleTo(knee.clone().sub(ankle))*180/Math.PI
   row[s]={knee,ankle,toe,bend}
  }
  records.push(row)
 }
 const velocity=(i,key)=>key(records[i+1]).distanceTo(key(records[i-1]))/(2*dt)
 const speed=(i,s)=>velocity(i,r=>r[s].toe)
 assert.ok(speed(from,side)<.75&&speed(release,side)<.75&&speed(release+1,side)>.75)
 assert.ok(Math.min(speed(touch,'L'),speed(touch,'R'))<.75)
 assert.ok(records[apex].hip.y>=Math.max(...records.slice(from,to).map(r=>r.hip.y))-.001)
 const stance={}
 for(const s of ['L','R']){
  const windows=stance[s]=[]
  for(let i=from;i<=to;i++){
   if(speed(i,s)>=.75)continue
   if(windows.at(-1)?.[1]===i-1)windows.at(-1)[1]=i
   else windows.push([i,i])
  }
 }
 const report=[from,release,apex,touch,touch+12].map(i=>{
  const {hip,L,R}=records[i]
  const leg=(s,{knee,ankle,bend})=>({bend,kneeY:knee.y-hip.y,ankleY:ankle.y-hip.y,toeSpeed:speed(i,s)})
  return {i,hipY:hip.y,forward:(records[i+1].hip.z-records[i-1].hip.z)/(2*dt),
   lift:(records[i+1].hip.y-records[i-1].hip.y)/(2*dt),L:leg('L',L),R:leg('R',R)}
 })
 console.log(JSON.stringify({id,side,sha,blob,stance,airSeconds:(touch-release)*dt,report},
  (_,v)=>typeof v==='number'?Math.round(v*1e5)/1e5:v))
 // Preserve all event keys. Interpolate at 60 Hz on each subinterval.
 const bounds=[from,release,apex,touch,to],keys=[from],events=[0]
 for(let i=1;i<bounds.length;i++){
  const a=bounds[i-1],n=Math.round((bounds[i]-a)/2)
  for(let j=1;j<=n;j++)keys.push(a+(bounds[i]-a)*j/n)
  events.push(keys.length-1)
 }
 const bytes=Buffer.alloc(keys.length*(3+joints.length*4)*2)
 let offset=0
 function write(v){
  assert.ok(Number.isFinite(v)&&Math.abs(v)<1.00001)
  bytes.writeInt16LE(Math.round(v*32767),offset);offset+=2
 }
 const a=records[release].hip,b=records[touch].hip,peak=records[apex].hip
 for(const f of keys){
  const hip=sample(f).sub(start).applyQuaternion(yaw).divideScalar(ratio)
  // Walker owns the world trajectory. Keep lateral balance, compressive
  // loading and residual vertical motion after removing the free-flight arc.
  const t=Math.max(0,Math.min(1,(f-release)/(touch-release)))
  const h=(apex-release)/(touch-release)
  const arc=(peak.y-a.y-(b.y-a.y)*h)/(h*(1-h))
  write(hip.x-(f-from)/(to-from)*records[to].hip.x)
  write(hip.y-a.y-(b.y-a.y)*t-arc*t*(1-t))
  write(0)
  const world=joints.map((j,i)=>angle(j).multiply(inverse[i]).premultiply(yaw).normalize())
  for(const [i,q]of world.entries()){
   const parent=authorParents[i]
   const local=parent<0?q:world[parent].clone().invert().multiply(q).normalize()
   for(const v of local.toArray())write(local.w<0?-v:v)
  }
 }
 assert.equal(bytes.length,offset)
 mixer.stopAllAction();mixer.uncacheRoot(root)
 return {id,side,events,bounds,data:bytes.toString('base64')}
}
const output=['// Generated by tools/hero/bake-vault.mjs. CMU Graphics Lab, NSF EIA-0196217.',
 '// Retargeted selections only. See design/hero/motion-credits.txt.',
 'export const vaultKeys=[',...clips.map(c=>' '+JSON.stringify(bake(c))+','),'] as const',''].join('\n')
const path=new URL('../../src/actors/vault-keys.ts',import.meta.url)
if(mode==='--check')assert.equal(readFileSync(path,'utf8'),output)
else writeFileSync(path,output)
