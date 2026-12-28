/** Ponte Governador Nobre de Carvalho. Distances along the bridge are
 * measured from the navigation opening. See design/roma/carvalho-profile.md. */
import {carvalhoAxis as axis} from '../world/marine-roads.ts'
import type {Form} from './furnish-form.ts'
import {carvalhoFenders} from './straits-fenders.ts'
import {band,cast,member,sides,type Run,type Station} from './straits-frames.ts'

const chalk=0xe0dfd6,concrete=0xc6c8bf,base=0x51564c
function pileRow(b:Form,q:Station){
  // Each low viaduct support has an inner vertical pile and a splayed
  // outer pile on either side. Continue below the water even at the shore.
  const top=q.y-.97,h=top-.55
  cast(b,q,0,h,top,6.84,.74,concrete,8.67,.8)
  for(const side of sides){
    member(b,q.q(2.49*side,-2.45),q.q(2.49*side,h+.08),.32,chalk)
    const splay=3.08+(h+2.45)*.16
    member(b,q.q(splay*side,-2.45),q.q(3.08*side,h+.08),.307,concrete)
  }
}

// Split the existing tapered pier along the tide mark below its pale cap.
function footing(b:Form,q:Station,u:number,y:number,w:number,d:number,top:number,depth:number){
  const h=-.59+.089*Math.sin(q.z*2.17+u*.08),k=(h+1.14)/(y+1.14)
  const a=w+k*(top-w),v=d+k*(depth-d)
  cast(b,q,u,-1.14,h,w,d,0x828073,a,v)
  cast(b,q,u,h,y,a,v,0xb9b9ac,top,depth)
}

function highPair(b:Form,q:Station,channel:boolean){
  const foot=channel?1.84:.72,top=q.y-(channel?3.02:.95)
  const spread=2.57,w=channel?1.15:.68,d=channel?1.94:1.16
  const underside=top-(channel?.95:.68)
  if(channel){
    cast(b,q,0,-2.38,-1.14,8.43,3,base)
    footing(b,q,0,foot,8.36,2.93,7.6,2.51)
  }
  for(const k of sides){
    const u=k*spread
    if(!channel){
      cast(b,q,u,-2.38,-1.14,1.96,2.23,base)
      footing(b,q,u,foot,1.94,2.21,1.26,1.58)
    }
    cast(b,q,u,foot,underside+.06,w,d,chalk)
  }
  cast(b,q,0,underside,top,6.49,d,concrete,8.36,d+.14)
  // Lean, repeated X braces. The large centre piers sit on a single caisson.
  const rise=underside-foot,n=Math.max(1,Math.round(rise/3.65))
  for(let i=0;i<n;i++)for(const k of sides){
    member(b,q.q(k*spread,foot+rise*i/n),q.q(-k*spread,foot+rise*(i+1)/n),
      channel?.223:.169,0xd4d7ce)
  }
}

export function carvalhoPiers(b:Form,run:Run){
  carvalhoFenders(b,run.at(axis.z))
  for(const side of sides){
    const at=(distance:number)=>run.at(axis.z+side*distance*axis.dz)
    cantilever(b,at)
    const end=(side<0?axis.z-run.start:run.end-axis.z)/axis.dz
    for(let i=0;i<=axis.bays;i++)highPair(b,at(axis.opening/2+i*axis.bay),i===0)
    for(let s=axis.opening/2+axis.bays*axis.bay+axis.approach;s<end;s+=axis.approach){
      pileRow(b,at(s))
    }
  }
}

// The straight inclines and the low viaduct have many coplanar 15 m
// segments. Only collapse a seam when both coordinates agree to 0.1 µm.
export function alignedCarvalho(a:Station,m:Station,c:Station){
  const t=(m.z-a.z)/(c.z-a.z)
  return Math.abs(a.y+t*(c.y-a.y)-m.y)<1e-7&&Math.abs(a.x+t*(c.x-a.x)-m.x)<1e-7
}

// The four longitudinal beams leave three open recesses under the slab.
// Continue the darker outer service channels below the white coping.
export function carvalhoSection(b:Form,a:Station,c:Station){
  band(b,a,c,-4.6,4.6,-.25,-.25,0x60635f)
  for(const k of sides){
    for(const [offset,depth] of [[1.28,1.16],[3.83,1.055]]){
      const left=k*offset-.149,right=k*offset+.149
      band(b,a,c,left,left,-.25,-depth,concrete,.34)
      band(b,a,c,left,right,-depth,-depth,concrete,.25)
      band(b,a,c,right,right,-depth,-.25,concrete,.42)
    }
    const curb=3.38*k,lip=4.6*k,inner=4.24*k
    band(b,a,c,curb,lip,.14,.14,0xbebfb8)
    band(b,a,c,curb,curb,-.25,.14,0x93978c)
    band(b,a,c,lip,lip,-.25,.16,0xd7d6cd)
    band(b,a,c,lip,inner,.16,.16,0xe5e1d3)
    band(b,a,c,inner,inner,.16,.14,0xb9bcb5)
    const edge=4.54*k
    band(b,a,c,edge,edge,-.25,-1.022,0x655f5d)
    band(b,a,c,edge,4.25*k,-1.022,-1.022,0x776e66)
    band(b,a,c,4.25*k,4.25*k,-1.022,-.25,0x4c4949)
  }
}

// Two tapered concrete haunches deepen at the principal bearings.
// The short suspended section stays shallow over the navigation line.
function cantilever(b:Form,at:(metres:number)=>Station){
  const centre=axis.opening/2
  const section=(s:number)=>{
    const station=at(s)
    const weight=Math.max(0,1-Math.abs(s-centre)/axis.bay)
    const depth=1.22+1.87*weight*weight
    return {station,depth}
  }
  let a=section(0)
  const run=(s:number)=>{
    const c=section(s)
    const lo=-a.depth,hi=-c.depth
    b.quad(a.station.p(-3.24,lo),c.station.p(-3.24,hi),
      c.station.p(3.24,hi),a.station.p(3.24,lo),0x969a94)
    for(const side of sides){
      const w=side*3.24,lip=side*3.63
      b.quad(a.station.p(w,lo),c.station.p(w,hi),
        c.station.p(lip,-.22),a.station.p(lip,-.22),chalk)
    }
    a=c
  }
  run(centre-axis.bay)
  for(let i=1;i<=16;i++)run(centre-axis.bay+i*axis.bay/8)
  const s=a.station
  b.quad(s.p(-3.63,-.22),s.p(3.63,-.22),s.p(3.24,-a.depth),s.p(-3.24,-a.depth),concrete)
}
