import {
  AnimationClip, Bone, Matrix4, Quaternion, QuaternionKeyframeTrack, Vector3, VectorKeyframeTrack,
  type KeyframeTrack, type Mesh, type Object3D
} from 'three'
import { createMotionRig,type PersonState } from './person.ts'
import {travelPlayer} from './travel.ts'
import {driverFit} from './seat-motion.ts'
import {bindTreads} from './tread-contact.ts'
import { gaitCadence,kneePole } from './locomotion.ts'

type LimbPart='thigh'|'knee'|'foot'|'toes'|'clavicle'|'shoulder'|'elbow'|'hand'
type Side='L'|'R'
export type JointName='pelvis'|'spine'|'ribs'|'chest'|'neck'|'head'|`${LimbPart}.${Side}`
export type HumanoidOptions={
  bones?:Partial<Record<JointName,string|Bone>>
  /** Local ground relative to the motion root, in metres. */
  floor?:number
}
type Source=ReturnType<typeof createMotionRig>
type Joint={
  key:string;bone:Bone;bindPosition:Vector3;bindRotation:Quaternion;origin:Vector3
  parent?:Joint;parentRest:Quaternion;inverseParent:Quaternion;parentScale:Vector3
  correction:Quaternion;delta:Quaternion
}
type Digit={joint:Joint;rest:Quaternion;closed:Quaternion}
type Leg={side:Side;s:number;thigh:Joint;knee:Joint;foot:Joint;toes?:Joint
  offset:Vector3;femur:Vector3;tibia:Vector3;thighLength:number;shinLength:number
  height:number;ankle:Vector3;direction:Vector3;rotation:Quaternion
  clavicle?:Joint;shoulder:Joint;elbow:Joint;hand:Joint;digits:Digit[]}
const sign=(side:Side)=>side==='L'?1:-1
const sides=['L','R'] as const
const names:Record<LimbPart,string[]>={
  thigh:['UpLeg','UpperLeg','Thigh'],knee:['Leg','LowerLeg','Shin','Calf'],foot:['Foot','Ankle'],toes:['ToeBase','Toes','Toe'],
  clavicle:['Shoulder','Clavicle'],shoulder:['Arm','UpperArm'],elbow:['ForeArm','LowerArm','Elbow'],hand:['Hand','Wrist']
}
const norm=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]/g,'').replace(/^(mixamorig\d*|def|bip01)/,'')
const xAxis=new Vector3(1,0,0),upAxis=new Vector3(0,1,0),zAxis=new Vector3(0,0,1)
const clamp=(x:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,x))

function blink(time:number){
  const t=(time%8.57+8.57)%8.57
  let value=0
  for(const start of [1.12,4.38,4.715,7.56]){
    const d=t-start
    if(d>=0 && d<.17){
      const f=d<.064?d/.064:1-(d-.064)/.106
      value=Math.max(value,f*f*(3-2*f))
    }
  }
  return value
}

function inChain(node:Object3D,parent:Object3D){
  for(let cursor=node.parent;cursor;cursor=cursor.parent)if(cursor===parent)return true
  return false
}

/** Bind the skeleton of an already loaded, upright +Z-facing model. The caller owns its scene and materials. */
export function bindHumanoid(root:Object3D,options:HumanoidOptions={}) {
  const source=createMotionRig(root)
  const motion=source.motion
  const byName=new Map<string,Bone[]>()
  const basis=new Map<Bone,Joint>()
  const links:Record<string,Joint>={}
  const joints:Partial<Record<JointName,Bone>>={}
  const morphs:{weights:number[];index:number;rest:number}[]=[]
  root.updateWorldMatrix(true,true)
  const rootOrigin=new Vector3(),rootQ=new Quaternion(),rootScale=new Vector3()
  root.matrixWorld.decompose(rootOrigin,rootQ,rootScale)
  if(!(Math.min(rootScale.x,rootScale.y,rootScale.z)>0) || !Number.isFinite(rootScale.lengthSq()))
    throw Error('Humanoid requires a finite, positive character scale')
  const inverse=rootQ.clone().invert()
  root.traverse(o=>{
    if((o as Bone).isBone){
      const k=norm(o.name),list=byName.get(k)??[]
      list.push(o as Bone);byName.set(k,list)
    }
    const mesh=o as Mesh,weights=mesh.morphTargetInfluences
    if(weights && mesh.morphTargetDictionary)for(const [key,index] of Object.entries(mesh.morphTargetDictionary)){
      if(/^(eyeblink|blink|eyesclosed)(l|r|left|right)?$/.test(norm(key)))morphs.push({weights,index,rest:weights[index]})
    }
  })
  const tmp=new Vector3(),q=new Quaternion(),q2=new Quaternion(),q3=new Quaternion()
  function add(key:string,aliases:string[],optional=false){
    const named=options.bones?.[key as JointName]
    let bone:Bone|undefined
    if(typeof named==='string') {
      const o=root.getObjectByName(named)
      if(o && (o as Bone).isBone)bone=o as Bone
    }else if(named)bone=named
    else for(const alias of aliases) {
      const candidates=byName.get(norm(alias))
      if(!candidates)continue
      if(candidates.length!==1)throw Error('Ambiguous bone '+alias+' for '+key)
      bone=candidates[0]
      break
    }
    if(!bone && optional && !named)return
    if(!bone || !bone.isBone || !inChain(bone,root))throw Error('Missing humanoid bone '+key+' ('+aliases[0]+')')
    if(basis.has(bone))throw Error('Duplicate mapping for '+key+' and '+basis.get(bone)!.key)
    // Record rest geometry in the model frame. A creator may set the
    // character height before binding or update it later while walking.
    const origin=new Vector3().setFromMatrixPosition(bone.matrixWorld).sub(rootOrigin)
      .applyQuaternion(inverse).divide(rootScale)
    const parentRest=new Quaternion(),parentScale=new Vector3()
    bone.parent!.matrixWorld.decompose(tmp,parentRest,parentScale)
    parentScale.divide(rootScale)
    parentRest.premultiply(inverse).normalize()
    const data:Joint={key,bone,bindPosition:bone.position.clone(),bindRotation:bone.quaternion.clone(),
      origin,parentRest,parentScale,inverseParent:parentRest.clone().invert(),correction:new Quaternion(),delta:new Quaternion()}
    links[key]=data
    if(!key.startsWith('finger.'))joints[key as JointName]=bone
    basis.set(bone,data)
    return data
  }
  const pelvis=add('pelvis',['Hips','pelvis'])!
  const spine=add('spine',['Spine','Spine01'])!
  const ribs=add('ribs',['Spine1','Spine02'],true)
  const chest=add('chest',['Spine2','Chest','Spine03','UpperChest'])!
  const neck=add('neck',['Neck','Neck01'],true),head=add('head',['Head'])!
  for(const side of sides){
    for(const [part,aliases] of Object.entries(names)){
      const key=part+'.'+side
      const long=side==='L'?'Left':'Right'
      add(key,[key,...aliases.flatMap(name=>[long+name,name+side])],part==='toes'||part==='clavicle')
    }
  }
  function check(...items:(Joint|undefined)[]){
    let prior:Joint|undefined
    for(const j of items)if(j){
      if(prior && !inChain(j.bone,prior.bone))throw Error('Invalid humanoid chain '+prior.key+' → '+j.key)
      prior=j
    }
  }
  check(pelvis,spine,ribs,chest,neck,head)
  const legs:Leg[]=[]
  const point=(a:Joint,b:Joint)=>b.origin.clone().sub(a.origin)
  function align(a:Joint,b:Joint,canonicalEnd:string) {
    a.correction.setFromUnitVectors(point(a,b).normalize(),source.joints[canonicalEnd].position.clone().normalize())
  }
  for(const side of sides){
    const suffix='.'+side, s=sign(side)
    const part=(k:string)=>links[k+suffix]
    const thigh=part('thigh'),knee=part('knee'),foot=part('foot'),toes=part('toes')
    const clavicle=part('clavicle'),shoulder=part('shoulder'),elbow=part('elbow'),hand=part('hand')
    check(pelvis,thigh,knee,foot,toes)
    check(chest,clavicle,shoulder,elbow,hand)
    const femur=point(thigh,knee),tibia=point(knee,foot),offset=point(pelvis,thigh)
    const thighLength=femur.length(),shinLength=tibia.length()
    if(Math.min(thighLength,shinLength)<.07 || Math.max(thighLength,shinLength)>1.6)throw Error('Expected humanoid in metres at '+thigh.key)
    align(thigh,knee,'knee'+suffix);align(knee,foot,'foot'+suffix)
    align(shoulder,elbow,'elbow'+suffix);align(elbow,hand,'hand'+suffix)
    const fingers:{joint:Joint;segment:number;which:string}[]=[]
    const digit=(which:string,i:number)=>'finger.'+side+'.'+which+i
    for(const which of ['Index','Middle','Ring','Pinky','Thumb']){
      for(let i=1;i<=3;i++){
        const bone=add(digit(which,i),[(s>0?'Left':'Right')+'Hand'+which+i,which+i+side],true)
        if(bone){check(hand,bone);fingers.push({joint:bone,segment:i,which})}
      }
    }
    const middle=links[digit('Middle',1)],index=links[digit('Index',1)],little=links[digit('Pinky',1)]
    const digits:Digit[]=[]
    const fore=point(elbow,hand)
    const palmY=(middle?point(middle,hand):fore.negate()).normalize()
    const palmZ=index&&little?point(little,index):zAxis.clone()
    palmZ.addScaledVector(palmY,-palmZ.dot(palmY)).normalize()
    const palmX=new Vector3().crossVectors(palmY,palmZ).normalize()
    const palmBasis=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(palmX,palmY,palmZ))
    hand.correction.copy(palmBasis).invert()
    // Solve in a palm frame, independent of whether the exported hand was
    // spread or already curled. The thumb opposes the index, not the forearm.
    for(const {joint,which,segment} of fingers) {
      const thumb=which==='Thumb',index=['Index','Middle','Ring','Pinky'].indexOf(which)
      const next=links[digit(which,segment+1)],prior=links[digit(which,segment-1)]
      const direction=next?point(joint,next):prior?point(prior,joint):point(hand,joint)
      direction.normalize().applyQuaternion(hand.correction)
      const i=segment-1
      function shape(closed:boolean) {
        const goal=new Vector3()
        if(thumb) {
          const xyz=(closed?
            [[-.74,-.62,.28],[-.37,-.924,.09],[-.074,-.966,-.216]]:
            [[-.56,-.74,.38],[-.23,-.925,.29],[-.126,-.975,.16]])[i]
          goal.set(xyz[0]*s,xyz[1],xyz[2]).normalize()
        }else {
          const angle=(closed?[1.272,2.514,3.041]:[.21,.485,.716])[i]+.046*index
          const fan=(1.34-index)*(closed?-.105:.022)
          goal.set(-s*Math.sin(angle),-Math.cos(angle),fan).normalize()
        }
        const delta=new Quaternion().setFromUnitVectors(direction,goal)
        return delta.premultiply(palmBasis).multiply(hand.correction)
      }
      digits.push({joint,rest:shape(false),closed:shape(true)})
    }
    // The target palm points down at rest, while the canonical forearm
    // points forward even at zero rotation. Preserve the latter's pitch.
    const forward=source.joints['hand'+suffix].position.clone().normalize()
    hand.correction.premultiply(new Quaternion().setFromUnitVectors(new Vector3(0,-1,0),forward))
    legs.push({side,s,thigh,knee,foot,toes,offset,femur:femur.normalize(),tibia:tibia.normalize(),
      thighLength,shinLength,height:foot.origin.y-(options.floor??0),ankle:new Vector3(),direction:new Vector3(),
      rotation:new Quaternion(),clavicle,shoulder,elbow,hand,digits})
  }
  for(const link of basis.values()){
    for(let p=link.bone.parent;p && p!==root;p=p.parent){
      const bound=basis.get(p as Bone)
      if(bound){link.parent=bound;break}
    }
  }

  // A local bone's rest roll may be arbitrary. Work in the motion root frame, then
  // remove the parent's animated delta and conjugate back into its bind basis.
  function put(link:Joint,delta:Quaternion) {
    link.delta.copy(delta)
    const rotation=link.bone.quaternion.copy(link.inverseParent)
    if(link.parent)rotation.multiply(q3.copy(link.parent.delta).invert())
    rotation.multiply(link.delta).multiply(link.parentRest).multiply(link.bindRotation).normalize()
  }
  function copyJoint(src:Source,link:Joint,from=link.key){
    q.setFromRotationMatrix(src.joints[from].matrixWorld).multiply(link.correction)
    put(link,q)
  }
  const hip=new Vector3(),base=new Vector3(),kneePoint=new Vector3(),pole=new Vector3()
  const legRatio=(legs[0].thighLength+legs[0].shinLength+legs[1].thighLength+legs[1].shinLength)/(2*.818)
  function feet(src:Source,standing:boolean){
    for(const leg of legs) {
      const f=src.motion[leg.side]
      leg.rotation.copy(f.orientation)
      leg.ankle.set(0,leg.height,0).applyQuaternion(leg.rotation).add(f.sole)
      base.copy(leg.offset).applyQuaternion(pelvis.delta)
      const d=(leg.ankle.x-base.x-hip.x)**2+(leg.ankle.z-base.z-hip.z)**2
      const max=leg.thighLength+leg.shinLength-.001
      hip.y=Math.min(hip.y,leg.ankle.y-base.y+Math.sqrt(Math.max(.001,max*max-d)))
    }
    for(const leg of legs) {
      const {thighLength:a,shinLength:b,direction,rotation}=leg
      base.copy(leg.offset).applyQuaternion(pelvis.delta).add(hip)
      const d=clamp(direction.subVectors(leg.ankle,base).length(),Math.abs(a-b)+.001,a+b-.0001)
      direction.normalize()
      pole.set(standing?leg.s*.054:kneePole(leg.s,src.motion[leg.side].heading),0,1)
      // Carry the residual heading through both leg segments. A shortest
      // swing alone discards twist around an almost vertical thigh.
      q2.setFromAxisAngle(upAxis,src.motion.yawOffset)
      pole.applyQuaternion(q2)
      pole.addScaledVector(direction,-pole.dot(direction)).normalize()
      const along=(a*a+d*d-b*b)/(2*d)
      kneePoint.copy(base).addScaledVector(direction,along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)))
      put(leg.thigh,q.setFromUnitVectors(pole.copy(leg.femur).applyQuaternion(q2),
        tmp.subVectors(kneePoint,base).normalize()).multiply(q2))
      put(leg.knee,q.setFromUnitVectors(pole.copy(leg.tibia).applyQuaternion(q2),
        tmp.subVectors(leg.ankle,kneePoint).normalize()).multiply(q2))
      put(leg.foot,rotation)
      if(leg.toes){
        const angle=standing?0:src.motion[leg.side].toe
        put(leg.toes,q.copy(rotation).multiply(q2.setFromAxisAngle(xAxis,angle)))
      }
    }
  }

  // During a bank the inside forearm can swing through the planted hip.
  // Test its sweep in pelvis space. Keep the wrist and grasp unchanged.
  const dressed=root.getObjectByName('Trousers')
  const hipInverse=new Matrix4(),wrist=new Vector3(),elbow=new Vector3(),palm=new Vector3()
  const thighAxis=new Vector3(),offset=new Vector3(),tip=new Vector3()
  function clearThigh(leg:Leg,bank:number){
    const knuckle=links['finger.'+leg.side+'.Middle1']
    const outer=links['finger.'+leg.side+'.Pinky3']
    if(Math.abs(bank)<.001||!dressed||!knuckle||!outer)return
    outer.bone.updateWorldMatrix(true,false)
    leg.knee.bone.updateWorldMatrix(true,false)
    hipInverse.copy(pelvis.bone.matrixWorld).invert()
    tip.setFromMatrixPosition(outer.bone.matrixWorld).applyMatrix4(hipInverse)
    wrist.setFromMatrixPosition(leg.hand.bone.matrixWorld).applyMatrix4(hipInverse)
    elbow.setFromMatrixPosition(leg.elbow.bone.matrixWorld).applyMatrix4(hipInverse)
    palm.copy(knuckle.bindPosition).applyMatrix4(leg.hand.bone.matrixWorld).applyMatrix4(hipInverse)
    thighAxis.setFromMatrixPosition(leg.knee.bone.matrixWorld).applyMatrix4(hipInverse).sub(leg.offset).normalize()
    const flare=leg.s*thighAxis.x
    if(bank*leg.s<0&&flare<.10)return
    const height=tmp.setFromMatrixPosition(leg.shoulder.bone.matrixWorld).applyMatrix4(hipInverse).y
    function gap(p:Vector3,r:number){
      offset.subVectors(p,leg.offset)
      offset.addScaledVector(thighAxis,-clamp(offset.dot(thighAxis),0,.29))
      offset.z-=.016
      r+=.022*flare
      const span=r*r-offset.y**2-offset.z**2
      return span<=0?0:(Math.sqrt(span)-leg.s*offset.x)/Math.max(.23,height-p.y)
    }
    const open=Math.max(gap(wrist,.135),gap(palm,.166),gap(tip,.128),gap(elbow.lerp(wrist,.68),.142))
    if(open>0)leg.shoulder.bone.quaternion.premultiply(q.setFromAxisAngle(zAxis,leg.s*Math.min(.44,open*1.08)))
  }

  const fitTreads=bindTreads(root)
  const affected=[...basis.values()]
  let disposed=false
  const driveCar=driverFit({root,joints})
  function apply(src:Source,state:PersonState){
    // A traffic sweep can stop Walker after it classified this tick as
    // running. Gather the feet instead of playing the preview speed in place.
    if(state.clearance&&state.speed===0&&state.phase===undefined&&(state.action==='run'||state.action==='walk'))
      state={...state,action:'idle'}
    src.motion.travel??=travelPlayer(legRatio)
    src.pose(state)
    const moving=src.motion.moving
    const action=state.action??(moving?(src.motion.running?'run':'walk'):'idle')
    const idle=action==='idle'
    const breath=idle?Math.sin(state.time*1.67)*(1-src.motion.activity):0
    const swing=moving?Math.cos(src.motion.phase*Math.PI*2)*src.motion.activity:0
    const blinkValue=blink(state.time)
    for(const m of morphs)m.weights[m.index]=blinkValue
    copyJoint(src,pelvis)
    hip.copy(src.joints.pelvis.position)
    hip.y-=.93
    hip.multiplyScalar(legRatio).add(pelvis.origin)
    if(moving||idle)feet(src,idle)
    else for(const leg of legs){
      copyJoint(src,leg.thigh);copyJoint(src,leg.knee);copyJoint(src,leg.foot)
      if(leg.toes)put(leg.toes,leg.foot.delta)
    }
    pelvis.bone.position.copy(hip).sub(pelvis.origin).applyQuaternion(pelvis.inverseParent)
      .divide(pelvis.parentScale).add(pelvis.bindPosition)
    if((moving||idle)&&state.ground?.step&&fitTreads?.(src.motion,state.ground)){
      feet(src,idle)
      pelvis.bone.position.copy(hip).sub(pelvis.origin).applyQuaternion(pelvis.inverseParent)
        .divide(pelvis.parentScale).add(pelvis.bindPosition)
    }
    copyJoint(src,spine)
    if(ribs){
      q.copy(spine.delta).slerp(q2.setFromRotationMatrix(src.joints.chest.matrixWorld),.54)
      put(ribs,q)
    }
    copyJoint(src,chest)
    if(neck)put(neck,q.copy(chest.delta).slerp(q2.setFromRotationMatrix(src.joints.head.matrixWorld),.44))
    copyJoint(src,head)
    for(const leg of legs) {
      if(leg.clavicle){
        const travel=src.motion.travel?.pose,index=leg.s>0?9:21
        const f=src.motion.activity,r=src.motion.runMix
        const raise=(.017*breath-.027*swing*leg.s)*leg.s
        const shrug=travel?f*leg.s*clamp((travel[index+5]-r*.093)*.16
          +r*clamp((.79-travel[index])*.307,0,.142),-.041,.144):0
        const reach=travel?f*leg.s*clamp((travel[index]-(r*.55+.195))*(.194+.051*r+.099*(src.motion.travel?.weight[3]??0)),-.224,.224):0
        let rise=0,slide=0
        if(travel&&f>0&&r<1&&(moving||idle)){
          // Follow the brisk action, not the raw take's contribution. The
          // same human recording carries the shoulder in both walking clips.
          const walk=leg.s*f*(1-r)**3
          const quick=src.motion.travel?.actions[1].getEffectiveWeight()??0
          const sweep=travel[9]-travel[21]
          const fold=(travel[index+2]-.61)*.58*(1-.895*quick)
          const lift=quick*(.030+1.02*sweep*sweep+.115*(.26-travel[index])+.03*(travel[index+2]-.4))
          rise=walk*(.056+.61*(travel[index+5]+quick*.116)+fold+lift)
          slide=walk*quick*.10*(travel[index]-.26)
        }
        q.copy(chest.delta).multiply(q2.setFromAxisAngle(upAxis,reach+slide))
        put(leg.clavicle,q.multiply(q2.setFromAxisAngle(zAxis,raise+shrug+rise)))
      }
      copyJoint(src,leg.shoulder)
      copyJoint(src,leg.elbow)
      copyJoint(src,leg.hand)
      const grasp=moving||idle?.065+src.motion.activity*(.095+src.motion.runMix*(.7+leg.s*swing*.052)):
        action==='drive'?.86:['guard','counter','strike'].includes(action)?1:.065
      for(const digit of leg.digits){
        q.copy(digit.rest).slerp(digit.closed,grasp)
        put(digit.joint,q.premultiply(leg.hand.delta))
      }
      if(moving)clearThigh(leg,src.motion.bank)
    }
    if(action==='drive'&&state.vehicle==='car'&&root.parent?.userData.hingedSaloon)driveCar(state.steer??0)
  }
  function reset(){
    source.reset()
    last.time=NaN;last.ground=undefined
    for(const link of affected){
      link.bone.position.copy(link.bindPosition)
      link.bone.quaternion.copy(link.bindRotation)
      link.delta.identity()
    }
    for(const m of morphs)m.weights[m.index]=m.rest
  }
  function clip(action:'walk'|'run',speed=action==='run'?5.4:2.2,hz=60) {
    if(disposed)throw Error('Humanoid animation has been released')
    if(!Number.isFinite(speed) || speed<=0 || !Number.isFinite(hz) || hz<10 || hz>240)
      throw Error('Invalid gait sampling speed or rate')
    const size=root.getWorldScale(tmp).z
    if(!Number.isFinite(size) || size<=0)throw Error('Invalid clip scale')
    const duration=size/gaitCadence(action,speed),frames=Math.ceil(duration*hz)
    const src=createMotionRig(root)
    const times=Float32Array.from({length:frames+1},(_,i)=>duration*i/frames)
    const saved=affected.map(j=>j.bone.quaternion.clone()),origin=pelvis.bone.position.clone()
    const weights=morphs.map(m=>m.weights[m.index])
    const positions=new Float32Array((frames+1)*3)
    const rotations=affected.map(()=>new Float32Array((frames+1)*4))
    try{
      for(let i=0;i<=frames;i++){
        apply(src,{action,speed,time:times[i],phase:i/frames})
        pelvis.bone.position.toArray(positions,i*3)
        for(let j=0;j<affected.length;j++) {
          const a=rotations[j],r=affected[j].bone.quaternion
          const k=i*4
          r.toArray(a,k)
          if(i>0 && a[k]*a[k-4]+a[k+1]*a[k-3]+a[k+2]*a[k-2]+a[k+3]*a[k-1]<0){
            for(let l=k;l<k+4;l++)a[l]*=-1
          }
        }
      }
    }finally{
      src.motion.travel?.dispose()
      for(let i=0;i<affected.length;i++)affected[i].bone.quaternion.copy(saved[i])
      pelvis.bone.position.copy(origin)
      for(let i=0;i<morphs.length;i++)morphs[i].weights[morphs[i].index]=weights[i]
    }
    const tracks:KeyframeTrack[]=[new VectorKeyframeTrack(pelvis.bone.uuid+'.position',times,positions)]
    for(let j=0;j<affected.length;j++)
      tracks.push(new QuaternionKeyframeTrack(affected[j].bone.uuid+'.quaternion',times,rotations[j]))
    return new AnimationClip(action,duration,tracks)
  }
  // A 120 Hz display may draw the same 60 Hz game tick twice. The second
  // draw has no integration interval and must not consume the first draw's
  // release offsets. A scale change, a seek or a new input still gets posed.
  const lastWorld=new Matrix4()
  let lastClearance:number|undefined
  const last:PersonState={time:NaN,speed:NaN}
  function pose(state:PersonState){
    if(disposed)return
    if(state.phase===undefined && last.phase===undefined && state.time===motion.time &&
       state.time===last.time && state.action===last.action && state.speed===last.speed &&
       state.vehicle===last.vehicle && state.steer===last.steer &&
       state.turnRate===last.turnRate && state.lockFeet===last.lockFeet && state.ground===last.ground &&
       state.clearance===last.clearance && state.clearance?.version===lastClearance){
      root.updateWorldMatrix(true,false)
      if(lastWorld.equals(root.matrixWorld))return
    }
    apply(source,state)
    if(state.time===motion.time){
      lastWorld.copy(root.matrixWorld)
      last.time=state.time;last.action=state.action;last.speed=state.speed;last.phase=state.phase
      last.vehicle=state.vehicle;last.steer=state.steer
      last.turnRate=state.turnRate;last.lockFeet=state.lockFeet;last.ground=state.ground
      last.clearance=state.clearance;lastClearance=state.clearance?.version
    }
  }
  return {
    root,joints,motion,clip,reset,pose,
    dispose(){if(!disposed){reset();motion.travel?.dispose()}disposed=true}
  }
}
