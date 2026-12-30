import {pivotFraction,pivotSeconds} from './pivot-arc.ts'
import {AnchorMotion} from './anchor-motion.ts'
import {brakePath} from './anchor-keys.ts'
import type {StrideStop} from './stride-stop.ts'
import {rootSpeed} from './pace-keys.ts'

type Action=keyof typeof rootSpeed
const clamp=(x:number)=>Math.max(0,Math.min(1,x))
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const about=(clip?:Action)=>clip==='C16'||clip==='B15'
const corner=(clip?:Action)=>clip==='B9'||clip==='B12'||clip==='C11'||clip==='C14'
const stopping=(clip?:Action)=>clip==='B2'||clip==='C2'

// CMU 127_20, frames 102–214, one projected millimetre key every four
// frames. Difference the absolute path so even a partial final tick lands
// on the last key. At 5.4 m/s the entire 785 mm belongs to the capsule.
const brakeSeconds=(brakePath.length-1)*4/120
export const brakeExtent=brakePath[brakePath.length-1]*.001
function brakePosition(phase:number){
 const at=phase*(brakePath.length-1),i=Math.min(brakePath.length-2,Math.floor(at))
 return mix(brakePath[i],brakePath[i+1],at-i)*.001
}

// Keep the shape of the horizontal root travel. A small vertical bob must
// never add forward speed, and the recorded last few centimetres of sway
// must not make a stopped thumb coast forever.
function curve(id:Action,t:number){
 const values=rootSpeed[id]
 const at=clamp(t)*(values.length-1),i=Math.min(values.length-2,Math.floor(at))
 return mix(values[i],values[i+1],at-i)
}
function progress(id:Action,t:number){
 const a=curve(id,0),b=curve(id,1)
 return mix(clamp((curve(id,t)-a)/(b-a)),clamp(t),.38)
}

/** Root-motion speed envelope, not a second movement solver. The world sweep
 * gets the actual requested velocity exactly once. A corner transfers weight
 * to the new foot before accelerating out along the live stick direction. */
export class GroundTravel {
 anchor?:AnchorMotion
 strideStop?:StrideStop
 bodyBraking=false
 get canBodyBrake(){return this.target>3.7&&!this.clip&&!this.anchor}
 x=0
 z=0
 clip?:Action
 phase=0
 private elapsed=0
 private duration=0
 private startX=0
 private startZ=0
 private target=0
 private aimX=0
 private aimZ=0
 private blend=0
 private pivotX=0
 private pivotZ=0
 private pivotOrigin=0
 private pivotAngle=0
 get pivotYaw(){return this.anchor?.event?.yaw??(this.pivoting?this.pivotOrigin+this.pivotAngle*pivotFraction(this.phase):undefined)}
 get pivoting(){return this.anchor?.event?.clip==='B1'||!!(this.pivotX||this.pivotZ)}

 reset(){
   this.anchor?.cancel('reset')
   this.strideStop=undefined
   this.bodyBraking=false
   this.clip=undefined
   this.pivotX=this.pivotZ=0
   this.elapsed=this.phase=this.duration=this.target=this.blend=0
   this.x=this.z=0
 }
 private begin(id:Action,seconds:number,x:number,z:number){
   this.clip=id
   this.elapsed=this.phase=this.blend=0
   this.duration=seconds
   this.startX=x;this.startZ=z
 }
 brakeBody(x:number,z:number,dt:number){
   if(!this.bodyBraking){
     this.begin('C2',brakeSeconds,x,z)
     this.bodyBraking=true
     this.target=0
   }else if(this.phase===1){this.reset();return}
   const from=brakePosition(this.phase)
   this.elapsed+=dt
   this.phase=this.elapsed>=this.duration-1e-10?1:this.elapsed/this.duration
   const speed=(brakePosition(this.phase)-from)/(dt*5.4)
   this.x=this.startX*speed;this.z=this.startZ*speed
 }
 solve(x:number,z:number,dx:number,dz:number,dt:number,pivotFrom?:number,origin?:{x:number;z:number;yaw:number}){
   if(this.bodyBraking)this.reset()
   const v=Math.hypot(x,z),goal=Math.hypot(dx,dz)
   const wanted=goal>1e-5
   const ux=wanted?dx/goal:0,uz=wanted?dz/goal:0
   if(origin){
     const anchor=this.anchor??=new AnchorMotion(),prior=anchor.event
     const event=anchor.request(origin,x,z,dx,dz,dt)
     if(event){
       this.clip=event.clip;this.phase=event.phase
       this.x=event.requestX/dt;this.z=event.requestZ/dt
       this.aimX=ux;this.aimZ=uz;this.target=goal
       return
     }
     if(prior){this.clip=undefined;this.phase=0;this.target=prior.cancelled?0:goal}
   }else this.anchor=undefined
   // The 143_32 turn has two small support exchanges before push-off.
   // Keep every displacement on the normal swept path, including tick one.
   // Compare against the original ray so slow changes of mind can cancel too.
   if(this.pivoting&&(pivotFrom===undefined||ux*this.pivotX+uz*this.pivotZ<.94))this.reset()
   else if(pivotFrom!==undefined&&wanted&&v<.1&&!this.pivoting&&(!this.clip||stopping(this.clip))&&
       ux*Math.sin(pivotFrom)+uz*Math.cos(pivotFrom)<-.68){
     this.begin('B1',pivotSeconds,x,z)
     const delta=Math.atan2(ux,uz)-pivotFrom
     this.pivotOrigin=pivotFrom
     this.pivotAngle=Math.atan2(Math.sin(delta),Math.cos(delta))
     this.pivotX=ux;this.pivotZ=uz
   }
   if(this.pivoting){
     const t=this.elapsed+dt*.5,blend=clamp((t-.20)/(this.duration-.20))
     const load=Math.min(goal,mix(.14,.32,clamp(t/.20)))
     const speed=mix(load,goal,blend*blend*(3-2*blend))
     this.x=ux*speed;this.z=uz*speed
     this.aimX=ux;this.aimZ=uz;this.target=goal
     this.elapsed+=dt;this.phase=clamp(this.elapsed/this.duration)
     if(this.phase===1){
       this.clip=undefined
       this.pivotX=this.pivotZ=0
     }
     return
   }
   const same=ux*this.aimX+uz*this.aimZ
   const facing=v>.001?(ux*x+uz*z)/v:1
   const speed=v>2.85||goal>2.85
   const run=goal>2.85
   if(!wanted){
     if(v<.29&&!stopping(this.clip)){this.reset();return}
     if(!stopping(this.clip)){
       this.begin(speed?'C2':'B2',speed?.176:.118,x,z)
       this.target=0
     }
   }else{
     // A second cut can cancel the first. Retaining stale intent here creates
     // an involuntary turn even after a player has already corrected it.
     if(facing<.64&&v>.55&&(!this.clip||same<.74||stopping(this.clip))){
       const left=z*dx-x*dz>0
       if(facing<-.68)this.begin(speed?'C16':'B15',speed?.269:.226,x,z)
       else this.begin(speed?left?'C11':'C14':left?'B9':'B12',speed?.257:.225,x,z)
     }else if(stopping(this.clip)||!this.target||Math.abs(goal-this.target)>.84||v<.001&&!this.clip){
       if(v<.5)this.begin(run?'C1':'B1',run?.355:.235,x,z)
       else if(goal<v-.28)this.begin('C4',.208,x,z)
       else if(goal>v+.28)this.begin('C5',.218,x,z)
       else this.clip=undefined
     }
     this.aimX=ux;this.aimZ=uz
     this.target=goal
   }
   const id=this.clip
   if(!id){
     this.x=dx;this.z=dz
     return
   }
   const mid=clamp((this.elapsed+.5*dt)/this.duration)
   this.elapsed+=dt;this.phase=clamp(this.elapsed/this.duration)
   if(about(id)){
     // Brake into the planted leg and cross through zero. Normalizing a
     // near-zero interpolation of two opposite vectors would flip at speed.
     const half=mid<.5,lo=curve(id,.5)
     const ratio=clamp((curve(id,mid)-lo)/(curve(id,half?0:1)-lo))
     const amount=mix(ratio,Math.abs(2*mid-1),.32)
     this.x=(half?this.startX:dx)*amount
     this.z=(half?this.startZ:dz)*amount
   }else if(corner(id)){
     const h=mid*mid*(3-2*mid),a=Math.hypot(this.startX,this.startZ)
     const vx=mix(this.startX/a,ux,h),vz=mix(this.startZ/a,uz,h)
     const shape=clamp(curve(id,mid)/mix(curve(id,0),curve(id,1),h))
     const amount=mix(a,goal,h)*mix(1,shape,.82)/Math.max(.1,Math.hypot(vx,vz))
     this.x=vx*amount;this.z=vz*amount
   }else{
     this.blend=Math.max(this.blend,progress(id,mid))
     this.x=mix(this.startX,dx,this.blend)
     this.z=mix(this.startZ,dz,this.blend)
   }
   if(this.phase===1){
     this.clip=undefined
     if(!wanted){this.x=0;this.z=0}
   }
 }
}
