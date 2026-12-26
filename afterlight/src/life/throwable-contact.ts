import type R from '@dimforge/rapier3d-compat'
import type {ThrowHit,ThrowTarget} from './throwable-street.ts'
import type {StreetProp} from './throwable-motion.ts'

/** Continuous, ordered approach to upright bystanders. Only the caller owns
 * their reactions. Ignore the player's grip, quiet drops and repeat contacts. */
export function streetImpact(item:StreetProp,body:R.RigidBody,people:readonly ThrowTarget[],
  seen:Set<number>,onHit?:((hit:ThrowHit)=>void)){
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
    if(Math.abs(ax)>radius+Math.abs(dx)||Math.abs(az)>radius+Math.abs(dz))continue
    const dot=ax*dx+az*dz,c=ax*ax+az*az-radius*radius,disc=dot*dot-l2*c
    if(disc<0||dot>=0&&c>0)continue
    const time=c<=0?0:(-dot-Math.sqrt(disc))/l2
    if(time<0||time>1||time>=first||!Number.isFinite(time))continue
    const y=a.y+(b.y-a.y)*time
    if(y-item.half.y>p.y+1.73||y+item.half.y<p.y+.018)continue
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
