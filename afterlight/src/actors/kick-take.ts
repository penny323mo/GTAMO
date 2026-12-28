import {LinearInterpolant} from 'three'
import {moves,type EncounterStage} from '../life/encounters-pose.ts'
import {clamp,mix} from './encounter-pose-ik.ts'
import {kickClip,kickKeys} from './kick-keys.ts'

const {first,hit,release,last,width,fps}=kickClip
const frames=Float32Array.from({length:last-first+1},(_,i)=>first+i)
const values=Float32Array.from(kickKeys,x=>x/10000)
const take=new LinearInterpolant(frames,values,width,new Float32Array(width))
const [lead]=moves.kick
const chamber=19,chamberTick=(chamber-first)*60/fps
const peak=(hit-first)*width
export const kickSupport={planted:.418,returning:.65} as const

function sourceFrame(stage:EncounterStage,t:number,step:boolean){
  if(stage==='active')return mix(hit,release,t)
  if(stage==='recovery'){
    // A step-in leaves less time before the support foot has to come back.
    // Preserve the start of the recoil and gather faster as the heel drops.
    return mix(release,last,step?clamp(t/kickSupport.returning)**1.5:t)
  }
  if(step)return mix(first,hit,clamp((t-kickSupport.planted)/(1-kickSupport.planted)))
  // A standing kick can lift immediately. Play the chamber at source speed,
  // stretching just the extension to meet the existing 60 Hz contact tick.
  const age=t*lead
  return age<=chamberTick?first+age*fps/60:mix(chamber,hit,(age-chamberTick)/(lead-chamberTick))
}

// Ground and contact are two constraints on each side of the original arc.
// Preserve the residual lateral motion and toe pitch of the captured take.
// Read scalar values before returning as Three reuses the evaluation buffer.
export function kickTake(stage:EncounterStage,t:number,step:boolean){
  const v=take.evaluate(sourceFrame(stage,t,step))
  const ground=stage==='windup'?0:(last-first)*width
  const ratio=(i:number)=>clamp((v[i]-values[ground+i])/(values[peak+i]-values[ground+i]))
  const height=ratio(1),reach=ratio(2),knee=ratio(3)
  const offset=(i:number)=>v[i]-mix(values[ground+i],values[peak+i],reach)
  return {height,reach,knee,lateral:offset(0),pitch:offset(4)-.39*reach}
}
