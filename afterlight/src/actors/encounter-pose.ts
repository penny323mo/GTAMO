import {Quaternion,Vector3,type Bone} from 'three'
import {moves,type EncounterPose} from '../life/encounters-pose.ts'
import {Arm,Chain,chainPose,clamp,mix,rotate,smooth,type Body,type Side} from './encounter-pose-ik.ts'

import {exchange,type ExchangeOptions} from './exchange.ts'
import {createImpactBrace} from './impact-brace.ts'
import type {ResponseOptions} from './npc-response.ts'
import {createDefence} from './defence-take.ts'
import {createReplyMotion} from './reply-contact.ts'
import {createStrikeTake} from './strike-take.ts'
import {createStrikeMotion} from './strike-motion.ts'
import {carryPoint,scoop,THROW_RELEASE,type EncounterCarry} from './encounter-pose-carry.ts'
export {THROW_DURATION,THROW_RELEASE,type EncounterCarry} from './encounter-pose-carry.ts'
const sides=['L','R'] as const
const axis=new Vector3(1,0,0),pole=new Vector3(),target=new Vector3(),rotation=new Quaternion()
function limb(a:Body,side:Side){
  const j=a.joints,frame=j.pelvis!.parent!
  const leg=new Chain(frame,j[`thigh.${side}`]!,j[`knee.${side}`]!,j[`foot.${side}`]!)
  const finger=j[`hand.${side}`]!.getObjectByName((side==='L'?'Left':'Right')+'HandMiddle1')
  return {arm:new Arm(a,frame,side),leg,s:side==='L'?1:-1,finger}
}
function track(bone:Bone){
  return {bone,base:bone.quaternion.clone(),prior:new Quaternion(),from:new Quaternion()}
}

/** Overlay the already sampled locomotion. A drawing pass can reuse the same
 * locomotion tick, so unwrap our exact previous write before reading that pose. */
export function createEncounterPose(actor:Body,options?:ExchangeOptions&ResponseOptions){
  const j=actor.joints,pelvis=j.pelvis!,spine=j.spine!,chest=j.chest!,head=j.head!
  const limbs=sides.map(side=>limb(actor,side))
  const saved:ReturnType<typeof track>[]=[]
  const freeArm=new Set<Bone>()
  j['shoulder.L']!.traverse(node=>{if((node as Bone).isBone)freeArm.add(node as Bone)})
  const legs=new Set([j['thigh.L'],j['thigh.R'],j['knee.L'],j['knee.R'],j['foot.L'],j['foot.R']])
  pelvis.traverse(node=>{if((node as Bone).isBone)saved.push(track(node as Bone))})
  const base=pelvis.position.clone(),last=new Vector3(),from=new Vector3()
  const kick=new Vector3(),priorKick=new Vector3(),fromKick=new Vector3()
  const plant=new Vector3(),priorPlant=new Vector3(),fromPlant=new Vector3()
  let pitch=0,priorPitch=0,fromPitch=0,previous='',elapsed=0,lastPhase=0,wrote=false
  const gloves=limbs.map(({arm,s})=>({chain:arm.chain,s,from:chainPose(),to:chainPose()}))
  function takeArms(){for(const g of gloves)g.chain.capture(g.to)}
  let moving=false,gather=false
  function restore(){
    if(!wrote)return
    if(pelvis.position.equals(last))pelvis.position.copy(base)
    for(const {bone,base,prior} of saved)if(bone.quaternion.equals(prior))bone.quaternion.copy(base)
  }
  function reset(){
    restore()
    moving=gather=false
    front=Infinity;aimedMove=false;wrote=false;previous='';elapsed=lastPhase=priorPitch=0;priorKick.set(0,0,0);priorPlant.set(0,0,0)
  }
  const captures=exchange(options)
  const transfer=createStrikeTake(actor,options)
  const defence=createDefence(actor,limbs)
  const brace=options?.response==='brace'&&defence?createImpactBrace(actor):undefined
  const strike=createStrikeMotion(actor,limbs,kick,captures,transfer.sample,brace)
  const reply=createReplyMotion(actor,limbs)
  const size=new Vector3()
  let front=Infinity,kickSide=-1,aimedMove=false
  function respond(p:EncounterPose){
    const t=p.stagePhase,r=p.stage==='recovery'?1-smooth(0,1,t):1
    const anchor=1-smooth(.02,.25,actor.motion?.speed??0)
    if(p.action==='talk'){
      const beat=Math.sin(p.phase*2*Math.PI),gesture=.5-.5*Math.cos(p.phase*2*Math.PI)
      rotate(spine,.034,.047*beat,0);rotate(head,.067*beat,-.053*beat,.042)
      limbs[0].arm.reach(target.set(.246+.052*gesture,1.04+.164*gesture,.241+.117*gesture),.5*beat-.042,.095,.69,1.11)
      return 1
    }
    if(p.action==='down'){
      const sink=smooth(0,.31,p.phase)
      pelvis.position.add(target.set(.066,-.534,-.196).multiplyScalar(sink))
      rotate(spine,.617*sink,-.047,.072*sink);rotate(chest,.309*sink,0,.037)
      rotate(head,.19*sink,0,0)
      for(const {s,arm} of limbs){
        arm.reach(target.set(.168*s,.44+.032*s,.333),-1.15,.27,.582)
      }
      return r
    }
    if(p.action==='hit'){
      if(brace&&p.blow&&p.phase>0)return brace.reply(p,anchor,limbs)
      const shock=1-.2*smooth(.23,.69,p.phase)
      pelvis.position.z-=.086*anchor;pelvis.position.y-=.065*anchor
      rotate(spine,-.16*shock,-.17,.117);rotate(chest,-.164*shock,-.19,.094)
      rotate(head,-.14*shock,.027,-.09)
      for(const {s,arm} of limbs)arm.reach(target.set(.319*s,1.13-.11*s,.19+.052*s),.375,.56,.74)
      return r
    }
    if(defence&&(p.action==='guard'||p.action==='dodge'))return defence(p,anchor)
    const dodge=p.action==='dodge'?1:0
    pelvis.position.x-=.112*dodge*anchor
    pelvis.position.y-=(.052+.155*dodge)*anchor
    pelvis.position.z-=.048*dodge*anchor
    rotate(spine,.116+.24*dodge,-.061,.264*dodge)
    rotate(chest,.043+.054*dodge,-.127,.13*dodge)
    rotate(head,-.085-.246*dodge,.126,-.256*dodge)
    for(const {s,arm} of limbs){
      arm.reach(target.set(.136*s-.233*dodge,1.435+.017*s-.251*dodge,.286+.027*s+.049*dodge),
        1.196,.974,.415,-s*.17)
    }
    return r
  }
  // Mesh-centred offsets in physical metres. The 8.9 kg bin and vented
  // carrier need two palms. A can is thrown with the right hand alone.
  const centre=new Vector3(),scale=new Vector3(),world=new Vector3()
  const leadStep=new Vector3(),backStep=new Vector3()
  const gripRotation=new Quaternion(),palmRotation=new Quaternion(),gripOffset=new Vector3()
  const halfTurn=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),Math.PI)
  function handle(item:EncounterCarry,s:number,follow=0){
    const bin=item.kind==='bin',handles=item.handles
    return gripOffset.set(s*(handles?.side??1)*((bin?.317:.303)+.052*follow),bin?.286:.102,bin?.02:0)
      .multiplyScalar(handles?.size??1).applyQuaternion(gripRotation).divide(scale)
  }
  // A diagonal handle can sit up to one grip radius beyond the centre.
  // Derive the small remaining trunk lean from the solved arm, keeping
  // the limb lengths fixed and both shoe anchors on their original path.
  const lean=new Vector3(),error=new Vector3(),identity=new Quaternion()
  function reachHandles(item:EncounterCarry,flex:number,grasp:number,down:number,follow=0,coil=0){
    const bin=item.kind==='bin'
    palmRotation.copy(gripRotation)
    if(item.handles?.side===-1)palmRotation.multiply(halfTurn)
    if(flex<1)palmRotation.slerp(identity,1-flex)
    for(let pass=0;pass<3;pass++){
      lean.set(0,0,0)
      for(const {arm,s,finger} of limbs){
        target.copy(centre).add(handle(item,s,follow))
        target.x=mix(s*.254,target.x,flex)
        target.y=mix(.898,target.y,flex)+.079*Math.sin(flex*Math.PI)
        target.z=mix(.076,target.z,flex)
        arm.reach(target,mix(-1.18,-.028,flex)+.096*coil-.428*follow,(bin?.155:.638)*grasp,
          item.pickup?.68+.31*down:.803,0,palmRotation)
        if(item.handles&&finger&&grasp>0&&pass<2){
          arm.chain.capture()
          error.copy(finger.position).applyQuaternion(arm.chain.rotation).add(arm.chain.point).sub(target)
          if(error.lengthSq()>lean.lengthSq())lean.copy(error)
        }
      }
      if(lean.lengthSq()<.000004)break
      pelvis.position.addScaledVector(lean,-grasp)
    }
  }
  // The can stays upright. Put the proximal knuckle outside the
  // cylinder by a hand-sized offset and curl the digits around its side.
  function canGrip(out:Vector3){
    return out.copy(centre).add(pole.set(-.036/scale.x-.031,0,.024))
  }
  function stoop(item:EncounterCarry){
    const {phase:t,distance}=item.pickup!
    const can=item.kind==='can',bin=item.kind==='bin'
    const down=smooth(.055,.45,t)*(1-smooth(.49,.963,t))
    const grasp=smooth(.31,.475,t),up=smooth(.475,1,t)
    const d=distance/scale.z
    const reach=clamp(d-(bin?.586:can?.721:.649),-.12,1.16)
    const low=bin?.773:can?.408:.47
    const anchor=bin?.68:can?.46:.61
    const step=clamp(reach+.13,.08,1.15)
    const stride=smooth(.025,.38,t)*(1-smooth(.61,.992,t))
    leadStep.set(.078*stride,.084*Math.sin(Math.PI*stride),step*.84*stride)
    const trailing=Math.max(0,reach-anchor)
    const trail=smooth(.14,.43,t)*(1-smooth(.55,.88,t))
    backStep.set(-.033*trail,.047*Math.sin(Math.PI*trail),trailing*trail)
    pelvis.position.y=mix(pelvis.position.y-(bin?.037:can?0:.018)*up,low,down)
    pelvis.position.z+=reach*down
    pelvis.position.x+=.042*down
    const bend=bin?.648:can?1.485:1.305
    // Continue the reach through the release pose if the throw was
    // requested mid-scoop. The free elbow travels with the chest.
    const push=item.pickup?.direct?smooth(.68,1,t):0
    rotate(spine,.03+(bend-.12)*down+(bin?.108:can?0:.052)*up+(can?.181:.13)*push,can?.256*push:0,0)
    rotate(chest,.022+.119*down+(can?0:.02)*up+(can?.087:.047)*push,can?.083*down+.294*push:0,0)
    rotate(head,-.73*down-(can?.094:.226)*push,can?-.348*push:0,0)
    if(can&&j['clavicle.R'])rotate(j['clavicle.R'],0,.6*push,0)
    const flex=item.pickup?.direct?scoop(t/.465):smooth(.035,.455,t)
    if(!can)reachHandles(item,flex,grasp,down)
    else{
      const {arm,finger}=limbs[1]
      canGrip(target)
      target.y+=.005*(1-up)/scale.y
      target.x=mix(-.254,target.x,flex)
      target.y=mix(.898,target.y,flex)+.079*Math.sin(flex*Math.PI)
      target.z=mix(.076,target.z,flex)
      const pitch=mix(-1.22,.065,flex),flare=.68+.31*down-.125*push
      arm.reach(target,pitch,.26*grasp,flare)
      if(finger&&grasp>0){
        arm.chain.capture()
        error.copy(finger.position).applyQuaternion(arm.chain.rotation).add(arm.chain.point).sub(target)
        if(error.lengthSq()>.000001){
          pelvis.position.addScaledVector(error,-grasp)
          arm.reach(target,pitch,.26*grasp,flare)
        }
      }
      // Keep the free hand below and ahead of its own shoulder. A
      // ground-space target can cross the elbow pole during the stoop.
      const free=limbs[0].arm
      free.chain.capture()
      const shoulder=free.chain.start,balance=item.pickup?.direct?up:0
      target.set(shoulder.x+.066+.063*balance,shoulder.y-.519+.204*down+.455*balance,
        shoulder.z+.235-.08*down-.037*balance)
      free.reach(target,-1.1+1.275*balance,.14+.39*balance,.76-.25*balance)
    }
    world.copy(centre).applyMatrix4(pelvis.parent!.matrixWorld)
    return 1
  }
  function lift(item:EncounterCarry){
    const t=clamp(item.phase??0),small=item.kind==='can',bin=item.kind==='bin'
    const anchor=1-smooth(.02,.25,actor.motion?.speed??0)
    const support=pelvis.parent!
    support.updateWorldMatrix(true,false)
    scale.setFromMatrixScale(support.matrixWorld)
    if(item.handles)support.getWorldQuaternion(gripRotation).invert().multiply(item.handles.rotation)
    else gripRotation.identity()
    const bob=(pelvis.position.y-.955)*.56
    const {coil,thrust,follow}=carryPoint(centre,item.kind,t,scale,bob)
    if(item.centre)support.worldToLocal(centre.copy(item.centre))
    if(item.pickup)return stoop(item)
    if(small){
      rotate(spine,.027-.052*coil+.184*thrust,.256*thrust-.197*coil,0)
      rotate(chest,.022+.087*thrust,.294*thrust-.281*coil,.07*coil)
      rotate(head,-.094*thrust,-.348*thrust+.245*coil,0)
      // Protract the collarbone with the throwing arm. Locking it down
      // twists the upper arm under the shirt and exposes the shoulder.
      if(j['clavicle.R'])rotate(j['clavicle.R'],0,.6*thrust,0)
      limbs[1].arm.reach(canGrip(target),
        .065-.59*follow,.26-.18*follow,.555+1.18*coil)
      if(item.phase!==undefined&&t>0){
        const assist=smooth(0,.175,t)*(1-smooth(.532,.931,t))
        limbs[0].arm.reach(target.set(.245+.094*thrust,.876+.325*assist+.127*thrust,.152+.249*coil+.035*thrust),
          -.976+.941*assist+.21*thrust,.53,.51)
      }
    }else{
      const dip=(bin?.037:.018)+.067*coil-.019*thrust
      pelvis.position.y-=anchor*dip;pelvis.position.z+=anchor*(.052*thrust-.029*coil)
      rotate(spine,(bin?.138:.082)+.092*coil+.13*thrust,0,0)
      rotate(chest,.042+.047*thrust,0,0)
      rotate(head,-.13-.096*thrust,0,0)
      reachHandles(item,1,1,0,follow,coil)
    }
    world.copy(centre).applyMatrix4(support.matrixWorld)
    return 1-smooth(.686,1,t)
  }
  const watch={action:'watch' as const,elapsed:0}
  function apply(dt:number,p?:EncounterPose,carry?:EncounterCarry,alert=false):Vector3|undefined{
    const name=carry?.kind??p?.action??(alert&&defence?'watch':'')
    if(!name&&!wrote){
      // Remember the arms as drawn, including the landing fold. A 30 Hz
      // presentation can skip the first grounded tick after the jump.
      moving=transfer.status==='cmu'&&((actor.motion?.speed??0)>1||actor.capture?.clip==='B18')
      if(moving)for(const g of gloves)g.chain.capture(g.from)
      return
    }
    restore()
    // Two taps can produce consecutive moves of the same type with no
    // intervening idle tick. Only talk and a held guard are cyclic.
    const phase=carry?.phase??p?.phase??0
    // A retreating resident releases the aim. Carry the current stance
    // into the untargeted arc without snapping the head or the lead foot.
    const lost=aimedMove&&name===previous&&phase>=lastPhase&&!p?.contact&&
      (name==='strike'||p?.obstacle===undefined)
    aimedMove=(name==='kick'||name==='strike')&&!!p?.contact
    const changed=lost||previous!==name||(phase<lastPhase&&name!=='talk'&&name!=='guard')
    lastPhase=phase
    const delta=Number.isFinite(dt)?clamp(dt,0,.25):0
    if(changed){
      gather=moving&&name==='strike'&&!p?.offhand&&!p?.bodyHook&&!!p?.contact&&!('reply' in p.contact)
      moving=false
      elapsed=0;from.copy(wrote?last:pelvis.position)
      fromKick.copy(priorKick);fromPitch=priorPitch;fromPlant.copy(priorPlant)
    }
    elapsed+=delta
    // Blend the lead into its guard before the range step peaks. Residents
    // use a separate reply path and retain their own timing.
    const lead=name==='strike'&&p?.contact&&limbs[1].finger
    const span=carry?.pickup?.direct ? .055 : lead ? .095 :
      name==='counter'||name==='hit'||name==='dodge'?.086:name==='down'?.194:.126
    const alpha=smooth(0,span,elapsed)
    // A recoil reaches the shoulders before a raised foot can plant.
    const legAlpha=fromKick.lengthSq()>1e-8?smooth(0,.172,elapsed):alpha
    if(!name&&alpha===1&&legAlpha===1){wrote=false;previous='';priorKick.set(0,0,0);priorPlant.set(0,0,0);priorPitch=0;return}
    base.copy(pelvis.position)
    for(const b of saved){
      b.base.copy(b.bone.quaternion)
      if(changed)b.from.copy(wrote?b.prior:b.base)
    }
    for(const {leg} of limbs)leg.capture()
    kick.set(0,0,0);plant.set(0,0,0);pitch=0
    let weight=1
    if(carry)weight=lift(carry)
    else if(p){
      if(name==='strike'||name==='kick'||name==='counter'){
        const response=reply(p),motion=response??strike(p,gather&&p.stage==='windup'?takeArms:undefined)
        pitch=motion.pitch
        // The lead step uses the same recovery as a raised shoe. Preserve
        // its last world offset when the attack is interrupted.
        if(motion.advance>0){
          kick.set(0,motion.lift,motion.advance)
          kickSide=1
        }
        // Keep lowering the same shoe if hit or interrupted mid-kick.
        if(name==='kick')kickSide=motion.side
        if(name==='kick'||response)plant.set(0,motion.raise,motion.plant)
      }else weight=respond(p)
    }else if(name==='watch'&&defence){
      watch.elapsed=elapsed
      weight=defence(watch,1)
    }
    pelvis.position.lerp(base,1-weight).lerp(from,1-alpha)
    // The stop is already loading the hips. Introduce the extra crouch
    // over the first half of the jab wind-up without delaying the fist.
    if(name==='strike'&&actor.capture?.finishingBrake&&elapsed<.08)
      pelvis.position.y=mix(base.y,pelvis.position.y,smooth(0,.08,elapsed))
    kick.lerp(fromKick,1-legAlpha);pitch=mix(fromPitch,pitch,legAlpha)
    plant.lerp(fromPlant,1-legAlpha)
    const free=smooth(0,.144,carry?.phase??0)
    const assist=carry?.kind!=='can'?1:carry.pickup?mix(1,free,smooth(.77,1,carry.pickup.phase)):free
    for(const b of saved)if(!legs.has(b.bone)){
      const influence=assist<1&&freeArm.has(b.bone)?weight*assist:weight
      if(influence<1)b.bone.quaternion.slerp(b.base,1-influence)
      if(alpha<1)b.bone.quaternion.slerp(b.from,1-alpha)
    }
    if(gather&&p?.stage==='windup'){
      // The lead hand rejoins the recorded drive before extension. Let
      // the cover rise throughout the wind-up. Contact itself is untouched.
      const phase=p.stagePhase+1/moves.strike[0]
      for(const g of gloves)g.chain.blendPose(g.from,g.to,smooth(0,g.s>0?1:.60,phase))
    }
    // Preserve clearance through the last arc back to idle, too.
    if(name&&name!=='watch')front=p?.obstacle===undefined?Infinity:
      Math.max(.075,(p.obstacle-.074)/pelvis.parent!.getWorldScale(size).z)
    if(Number.isFinite(front))for(const {arm} of limbs)arm.limitFront(front)
    if(!pelvis.position.equals(base)||kick.lengthSq()>1e-9){
      for(const {leg,s} of limbs){
        const hit=s===kickSide&&kick.lengthSq()>1e-9
        target.copy(leg.point);rotation.copy(leg.rotation)
        if(carry?.pickup)target.add(s>0?leadStep:backStep)
        if(hit){target.add(kick);rotation.multiply(rotationAux.setFromAxisAngle(axis,pitch))}
        if(s!==kickSide)target.add(plant)
        if(s<0&&name==='strike'&&p?.contact&&!p.offhand&&!p.bodyHook)brace?.support(target,rotation)
        leg.solve(target,rotation,pole.set(s*.045,hit?kick.y*.94:0,1))
      }
    }
    for(const b of saved)b.prior.copy(b.bone.quaternion)
    last.copy(pelvis.position);priorKick.copy(kick);priorPitch=pitch;wrote=true;previous=name
    priorPlant.copy(plant)
    if(carry&&(carry.phase??0)<=THROW_RELEASE)return world
  }
  const rotationAux=new Quaternion()
  // Pose-free scale only. Never read last frame's hand or root position.
  function measure(out:Vector3){return pelvis.parent!.getWorldScale(out)}
  return {apply,reset,measure,strikeStatus:transfer.status,takes:captures.takes,sampleTake:captures.sample,sequence:captures.sequence,sequenceStatus:captures.sequenceStatus}
}
