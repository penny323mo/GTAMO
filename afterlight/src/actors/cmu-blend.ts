import {cmuTakes} from './cmu-takes.ts'

// These are contact-space coordinates. Match a real walking step before
// mixing it with the loaded foot of the jog and then the faster run.
const tracks=[['CMUWalk1','CMUJog1','CMURun1'],['CMUWalk2','CMUJog2','CMURun2']] as const
const ease=(x:number)=>{const f=Math.max(0,Math.min(x,1));return f*f*(3-2*f)}
export const jog=.72
export function motionLevel(speed:number){
 return speed<=2.7?jog*ease((speed-1.49)/(2.7-1.49)):jog+(1-jog)*ease((speed-2.7)/(4.04-2.7))
}
export function steps(second:boolean,level:number){
 const [walk,move,sprint]=tracks[second?1:0]
 return level<=jog?{a:walk,b:move,mix:level/jog}:{a:move,b:sprint,mix:(level-jog)/(1-jog)}
}
export function motionStride(second:boolean,level:number,scale:number){
 const {a,b,mix}=steps(second,level)
 return (cmuTakes[a].metres*(1-mix)+cmuTakes[b].metres*mix)*scale
}
