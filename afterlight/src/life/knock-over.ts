import {posts,type Light} from '../city/street-placement.ts'
import {applyImpact,type Motor} from '../sim/motor.ts'
import type {Obstacle,Physics} from '../sim/physics.ts'

/** Slower than this, a lamp post holds. */
export const snapSpeed=6
/** The post a moving car is about to run into this tick. It gives way before the
 * two meet, so that the car loses some speed rather than all of it. */
export function runDown(m:Motor,physics:Pick<Physics,'visitSolids'|'remove'>,dt:number):{box:Obstacle;light:Light;yaw:number}|undefined{
  const v=m.speed
  if(!m.seated||m.kind==='bike'||Math.abs(v)<snapSpeed)return
  const going=Math.sign(v),s=Math.sin(m.yaw)*going,k=Math.cos(m.yaw)*going
  const front=m.length/2,reach=front+Math.abs(v)*dt*2+.25
  let found:{box:Obstacle;light:Light;yaw:number}|undefined
  physics.visitSolids({x:m.x,y:m.y+.8,z:m.z},{x:reach+.3,y:.5,z:reach+.3},box=>{
    const light=posts.get(box)
    if(!light||found)return
    const dx=box.x-m.x,dz=box.z-m.z,ahead=dx*s+dz*k
    if(ahead<front-.6||ahead>reach||Math.abs(dx*k-dz*s)>m.width/2+.2)return
    found={box,light,yaw:Math.atan2(s,k)}
  })
  if(!found||!physics.remove(found.box))return
  applyImpact(m,Math.min(8,Math.abs(v)*.4))
  m.speed*=.86
  // The next tick must not take this for a rejected move.
  if(m.ride)m.ride.u*=.86
  return found
}
