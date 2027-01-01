import {Quaternion,Vector3,type Bone,type Object3D} from 'three'
import type {Figure} from './figures.ts'
import {stage} from './figure-stage.ts'

export type Ground=(x:number,z:number)=>number|null|undefined
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v))
const up=new Vector3(0,1,0),spot=new Vector3(),axis=new Vector3(),u=new Vector3(),v=new Vector3(),step=new Quaternion()
type Leg={bones:number[];hip:Vector3;knee:Vector3;ankle:Vector3;thigh:Quaternion;shin:Quaternion;foot:Quaternion;lift:number;down:number}

/** The studio floor was level. On a kerb, a step or a slope every shoe stands
 * on its own piece of ground: the hips sink to the lower one and the knee of
 * the higher one bends. */
export class FootGround{
  private readonly legs:Leg[]
  private readonly f:Figure
  private sunk=0
  private height=NaN
  constructor(f:Figure){
    this.f=f
    this.legs=['Left','Right'].map(s=>({bones:['UpLeg','Leg','Foot','ToeBase'].map(n=>f.rest.findIndex(b=>b[0]===s+n)),hip:new Vector3(),knee:new Vector3(),ankle:new Vector3(),thigh:new Quaternion(),shin:new Quaternion(),foot:new Quaternion(),lift:0,down:0}))
  }
  reset(){this.sunk=0;this.height=NaN;for(const l of this.legs)l.lift=0}
  /** root stands where the person does; ground undefined lets the shoes back to the level. */
  apply(root:Object3D,ground:Ground|undefined,dt:number){
    const {bones,root:own}=this.f,same=own===root,tall=own.scale.y*(same?1:root.scale.y),wide=own.scale.x*(same?1:root.scale.x)
    // A map of the pavements ends at the kerb; the street has the rest.
    const floor=(x:number,z:number)=>ground!(x,z)??stage.ground?.(x,z)
    const here=ground&&floor(root.position.x,root.position.z),on=here!=null&&Math.abs(here-root.position.y)<.25
    // The simulation goes up or down a kerb in one tick. Shoes and hips stay where they were and follow.
    const jump=(root.position.y-this.height)/tall;this.height=root.position.y
    if(on&&dt>0&&Math.abs(jump)>.004&&Math.abs(jump)<.2){this.sunk-=jump;for(const l of this.legs)l.lift-=jump}
    if(!on&&Math.abs(this.sunk)+Math.abs(this.legs[0]!.lift)+Math.abs(this.legs[1]!.lift)<.002){this.reset();return}
    const s=Math.sin(root.rotation.y),c=Math.cos(root.rotation.y),soft=1-Math.exp(-dt*20)
    const reach=(x:number,z:number)=>clamp(((floor(root.position.x+(x*c+z*s)*wide,root.position.z+(z*c-x*s)*wide)??here!)-root.position.y)/tall,-.24,.24)
    let low=0
    for(const l of this.legs){
      const [,,e,t]=l.bones as [number,number,number,number]
      locate(bones,l)
      spot.copy(bones[t]!.position).applyQuaternion(l.foot).add(l.ankle)
      const want=on?Math.max(reach(l.ankle.x,l.ankle.z),reach(spot.x,spot.z)):0
      l.lift+=(want-l.lift)*soft
      // A shoe in the air does not pull the hips down with it.
      const free=clamp((Math.min(l.ankle.y-this.f.at[e]!.y,spot.y-this.f.at[t]!.y)-.015)/.09,0,1)
      low=Math.min(low,l.lift*(1-free))
    }
    this.sunk+=(low-this.sunk)*(1-Math.exp(-dt*14))
    if(Math.abs(this.sunk)>.001)bones[0]!.position.y+=this.sunk
    for(const l of this.legs){
      const rise=l.lift-this.sunk
      if(Math.abs(rise)>.002)this.bend(l,rise)
    }
  }
  private bend(l:Leg,rise:number){bendLeg(this.f.bones,l,rise)}
}
const names=['UpLeg','Leg','Foot'],pair=['Left','Right'].map(()=>({bones:[0,0,0],hip:new Vector3(),knee:new Vector3(),ankle:new Vector3(),thigh:new Quaternion(),shin:new Quaternion(),foot:new Quaternion(),lift:0}))
/** Knees give way: the hips drop by so many metres over shoes that stay, or come up by lift, left and right. Aside moves the hips over the same shoes. */
export function buckle(bones:readonly Bone[],drop:number,lift:readonly [number,number],aside?:Vector3){
  pair.forEach((l,i)=>{names.forEach((n,k)=>{l.bones[k]=bones.findIndex(b=>b.name===(i?'Right':'Left')+n)});locate(bones,l)})
  bones[0]!.position.y-=drop;if(aside)bones[0]!.position.add(aside)
  pair.forEach((l,i)=>bendLeg(bones,l,drop+lift[i]!,aside))
}
function locate(bones:readonly Bone[],l:Omit<Leg,'down'>){
  const [a,b,e]=l.bones as [number,number,number],pelvis=bones[0]!.quaternion
  l.hip.copy(bones[a]!.position).applyQuaternion(pelvis).add(bones[0]!.position)
  l.thigh.copy(pelvis).multiply(bones[a]!.quaternion)
  l.knee.copy(bones[b]!.position).applyQuaternion(l.thigh).add(l.hip)
  l.shin.copy(l.thigh).multiply(bones[b]!.quaternion)
  l.ankle.copy(bones[e]!.position).applyQuaternion(l.shin).add(l.knee)
  l.foot.copy(l.shin).multiply(bones[e]!.quaternion)
}
function bendLeg(bones:readonly Bone[],l:Omit<Leg,'down'>,rise:number,aside?:Vector3){
    const [a,b,e]=l.bones as [number,number,number]
    const one=bones[b]!.position.length(),two=bones[e]!.position.length()
    const now=u.copy(l.ankle).sub(l.hip).length(),to=v.copy(l.ankle).addScaledVector(up,rise).sub(l.hip)
    if(aside)to.sub(aside)
    const far=Math.min(to.length(),(one+two)*.998)
    const open=(d:number)=>Math.acos(clamp((one*one+two*two-d*d)/(2*one*two),-1,1))
    axis.copy(l.knee).sub(l.hip).cross(spot.copy(l.ankle).sub(l.knee))
    // A straight leg bends forward like any other.
    if(axis.lengthSq()<1e-6)axis.set(1,0,0).applyQuaternion(bones[0]!.quaternion)
    step.setFromAxisAngle(axis.normalize(),open(now)-open(far))
    l.shin.premultiply(step)
    spot.copy(bones[e]!.position).applyQuaternion(l.shin).add(l.knee).sub(l.hip).normalize()
    step.setFromUnitVectors(spot,to.normalize())
    l.thigh.premultiply(step);l.shin.premultiply(step)
    bones[a]!.quaternion.copy(bones[0]!.quaternion).invert().multiply(l.thigh)
    bones[b]!.quaternion.copy(l.thigh).invert().multiply(l.shin)
    bones[e]!.quaternion.copy(l.shin).invert().multiply(l.foot)
}
/** Where an ankle is on the posed body, in the space of the bones. 0 is the left one. */
export function ankleOf(bones:readonly Bone[],side:number,out:Vector3){return out.copy(find(bones,side).ankle)}
/** Takes one shoe this far from where the pose has it; hip stays, knee follows. */
export function reachFoot(bones:readonly Bone[],side:number,by:Vector3){bendLeg(bones,find(bones,side),0,away.copy(by).negate())}
/** How much lower the hips must be for a shoe to get this far from where the pose has it. */
export function shortBy(bones:readonly Bone[],side:number,by:Vector3){
  const l=find(bones,side),long=(bones[l.bones[1]!]!.position.length()+bones[l.bones[2]!]!.position.length())*.99
  const dx=l.ankle.x+by.x-l.hip.x,dz=l.ankle.z+by.z-l.hip.z,down=l.hip.y-l.ankle.y-by.y
  return Math.max(0,down-Math.sqrt(Math.max(0,long*long-dx*dx-dz*dz)))
}
const away=new Vector3()
function find(bones:readonly Bone[],side:number){
  const l=pair[side]!
  names.forEach((n,k)=>{l.bones[k]=bones.findIndex(b=>b.name===(side?'Right':'Left')+n)});locate(bones,l)
  return l
}
