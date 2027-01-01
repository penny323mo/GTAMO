import {DoubleSide,Group,MeshStandardMaterial,ShapeUtils,Vector2} from 'three'
import {projectToSegment,type Point} from '../world/types.ts'
import {edge,within} from '../world/sports.ts'
import {Stone} from './old-landmarks.ts'
import {round} from './square-kit.ts'

/** Roofs of the map that stand on posts with nothing but air below: taxi ranks,
 * bus stations, covered walks, petrol stations. A roof over a tower is none of these. */
type Roof={id:number;kind?:string;points:readonly (readonly [number,number])[];base?:number;height:number|null;lifted?:boolean}
type Way={points:readonly (readonly [number,number])[];width?:number}
export const isCanopy=(b:Roof)=>b.kind==='roof'&&(b.height===null||b.height-(b.base??0)<=12)
const thick=.14,skirt=.3
/** Posts along the eaves and, under a wide roof, in rows between them. None stands in a street. */
export function posts(ring:readonly Point[],ways:readonly Way[]=[]):Point[]{
  const out:Point[]=[],near=ways.filter(w=>w.points.some(p=>Math.hypot(p[0]-ring[0]![0],p[1]-ring[0]![1])<260))
  const put=(x:number,z:number,gap:number)=>{
    if(!within(x,z,ring)||edge(x,z,ring)<.3||out.some(p=>Math.hypot(p[0]-x,p[1]-z)<gap))return
    if(near.some(w=>w.points.some((q,i)=>i>0&&projectToSegment(x,z,w.points[i-1] as Point,q as Point).distance<(w.width??6)/2+.5)))return
    out.push([x,z])
  }
  let left=1.2
  for(let i=0;i<ring.length;i++){
    const a=ring[i]!,b=ring[(i+1)%ring.length]!,l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.05)continue
    const c=(b[0]-a[0])/l,s=(b[1]-a[1])/l
    // The ring runs so that (-s, c) points outwards.
    for(;left<l;left+=6.4)put(a[0]+c*left+s*.75,a[1]+s*left-c*.75,2.6)
    left-=l
  }
  const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1])
  for(let x=Math.min(...xs)+4.5;x<Math.max(...xs);x+=9)for(let z=Math.min(...zs)+4.5;z<Math.max(...zs);z+=9)if(within(x,z,ring)&&edge(x,z,ring)>4)put(x,z,5)
  if(!out.length){const x=xs.reduce((a,b)=>a+b,0)/xs.length,z=zs.reduce((a,b)=>a+b,0)/zs.length;put(x,z,1)}
  return out
}
const steel=0x8d9795,dark=0x6d7674
export function canopies(list:readonly (Roof&{top:number;ring:readonly Point[]})[],ways:readonly Way[]){
  const s=new Stone(),glass=new Stone(),solids:ReturnType<typeof round>=[],group=new Group()
  for(const b of list){
    const {ring,top}=b,base=b.lifted?0:b.base??0,under=top-thick,pane=ring.length>10||b.id%3!==1,sheet=pane?glass:s,hue=pane?0x4f9c82:[0xd6d2c6,0xb9c0bd][b.id%2]!
    s.f=glass.f={x:0,z:0,c:1,s:0}
    for(const [i,j,k] of ShapeUtils.triangulateShape(ring.map(([x,z])=>new Vector2(x,z)),[])){
      const p=[ring[i!]!,ring[j!]!,ring[k!]!],up=(p[1]![0]-p[0]![0])*(p[2]![1]-p[0]![1])-(p[1]![1]-p[0]![1])*(p[2]![0]-p[0]![0])<0,t=up?p:[p[2]!,p[1]!,p[0]!]
      sheet.face(t.map(([x,z])=>[x,top,z] as const),hue)
      if(!pane)s.face([...t].reverse().map(([x,z])=>[x,under,z] as const),0xc9c9c1)
    }
    const feet=b.lifted?[]:posts(ring,ways)
    for(let i=0;i<ring.length;i++){
      const a=ring[i]!,e=ring[(i+1)%ring.length]!,l=Math.hypot(e[0]-a[0],e[1]-a[1]);if(l<.05)continue
      s.f={x:(a[0]+e[0])/2,z:(a[1]+e[1])/2,c:(e[0]-a[0])/l,s:-(e[1]-a[1])/l}
      s.box(0,pane?under-.06:top-skirt,l,pane?thick+.02:skirt+.03,-.09,.02,pane?0x2f6b57:hue,true)
    }
    for(const [x,z] of feet){
      // A round post with a collar, and a beam from it straight across to the far eave.
      const g=.13,n=8
      let turn=0,best=Infinity;ring.forEach((a,i)=>{const e=ring[(i+1)%ring.length]!,d=projectToSegment(x,z,a,e).distance;if(d<best){best=d;turn=Math.atan2(-(e[1]-a[1]),e[0]-a[0])}})
      s.f={x,z,c:Math.cos(turn),s:Math.sin(turn)}
      const pipe=(r0:number,y0:number,r1:number,y1:number,hex:number)=>{for(let i=0;i<n;i++){const p=i*Math.PI*2/n,q=(i+1)*Math.PI*2/n,f=(r:number,a:number,y:number)=>[r*Math.sin(a),y,r*Math.cos(a)] as const;s.face([f(r0,p,y0),f(r0,q,y0),f(r1,q,y1),f(r1,p,y1)],hex)}}
      pipe(g,base,g,under-.34,steel);pipe(g+.05,base,g+.05,base+.12,dark);pipe(g+.06,under-.5,g+.06,under-.34,dark)
      const reach=(way:number)=>{let t=0;while(t<9&&within(x+s.f.s*t*way,z+s.f.c*t*way,ring))t+=.25;return Math.max(.1,t-.3)},fore=reach(1),aft=best<1.4?Math.min(reach(-1),7):reach(-1)
      s.box(0,under-.34,.14,.3,-aft,fore,steel,true)
      solids.push(...round(x,z,g+.03,top-base).map(q=>({...q,base})))
    }
  }
  const frame=s.mesh(new MeshStandardMaterial({vertexColors:true,roughness:.55,metalness:.25}),'Canopies · frame'),sheet=glass.mesh(new MeshStandardMaterial({vertexColors:true,roughness:.22,metalness:.1,transparent:true,opacity:.74,side:DoubleSide,emissive:0x1d4a3c,emissiveIntensity:.35}),'Canopies · glass')
  for(const m of [frame,sheet]){m.castShadow=m.receiveShadow=true;if(m.geometry.index?.count)group.add(m)}
  // The block that takes the group in also releases it.
  for(const m of [frame,sheet])if(!m.parent){m.geometry.dispose();m.material.dispose()}
  return {group,solids}
}
