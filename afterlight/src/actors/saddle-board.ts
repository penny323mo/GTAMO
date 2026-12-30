import {Quaternion,Vector3,type Bone,type PerspectiveCamera} from 'three'
import {rotate,smooth,type Body} from './encounter-pose-ik.ts'
import {relative} from './door-board.ts'
import {intersects,nearSolids} from '../render/chase.ts'
import type {Motor} from '../sim/motor.ts'
import type {Vec3,Obstacle} from '../sim/physics.ts'

const seconds=.95
/** Getting on a motorcycle: step in, swing the far leg over the saddle, take
 * the bars. The same shape as DoorBoard, for a vehicle without a door. */
export class SaddleBoard{
  readonly door=0
  private readonly motor:Motor
  private elapsed=0
  private readonly from=new Vector3()
  private turn=0
  private side=1
  private hero?:Body
  private bones:{bone:Bone;q:Quaternion}[]=[]
  private readonly hip=new Vector3()
  private readonly eye=new Vector3()
  private readonly aim=new Vector3()
  private readonly end=new Vector3()
  private readonly to=new Vector3()
  constructor(motor:Motor){this.motor=motor}
  get progress(){return Math.min(1,this.elapsed/seconds)}
  get locked(){return this.progress<.86}
  get look(){return {yaw:this.motor.yaw,pitch:.18}}
  begin(motor:Motor,hero:Body,p:Vec3&{yaw:number},camera:PerspectiveCamera,focus:Vector3){
    const seat=hero.root.parent
    if(motor!==this.motor||motor.kind!=='bike'||!motor.seated||!seat)return false
    const at=relative(motor,p)
    if(Math.hypot(at.x,at.z)>3.6)return false
    seat.updateWorldMatrix(true,false)
    seat.worldToLocal(this.from.set(p.x,p.y,p.z))
    this.turn=at.yaw;this.side=at.x>=0?1:-1
    this.hero=hero
    this.bones=Object.values(hero.joints).map(bone=>({bone:bone!,q:bone!.quaternion.clone()}))
    this.hip.copy(hero.joints.pelvis!.position)
    this.eye.copy(camera.position);this.aim.copy(focus)
    return true
  }
  continueSwipe(){return false}
  tick(dt:number){this.elapsed+=dt;return this.motor.seated&&this.elapsed<seconds+.1}
  /** Over the riding pose that the figure has just taken. */
  pose(){
    const h=this.hero
    if(!h)return
    const u=this.progress,w=smooth(.08,.9,u),limbs=smooth(.2,.95,u),over=Math.sin(Math.PI*smooth(.12,.92,u))
    h.root.position.copy(this.from).multiplyScalar(1-w);h.root.position.y+=.13*over
    h.root.rotation.y=this.turn*(1-smooth(0,.6,u))
    if(u>=1)return
    for(const {bone,q} of this.bones)bone.quaternion.slerp(q,1-limbs)
    const pelvis=h.joints.pelvis!
    pelvis.position.lerp(this.hip,1-limbs)
    // From the machine's left (+x) the right leg goes over, and the reverse.
    const leg=this.side>0?'R':'L'
    rotate(h.joints[`thigh.${leg}`]!,.35*over,0,(this.side>0?-1:1)*1.05*over)
    rotate(h.joints[`knee.${leg}`]!,.5*over,0,0)
  }
  camera(camera:PerspectiveCamera,focus:Vector3,items:readonly Obstacle[],extra:readonly Obstacle[]=[]){
    const w=smooth(0,1,this.progress)
    if(w>=1)return
    this.end.lerpVectors(this.eye,camera.position,w);this.to.lerpVectors(this.aim,focus,w)
    // Keep a full boom on the way round instead of cutting across the rider.
    const reach=Math.hypot(this.end.x-this.to.x,this.end.z-this.to.z)
    const full=Math.hypot(this.eye.x-this.aim.x,this.eye.z-this.aim.z)*(1-w)+Math.hypot(camera.position.x-focus.x,camera.position.z-focus.z)*w
    if(reach<full*.98){
      const a=Math.atan2(this.eye.x-this.aim.x,this.eye.z-this.aim.z),b=Math.atan2(camera.position.x-focus.x,camera.position.z-focus.z)
      const t=a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*w
      this.end.x=this.to.x+Math.sin(t)*full;this.end.z=this.to.z+Math.cos(t)*full
    }
    if(nearSolids(items,extra,this.motor,14).some(b=>intersects(b,this.end,this.to,this.to.y-.1,this.to.y+.1,.16)))return
    camera.position.copy(this.end);focus.copy(this.to);camera.lookAt(focus);camera.updateMatrixWorld()
  }
}
