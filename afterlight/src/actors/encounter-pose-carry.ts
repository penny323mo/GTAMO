import type {Vector3} from 'three'
import {clamp,smooth} from './encounter-pose-ik.ts'
import type {Vec3} from '../sim/physics.ts'

export const THROW_DURATION=.8,THROW_RELEASE=.5
export type EncounterCarry={
  kind:'bin'|'crate'|'can';phase?:number
  /** The actual clipped centre. Read-only and valid until the next physics tick. */
  centre?:Vec3
  pickup?:{phase:number;distance:number}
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
