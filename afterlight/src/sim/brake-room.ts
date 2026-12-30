import {FootClearance} from '../actors/foot-clearance.ts'
import type {Motion,GroundSample} from '../actors/locomotion.ts'
import type {Physics} from './physics.ts'

type Fleet=Parameters<FootClearance['at']>

// Use the same shoe envelope as poseWalker without moving its cached
// origin, changing its version or sharing the mutable contact planes.
export class BrakeRoom {
 private feet:FootClearance
 constructor(scene:Physics){this.feet=new FootClearance(scene)}
 clear(x:number,y:number,z:number,yaw:number,m:Motion,ground:GroundSample,
       fleet:Fleet[1],traffic:Fleet[2],curb:Fleet[3]){
   if(m.forward!==1||m.time<m.pivotUntil||Math.abs(m.turnRate)>.05)return false
   if(this.feet.at({x,y,z},fleet,traffic,curb))return false
   // KerbSteps adds rendered lips to the plain walkFloor sample.
   if(ground.step&&Math.abs(y)<.003){
     const size=m.scale.z,dx=Math.cos(yaw)*.12*size,dz=-Math.sin(yaw)*.12*size
     if(ground.step(x+dx,z+dz,yaw,size,0)>.003||ground.step(x-dx,z-dz,yaw,size,0)>.003)return false
   }
   return true
 }
}
