import {loose,posts,type Light} from '../city/street-placement.ts'
import type {Thing} from '../city/street-things.ts'
import {applyImpact,type Motor} from '../sim/motor.ts'
import type {Obstacle,Physics} from '../sim/physics.ts'

/** Slower than this, a lamp post holds. */
export const snapSpeed=6
/** And this is enough for a bollard or a bin. */
export const looseSpeed=3.6
export type Felled={box:Obstacle;light?:Light;thing?:Thing;yaw:number}
/** The post a moving car is about to run into this tick. It gives way before the
 * two meet, so that the car loses some speed rather than all of it. */
export function runDown(m:Motor,physics:Pick<Physics,'visitSolids'|'remove'>,dt:number):Felled|undefined{
  const v=m.speed
  if(!m.seated||m.kind==='bike'||Math.abs(v)<looseSpeed)return
  const going=Math.sign(v),s=Math.sin(m.yaw)*going,k=Math.cos(m.yaw)*going
  const front=m.length/2,reach=front+Math.abs(v)*dt*2+.25
  let found:Felled|undefined
  physics.visitSolids({x:m.x,y:m.y+.8,z:m.z},{x:reach+.3,y:.5,z:reach+.3},box=>{
    const light=Math.abs(v)<snapSpeed?undefined:posts.get(box),item=loose.get(box)
    // Railings are bolted down: they take the speed that a lamp post does.
    const thing=item?.kind==='rail'&&Math.abs(v)<snapSpeed?undefined:item
    if(!light&&!thing||found)return
    const dx=box.x-m.x,dz=box.z-m.z,ahead=dx*s+dz*k
    // Half its extent along and across the way the car is going.
    const c=Math.abs(Math.cos(box.yaw-m.yaw)),n=Math.abs(Math.sin(box.yaw-m.yaw))
    const deep=thing?(n*box.width+c*box.depth)/2:0,wide=thing?(c*box.width+n*box.depth)/2+.04:.2
    if(ahead<front-.6-deep||ahead>reach+deep||Math.abs(dx*k-dz*s)>m.width/2+wide)return
    found={box,light,thing,yaw:Math.atan2(s,k)}
  })
  if(!found||!physics.remove(found.box))return
  const keep=found.thing?found.thing.kind==='rail'?.88:.95:.86
  applyImpact(m,Math.min(8,Math.abs(v)*(found.thing?.18:.4)))
  m.speed*=keep
  // The next tick must not take this for a rejected move.
  if(m.ride)m.ride.u*=keep
  return found
}
