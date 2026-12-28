import {Quaternion,Vector3} from 'three'
import type {EncounterPose} from '../life/encounters-pose.ts'
import {clamp,mix,rotate,smooth,type Body,type Chain} from './encounter-pose-ik.ts'
import {punchClips,punchKeys} from './punch-keys.ts'

// The clip owns the path. Preserve the simulation's ticks and the reachable
// world-space impact by measuring the sweep relative to its guard-hit chord.
const width=18,unit=.0001
export class PunchTake{
  private pivot=new Vector3()
  private roll=new Quaternion()
  private values:readonly number[]
  constructor(landmarks:readonly number[]){this.values=landmarks}
  private index=0
  private reach=0
  private fade=1
  ready=0
  sample(p:EncounterPose,i:number){
    const t=p.stagePhase
    this.index=i
    const source=punchKeys[i],{hit}=punchClips[i]
    const recover=p.stage==='recovery'
    this.reach=clamp((this.values[2]-source[2]*unit)/((source[hit*width+2]-source[2])*unit))
    // The low hook ends in a deep lunge. Recover to the common boxing
    // stance instead of looping its last, fully extended frame.
    this.fade=recover&&i===2?1-smooth(.04,.72,t):1
    this.reach*=this.fade
    this.ready=recover?smooth(.4,.92,t):0
    return this
  }
  extension(base:number){return mix(base,this.reach,this.index===2?.145:.43)}
  support(rear:Chain,speed:number,step:number){
    // Take the pressure curve from the captured rear ankle, but keep
    // the existing step on the other foot. The sole rolls from the ball
    // to the toe over the measured contact patch of the lead's trainers.
    if(this.index===0||speed>.18||Math.abs(rear.point.y-.0883712)>.004)return
    const pressure=clamp((this.values[16]-.096)/.073)*this.fade
    const pitch=.287*pressure*(1-smooth(.025,.18,speed))*(1-smooth(0,.03,step))
    if(pitch<=0)return
    const toe=.113+.145*pitch
    rear.point.add(this.pivot.set(0,-.0883712,toe).applyQuaternion(rear.rotation))
    rear.rotation.multiply(this.roll.setFromAxisAngle(this.pivot.set(1,0,0),pitch))
    rear.point.sub(this.pivot.set(0,-.0883712,toe).applyQuaternion(rear.rotation))
  }
  torso(actor:Body,anchor:number){
    const v=this.values,j=actor.joints,hips=j.pelvis!
    if(this.index===2){
      const w=this.reach,f=this.fade,bend=(v[15]-.151)*f-.858*w
      const load=(v[13]+.192)*f-1.053*w
      hips.position.x-=anchor*.76*(v[9]*f-.018*w)
      hips.position.y+=anchor*.145*((v[10]-.798)*f+.349*w)
      hips.position.z+=anchor*.071*(v[11]*f-.22*w)
      rotate(hips,0,.108*anchor*(v[12]*f+.1*w),0)
      rotate(j.chest!,.093*bend,.083*load,-.12*(v[14]*f+.216*w))
      rotate(j.head!,-.071*bend,-.092*load,.095*(v[14]*f+.216*w))
      return
    }
    if(this.index===1){
      // Let the rear heel drive the weight onto the front support without
      // taking the player's shoes off their captured ground contacts.
      const push=v[16]-.096,swing=v[17]+.26
      const coil=v[13]+.188-1.054*this.reach
      hips.position.x-=anchor*.42*swing
      hips.position.y+=anchor*(.38*(v[10]-.876)+.056*push)
      hips.position.z+=anchor*.18*push
      rotate(hips,0,-.41*anchor*(v[12]-.22*this.reach),0)
      rotate(j.chest!,.52*(v[15]-.04),-.45*coil,.52*v[14])
      rotate(j.head!,-.45*(v[15]-.04),.34*coil,-.42*v[14])
      return
    }
    hips.position.z+=anchor*(v[11]-.012*this.reach)
    hips.position.x+=anchor*(.23*(v[9]-.01*this.reach))
    const coil=v[13]-.188-.745*this.reach
    rotate(hips,0,(v[12]-.156*this.reach)*anchor*.56,0)
    rotate(j.chest!,v[15]-.04,.54*coil,-.52*v[14])
    rotate(j.head!,0,-.41*coil,.37*v[14])
  }
  fist(point:Vector3){
    const v=this.values,w=this.reach
    if(this.index===2){
      // Uppercut-size vertical travel in the source is not appropriate
      // for this target. Arc outside the guard and drive to the waist.
      const outside=clamp((v[0]+v[9]*4+v[3]*.28)*.35,0,.18)*(1-w)*this.fade
      point.x-=outside
      point.y+=clamp(v[1]-1.32+.69*w,-.32,.26)*.185*this.fade+.092*this.ready
      point.z+=this.ready*.026
      return 6.1*outside+2.28*w
    }
    if(this.index===1){
      point.x+=clamp(.49*(v[0]-mix(.178,-.102,w)),-.104,.127)
      point.y+=.84*(v[1]-mix(1.427,1.389,w))
      return 2.7*smooth(1.155,1.398,v[4])
    }
    point.x-=.76*(v[0]-mix(.108,.174,w))
    point.y+=v[1]-mix(1.418,1.421,w)
    point.z+=this.ready*.026
    const lift=smooth(.21,.47,v[5])
    return lift*3.1
  }
  guard(point:Vector3){
    const v=this.values
    if(this.index===2){
      point.y+=.065*clamp(v[7]-1.23,-.44,.33)*this.fade
      point.x+=.063*clamp(v[6]-.1,-.38,.17)*this.fade
      point.z+=.095*(v[8]-.14)*this.fade
      return
    }
    if(this.index===1){
      point.y+=.88*(v[7]-1.427)
      point.x-=.34*(v[6]-.27)
      point.z+=.43*(v[8]-.24)
      return
    }
    point.y+=.34*(v[7]-1.409)
    point.x+=.32*(v[6]-.33)
    point.z+=.19*(v[8]-.06)
  }
}
