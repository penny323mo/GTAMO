import {atOnce} from './steps.ts'
import type {Point} from '../world/types.ts'
type Skin={at:ArrayLike<number>;index:ArrayLike<number>}
/** Whether something lies on top of a lawn here. The widths of the roads do not
 * tell: rounded corners and the fillets of a junction reach further. So ask the
 * very triangles that are drawn, those above the height of the turf. */
export const laidOver=(skins:readonly Skin[],lawns:readonly (readonly Point[])[],turf?:number,size?:number)=>atOnce(layOver(skins,lawns,turf,size))
export function* layOver(skins:readonly Skin[],lawns:readonly (readonly Point[])[],turf=-.019,size=6){
  const boxes=lawns.map(l=>{let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity;for(const [x,z] of l){a=Math.min(a,x);b=Math.min(b,z);c=Math.max(c,x);d=Math.max(d,z)}return [a-1,b-1,c+1,d+1] as const})
  const cells=new Map<number,number[]>(),key=(i:number,j:number)=>(i+4096)*8192+j+4096
  for(const {at,index} of skins)for(let t=0;t<index.length;t+=3){
    if(t%12000===11997)yield
    const a=index[t]!*3,b=index[t+1]!*3,c=index[t+2]!*3
    if(Math.max(at[a+1]!,at[b+1]!,at[c+1]!)<=turf||Math.min(at[a+1]!,at[b+1]!,at[c+1]!)>.6)continue
    const x0=Math.min(at[a]!,at[b]!,at[c]!),x1=Math.max(at[a]!,at[b]!,at[c]!),z0=Math.min(at[a+2]!,at[b+2]!,at[c+2]!),z1=Math.max(at[a+2]!,at[b+2]!,at[c+2]!)
    if(!boxes.some(q=>x1>q[0]&&x0<q[2]&&z1>q[1]&&z0<q[3]))continue
    for(let i=Math.floor(x0/size);i<=Math.floor(x1/size);i++)for(let j=Math.floor(z0/size);j<=Math.floor(z1/size);j++){
      const k=key(i,j);let l=cells.get(k);if(!l)cells.set(k,l=[]);l.push(at[a]!,at[a+2]!,at[b]!,at[b+2]!,at[c]!,at[c+2]!)
    }
  }
  return (x:number,z:number)=>{
    const l=cells.get(key(Math.floor(x/size),Math.floor(z/size)));if(!l)return false
    for(let t=0;t<l.length;t+=6){
      const p=(l[t+2]!-l[t]!)*(z-l[t+1]!)-(l[t+3]!-l[t+1]!)*(x-l[t]!),q=(l[t+4]!-l[t+2]!)*(z-l[t+3]!)-(l[t+5]!-l[t+3]!)*(x-l[t+2]!),r=(l[t]!-l[t+4]!)*(z-l[t+5]!)-(l[t+1]!-l[t+5]!)*(x-l[t+4]!)
      if(p>=0&&q>=0&&r>=0||p<=0&&q<=0&&r<=0)return true
    }
    return false
  }
}
