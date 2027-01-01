/** A crossing to be painted: its middle, the way of the traffic over it, how deep it is and how wide the street. */
export type Zebra={x:number;z:number;u:number;v:number;deep:number;wide:number}
/** Whether two crossings lie over each other by more than a hand. */
export function overlap(a:Zebra,b:Zebra,slack=.35){
  const dx=b.x-a.x,dz=b.z-a.z
  for(const [x,z] of [[a.u,a.v],[-a.v,a.u],[b.u,b.v],[-b.v,b.u]] as const){
    const half=(q:Zebra)=>q.deep/2*Math.abs(q.u*x+q.v*z)+q.wide/2*Math.abs(q.u*z-q.v*x)
    if(Math.abs(dx*x+dz*z)>half(a)+half(b)-slack)return false
  }
  return true
}
/** Where streets fork at a crossing each of them asks for its own stripes. Only the widest gets them. */
export function apart<T extends Zebra>(list:readonly T[]):T[]{
  const out:T[]=[]
  for(const z of [...list].sort((a,b)=>b.wide-a.wide))if(!out.some(o=>overlap(o,z)))out.push(z)
  return out
}
