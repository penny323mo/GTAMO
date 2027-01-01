import {Quaternion,Vector3,type Bone,type Object3D} from 'three'
import {clamp} from './encounter-pose-ik.ts'

/** The give in the legs. Recorded strides are steady, so a hard stop or a
 * sharp turn about has nobody's weight in it: the hips sink and hang back
 * while the feet stay where the stride put them, then come up again. */
export const brace={from:3.5,full:11,sink:.17,shift:.1,lean:.26}
type Leg={thigh:Bone;shin:Bone;foot:Bone}
export class Brace{
  private readonly hips:Bone
  private readonly chest?:Bone
  private readonly legs:Leg[]
  private vx=0
  private vz=0
  private ax=0
  private az=0
  private last=NaN
  /** How far the knees are bent, 0 to about 1, with a little overshoot. */
  give=0
  private rate=0
  constructor(bones:readonly Bone[]){
    const get=(n:string)=>bones.find(b=>b.name===n)!
    this.hips=get('Hips');this.chest=get('Spine1')
    this.legs=['Left','Right'].map(s=>({thigh:get(s+'UpLeg'),shin:get(s+'Leg'),foot:get(s+'Foot')}))
  }
  reset(){this.vx=this.vz=this.ax=this.az=this.give=this.rate=0;this.last=NaN}
  /** Follow the pace. Speed runs along the way the body faces. */
  feel(time:number,speed:number,yaw:number){
    const dt=time-this.last,x=Math.sin(yaw)*speed,z=Math.cos(yaw)*speed
    this.last=time
    if(!(dt>0&&dt<.5)){this.vx=x;this.vz=z;if(!(dt===0))this.ax=this.az=this.give=this.rate=0;return}
    const k=1-Math.exp(-dt*22),was=Math.hypot(this.vx,this.vz)
    this.ax+=((x-this.vx)/dt-this.ax)*k;this.az+=((z-this.vz)/dt-this.az)*k
    // Only slowing down loads the legs, and more so from a run than a stroll.
    const against=was>.1?-(this.ax*this.vx+this.az*this.vz)/was:0
    this.vx=x;this.vz=z
    const load=clamp((against-brace.from)/(brace.full-brace.from),0,1)*clamp((was-.4)/2.2,0,1)
    // Sinks fast, rises like a loaded spring with one small pass beyond.
    for(let left=dt;left>0;left-=1/120){
      const h=Math.min(left,1/120)
      this.rate+=((load-this.give)*(load>this.give?320:120)-this.rate*(load>this.give?26:15))*h
      this.give=clamp(this.give+this.rate*h,-.12,1.1)
    }
  }
  /** share: how much of it is still wanted when a recording shows the weight itself. */
  apply(root:Object3D,share=1){
    const give=this.give*share
    if(Math.abs(give)<.004)return
    root.updateWorldMatrix(true,true)
    const size=root.getWorldScale(at).y,l=Math.hypot(this.ax,this.az)||1
    this.legs.forEach((leg,i)=>{leg.foot.getWorldPosition(sole[i]!);leg.foot.getWorldQuaternion(flat[i]!)})
    // Hips down, and back along the push the ground is giving.
    this.hips.getWorldPosition(at)
    at.y-=brace.sink*give*size
    at.x+=this.ax/l*brace.shift*give*size;at.z+=this.az/l*brace.shift*give*size
    this.hips.position.copy(this.hips.parent!.worldToLocal(at))
    if(this.chest){
      // The chest carries on over the feet: tip it about the level axis across the push.
      axis.set(-this.az/l,0,this.ax/l)
      this.chest.getWorldQuaternion(turn).premultiply(lean.setFromAxisAngle(axis,brace.lean*give))
      this.chest.quaternion.copy(this.chest.parent!.getWorldQuaternion(parent).invert().multiply(turn))
    }
    this.hips.updateWorldMatrix(false,true)
    this.legs.forEach((leg,i)=>plant(leg,sole[i]!,flat[i]!))
    root.updateWorldMatrix(false,true)
  }
}
const at=new Vector3(),axis=new Vector3(),hip=new Vector3(),knee=new Vector3(),ankle=new Vector3(),line=new Vector3(),pole=new Vector3(),to=new Vector3()
const turn=new Quaternion(),parent=new Quaternion(),lean=new Quaternion(),sole=[new Vector3(),new Vector3()],flat=[new Quaternion(),new Quaternion()]
function swing(bone:Bone,from:Vector3,towards:Vector3){
  bone.getWorldQuaternion(turn).premultiply(lean.setFromUnitVectors(from.normalize(),towards.normalize()))
  bone.quaternion.copy(bone.parent!.getWorldQuaternion(parent).invert().multiply(turn));bone.updateWorldMatrix(false,true)
}
/** Bring an ankle back to its place by bending the knee the way it already bends. */
export function plant({thigh,shin,foot}:Leg,target:Vector3,level:Quaternion){
  thigh.getWorldPosition(hip);shin.getWorldPosition(knee);foot.getWorldPosition(ankle)
  const a=hip.distanceTo(knee),b=knee.distanceTo(ankle)
  line.copy(target).sub(hip);const d=clamp(line.length(),Math.abs(a-b)+.02,(a+b)*.9995);line.normalize()
  pole.copy(knee).sub(hip);to.copy(ankle).sub(hip).normalize();pole.addScaledVector(to,-pole.dot(to))
  // A straight leg has no bend to follow: knees go where the toes point.
  if(pole.length()<.02)pole.set(0,0,1).applyQuaternion(thigh.getWorldQuaternion(turn)).setY(0)
  pole.addScaledVector(line,-pole.dot(line)).normalize()
  const along=(a*a-b*b+d*d)/(2*d),out=Math.sqrt(Math.max(0,a*a-along*along))
  to.copy(line).multiplyScalar(along).addScaledVector(pole,out)
  swing(thigh,knee.sub(hip),to)
  shin.getWorldPosition(knee);foot.getWorldPosition(ankle)
  swing(shin,ankle.sub(knee),to.copy(hip).addScaledVector(line,d).sub(knee))
  foot.quaternion.copy(foot.parent!.getWorldQuaternion(parent).invert().multiply(level));foot.updateWorldMatrix(false,true)
}
