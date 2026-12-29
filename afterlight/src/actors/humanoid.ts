import {
  AnimationClip, Bone, Matrix4, Quaternion, QuaternionKeyframeTrack, Vector3, VectorKeyframeTrack,
  type KeyframeTrack, type Mesh, type Object3D
} from 'three'
import { createMotionRig,type PersonState } from './person.ts'
import {VaultTake} from './vault-take.ts'
import {travelPlayer} from './travel.ts'
import {driverFit} from './seat-motion.ts'
import {bindTreads} from './tread-contact.ts'
import { gaitCadence,kneePole } from './locomotion.ts'
import {PlayerCapture,isLocomotionMode,type LocomotionMode} from './player-capture.ts'
import {motionLevel,motionStride} from './cmu-blend.ts'
import {authorSockets} from './author-takes.ts'
import {shoePatch} from './figure-shoes.ts'
import {figureGuest,figureSurface} from './figure-adapter.ts'
import {AuthorGround,authorClock,authorStride} from './author-ground.ts'

type LimbPart='thigh'|'knee'|'foot'|'toes'|'clavicle'|'shoulder'|'elbow'|'hand'
type Side='L'|'R'
export type JointName='pelvis'|'spine'|'ribs'|'chest'|'neck'|'head'|`${LimbPart}.${Side}`
export type HumanoidOptions={
  bones?:Partial<Record<JointName,string|Bone>>
  /** Local ground relative to the motion root, in metres. */
  floor?:number
}
type Source=ReturnType<typeof createMotionRig>
export type Joint={
  key:string;bone:Bone;bindPosition:Vector3;bindRotation:Quaternion;origin:Vector3
  parent?:Joint;parentRest:Quaternion;inverseParent:Quaternion;parentScale:Vector3
  correction:Quaternion;delta:Quaternion
}
type Digit={joint:Joint;rest:Quaternion;closed:Quaternion}
export type Leg={side:Side;s:number;thigh:Joint;knee:Joint;foot:Joint;toes?:Joint
  offset:Vector3;femur:Vector3;tibia:Vector3;thighLength:number;shinLength:number
  height:number;ankle:Vector3;direction:Vector3;rotation:Quaternion;patch:ReturnType<typeof shoePatch>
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
    const patch=shoePatch(figureGuest(root),side,foot.origin)
    legs.push({side,s,thigh,knee,foot,toes,offset,patch,femur:femur.normalize(),tibia:tibia.normalize(),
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
  function copyJoint(src:Source,link:Joint,weight=0,offset?:Quaternion){
    q.setFromRotationMatrix(src.joints[link.key].matrixWorld).multiply(link.correction)
    if(weight)q.slerp(capture.target[link.key as JointName],weight)
    if(offset)q.premultiply(offset)
    put(link,q)
  }
  const hip=new Vector3(),base=new Vector3(),kneePoint=new Vector3(),pole=new Vector3()
  const legRatio=(legs[0].thighLength+legs[0].shinLength+legs[1].thighLength+legs[1].shinLength)/(2*.818)
  // Give the stride solver the same socket offsets and leg lengths as
  // the final dressed skeleton. The bind pose is invariant across frames.
  const geometry=(leg:Leg)=>({length:leg.thighLength+leg.shinLength,offset:leg.offset,height:leg.height})
  const reach={origin:pelvis.origin,L:geometry(legs[0]),R:geometry(legs[1])}
  const capture=new PlayerCapture(links)
  let direct:AuthorGround|undefined
  let vault:VaultTake|undefined
  const sockets=legs.map((leg,i)=>{
    const shift=new Vector3().fromArray(authorSockets[i]).multiplyScalar(legRatio)
    const local=shift.clone().applyQuaternion(leg.thigh.inverseParent).divide(leg.thigh.parentScale)
    return {leg,shift,local,rest:leg.offset.clone()}
  })
  let socketWeight=0
  function setSockets(weight:number){
    if(socketWeight===weight)return
    socketWeight=weight
    for(const {leg,rest,shift,local} of sockets){
      leg.offset.copy(rest).addScaledVector(shift,weight)
      leg.thigh.bone.position.copy(leg.thigh.bindPosition).addScaledVector(local,weight)
    }
  }
  const vector=new Vector3(),ankleFK=new Vector3(),upInShoe=new Vector3()
  const lateralAxis=new Vector3(),limitAxis=new Vector3(),fkKnee=new Vector3()
  function footWeight(m:Source['motion'],side:Side,player:PlayerCapture){
    const f=m[side]
    if(m.standing||f.planted||f.onStep||m.time-f.pivotAt<.14)return 1
    const t=clamp((f.phase-f.stance)/Math.max(.01,1-f.stance),0,1)
    if(player.mode==='D'){
      // At either end of a free step the existing tread is already
      // rolling on the surface. Give the capture the middle of the arc.
      const ramp=clamp(Math.min(m.activity,(t-.082)/.224,(.944-t)/.265,(m.time-f.pivotAt-.14)/.078),0,1)
      return 1-ramp*ramp*(3-2*ramp)
    }
    const height=f.previousLift-Math.sin(f.pitch)*(f.pitch>0?.19:-.091)
    // Directional and pace-change takes were captured with a different
    // stride length. Give the swinging shoe enough time to meet the next
    // contact instead of forcing the mismatch through the final frames.
    const duration=.21+.23*player.influence
    const u=clamp(Math.min((Math.min(t,1-t)-.085)/duration,(height*m.scale.y-.021)/.024),0,1)
    return 1-u*u*(3-2*u)
  }
  function recordedLeg(leg:Leg,pose:PlayerCapture['target']){
    const s=leg.side
    put(leg.thigh,pose['thigh.'+s as JointName])
    put(leg.knee,pose['knee.'+s as JointName])
    put(leg.foot,pose['foot.'+s as JointName])
    if(leg.toes)put(leg.toes,pose['toes.'+s as JointName])
  }
  // C starts from the same absolute captured leg as B. Only the supporting
  // patch, a nearby surface or the end of the free arc requests an IK solve.
  const ascent={L:Infinity,R:Infinity}
  function shoeRise(leg:Leg,m:Source['motion'],reserve:number){
    const f=m[leg.side],n=f.normal
    // Measure along the actual local surface normal at the swinging ankle.
    // The planned footfall can be half a metre downhill from the toe.
    const u=upInShoe.copy(n).applyQuaternion(q.copy(leg.rotation).invert())
    const {width,heel,toe}=leg.patch
    const span=leg.height*u.y+Math.abs(u.x)*width+Math.max(u.z*heel,-u.z*toe)
    // Keep a descending heel out of contact until the foot has finished
    // reaching forward. The last few degrees roll into its load.
    if(!m.standing){
      const releasing=f.pitch>0&&f.phase<.8
      if(releasing||f.pitch<0&&f.phase>.8)reserve=Math.max(reserve,Math.min(.014,Math.abs(f.pitch)*.21))
      if(m.activity<1&&f.phase>.60&&f.previousLift>.008)reserve=Math.max(reserve,.014)
    }
    return (span-vector.subVectors(leg.ankle,f.sole).dot(n))/n.y-f.previousLift+reserve/m.scale.y
  }
  function blendFoot(leg:Leg,src:Source,player:PlayerCapture){
    const side=leg.side,weight=player.contact[side],f=src.motion[side]
    if(weight>=1)return true
    const pose=player.target
    fkKnee.copy(base).addScaledVector(vector.copy(leg.femur).applyQuaternion(pose['thigh.'+side as JointName]),leg.thighLength)
    ankleFK.copy(fkKnee).addScaledVector(vector.copy(leg.tibia).applyQuaternion(pose['knee.'+side as JointName]),leg.shinLength)
    leg.ankle.lerp(ankleFK,1-weight)
    leg.rotation.slerp(pose['foot.'+side as JointName],1-weight)
    // A late replant can release in the middle of the recording's
    // highest backswing. Recover the missed height over successive ticks.
    const rising=leg.ankle.y>ascent[side]
    if(rising)leg.ankle.y=ascent[side]
    // Height of the tipped heel/forefoot relative to the ankle. A lifted
    // shoe retains the recording. Only a descending tread is pushed up.
    upInShoe.copy(upAxis).applyQuaternion(q.copy(leg.rotation).invert())
    const u=upInShoe
    const clearance=leg.height*u.y+Math.abs(u.x)*.065+Math.max(u.z*.095,-u.z*.20)
    const floor=f.sole.y-f.previousLift
    const reserve=player.mode==='D'?.021*(1-weight):.021
    const dy=player.mode==='D'?shoeRise(leg,src.motion,reserve):floor+clearance+reserve/src.motion.scale.y-leg.ankle.y
    if(dy>0)leg.ankle.y+=dy
    const yaw=src.motion.yawOffset,sn=Math.sin(yaw),cs=Math.cos(yaw)
    const lateral=leg.s*((leg.ankle.x-hip.x)*cs-(leg.ankle.z-hip.z)*sn)
    const dx=.032/src.motion.scale.x-lateral
    if(dx>0){leg.ankle.x+=leg.s*dx*cs;leg.ankle.z-=leg.s*dx*sn}
    return rising||weight>0||dy>0||dx>0
  }
  function feet(src:Source,standing:boolean,player?:PlayerCapture){
    const lastY=player?.pelvisY??NaN,dt=src.motion.elapsed
    if(player){
      if(Number.isFinite(lastY)&&dt>0)hip.y=clamp(hip.y,lastY-2*dt,lastY+1.65*dt)
      const m=src.motion
      lateralAxis.copy(xAxis).applyAxisAngle(upAxis,m.yawOffset)
      const x=hip.dot(lateralAxis),margin=.023/m.scale.x
      const min=footWeight(m,'R',player)===1?m.R.ankle.dot(lateralAxis)+margin:-Infinity
      const max=footWeight(m,'L',player)===1?m.L.ankle.dot(lateralAxis)-margin:Infinity
      hip.addScaledVector(lateralAxis,clamp(x,min,max)-x)
    }
    for(const leg of legs) {
      const f=src.motion[leg.side]
      if(player)player.contact[leg.side]=footWeight(src.motion,leg.side,player)
      ascent[leg.side]=player?.mode==='D'&&!f.onStep&&!f.planted&&dt>0&&Number.isFinite(lastY)?
        leg.ankle.y+8.2*dt/src.motion.scale.y:Infinity
      leg.rotation.copy(f.orientation)
      leg.ankle.set(0,leg.height,0).applyQuaternion(leg.rotation).add(f.sole)
      if(player?.mode==='D'&&!f.planted&&player.contact[leg.side]===1)
        leg.ankle.y+=Math.max(0,shoeRise(leg,src.motion,0))
      base.copy(leg.offset).applyQuaternion(pelvis.delta)
      const d=(leg.ankle.x-base.x-hip.x)**2+(leg.ankle.z-base.z-hip.z)**2
      const max=leg.thighLength+leg.shinLength-.001
      const limit=leg.ankle.y-base.y+Math.sqrt(Math.max(.001,max*max-d))
      // A recovering shoe may still be beyond extension. It cannot
      // drag the pelvis to its next touchdown before bearing weight.
      const cap=player&&!f.planted&&Number.isFinite(lastY)&&dt>0?Math.max(limit,lastY-2*dt):limit
      if(cap<hip.y)hip.y+=(cap-hip.y)*(player?.contact[leg.side]??1)
    }
    for(const leg of legs) {
      const {thighLength:a,shinLength:b,direction,rotation}=leg
      base.copy(leg.offset).applyQuaternion(pelvis.delta).add(hip)
      if(player&&player.contact[leg.side]<1){
        const correction=blendFoot(leg,src,player)
        const safe=leg.s*(fkKnee.dot(lateralAxis)-hip.dot(lateralAxis))>.049/src.motion.scale.x
        if(safe&&!correction){
          recordedLeg(leg,player.target)
          continue
        }
        // The captured swing knee is already in the right place. A small
        // toe clearance needs only the lower segment, not both leg links.
        const ankleOnly=player.mode==='D'?.23:.22*(1-player.influence)
        if(safe&&player.contact[leg.side]<ankleOnly&&(player.mode!=='D'||src.motion[leg.side].normal.y>.998)){
          vector.subVectors(leg.ankle,fkKnee).applyAxisAngle(upAxis,-src.motion.yawOffset)
          const remaining=b*b-vector.x*vector.x-vector.y*vector.y
          if(remaining>0&&Math.abs(vector.z+Math.sqrt(remaining))<.095){
            vector.z=-Math.sqrt(remaining)
            vector.normalize().applyAxisAngle(upAxis,src.motion.yawOffset)
            put(leg.thigh,player.target['thigh.'+leg.side as JointName])
            q2.copy(player.target['knee.'+leg.side as JointName])
            put(leg.knee,q.setFromUnitVectors(pole.copy(leg.tibia).applyQuaternion(q2),vector).multiply(q2))
            put(leg.foot,rotation)
            if(leg.toes)put(leg.toes,rotation)
            continue
          }
        }
      }
      const free=src.motion[leg.side]
      if(player?.mode==='D'&&(standing||free.phase<.50&&free.pitch>0)&&!free.planted&&dt>0){
        // A high recovering shoe cannot snap the knee fully straight in
        // one tick. Spread the last extension over the unweighted descent.
        const prior=vector.copy(leg.femur).applyQuaternion(leg.thigh.delta)
          .angleTo(tmp.copy(leg.tibia).applyQuaternion(leg.knee.delta))
        const flex=Math.max(0,prior-30*dt)
        const r=a*a+b*b+2*a*b*Math.cos(flex)
        const horizontal=(leg.ankle.x-base.x)**2+(leg.ankle.z-base.z)**2
        if(r>horizontal)leg.ankle.y=Math.max(leg.ankle.y,base.y-Math.sqrt(r-horizontal))
      }
      const d=clamp(direction.subVectors(leg.ankle,base).length(),Math.abs(a-b)+.001,a+b-.0001)
      direction.normalize()
      pole.set(standing?leg.s*.054:kneePole(leg.s,src.motion[leg.side].heading),0,1)
      // Carry the residual heading through both leg segments. A shortest
      // swing alone discards twist around an almost vertical thigh.
      q2.setFromAxisAngle(upAxis,src.motion.yawOffset)
      pole.applyQuaternion(q2)
      if(player){
        const weight=player.contact[leg.side]
        vector.copy(leg.femur).applyQuaternion(player.target['thigh.'+leg.side as JointName])
        vector.addScaledVector(direction,-vector.dot(direction))
        // Near full extension even a millimetre can put the projected
        // knee on the opposite side. Prefer the stable forward pole until
        // the take supplies a measurable bend in the same direction.
        const strength=clamp((vector.dot(pole)-.04)/.18,0,1)
        if(strength>0){
          vector.normalize()
          const lateral=leg.s*vector.dot(lateralAxis)
          const alignment=clamp((vector.dot(pole)-.6)/.32,0,1)
          pole.lerp(vector,(1-weight)*strength*alignment*clamp((lateral+.055)/.115,0,1))
        }
      }
      pole.addScaledVector(direction,-pole.dot(direction)).normalize()
      const along=(a*a+d*d-b*b)/(2*d)
      const radius=Math.sqrt(Math.max(0,a*a-along*along))
      kneePoint.copy(base).addScaledVector(direction,along)
      if(player&&radius>.001){
        // Rotate the knee pole in its own solution plane, preserving both
        // segment lengths and the world support point under the sole.
        limitAxis.copy(lateralAxis).multiplyScalar(leg.s)
        const side=vector.subVectors(kneePoint,hip).dot(limitAxis)
        limitAxis.addScaledVector(direction,-limitAxis.dot(direction))
        const length=limitAxis.length()
        if(length>.001){
          limitAxis.multiplyScalar(1/length)
          const need=clamp((.048/src.motion.scale.x-side)/(radius*length),-1,.98)
          const dot=pole.dot(limitAxis)
          if(need>dot)pole.addScaledVector(limitAxis,-dot).normalize().multiplyScalar(Math.sqrt(1-need*need)).addScaledVector(limitAxis,need)
        }
      }
      kneePoint.addScaledVector(pole,radius)
      if(player)q2.copy(player.target['thigh.'+leg.side as JointName])
      put(leg.thigh,q.setFromUnitVectors(pole.copy(leg.femur).applyQuaternion(q2),
        tmp.subVectors(kneePoint,base).normalize()).multiply(q2))
      if(player)q2.copy(player.target['knee.'+leg.side as JointName])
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
  const dressed=figureSurface(root,'Polo')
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

  let fitTreads=bindTreads(root),shoes=figureSurface(root,'Trainers')
  const affected=[...basis.values()]
  let disposed=false
  const driveCar=driverFit({root,joints})
  function applyCapture(player:PlayerCapture,src:Source,state:PersonState,idle:boolean){
    const m=src.motion
    const airborne=src===source&&state.action==='vault'?vault:undefined
    if(airborne)airborne.air(m,state,root,player)
    else{
      player.read(m,src===source&&vault?vault.groundInput(state,m):state)
      if(src===source&&vault&&!vault.recover(state,player,last.time))vault=undefined
    }
    setSockets(player.mode==='D'||player.nativeGround&&!player.measuredSteps?m.activity:0)
    hip.copy(player.position).multiplyScalar(legRatio).add(pelvis.origin)
    const pose=player.nativeGround&&src===source&&direct&&!vault?direct.display(m,hip,player.target):player.target
    put(pelvis,pose.pelvis)
    if(player.nativeGround||player.mode==='B'||player.mode==='D'&&!state.ground&&!state.clearance){
      for(const leg of legs)recordedLeg(leg,pose)
      if(airborne)airborne.fit(direct!,hip,pelvis,m,put,player)
      else if(player.nativeGround&&(state.ground||state.clearance)){
        direct??=new AuthorGround(root,legs)
        direct.apply(m,state,hip,pelvis.delta,put,player)
      }
    }else feet(src,idle,player)
    pelvis.bone.position.copy(hip).sub(pelvis.origin).applyQuaternion(pelvis.inverseParent)
      .divide(pelvis.parentScale).add(pelvis.bindPosition)
    if((player.mode==='C'||player.mode==='D')&&state.ground?.step&&fitTreads?.(m,state.ground)){
      feet(src,idle,player)
      pelvis.bone.position.copy(hip).sub(pelvis.origin).applyQuaternion(pelvis.inverseParent)
        .divide(pelvis.parentScale).add(pelvis.bindPosition)
    }
    player.pelvisY=hip.y
    put(spine,pose.spine)
    if(ribs)put(ribs,pose.ribs)
    put(chest,pose.chest)
    if(neck)put(neck,pose.neck)
    put(head,pose.head)
    for(const leg of legs){
      const s=leg.side
      if(leg.clavicle)put(leg.clavicle,pose['clavicle.'+s as JointName])
      put(leg.shoulder,pose['shoulder.'+s as JointName])
      put(leg.elbow,pose['elbow.'+s as JointName])
      put(leg.hand,pose['hand.'+s as JointName])
      const grip=.065+m.activity*(.095+.7*m.runMix)
      for(const digit of leg.digits){
        q.copy(digit.rest).slerp(digit.closed,grip)
        put(digit.joint,q.premultiply(leg.hand.delta))
      }
    }
  }
  function protectLeap(leg:Leg,room:NonNullable<PersonState['clearance']>){
    const yaw=root.rotation.y,u=Math.sin(yaw),v=Math.cos(yaw),sx=root.scale.x,sz=root.scale.z
    base.copy(leg.offset).applyQuaternion(pelvis.delta).add(hip)
    pole.copy(leg.femur).applyQuaternion(leg.thigh.delta)
    vector.copy(pole)
    if(room.arc(vector,base.x,base.z,leg.thighLength,.104,u,v,sx,sz)){
      q2.setFromUnitVectors(pole,vector)
      put(leg.thigh,q.multiplyQuaternions(q2,leg.thigh.delta))
      put(leg.knee,q.multiplyQuaternions(q2,leg.knee.delta))
    }
    kneePoint.copy(base).addScaledVector(vector,leg.thighLength)
    pole.copy(leg.tibia).applyQuaternion(leg.knee.delta)
    vector.copy(pole)
    // Contact the end of the toe box and heel separately. An upward
    // pointing toe needs less horizontal clearance than a flat shoe.
    tmp.set(0,-.045,.165).applyQuaternion(leg.foot.delta).add(kneePoint)
    const toe=room.arc(vector,tmp.x,tmp.z,leg.shinLength,.092,u,v,sx,sz)
    tmp.set(0,-.045,-.032).applyQuaternion(leg.foot.delta).add(kneePoint)
    const heel=room.arc(vector,tmp.x,tmp.z,leg.shinLength,.082,u,v,sx,sz)
    if(toe||heel)put(leg.knee,q.setFromUnitVectors(pole,vector).multiply(leg.knee.delta))
    put(leg.foot,leg.foot.delta)
  }
  const lastSlide=new Vector3()
  let slideTime=NaN
  function followPanel(src:Source,state:PersonState){
    const dt=state.time-slideTime,p=root.position,m=src.motion
    const locomotion=state.action==='walk'||state.action==='run'||state.action==='idle'||state.action==='jump'
    if(!locomotion||state.reacting||state.ready||!(dt>=0&&dt<.22))m.slide=0
    else if(dt>0&&(state.clearance||m.slide)){
      const target=state.clearance?.tangent(root.rotation.y,p.x-lastSlide.x,p.z-lastSlide.z,m.slide)??0
      m.slide+=clamp(target-m.slide,-10.2*dt,10.2*dt)
    }
    lastSlide.copy(p);slideTime=state.time
  }
  function gatherCapture(m:Source['motion']){
    // The controller predicts the next plant, but an unweighted shoe may
    // still follow the authored swing. Gather from the last rendered sole.
    for(const leg of legs){
      const f=m[leg.side]
      if(f.planted||f.onStep)continue
      const frame=m.yaw-m.yawOffset,floor=f.sole.y-f.previousLift
      vector.set(0,-leg.height,0).applyQuaternion(leg.foot.delta)
        .add(hip).add(base.copy(leg.offset).applyQuaternion(pelvis.delta))
        .addScaledVector(base.copy(leg.femur).applyQuaternion(leg.thigh.delta),leg.thighLength)
        .addScaledVector(base.copy(leg.tibia).applyQuaternion(leg.knee.delta),leg.shinLength)
      f.previousLift=Math.max(0,vector.y-floor)
      f.previous.copy(vector).multiply(m.scale).applyAxisAngle(upAxis,frame).add(m.root)
      // A sprinter points the toes beyond vertical. Derive heading from
      // the lateral edge so that pitch can pass 90° without a half-turn.
      vector.copy(xAxis).applyQuaternion(leg.foot.delta)
      const heading=Math.atan2(-vector.z,vector.x)
      vector.set(0,0,1).applyQuaternion(leg.foot.delta)
      f.previousPitch=Math.atan2(-vector.y,vector.z*Math.cos(heading)+vector.x*Math.sin(heading))
      f.previousYaw=frame+heading
    }
  }
  // The drive rig has no ribs, neck or clavicles. Preserve their visible
  // rotations over the same push-off interval as the main joints.
  const carry=new Map<Joint,Quaternion>()
  function putExtra(link:Joint,value:Quaternion,weight:number){
    const start=weight&&carry.get(link)
    put(link,start?value.slerp(start,weight):value)
  }
  function launchFromCapture(src:Source){
    if(src.landing){
      if(!carry.size)for(const joint of [ribs,neck,...legs.map(l=>l.clavicle)])
        if(joint)carry.set(joint,new Quaternion())
      for(const [joint,rotation] of carry)rotation.copy(joint.delta)
    }
    // JumpLayer takes its initial pose from the motion rig. The independent
    // ground path has deliberately left that rig untouched for every stride.
    const pivot=src.joints.pelvis
    pivot.position.copy(hip).sub(pelvis.origin).divideScalar(legRatio)
    pivot.position.y+=.93
    for(const joint of Object.values(src.joints)){
      const link=links[joint.name]
      if(!link)continue
      const parent=links[joint.parent!.name]
      joint.quaternion.copy(link.delta).multiply(q.copy(link.correction).invert())
      if(parent)joint.quaternion.premultiply(q.copy(parent.correction).multiply(q2.copy(parent.delta).invert()))
    }
  }
  function apply(src:Source,state:PersonState,player=capture){
    // A traffic sweep can stop Walker after it classified this tick as
    // running. Gather the feet instead of playing the preview speed in place.
    if(state.clearance&&state.speed===0&&state.phase===undefined&&(state.action==='run'||state.action==='walk'))
      state={...state,action:'idle'}
    if(src===source)followPanel(src,state)
    const blinkValue=blink(state.time)
    for(const m of morphs)m.weights[m.index]=blinkValue
    const native=player.nativeGround&&(!state.action||state.action==='walk'||state.action==='run'||state.action==='idle')
    if(src===source){
      const t=state.phase
      if(player.nativeGround&&state.action==='vault'&&t!==undefined&&t>=0&&t<=1&&
         (t<1&&Number.isFinite(state.vaultSeconds)&&state.vaultSeconds!>0||t===1&&vault?.flying)){
        if(!vault||!vault.flying||t<vault.phase){
          vault=new VaultTake(links,hip,legRatio,src.motion,state,root)
          src.reset();player.reset()
          direct??=new AuthorGround(root,legs)
          direct.reset()
        }
        return applyCapture(player,src,state,false)
      }
      if(!native||state.phase!==undefined)vault=undefined
    }
    if(native&&!src.landing){
      const returning=src===source&&vault?.flying
      authorClock(src.motion,returning?{...state,phase:0}:state,root,legRatio,player.measuredSteps,player.loadedSteps,player.racing,player.contactGraph,player.pivotSteps,player.pivot)
      if(returning)direct!.resume(src.motion,state,player,links,hip,lastWorld,state.time-last.time)
    }
    else{
      // A fresh jump may interrupt B18 while the feet are still loaded.
      // Its final skin already includes the contact IK and impact fold,
      // which are absent from the underlying stride on the motion rig.
      if(state.action==='jump'&&(src.landing?src.leap?.recovering:player.nativeGround)&&Number.isFinite(src.motion.time))
        launchFromCapture(src)
      if(player.nativeGround)direct?.reset()
      src.motion.travel??=travelPlayer(legRatio)
      src.motion.reach=reach
      if(player.mode==='D'&&state.action==='idle'&&state.ground&&src.motion.moving)gatherCapture(src.motion)
      src.pose(state)
      if(native&&!src.landing){
        authorClock(src.motion,{...state,phase:0},root,legRatio,player.measuredSteps,player.loadedSteps,player.racing,player.contactGraph,player.pivotSteps,player.pivot)
        direct??=new AuthorGround(root,legs)
        direct.resume(src.motion,state,player,links,hip,lastWorld,state.time-last.time)
      }
    }
    const moving=src.motion.moving
    const action=state.action??(moving?(src.motion.running?'run':'walk'):'idle')
    const idle=action==='idle'
    const breath=idle?Math.sin(state.time*1.67)*(1-src.motion.activity):0
    const swing=moving?Math.cos(src.motion.phase*Math.PI*2)*src.motion.activity:0
    if(player.mode!=='A'){
      if((moving||idle)&&!src.landing)return applyCapture(player,src,state,idle)
      player.reset()
    }
    const leap=src.leap,weight=leap?.capture??0
    if(leap&&weight)player.readLeap(leap.frame,weight,action==='jump'?src.motion.slide:src.motion.yawOffset)
    setSockets(0)
    copyJoint(src,pelvis,weight*.67)
    hip.copy(src.joints.pelvis.position)
    hip.y-=.93
    hip.multiplyScalar(legRatio).add(pelvis.origin)
    if(moving||idle){
      // Keep the measured change of height, not the source root's absolute
      // altitude. A long planted stride may already require a lower socket.
      if(leap?.load&&Number.isFinite(leap.contactY)){
        const requested=leap.contactY-leap.landingDrop(-player.position.y*.72)*legRatio
        hip.y+=Math.min(0,requested-hip.y)*leap.load
      }
      feet(src,idle)
      if(leap?.load&&!Number.isFinite(leap.contactY))leap.contactY=hip.y
    }else for(const leg of legs){
      const free=leap?.free??0
      copyJoint(src,leg.thigh,free);copyJoint(src,leg.knee,free);copyJoint(src,leg.foot,free)
      if(action==='jump'&&state.clearance)protectLeap(leg,state.clearance)
      if(leg.toes)put(leg.toes,leg.foot.delta)
    }
    pelvis.bone.position.copy(hip).sub(pelvis.origin).applyQuaternion(pelvis.inverseParent)
      .divide(pelvis.parentScale).add(pelvis.bindPosition)
    if((moving||idle)&&state.ground?.step&&fitTreads?.(src.motion,state.ground)){
      feet(src,idle)
      pelvis.bone.position.copy(hip).sub(pelvis.origin).applyQuaternion(pelvis.inverseParent)
        .divide(pelvis.parentScale).add(pelvis.bindPosition)
    }
    // Apply the impact above the pelvis in the current heading. These
    // joints are absolute, so carry the lean through the retargeted chain.
    const fold=leap?.fold??0,relaunch=leap?.relaunch??0
    if(fold)lateralAxis.copy(xAxis).applyAxisAngle(upAxis,src.motion.yawOffset)
    copyJoint(src,spine,weight*.75,fold?q2.setFromAxisAngle(lateralAxis,fold):undefined)
    if(ribs){
      q.copy(spine.delta).slerp(q2.setFromRotationMatrix(src.joints.chest.matrixWorld),.54)
      if(weight)q.slerp(player.target.ribs,weight*.75)
      if(fold)q.premultiply(q2.setFromAxisAngle(lateralAxis,fold*.875))
      putExtra(ribs,q,relaunch)
    }
    copyJoint(src,chest,weight*.75,fold?q2.setFromAxisAngle(lateralAxis,fold):undefined)
    if(neck){
      q.copy(chest.delta).slerp(q2.setFromRotationMatrix(src.joints.head.matrixWorld),.44)
      if(weight)q.slerp(player.target.neck,weight*.65)
      if(fold)q.premultiply(q2.setFromAxisAngle(lateralAxis,fold*.32))
      putExtra(neck,q,relaunch)
    }
    copyJoint(src,head,weight*.56)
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
        putExtra(leg.clavicle,q.multiply(q2.setFromAxisAngle(zAxis,raise+shrug+rise)),relaunch)
      }
      // Let the outstretched arms close as weight passes over the lead knee.
      const tuck=fold?q2.setFromAxisAngle(
        vector.copy(zAxis).applyAxisAngle(upAxis,src.motion.yawOffset),-leg.s*fold*.82):undefined
      copyJoint(src,leg.shoulder,weight*.85,tuck)
      copyJoint(src,leg.elbow,weight*.85,tuck)
      copyJoint(src,leg.hand,weight*.85,tuck)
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
  function setLocomotion(mode:LocomotionMode){
    if(!isLocomotionMode(mode))throw Error('Unknown locomotion mode')
    if(mode===capture.mode)return
    const native=capture.nativeGround
    capture.mode=mode
    if(native||capture.nativeGround){direct?.reset();source.reset()}
    vault=undefined
    capture.reset()
    last.time=NaN
  }
  function reset(){
    // Confirming or cancelling an edit can change the visible skin
    // without changing the underlying skeleton. Refit it only on a swap.
    const next=figureSurface(root,'Trainers')
    if(next!==shoes){
      shoes=next;fitTreads=bindTreads(root);direct=undefined
      const guest=figureGuest(root)
      for(const leg of legs)leg.patch=shoePatch(guest,leg.side,leg.foot.origin)
    }
    vault=undefined
    capture.reset();direct?.reset()
    source.reset()
    slideTime=NaN;motion.slide=0;setSockets(0)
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
    const brisk=capture.loadedSteps
    const duration=capture.measuredSteps?motionStride(false,motionLevel(speed,brisk),size*legRatio,brisk?speed:undefined,capture.racing)/speed:
      capture.nativeGround?authorStride(action==='run'?1:0,size*legRatio)/speed:size/gaitCadence(action,speed)
    const frames=Math.ceil(duration*hz)
    const src=createMotionRig(root)
    const preview=new PlayerCapture(links)
    preview.mode=capture.mode
    const times=Float32Array.from({length:frames+1},(_,i)=>duration*i/frames)
    const saved=affected.map(j=>j.bone.quaternion.clone()),origin=pelvis.bone.position.clone(),priorSockets=socketWeight
    const liveHip=hip.clone(),liveDeltas=affected.map(j=>j.delta.clone())
    const weights=morphs.map(m=>m.weights[m.index])
    const positions=new Float32Array((frames+1)*3)
    const rotations=affected.map(()=>new Float32Array((frames+1)*4))
    try{
      for(let i=0;i<=frames;i++){
        apply(src,{action,speed,time:times[i],phase:i/frames},preview)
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
      src.motion.travel?.dispose();setSockets(priorSockets)
      hip.copy(liveHip)
      for(let i=0;i<affected.length;i++){
        affected[i].bone.quaternion.copy(saved[i])
        affected[i].delta.copy(liveDeltas[i])
      }
      pelvis.bone.position.copy(origin)
      for(let i=0;i<morphs.length;i++)morphs[i].weights[morphs[i].index]=weights[i]
    }
    const tracks:KeyframeTrack[]=[new VectorKeyframeTrack(pelvis.bone.uuid+'.position',times,positions)]
    if(preview.mode==='D'||preview.nativeGround&&!preview.measuredSteps)for(const {leg,local} of sockets){
      const position=leg.thigh.bindPosition.clone().add(local).toArray()
      tracks.push(new VectorKeyframeTrack(leg.thigh.bone.uuid+'.position',[0,duration],[...position,...position]))
    }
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
       state.vehicle===last.vehicle && state.steer===last.steer && state.ready===last.ready &&
       state.turnRate===last.turnRate && state.lockFeet===last.lockFeet && state.ground===last.ground &&
       state.clearance===last.clearance && state.clearance?.version===lastClearance){
      root.updateWorldMatrix(true,false)
      if(lastWorld.equals(root.matrixWorld))return
    }
    apply(source,state)
    if(state.time===motion.time){
      lastWorld.copy(root.matrixWorld)
      last.time=state.time;last.action=state.action;last.speed=state.speed;last.phase=state.phase
      last.vehicle=state.vehicle;last.steer=state.steer;last.ready=state.ready
      last.turnRate=state.turnRate;last.lockFeet=state.lockFeet;last.ground=state.ground
      last.clearance=state.clearance;lastClearance=state.clearance?.version
    }
  }
  return {
    root,joints,motion,clip,reset,pose,capture,setLocomotion,vaultTake:()=>vault?.clip.id,
    dispose(){if(!disposed){reset();motion.travel?.dispose()}disposed=true}
  }
}
