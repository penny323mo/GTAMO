import type {Quaternion,Vector3} from 'three'
import {clamp,mix,smooth} from './encounter-pose-ik.ts'
import type {Vec3} from '../sim/physics.ts'

export const THROW_DURATION=.8,THROW_RELEASE=.5
export type EncounterCarry={
  kind:'bin'|'crate'|'can';phase?:number
  /** The actual clipped centre. Read-only and valid until the next physics tick. */
  centre?:Vec3
  /** Mesh-space handles stay on their original sides as the object turns. */
  handles?:{rotation:Quaternion;side:number;size:number}
  pickup?:{phase:number;distance:number;direct?:boolean}
}

/** Local metres in the unscaled rig. Physics and the overlay sample the same
 * trajectory. A visual idle bob must never become part of the launch state. */
export function carryPoint(out:Vector3,kind:EncounterCarry['kind'],phase:number,scale:Vec3,bob=0){
  const t=clamp(phase)
  const coil=smooth(0,.255,t)*(1-smooth(.255,THROW_RELEASE,t))
  const thrust=smooth(.265,.553,t)*(1-smooth(.638,.967,t))
  const follow=smooth(THROW_RELEASE,.654,t)*(1-smooth(.654,1,t))
  if(kind==='can')out.set(-.219-.069*coil+.119*thrust+.064*follow,1.104+bob+.44*coil+.346*thrust-.296*follow,
    .347-.398*coil+.436*thrust-.17*follow)
  else{
    const bin=kind==='bin'
    const z=bin?.49/scale.z+.068+.109*thrust-.011*coil:.308/scale.z+.111+.218*thrust-.063*coil
    const raise=bin?1.123-.062*coil+.039*thrust:1.108-.113*coil+.118*thrust
    out.set(0,raise+bob-.124*follow-(bin?.286:.102)/scale.y,z)
  }
  return {coil,thrust,follow}
}

// Near-constant speed with a short ease at both ends. A scoop interrupted
// before the fingers close has no time for a second, overhead wind-up.
export function scoop(u:number,r=.125){
  const t=clamp(u)
  return t<r?t*t/(2*r*(1-r)):t>1-r?1-(1-t)**2/(2*r*(1-r)):(t-.5*r)/(1-r)
}

/** Tangent / arc / tangent path around the player's torso for
 * a quick throw in the opposite direction. The endpoints are unchanged. */
export function liftAround(out:Vector3,kind:EncounterCarry['kind'],p:Vec3,home:Vector3,
    heading:number,turn:number,t:number){
  const a=Math.hypot(home.x-p.x,home.z-p.z),b=Math.hypot(out.x-p.x,out.z-p.z)
  const r=Math.min(a,b,kind==='bin'?.49:kind==='crate'?.34:.20)
  if(r<.001)return out.lerpVectors(home,out,t)
  const alpha=Math.acos(r/a),beta=Math.acos(r/b),span=Math.abs(turn)-alpha-beta
  if(span<=0)return out.lerpVectors(home,out,t)
  const u=Math.sqrt(a*a-r*r),v=Math.sqrt(b*b-r*r),arc=r*span,sign=Math.sign(turn)
  const distance=(u+v+arc)*t,start=heading+sign*alpha,y=mix(home.y,out.y,t)
  if(distance<u){
    const f=distance/u
    return out.set(mix(home.x,p.x+r*Math.sin(start),f),y,mix(home.z,p.z+r*Math.cos(start),f))
  }
  if(distance<u+arc){
    const q=start+sign*(distance-u)/r
    return out.set(p.x+r*Math.sin(q),y,p.z+r*Math.cos(q))
  }
  const end=start+sign*span,f=v>0?clamp((distance-u-arc)/v):1
  return out.set(mix(p.x+r*Math.sin(end),out.x,f),y,mix(p.z+r*Math.cos(end),out.z,f))
}
