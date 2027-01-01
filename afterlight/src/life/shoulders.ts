import type {Position} from '../world/types.ts'

/** Somebody on a footway who can be asked to make room. */
export interface Walker extends Position {
  y:number;id:number;visible:boolean
  /** Take up to this much of a side step; false where there is no room or the person stays put. */
  yieldGround(dx:number,dz:number,dt:number):boolean
}
/** Shoulder to shoulder, in metres: less than this and two bodies share a place. */
export const shoulder=.56
/** Planning round one another is done a step ahead, one person at a time, and
 * friends leave each other out of it. Whoever still ends up in the same place
 * is eased apart here, over pavement only. */
export function partCompany(people:readonly Walker[],dt:number,held?:(id:number)=>boolean){
  for(let i=1;i<people.length;i++){
    const a=people[i]!
    if(!a.visible)continue
    for(let j=0;j<i;j++){
      const b=people[j]!
      let dx=a.x-b.x,dz=a.z-b.z
      if(dx>shoulder||dx<-shoulder||dz>shoulder||dz<-shoulder||!b.visible||Math.abs(a.y-b.y)>1.2)continue
      let d=Math.hypot(dx,dz)
      if(d>=shoulder||held?.(a.id)||held?.(b.id))continue
      // Exactly on top of one another: any way out will do, always the same one.
      if(d<.02){const t=(a.id*7+b.id)%628/100;dx=Math.sin(t);dz=Math.cos(t);d=1}
      const go=Math.min(1.15,(shoulder-Math.min(d,shoulder-.1))*6)*dt,x=dx/d*go,z=dz/d*go
      const one=a.yieldGround(x,z,dt),two=b.yieldGround(-x,-z,dt)
      // With a wall on one side the other makes all the room.
      if(!one&&two)b.yieldGround(-x,-z,dt)
      else if(one&&!two)a.yieldGround(x,z,dt)
      else if(!one&&!two&&!a.yieldGround(-z,x,dt))b.yieldGround(z,-x,dt)
    }
  }
}
