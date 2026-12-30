import {Quaternion,Vector3,type Object3D} from 'three'

const dir=new Vector3(),want=new Vector3(),here=new Vector3(),turn=new Quaternion(),frame=new Quaternion(),facing=new Quaternion(),parent=new Quaternion(),rest=new Quaternion()

/** Raise both hands in the air over whatever pose the body holds. */
export function raiseHands(root:Object3D,weight:number,time=0){
  if(weight<=0)return
  root.updateWorldMatrix(true,true)
  root.getWorldQuaternion(facing)
  for(const [side,s] of [['Left',1],['Right',-1]] as const){
    const chain=['Arm','ForeArm','Hand'].map(n=>root.getObjectByName(side+n))
    const goals=[[.86*s,.3,.22],[.16*s,1,.12+.012*Math.sin(time*2.1+s)]]
    for(let i=0;i<2;i++){
      const bone=chain[i],child=chain[i+1]
      if(!bone||!child||!bone.parent)continue
      bone.updateWorldMatrix(true,true)
      child.getWorldPosition(dir).sub(bone.getWorldPosition(here)).normalize()
      want.fromArray(goals[i]).normalize().applyQuaternion(facing)
      turn.setFromUnitVectors(dir,want).slerp(rest,1-weight)
      bone.getWorldQuaternion(frame).premultiply(turn)
      bone.quaternion.copy(bone.parent.getWorldQuaternion(parent).invert().multiply(frame))
    }
  }
  root.updateWorldMatrix(false,true)
}
