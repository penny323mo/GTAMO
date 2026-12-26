/** World-space receiver for Rua de Roma. Road and threshold inputs use the same
 * local metres and OSM-derived alignment as the walkable ground. See design/roma-ground-light.md. */
import {cuts,eastReturn,facadeZ,footEnd,footHeight,footLevel,frontage,groundHeight,roadEdge,sideSign,westReturn} from '../roma/road-profile.ts'
import {garages,podiumFront,shops} from '../roma/hang-kei-thresholds.ts'

type Point=[number,number,number]
type Face={left:number;right:number;near:number;far:number;points:Point[]}
export const clearance=.014
// The small height window excludes decks, bridges and tunnels crossing the same x/z.
const local=(h:number)=>h>=-.00001&&h<=.24
export function markLevel(x:number,z:number,y:number){
  return (local(y)?groundHeight(x,z)??y:y)+clearance
}
export function touchesRoma(x:number,y:number,z:number,rx:number,rz:number){
  return local(y-clearance)&&x+rx>westReturn&&x-rx<eastReturn&&
    z+rz>footEnd.north&&z-rz<footEnd.south&&(z-rz< -4||z+rz>4)
}

function build(){
  const faces:Face[]=[]
  function quad(a:Point,b:Point,c:Point,d:Point){
    const left=Math.min(a[0],b[0],c[0],d[0]),right=Math.max(a[0],b[0],c[0],d[0])
    const near=Math.min(a[2],b[2],c[2],d[2]),far=Math.max(a[2],b[2],c[2],d[2])
    const up=(b[2]-a[2])*(c[0]-a[0])>(b[0]-a[0])*(c[2]-a[2])
    faces.push({left,right,near,far,points:up?[a,b,c,d]:[a,d,c,b]})
  }
  // Clamp the surrounding plain to each stamp during clipping. Inside this
  // envelope, disjoint strips follow the gutter, bevel, ramp and back of paving.
  const extent=20000
  const flat=(l:number,r:number)=>quad([l,clearance,-extent],[r,clearance,-extent],[r,clearance,extent],[l,clearance,extent])
  flat(-extent,westReturn);flat(eastReturn,extent)
  const stations=new Set([westReturn,eastReturn,...frontage.north,...frontage.south])
  for(const side of ['north','south'] as const){
    // The furnishing polyline has integer-metre knots. Preserve its bends,
    // and use the same twelve arc intervals as the rounded road returns.
    const a=side==='north'?5:6,b=side==='north'?133:132
    for(let x=a;x<=b;x++){
      if(Math.abs(roadEdge(x-.5,side)+roadEdge(x+.5,side)-2*roadEdge(x,side))>1e-7)stations.add(x)
    }
    for(let i=0;i<=12;i++){
      stations.add(a-(a-westReturn)*Math.cos(i*Math.PI/24))
      stations.add(b+(eastReturn-b)*Math.sin(i*Math.PI/24))
    }
    for(const c of cuts[side])for(let i=0;i<=6;i++){
      stations.add(c.start+(c.low-c.start)*i/6)
      stations.add(c.high+(c.end-c.high)*i/6)
    }
  }
  const xs=[...stations].sort((a,b)=>a-b)
  for(let i=1;i<xs.length;i++){
    const l=xs[i-1],r=xs[i],mid=(l+r)*.5
    if(r-l<1e-7)continue
    for(const side of ['north','south'] as const){
      const s=sideSign(side),[start,end]=frontage[side]
      const ramp=cuts[side].find(c=>mid>c.start&&mid<c.end)
      const back=(x:number)=>mid<start||mid>end?footEnd[side]:facadeZ(x,side)
      const edge=(x:number,d:number):Point=>[x,footHeight(x,d,side)+clearance,roadEdge(x,side)+s*d]
      const plane=(x:number,z:number,h=0):Point=>[x,h+clearance,z]
      const a=edge(l,0),b=edge(r,0)
      quad(plane(l,0),plane(r,0),plane(r,b[2]),plane(l,a[2]))
      let p=edge(l,.018),q=edge(r,.018)
      quad(a,b,q,p)
      if(ramp){
        const u=edge(l,ramp.depth),v=edge(r,ramp.depth)
        quad(p,q,v,u)
        p=u;q=v
      }
      quad(p,q,plane(r,back(r),footLevel),plane(l,back(l),footLevel))
      quad(plane(l,back(l)),plane(r,back(r)),plane(r,s*extent),plane(l,s*extent))
    }
  }
  // The actual doorstep occludes the lower receiver. A smaller bias fits
  // between the nosing and the stone below it, including both raised lobbies.
  for(let i=0;i<3;i++){
    const [x,z]=podiumFront[i],[x1,z1]=podiumFront[i+1],length=Math.hypot(x1-x,z1-z)
    const c=(x1-x)/length,s=(z1-z)/length
    const entries=i===1?garages(length).entries:shops(length,i===0).map(row=>row.landing)
    for(const e of entries)for(const b of [e.stone,...e.strips]){
      const lo=Math.max(e.block.d+e.block.depth*.5,b.d-b.depth*.5),hi=Math.min(.2,b.d+b.depth*.5)
      const p=(u:number,d:number):Point=>[x+c*u-s*d,b.y+b.height*.5+.005,z+s*u+c*d]
      const a=e.x-b.width*.5,v=e.x+b.width*.5
      quad(p(a,lo),p(v,lo),p(v,hi),p(a,hi))
    }
  }
  return faces
}
const faces=build()

/** Clip the receiver in brush UV space, preserving the projected radius and
 * orientation across vertical changes. Convex quad ∩ square has ≤ 8 vertices. */
export class Receiver {
  private a=new Float64Array(8*5)
  private b=new Float64Array(8*5)
  each(m:ArrayLike<number>,emit:(ring:Float64Array,n:number)=>void){
    const x=m[12],y=m[13],z=m[14],rx=(Math.abs(m[0])+Math.abs(m[8]))*.5,rz=(Math.abs(m[2])+Math.abs(m[10]))*.5
    let ring=this.a,temp=this.b
    if(!touchesRoma(x,y,z,rx,rz)){
      for(let i=0;i<4;i++){
        const u=i===0||i===3?0:1,v=i<2?0:1,k=i*5
        ring[k]=x+(u-.5)*m[0]+(.5-v)*m[8];ring[k+1]=y;ring[k+2]=z+(u-.5)*m[2]+(.5-v)*m[10]
        ring[k+3]=u;ring[k+4]=v
      }
      emit(ring,4);return
    }
    const ux=m[0]/(m[0]**2+m[2]**2),uz=m[2]/(m[0]**2+m[2]**2)
    const vx=-m[8]/(m[8]**2+m[10]**2),vz=-m[10]/(m[8]**2+m[10]**2)
    for(const f of faces){
      if(f.left>=x+rx||f.right<=x-rx||f.near>=z+rz||f.far<=z-rz)continue
      let n=4
      for(let i=0;i<n;i++){
        const p=f.points[i],k=5*i,dx=p[0]-x,dz=p[2]-z
        ring[k]=p[0];ring[k+1]=p[1];ring[k+2]=p[2]
        ring[k+3]=.5+dx*ux+dz*uz;ring[k+4]=.5+dx*vx+dz*vz
      }
      for(let edge=0;edge<4&&n>2;edge++){
        const axis=3+(edge>>1),limit=edge&1,sign=limit?-1:1
        let count=0,prev=(n-1)*5,d0=sign*(ring[prev+axis]-limit)
        for(let i=0;i<n;i++){
          const k=5*i,d=sign*(ring[k+axis]-limit)
          if(d0*d<0){
            const t=d0/(d0-d)
            for(let j=0;j<5;j++)temp[count++]=ring[prev+j]+t*(ring[k+j]-ring[prev+j])
          }
          if(d>=0)for(let j=0;j<5;j++)temp[count++]=ring[k+j]
          prev=k;d0=d
        }
        n=count/5
        const old=ring;ring=temp;temp=old
      }
      if(n>=3)emit(ring,n)
    }
  }
}
