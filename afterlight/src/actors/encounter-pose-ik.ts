import {Euler, Matrix4, Quaternion, Vector3, type Bone, type Object3D} from 'three'
import type {JointName} from './humanoid.ts'

export type Body={root:Object3D;joints:Partial<Record<JointName,Bone>>;motion?:{speed:number;rightSupportIn?:number}
  capture?:{readonly finishingBrake:boolean;readonly clip?:string}}
export type Side='L'|'R'
export const clamp=(n:number,a=0,b=1)=>Math.min(b,Math.max(a,n))
export function smooth(a:number,b:number,v:number){
  const u=clamp((v-a)/(b-a))
  return u*u*(3-2*u)
}
export const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const v=()=>new Vector3(),q=()=>new Quaternion()
const frame=new Euler(),turn=q()
export function rotate(b:Bone,x:number,y:number,z:number){
  b.quaternion.multiply(turn.setFromEuler(frame.set(x,y,z,'YXZ')))
}

// Work above the pelvis in the unscaled skeleton frame. The pedestrian mesh
// has a nonuniform scale, while the lead's height is carried by its root.
function pathTo(frame:Object3D,tip:Object3D){
  const path:Object3D[]=[]
  for(let n:Object3D|null=tip;n!==frame;n=n.parent){
    if(!n)throw Error('角色動作骨架層次不符')
    path.unshift(n)
  }
  return path
}
const part=v(),joint=v(),bone=v(),axis=v(),bend=v(),inverse=q(),orientation=q()
type ChainPose=[Quaternion,Quaternion,Quaternion]
export const chainPose=():ChainPose=>[q(),q(),q()]
export class Chain{
  private readonly path:Object3D[]
  private readonly a:Bone
  private readonly b:Bone
  readonly end:Bone
  readonly start=v()
  readonly point=v()
  readonly rotation=q()
  private readonly l1:number
  private readonly l2:number
  constructor(frame:Object3D,a:Bone,b:Bone,end:Bone){
    this.a=a;this.b=b;this.end=end;this.path=pathTo(frame,a.parent!)
    this.l1=b.position.length();this.l2=end.position.length()
  }
  private origin(){
    this.start.set(0,0,0);orientation.identity()
    for(const parent of this.path){
      this.start.add(part.copy(parent.position).applyQuaternion(orientation))
      orientation.multiply(parent.quaternion)
    }
    this.start.add(part.copy(this.a.position).applyQuaternion(orientation))
  }
  capture(pose?:ChainPose){
    this.origin()
    this.rotation.copy(orientation).multiply(this.a.quaternion)
    this.point.copy(this.start).add(part.copy(this.b.position).applyQuaternion(this.rotation))
    pose?.[0].copy(this.rotation)
    this.rotation.multiply(this.b.quaternion)
    pose?.[1].copy(this.rotation)
    this.point.add(part.copy(this.end.position).applyQuaternion(this.rotation))
    this.rotation.multiply(this.end.quaternion)
    pose?.[2].copy(this.rotation)
  }
  // Blend in rig space, then localise from the wrist back up. Blending
  // the three local rotations separately compounds the bend of the
  // moving chest and can swing the covering fist below the waist.
  blendPose(from:ChainPose,to:ChainPose,t:number){
    this.origin()
    this.a.quaternion.copy(from[0]).slerp(to[0],t)
    this.b.quaternion.copy(from[1]).slerp(to[1],t)
    this.end.quaternion.copy(from[2]).slerp(to[2],t)
    this.end.quaternion.premultiply(inverse.copy(this.b.quaternion).invert())
    this.b.quaternion.premultiply(inverse.copy(this.a.quaternion).invert())
    this.a.quaternion.premultiply(orientation.invert())
  }
  solve(target:Vector3,rotation:Quaternion,pole:Vector3){
    this.origin()
    const a=this.l1,b=this.l2
    const gap=axis.subVectors(target,this.start).length()
    const d=clamp(gap,Math.abs(a-b)+.0001,a+b-.00001)
    if(gap<1e-7)axis.set(0,-1,0)
    else axis.multiplyScalar(1/gap)
    const along=(a*a-b*b+d*d)/(2*d)
    bend.copy(pole).addScaledVector(axis,-axis.dot(pole))
    if(bend.lengthSq()<1e-6)bend.set(0,0,1).addScaledVector(axis,-axis.z)
    joint.copy(this.start).addScaledVector(axis,along)
      .addScaledVector(bend.normalize(),Math.sqrt(Math.max(0,a*a-along*along)))
    inverse.copy(orientation).invert()
    this.a.quaternion.setFromUnitVectors(bone.copy(this.b.position).normalize(),
      part.subVectors(joint,this.start).applyQuaternion(inverse).normalize())
    orientation.multiply(this.a.quaternion)
    inverse.copy(orientation).invert()
    this.b.quaternion.setFromUnitVectors(bone.copy(this.end.position).normalize(),
      part.copy(this.start).addScaledVector(axis,d).sub(joint).applyQuaternion(inverse).normalize())
    this.end.quaternion.copy(orientation).multiply(this.b.quaternion).invert().multiply(rotation)
  }
}

const x=v(),y=v(),z=v(),basis=new Matrix4(),wr=q(),point=v(),pole=v()
function palmFrame(forward:Vector3,index:Vector3,out:Quaternion){
  y.copy(forward).normalize().negate()
  z.copy(index).addScaledVector(y,-y.dot(index)).normalize()
  x.crossVectors(y,z).normalize()
  return out.setFromRotationMatrix(basis.makeBasis(x,y,z))
}
type Finger={bone:Bone;closed:Quaternion;rest:Quaternion}
// The lead has 15 articulated phalanges per hand. Pedestrians have a single grip.
export class Arm{
  readonly chain:Chain
  readonly s:number
  private readonly correction=q()
  private readonly offset:Vector3
  private readonly grip?:Bone
  private readonly fingers:Finger[]=[]
  constructor(actor:Body,frame:Object3D,side:Side){
    this.s=side==='L'?1:-1
    const bones=actor.joints,prefix=side==='L'?'LeftHand':'RightHand'
    const hand=bones['hand.'+side as JointName]!
    this.chain=new Chain(frame,bones['shoulder.'+side as JointName]!,bones['elbow.'+side as JointName]!,hand)
    const digit=(name:string)=>hand.getObjectByName(prefix+name) as Bone|undefined
    const middle=digit('Middle1'),index=digit('Index1'),little=digit('Pinky1')
    this.grip=hand.getObjectByName('grip.'+side) as Bone|undefined
    this.offset=(middle??this.grip)?.position.clone()??new Vector3(0,-.081,0)
    const toward=index&&little?v().subVectors(index.position,little.position):new Vector3(0,0,1)
    const palm=palmFrame(this.offset,toward,q())
    this.correction.copy(palm).invert()
    for(const [i,name] of ['Index','Middle','Ring','Pinky','Thumb'].entries()){
      const open=q(),closed=q()
      for(let k=1;k<=3;k++){
        const current=digit(name+k),next=digit(name+(k+1))
        if(!current)continue
        const rest=(next??current).position.clone().normalize()
        const shape=(full:boolean,parent:Quaternion)=>{
          const goal=v()
          if(i===4){
            const curl=(full?[.73,.4,.07]:[.43,.23,.12])[k-1]
            goal.set(-this.s*curl,-.93,.39-k*(full?.188:.061))
          }else{
            const angle=(full?[1.26,2.51,3.02]:[.23,.46,.72])[k-1]+.041*i
            goal.set(-this.s*Math.sin(angle),-Math.cos(angle),(.7-i)*(full?-.072:.04))
          }
          const orient=q().setFromUnitVectors(rest,goal.normalize().applyQuaternion(palm))
          const result=parent.clone().invert().multiply(orient)
          parent.copy(orient)
          return result
        }
        this.fingers.push({bone:current,rest:shape(false,open),closed:shape(true,closed)})
      }
    }
  }
  // Slerping the wrist and elbow separately traces an arc. Even when
  // both endpoints clear the wall this intermediate arc may not.
  limitFront(z:number){
    this.chain.capture()
    const grip=point.copy(this.offset).applyQuaternion(this.chain.rotation).add(this.chain.point)
    const beyond=grip.z-z
    if(beyond<=0)return
    point.copy(this.chain.point);point.z-=beyond
    this.chain.solve(point,this.chain.rotation,pole.set(this.s*.55,-1,-.24))
  }
  reach(grasp:Vector3,pitch:number,grip:number,flare:number,twist=0,frame?:Quaternion,elbow?:Vector3){
    const s=this.s
    palmFrame(point.set(0,Math.sin(pitch),Math.cos(pitch)),
      pole.set(0,Math.cos(pitch),-Math.sin(pitch)),wr)
    if(twist)wr.multiply(turn.setFromAxisAngle(y.set(0,1,0),twist))
    if(frame)wr.premultiply(frame)
    wr.multiply(this.correction)
    point.copy(grasp).sub(part.copy(this.offset).applyQuaternion(wr))
    pole.set(s*flare,-1,-.24)
    if(elbow){
      // The source pole is relative to a forward reach. Transport it
      // onto the real, possibly shorter, shoulder-to-wrist direction.
      this.chain.capture()
      axis.subVectors(point,this.chain.start).normalize()
      elbow.applyQuaternion(turn.setFromUnitVectors(y.set(0,0,1),axis))
      const offset=elbow.length()
      // A nearly straight arm has no stable bend plane. Back off there
      // and reject poses folding the elbow across the player's ribcage.
      if(offset>0){
        elbow.multiplyScalar(1/offset)
        pole.normalize()
        const agreement=Math.max(0,pole.dot(elbow))**2
        const certainty=smooth(0,.09,offset)
        pole.lerp(elbow,certainty*agreement)
      }
    }
    this.chain.solve(point,wr,pole)
    if(this.grip)this.grip.rotation.z=-s*1.38*grip
    for(const finger of this.fingers)finger.bone.quaternion.copy(finger.rest).slerp(finger.closed,grip)
  }
}
