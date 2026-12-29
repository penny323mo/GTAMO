import {Quaternion,Vector3} from 'three'
import type {Motion} from './locomotion.ts'
import type {PlayerCapture} from './player-capture.ts'

const across=new Vector3(1,0,0),axis=new Vector3(),tilt=new Quaternion()
const pitch=(q:Quaternion)=>-Math.asin(Math.min(1,Math.max(-1,axis.set(0,0,1).applyQuaternion(q).y)))
function smooth(x:number){
 const t=Math.min(1,Math.max(0,x))
 return t*t*(3-2*t)
}

export function measuredRoll(player:PlayerCapture,m:Motion){
 return player.rolledSteps&&m.moving&&m.forward===1&&m.time>=m.pivotUntil&&
  (player.clip.startsWith('CMUBrisk')||player.clip.startsWith('CMUSprint')||player.clip.startsWith('CMUJog'))
}

// Preserve sagittal motion in the terrain frame. The moving heel and
// the ball of the trainer share a heading, but not an angular velocity.
// A few degrees of capture noise near flat contact compress the tread.
// On push-off the toe stays tangent until the shoe starts to unbend.
export function rollSole(foot:Quaternion,toes:Quaternion,flat:Quaternion){
 const angle=pitch(foot),tip=pitch(toes)
 const heel=angle*smooth((Math.abs(angle)-.025)/.055)
 const front=heel<0?Math.min(heel,tip)*smooth(-heel/.14):
  Math.min(heel,Math.max(0,tip))*smooth((heel-.21)/.43)
 foot.copy(flat).multiply(tilt.setFromAxisAngle(across,heel))
 toes.copy(flat).multiply(tilt.setFromAxisAngle(across,front))
 return !heel&&!front
}
