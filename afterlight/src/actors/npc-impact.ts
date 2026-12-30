import {Matrix4,Quaternion,Sphere,Vector3,type Bone,type SkinnedMesh} from 'three'
import {absorbHit,reactHand,reactionTake,rollBody} from './reaction-take.ts'
import {fistReaction} from './exchange-sequence.ts'
import {receiveBlow} from './exchange.ts'
import {createImpactBrace} from './impact-brace.ts'
import {createNpcResponse} from './npc-response.ts'
import {npcFloorTake,type NpcImpactOptions} from './npc-floor-take.ts'
import {takeRebound} from './throw-response.ts'
import {createEncounterPose,type EncounterCarry} from './encounter-pose.ts'
import {Chain,clamp,mix,rotate,smooth,type Body} from './encounter-pose-ik.ts'
import type {GroundSample} from './locomotion.ts'
import {moves,pose,type EncounterPose} from '../life/encounters-pose.ts'
export type {NpcImpactOptions} from './npc-floor-take.ts'

/** A resident is held at the point of contact by Traffic. Move the articulated
 * body around its feet, never the route, collision origin or mesh scale. */
export function createNpcEncounterPose(actor:Body,options?:NpcImpactOptions){
  const floorTake=npcFloorTake(actor,options)
  const response=createNpcResponse(actor,options)
  const impactBrace=options?.response==='brace'?createImpactBrace(actor):undefined
  const normal=createEncounterPose(actor,options),bones=actor.joints
  const fists=normal.sequence?fistReaction(actor,normal.sequence):undefined
  const knockback=receiveBlow(actor,normal.sampleTake)
  const hip=bones.pelvis!,spine=bones.spine!,chest=bones.chest!,head=bones.head!
  const frame=hip.parent! as SkinnedMesh
  const standing=frame.boundingSphere,fallen=new Sphere(new Vector3(0,.79,-.36),floorTake.sample?1.59:1.53)
  const limbs=(['L','R'] as const).map(side=>{
    const s=side==='L'?1:-1
    const arm=new Chain(frame,bones[`shoulder.${side}`]!,bones[`elbow.${side}`]!,bones[`hand.${side}`]!)
    const leg=new Chain(frame,bones[`thigh.${side}`]!,bones[`knee.${side}`]!,bones[`foot.${side}`]!)
    const palm=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(
      new Vector3(0,s,0),new Vector3(0,0,-1),new Vector3(-s,0,0)))
    return {s,leg,arm,palm,grip:arm.end.getObjectByName('grip.'+side)!}
  })
  // Project each rear torso vertex onto the floor from its original bind
  // weights. A sling bag can contact the ground before the coat or waist.
  // Surface supplies two bind weights. Refresh the candidates on LOD change.
  const indices=[hip,spine,chest].map(b=>frame.skeleton.bones.indexOf(b))
  const rows:Matrix4[]=[]
  for(const i of indices)rows[i]=new Matrix4()
  const rear:number[]=[]
  let shape:typeof frame.geometry|undefined
  function supportHeight(){
    const g=frame.geometry,{position,skinIndex:ids,skinWeight:w}=g.attributes
    if(g!==shape){
      shape=g;rear.length=0
      for(let i=0;i<position.count;i++){
        if(position.getZ(i)<=0&&rows[ids.getX(i)]&&(!w.getY(i)||rows[ids.getY(i)]))rear.push(i)
      }
    }
    const [a,b,c]=indices
    rows[a].makeRotationFromQuaternion(hip.quaternion)
    rows[b].makeRotationFromQuaternion(spine.quaternion).setPosition(spine.position).premultiply(rows[a])
    rows[c].makeRotationFromQuaternion(chest.quaternion).setPosition(chest.position).premultiply(rows[b])
    for(const i of indices)rows[i].multiply(frame.skeleton.boneInverses[i])
    let bottom=0
    for(const i of rear){
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
      const f=rows[ids.getX(i)].elements
      let h=w.getX(i)*(f[1]*x+f[5]*y+f[9]*z+f[13])
      if(w.getY(i)){
        const r=rows[ids.getY(i)].elements
        h+=w.getY(i)*(r[1]*x+r[5]*y+r[9]*z+r[13])
      }
      bottom=Math.min(bottom,h)
    }
    return .002-bottom
  }
  const saved:{bone:Bone;base:Quaternion;written:Quaternion;entry?:Quaternion}[]=[]
  hip.traverse(node=>{
    const bone=node as Bone
    if(bone.isBone)saved.push({bone,base:new Quaternion(),written:new Quaternion(),
      entry:/^(shoulder|elbow|hand)\./.test(bone.name)?new Quaternion():undefined})
  })
  const start=new Vector3(),last=new Vector3(),target=new Vector3(),pole=new Vector3(),q=new Quaternion()
  let entering=false,applied=false,recoilTime=-1,prop:ReturnType<typeof takeRebound>,lastHit=-1
  let previous:EncounterPose|undefined
  // StreetLife can redraw a frame without sampling locomotion again.
  function restore(){
    if(!applied)return
    if(hip.position.equals(last))hip.position.copy(start)
    for(const item of saved)if(item.bone.quaternion.equals(item.written))item.bone.quaternion.copy(item.base)
    if(frame.boundingSphere===fallen)frame.boundingSphere=standing
    applied=false
  }
  function reset(){
    restore();response?.reset();floorTake.reset?.();normal.reset();entering=false;recoilTime=-1;previous=undefined
    takeRebound(frame);prop=undefined;lastHit=-1
  }

  function floor(ground:GroundSample|undefined,x:number,z:number){
    if(!ground)return 0
    const a=actor.root.rotation.y,c=Math.cos(a),s=Math.sin(a),pos=actor.root.position
    const px=x*frame.scale.x,pz=z*frame.scale.z
    const h=ground(pos.x+px*c+pz*s,pos.z+pz*c-px*s)
    return h!=null&&Number.isFinite(h)?(h-pos.y)/frame.scale.y:0
  }

  const pulse=new Quaternion()
  // Preserve a new recoil relative to the ongoing lift, before floor
  // and wall constraints. The hip and legs keep the loaded stance.
  // The head turns immediately. Split spine and chest rotation over
  // the two poses so the rising and recoiling arcs do not add a snap.
  function flinch(bone:Bone,target:Quaternion){
    const item=saved.find(item=>item.bone===bone)!
    // A side hit can turn the spine almost half a radian over the
    // rise. Limit its additive part smoothly to .18 rad per joint.
    const share=bone===head?1:.5/Math.hypot(1,item.base.angleTo(item.written)/.36)
    q.copy(item.base).slerp(item.written,share)
    target.multiply(pulse.copy(item.base).invert().multiply(q))
  }
  function drawFloor(t:number,u:number,long:boolean,ground?:GroundSample,hit=false){
    if(!floorTake.sample)return
    // A thrown object can interrupt the last loaded step. Retain the
    // pre-impact base when the new flinch has already written the joints.
    if(!applied){
      for(const item of saved)item.base.copy(item.bone.quaternion)
      start.copy(hip.position)
    }
    if(!floorTake.sample(t,u,floor,ground,long,hit&&applied?flinch:undefined))return
    const angle=floorTake.angle(t,u)
    fallen.center.set(-.36*Math.sin(angle),.79,-.36*Math.cos(angle)).add(floorTake.offset)
    frame.boundingSphere=fallen
    last.copy(hip.position)
    for(const item of saved)item.written.copy(item.bone.quaternion)
    applied=true
  }
  function apply(dt:number,p?:EncounterPose,carry?:EncounterCarry,ground?:GroundSample){
    const result=render(dt,p,carry,ground)
    if(!carry&&p?.riseTick!==undefined)drawFloor(1,clamp((p.riseTick-110)/90),true,ground,p.action==='hit')
    return result
  }
  function render(dt:number,p?:EncounterPose,carry?:EncounterCarry,ground?:GroundSample){
    restore();response?.restore()
    const rebound=takeRebound(frame)
    if(carry||p?.action!=='hit'||p.recoil!==undefined||p.phase<lastHit)prop=undefined
    else if(rebound)prop=rebound
    lastHit=p?.action==='hit'?p.phase:-1
    const prior=previous
    previous=carry?undefined:p
    if(previous?.action!=='down'){entering=false;if(previous?.riseTick===undefined)floorTake.reset?.()}
    if(carry||!p||p.action!=='hit'&&p.action!=='down'){
      recoilTime=-1
      const value=normal.apply(dt,p,carry)
      response?.apply(dt,carry?undefined:p)
      return value
    }
    // A resident hit in an exchange folds into a guard. Keep this base
    // through the next counterswing so their arms never reset to idle.
    const cover=p.action==='hit'&&p.recoil!==undefined,side=p.recoil??1
    // A draw spanning the interrupted reply and the first impact must
    // blend from the last windup tick, not an older pose. Only one tick
    // belongs to the new reaction. Never advance into an unseen attack.
    const tick=1/60
    let reaction=dt
    if(prior?.action==='strike'&&p.phase===0&&dt>=2*tick-1e-7){
      const [lead,active,out]=moves.reply
      const age=prior.phase*(lead+active+out)+Math.round(dt/tick)-1
      // The returning resident can be caught during the recovery step.
      // On a slow display account for the last unshown step before the
      // guard captures its incoming pose, exactly as on a 60 Hz display.
      const returning=p.blow&&prior.contact&&'reply' in prior.contact&&age<lead+active+out
      if(age<lead||returning){
        normal.apply(dt-tick,{...prior,...pose('strike',prior.yaw,age,lead,active,out)})
        reaction=tick
      }
    }
    normal.apply(reaction,cover?{...p,action:'guard',stage:'active',stagePhase:0}:undefined)
    const down=p.action==='down'
    // Above 60 Hz the same simulation sample can be drawn twice. Advance
    // at display cadence without predicting the next impact. A skipped
    // draw catches up immediately to within one simulation tick.
    const contactTicks=6
    const age=p.phase*contactTicks/p.activeEnd
    if(cover){
      const elapsed=clamp(dt*60,0,1)
      recoilTime=recoilTime<0||age<recoilTime||elapsed>=1?age:
        clamp(recoilTime+elapsed,age-1+elapsed,age)
    }else recoilTime=-1
    const phase=cover?clamp(recoilTime/contactTicks):p.stage==='recovery'?1:clamp(p.stagePhase)
    // A broad rim meets the forearm before the body. Begin the flinch on
    // this confirmed hit, and reach maximum recoil at the original tick.
    const t=prop?.kind==='bin'?.265+.735*phase:phase
    const u=cover?clamp((recoilTime-contactTicks)/(contactTicks/p.activeEnd-contactTicks)):
      p.stage==='recovery'?clamp(p.stagePhase):0
    response?.apply(dt,p,t,u)
    if(down&&floorTake.sample)return drawFloor(t,u,p.activeEnd===110/200,ground)
    // Keep the actual contact pose while the normal layer releases its
    // guard. Blending toward its moving arms here drops both wrists to
    // the waist only to lift them back to the chest as the fall takes over.
    if(down&&t===0&&(prior?.action==='guard'||prior?.action==='strike'||
       prior?.action==='hit'&&prior.recoil!==undefined)){
      entering=true
      for(const {bone,entry} of saved)entry?.copy(bone.quaternion)
    }
    if(t===0||u===1)return
    const take=prop?undefined:reactionTake(down,!cover||!!p.bodyHook,t,u)
    for(const item of saved)item.base.copy(item.bone.quaternion)
    start.copy(hip.position)
    for(const {leg,arm} of limbs){leg.capture();arm.capture()}

    // Contact reaches the ribs before the hips yield. The pelvis hits first,
    // then the shoulders roll back. On the return the palms stay planted
    // through the first push, until the chest has moved over the feet.
    const shock=down?smooth(0,.066,t)*(1-smooth(.086,.30,t)):
      smooth(0,.9,t)*(1-smooth(0,1,u))*(prop?.kind==='crate'?.77:1)
    const drop=down?smooth(.052,.356,t)*(1-smooth(.255,.963,u)):0
    const lean=down?smooth(.074,.368,t)*(1-smooth(.11,.405,u)):0
    const roll=down?smooth(.346,.535,t)*(1-smooth(0,.255,u)):0
    const push=down?smooth(.145,.493,u)*(1-smooth(.5,.968,u)):0
    const brace=down?smooth(.12,.351,t)*(1-smooth(.205,.558,u)):0
    const breath=roll*.006*Math.sin((t-1)*Math.PI*4)
    if(down)frame.boundingSphere=fallen
    const floorY=drop&&ground?Math.max(floor(ground,0,-.46),floor(ground,0,-.82),floor(ground,0,-1.19),
      floor(ground,-.12,-.74),floor(ground,.12,-.74)):0
    // Pull the elbows away from a broad object as the resident pivots.
    // The incoming direction stays in world space throughout the turn.
    const impactYaw=(prop?.sourceYaw??p.yaw)-actor.root.rotation.y
    const back=prop?Math.cos(impactYaw):1,lateral=prop?Math.sin(impactYaw):0
    hip.position.set(mix(start.x-.045*side*shock,0,drop),start.y-.081*shock,
      mix(start.z-.112*shock,-.462,drop))
    if(prop){
      hip.position.x=start.x-.15*lateral*shock
      hip.position.z=start.z-.15*back*shock
    }
    hip.quaternion.slerp(q.identity(),drop)
    rotate(hip,-.72*lean-.55*roll+.32*push,-.08*side*shock,.064*side*shock)
    spine.quaternion.slerp(q.identity(),drop)
    chest.quaternion.slerp(q.identity(),drop)
    head.quaternion.slerp(q.identity(),drop)
    if(take&&!down){
      // The local guard leans forward more than the source neutral stance.
      if(cover)rotate(spine,-(p.bodyHook?.21:.168)*shock,0,0)
      absorbHit(take,spine,chest,head,t,side,!!p.bodyHook)
    }
    else{
      rotate(spine,-.236*shock-.246*lean-.073*roll+.39*push+breath,-.227*side*shock,.137*side*shock)
      rotate(chest,-.194*shock+.107*lean-.114*roll+.139*push,-.121*side*shock,-.053*side*shock)
      rotate(head,-.115*shock+.25*lean+.048*roll-.45*push,.135*side*shock+.097*roll,-.068*side*shock)
      if(take)rollBody(take,spine,chest,head,t,u,-.859*lean-.737*roll)
    }
    if(prop)rotate(spine,.34*(1-back)*shock,0,.30*lateral*shock)
    // Let the pelvis yield first, then close the arms over the ribs.
    // Keep the existing hit envelope and the same planted leg targets.
    const fold=cover&&p.bodyHook?shock:0
    // Absorb the impulse at the hips before returning to the guard. The
    // high hand stays at the temple while the near arm covers the flank.
    if(cover)hip.position.z-=.149*shock+.042*fold
    const absorbed=cover&&response?.absorb(t,!!p.blow)
    const punch=cover&&!p.blow&&fists?.begin(side,!!p.bodyHook,t,u)
    const strong=cover&&p.blow&&knockback.yieldBody(p.blow,t,u,side)
    if(absorbed)response!.turn(absorbed)
    if(cover)impactBrace?.absorb(p,t,u)
    if(drop)hip.position.y=mix(hip.position.y,supportHeight()+floorY,drop)
    const reach=down?smooth(.039,.20,t)*(1-smooth(.553,.977,u)):0
    for(const {s,leg,arm,palm,grip} of limbs){
      leg.solve(leg.point,leg.rotation,pole.set(s*mix(.01,.28,drop),drop,1))
      const outward=(cover?.042+.025*s*side:.137+.021*s)*shock+.165*reach
      const x=s*(.369+.017*s),z=-.632+.032*s
      target.copy(arm.point)
      target.x+=s*outward
      target.y+=(cover?-.067-.024*s*side:.211-.063*s)*shock+(.036+.038*s)*reach-.416*drop
      target.z+=(cover?-.375-.053*s*side:.139+.046*s)*shock+.395*push
      if(prop){
        target.x=arm.point.x+(s*.016-lateral*.145)*shock
        target.y=arm.point.y+.133*shock
        target.z=arm.point.z-back*.169*shock
      }
      if(fold){
        target.x-=s*.083*fold
        target.y-=(.133+.082*s*side)*fold
        target.z+=.156*fold
      }
      if(take)reactHand(take,target,s,side,t,u,down)
      if(punch)fists!.hand(target,s)
      if(strong)knockback.hands(target,s,side)
      if(brace)target.lerp(pole.set(x,.038+floor(ground,x,z),z),brace)
      q.copy(arm.rotation).slerp(palm,brace)
      // Ease into extension so the elbow doesn't snap straight near the
      // chain limit. Keep its pole outside the ribs throughout the push.
      arm.capture()
      if(cover)impactBrace?.hand(target,s,arm.start)
      const d=target.distanceTo(arm.start)
      if(d>.516)target.lerp(arm.start,1-(.516+.037*Math.tanh((d-.516)/.037))/d)
      arm.solve(target,q,pole.set(s*(.22+.76*reach),-1+1.45*brace,-.68))
      grip.rotation.z*=1-brace
    }
    const blend=down?smooth(.008,.096,t)*(1-smooth(.79,.98,u)):smooth(0,prop?1:.84,t)*(1-smooth(.54,1,u))
    if(blend<1)for(const {bone,base,entry} of saved)if(entry){
      bone.quaternion.slerp(entering&&u===0?entry:base,1-blend)
    }
    last.copy(hip.position)
    for(const item of saved)item.written.copy(item.bone.quaternion)
    applied=true
  }
  return {apply,measure:normal.measure,takes:normal.takes,floorStatus:floorTake.status,
    responseStatus:options?.response??'prior',get responseCount(){return response?.count??0},reset,dispose:reset}
}
