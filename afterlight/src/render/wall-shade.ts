import {atOnce} from './steps.ts'
import {BufferGeometry,Float32BufferAttribute,Mesh,MeshBasicMaterial} from 'three'
import type {Building,Point} from '../world/types.ts'

/** The sky a pavement loses beside a tall wall. The phone has no occlusion
 * pass, and without this the houses look set down on the street like boxes.
 * One mesh for a street: a band round every outline, dark at the wall. */
export const shade={reach:1.5,dark:.5,step:3.5,over:.014}
const ink=new MeshBasicMaterial({color:0x17130f,transparent:true,vertexColors:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,name:'wall shade'})
ink.userData.shared=true
type Walls=readonly Pick<Building,'points'|'height'|'base'|'kind'>[]
export const wallShade=(buildings:Walls,lift:(x:number,z:number)=>number)=>atOnce(shadeWalls(buildings,lift))
export function* shadeWalls(buildings:Walls,lift:(x:number,z:number)=>number){
  let corners=0
  const xyz:number[]=[],rgba:number[]=[],index:number[]=[]
  for(const b of buildings){
    // An open roof has no wall on the ground.
    if((b.base??0)>.5||b.kind==='roof')continue
    const p=b.points.filter((q,i,l)=>{const o=l[(i+l.length-1)%l.length]!;return Math.hypot(q[0]-o[0],q[1]-o[1])>.05}),n=p.length
    if(n<3)continue
    if(xyz.length-corners>1800){corners=xyz.length;yield}
    let area=0
    for(let i=0;i<n;i++){const a=p[i]!,c=p[(i+1)%n]!;area+=a[0]*c[1]-c[0]*a[1]}
    const s=area>0?1:-1,wide=shade.reach*Math.min(1,.45+(b.height??12)/22)
    const out=(i:number):Point=>{const a=p[(i+n)%n]!,c=p[(i+1+n)%n]!,l=Math.hypot(c[0]-a[0],c[1]-a[1]);return [s*(c[1]-a[1])/l,-s*(c[0]-a[0])/l]}
    // Corners meet along the bisector; a sharp one is cut short.
    const corner=(i:number):Point=>{const a=out(i-1),c=out(i),k=Math.max(.5,1+a[0]*c[0]+a[1]*c[1]);return [(a[0]+c[0])/k*wide,(a[1]+c[1])/k*wide]}
    for(let i=0;i<n;i++){
      const a=p[i]!,c=p[(i+1)%n]!,from=corner(i),to=corner((i+1)%n),parts=Math.max(1,Math.ceil(Math.hypot(c[0]-a[0],c[1]-a[1])/shade.step))
      for(let k=0;k<=parts;k++){
        const t=k/parts,x=a[0]+(c[0]-a[0])*t,z=a[1]+(c[1]-a[1])*t,u=from[0]+(to[0]-from[0])*t,v=from[1]+(to[1]-from[1])*t
        // Falls quickly at first, as open sky comes back: wall, a third out, edge.
        for(const [d,dark] of [[0,shade.dark],[.34,shade.dark*.4],[1,0]] as const){
          const X=x+u*d,Z=z+v*d
          xyz.push(X,lift(X,Z)+shade.over,Z);rgba.push(1,1,1,dark)
        }
        if(!k)continue
        const q=xyz.length/3-6
        for(const j of [0,1])index.push(q+j,q+j+1,q+j+3,q+j+1,q+j+4,q+j+3)
      }
    }
  }
  if(!index.length)return
  // Seen from above whichever way an outline runs.
  for(let i=0;i<index.length;i+=3){
    const [a,b,c]=[index[i]!*3,index[i+1]!*3,index[i+2]!*3]
    if((xyz[b+2]!-xyz[a+2]!)*(xyz[c]!-xyz[a]!)-(xyz[b]!-xyz[a]!)*(xyz[c+2]!-xyz[a+2]!)<0)[index[i+1],index[i+2]]=[index[i+2]!,index[i+1]!]
  }
  yield
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(xyz,3));g.setAttribute('color',new Float32BufferAttribute(rgba,4))
  g.setIndex(index);g.computeBoundingSphere()
  const m=new Mesh(g,ink);m.name='wall shade';m.renderOrder=2
  return m
}
