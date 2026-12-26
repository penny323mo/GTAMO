import type {Point} from '../world/types.ts'
import {edges,locate,type Edge} from './sightline-kit.ts'
import {type Site,type Vertex} from './west-kit.ts'
import {cornice} from './west-portals.ts'

// © OpenStreetMap contributors, ODbL 1.0. Separate from the nine enclosed hotel
// ways. This ring is a roof, not another solid storey in the generic building pass.
export const westCanopyIds:number[]=[605485398]
const drive:Point[]=[
  [-565.23,234.49],[-559.99,233.57],[-554.35,233.66],[-550.90,234.20],[-547.21,235.39],
  [-543.99,237.59],[-541.82,240.74],[-542.00,243.79],[-543.30,246.92],[-545.66,248.83],
  [-549.05,250.55],[-554.25,251.61],[-558.75,251.92],[-563.71,251.63],[-567.53,250.74],
  [-572.05,248.89],[-574.70,246.31],[-575.14,242.69],[-574.00,239.16],[-571.67,236.45],
  [-568.45,235.03],
]
const cx=-558.52,cz=242.74

/** The real covered loop remains open down to the kerb. Faceted aluminium,
 * recessed brass coffers, radial beams and a shaded blue glass central light. */
export function dropOff(s:Site,f:Edge,x:number){
  const b=s.mid.body,n=s.near.body
  cornice(b,f,x-11.91,x+14.38,[[5.86,-.45],[5.86,5.87,0x977553],[5.96,6.03,0xefdebc,3],
    [6.43,6.08,0xf6efdc],[6.66,5.86,0x8f7657],[6.66,-.46,0x635844]])
  const section=[[.109,6.98],[.38,6.75,0x4c5556],[.391,6.73,0xe8cd81,3],
    [.42,6.33,0xa2804f],[.63,6.16,0xac8b63],[.65,6.04,0xffe5a4,1],
    [.91,6.04,0x7a654a],[.969,5.96,0xe3ba79],[1,6.12,0xffefd2],
    [1,6.37,0xf3e5ca],[.995,6.52,0x86664a],[.999,6.63,0xffe9be,3],
    [.996,7.16,0xf9efda],[.982,7.44,0xceb88e],[.942,7.56,0x9e957d]]
  const roof:Point[]=[]
  for(const v of drive)roof.push([cx+.942*(v[0]-cx),cz+.942*(v[1]-cz)])
  s.far.body.roof(roof,7.56,0xb59b74)
  for(const u of edges(drive)){
    const p=(t:number,k:number,y:number):Vertex=>{
      const [x,z]=locate(u,t*u.l,0)
      return [cx+k*(x-cx),y,cz+k*(z-cz)]
    }
    s.far.body.quad(p(0,.976,6.29),p(1,.976,6.29),p(1,.94,7.55),p(0,.94,7.55),0xd1bf9f)
    for(let i=1;i<section.length;i++){
      const [a,y]=section[i-1],[q,h,c,l]=section[i]
      const layer=i===1?s.mid.glass:b
      layer.quad(p(0,a,y),p(1,a,y),p(1,q,h),p(0,q,h),c,l)
    }
    n.quad(p(.43,.135,6.91),p(.565,.135,6.91),p(.528,.91,5.99),p(.473,.91,5.99),0xeac685,1)
    for(const r of [.51,.79]){
      const [x,,z]=p(.13,r,5.95)
      n.quad([x-.144,5.93,z-.14],[x+.144,5.93,z-.14],[x+.144,5.93,z+.14],[x-.144,5.93,z+.14],0xffe3a9,3)
    }
  }
  s.mid.glass.quad([cx-1.91,6.984,cz-1.14],[cx+1.91,6.984,cz-1.14],
    [cx+1.91,6.984,cz+1.14],[cx-1.91,6.984,cz+1.14],0xffdf9f,3)
}
