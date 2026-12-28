import {AnimationClip,AnimationMixer,Object3D,Quaternion,QuaternionKeyframeTrack,Vector3,VectorKeyframeTrack,type Bone} from 'three'
import {reactionClips,reactionKeys} from './reaction-keys.ts'
import {clamp,mix,rotate,smooth} from './encounter-pose-ik.ts'

const layout=[['Torso',0],['Shoulders',3],['Left',6],['Right',9],['Spine',12],['Chest',16],['Head',20]] as const
function build(index:number){
 const {name,frames,rest}=reactionClips[index],source=reactionKeys[index]
 const root=new Object3D(),times=Array.from({length:frames},(_,i)=>i/30)
 root.name=name
 const nodes=layout.map(([name])=>{
  const m=new Object3D()
  m.name=name;root.add(m)
  return m
 })
 const tracks=layout.map(([name,k])=>{
  const values:number[]=[],v=new Vector3(),q=new Quaternion()
  for(let i=0;i<frames;i++){
   if(k<12)values.push(...v.fromArray(source,i*24+k).multiplyScalar(.0001).toArray())
   else values.push(...q.fromArray(source,i*24+k).normalize().toArray())
  }
  return k<12?new VectorKeyframeTrack(name+'.position',times,values):
    new QuaternionKeyframeTrack(name+'.quaternion',times,values)
 })
 const mixer=new AnimationMixer(root)
 mixer.clipAction(new AnimationClip(name,frames/30,tracks)).play()
 const at=rest*24
 return {mixer,torso:nodes[0].position,axis:nodes[1].position,
   left:nodes[2].position,right:nodes[3].position,spine:nodes[4].quaternion,
   chest:nodes[5].quaternion,head:nodes[6].quaternion,
   pitch:Math.atan2(source[at+2],source[at+1]),yaw:Math.atan2(source[at+5],source[at+3])}
}
type Take=ReturnType<typeof build>
// These samplers own only source markers. The resident's bones, support
// solve and clock stay on its own rig. Seek absolutely for each draw.
const clips:Take[]=[]
export function reactionTake(down:boolean,chest:boolean,t:number,u:number){
 const index=down?(u>0?3:2):chest?1:0
 const sample=clips[index]??=build(index)
 // Both blows start on impact. The leading six ticks blend in the first
 // two or three source frames, then the source carries the full recoil.
 const peak=chest?2:3,end=reactionClips[index].frames-1
 const frame=down?(u>0?u*end:t<.34?27*t/.34:t<.51?mix(27,35,(t-.34)/.17):mix(35,end,(t-.51)/.49)):
   u>0?mix(peak,end,u):t*peak
 sample.mixer.setTime(frame/30)
 return sample
}
const q=new Quaternion(),identity=new Quaternion()
function turn(b:Bone,source:Quaternion,weight:number,side:number,fold:boolean){
 q.set(fold?-source.x:source.x,side*source.y,side*source.z,source.w)
 b.quaternion.multiply(q.slerp(identity,1-weight))
}
export function absorbHit(a:Take,spine:Bone,chest:Bone,head:Bone,t:number,side:number,fold:boolean){
 const w=smooth(0,.9,t)
 // Mirror across the sagittal plane on alternate blows. A low hook
 // bends the ribs toward the incoming fist while keeping the head lag.
 turn(spine,a.spine,fold?.88*w:w,side,fold)
 turn(chest,a.chest,fold?.88*w:w,side,fold)
 turn(head,a.head,w,side,false)
}
function free(downTime:number,upTime:number){
 return upTime>0?smooth(.14,.34,upTime)*(1-smooth(.83,1,upTime)):
    smooth(.012,.112,downTime)*(1-smooth(.32,.51,downTime))
}
export function rollBody(a:Take,spine:Bone,chest:Bone,head:Bone,t:number,u:number,contactPitch:number){
 const w=free(t,u)
 if(!w)return
 const v=a.torso
 const pitch=Math.atan2(v.z,v.y)-a.pitch,roll=-Math.atan2(v.x,Math.hypot(v.y,v.z))
 const yaw=a.yaw-Math.atan2(a.axis.z,a.axis.x)
 // Match the captured torso direction in the free arc. The seated and
 // supine poses need the mesh-dependent support solve on the actual ground.
 rotate(spine,(pitch-contactPitch)*w,0,roll*w)
 rotate(chest,0,yaw*w,0)
 turn(head,a.head,w,1,false)
}
export function reactHand(a:Take,target:Vector3,s:number,side:number,t:number,u:number,down:boolean){
 const m=s*side>0?a.left:a.right
 const w=down?free(t,u)*(u>0?.67*smooth(.23,.56,u):1):smooth(0,.9,t)
 target.x+=side*clamp(m.x,-.18,.18)*w
 target.y+=clamp(m.y,-.21,.28)*w
 target.z+=clamp(m.z,-.24,.22)*w
}
