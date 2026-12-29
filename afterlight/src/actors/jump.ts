import {Euler,Quaternion,Vector3,type Bone,type Object3D} from 'three'
import {jumpClips,jumpKeys} from './jump-keys.ts'
import {resetMotion,solveLeg,stride,type MotionInput} from './locomotion.ts'

type Rig=Parameters<typeof stride>[0]&{joints:Record<string,Bone>}
type Grounded='walk'|'run'|'idle'
const names=['pelvis','spine','chest','head','shoulder.L','elbow.L','hand.L',
  'shoulder.R','elbow.R','hand.R','thigh.L','knee.L','foot.L','thigh.R','knee.R','foot.R']
const clamp=(x:number)=>Math.max(0,Math.min(1,x))
function smooth(x:number){const u=clamp(x);return u*u*(3-2*u)}
const sprint=(speed:number)=>smooth((speed-2.2)/3.2)
const unit=1/20000,row=67
const axes=new Euler()
const q=new Quaternion(),end=new Quaternion(),hip=new Vector3(),up=new Vector3(0,1,0)
class Pose {
  angles=names.map(()=>new Quaternion())
  position=new Vector3()
  sample(clip:number,frame:number,hipOnly=false){
    const source=jumpKeys[clip],keys=jumpClips[clip].frames
    let i=0
    while(i+2<keys.length&&frame>keys[i+1])i++
    const mix=clamp((frame-keys[i])/(keys[i+1]-keys[i])),a=i*row,b=a+row
    this.position.fromArray(source,a).lerp(hip.fromArray(source,b),mix).multiplyScalar(unit)
    if(hipOnly)return
    for(let j=0;j<names.length;j++){
      const k=j*4+3
      this.angles[j].fromArray(source,a+k).normalize().slerp(end.fromArray(source,b+k).normalize(),mix)
    }
  }
  turn(i:number,weight:number,x:number,y=0,z=0){
    this.angles[i].premultiply(q.setFromEuler(axes.set(x*weight,y*weight,z*weight,'YXZ')))
  }
  copy(rig:Rig){
    this.position.copy(rig.pelvis.position)
    for(let i=0;i<names.length;i++)this.angles[i].copy(rig.joints[names[i]].quaternion)
    if(rig.motion.slide){
      q.setFromAxisAngle(up,-rig.motion.slide)
      this.position.applyQuaternion(q);this.angles[0].premultiply(q)
    }
  }
}

// Fold the elbows as the leading foot comes under the body. The source
// is a long fall and its downward gaze is too steep for a street-height leap.
function settleUpper(p:Pose,key:number){
  const free=1-smooth((key-2)/11)
  p.turn(1,free,-.058)
  const absorb=smooth((key-2)/3)*(1-smooth((key-5)/5))
  p.turn(3,1,(-.292+.12*absorb)*(1-smooth((key-18)/17)))
  p.turn(4,free,.17,0,-.026)
  p.turn(5,free,-.68)
  p.turn(7,free,.18,0,.369)
  p.turn(8,free,-.62)
}
const ready=new Pose()
ready.sample(2,2)
settleUpper(ready,2)

// One envelope per active jumper. Snapshot the actual push-off pose, including
// an interrupted running step. The simulation owns translation and yaw.
export class JumpLayer {
  // A street leap and the following grounded stride share one B18 clock.
  // The physical contact fixes key 90, peak absorption is key 95.
  frame=71
  capture=0
  free=0
  load=0
  contactY=NaN
  fold=0
  relaunch=0
  private repeating=false
  private sprintWeight=0
  private compression=0
  private prior=new Pose()
  private clip=new Pose()
  private time=-Infinity
  private phase=-1
  private contact=NaN
  get recovering(){return Number.isFinite(this.contact)}
  private arrival?:Grounded
  private speed=0
  private approach=0
  private plane?:number|null
  private bend=0
  private requested=0
  private brace?:{pose:Pose,start:number,duration:number}
  landingDrop(recorded:number){
    return recorded+(this.compression-recorded)*this.sprintWeight
  }
  air(rig:Rig,state:MotionInput,scale:Vector3,root:Object3D,phase:number){
    const elapsed=state.time-this.time
    const speed=Math.abs(state.speed)
    const seek=elapsed===0&&(phase!==this.phase||speed!==this.requested)
    const fresh=elapsed<0||elapsed>.22||phase<this.phase||Number.isFinite(this.contact)||seek
    if(fresh){
      this.brace=undefined
      this.contactY=NaN
      this.speed=speed
      this.arrival=undefined
      this.approach=0;this.bend=0;this.plane=undefined
      const age=state.time-rig.motion.time
      this.repeating=this.recovering&&age>0&&age<.22
      if(age>0&&age<.22)this.prior.copy(rig)
      else{
        this.prior.position.set(0,.93,0)
        for(const q of this.prior.angles)q.identity()
      }
    }
    // A collision stops the controller immediately. Slow the already
    // airborne limbs independently so that the heel cannot teleport.
    if(elapsed>0)this.speed+=Math.max(-11*elapsed,Math.min(11*elapsed,speed-this.speed))
    this.requested=speed
    // A low ceiling zeroes vertical velocity in one tick. Continue
    // from the pose actually seen rather than skipping to full tuck.
    const gap=fresh?state.time-rig.motion.time:elapsed
    if(!this.brace&&phase>=.5&&phase-(fresh?0:this.phase)>1.6*gap+.04&&gap>0&&gap<.22){
      const {x,y,z}=root.position,floor=state.ground?.(x,z)
      if(floor!=null&&y>floor){
        const pose=new Pose()
        pose.copy(rig)
        this.brace={pose,start:state.time-gap,duration:Math.max(.085,.89*Math.sqrt((y-floor)*2/15.8))}
      }
    }
    this.time=state.time;this.phase=phase;this.contact=NaN
    if(this.brace)phase=1
    const p=this.clip
    // One short leap has less hang time than a looping fall. Keep the
    // rising, tucked and unfurling beats, then take a pass through the air.
    if(phase<.68){
      const key=phase<.3?phase*20:phase<.5?6+40*(phase-.3):14+23*(phase-.5)/.18
      p.sample(0,key)
    }else p.sample(1,75*(phase-.68)/.21)
    const rise=smooth(phase/.195),reach=smooth((phase-.76)/.205)
    this.relaunch=this.repeating?1-rise:0
    // Estimate time to contact once the descent starts. Cache one support
    // height for the arc. If the tile is absent, the velocity clock still
    // predicts a level landing. A clip preview has no terrain or foot target.
    if(phase>.5&&state.ground){
      const {x,y,z}=root.position
      if(this.plane===undefined)this.plane=state.ground(x,z)??null
      const down=(phase-.5)*11.4,drop=Math.max(0,y-(this.plane??y))
      const eta=this.plane===null?(1-phase)*11.4/15.8:2*drop/(Math.sqrt(down*down+31.6*drop)+down)
      this.approach=Math.max(this.approach,smooth((.307-eta)/.282))
    }
    if(phase>.76){
      // Aim at the same lead foot used by the next fixed step. Predict a
      // local pose, never probing the ground beneath a floating body.
      rig.pelvis.position.set(0,.93,0)
      const speed=this.speed
      // Commit to a touchdown before lowering the lead shoe. Retain
      // that gait for the first contact so crossing 3 m/s mid-descent
      // cannot replace a folded ankle with a straight leg in one tick.
      const next=this.arrival??=speed>3?'run':speed>.1?'walk':'idle'
      stride(rig,{time:state.time,speed:Math.max(.1,speed),phase:0,lockFeet:false},next,root,scale)
      // Pre-flex without pulling the incoming shoe off its foot target.
      this.bend=this.approach*(.049-.024*clamp(speed/5.4)+.018*sprint(speed))
      if(this.bend){
        rig.pelvis.position.y-=this.bend
        for(const leg of rig.limbs)solveLeg(leg,rig.pelvis,leg.s>0?rig.motion.L:rig.motion.R)
      }
      this.prior.copy(rig)
    }
    if(this.approach){
      for(let i=1;i<10;i++)p.angles[i].slerp(ready.angles[i],this.approach)
    }else{
      const release=smooth((phase-.86)/.115)
      if(release)for(let i=1;i<10;i++)p.angles[i].slerp(q.fromArray(jumpKeys[2],3+i*4).normalize(),release)
    }
    // A running leap has a leading knee and a trailing heel. Rotate the
    // recorded chains together. The source bend, wrist and ankle timing
    // stay intact and all additional reach is gone before the next step.
    // Establish the contralateral arm and knee during push-off, including
    // a short run-up. A top-speed-only drive was barely visible until apex.
    this.frame=71+19*phase
    this.capture=state.ground&&!this.brace?smooth(this.speed/1.5)*smooth((phase-.23)/.34):0
    this.free=this.capture*(1-smooth((phase-.67)/.25))
    this.load=this.fold=0
    const momentum=smooth(this.speed/2.2)
    const drive=momentum*smooth(phase/.175)*(1-smooth((phase-.6)/.34))
    if(drive){
      p.turn(1,drive,.18,.095)
      p.turn(3,drive,-.13)
      p.turn(4,drive,.44,.42,-.16)
      p.turn(5,drive,-.6)
      p.turn(7,drive,-.32,.54,.18)
      p.turn(8,drive,-.52)
      p.turn(10,drive,-.72);p.turn(12,drive,.72)
      p.turn(13,drive,.74);p.turn(15,drive,-.74)
      const split=drive*smooth((phase-.135)/.16)*(1-smooth((phase-.32)/.2))
      p.turn(10,split,-.18);p.turn(13,split,.12)
    }
    // The courier's longer fingers sweep across the waistband as the
    // leading arm leaves the back swing. Arc the shoulder past the pocket
    // before reaching overhead, keeping the recorded elbow and wrist.
    if(phase<.33){
      const arc=smooth(phase/.14)*(1-smooth((phase-.18)/.15))
      p.turn(7,arc,-.125-.25*drive,0,-.115-.29*drive)
      p.turn(4,arc*drive,.23,0,.11)
    }
    const previous=this.prior
    const legs=rise*(1-reach)
    rig.pelvis.position.copy(previous.position).lerp(p.position,legs)
    for(let i=0;i<names.length;i++){
      const weight=i===0||i>=10?legs:rise
      rig.joints[names[i]].quaternion.slerpQuaternions(previous.angles[i],p.angles[i],weight)
    }
    // A closed sprint fist opens as soon as the jump starts. Allow the
    // fingertips room at the hip even before the first complete air key.
    if(phase<.195){
      const open=.052*smooth(this.speed/5.4)*smooth(phase/.02)*(1-rise)
      rig.joints['shoulder.R'].quaternion.premultiply(q.setFromEuler(axes.set(0,0,-open)))
    }
    if(this.brace){
      const {start,duration,pose}=this.brace
      const weight=1-smooth((state.time-start)/duration)
      rig.pelvis.position.lerp(pose.position,weight)
      for(let i=0;i<names.length;i++)rig.joints[names[i]].quaternion.slerp(pose.angles[i],weight)
    }
    if(rig.motion.slide){
      q.setFromAxisAngle(up,rig.motion.slide)
      rig.pelvis.position.applyQuaternion(q);rig.pelvis.quaternion.premultiply(q)
    }
    for(const leg of rig.limbs)leg.grip.quaternion.identity()
    resetMotion(rig.motion)
  }
  land(rig:Rig,state:MotionInput,action:Grounded,root:Object3D,scale:Vector3){
    const dt=state.time-this.time
    if(dt<0||dt>.22||state.phase!==undefined||this.phase<.45)return false
    const first=!Number.isFinite(this.contact)
    this.relaunch=0
    if(first)this.contact=state.time
    // Use the touchdown speed for the whole recovery, even if input is
    // released half-way through. Scrubbing backwards would repeat the dip.
    const speed=clamp(this.speed/5.4)
    const t=state.time-this.contact
    const duration=.66-.247*speed,load=.162-.056*speed
    if(t>=duration)return false
    this.time=state.time
    const lead=first?this.arrival??action:action
    stride(rig,first&&lead!=='idle'?{...state,phase:0,lockFeet:true,speed:Math.max(.1,this.speed)}:state,lead,root,scale)
    // Keep key 5 at maximum compression. Its steep first two frames
    // acquire weight over the bend rather than snapping as the heel lands.
    const key=t<load?5*(t/load)**1.48:5+(t-load)*32/(duration-load)
    const p=this.clip
    p.sample(2,key,this.approach>0)
    const weight=1-smooth((t-load*.79)/(duration-load*.79))
    // A kerb drop and a full jump do not carry the same closing speed.
    // Use the final airborne phase, retained through the entire recovery.
    const impact=.15+.85*smooth(((this.phase-.5)*11.4-1.35)/3.75)
    const sink=clamp((.96-p.position.y)/.52)*weight*impact
    const compress=.20
    this.frame=t<compress?90+5*(t/compress)**1.08:95+14*(t-compress)/(duration-compress)
    this.capture=state.ground&&!this.brace?smooth(this.speed/1.5)*impact*(1-smooth((t/duration-.51)/.49)):0
    this.free=0
    this.load=this.capture
    // A sprinter releases the first tread before B18's walking low point.
    // Let the landing leg yield immediately. The shoulders follow the load
    // and unwind into the next stride without speeding up the arm capture.
    this.sprintWeight=sprint(this.speed)
    const absorb=clamp(t/.105)
    this.compression=.185*(1-(1-absorb)**1.55)*(1-smooth((t-.105)/.21))
    this.fold=.175*this.load*this.sprintWeight*smooth(t/.119)*(1-smooth((t-.119)/.17))
    if(this.approach){
      const arms=key+2*(1-smooth(key/8))
      p.sample(2,arms)
      settleUpper(p,arms)
    }
    // Land on the physical support patch. A sprint absorbs some of
    // the drop in its next stride instead of both planted knees.
    rig.pelvis.position.y-=sink*(.17-.078*speed)+this.bend*(1-smooth(t/load))
    for(let i=1;i<10;i++){
      const scale=i<=3?1-sink*.33:1
      rig.joints[names[i]].quaternion.slerp(p.angles[i],weight*scale)
    }
    for(const leg of rig.limbs)solveLeg(leg,rig.pelvis,leg.s>0?rig.motion.L:rig.motion.R)
    return true
  }
}
