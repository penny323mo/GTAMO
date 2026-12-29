import {Bone,MeshStandardMaterial,SkinnedMesh,type Group,type Object3D} from 'three'
import {fitShoeWeights} from './figure-shoes.ts'

export type FigureFinish='ink'|'natural'|'tee'|'casual'
export function figureChoice(input:string|null):FigureFinish{
  if(!input||input==='ink')return 'ink'
  if(input==='natural'||input==='tee'||input==='casual')return input
  throw Error('Unknown street figure')
}
type Part='BodySkin'|'Polo'|'Trainers'
export function figureGuest(root:Object3D){
  const body=root.getObjectByName('StreetBody')
  return body instanceof SkinnedMesh&&body.visible?body:undefined
}
export function figureSurface(root:Object3D,role:Part){
  const part=figureGuest(root)??root.getObjectByName(role)
  return part instanceof SkinnedMesh?part:undefined
}

// These are slots used by the sculpt, dyes and contours of the editable
// character. A separate single-skin guest never needs any of these layers.
const layers=['BodySkin','Polo','Trainers','Trousers','CourierCanvas','CourierMetal','CourierInlay',
  'Stitch','Hair','Skin','Brows','Iris','Cornea','Nape','Ears']
const faceLayers=['Eyelashes','Sclera','Glint','Corner','Mouth']
const roles=new Map([...layers,...faceLayers,'StreetBody'].map(name=>[name.toLowerCase(),name]))
for(const [key,name] of Object.entries({body:'BodySkin',shirt:'Polo',shoes:'Trainers',pants:'Trousers',
  bag:'CourierCanvas',guest:'StreetBody',streetcloth:'StreetBody'}))roles.set(key,name)

const boneKey=(name:string)=>name.toLowerCase().replace(/[^a-z0-9]/g,'').replace(/^(mixamorig\d*|bip01|def)/,'')
const bones=new Map<string,string>()
function boneSlot(name:string,...aliases:string[]){
  for(const key of [name,...aliases])bones.set(boneKey(key),name)
}
boneSlot('Hips','pelvis');boneSlot('Spine','Spine01');boneSlot('Spine1','ribs','Spine02')
boneSlot('Spine2','chest','Spine03','UpperChest');boneSlot('Neck','Neck01');boneSlot('Head')
for(const side of ['Left','Right']){
  const suffix='.'+side[0]
  const limb=(name:string,key:string,...aliases:string[])=>boneSlot(side+name,key+suffix,
    ...aliases.flatMap(a=>[side+a,a+suffix]))
  limb('UpLeg','thigh','UpperLeg','Thigh');limb('Leg','knee','Calf','Shin','LowerLeg')
  limb('Foot','foot','Ankle');limb('ToeBase','toes','Toe','ToeBase')
  limb('Shoulder','clavicle','Clavicle');limb('Arm','shoulder','UpperArm','Arm')
  limb('ForeArm','elbow','ForeArm','LowerArm','Elbow');limb('Hand','hand','Wrist')
  for(const finger of ['Index','Middle','Ring','Pinky','Thumb'])for(let i=1;i<=3;i++)
    boneSlot(side+'Hand'+finger+i,finger+i+suffix,'finger'+suffix+'.'+finger+i)
}

// Canonicalise only at import, before the rig, shader and tailoring code
// capture their references. A GLB may declare explicit roles in node extras
// or keep its material names when an exporter changes scene-node names.
function prepare(root:Group,guest:boolean){
  const slots=new Map<string,SkinnedMesh>()
  const joints=new Set<string>()
  root.traverse(node=>{
    if(node instanceof Bone){
      const key=node.userData.figureBone??node.name
      if(typeof key!=='string')throw Error('Invalid figure bone '+node.name)
      const name=bones.get(boneKey(key))??key
      if(!name||joints.has(name))throw Error('Ambiguous figure bone '+name)
      joints.add(name)
      node.name=name
      return
    }
    if(!(node instanceof SkinnedMesh))return
    if(!(node.material instanceof MeshStandardMaterial))throw Error('Invalid figure material '+node.name)
    const explicit=node.userData.figureRole
    const role=explicit===undefined?
      roles.get(node.name.toLowerCase())??roles.get(node.material.name.toLowerCase()):
      roles.get(String(explicit).toLowerCase())
    if(!role){
      if(explicit!==undefined||guest)throw Error('Unknown figure role '+node.name)
      return
    }
    if(guest!==(role==='StreetBody')||slots.has(role))throw Error('Ambiguous figure role '+role)
    const a=node.geometry.attributes
    if(!a.position||!a.normal||!a.skinIndex||!a.skinWeight||!node.skeleton||role==='CourierCanvas'&&!a.color)
      throw Error('Incomplete figure geometry '+role)
    slots.set(role,node)
    node.name=role
  })
  const required=guest?['StreetBody']:root.userData.features?[...layers,...faceLayers]:layers
  for(const role of required){
    if(!slots.has(role))throw Error('Missing figure role '+role)
    if(root.getObjectByName(role)!==slots.get(role))throw Error('Ambiguous figure role '+role)
  }
  if(!guest){
    const skin=slots.get('BodySkin')!.skeleton
    for(const key of ['Head','LeftArm','RightArm','LeftForeArm','LeftHand']){
      if(!skin.bones.some(b=>b.name===key&&b===root.getObjectByName(key)))throw Error('Missing figure bone '+key)
    }
  }
  return slots
}

// Guest assets have been retargeted once offline. Require the full, ordered
// bind and every inverse, not merely a familiar name on the right wrist.
export function attachFigure(root:Group,finish:FigureFinish,extra?:Group){
  const creator=prepare(root,false)
  if(finish==='ink'||finish==='natural')return
  if(!extra||extra.userData.profile!==finish||extra.userData.digits!==(finish==='casual'))
    throw Error('Unverified street figure')
  const source=prepare(extra,true).get('StreetBody')!
  if(!(source.material instanceof MeshStandardMaterial)
    ||!source.material.map||!source.material.normalMap||!source.material.roughnessMap)
    throw Error('Incomplete street figure')
  const a=source.skeleton,b=creator.get('BodySkin')!.skeleton
  const parent=(bone:Bone)=>bone.parent instanceof Bone?bone.parent.name:undefined
  if(a.bones.length!==b.bones.length||a.boneInverses.length!==a.bones.length||b.boneInverses.length!==b.bones.length||
    a.bones.some((v,i)=>v.name!==b.bones[i].name||parent(v)!==parent(b.bones[i])||
      !a.boneInverses[i].equals(b.boneInverses[i])))throw Error('Incompatible street bone layout')
  fitShoeWeights(source)
  source.bind(b,source.bindMatrix)
  a.dispose()
  root.add(source)
  return source
}
