import {Quaternion,Vector3,type Bone} from 'three'
import type {EncounterPose} from '../life/encounters-pose.ts'
import {Arm,Chain,clamp,mix,rotate,smooth,type Body,type Side} from './encounter-pose-ik.ts'

import {carryPoint,THROW_RELEASE,type EncounterCarry} from './encounter-pose-carry.ts'
export {THROW_DURATION,THROW_RELEASE,type EncounterCarry} from './encounter-pose-carry.ts'
const sides=['L','R'] as const
const axis=new Vector3(1,0,0),pole=new Vector3(),target=new Vector3(),rotation=new Quaternion()
function limb(a:Body,side:Side){
  const j=a.joints,frame=j.pelvis!.parent!
  const leg=new Chain(frame,j[`thigh.${side}`]!,j[`knee.${side}`]!,j[`foot.${side}`]!)
  return {arm:new Arm(a,frame,side),leg,s:side==='L'?1:-1}
}
function track(bone:Bone){
  return {bone,base:bone.quaternion.clone(),prior:new Quaternion(),from:new Quaternion()}
}

/** Overlay the already sampled locomotion. A drawing pass can reuse the same
 * locomotion tick, so unwrap our exact previous write before reading that pose. */
export function createEncounterPose(actor:Body){
  const j=actor.joints,pelvis=j.pelvis!,spine=j.spine!,chest=j.chest!,head=j.head!
  const limbs=sides.map(side=>limb(actor,side))
  const saved:ReturnType<typeof track>[]=[]
  const freeArm=new Set<Bone>()
  j['shoulder.L']!.traverse(node=>{if((node as Bone).isBone)freeArm.add(node as Bone)})
  const legs=new Set([j['thigh.L'],j['thigh.R'],j['knee.L'],j['knee.R'],j['foot.L'],j['foot.R']])
  pelvis.traverse(node=>{if((node as Bone).isBone)saved.push(track(node as Bone))})
  const base=pelvis.position.clone(),last=new Vector3(),from=new Vector3()
  const kick=new Vector3(),priorKick=new Vector3(),fromKick=new Vector3()
  let pitch=0,priorPitch=0,fromPitch=0,previous='',elapsed=0,lastPhase=0,wrote=false
  function restore(){
    if(!wrote)return
    if(pelvis.position.equals(last))pelvis.position.copy(base)
    for(const {bone,base,prior} of saved)if(bone.quaternion.equals(prior))bone.quaternion.copy(base)
  }
  function reset(){
    restore()
    wrote=false;previous='';elapsed=lastPhase=priorPitch=0;priorKick.set(0,0,0)
  }
  function strike(p:EncounterPose){
    const kind=p.action,t=p.stagePhase
    const lead=p.stage==='windup',live=p.stage==='active'
    const force=lead?smooth(kind==='counter'?.11:.4,1,t):live?1-.065*smooth(.66,1,t):.935*(1-smooth(0,.58,t))
    const chamber=lead?Math.sin(t*Math.PI):0
    const stance=p.stage==='recovery'?1-smooth(.49,1,t):1
    const forward=kind==='strike'?1:kind==='counter'?-1:0
    const lift=kind==='kick'?(lead?smooth(.07,.69,t):live?1:1-smooth(.32,.92,t)):0
    const reach=force*Math.abs(forward)
    const anchor=1-smooth(.08,.46,actor.motion?.speed??0)
    pelvis.position.x+=.082*lift
    pelvis.position.y-=anchor*(.044*stance+.046*reach+.017*lift)
    pelvis.position.z+=anchor*(.135*reach+.053*lift-.023*chamber)
    rotate(spine,.097*stance+.171*reach-.201*lift,.18*forward*(force-.32*chamber),.095*lift)
    rotate(chest,.045*stance+.108*reach-.127*lift,.48*forward*(force-.51*chamber)+.22*lift,0)
    rotate(head,-.089*stance-.176*reach+.154*lift,-.52*forward*force-.21*lift,-.079*lift)
    for(const {s,arm} of limbs){
      const contact=s===-forward?force:0
      const x=s*mix(.188+.049*chamber+.104*lift,.036,contact)
      const y=mix(1.423-.042*chamber-.142*lift,forward>0?1.354:1.417,contact)
      const z=mix(.249-.051*chamber+.061*lift,forward>0?.948:.994,contact)
      arm.reach(target.set(x,y,z),mix(1.17,.035,contact),.973,.47+.16*chamber,-s*.34*contact)
    }
    if(lift>0){
      kick.set(-.028*lift,.473*lift+.282*force,.246*lift+.651*force)
      pitch=.62*lift-1.19*force
    }
    return stance
  }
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
      const shock=1-.2*smooth(.23,.69,p.phase)
      pelvis.position.z-=.086*anchor;pelvis.position.y-=.065*anchor
      rotate(spine,-.16*shock,-.17,.117);rotate(chest,-.164*shock,-.19,.094)
      rotate(head,-.14*shock,.027,-.09)
      for(const {s,arm} of limbs)arm.reach(target.set(.319*s,1.13-.11*s,.19+.052*s),.375,.56,.74)
      return r
    }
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
    rotate(spine,.03+(bend-.12)*down+(bin?.108:can?0:.052)*up,0,0)
    rotate(chest,.022+.119*down+(can?0:.02)*up,can?.083*down:0,0)
    rotate(head,-.73*down,0,0)
    const flex=smooth(.035,.455,t)
    for(const {arm,s} of limbs){
      const right=s<0
      if(can&&!right){
        arm.reach(target.set(.249+.117*down,.89-.42*down,.075+(reach+.208)*down),-1.1,.14,.76)
        continue
      }
      const offset=can?-.039:.303*s
      const elevation=can?.016*(1-up):bin?.286:.102
      target.copy(centre)
      target.x+=offset/scale.x;target.y+=elevation/scale.y
      if(bin)target.z+=.02/scale.z
      target.x=mix(s*.254,target.x,flex)
      target.y=mix(.898,target.y,flex)+.079*Math.sin(flex*Math.PI)
      target.z=mix(.076,target.z,flex)
      const pitch=can?mix(-1.22,.14,up):mix(-1.18,-.028,flex)
      arm.reach(target,pitch,(can?.61:bin?.552:.638)*grasp,.68+.31*down)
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
    const sy=scale.y,sz=scale.z,sx=scale.x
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
      if(j['clavicle.R'])rotate(j['clavicle.R'],0,.526*thrust,0)
      limbs[1].arm.reach(target.copy(centre).addScaledVector(pole.set(-1,0,0),.039/sx),
        .14+1.03*coil+.214*thrust-.59*follow,.61-.53*follow,.555+1.18*coil)
      if(item.phase!==undefined&&t>0){
        const assist=smooth(0,.175,t)*(1-smooth(.532,.931,t))
        limbs[0].arm.reach(target.set(.245+.094*thrust,.876+.325*assist+.127*thrust,.152+.249*coil+.035*thrust),
          -.976+.941*assist+.21*thrust,.53,.51)
      }
    }else{
      const centreLift=bin?.286:.102
      const dip=(bin?.037:.018)+.067*coil-.019*thrust
      pelvis.position.y-=anchor*dip;pelvis.position.z+=anchor*(.052*thrust-.029*coil)
      rotate(spine,(bin?.138:.082)+.092*coil+.13*thrust,0,0)
      rotate(chest,.042+.047*thrust,0,0)
      rotate(head,-.13-.096*thrust,0,0)
      for(const {s,arm} of limbs){
        target.set(s*(.303+.052*follow)/sx,centre.y+centreLift/sy,centre.z+(bin?.02:0)/sz)
        arm.reach(target,-.028+.096*coil-.428*follow,bin?.552:.638,.803)
      }
    }
    world.copy(centre).applyMatrix4(support.matrixWorld)
    return 1-smooth(.686,1,t)
  }
  function apply(dt:number,p?:EncounterPose,carry?:EncounterCarry):Vector3|undefined{
    const name=carry?.kind??p?.action??''
    if(!name&&!wrote)return
    restore()
    // Two taps can produce consecutive moves of the same type with no
    // intervening idle tick. Only talk and a held guard are cyclic.
    const phase=carry?.phase??p?.phase??0
    const changed=previous!==name||(phase<lastPhase&&name!=='talk'&&name!=='guard')
    lastPhase=phase
    const delta=Number.isFinite(dt)?clamp(dt,0,.25):0
    if(changed){
      elapsed=0;from.copy(wrote?last:pelvis.position)
      fromKick.copy(priorKick);fromPitch=priorPitch
    }
    elapsed+=delta
    const span=name==='counter'||name==='hit'||name==='dodge'?.086:name==='down'?.194:.126
    const alpha=smooth(0,span,elapsed)
    // A recoil reaches the shoulders before a raised foot can plant.
    const legAlpha=fromKick.lengthSq()>1e-8?smooth(0,.172,elapsed):alpha
    if(!name&&alpha===1&&legAlpha===1){wrote=false;previous='';priorKick.set(0,0,0);priorPitch=0;return}
    base.copy(pelvis.position)
    for(const b of saved){
      b.base.copy(b.bone.quaternion)
      if(changed)b.from.copy(wrote?b.prior:b.base)
    }
    for(const {leg} of limbs)leg.capture()
    kick.set(0,0,0);pitch=0
    let weight=1
    if(carry)weight=lift(carry)
    else if(p)weight=name==='strike'||name==='kick'||name==='counter'?strike(p):respond(p)
    pelvis.position.lerp(base,1-weight).lerp(from,1-alpha)
    kick.lerp(fromKick,1-legAlpha);pitch=mix(fromPitch,pitch,legAlpha)
    const free=smooth(0,.144,carry?.phase??0)
    const assist=carry?.kind!=='can'?1:carry.pickup?mix(1,free,smooth(.77,1,carry.pickup.phase)):free
    for(const b of saved)if(!legs.has(b.bone)){
      const influence=assist<1&&freeArm.has(b.bone)?weight*assist:weight
      if(influence<1)b.bone.quaternion.slerp(b.base,1-influence)
      if(alpha<1)b.bone.quaternion.slerp(b.from,1-alpha)
    }
    if(!pelvis.position.equals(base)||kick.lengthSq()>1e-9){
      for(const {leg,s} of limbs){
        const hit=s<0&&kick.lengthSq()>1e-9
        target.copy(leg.point);rotation.copy(leg.rotation)
        if(carry?.pickup)target.add(s>0?leadStep:backStep)
        if(hit){target.add(kick);rotation.multiply(rotationAux.setFromAxisAngle(axis,pitch))}
        leg.solve(target,rotation,pole.set(s*.045,hit?kick.y*.94:0,1))
      }
    }
    for(const b of saved)b.prior.copy(b.bone.quaternion)
    last.copy(pelvis.position);priorKick.copy(kick);priorPitch=pitch;wrote=true;previous=name
    if(carry&&(carry.phase??0)<=THROW_RELEASE)return world
  }
  const rotationAux=new Quaternion()
  // Pose-free scale only. Never read last frame's hand or root position.
  function measure(out:Vector3){return pelvis.parent!.getWorldScale(out)}
  return {apply,reset,measure}
}
