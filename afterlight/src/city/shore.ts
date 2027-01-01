import type {Point} from '../world/types.ts'
import {atOnce} from '../render/steps.ts'

export type Quay={x:number;z:number;yaw:number}
const pitch=2.4,inset=.42

const cross=(a:Point,b:Point,c:Point,d:Point)=>{
  const side=(p:Point,q:Point,r:Point)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0])
  return side(a,b,c)*side(a,b,d)<0&&side(c,d,a)*side(c,d,b)<0
}
/** Where the pavement ends at open water, one length of railing after another.
 * An outline alone is not a shore: other ground may continue beyond it. */
export const shoreline=(...ask:Parameters<typeof shoreSteps>):Quay[]=>atOnce(shoreSteps(...ask))
/** The same, with a pause every few dozen soundings. */
export function* shoreSteps(rings:readonly (readonly Point[])[],sea:(x:number,z:number)=>boolean,
    near:(x:number,z:number)=>boolean,ways:readonly (readonly Point[])[]=[]):Generator<void,Quay[]>{
  const out:Quay[]=[];let asked=0
  for(const ring of rings){
    if(ring.length<3)continue
    let from:Point|undefined,used=0
    for(let i=0;i<ring.length;i++){
      const a=ring[i]!,b=ring[(i+1)%ring.length]!,length=Math.hypot(b[0]-a[0],b[1]-a[1])
      if(length<1e-6)continue
      // Long edges far away are passed over without measuring each step.
      for(let s=pitch-used;s<=length;s+=pitch){
        const p:Point=[a[0]+(b[0]-a[0])*s/length,a[1]+(b[1]-a[1])*s/length],q=from
        from=p
        if(!q||!near(p[0],p[1]))continue
        const dx=p[0]-q[0],dz=p[1]-q[1],l=Math.hypot(dx,dz)
        // A sharp corner folds the chord; leave it to its neighbours.
        if(l<pitch*.6)continue
        const x=(p[0]+q[0])/2,z=(p[1]+q[1])/2,nx=-dz/l,nz=dx/l
        if(++asked%24===0)yield
        const wet=(d:number)=>sea(x+nx*d,z+nz*d)
        const hand=wet(1.1)&&!wet(-.9)?-1:wet(-1.1)&&!wet(.9)?1:0
        if(!hand||ways.some(w=>w.some((e,j)=>j>0&&cross(q,p,w[j-1]!,e))))continue
        out.push({x:x+nx*hand*inset,z:z+nz*hand*inset,yaw:Math.atan2(-dz,dx)})
      }
      used=(used+length)%pitch
    }
  }
  return out
}
