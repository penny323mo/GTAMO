import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
const mm=n=>Math.round(n*10000)/10
export function sample(speed,hz=120,height=baseHeight){
 const {root,rig}=actor(height)
 const action=speed>=3?'run':'walk'
 const joint=key=>rig.joints[key].getWorldPosition(new Vector3()).sub(root.position).divideScalar(root.scale.y)
 const trace={L:[],R:[]},hips=[]
 for(let i=0;i<hz*2;i++){
   const time=i/hz
   root.position.z=speed*time
   rig.pose({action,time,speed})
   if(i<hz*.5)continue
   hips.push(joint('pelvis').y)
   for(const side of ['L','R']){
     const s=side==='L'?1:-1
     const knee=joint('knee.'+side),ankle=joint('foot.'+side),thigh=joint('thigh.'+side)
     const x=ankle.x*s,medial=s*(knee.x-ankle.x)
     const {planted,phase}=rig.motion[side],frames=trace[side]
     const diff=frames.length<2?0:knee.clone().add(frames.at(-2).knee).addScaledVector(frames.at(-1).knee,-2).length()
     const bend=thigh.sub(knee).angleTo(knee.clone().sub(ankle))*180/Math.PI
     frames.push({knee,phase,x,medial,planted,diff,bend})
   }
 }
 const span=Math.max(...hips)-Math.min(...hips)
 const travel=hips.slice(1).reduce((sum,y,i)=>sum+Math.abs(y-hips[i]),0)
 const cycles=(hips.length-1)/hz*rig.motion.cadence
 const gait={action,speed,hz,height,span:mm(span),bounce:Math.round(travel/(4*span*cycles)*100)/100}
 for(const [side,frames] of Object.entries(trace)){
  const support=frames.filter(t=>t.planted)
  const peak=frames.reduce((a,b)=>a.diff>b.diff?a:b)
  gait[side]={count:support.length,medial:mm(Math.max(...support.map(t=>t.medial))),
   minX:mm(Math.min(...frames.map(t=>t.x))),maxX:mm(Math.max(...frames.map(t=>t.x))),
   secondDiff:mm(peak.diff),phase:+peak.phase.toFixed(3),bend:Math.round(Math.min(...frames.map(t=>t.bend)))}
 }
 rig.dispose()
 return gait
}
