import type {Physics} from '../sim/physics.ts'
import type R from '@dimforge/rapier3d-compat'
import type {ThrowHit,ThrowTarget} from './throwable-street.ts'
import type {StreetProp} from './throwable-motion.ts'

// The thrower's eye and even the centre of a tilted bin can clear a rail
// while its lower rim is still behind it. Test the vertical slice shared
// with this resident, only for candidates that passed the swept cylinder.
function screened(world:Physics,item:StreetProp,body:R.RigidBody,p:ThrowTarget,x:number,y:number,z:number){
  const q=body.rotation(),h=item.half
  const rise=h.x*Math.abs(2*(q.x*q.y+q.w*q.z))+h.y*Math.abs(1-2*(q.x*q.x+q.z*q.z))
    +h.z*Math.abs(2*(q.y*q.z-q.w*q.x))
  const lo=Math.max(y-rise,p.y+.018),hi=Math.min(y+rise,p.y+1.73)
  if(hi<=lo)return
  const dx=(p.x-x)/2,dz=(p.z-z)/2
  const centre={x:x+dx,y:(lo+hi)/2,z:z+dz}
  let blocked=false
  world.visitSolids(centre,{x:Math.abs(dx),y:(hi-lo)/2,z:Math.abs(dz)},box=>{
    const base=box.base??0
    if(blocked||base>=hi||base+(box.height??32)<=lo)return
    // Segment vs oriented rectangle. Check both box axes and the segment
    // normal, so a nearby post or a yawed corner alone cannot stop the hit.
    const c=Math.cos(box.yaw),s=Math.sin(box.yaw),a=centre.x-box.x,b=centre.z-box.z
    const u=a*c-b*s,v=a*s+b*c,l=dx*c-dz*s,r=dx*s+dz*c
    const w=box.width/2,d=box.depth/2
    blocked=Math.abs(u)<=w+Math.abs(l)&&Math.abs(v)<=d+Math.abs(r)&&
      Math.abs(u*r-v*l)<=w*Math.abs(r)+d*Math.abs(l)
  })
  return blocked
}

/** Continuous, ordered approach to upright bystanders. Only the caller owns
 * their reactions. Ignore the player's grip, quiet drops and repeat contacts. */
export function streetImpact(item:StreetProp,body:R.RigidBody,people:readonly ThrowTarget[],
  seen:Set<number>,covered:Set<number>,world:Physics,onHit?:((hit:ThrowHit)=>void)){
  if(!people.length)return
  const a=item.position,b=body.translation(),v=body.linvel()
  const speed=Math.hypot(v.x,v.y,v.z)
  if(speed<1.27)return
  const dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz
  const radius=.302+Math.max(item.half.x,item.half.z)
  let first=Infinity,contact:ThrowTarget|undefined
  for(const p of people){
    if(seen.has(p.id)||!Number.isFinite(p.x+p.y+p.z+p.id))continue
    const ax=a.x-p.x,az=a.z-p.z
    // An overlap that began behind cover is not a new approach simply
    // because the centre moved past the same barrier on the next substep.
    // A later re-entry, e.g. after a real bounce, is eligible again.
    if(covered.has(p.id)){
      if(ax*ax+az*az<=radius*radius&&a.y-item.half.y<=p.y+1.73&&a.y+item.half.y>=p.y+.018)continue
      covered.delete(p.id)
    }
    if(Math.abs(ax)>radius+Math.abs(dx)||Math.abs(az)>radius+Math.abs(dz))continue
    const dot=ax*dx+az*dz,c=ax*ax+az*az-radius*radius,disc=dot*dot-l2*c
    if(disc<0||dot>=0&&c>0)continue
    const time=c<=0?0:(-dot-Math.sqrt(disc))/l2
    if(time<0||time>1||time>=first||!Number.isFinite(time))continue
    const y=a.y+(b.y-a.y)*time
    if(y-item.half.y>p.y+1.73||y+item.half.y<p.y+.018)continue
    const blocked=screened(world,item,body,p,a.x+dx*time,y,a.z+dz*time)
    if(blocked===undefined)continue
    if(blocked){covered.add(p.id);continue}
    first=time;contact=p
  }
  if(!contact)return
  const x=a.x+first*dx,z=a.z+first*dz,y=a.y+(b.y-a.y)*first
  const l=Math.hypot(x-contact.x,z-contact.z)||1
  const nx=(x-contact.x)/l,nz=(z-contact.z)/l,closing=-(v.x*nx+v.z*nz)
  if(closing<.273)return
  seen.add(contact.id)
  const bounce=item.kind==='can'?.34:.214,change=closing*(1+bounce)
  body.setTranslation({x:x+nx*.009,y,z:z+nz*.009},true)
  body.setLinvel({x:v.x+nx*change,y:v.y*.543,z:v.z+nz*change},true)
  const spin=body.angvel()
  body.setAngvel({x:spin.x*.58+nz*.81,y:spin.y*.47,z:spin.z*.58-nx*.81},true)
  onHit?.({id:contact.id,item:item.id,kind:item.kind,speed,impulse:change*item.mass,
    x:contact.x+nx*.302,y:Math.max(contact.y,Math.min(contact.y+1.73,y)),z:contact.z+nz*.302})
}
