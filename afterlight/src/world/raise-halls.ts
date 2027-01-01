import {standBody} from './racecourse.ts'
import {stadiumBodies} from './stadium.ts'
import {distance,type Building,type Point,type Road} from './types.ts'

/** Clear height kept over a street that runs beneath a building. */
const clear=5.3
/** Halls entered by ramps of their own, or modelled by hand. */
const kept=new Set([709157095,709236761,422413329])
const open=/^(trunk|primary|secondary|tertiary|residential|unclassified|living_street)/

function inside(p:readonly Point[],x:number,z:number){
  let c=false
  for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,b]=p[i]!,[e,f]=p[j]!;if((b>z)!==(f>z)&&x<(e-a)*(z-b)/(f-b)+a)c=!c}
  return c
}
/** Old public buildings, as tall as their drawn walls. Round Lilau the survey counted the hill under the houses as part of them, so
 * that two storeys stood as high as eight. Storeys as the photographs show them. */
const storeyed:Record<number,number>={659329411:8.5,761767138:7.9,761767139:7.9,761767146:9.4,761767148:13.1,761767149:3.1,761767153:10.7,848078997:9.3,848078996:6.5,848078999:7.7,
  192573674:11.6,265433529:12.1,391321516:15,391321519:15,205784527:15,330368254:21.6,205784429:17.3,192187335:9.9,279952093:12.3,319660137:12.6,543839830:8.6,192183185:19.2,205784451:9.6,46510080:9,1111251972:6.2,1111251971:6.2,1111251969:6.2,1111251970:6.2,1111251968:6.2,1323083729:6.2,1323083730:6.2,1111251973:6.6,1111251974:4.2,895766783:4,241618691:7.2,306158878:10.6,138665744:11,173864406:4,389129453:9.7,389129455:8.5,279957436:13.1,192573688:13,330368426:12,657637979:9.4,330368587:9.2,
  192180007:18,192179933:16,192179932:13.4,192180009:14.5,192179993:14.5,192179986:14.5,192180005:15.9,192180006:15.6,814827826:12.4,1418312722:12.5,192180001:14.2,192180003:15.4,192179975:15.4,192179935:15.5,192180015:14.5,192179965:22.2,192179925:23.9,327578499:46.9}
/** The survey gives stations, canopies and customs halls that stand over a
 * street no height of their base, so they were walls across the road. Put them
 * up on legs. Returns the ones that were raised. */
export function raiseHalls(data:{roads:readonly Road[];buildings:Building[]}){
  type Box={b:Building;x0:number;x1:number;z0:number;z1:number}
  // A kiosk on Senado Square whose height nobody surveyed.
  for(const b of data.buildings)if(b.id===1279798975&&b.height===null)b.height=3.3;else if(b.id===866696085)b.height=5.4
  for(const b of data.buildings){
    const h=storeyed[b.id];if(h)b.height=h
    // The museum stands on the top of the fort.
    if(b.id===319660138){b.base=9.1;b.height=14.3}
    // Nothing stands behind the front of St Paul's and one walks through its doors: of its plan only the pier at the left is kept.
    // The old gate is an arch to walk through: only a core inside one pier stays on the plan.
    if(b.id===173864406)b.points=[[-4.4,-.5],[-4.4,.5],[-3.4,.5],[-3.4,-.5]].map(([u,v])=>[788.63+u!*.715-v!*.7,-2860.25+u!*.7+v!*.715] as Point)
    // The seats of the great stand of the racecourse are walked on: what lies behind them stays.
    const kept=stadiumBodies.get(b.id);if(kept)b.points=kept.map(p=>[...p] as Point)
    if(b.id===192096021)b.points=standBody.map(p=>[...p] as Point)
    // The porches on the corners of the Red Market.
    if(b.id===306158878)b.points=[[-40.28,-1943.74],[-37.8,-1949.85],[-46.74,-1967.65],[-53.74,-1970.59],[-100.12,-1955.74],[-102.66,-1949.73],[-93.15,-1930.59],[-86.21,-1927.75]]
    // The fort on Mong Ha hill is built by hand: kept is a pier under its terrace.
    if(b.id===347579898)b.points=[[311,-2110],[311,-2109],[312,-2109],[312,-2110]]
    // The gatehouse of Kun Iam Tong is walked through: kept is a pier inside its left wing.
    if(b.id===895766783)b.points=[[-4.6,21],[-4.6,24],[-3.6,24],[-3.6,21]].map(([u,v])=>[405.5+u!*.3846-v!*.9231,-1627+u!*.9231+v!*.3846] as Point)
    if(b.id===192183185)b.points=[[-10.6,-1.5],[-10.6,-.8],[-9.4,-.8],[-9.4,-1.5]].map(([u,v])=>[-778+u!*.9285-v!*.3714,-1286+u!*.3714+v!*.9285] as Point)
    // One walks in the arena of Fisherman's Wharf: only a core inside its rim stays on the plan.
    if(b.id===192180012){b.points=[[-20.3,42.6],[-20.3,43.2],[-19.7,43.2],[-19.7,42.6]].map(([x,z])=>[496+x!,-310+z!] as Point);b.height=5}
    // A round gate leads from one court of the Mandarin's House to the other.
    if(b.id===848078999){const q=b.points.filter(p=>p[1]<-629),i=q.reduce((m,p,k)=>p[1]>q[m]![1]?k:m,0);b.points=[...q.slice(0,i+1),[-1764.9,-630],...q.slice(i+1)]}
  }
  const grid=new Map<number,Box[]>(),size=64,key=(x:number,z:number)=>Math.floor(x/size)*8192+Math.floor(z/size)
  for(const b of data.buildings){
    if(b.base>0||kept.has(b.id)||b.points.length<3)continue
    let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity
    for(const [x,z] of b.points){x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z)}
    for(let x=Math.floor(x0/size);x<=Math.floor(x1/size);x++)for(let z=Math.floor(z0/size);z<=Math.floor(z1/size);z++){
      const k=x*8192+z,l=grid.get(k),box={b,x0,x1,z0,z1};if(l)l.push(box);else grid.set(k,[box])
    }
  }
  const under=new Map<Building,number>()
  for(const r of data.roads){
    if(r.tunnel||r.bridge||r.layer>0)continue
    const street=open.test(r.kind),yard=r.kind==='service'
    if(!street&&!yard)continue
    for(let i=1;i<r.points.length;i++){
      const a=r.points[i-1]!,b=r.points[i]!,len=distance(a,b),n=Math.ceil(len/3)
      for(let k=0;k<n;k++){
        const t=(k+.5)/n,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t
        const near=grid.get(key(x,z))
        if(near)for(const {b:h,x0,x1,z0,z1} of near)
          if(x>x0&&x<x1&&z>z0&&z<z1&&(street||h.kind==='roof')&&inside(h.points,x,z))under.set(h,(under.get(h)??0)+len/n)
      }
    }
  }
  const out:Building[]=[]
  for(const [b,m] of under){
    // A corner clipped by the centre line of a lane is a slip of the survey.
    const thin=b.kind==='roof',tall=(b.height??0)>=15
    if(m<9||thin&&tall||!thin&&b.kind!=='train_station'&&m<18)continue
    b.height=Math.max(b.height??0,clear+(thin?.9:b.kind==='train_station'?7.5:6.8));b.heightSource='height'
    b.base=clear;b.lifted=true;out.push(b)
  }
  return out
}
