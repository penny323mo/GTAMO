// 42 character-space channels per pose, lengths in metres and angles in radians.
// Torso 0..9, then asymmetrical 16-channel chains for left and right.
import {strideKeys} from './stride-keys.ts'
export {clips} from './stride-keys.ts'

export const newStride=()=>new Float64Array(42)
const keys=40,channels=42,unit=1/10000
export function readStride(phase:number,r:number,out:Float64Array){
  const step=(phase-Math.floor(phase))*keys,j=Math.floor(step),t=step-j
  const lo=((j+keys-1)%keys)*channels,i=j*channels,n=((j+1)%keys)*channels,hi=((j+2)%keys)*channels
  // Interpolate continuously through the loop with symmetric tangents.
  const t2=t*t,t3=t2*t,a=t2-.5*(t+t3),b=1-2.5*t2+1.5*t3,c=.5*t+2*t2-1.5*t3,d=.5*(t3-t2)
  const walk=strideKeys[0],run=strideKeys[1]
  for(let k=0;k<channels;k++){
    const u=a*walk[lo+k]+b*walk[i+k]+c*walk[n+k]+d*walk[hi+k]
    const v=a*run[lo+k]+b*run[i+k]+c*run[n+k]+d*run[hi+k]
    out[k]=(u+(v-u)*r)*unit
  }
  return out
}
