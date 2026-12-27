import { Euler, Quaternion, Vector3, type Bone, type Object3D } from 'three'

export type GroundSample=((x:number,z:number)=>number|undefined|null)&{
  step?:(x:number,z:number,yaw:number,size:number,stance:number)=>number
}
export type MotionInput={
  time:number;speed:number;phase?:number
  /** Absolute, continuous ground height in metres. Undefined excludes a missing tile. */
  ground?:GroundSample
  /** Signed radians per second, positive towards local +X. Otherwise inferred from the root. */
  turnRate?:number
  /** Explicit phase is normally a seek. Override to sample a moving root at a supplied phase. */
  lockFeet?:boolean
}

const TAU=2*Math.PI
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n))
const cycle=(p:number)=>p-Math.floor(p)
const wrap=(angle:number)=>Math.atan2(Math.sin(angle),Math.cos(angle))
const smooth=(t:number)=>t*t*(3-2*t)
const one=new Vector3(1,1,1)
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const approach=(a:number,b:number,step:number)=>a+clamp(b-a,-step,step)

function foot(){
  return {
    onStep:false,planted:false,phase:0,locked:false,stance:0,earlyRelease:1,
    sole:new Vector3(),ankle:new Vector3(),normal:new Vector3(0,1,0),
    orientation:new Quaternion(),anchor:new Vector3(),
    anchorYaw:0,releaseX:0,releaseZ:0,releaseYaw:0,toe:0,
    previous:new Vector3(),previousLift:0,previousPitch:0,previousYaw:0,pitch:0,heading:0,
    start:new Vector3(),startPitch:0,startYaw:0,settleAt:0
  }
}
export function newMotion(){
  return {
    L:foot(),R:foot(),time:NaN,phase:0,turnRate:0,cadence:0,stepLength:0,bank:0,
    speed:0,root:new Vector3(),scale:new Vector3(1,1,1),yaw:0,running:false,moving:false,
    activity:0,runMix:0,yawOffset:0,stopTime:0,elapsed:0,standing:false,pelvisHeight:.922
  }
}
export type Motion=ReturnType<typeof newMotion>
type Foot=Motion['L']
type Limb={
  s:number; thigh:Bone;knee:Bone;foot:Bone;shoulder:Bone;elbow:Bone;hand:Bone;grip:Bone
}
type MotionRig={
  motion:Motion;pelvis:Bone;spine:Bone;chest:Bone;head:Bone;limbs:Limb[]
}

export function resetMotion(m:Motion){
  m.time=NaN;m.moving=m.running=m.standing=false;m.speed=m.turnRate=m.bank=0
  m.activity=m.runMix=m.yawOffset=m.elapsed=0
  for(const f of [m.L,m.R]){
    f.onStep=f.locked=f.planted=false;f.earlyRelease=1
    f.releaseX=f.releaseZ=f.releaseYaw=0
  }
}

/** Full left-to-left cycles per second. Both cadence and stance set travelled distance. */
export function gaitCadence(action:'walk'|'run',speed:number){
  const v=Math.abs(speed)
  return action==='run'?clamp(1.32+.081*v,1.39,1.95):clamp(.591+.407*v,.74,1.52)
}
function hermite(t:number,a:number,b:number,m:number,n:number) {
  return a+t*(m+t*(3*(b-a)-2*m-n+t*(2*(a-b)+m+n)))
}
// Hermite tangents carry the ankle through intermediate keys. Only real
// reversals have zero slope. Clamping each key produced a visible double kick.
function arc(t:number,a:number,b:number,c:number,d:number) {
  const rise=b/.36,down=(d-b)/.52,land=d>0?-c/.33:0
  if(t<.16)return hermite(t/.16,0,a,0,rise*.16)
  if(t<.36)return hermite((t-.16)/.20,a,b,rise*.20,0)
  if(t<.67)return hermite((t-.36)/.31,b,c,0,down*.31)
  if(t<.88)return hermite((t-.67)/.21,c,d,down*.21,land*.21)
  return hermite((t-.88)/.12,d,0,land*.12,0)
}
function recover(t:number,half:number,velocity:number,run:number){
  // Tangents are metres per unit of swing. Scale the overrun with that
  // tangent so that a fast shoe cannot reverse twice before touchdown.
  const behind=half+velocity*mix(.051,.083,run),ahead=half+velocity*mix(.042,.040,run)
  if(t<.19)return hermite(t/.19,-half,-behind,-velocity*.19,0)
  if(t<.861)return hermite((t-.19)/.671,-behind,ahead,0,0)
  return hermite((t-.861)/.139,ahead,half,0,-velocity*.139)
}
function positivePart(value:number,width:number){
  if(value<=-width)return 0
  if(value>=width)return value
  return (value+width)**2/(4*width)
}
const frame=new Euler(),up=new Vector3(0,1,0)
const base=new Vector3(),direction=new Vector3(),knee=new Vector3(),pole=new Vector3()
const local=new Quaternion(),parent=new Quaternion(),rest=new Vector3(),axis=new Vector3()

/** The pole points towards the knee. The ankle is independently aligned to the ground. */
function solveLeg(leg:Limb,hips:Bone,target:Foot) {
  base.copy(leg.thigh.position).applyQuaternion(hips.quaternion).add(hips.position)
  const a=leg.knee.position.length(),b=leg.foot.position.length()
  const d=clamp(direction.subVectors(target.ankle,base).length(),Math.abs(a-b)+.001,a+b-.0001)
  direction.normalize()
  const along=(a*a+d*d-b*b)/(2*d)
  pole.set(leg.s*.01,0,1)
  pole.addScaledVector(direction,-pole.dot(direction)).normalize()
  knee.copy(base).addScaledVector(direction,along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)))
  local.copy(hips.quaternion).invert()
  leg.thigh.quaternion.setFromUnitVectors(rest.copy(leg.knee.position).normalize(),
    axis.subVectors(knee,base).applyQuaternion(local).normalize())
  parent.copy(hips.quaternion).multiply(leg.thigh.quaternion)
  local.copy(parent).invert()
  leg.knee.quaternion.setFromUnitVectors(rest.copy(leg.foot.position).normalize(),
    axis.subVectors(target.ankle,knee).applyQuaternion(local).normalize())
  leg.foot.quaternion.copy(parent).multiply(leg.knee.quaternion).invert().multiply(target.orientation)
}

// Keep the last world footprint independently of any heading correction on the
// visible pelvis. This also gives a stable starting point for a short gathering step.
function previousFoot(f:Foot,m:Motion,scale:Vector3,startingStop:boolean) {
  const u=Math.sin(m.yaw),v=Math.cos(m.yaw)
  const dx=f.previous.x-m.root.x,dz=f.previous.z-m.root.z
  f.previous.set((dx*v-dz*u)/scale.x,(f.previous.y-m.root.y)/scale.y,(dx*u+dz*v)/scale.z)
  f.previousYaw=wrap(f.previousYaw-m.yaw)
  if(startingStop){
    // previous.y is relative to the new root, including any road grade.
    // Only the shoe's clearance belongs in the gathering arc.
    f.start.copy(f.previous)
    f.start.y=f.previousLift
    f.startPitch=f.previousPitch
    f.startYaw=f.previousYaw
    f.settleAt=f.planted?.055:0
  }
}
function target(f:Foot,side:number,m:Motion,state:MotionInput,scale:Vector3,lock:boolean) {
  const run=m.runMix,p=cycle(m.phase+(side>0?0:.5)),s=m.speed
  const strength=clamp(s/mix(1.3,3,run),.07,1)
  const stride=s/(m.cadence*scale.z)
  // Ground contact shortens as the runner accelerates into a sustained sprint.
  const support=.871-.135*smooth(clamp((s-4.8)/.6,0,1))*run
  const walkContact=.56-.036*smooth(clamp((s-1.35)/.75,0,1))
  const duration=Math.min(mix(walkContact,.313,run),support/Math.max(.001,stride))
  const half=stride*duration*.5
  const wasDown=f.planted
  if(p<f.phase || m.standing || !lock)f.earlyRelease=1
  // When entering a sharp turn the first contact was planned before its
  // curvature was known. Release that shoe before the ankle reaches its yaw
  // limit. A clamped ankle yaw would pin the centre while scraping the toe.
  const pivot=wasDown && f.locked && lock && p<duration && p>=f.phase && !m.standing &&
    (Math.abs(wrap(f.anchorYaw-m.yaw))>.85 || Math.hypot(f.previous.z,f.previous.x-side*.11)>.538)
  if(pivot)f.earlyRelease=f.phase
  const stance=Math.min(duration,f.earlyRelease)
  const t=Math.max(0,(p-stance)/(1-stance))
  f.planted=p<stance
  f.phase=p
  f.stance=stance
  let pitch=arc(t,mix(.296,.822,run),mix(.369,1.021,run),mix(.045,.138,run),mix(-.19,-.264,run))*strength
  let lift=arc(t,mix(.065,.155,run),mix(.101,.348,run),mix(.082,.184,run),mix(.029,.061,run))*strength
  if(t>0){
    // Roll the back foot off the forefoot and the approaching shoe onto
    // its heel. Both rolls meet a stationary full sole at support.
    const push=t*(1-t)**19*mix(.079,.12,run)
    const land=(1-t)*t**19*mix(.09,.64,run)
    lift+=(push+land)*strength
    pitch+=(push*4.6-land*4.1)*strength
  }
  const lateral=mix(.113,.107,run)+Math.sin(t*Math.PI)**2*mix(.003,.006,run)
  // Aim at the midpoint of the next support arc. Using a straight tangent on a
  // hairpin places the inside shoe across the outside leg halfway through stance.
  const horizon=(duration*.5-(p<stance?p:0))/m.cadence
  const ahead=clamp(m.turnRate*horizon,-.84,.84)
  const anticipation=p<stance?1:smooth(clamp((t-.425)/.575,0,1))
  const lane=side*lateral
  const radius=Math.abs(m.turnRate)>.001?s/m.turnRate:0
  const biasX=radius?(radius/scale.x-lane)*(1-Math.cos(ahead)):0
  const biasZ=radius?(radius-lane*scale.x)*Math.sin(ahead)/scale.z-s*horizon/scale.z:0
  const rawX=lane+biasX*anticipation
  const rawZ=(p<stance?half-stride*p:recover(t,half,stride*(1-stance),run))+biasZ*anticipation
  let x=rawX,z=rawZ,heading=side*.064+ahead*anticipation
  const u=Math.sin(m.yaw),v=Math.cos(m.yaw)
  if(!lock){f.locked=false;f.releaseX=f.releaseZ=f.releaseYaw=0}
  if(m.standing){
    const gather=clamp((m.time-m.stopTime-f.settleAt)/.156,0,1)
    const k=smooth(gather)
    x=mix(f.start.x,side*.108,k);z=mix(f.start.z,side*.064,k)
    pitch=mix(f.startPitch,0,k);heading=mix(f.startYaw,side*.073,k)
    const distance=Math.hypot(f.start.x-side*.108,f.start.z-side*.064)
    lift=Math.max(0,f.start.y*(1-k))+Math.min(.056,distance*.33)*Math.sin(gather*Math.PI)
    f.planted=gather>=1
    f.locked=f.planted
    f.anchor.set(m.root.x+v*x*scale.x+u*z*scale.z,m.root.y,m.root.z-u*x*scale.x+v*z*scale.z)
    f.anchorYaw=m.yaw+heading
    f.releaseX=f.releaseZ=f.releaseYaw=0
  }else if(f.planted) {
    if(!f.locked || !wasDown) {
      f.anchor.set(m.root.x+v*x*scale.x+u*z*scale.z,m.root.y,m.root.z-u*x*scale.x+v*z*scale.z)
      f.anchorYaw=m.yaw+heading
      f.locked=lock
    }else {
      const dx=f.anchor.x-m.root.x,dz=f.anchor.z-m.root.z
      x=(dx*v-dz*u)/scale.x
      z=(dx*u+dz*v)/scale.z
      heading=wrap(f.anchorYaw-m.yaw)
    }
    f.releaseX=x-lane;f.releaseZ=z-(half-stride*p);f.releaseYaw=heading-side*.064
  }else{
    f.locked=false
    if(pivot){
      f.releaseX=f.previous.x-rawX;f.releaseZ=f.previous.z-rawZ
      f.releaseYaw=wrap(f.previousYaw-heading)
    }
    const fade=1-smooth(clamp(t/.38,0,1))
    x+=f.releaseX*fade;z+=f.releaseZ*fade;heading+=f.releaseYaw*fade
  }
  // Speed changes can shorten the recovery window. Keep the shoe moving
  // continuously into the next plant, without declaring a lock before arrival.
  if(m.elapsed>0 && !m.standing && !(wasDown && f.locked)){
    const dx=x-f.previous.x,dz=z-f.previous.z,distance=Math.hypot(dx,dz)
    const travel=(6.8+.88*s)*m.elapsed
    if(distance>travel){
      x=f.previous.x+dx*travel/distance;z=f.previous.z+dz*travel/distance
      f.locked=f.planted=false
      lift=Math.max(lift,Math.min(.044,(distance-travel)*.49))
    }
    pitch=approach(f.previousPitch,pitch,18*m.elapsed)
    heading=f.previousYaw+clamp(wrap(heading-f.previousYaw),-14*m.elapsed,14*m.elapsed)
    if(Math.abs(pitch)>.0001)f.locked=f.planted=false
    if(f.locked)f.anchorYaw=m.yaw+heading
  }
  const wx=m.root.x+v*x*scale.x+u*z*scale.z,wz=m.root.z-u*x*scale.x+v*z*scale.z
  const lastStep=f.onStep
  f.onStep=false
  let h=0,slope=0,crossfall=0
  if(state.ground) {
    const ground=state.ground,centre=ground(wx,wz)
    if(centre!=null && Number.isFinite(centre)) {
      h=clamp((centre-m.root.y)/scale.y,-.275,.275)
      const a=ground(wx+u*.138,wz+v*.138),b=ground(wx-u*.092,wz-v*.092)
      const l=ground(wx+v*.072,wz-u*.072),r=ground(wx-v*.072,wz+u*.072)
      if(a!=null && b!=null && Number.isFinite(a-b))slope=clamp((a-b)/.23,-.47,.47)
      if(l!=null && r!=null && Number.isFinite(l-r))crossfall=clamp((l-r)/.144,-.47,.47)
    }else if(centre==null&&ground.step&&Math.abs(m.root.y)<.001){
      h=ground.step(wx,wz,m.yaw+heading,scale.z,f.planted?side:0)/scale.y
      if(!f.planted&&m.elapsed>0&&h>0){
        // The heel may be just off the lip at toe-off. Ease into the
        // swing margin without ever relaxing actual tread contact.
        const rise=f.previous.y+2.7*m.elapsed/scale.y
        if(h>rise)h=Math.max(rise,ground.step(wx,wz,m.yaw+heading,scale.z,side)/scale.y)
      }
      // Only lift the portion of the swing which the lip would obstruct.
      lift=Math.max(0,lift-h)
      // A heel just beyond the far edge can be one whole kerb lower than
      // the preceding swing. Finish descending before declaring the plant.
      const falling=lastStep&&m.elapsed>0?f.previous.y-2.7*m.elapsed/scale.y:0
      f.onStep=h>0
      if(falling>lift+h){
        lift=falling-h
        f.planted=f.locked=false
        f.onStep=true
      }
    }
  }
  f.normal.set(-crossfall*scale.x,scale.y,-slope*scale.z).normalize()
  f.orientation.setFromUnitVectors(up,f.normal)
  f.orientation.multiply(local.setFromEuler(frame.set(pitch,heading,0,'YXZ')))
  f.toe=m.standing?0:-mix(.162,.275,run)*Math.sin(Math.PI*Math.min(1,t/.36))
  // The reference is the centre of the sole. Keep the toe and heel clear in recovery.
  const clearance=Math.max(0,Math.sin(pitch)*(pitch>0?.19:-.091))
  f.sole.set(x,h+Math.max(lift,clearance+(m.standing?0:.001*Math.sin(t*Math.PI))),z)
  f.ankle.set(0,.092,0).applyQuaternion(f.orientation).add(f.sole)
  if(f.planted)f.anchor.y=m.root.y+h*scale.y
  f.previousLift=f.sole.y-h
  f.previous.set(wx,m.root.y+f.sole.y*scale.y,wz)
  f.previousPitch=pitch;f.previousYaw=m.yaw+heading
  f.pitch=pitch;f.heading=heading
}

export function stride(rig:MotionRig,state:MotionInput,action:'walk'|'run'|'idle',root:Object3D,bodyScale:Vector3=one) {
  const m=rig.motion,run=action==='run',standing=action==='idle'
  const speed=standing?0:Math.abs(state.speed)||(run?4.6:1.4)
  const elapsed=state.time-m.time
  root.updateWorldMatrix(true,false)
  // The source rig is in model metres. Its optional procedural body size and
  // the scene's live root scale are separate transforms, each applied once.
  const scale=m.scale.setFromMatrixScale(root.matrixWorld).multiply(bodyScale)
  if(!(Math.min(scale.x,scale.y,scale.z)>0) || !Number.isFinite(scale.lengthSq()))
    throw Error('Gait requires a finite, positive character scale')
  const e=root.matrixWorld.elements,ownerYaw=Math.atan2(e[8],e[10])
  const moved=Math.hypot(e[12]-m.root.x,e[14]-m.root.z)
  const fixed=state.phase!==undefined && !state.lockFeet
  const continuous=!fixed && elapsed>=0 && elapsed<.3 && moved<Math.max(.87,elapsed*8.2)
    && (elapsed>0 || (speed===m.speed && standing===m.standing && run===m.running))
  if(!continuous)resetMotion(m)
  // During a sudden reversal, let the pelvis finish turning under the body.
  // This never writes to the physical root or alters the controller's heading.
  const yaw=continuous?m.yaw+clamp(wrap(ownerYaw-m.yaw),-10.2*elapsed,10.2*elapsed):ownerYaw
  const inferred=continuous && elapsed>.00001?wrap(yaw-m.yaw)/elapsed:0
  const requested=clamp(state.turnRate??inferred,-5.15,5.15)
  m.turnRate=continuous?mix(m.turnRate,requested,1-Math.exp(-15*elapsed)):requested
  m.yaw=yaw;m.yawOffset=wrap(yaw-ownerYaw)
  m.root.set(e[12],e[13],e[14])
  const startingStop=continuous && standing && !m.standing
  if(standing && !continuous)m.stopTime=state.time-1
  if(startingStop)m.stopTime=state.time-elapsed
  m.elapsed=continuous?elapsed:0
  if(continuous){
    previousFoot(m.L,m,scale,startingStop)
    previousFoot(m.R,m,scale,startingStop)
  }
  const restart=continuous && !standing && m.standing && m.activity<.04
  const goal=run?1:0
  m.runMix=continuous?approach(m.runMix,goal,elapsed*6.85):goal
  const r=m.runMix
  const level=standing?0:clamp(speed/1.26,.05,1)
  m.activity=continuous?approach(m.activity,level,elapsed*8.15):level
  const cadence=mix(gaitCadence('walk',speed),gaitCadence('run',speed),r)/scale.z
  const clock=restart?.227:continuous?m.phase+elapsed*(cadence+m.cadence)*.5:state.time*cadence
  m.phase=cycle(state.phase??(standing && !m.activity?.132:clock))
  m.time=state.time;m.speed=speed;m.cadence=cadence;m.stepLength=speed/(2*cadence)
  m.moving=!standing;m.running=run;m.standing=standing
  const lock=!fixed && (state.lockFeet??(!continuous || moved>.00001 || elapsed<.00001))
  target(m.L,1,m,state,scale,lock)
  target(m.R,-1,m,state,scale,lock)
  const a=TAU*m.phase,intensity=m.activity,still=1-intensity
  const breath=Math.sin(state.time*1.67)*still,sway=Math.sin(state.time*.89)*still
  const swing=Math.cos(a+mix(.14,.71,r))*intensity
  const bankGoal=clamp(Math.atan(speed*m.turnRate/9.81)*.405,-.291,.291)
  const bank=m.bank=continuous?approach(m.bank,bankGoal,3.1*elapsed):bankGoal
  const hips=rig.pelvis,roll=Math.sin(a-.31)*mix(.028,.034,r)*intensity
  // Walking rises over the single supporting leg. Running compresses over
  // that leg and peaks in flight. Cross-fade their heights, not their phases.
  const load=(1+Math.cos(2*(a-.086)))*.5
  const compression=(1+Math.cos(2*(a-.92)))*.5
  const pelvicPitch=(.012+.021*r)*intensity
  hips.rotation.set(pelvicPitch,-swing*mix(.161,.225,r),roll,'YXZ')
  hips.position.x=Math.sin(a+mix(.10,.69,r))*mix(.014,.009,r)*intensity+bank*.132+.005*sway
  const walkHeight=.915-mix(.04,.089,clamp((speed-1.1)/1.1,0,1))*load
  const span=speed/(cadence*scale.z)*Math.min(m.L.stance,m.R.stance)
  const runHeight=.837-Math.max(0,span-.73)*.36+.048*(1-compression)**3.5
  let height=mix(.922,mix(walkHeight,runHeight,r),intensity)+.0017*breath
  // Root height is constrained by both knees before either chain is solved.
  for(const leg of rig.limbs) {
    const f=leg.s>0?m.L:m.R
    base.copy(leg.thigh.position).applyQuaternion(hips.quaternion)
    const sq=(f.ankle.x-base.x-hips.position.x)**2+(f.ankle.z-base.z)**2
    const reach=leg.knee.position.length()+leg.foot.position.length()-.001
    const ceiling=f.ankle.y-base.y+Math.sqrt(Math.max(.001,reach*reach-sq))
    // A fully extended two-link leg has a singular derivative. Share the
    // extra reach progressively between loading the hip and picking up the
    // free foot. A locked shoe never leaves its ground anchor.
    const t=clamp((f.phase-f.stance)/(1-f.stance),0,1)
    const free=standing||f.planted?0:smooth(clamp(Math.min(t,1-t)/mix(.09,.15,r),0,1))
    const extra=standing?Math.max(0,height-ceiling):positivePart(height-ceiling+mix(.008,.004,r),mix(.026,.05,r))
    const descent=m.elapsed>0?Math.max(0,height-m.pelvisHeight+2.18*m.elapsed/scale.y):Infinity
    const rise=standing||f.planted?0:Math.max(extra*free,extra-descent)
    f.sole.y+=rise;f.ankle.y+=rise
    f.previous.y+=rise*scale.y;f.previousLift+=rise
    height-=extra-rise
  }
  if(m.elapsed>0)height=Math.min(height,m.pelvisHeight+1.47*m.elapsed)
  hips.position.y=m.pelvisHeight=height
  for(const leg of rig.limbs)solveLeg(leg,hips,leg.s>0?m.L:m.R)
  const lean=mix(.024,mix(.055,.127+.006*speed+.012*compression,r),intensity)+.006*breath
  const upper=mix(-.027,mix(-.013,.023,r),intensity)-.014*breath
  rig.spine.rotation.set(lean,-hips.rotation.y*.58+.026*still,-bank-.24*roll-.018*still-.008*sway,'YXZ')
  rig.chest.rotation.set(upper,swing*mix(.133,.216,r)-.038*still,-.55*roll-.24*bank+.016*still,'YXZ')
  const gaze=mix(.029,mix(.046,.098+.011*compression,r),intensity)+.008*breath
  rig.head.rotation.set(gaze-lean-upper-pelvicPitch,clamp(m.turnRate*.087,-.33,.33)-.129*swing+.071*sway,.66*bank+.006*still,'YXZ')
  for(const arm of rig.limbs){
    const v=arm.s*Math.cos(a+.139)*intensity
    arm.shoulder.rotation.set(mix(.086+.045*arm.s,mix(.043,.184,r),intensity)+v*mix(.383,.688,r)+.012*breath*arm.s,
      -arm.s*mix(.042,mix(.034,.135,r),intensity),arm.s*mix(.022,mix(.057,.117-.069*v,r),intensity),'YXZ')
    arm.elbow.rotation.x=mix(-.207-.055*arm.s,mix(-.322,-1.353,r),intensity)+v*mix(.124,.211,r)-.014*breath
    arm.hand.rotation.set(mix(-.052,mix(-.044,-.108-.038*v,r),intensity),arm.s*mix(.054,.064,intensity),
      -arm.s*mix(.055,mix(.065,.102,r),intensity))
    arm.grip.rotation.z=-arm.s*mix(.31,mix(.336,1.09,r),intensity)
  }
  if(Math.abs(m.yawOffset)>.00001){
    local.setFromAxisAngle(up,m.yawOffset)
    hips.position.applyQuaternion(local);hips.quaternion.premultiply(local)
    for(const f of [m.L,m.R]){
      f.sole.applyQuaternion(local);f.ankle.applyQuaternion(local)
      f.normal.applyQuaternion(local);f.orientation.premultiply(local)
    }
  }
}
