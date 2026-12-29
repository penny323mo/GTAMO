import type {Bone} from 'three'
import {ringBones} from './boxing-keys.ts'
import type {Body} from './encounter-pose-ik.ts'
import type {JointName} from './humanoid.ts'

// Only the recording uses these channel names. Exporters may rename the
// character's mapped joints. A pedestrian has no clavicle or middle spine.
const channel={
 Hips:'pelvis',Spine:'spine',Spine1:'ribs',Spine2:'chest',Neck:'neck',Head:'head',
 LeftShoulder:'clavicle.L',LeftArm:'shoulder.L',LeftForeArm:'elbow.L',LeftHand:'hand.L',
 RightShoulder:'clavicle.R',RightArm:'shoulder.R',RightForeArm:'elbow.R',RightHand:'hand.R'
} as const satisfies Record<typeof ringBones[number],JointName>

export function combatRig(actor:Body){
 const bones:Bone[]=[]
 for(const name of ringBones){
  const joint=actor.joints[channel[name]]
  if(!joint?.isBone)return
  bones.push(joint)
 }
 return bones
}
