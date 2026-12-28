import {AnimationClip,QuaternionKeyframeTrack,VectorKeyframeTrack,InterpolateSmooth,Vector3,Euler,Quaternion} from 'three'
import {newStride,readStride} from './recorded-stride.ts'
import {travelKeys} from './travel-keys.ts'

// Retarget captured world directions to canonical bind axes once, before
// playback. Each clip retains asymmetry and the timing of the performed
// elbow and hand. There is no time-based pose generator in this adapter.
export const count=48,channels=33
const keys=Float32Array.from({length:count+1},(_,i)=>i)
const support=Float32Array.from({length:count+3},(_,i)=>i-1)
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(v,b))
const blend=(a:number,b:number,w:number)=>a+(b-a)*w
const axes=new Euler()
// The bind-pose offsets and usable ranges below are in radians. They
// calibrate the source skeletons to this actor's shoulders and sleeves.
// No cycle is mirrored. Only the recorded keys supply the shape and timing.
// pitch / width / forearm are [centre, range]. flex is [L, R, range,
// secondary take fraction]. Source columns match tools/hero/bake-travel.mjs.
export const sources=[
 {name:'Walk_forwards',weight:[.75,.25,0,0,0],running:false,
  pitch:[.092,.478],width:[.24,.163],flex:[.41,.41,.202,.5],forearm:[.132,.096]},
 {name:'Rushed_FW',weight:[.46,.54,0,0,0],running:false,
  pitch:[.08,.585],width:[.135,.06],flex:[.423,.423,.202,.562],forearm:[.20,.434]},
 {name:'Run_jog_forwards',weight:[0,0,.74,0,.26],running:true,
  pitch:[.408,1.19],width:[.36,.158],flex:[1.695,1.765,.46,.38],forearm:[-.075,.504]},
 {name:'Run_sprint',weight:[0,0,0,.62,.38],running:true,
  pitch:[.41,1.328],width:[.377,.158],flex:[1.66,1.66,.538,.38],forearm:[-.055,.802]}
] as const

function scaled(data:number[],mean:number,range:number){
 const centre=data.reduce((a,b)=>a+b)/data.length
 const scale=range/(Math.max(...data)-Math.min(...data))
 return data.map(v=>mean+(v-centre)*scale)
}
function record(label:string,quats:Quaternion[]){
 const values=new Float32Array(4*(count+1))
 for(let i=0;i<=count;i++)quats[i%count].toArray(values,i*4)
 return new QuaternionKeyframeTrack(label+'.quaternion',keys,values)
}

function build(source:typeof sources[number]){
 const {name,weight,running:run}=source
 const values=Float32Array.from({length:count*channels},(_,i)=>weight.reduce<number>((v,n,k)=>v+n*travelKeys[k][i]*.0001,0))
 const contacts=Float32Array.from({length:support.length*channels},(_,i)=>values[(i+values.length-channels)%values.length])
 // Duplicate one key on each side of the loop to carry the current velocity
 // through contact, independent of the transport's play state.
 const tracks:(VectorKeyframeTrack|QuaternionKeyframeTrack)[]=[new VectorKeyframeTrack('.landmarks',support,contacts,InterpolateSmooth)]
 const rows=Array.from({length:count},(_,i)=>readStride(i/count,run?1:0,newStride()))
 for(const s of [1,-1]){
  const side=s>0?'L':'R',k=s>0?9:21,other=s>0?10:26
  const arm=new Vector3(.046*s,-.289,-.024).normalize()
  const lower=new Vector3(.011*s,-.255,.074).normalize()
  const channel=(n:number)=>rows.map((_,i)=>values[i*channels+k+n])
  const otherChannel=(n:number)=>rows.map(row=>row[other+n])
  const combine=(a:number[],b:number[],w:number)=>a.map((v,i)=>blend(v,b[i],w))
  const combined=(n:number,w:number,mean:number,range:number)=>scaled(combine(
   scaled(channel(n),0,1),scaled(otherChannel(n),0,1),w),mean,range)
  const pitch=combined(0,.18,source.pitch[0],source.pitch[1])
  const width=scaled(channel(1),source.width[0],source.width[1])
  const flex=combined(2,source.flex[3],source.flex[s>0?0:1],source.flex[2])
  const hands=scaled(channel(3),source.forearm[0],source.forearm[1])
  const armRot:Quaternion[]=[],foreRot:Quaternion[]=[],handRot:Quaternion[]=[]
  for(let i=0;i<count;i++){
   const c=Math.cos(pitch[i]),v=Math.sin(pitch[i]),sa=Math.sin(width[i]),ca=Math.cos(width[i])
   const f=Math.cos(flex[i]),g=Math.sin(flex[i])
   // Resolve the captured elbow plane from forearm abduction. Retain
   // shoulder and elbow bend even when the bind axes differ.
   const lateral=clamp((Math.sin(hands[i])-sa*f)/ca,-g,g)
   const forward=Math.sqrt(Math.max(0,g*g-lateral*lateral))
   const upper=new Vector3(s*sa,-c*ca,-v*ca)
   const fore=upper.clone().multiplyScalar(f)
   fore.x+=s*lateral*ca;fore.y+=c*sa*lateral-v*forward;fore.z+=v*sa*lateral+c*forward
   const row=rows[i]
   const twist=new Quaternion().setFromAxisAngle(upper,s*clamp(row[other+6]*.29,-.13,.18))
   const humerus=new Quaternion().setFromUnitVectors(arm,upper).premultiply(twist)
   const radius=new Quaternion().setFromUnitVectors(lower,fore.applyQuaternion(humerus.clone().invert())).premultiply(humerus)
   armRot.push(humerus);foreRot.push(radius)
   const palm=clamp(row[other+4]*(run?.247:.59)+(run?0:clamp(.035-.32*pitch[i],0,.079)),.016,run?.137:.126)
   handRot.push(new Quaternion().setFromEuler(axes.set(-palm,s*row[other+5]*.15,-s*palm*.55,'YXZ')))
  }
  tracks.push(record('upper'+side,armRot),record('lower'+side,foreRot),record('palm'+side,handRot))
 }
 return new AnimationClip(name,count,tracks)
}
export const travelAnimations=sources.map(build)
