// Offline only. Point at the 11 ACCAD BVHs and three KinemIQ GLBs.
// A default invocation refuses to replace existing generated files.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {AnimationMixer,LoopOnce,Quaternion,Vector3} from 'three'
import {BVHLoader} from 'three/addons/loaders/BVHLoader.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

const [folder,mode]=process.argv.slice(2)
assert.ok(folder&&(!mode||mode==='--check'))
const sha=b=>createHash('sha256').update(b).digest('hex')
const allowed={
 "Hit_knockback.glb": "6a2c1cf84bb454e96cd70e57664d1bbe6a703b92713025368ef1166366ef7632",
 "Hit_to_the_chest.glb": "a66c2e4415b2b6c002b3f4627d4ea5438f650a7d8e5c2a2a58cfe96e48bd386d",
 "Hit_to_the_head.glb": "7c3b23e96d624392daedbe9bc5a624d98a04e481bbb71eea59f251a0f197ba81",
 "Male2_E19_DodgeLeft.bvh": "6939bd3ce70ee223ccc416cf34e0036e54337d64b9485e6b53bb91b07b30a7c2",
 "Male2_E1_JabLeft.bvh": "4decf021c38de4ba56120ffe4013964a12e34db1fbcd64c33a4cd5861370e91c",
 "Male2_E20_DodgeRight.bvh": "bf2a21299cce1d4594f74eef6c4b80400bc42cc266a632e554e698b400cb57c9",
 "Male2_E2_JabRight.bvh": "8a56bfb4422138f061a0e36148354a43dd62a5b9645cbdf6cee8122e5c40fde8",
 "Male2_E4_CrossRight.bvh": "d218e221170a04b06cfda704470a62100c1bbe751807f28026c0f3ece5aa6cd7",
 "Male2_E5_HookLeft.bvh": "95e1e603bee388a0697db428947fdd03dd29885c77fabaf7411a810934b4af27",
 "Male2_E7_UppercutLeft.bvh": "5188f5943c750c08eab5ec6e18aa17e1082758ba409958513185358fb4657946",
 "Male2_E8_UppercutRight.bvh": "c705cb97efc2c41e0a8cc88a0cc73253b030e3ed082081e34f0f3425eee25240",
 "Male2_G18_PushKickRight.bvh": "dd9681292f5a0af6427f3361f607b562f57bf75dcf96ccffcc3d911f3ac5865e",
 "Male2_G2_FrontKick.bvh": "2a811aed679dca3df98bf4dc1cdd39ae1353aa49dd64210ab7df32ec02dd8592",
 "Male2_G8_RoundhouseLeft.bvh": "72c80cb4c54525856fca34393b0d397d73d0816016971602dd97325c381dfb18"
}
const mm=v=>Math.round(v*10000)/10
const forward=new Vector3(0,0,1)
// Clip key, start, measured peak, end of contact, return, mirror.
const sequenceClips={
 Male2_E4_CrossRight:['cross',8,21,24,44,true],
 Male2_E5_HookLeft:['hook',16,29,32,53,true],
 Male2_E7_UppercutLeft:['uppercut',15,28,31,48,false],
 Hit_to_the_head:['head',0,0,3,13,false],
 Hit_to_the_chest:['chest',0,0,2,10,false]
}
const report=[],takes=[],sequences=[]
for(const [file,hash] of Object.entries(allowed)){
 const raw=readFileSync(join(folder,file))
 assert.equal(sha(raw),hash,file)
 const bvh=file.endsWith('bvh'),name=file.slice(0,-4)
 let clip,root
 if(bvh){
  const source=new BVHLoader().parse(raw.toString())
  clip=source.clip;root=source.skeleton.bones[0]
 }else{
  const source=await new GLTFLoader().parseAsync(Uint8Array.from(raw).buffer,'')
  root=source.scene;clip=source.animations[0]
  assert.equal(clip.name,name)
 }
 assert.equal(clip.tracks.length,bvh?44:67)
 const times=clip.tracks[0].times
 for(const track of clip.tracks){
  assert.equal(track.times.length,times.length)
  assert.ok(track.times.every((t,i)=>Math.abs(t-i/30)<1e-5))
 }
 // Keep the final key seekable. LoopOnce otherwise pauses after the survey.
 clip.duration=times.length/30
 const mixer=new AnimationMixer(root)
 mixer.clipAction(clip).setLoop(LoopOnce,1).play().clampWhenFinished=true
 function seek(i){mixer.setTime(times[i]);root.updateMatrixWorld(true)}
 const pos=k=>root.getObjectByName(k).getWorldPosition(new Vector3()).multiplyScalar(bvh?.01:1)
 const at=(key,side)=>bvh?(side||'')+key:({
  Hips:'pelvis',Head:'Head',Spine:'spine_03',Spine1:'neck_01',
  Hand:'hand',Arm:'upperarm',ForeArm:'lowerarm',Foot:'foot'
 }[key]+(side?'_'+side[0].toLowerCase():''))
 const point=(k,s)=>pos(at(k,s))
 const rows=[]
 for(const [i] of times.entries()){
  seek(i)
  const hips=point('Hips'),head=point('Head').sub(hips)
  const row={i,hips,head}
  for(const side of ['Left','Right']){
   const offset=point('Hand',side).sub(point('Arm',side))
   const foot=point('Foot',side).sub(hips)
   row[side+'Arm']=offset.length()
   row[side+'High']=offset.y
   row[side+'Kick']=Math.hypot(foot.x,foot.z)
  }
  rows.push(row)
 }
 const {head,hips}=name==='Hit_knockback'||bvh?rows[0]:rows.at(-1)
 for(const row of rows){
  row.headTravel=row.head.distanceTo(head)
  row.hipTravel=row.hips.distanceTo(hips)
 }
 const side=name.endsWith('Left')?'Left':'Right'
 const metric=/Kick|Roundhouse/.test(name)?side+'Kick':/Uppercut/.test(name)?side+'High':
    /Dodge|^Hit/.test(name)?'headTravel':side+'Arm'
 const peak=rows.reduce((a,b)=>a[metric]>=b[metric]?a:b)
 // A reproducible source motion window, not a claim about game collision.
 // Mark the broad excursion and the narrower motion peak on the same scale.
 const floor=Math.min(...rows.map(r=>r[metric]))
 function interval(fraction){
  const limit=floor+(peak[metric]-floor)*fraction
  let low=peak.i,high=peak.i
  while(low>0&&rows[low-1][metric]>=limit)low--
  while(high<rows.length-1&&rows[high+1][metric]>=limit)high++
  return [low,high]
 }
 report.push({file,sha256:hash,frames:times.length,tracks:clip.tracks.length,rate:30,
  metric,peakFrame:peak.i,peakSeconds:+(peak.i/30).toFixed(4),peakMillimetres:mm(peak[metric]),
  interval25:interval(.25),interval75:interval(.75),maxPelvisDeltaMm:mm(Math.max(...rows.map(r=>r.hipTravel)))})
 // Keep the recorded pose in metres in the attacker's local frame.
 // The game leads with the right hand. The cross and hook are mirrored
 // together, the left uppercut is already on the correct side.
 const path=sequenceClips[name]
 if(path){
  const [key,start,impact,release,end,mirror]=path
  assert.equal(peak.i,impact)
  const sign=mirror?-1:1
  const rest=bvh?start:end
  seek(rest)
  const gaze=point('Hand','Left').lerp(point('Hand','Right'),.5).sub(point('Hips'))
  const basis=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),bvh?-Math.atan2(gaze.x,gaze.z):0)
  const local=v=>{v.applyQuaternion(basis);v.x*=sign;return v}
  const torso=()=>local(point('Hips').sub(point('Foot','Left').lerp(point('Foot','Right'),.5)))
  const pt=(bone,s)=>local(point(bone,s).sub(point('Hips')))
  const through=()=>pt('Arm','Right').sub(pt('Arm','Left'))
  const turn=()=>{const arm=through();return Math.atan2(arm.z*sign,-arm.x)*sign}
  const orient=k=>root.getObjectByName(at(k)).getWorldQuaternion(new Quaternion()).premultiply(basis)
  const hipBase=orient('Hips').invert(),headBase=orient('Head').invert()
  const hip=torso(),yaw=turn(),head=pt('Head')
  const striking=name.endsWith('Left')?'Left':'Right',cover=striking==='Right'?'Left':'Right'
  const rear=point('Foot',striking).y
  const neutral=[striking,cover].map(s=>pt('Hand',s))
  const data=[]
  for(let i=start;i<=end;i++){
   seek(i)
   const q=orient('Hips').multiply(hipBase),face=orient('Head').multiply(headBase)
   const angle=turn()-yaw
   const v=[...torso().sub(hip).toArray(),Math.atan2(Math.sin(angle),Math.cos(angle)),
     sign*2*Math.atan2(q.y*(q.w<0?-1:1),Math.abs(q.w)),point('Foot',striking).y-rear,
     ...pt('Head').sub(head).toArray(),...face.toArray().map(x=>face.w<0?-x:x)]
   for(const [which,s] of [striking,cover].entries()){
    const hand=pt('Hand',s),arm=pt('Arm',s),forearm=pt('ForeArm',s).sub(arm)
    const axis=hand.clone().sub(arm).normalize()
    forearm.addScaledVector(axis,-forearm.dot(axis)).applyQuaternion(new Quaternion().setFromUnitVectors(axis,forward))
    if(!bvh)hand.sub(neutral[which])
    v.push(...hand.toArray(),forearm.x,forearm.y)
   }
   assert.equal(v.length,23)
   assert.ok(v.every(n=>Number.isFinite(n)&&Math.abs(n)<3.27))
   data.push(v.map(n=>Math.round(n*10000)))
  }
  let check=0
  for(const row of data)for(const value of row)check=(Math.imul(check,31)+value)|0
  sequences.push({key,name,start,impact,release,end,check,data})
 }
 if(name!=='Male2_E1_JabLeft'&&name!=='Hit_knockback')continue
 if(bvh){assert.equal(peak.i,35);assert.equal(times.length,101)}
 else assert.equal(times.length,26)
 const start=bvh?26:0,end=bvh?55:10
 seek(start)
 // Express the lead in the game's +Z forward frame and mirror the
 // performer's left side onto the courier's right. The other performer
 // already faces +Z. For both, the simulator alone owns world travel.
 const mid=()=>point('Foot','Left').lerp(point('Foot','Right'),.5)
 const gaze=point('Hand','Left').lerp(point('Hand','Right'),.5).sub(point('Hips'))
 const basis=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),bvh?-Math.atan2(gaze.x,gaze.z):0)
 const local=v=>{v.applyQuaternion(basis);if(bvh)v.x*=-1;return v}
 const origin=bvh?mid():new Vector3()
 const weight=()=>local(point('Hips').sub(bvh?mid():origin))
 const arms=bvh?['Left','Right']:['Right','Left']
 const wrist=s=>local(point('Hand',s).sub(point('Hips')))
 const segments=['Hips','Spine','Spine1','Head']
 const orient=k=>root.getObjectByName(at(k)).getWorldQuaternion(new Quaternion()).premultiply(basis)
 const rest=segments.map(k=>orient(k).invert()),centre=weight(),hands=arms.map(wrist)
 const data=[]
 for(let i=start;i<=end;i++){
  seek(i)
  const v=weight().sub(centre).toArray()
  const world=segments.map((k,j)=>orient(k).multiply(rest[j]).normalize())
  for(const [j,q] of world.entries()){
   const a=j?q.clone().premultiply(world[j-1].clone().invert()):q
   if(bvh){a.y*=-1;a.z*=-1}
   v.push(...a.toArray().map(x=>a.w<0?-x:x))
  }
  for(const [j,s] of arms.entries()){
   const delta=wrist(s).sub(hands[j])
   const elbow=local(point('ForeArm',s).sub(point('Arm',s)))
   const line=local(point('Hand',s).sub(point('Arm',s))).normalize()
   elbow.addScaledVector(line,-elbow.dot(line)).applyQuaternion(new Quaternion().setFromUnitVectors(line,forward))
   v.push(...delta.toArray(),elbow.x,elbow.y)
  }
  v.push(rows[i][arms[0]+'Arm'])
  assert.equal(v.length,30)
  assert.ok(v.every(x=>Number.isFinite(x)&&Math.abs(x)<3.27))
  data.push(v.map(n=>Math.round(n*10000)))
 }
 assert.ok(data.some(row=>row[19]!==0&&row[20]!==0&&row[21]!==0))
 assert.ok(data.some(row=>row[3]!==0&&row[7]!==0&&row[11]!==0))
 let check=0
 for(const row of data)for(const value of row)check=(Math.imul(check,31)+value)|0
 takes.push({key:bvh?'jab':'knockback',name,start,end,check,data})
 mixer.stopAllAction();mixer.uncacheRoot(root)
}
assert.equal(takes.length,2)
const payload=['// Generated by tools/hero/bake-exchange.mjs. See public/THIRD-PARTY.txt.',
 '// ACCAD / The Ohio State University, CC BY 3.0. Quaternius / KinemIQ, CC0.',
 '// Metres and unit quaternions × 10000, from phase-aligned root-relative samples.']
for(const {key,data,...meta} of takes){
 payload.push('export const '+key+'Meta='+JSON.stringify(meta)+' as const',
  'export const '+key+'Keys=new Int16Array([',...data.map(r=>'  '+r.join(',')+','),'])')
}
assert.equal(sequences.length,5)
const series=['// Generated by tools/hero/bake-exchange.mjs. See public/THIRD-PARTY.txt.',
 '// ACCAD / The Ohio State University, CC BY 3.0. Quaternius / KinemIQ, CC0.',
 '// Pelvis offsets, yaw, shoe rise, head displacement and orientation, wrists and elbow planes × 10000.',
 'export const sequenceKeys={']
for(const {key,data,...meta} of sequences){
 series.push(' '+key+':{...'+JSON.stringify(meta)+',data:new Int16Array([',
  ...data.map(row=>'  '+row.join(',')+','),' ])},')
}
series.push('} as const')
for(const [file,text]of [
 ['src/actors/exchange-sequence-keys.ts',series.join('\n')+'\n'],
 ['src/actors/exchange-keys.ts',payload.join('\n')+'\n'],
 ['design/hero/exchange-sources.json',JSON.stringify(report,null,2)+'\n']
]){
 if(mode)assert.equal(readFileSync(file,'utf8'),text,file)
 else writeFileSync(file,text,{flag:'wx'})
 console.log(mode??'baked',file,sha(text))
}
