import {travelAnimations,channels,count} from './travel-animations.ts'

// Measure each authored stride once, across both support and flight. Only
// offset and range are calibrated. The animation provides all timing.
function bounds(action:number,key:number){
 const track=travelAnimations[action].tracks.find(t=>t.name==='.landmarks')!
 let low=Infinity,high=-Infinity
 for(let i=1;i<=count;i++){
  const value=track.values[i*channels+key]
  low=Math.min(low,value);high=Math.max(high,value)
 }
 return {low,high,range:high-low}
}
function limits(action:number){
 const leg=(j:number)=>({ankle:bounds(action,j+7).low,flex:bounds(action,j+10).high,
  path:bounds(action,j+6)})
 return {hips:bounds(action,2),left:leg(9),right:leg(21)}
}
const jog=limits(2),sprint=limits(3)
const mix=(a:number,b:number,t:number)=>a+t*(b-a)

// Map the two differently sized performers' hip heights to the runner.
// Limits on leg extension, stance and kerbs are applied by the contact solver.
export function runningHips(landmarks:number[],drive:number,clearance=1){
 const low=mix(jog.hips.low,sprint.hips.low,drive)
 const range=mix(jog.hips.range,sprint.hips.range,drive)
 const load=Math.min(1,Math.max(0,clearance/mix(.115,.18,drive)))
 return .835+(.023+.052*load*load*(3-2*load))*(landmarks[2]-low)/range
}

export function runTarget(){return {lift:0,z:0,pitch:0}}
export function runningShoe(out:ReturnType<typeof runTarget>,pose:number[],j:number,drive:number,half:number,swing:number){
 const a=j===9?jog.left:jog.right,b=j===9?sprint.left:sprint.right
 const ankle=pose[j+7]-mix(a.ankle,b.ankle,drive)+.092
 const thigh=pose[j+9],knee=pose[j+10]
 const shin=thigh+knee
 // Heel recovery ends as the knee swings past the support leg. Amplifying
 // the recorded flexion through the entire swing used to bring the heel
 // up to the seat a second time and turn forward travel into high knees.
 const release=Math.min(1,Math.max(0,(swing-.28)/.25))
 const recovery=1-release*release*(3-2*release)
 // Use one sprint gain across the paired take. The later right knee peak
 // occurs on the forward pass and must not suppress its earlier heel lift.
 const flex=mix(a.flex,Math.min(sprint.left.flex,sprint.right.flex),drive)
 const folded=shin+knee*(mix(2.18,2.38,drive)/flex-1)*recovery
 const leg=.409
 // Retarget the captured ankle and the two-link leg independently. The
 // latter supplies additional heel recovery on our shorter shin. Reconcile
 // both measurements before offsetting from ankle to the rolling sole.
 const height=mix(ankle,runningHips(pose,drive)-leg*(Math.cos(thigh)+Math.cos(shin)),1/3)
  +leg*(Math.cos(shin)-Math.cos(folded))
 const path=mix(a.path.range,b.path.range,drive)
 const z=pose[j+6]*(2*half+.18)/path
 const pitch=Math.min(1.46,Math.max(-.385,pose[j+11]-.49))
 out.pitch=pitch
 out.lift=height-.092*Math.cos(pitch)
 out.z=z-.092*Math.sin(pitch)
 return out
}
