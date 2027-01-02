import {reachFor,type Reach} from './surrender.ts'
import {Bone,BufferAttribute,BufferGeometry,Group,Matrix4,MeshStandardMaterial,NoColorSpace,Quaternion,SRGBColorSpace,
  Skeleton,SkinnedMesh,Mesh,BoxGeometry,Sphere,Vector3,DoubleSide,type Camera,type Object3D,type Texture,Vector4} from 'three'
import {KTX2Loader} from 'three/examples/jsm/loaders/KTX2Loader.js'
import {unpack} from './figure-pack.ts'
import {Bags,bagOf,measure,type Carrier,type Fit} from './bags.ts'
import {buildOf,clothNodes,dyeCloth,dyeFor,dyeable,dyeNodes,garments,lookOf,paintOf,weaveFor,wideLookOf,lookAmong,type Dye,type Seen} from './dye.ts'
import {shiftKey,stage,stanceKey} from './figure-stage.ts'
import {FigureAction,type ActionInput} from './figure-action.ts'
import {FootGround,type Ground} from './foot-ground.ts'
import {FootPlant} from './foot-plant.ts'
import {FigureShift} from './figure-shift.ts'
import {StrollWatch} from '../sim/stride-shift.ts'
import type {Shift} from '../sim/stride-shift.ts'
import {FigureGait,PoseFade,levelHeads,mannerOf,readMotions,type MotionSet} from './figure-gait.ts'

export {playable,residentFigure,type FigureId} from './cast.ts'
import {playable,residentFigure,type FigureId} from './cast.ts'
type BoneRow=[string,number,number,number,number,number,number,number,number]
type Template={id:FigureId;sex:'m'|'f';bones:BoneRow[];height:number;levels:BufferGeometry[];material:MeshStandardMaterial;fit?:Fit;looks?:Map<number,MeshStandardMaterial>}

class Library{
  motions?:MotionSet
  actions?:MotionSet
  /** Talking, telephoning, waiting. */
  stances?:MotionSet
  private poses?:Promise<MotionSet>
  private readonly loader=new KTX2Loader().setWorkerLimit(2)
  private readonly pending=new Map<FigureId,Promise<Template>>()
  private readonly ready=new Map<FigureId,Template>()
  private readonly textures:Texture[]=[]
  private moves?:Promise<MotionSet>
  private fights?:Promise<MotionSet>
  disposed=false
  private readonly gpu:boolean
  private nodes?:typeof import('three/webgpu').TSL
  private held?:Bags
  /** The bags of everybody in the street. */
  get bags(){return this.held??=new Bags(m=>{if(this.nodes)clearLens(m,this.nodes)})}
  constructor(renderer:Parameters<KTX2Loader['detectSupport']>[0]){
    this.loader.detectSupport(renderer);this.gpu=!!(renderer as {isWebGPURenderer?:boolean}).isWebGPURenderer
  }
  private lift=0
  private glow?:{value:number}
  /** 0 by day to 1 at night. */
  dusk(night:number){
    this.lift=.6*night
    if(this.glow)this.glow.value=this.lift
    for(const t of this.ready.values()){t.material.emissiveIntensity=this.lift;for(const m of t.looks!.values())m.emissiveIntensity=this.lift}
  }
  peek(id:FigureId){return this.ready.get(id)}
  /** Put this person's colours on the same clothes. */
  dress(mesh:SkinnedMesh,t:Template,seed?:number,near?:readonly Seen[]){
    const look=seed===undefined?0:this.nodes?near?lookAmong(t.id,seed,near):wideLookOf(seed):lookOf(seed),dye=dyeFor(t.id,look)
    if(!dye)return look
    if(this.nodes){mesh.userData.dye={...paintOf(t.id,dye),weave:new Vector4(...weaveFor(t.id,seed!))};return look}
    let m=t.looks!.get(look)
    if(!m){
      m=t.material.clone();m.emissiveIntensity=this.lift
      dyeCloth(m,paintOf(t.id,dye));t.looks!.set(look,m)
    }
    mesh.material=m
    return look
  }
  /** One wearer in colours of their own choosing, or as the figure came. */
  wear(mesh:SkinnedMesh,t:Template,dye?:Dye){
    if(this.nodes){mesh.userData.dye=dye&&paintOf(t.id,dye);return}
    const old=mesh.material as MeshStandardMaterial
    if(old!==t.material&&old.name==='Chosen cloth')old.dispose()
    if(!dye){mesh.material=t.material;return}
    const m=t.material.clone();m.name='Chosen cloth';m.emissiveIntensity=this.lift;dyeCloth(m,paintOf(t.id,dye));mesh.material=m
  }
  motion(){
    return this.moves??=binary('people-motion.bin').then(b=>this.motions=readMotions(b))
  }
  /** Recorded blows, falls and get-ups, fetched once the street can be walked. */
  action(){
    const p=this.fights??=binary('people-action.bin').then(b=>this.actions=readMotions(b))
    p.catch(()=>{this.fights=undefined})
    return p
  }
  stand(){
    const p=this.poses??=binary('people-stand.bin').then(b=>this.stances=levelHeads(readMotions(b),['lean_a','dial_a']))
    p.catch(()=>{this.poses=undefined})
    return p
  }
  load(id:FigureId){
    let p=this.pending.get(id)
    if(!p){
      p=this.build(id)
      this.pending.set(id,p)
      // A dropped connection may be retried by the next person who needs it.
      p.catch(()=>this.pending.delete(id))
    }
    return p
  }
  private async build(id:FigureId):Promise<Template>{
    const base='person-'+id
    if(this.gpu&&!this.nodes){const {TSL}=await import('three/webgpu');this.nodes??=TSL;this.glow??=TSL.uniform(this.lift)}
    const [data,map,normalMap]=await Promise.all([binary(base+'.bin'),
      this.loader.loadAsync('./assets/'+base+'-color.ktx2'),this.loader.loadAsync('./assets/'+base+'-normal.ktx2'),this.motion()])
    map.colorSpace=SRGBColorSpace;normalMap.colorSpace=NoColorSpace
    map.anisotropy=normalMap.anisotropy=4
    this.textures.push(map,normalMap)
    const {meta,arrays}=unpack<{bones:BoneRow[];height:number;sex?:'m'|'f'}>(data)
    const shared=new BufferGeometry()
    shared.setAttribute('position',new BufferAttribute(arrays.position,3))
    const normal=new Float32Array(arrays.normal.length)
    for(let i=0;i<normal.length;i++)normal[i]=arrays.normal[i]/127
    shared.setAttribute('normal',new BufferAttribute(normal,3))
    shared.setAttribute('uv',new BufferAttribute(arrays.uv,2))
    shared.setAttribute('skinIndex',new BufferAttribute(arrays.joint,4))
    shared.setAttribute('dye',new BufferAttribute(garments(id,arrays as Record<'index'|'uv'|'joint'|'weight',Uint8Array>,meta.bones.map(b=>b[0])),1))
    const weight=new Float32Array(arrays.weight.length)
    for(let i=0;i<weight.length;i++)weight[i]=arrays.weight[i]/255
    shared.setAttribute('skinWeight',new BufferAttribute(weight,4))
    const sphere=new Sphere(new Vector3(0,.93,.05),1.35)
    const levels=[arrays.index,arrays.mid,arrays.low].map(index=>{
      const g=new BufferGeometry()
      for(const [name,a] of Object.entries(shared.attributes))g.setAttribute(name,a)
      g.setIndex(new BufferAttribute(index,1));g.boundingSphere=sphere
      return g
    })
    // Hair cards share the sheet; their alpha is cut, never blended or sorted.
    const material=new MeshStandardMaterial({map,normalMap,roughness:.8,metalness:0,alphaTest:.42,side:DoubleSide})
    material.name='StreetCloth'
    // Street light reaches a person from every side at night, more than the
    // three real lamps can show. The figure's own colours carry the rest.
    material.emissive.set(0xc9d2f0);material.emissiveMap=map;material.emissiveIntensity=this.lift
    if(this.nodes){clearLens(material,this.nodes);if(!shell.userData.clears){shell.userData.clears=true;clearLens(shell,this.nodes)}}
    if(this.nodes&&this.glow&&(w=>w.top||w.bottom)(dyeable(id)))dyeNodes(material,this.nodes,this.glow)
    if(this.nodes){const t=this.nodes;clothNodes(material,t);stage.clear??=m=>{clearLens(m,t);m.needsUpdate=true}}
    const made={id,sex:meta.sex??(id.includes('female')?'f' as const:'m' as const),bones:meta.bones,height:meta.height,levels,material,fit:measure(arrays.position,meta.height),looks:new Map<number,MeshStandardMaterial>()}
    if(this.disposed)throw Error('Figures were released')
    this.ready.set(id,made)
    return made
  }
  dispose(){
    this.disposed=true;this.loader.dispose();this.held?.dispose()
    for(const t of this.ready.values()){for(const g of t.levels)g.dispose();t.material.dispose();for(const m of t.looks!.values())m.dispose()}
    for(const t of this.textures)t.dispose()
    this.ready.clear()
  }
}
/** Whoever steps between the lens and the street thins out instead of filling
 * the picture. The hero, who can be
 * this near with a wall behind, is marked solid. Shadows stay whole. */
export const lensClear={gone:1.15,whole:2}
let clearing:object|undefined
export function clearLens(m:MeshStandardMaterial,t:typeof import('three/webgpu').TSL){
  Object.assign(m,clearing??=thinning(t))
}
function thinning(t:typeof import('three/webgpu').TSL){
  const near=lensClear.gone**2,far=lensClear.whole**2
  const grain=t.fract(t.fract(t.dot(t.screenCoordinate.floor(),t.vec2(.06711056,.00583715))).mul(52.982))
  const solid=t.uniform(0).onObjectUpdate(({object})=>object?.userData.solid?1:0)
  return {maskNode:solid.greaterThan(.5).or(t.dot(t.positionView,t.positionView).greaterThan(grain.mul(far-near).add(near))),maskShadowNode:t.bool(true)}
}
async function binary(name:string){
  const r=await fetch('./assets/'+name)
  if(!r.ok)throw Error('未能載入人物 '+name)
  return r.arrayBuffer()
}
let library:Library|undefined
export function openFigures(renderer:Parameters<KTX2Loader['detectSupport']>[0]){
  library?.dispose()
  return library=new Library(renderer)
}
export const figureLibrary=()=>library

const walkTree=Bone.prototype.updateMatrixWorld
/** Bones are not drawn, yet the renderer looks at each of them in every pass:
 * seventy to a person, two thousand in a busy street. Hide the tree from it
 * unless somebody holds something. */
export function quietBones(top:Object3D,bones:readonly Object3D[],still?:{still:boolean}){
  let held=0
  for(const b of bones)for(const c of b.children)if(!(c as Bone).isBone)held++
  const show=()=>{top.visible=held>0}
  const added=(e:{child:Object3D})=>{if(!(e.child as Bone).isBone){held++;show()}},gone=(e:{child:Object3D})=>{if(!(e.child as Bone).isBone){held--;show()}}
  for(const b of bones){b.addEventListener('childadded',added);b.addEventListener('childremoved',gone)}
  // A body that keeps its pose for this picture needs no new matrices either.
  if(still)top.updateMatrixWorld=function(force){if(!still.still)walkTree.call(this,force)}
  show()
}
/** The source bones each have their own roll. Every pose layer in the game
 * expects a joint at rest to share the body's axes, so the skeleton is built
 * that way and the recordings are converted once per joint. */
export function buildFigure(t:Template){
  const root=new Group(),world:Quaternion[]=[],at:Vector3[]=[],into:Quaternion[]=[],out:Quaternion[]=[]
  const bones=t.bones.map(([name,p,x,y,z,a,b,c,d],i)=>{
    const bone=new Bone();bone.name=name
    const turn=new Quaternion(a,b,c,d),parent=p<0?new Quaternion():world[p]
    bone.position.set(x,y,z).applyQuaternion(parent)
    at.push(p<0?bone.position.clone():bone.position.clone().add(at[p]))
    into.push(parent.clone());world.push(turn.premultiply(parent))
    out.push(world[i].clone().invert())
    return bone
  })
  t.bones.forEach(([,parent],i)=>(parent<0?root:bones[parent]).add(bones[i]))
  const mesh=new SkinnedMesh(t.levels[0],t.material)
  mesh.name='StreetBody';mesh.castShadow=mesh.receiveShadow=true
  root.add(mesh);root.updateMatrixWorld(true)
  const skeleton=new Skeleton(bones),refresh=skeleton.update.bind(skeleton)
  /** Set while this body keeps the pose of the picture before. */
  const held={still:false}
  skeleton.update=()=>{if(!held.still)refresh()}
  mesh.bind(skeleton,new Matrix4())
  mesh.boundingSphere=t.levels[0].boundingSphere!.clone()
  root.name='figure-'+t.id
  if(typeof document!=='undefined')quietBones(bones[0]!,bones,held)
  return {root,mesh,bones,held,rest:t.bones,at,into,out,hip:at[0].y,
    detail(level:number){const g=t.levels[level];if(mesh.geometry!==g)mesh.geometry=g},
    dispose(){root.removeFromParent();mesh.skeleton.dispose()}}
}
export type Figure=ReturnType<typeof buildFigure>

export function writeGait(figure:Figure,gait:FigureGait,scale=figure.hip/gait.stature){
  figure.bones[0].position.copy(gait.hips).multiplyScalar(scale)
  for(let i=0;i<gait.rotation.length;i++)figure.bones[i].quaternion.copy(figure.into[i]).multiply(gait.rotation[i]).multiply(figure.out[i])
}

const turned=new Quaternion(),spot=new Vector3(),corner=new Vector3()
/** How far the lowest edge of either shoe is above the floor, in the space of the figure. */
export function soleGap(f:Figure){
  const named=(n:string)=>f.rest.findIndex(b=>b[0]===n)
  let low=Infinity
  for(const side of ['Left','Right']){
    turned.copy(f.bones[0].quaternion);spot.copy(f.bones[0].position)
    for(const part of ['UpLeg','Leg','Foot','ToeBase']){
      const i=named(side+part),b=f.bones[i]
      spot.add(corner.copy(b.position).applyQuaternion(turned));turned.multiply(b.quaternion)
      if(part==='Foot'||part==='ToeBase')for(const z of part==='Foot'?[-.06]:[.02,.07])
        low=Math.min(low,spot.y+corner.set(0,-f.at[i].y,z).applyQuaternion(turned).y)
    }
  }
  return low
}
/** A way of standing was recorded from somebody of another build, whose knees
 * were a little less straight. Worn as it is, the shoes hang over the paving. */
export function settleStance(f:Figure){
  f.bones[0].position.y-=Math.max(-.12,Math.min(.16,soleGap(f)))
}

type Joints=Record<string,Bone>
/** Drives a figure from the street's light control skeleton. The control
 * skeleton still owns contacts, fights and doors; only the skin is new. */
export class ResidentFigure{
  readonly figure:Figure
  private readonly gait:FigureGait
  private readonly fade:PoseFade
  private readonly links:{bone:number;joint:string;blend?:string;turn:Quaternion}[]=[]
  private readonly world:Quaternion[]
  private readonly control=new Map<string,Quaternion>()
  private time=NaN
  private readonly body:SkinnedMesh
  private readonly joints:Joints
  private action?:FigureAction
  private shift?:FigureShift
  private readonly stroll=new StrollWatch()
  private phone?:Mesh
  /** Walk in a way of their own. */
  walkLike(seed:number){const m=mannerOf(seed);this.gait.manner=m;this.gait.phase=m.phase;return !!m.phone}
  /** Take up a recorded way of standing, with the telephone it needs. */
  stand(id:string|undefined,set:MotionSet|undefined,offset:number){
    const clip=id&&set?.clips.get(id)
    if(!clip)this.gait.stance=undefined
    else if(this.gait.stance?.clip!==clip)this.gait.stance={set:set!,clip,offset}
    const way=this.gait.manner?.phone,call=way&&set?.clips.get(way)
    this.gait.call=call&&!this.gait.stance?{set:set!,clip:call,offset}:undefined
    const holds=!!clip&&(id==='phone_a'||id==='dial_a')||this.gait.calling
    if(holds&&!this.phone){
      this.phone=new Mesh(handset,shell);this.phone.position.set(.085,.022,-.004)
      this.figure.bones.find(b=>b.name==='LeftHand')!.add(this.phone)
    }
    if(this.phone)this.phone.visible=holds
  }
  constructor(t:Template,motions:MotionSet,body:SkinnedMesh,joints:Joints,variant:number){
    this.body=body;this.joints=joints
    const f=this.figure=buildFigure(t)
    this.gait=new FigureGait(motions,t.sex,variant)
    this.gait.phase=variant*.37%1
    this.fade=new PoseFade(f.bones.slice(0,motions.body))
    this.world=f.bones.map(()=>new Quaternion())
    const at=f.at
    const id=(name:string)=>f.rest.findIndex(b=>b[0]===name)
    const plain=(name:string,joint:string,blend?:string)=>this.links.push({bone:id(name),joint,blend,turn:new Quaternion()})
    // Bring the source's spread arms and stance onto the control limb first.
    const limb=(name:string,next:string,joint:string,end:string)=>{
      const from=at[id(next)].clone().sub(at[id(name)]).normalize()
      this.links.push({bone:id(name),joint,turn:new Quaternion().setFromUnitVectors(from,controlRest(joint,end))})
    }
    plain('Hips','pelvis');plain('Spine','spine');plain('Spine1','spine','chest');plain('Spine2','chest')
    plain('Neck','chest','head');plain('Head','head')
    for(const [side,s] of [['Left','.L'],['Right','.R']]){
      limb(side+'UpLeg',side+'Leg','thigh'+s,'knee'+s);limb(side+'Leg',side+'Foot','knee'+s,'foot'+s)
      plain(side+'Foot','foot'+s);plain(side+'ToeBase','foot'+s)
      plain(side+'Shoulder','chest')
      limb(side+'Arm',side+'ForeArm','shoulder'+s,'elbow'+s);limb(side+'ForeArm',side+'Hand','elbow'+s,'hand'+s)
      limb(side+'Hand',side+'HandMiddle1','hand'+s,'grip'+s)
    }
    for(const name of Object.keys(joints))this.control.set(name,new Quaternion())
    body.layers.disableAll()
    if(typeof document!=='undefined')quietBones(joints.pelvis!,Object.values(joints))
    body.parent!.add(f.root)
  }
  private follow(){
    const j=this.joints
    // Parents precede children in the control map's insertion order.
    for(const [name,out] of this.control){
      const parent=j[name].parent as Bone,p=parent&&this.control.get(parent.name)
      out.copy(j[name].quaternion);if(p)out.premultiply(p)
    }
    const {bones,rest,hip}=this.figure
    for(const {bone,joint,blend,turn} of this.links){
      const w=this.world[bone].copy(this.control.get(joint)!)
      if(blend)w.slerp(this.control.get(blend)!,.5)
      w.multiply(turn)
    }
    for(const {bone} of this.links){
      const p=rest[bone][1]
      bones[bone].quaternion.copy(this.world[bone])
      if(p>=0)bones[bone].quaternion.premultiply(inverse.copy(this.world[p]).invert())
    }
    bones[0].position.copy(j.pelvis.position).multiplyScalar(hip/.93)
  }
  private tread?:FootGround
  private plant?:FootPlant
  private fought=false
  private upright=false
  private passed=0
  /** Every shoe on its own piece of ground: a kerb, a step, a slope. */
  stepOn(root:Object3D,ground:Ground|undefined){
    if(this.fought||this.plant)(this.plant??=new FootPlant(this.figure)).apply(root,this.fought&&this.upright,this.passed);
    (this.tread??=new FootGround(this.figure)).apply(root,this.upright?ground:undefined,this.passed)}
  private readonly under=[0,0,0,0,0,0,0,0]
  private feet?:Bone[]
  /** Middle of each shoe and its heading, in the space of the person: x, y, z, yaw. */
  soles(root:Object3D):readonly number[]{
    this.feet??=['LeftFoot','LeftToeBase','RightFoot','RightToeBase'].map(n=>this.figure.bones.find(b=>b.name===n)!)
    for(let i=0;i<2;i++){
      const heel=root.worldToLocal(this.feet[i*2]!.getWorldPosition(sole)),x=heel.x,z=heel.z
      const toe=root.worldToLocal(this.feet[i*2+1]!.getWorldPosition(sole))
      const k=i*4;this.under[k]=(x+toe.x)*.5;this.under[k+1]=toe.y;this.under[k+2]=(z+toe.z)*.5;this.under[k+3]=Math.atan2(toe.x-x,toe.z-z)
    }
    return this.under
  }
  update(time:number,speed:number,walking:boolean,yaw:number,level:number,fight?:ActionInput,actions?:MotionSet,shift?:Shift){
    const f=this.figure,dt=Math.max(0,time-this.time)
    const cut=!(dt<.5)
    this.time=time
    const pose=fight?.pose,fighting=!!actions&&(!!pose&&pose.action!=='talk'||!!this.action?.weight&&!pose)
    if(walking||fighting){
      if(fighting&&pose)speed=0
      this.gait.update({time,speed,yaw})
      // Nearby the first and the last step of a walk are recorded ones.
      if(fighting||cut||level>0)this.stroll.reset()
      else shift??=this.stroll.step(speed,yaw,dt)
      if(actions&&(shift||this.shift))(this.shift??=new FigureShift(actions,f.hip)).apply(this.gait,fighting?undefined:shift,yaw,speed,cut?0:dt)
      writeGait(f,this.gait);this.shift?.settle(f.bones)
    }else{this.gait.reset();this.shift?.reset();this.stroll.reset();this.follow()}
    this.fade.apply(walking||fighting?'gait':'act',cut?0:dt,cut)
    if(fighting)(this.action??=new FigureAction(actions,f)).apply(cut?0:dt,fight??{})
    else{this.action?.reset();if(walking&&this.gait.stance&&Math.abs(speed)<.08)settleStance(f)}
    // Nobody stands who is off the ground, on the ground or in a seat.
    this.fought=fighting&&!!pose
    this.upright=(walking||fighting)&&!fight?.leap&&pose?.action!=='down';this.passed=cut?0:dt
    f.detail(level)
    f.mesh.castShadow=this.body.castShadow
  }
  dispose(){this.body.layers.set(0);this.figure.dispose()}
}
const inverse=new Quaternion(),sole=new Vector3()
/** Lies in the palm, along the fingers. Shared by everybody. */
const handset=new BoxGeometry(.148,.009,.072),shell=new MeshStandardMaterial({color:0x15181d,roughness:.28,metalness:.35})
const controlPoints:Record<string,[number,number,number]>={thigh:[.097,.91,0],knee:[.097,.49,0],foot:[.097,.092,0],
  shoulder:[.192,1.421,0],elbow:[.238,1.132,-.024],hand:[.249,.877,.05],grip:[.255,.798,.066]}
function controlRest(a:string,b:string){
  const at=(name:string)=>{const [k,s]=name.split('.'),p=controlPoints[k];return new Vector3(s==='L'?p[0]:-p[0],p[1],p[2])}
  return at(b).sub(at(a)).normalize()
}

type Dressed={root:Object3D;hold?:(still:boolean)=>void;draw:(time:number,level:number)=>void;carries?:()=>Carrier|undefined}
const dressed=new Set<Dressed>()
export const enrol=(d:Dressed)=>{dressed.add(d);return()=>{dressed.delete(d)}}
const at=new Vector3()
let beat=0,joined=0
const turns=new WeakMap<object,{turn:number;last:number}>()
/** True when it is this far figure's turn, or it has not been drawn just before. */
export function rested(who:object,now:number){
  let t=turns.get(who)
  if(!t)turns.set(who,t={turn:joined++&1,last:-9})
  if((now&1)!==t.turn&&now-t.last<2)return false
  t.last=now
  return true
}
/** Last step before the picture: every pose, response and door is settled. */
export function drawFigures(camera:Camera,time:number){
  const e=camera.matrixWorld.elements,bags=library?.bags
  let scene:Object3D|undefined
  bags?.begin()
  beat++
  for(const d of dressed){
    if(!d.root.parent||!d.root.visible)continue
    d.root.getWorldPosition(at)
    const r=(at.x-e[12])**2+(at.y-e[13])**2+(at.z-e[14])**2
    // Far off, each person moves on every other picture: half of them on this one.
    const moves=r<26*26||rested(d,beat)
    d.hold?.(!moves)
    if(moves)d.draw(time,r<81?0:r<26*26?1:2)
    const held=bags&&r<48*48?d.carries?.():undefined
    if(held){bags!.add(held);if(!scene)for(scene=d.root;scene.parent;)scene=scene.parent}
  }
  if(scene)bags!.end(scene)
}

const wardrobe=new Set<Seen&{root:Object3D}>()
const gaits=new Set(['idle','walk','run'])
/** Dress residents from now on. Nobody is drawn with the old generated body
 * unless the download failed. */
export function dressResidents(l:Library){
  stage.dress=({root,body,joints,variant,figure,seed,dyed})=>{
    let seen:Seen&{root:Object3D}|undefined,worn:ResidentFigure|undefined,carrier:Carrier|undefined,ended=false,speed=0,action='idle',fight:ActionInput|undefined,ground:Ground|undefined
    const names=Object.values(joints),shot=names.map(b=>b.quaternion.clone()),hips=new Vector3()
    const settle=()=>{for(let i=0;i<names.length;i++)shot[i].copy(names[i].quaternion);hips.copy(joints.pelvis.position)}
    // A response, a door or a fall writes over the settled stride.
    const touched=()=>hips.distanceToSquared(joints.pelvis.position)>1e-5||names.some((b,i)=>Math.abs(b.quaternion.dot(shot[i]))<.9999)
    body.layers.disableAll()
    l.load(playable.find(id=>id===figure)??residentFigure(variant,seed)).then(t=>{
      if(ended)return
      worn=new ResidentFigure(t,l.motions!,body,joints,variant)
      if(dyed){
        // Two alike side by side give a crowd away, so look round before dressing.
        const here=root.position,near=seed&&!figure?[...wardrobe].filter(o=>o.root!==root&&o.root.position.distanceToSquared(here)<20*20):undefined
        const look=l.dress(worn.figure.mesh,t,seed,near);wardrobe.add(seen={root,who:t.id,top:dyeFor(t.id,look)?.top})
      }
      if(dyed&&seed&&!figure&&typeof document!=='undefined'){const {tall,wide}=buildOf(seed);worn.figure.root.scale.set(wide*tall,tall,wide*tall)}
      if(seed&&!figure&&typeof document!=='undefined'&&worn.walkLike(seed)&&!l.stances)l.stand().catch(()=>{})
      const bag=dyed&&!figure&&t.fit&&root.userData.role!=='driver'?bagOf(seed,t.sex):undefined
      if(bag)carrier={root,bones:worn.figure.bones,at:worn.figure.at,bag,fit:t.fit!}
    }).catch(()=>{if(!ended)body.layers.set(0)})
    // Shopping is dropped by whoever runs or fights.
    const leave=enrol({root,hold:still=>{if(worn)worn.figure.held.still=still},carries:()=>carrier&&root.visible&&(carrier.bag.kind!=='shopper'||!fight&&speed<2.2)?carrier:undefined,draw:(time,level)=>{
      const stance=root.userData[stanceKey] as string|undefined
      if(stance&&!l.stances)l.stand().catch(()=>{})
      worn?.stand(stance,l.stances,seed?Math.abs(seed)%977*.13:0)
      worn?.update(time,speed,gaits.has(action)&&!touched(),root.rotation.y,level,fight,l.actions,root.userData[shiftKey] as Shift|undefined)
      if(level<2)worn?.stepOn(root,ground??stage.ground)
      const hold=root.userData.reach as Reach|undefined
      if(worn&&hold)reachFor(worn.figure.root,hold.weight,hold.left,hold.right)
      root.userData.soles=worn&&level<2?worn.soles(root):undefined
    }})
    return {
      pose(state){ground=state.ground;speed=state.speed;action=state.action??(Math.abs(speed)>2.6?'run':Math.abs(speed)>.08?'walk':'idle');settle()},
      act(value){fight=value;if(value&&!l.actions)l.action().catch(()=>{})},
      settle,dispose(){ended=true;leave();if(seen)wardrobe.delete(seen);worn?.dispose()}
    }
  }
}
