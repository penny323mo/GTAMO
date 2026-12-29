import type {Motion} from './locomotion.ts'
import type {PersonState} from './person.ts'
import {pivotContacts} from './pivot-takes.ts'
import {pivotFrame,pivotSeconds} from '../sim/pivot-arc.ts'

const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
const sample=(frame:number)=>(frame-336)/2

// Follow the controller's heading and match the take to its actual phase.
// The controller also owns the choice of side for a precise half-turn.
export class PivotMotion {
 active=false
 mirror=false
 frame=pivotFrame(0)
 age=0
 private from=0
 private angle=0
 private handoff=false
 released=-Infinity
 settling=false
 recovering=false
 get progress(){return (this.frame-336)/164}
 get phase(){
  // Source heel strikes at 380 (L), 414 (R), 452 (L). Exit onto the
  // matching half of the ordinary distance clock, with the right leg free.
  const f=this.frame
  const step=f<380?(f-380)/76:f<414?(f-380)/68:f<452?.5+(f-414)/76:1+(f-452)/140
  return step+(this.mirror?.5:0)
 }
 support(side:'L'|'R'){
  const mask=pivotContacts[Math.round(sample(this.frame))]
  const left=(side==='L')!==this.mirror
  if(!left&&this.frame>=460)return false
  return !!(mask&(left?1:2))
 }
 reset(){this.active=this.handoff=this.recovering=this.settling=false;this.released=-Infinity}
 advance(m:Motion,state:PersonState,dt:number,dx:number,dz:number,turn:number){
  if(!dt||state.phase!==undefined){this.reset();return}
  const clip=state.groundTravel?.clip
  const sprint=state.groundTravel?.anchor?.event?.pivotSprint
  const free=!state.ready&&!state.reacting&&(state.action!=='run'||sprint)
  const swept=Math.hypot(dx,dz)>.00001
  const heading=Math.atan2(dx,dz)
  const marker=state.groundTravel?.pivoting
  if(!this.active&&marker===true&&free&&clip==='B1'&&m.standing&&m.speed<.1&&swept){
   const angle=wrap(heading-m.yaw)
   if(Math.cos(angle)<-.68){
    this.active=true;this.handoff=this.recovering=this.settling=false;this.released=-Infinity
    this.from=m.yaw
    // Walker has already chosen the side of an exact half-turn. Mirror
    // once, even when float error later moves atan2 across its branch cut.
    this.mirror=(Math.abs(angle)>Math.PI-.015&&turn?turn:angle)<0
    this.angle=(this.mirror?-1:1)*Math.abs(angle)
   }
  }
  if(this.active){
   this.age=(state.groundTravel?.phase??0)*pivotSeconds
   const redirected=swept&&Math.cos(heading-this.from-this.angle)<.94
   if(!free||marker===false||!state.groundTravel||clip&&clip!=='B1'||redirected||!swept||this.age>=pivotSeconds){
    if(this.age<pivotSeconds)this.released=m.time
    this.active=false
    this.handoff=true
   }else{
    this.frame=pivotFrame(state.groundTravel.phase)
    return turn
   }
  }
  this.recovering=state.time-this.released<.5
  this.settling=this.recovering&&
    (clip==='B2'||state.action==='idle'||state.speed<.1)
  // Never attenuate DuelTurns again after a turn has been interrupted.
  if(state.ready||state.reacting)this.handoff=false
  if(this.handoff&&clip==='C1')return turn
  if(this.handoff){
   const limit=(free&&clip==='B1'&&m.startTurn&&Math.cos(heading-this.from)<.5?16.3:10.2)*dt
   if(Math.abs(turn)>limit)return Math.sign(turn)*limit
   this.handoff=false
  }
 }
}
