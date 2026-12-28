// Optional diagnostics for captured QA runs. Never drives hit registration.
// Compare the actual skinned fist, in metres, to the actual resident triangles.
import {Box3,Triangle,Vector3,type SkinnedMesh} from 'three'
import type {Body} from './encounter-pose-ik.ts'
import type {EncounterPose} from '../life/encounters-pose.ts'

type ContactTarget='resident'|'torso'|'arms'|'shirt'|'skin'
const zones={
  resident:/^(head|chest|spine|pelvis)/,torso:/^(chest|spine|pelvis)$/,
  arms:/^(Left|Right)(Arm|ForeArm|Hand)/,shirt:undefined,skin:undefined
}
function measure(skin:SkinnedMesh,target:SkinnedMesh,hand:string,centre:Vector3,zone:ContactTarget='resident'){
  const ids=skin.geometry.attributes.skinIndex,other=target.geometry.attributes.skinIndex
  const indices=target.geometry.index
  if(!indices||!ids||!other)return
  const fist:Vector3[]=[],box=new Box3()
  for(let i=0;i<ids.count;i++){
    const name=skin.skeleton.bones[ids.getX(i)].name
    if(zone==='torso'){
      const sole=skin.geometry.attributes.position
      if(sole.getY(i)>=.018||(sole.getX(i)>0)!==(hand==='LeftHand'))continue
    }else if(zone==='resident'){
      if(!name.startsWith(hand))continue
    }else if(!/^(hand|grip)\.R$/.test(name))continue
    const v=skin.getVertexPosition(i,new Vector3()).applyMatrix4(skin.matrixWorld)
    fist.push(v);box.expandByPoint(v)
  }
  if(!fist.length)return
  // A slipping shoulder can clear the chest but still hit a sleeve.
  // Polo and BodySkin include every triangle, including mixed-weight seams.
  const points:Vector3[]=[],body:boolean[]=[],mask=zones[zone]
  for(let i=0;i<other.count;i++){
    points.push(target.getVertexPosition(i,new Vector3()).applyMatrix4(target.matrixWorld))
    body.push(!mask||mask.test(target.skeleton.bones[other.getX(i)].name))
  }
  const face=new Triangle(),p=new Vector3(),bounds=new Box3()
  let gap=Infinity,nearest=Infinity
  const close:number[]=[]
  for(let k=0;k<indices.count;k+=3){
    const i=indices.getX(k),j=indices.getX(k+1),l=indices.getX(k+2)
    if(zone==='resident'?!body[i]&&!body[j]&&!body[l]:!body[i]||!body[j]||!body[l])continue
    face.set(points[i],points[j],points[l])
    nearest=Math.min(nearest,face.closestPointToPoint(centre,p).distanceTo(centre))
    if(bounds.setFromPoints([face.a,face.b,face.c]).expandByScalar(.12).intersectsBox(box))close.push(k)
  }
  // If no triangle is within 12 cm, record a miss. A null gap never passes.
  for(const k of close){
    face.set(points[indices.getX(k)],points[indices.getX(k+1)],points[indices.getX(k+2)])
    bounds.setFromPoints([face.a,face.b,face.c])
    for(const v of fist){
      if(bounds.distanceToPoint(v)>gap)continue
      const d=face.closestPointToPoint(v,p).distanceTo(v)
      if(d<gap)gap=d
    }
  }
  return {target:zone,knuckle:nearest,gap:gap<=.12?gap:null,vertices:fist.length,triangles:close.length}
}

export function strikeProbe(actor:Body,npc:Body,p?:EncounterPose,other?:EncounterPose){
  if(!p&&!other)return
  const j=npc.joints,f=(k:'head'|'hand.L'|'hand.R'|'foot.L'|'foot.R')=>
    j[k]!.getWorldPosition(new Vector3()).toArray()
  const hand=(p?.offhand||p?.action==='counter'?'Left':'Right')+'Hand'
  const knuckle=actor.root.getObjectByName(hand+'Middle1')?.getWorldPosition(new Vector3())
  const skin=actor.root.getObjectByName('BodySkin') as SkinnedMesh|undefined
  const target=j.pelvis?.parent as SkinnedMesh|undefined
  const live=(p?.action==='strike'||p?.action==='counter')&&p.stage==='active'
  const surface=live&&knuckle&&skin?.isSkinnedMesh&&target?.isSkinnedMesh?
    measure(skin,target,hand,knuckle):undefined
  const shoe=actor.root.getObjectByName('Trainers') as SkinnedMesh|undefined
  const foot=actor.joints[p?.offhand?'foot.L':'foot.R']
  const kick=p?.action==='kick'&&p.stage==='active'&&shoe?.isSkinnedMesh&&foot&&target?.isSkinnedMesh?
    measure(shoe,target,hand,foot.getWorldPosition(new Vector3()),'torso'):undefined
  const guarded=p?.action==='guard'&&p.stage==='active'
  const receiver=guarded?skin:actor.root.getObjectByName('Polo') as SkinnedMesh|undefined
  const shell=other?.action==='strike'&&other.stage==='active'&&receiver?.isSkinnedMesh&&target?.isSkinnedMesh?
    measure(target,receiver,'RightHand',j['hand.R']!.getWorldPosition(new Vector3()),guarded?'arms':'shirt'):undefined
  // Keep both layers in replySurface when the contact recorder serialises the probe.
  const reply=shell&&p?.action==='dodge'&&skin?.isSkinnedMesh&&target?.isSkinnedMesh?
    {...shell,skin:measure(target,skin,'RightHand',j['hand.R']!.getWorldPosition(new Vector3()),'skin')}:shell
  return {surface,kick,reply,hand,bodyHook:!!p?.bodyHook,fold:!!other?.bodyHook,knuckle:knuckle?.toArray(),head:f('head'),left:f('hand.L'),right:f('hand.R'),
    lSole:f('foot.L'),rSole:f('foot.R'),phase:p?.phase,stagePhase:p?.stagePhase,
    heroYaw:actor.root.rotation.y,otherYaw:npc.root.rotation.y}
}
