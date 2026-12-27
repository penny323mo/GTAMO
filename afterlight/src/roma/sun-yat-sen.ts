import type {Faces,Props} from '../render/geometry.ts'
import {contains} from '../world/index.ts'
import type {Point,Road} from '../world/types.ts'

// © OpenStreetMap contributors, see GEODATA.txt. These are the four directed
// centre lines, not observations of the paint at the corners of the junction.
const nodes=[4051774595,518463863,2917006396,5425558459]
const corners:Point[]=[[-468.83,244.67],[-451.62,240.40],[-451.57,250.27],[-468.79,254.25]]
const ways=[708079737,562893032,708079739,562893033]
const widths=[6.95,6.95,6.95,10.10]

export function sunJunction(roads:readonly Road[],altitude:ReadonlyMap<number,number>,replaced?:number){
  return ways.every((id,i)=>{
    if(id===replaced)return false
    const r=roads.find(r=>r.id===id)
    if(!r||!r.oneway||r.bridge||r.tunnel||r.layer!==0||r.width!==widths[i]||r.nodes.length!==2||r.points.length!==2)return false
    return r.nodes.every((n,j)=>{
      const k=(i+j)%4,[x,z]=corners[k]
      return n===nodes[k]&&altitude.get(n)===0&&r.points[j][0]===x&&r.points[j][1]===z
    })
  })
}

export function onSunJunction(x:number,z:number){
  return x>=-468.83&&x<=-451.57&&z>=240.4&&z<=254.25&&contains(x,z,corners)
}

export const sunBox:Point[]=[[-473.288,242.814],[-449.288,236.859],[-449.208,252.675],[-473.223,258.225]]

export function paveSunJunction(streets:Faces,paint:Props){
  // Keep the existing strips on top and share the same asphalt batch and weather.
  streets.polygon(corners,-.009,2.05)
  // The perimeter follows the mapped skew. Leave extra room at the east
  // zebra. These offsets and spacing are estimates, not surveyed positions.
  const frame=sunBox
  const width=.15,spacing=2.4
  const stripe=(x:number,z:number,u:number,v:number,length:number)=>
    paint.stripe(x,.003,z,length,width,0xffc322,Math.atan2(-v,u))
  const sides=frame.map(([x,z],i)=>{
    const [a,b]=frame[(i+1)%4],len=Math.hypot(a-x,b-z),u=(a-x)/len,v=(b-z)/len
    stripe((x+a)/2,(z+b)/2,u,v,len)
    return {x,z,u,v}
  })
  const angle=Math.atan2(sides[0].v,sides[0].u)
  for(const sign of [-1,1]){
    const u=Math.cos(angle+sign*Math.PI/4),v=Math.sin(angle+sign*Math.PI/4)
    for(let i=-6;i<=6;i++){
      const x=-461.25-v*i*spacing,z=247.64+u*i*spacing
      let lo=-Infinity,hi=Infinity
      // Intersect the line with the four inward half-planes. Include both
      // corners of each square end, not just the centre of the stripe.
      for(const edge of sides){
        const slope=v*edge.u-u*edge.v
        const margin=width/2*Math.abs(u*edge.u+v*edge.v)
        const t=(margin-(z-edge.z)*edge.u+(x-edge.x)*edge.v)/slope
        if(slope>0)lo=Math.max(lo,t)
        else hi=Math.min(hi,t)
      }
      if(hi-lo<=width)continue
      const mid=(lo+hi)/2
      stripe(x+u*mid,z+v*mid,u,v,hi-lo)
    }
  }
}

export const sunCrossLink=(id:number)=>id===ways[0]||id===ways[2]
