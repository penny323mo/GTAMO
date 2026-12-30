import {Quaternion,Vector3,type Object3D} from 'three'

const dir=new Vector3(),want=new Vector3(),here=new Vector3(),turn=new Quaternion(),frame=new Quaternion(),facing=new Quaternion(),parent=new Quaternion(),rest=new Quaternion()

type Goals=[number,number,number][]
/** Point each arm along two directions given in the body's own frame. */
function arms(root:Object3D,weight:number,goals:(s:number)=>Goals){
  root.updateWorldMatrix(true,true)
  root.getWorldQuaternion(facing)
  for(const [side,s] of [['Left',1],['Right',-1]] as const){
    const chain=['Arm','ForeArm','Hand'].map(n=>root.getObjectByName(side+n)),list=goals(s)
    for(let i=0;i<2;i++)aim(chain[i],chain[i+1],want.fromArray(list[i]).normalize().applyQuaternion(facing),weight)
  }
  root.updateWorldMatrix(false,true)
}
function aim(bone:Object3D|undefined,child:Object3D|undefined,to:Vector3,weight:number){
  if(!bone||!child||!bone.parent)return
  bone.updateWorldMatrix(true,true)
  child.getWorldPosition(dir).sub(bone.getWorldPosition(here)).normalize()
  turn.setFromUnitVectors(dir,to).slerp(rest,1-weight)
  bone.getWorldQuaternion(frame).premultiply(turn)
  bone.quaternion.copy(bone.parent.getWorldQuaternion(parent).invert().multiply(frame))
}

/** Raise both hands in the air over whatever pose the body holds. */
export function raiseHands(root:Object3D,weight:number,time=0){
  if(weight>0)arms(root,weight,s=>[[.86*s,.3,.22],[.16*s,1,.12+.012*Math.sin(time*2.1+s)]])
}
/** Bring them down and round, wrists together behind the waist. */
export function handsBehind(root:Object3D,weight:number){
  if(weight>0)arms(root,weight,s=>[[.3*s,-.86,-.42],[-.76*s,-.5,-.42]])
}
const wrist=new Vector3(),shoulder=new Vector3(),elbow=new Vector3(),pole=new Vector3()
export type Reach={weight:number;left:Vector3;right:Vector3}
/** Take hold of something: each hand goes to its point, elbows out and down. */
export function reachFor(root:Object3D,weight:number,left:Vector3,right:Vector3){
  if(weight<=0)return
  root.updateWorldMatrix(true,true)
  root.getWorldQuaternion(facing)
  for(const [side,s,at] of [['Left',1,left],['Right',-1,right]] as const){
    const arm=root.getObjectByName(side+'Arm'),fore=root.getObjectByName(side+'ForeArm'),hand=root.getObjectByName(side+'Hand')
    if(!arm||!fore||!hand)continue
    arm.getWorldPosition(shoulder);fore.getWorldPosition(elbow);hand.getWorldPosition(wrist)
    const a=shoulder.distanceTo(elbow),b=elbow.distanceTo(wrist)
    const line=want.copy(at).sub(shoulder),d=Math.min(line.length(),(a+b)*.995);line.normalize()
    const along=(a*a-b*b+d*d)/(2*d),out=Math.sqrt(Math.max(0,a*a-along*along))
    pole.set(.6*s,-1,-.1).applyQuaternion(facing).addScaledVector(line,-pole.dot(line)).normalize()
    elbow.copy(line).multiplyScalar(along).addScaledVector(pole,out).normalize()
    wrist.copy(shoulder).addScaledVector(line,d)
    aim(arm,fore,elbow,weight)
    fore.updateWorldMatrix(true,true)
    aim(fore,hand,want.copy(wrist).sub(fore.getWorldPosition(shoulder)).normalize(),weight)
  }
  root.updateWorldMatrix(false,true)
}
