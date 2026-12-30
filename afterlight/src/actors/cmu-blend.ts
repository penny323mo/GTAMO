import {cmuTakes} from './cmu-takes.ts'
import {strideTakes} from './stride-takes.ts'

// Preserve forward travel per authored cycle at the same stick deflection.
// 09_07/09 use the established jog clock. Sprint distances are baked
// from the recorded 78_12/06 lower body, just like the reference mode.
const clock={
 ...cmuTakes,...strideTakes,
 CMUJogR1:cmuTakes.CMUJog1,CMUJogR2:cmuTakes.CMUJog2
}
const alternate={
 brisk:['CMUBriskR1','CMUBriskR2'],
 jog:['CMUJogR1','CMUJogR2'],
 sprint:['CMUSprintR1','CMUSprintR2'],
} as const
export type Gait=boolean|typeof alternate
export function gait(racing:boolean,variant:boolean):Gait{return variant?alternate:racing}

// These are contact-space coordinates. Match a real walking step before
// mixing it with the loaded foot of the jog and then the faster run.
const tracks=[['CMUWalk1','CMUJog1','CMURun1'],['CMUWalk2','CMUJog2','CMURun2']] as const
// CMUSprint1/2 come from a basketball session. In 78_06 the player is
// dribbling, so every second stride pushed one hand at the ground. R1/R2
// keep their timing and legs, with the upper body of a runner (104_37/48).
const fastRun=['CMUSprintR1','CMUSprintR2'] as const
const brisk=['CMUBrisk1','CMUBrisk2'] as const
const ease=(x:number)=>{const f=Math.max(0,Math.min(x,1));return f*f*(3-2*f)}
export const jog=.72
// Keep both walking takes below the flight threshold. The old speed
// curve remains available for the earlier modes and the turn envelope.
export function motionLevel(speed:number,walking=false){
 const start=walking?2.2:1.49
 return speed<=2.7?jog*ease((speed-start)/(2.7-start)):jog+(1-jog)*ease((speed-2.7)/(4.04-2.7))
}
export function briskWeight(speed:number){
 return ease((speed-1.49)/.54)
}
export function steps(second:boolean,level:number,walkSpeed?:number,racing:Gait=false){
 const index=second?1:0
 const [walk,baseJog,run]=tracks[index]
 const move=racing===alternate?alternate.jog[index]:baseJog
 const sprint=racing===alternate?alternate.sprint[index]:racing?fastRun[index]:run
 if(walkSpeed!==undefined&&level<=jog){
  const fast=(racing===alternate?alternate.brisk:brisk)[index]
  return level>0?{a:fast,b:move,mix:level/jog}:{a:walk,b:fast,mix:briskWeight(walkSpeed)}
 }
 return level<=jog?{a:walk,b:move,mix:level/jog}:{a:move,b:sprint,mix:(level-jog)/(1-jog)}
}
// End of the final loaded interval, in contact space. For 78_12 the
// feet settle on 15,52,93 and release on 32,69. The second clip is
// mirrored with strikes at 15,54,92 and toe-offs at 34,71.
export function sprintSupport(second:boolean,left:boolean,level:number){
 const measured=second?(left?19/39:17/38):(left?17/37:17/41)
 const weight=Math.max(0,(level-jog)/(1-jog))
 return .247+(.5*measured-.247)*weight
}
export function motionStride(second:boolean,level:number,scale:number,walkSpeed?:number,racing:Gait=false){
 const {a,b,mix}=steps(second,level,walkSpeed,racing)
 return (clock[a].metres*(1-mix)+clock[b].metres*mix)*scale
}
