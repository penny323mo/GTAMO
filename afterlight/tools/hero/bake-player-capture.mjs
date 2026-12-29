// Offline only. Pass the unmodified Male 2 BVH directory followed by --check
// to compare the committed capture with the source. No network or asset export.
import {AnimationMixer,LoopOnce,Quaternion,Vector3} from 'three'
import {BVHLoader} from 'three/addons/loaders/BVHLoader.js'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const [directory,mode]=process.argv.slice(2)
assert.ok(directory&&(!mode||mode==='--check'))
const files={
 B1:["Male2_B1_StandToWalk.bvh","deb6cf43aa2faaaccd734853dff8567736a49126e1263aee532478d49beea7c6"],
 B2:["Male2_B2_WalkToStand.bvh","793c7f48418c9eee4dea95077e2a2685a786f66a74dc0046b55510ed00075347"],
 B3:["Male2_B3_Walk.bvh","6cf2fcba98c7dc5c827896edccc16a8a9444350a8833a24e8ac7f6267c81cab3"],
 B9:["Male2_B9_WalkTurnLeft90.bvh","2eb61cd24219ecc6b523b886cfb58ab718046c348ddff28472f86615b2ca39ec"],
 B12:["Male2_B12_WalkTurnRight90.bvh","215db16d8845535b03200ae1b0da1c41a747ce9169bb3bedc7319762d6573823"],
 B15:["Male2_B15_WalkTurnAround.bvh","540cf8e9712116eecfc9004380256b06b22be25e10ba788f046600317d681795"],
 C1:["Male2_C1_StandToRun.bvh","d026465c5db9008975563e5adf69a96c50480edffa91ac5817bb5af69acdf11f"],
 C2:["Male2_C2_RunToStand.bvh","a5ce87def5ebb74267329b75c1221975efb1834e84bde257534d377d2655d63f"],
 C3:["Male2_C3_Run.bvh","ef33bc8c0c3472f35cb01f494265bdf383dcff006efbe88d0762ab1572f0021c"],
 C4:["Male2_C4_RunToWalk.bvh","aeed23dc64b38ba5e935c75bb67340cca6bae75801ebc03debb36ea9cd929589"],
 C5:["Male2_C5_WalkToRun.bvh","329b6dadf6d8e4a10394371a95f349dbd879844da7bbde8c2529e6ef7e487326"],
 C11:["Male2_C11_RunTurnLeft90.bvh","e78291c4690cd6ae1f7ce36d58085c03f22509f644cc7ebc84f0531e65c648de"],
 C14:["Male2_C14_RunTurnRight90.bvh","38de8423a49d359a55d6ba90ee9b43ea212cb7d8fd27409d9c2c825f03364b29"],
 C16:["Male2_C16_RunTurnAround.bvh","1a1a3d49713aec84dd04a52067993cb7df98cc19fc160483b79f0b80e326c9d9"],
 B18:["Male2_B18_WalkToLeapToWalk.bvh","645b94b4f932b33c8dafd6c7fd7ef772e777c86f7cf588c5633f996174fa1ce0"],
 D3:["Male2_D3_RunToReady.bvh","6742d6860b1817def7c4a62e95c42ec8b0c8a211c0f1b63464a5729f31c09fa0"]
}
// Raw frame indices. The first three files use the original 120 Hz clock.
// Only double heel-contact intervals B3/C3 loop. Their halves are distinct.
const windows={
 B1:[128,244],B2:[264,392],B3:[195,315,255],
 B9:[72,99],B12:[60,88],B15:[95,136],
 C1:[54,86],C2:[28,57],C3:[6,29,18],C4:[15,44],C5:[32,55],
 C11:[17,43],C14:[18,44],C16:[35,68],B18:[71,109],D3:[23,51]
}
const rows=[
 ['pelvis','Hips'],['spine','ToSpine'],['ribs','Spine'],['chest','Spine1'],['neck','Neck'],['head','Head']
]
for(const [suffix,side]of [['.L','Left'],['.R','Right']]){
 for(const [key,bone,end]of [
  ['thigh','UpLeg','Leg'],['knee','Leg','Foot'],['foot','Foot'],['toes','ToeBase'],
  ['clavicle','Shoulder'],['shoulder','Arm','ForeArm'],['elbow','ForeArm','Hand'],['hand','Hand','end']
 ])rows.push([key+suffix,side+bone,end==='end'?side+bone+'End':end&&side+end])
}
const up=new Vector3(0,1,0),down=new Vector3(0,-1,0)
const turn=t=>new Quaternion().setFromAxisAngle(up,t)
function read(id){
 const [filename,digest]=files[id],raw=readFileSync(join(directory,filename))
 assert.equal(createHash('sha256').update(raw).digest('hex'),digest,filename)
 const {clip,skeleton:{bones}}=new BVHLoader().parse(raw.toString('utf8'))
 const rate=['B1','B2','B3'].includes(id)?120:30
 assert.equal(clip.tracks.length,44)
 const times=clip.tracks[0].times
 assert.ok(times.every((t,i)=>Math.abs(t-i/rate)<.00002))
 const root=bones[0],offset=root.position.clone(),mix=new AnimationMixer(root)
 const action=mix.clipAction(clip).setLoop(LoopOnce,1)
 action.clampWhenFinished=true;action.play()
 const frames=[]
 for(let i=0;i<times.length;i++){
  mix.setTime(times[i])
  root.updateMatrixWorld(true)
  const p={},q={}
  for(const bone of bones){
   const name=bone.name==='ENDSITE'?bone.parent.name+'End':bone.name
   p[name]=bone.getWorldPosition(new Vector3()).sub(offset).multiplyScalar(.01)
   q[name]=bone.getWorldQuaternion(new Quaternion())
  }
  const hips=p.LeftUpLeg.clone().sub(p.RightUpLeg).normalize()
  const shoulders=p.LeftArm.clone().sub(p.RightArm).normalize()
  const across=hips.add(shoulders).normalize()
  frames.push({p,q,yaw:Math.atan2(-across.z,across.x)})
 }
 mix.stopAllAction();mix.uncacheRoot(root)
 return {frames,rate}
}
const standing=read('B1').frames[12]
const rest=turn(-standing.yaw)
const neutral=rows.map(([,name,tip])=>{
 const q=standing.q[name].clone().premultiply(rest).invert()
 // Axis calibration is independent of the target GLB's A/T-pose and
 // preserves twist around the captured bone, including the lower leg.
 if(tip){
  const v=standing.p[tip].clone().sub(standing.p[name]).normalize().applyQuaternion(rest)
  q.multiply(new Quaternion().setFromUnitVectors(down,v))
 }
 return q
})
const refHeight=standing.p.Hips.y
function sample(frames,frame,rate,loop,start,end){
 const {p,q}=frames[frame]
 let angle
 if(loop){
  const d=frames[end].p.Hips.clone().sub(frames[start].p.Hips)
  angle=Math.atan2(d.x,d.z)
 }else{
  // The controller owns the heading. For turns use the circular mean of
  // the body, not the velocity, which can reverse at almost zero speed.
  let x=0,z=0
  const side=Math.round(rate*.20)
  for(let j=Math.max(0,frame-side);j<=Math.min(frames.length-1,frame+side);j++){
   const a=frames[j].yaw
   x+=Math.sin(a);z+=Math.cos(a)
  }
  angle=Math.atan2(x,z)
 }
 const basis=turn(-angle)
 const half=Math.round(rate*.26)
 const before=frames[Math.max(0,frame-half)].p.Hips,after=frames[Math.min(frames.length-1,frame+half)].p.Hips
 const lateral=p.Hips.clone().sub(before.clone().lerp(after,.5)).applyQuaternion(basis)
 const data=[lateral.x*.5,p.Hips.y-refHeight,lateral.z*.32]
 for(let k=0;k<rows.length;k++){
  const r=q[rows[k][1]].clone().premultiply(basis).multiply(neutral[k]).normalize()
  data.push(...r.toArray().map(v=>r.w<0?-v:v))
 }
 assert.ok(data.length===91&&data.every(n=>Number.isFinite(n)&&Math.abs(n)<=1))
 return data
}
// Preserve the true horizontal motion separately from the in-place rotations.
// The runtime warps duration to the thumb response, never a recorded position.
const speeds=[
 '// Generated by tools/hero/bake-player-capture.mjs from ACCAD Male 2 BVH.',
 '// CC BY 3.0. See design/hero/motion-credits.txt. Hips horizontal speed in mm/s.',
 'export const rootSpeed={'
]
function speedCurve(id,frames,start,end,hz){
 const w= Math.round(.05*hz),n=20
 const curve=Array.from({length:n+1},(_,k)=>{
   const frame=Math.round(start+(end-start)*k/n)
   const a=Math.max(0,frame-w),b=Math.min(frames.length-1,frame+w)
   const x=frames[b].p.Hips.x-frames[a].p.Hips.x
   const z=frames[b].p.Hips.z-frames[a].p.Hips.z
   return Math.round(1000*hz*Math.hypot(x,z)/(b-a))
 })
 assert.ok(curve.every(v=>Number.isFinite(v)&&v>=0&&v<9000))
 speeds.push('  '+id+':['+curve.join(',')+'],')
}
const lines=[
 '// Generated by tools/hero/bake-player-capture.mjs from ACCAD Male 2 BVH.',
 '// CC BY 3.0 Unported. Credit, link and changes in design/hero/motion-credits.txt.',
 'export const captureJoints='+JSON.stringify(rows.map(r=>r[0]))+' as const',
 'export const movementTakes={'
]
for(const [id,[start,end,opposite]]of Object.entries(windows)){
 const {frames,rate}=read(id)
 if(!opposite&&id!=='B18'&&id!=='D3')speedCurve(id,frames,start,end,rate)
 const step=rate/30,keys=[]
 for(let i=start;i<=end;i+=step)keys.push(sample(frames,i,rate,!!opposite,start,end))
 // Match position and tangent through heel strike by blending the two
 // recorded contact neighbourhoods. Leave the opposing shoe untouched.
 if(opposite){
  const seam=keys.length-1
  for(let j=-2;j<=2;j++){
   const a=sample(frames,start+j*step,rate,true,start,end)
   const b=sample(frames,end+j*step,rate,true,start,end)
   const t=.5+.25*j
   const out=a.slice()
   for(let k=0;k<3;k++)out[k]=b[k]+(a[k]-b[k])*t
   for(let k=3;k<out.length;k+=4)new Quaternion().fromArray(b,k).slerp(new Quaternion().fromArray(a,k),t).toArray(out,k)
   keys[j<0?j+seam:j]=out
  }
  keys[seam]=keys[0]
 }
 const bytes=Buffer.alloc(keys.length*91*2)
 let offset=0
 for(const key of keys)for(const value of key){
  bytes.writeInt16LE(Math.round(value*32767),offset);offset+=2
 }
 const split=opposite?(opposite-start)/step:0
 lines.push('  '+id+':{split:'+split+',data:"'+bytes.toString('base64')+'"},')
 console.log(id,files[id][0],start,end,rate,keys.length,bytes.length)
}
lines.push('} as const','')
const target=new URL('../../src/actors/player-takes.ts',import.meta.url)
if(mode==='--check')assert.equal(readFileSync(target,'utf8'),lines.join('\n'))
else writeFileSync(target,lines.join('\n'))
speeds.push('} as const','')
const pace=new URL('../../src/sim/pace-keys.ts',import.meta.url)
if(mode==='--check')assert.equal(readFileSync(pace,'utf8'),speeds.join('\n'))
else writeFileSync(pace,speeds.join('\n'))
