// Measure unmodified ACCAD Male 2 source root tracks before any in-place
// conversion, retiming or seam interpolation. Argument: local BVH directory.
import {AnimationMixer,Quaternion,Vector3} from 'three'
import {BVHLoader} from 'three/addons/loaders/BVHLoader.js'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const clips={
 B3:['Male2_B3_Walk.bvh','6cf2fcba98c7dc5c827896edccc16a8a9444350a8833a24e8ac7f6267c81cab3',195,255,315,120],
 C3:['Male2_C3_Run.bvh','ef33bc8c0c3472f35cb01f494265bdf383dcff006efbe88d0762ab1572f0021c',6,18,29,30]
}
const up=new Vector3(0,1,0)
const result={}
for(const [id,[file,digest,start,middle,end,hz]]of Object.entries(clips)){
 const data=readFileSync(join(process.argv[2],file))
 assert.equal(createHash('sha256').update(data).digest('hex'),digest)
 const {clip,skeleton:{bones}}=new BVHLoader().parse(data.toString('utf8'))
 const root=bones[0],mixer=new AnimationMixer(root),offset=root.position.clone()
 const t=clip.tracks[0].times
 mixer.clipAction(clip).play()
 const frames=[]
 for(let i=start;i<=end;i++){
  assert.ok(Math.abs(t[i]-i/hz)<.00002)
  mixer.setTime(t[i]);root.updateMatrixWorld(true)
  const p=name=>root.getObjectByName(name).getWorldPosition(new Vector3()).sub(offset).multiplyScalar(.01)
  frames.push({frame:i,root:p('Hips'),ankleL:p('LeftFoot'),toeL:p('LeftToeBase'),ankleR:p('RightFoot'),toeR:p('RightToeBase')})
 }
 const delta=frames.at(-1).root.clone().sub(frames[0].root),yaw=Math.atan2(delta.x,delta.z)
 const duration=(end-start)/hz,distance=Math.hypot(delta.x,delta.z)
 const basis=new Quaternion().setFromAxisAngle(up,-yaw)
 const path=frames.map((f,i)=>{
  const tracks={}
  for(const key of ['root','ankleL','toeL','ankleR','toeR']){
   const p=f[key].clone().sub(frames[0].root).applyQuaternion(basis)
   p.y=f[key].y
   tracks[key]=p.toArray()
  }
  const step=f.root.clone().sub(frames[Math.max(0,i-1)].root)
  return {frame:f.frame,dt:i?1/hz:0,delta:step.applyQuaternion(basis).toArray(),...tracks}
 })
 for(const side of ['L','R']){
  const key='toe'+side,heel='ankle'+side
  const low=Math.min(...path.map(v=>v[key][1])),heelLow=Math.min(...path.map(v=>v[heel][1]))
  for(let i=0;i<path.length;i++){
   const a=path[Math.max(0,i-1)],b=path[Math.min(i+1,path.length-1)],p=path[i]
   const speed=k=>Math.hypot(b[k][0]-a[k][0],b[k][2]-a[k][2])*hz/(b.frame-a.frame)
   // BVH has joint locations only. These are inferred intervals, not
   // force-plate measurements or the lowest points of a skinned shoe.
   p['contact'+side]=(p[key][1]<low+.026&&speed(key)<.68)||
     (p[heel][1]<heelLow+.025&&speed(heel)<.60)
  }
 }
 result[id]={file,digest,start,middle,end,hz,duration,delta:delta.toArray(),distance,speed:distance/duration,
   firstStep:path[middle-start].root[2],secondStep:distance-path[middle-start].root[2],path}
 mixer.stopAllAction();mixer.uncacheRoot(root)
}
console.log(JSON.stringify(result,(_,n)=>typeof n==='number'?Math.round(n*1e8)/1e8:n,1))
