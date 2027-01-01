import type {Point} from './types.ts'
import {grounds,type Court,type Plot} from './sports-table.ts'
import {apron,sands} from './racecourse.ts'
import {behind,poolAt,terraces} from './stadium.ts'

/** Where the sports grounds of the map lie. */
export const court=(g:Court|Plot):g is Court=>typeof g[3]==='number'
const ringsOf=(g:Plot)=>g[3].map(r=>Array.from({length:r.length/2},(_,i)=>[r[2*i]!,r[2*i+1]!] as Point))
/** The tracks of the racecourse are drawn by venues.ts; here they only keep grass and trees off. */
const bare:Point[][]=[[...apron],[poolAt(-63.8,0),poolAt(63.8,0),poolAt(63.8,-21),poolAt(-63.8,-21)],...terraces.map(t=>[...t.line,...t.line.map((_,i)=>behind(t,i,t.deep)).reverse()])]
const courses=[...sands,...bare.map(p=>[p,[]] as const)].map(([o,i]):Plot=>['course',(Math.min(...o.map(p=>p[0]))+Math.max(...o.map(p=>p[0])))/2,(Math.min(...o.map(p=>p[1]))+Math.max(...o.map(p=>p[1])))/2,i.length?[o.flat(),i.flat()]:[o.flat()]])
export const shapes=[...grounds,...courses].map(g=>{
  if(court(g)){const [,x,z,l,w,t]=g;return {g,x,z,r:Math.hypot(l,w)/2,c:Math.cos(t),s:Math.sin(t),rings:[] as Point[][]}}
  const rings=ringsOf(g);return {g,x:g[1],z:g[2],r:Math.max(...rings[0]!.map(p=>Math.hypot(p[0]-g[1],p[1]-g[2]))),c:1,s:0,rings}
})
export type Shape=(typeof shapes)[number]
const cell=128,key=(i:number,j:number)=>i*4096+j,grid=new Map<number,Shape[]>()
for(const q of shapes)for(let i=Math.floor((q.x-q.r-4)/cell);i<=(q.x+q.r+4)/cell;i++)for(let j=Math.floor((q.z-q.r-4)/cell);j<=(q.z+q.r+4)/cell;j++){const k=key(i,j),l=grid.get(k);if(l)l.push(q);else grid.set(k,[q])}
export const within=(x:number,z:number,p:readonly Point[])=>{let c=false;for(let i=0;i<p.length;i++){const a=p[i]!,b=p[(i+1)%p.length]!;if(a[1]>z!==b[1]>z&&x<a[0]+(z-a[1])*(b[0]-a[0])/(b[1]-a[1]))c=!c}return c}
export const edge=(x:number,z:number,p:readonly Point[])=>{let m=Infinity;for(let i=0;i<p.length;i++){const a=p[i]!,b=p[(i+1)%p.length]!,dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));m=Math.min(m,Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t))}return m}
function holds(q:Shape,x:number,z:number,room:number){
  const dx=x-q.x,dz=z-q.z;if(Math.hypot(dx,dz)>q.r+room)return false
  if(court(q.g))return Math.abs(dx*q.c-dz*q.s)<q.g[3]/2+room&&Math.abs(dx*q.s+dz*q.c)<q.g[4]/2+room
  const [outer,...holes]=q.rings;return (within(x,z,outer!)&&!holes.some(h=>within(x,z,h)))||room>0&&q.rings.some(r=>edge(x,z,r)<room)
}
/** Whether a sports ground, or its edge within `room`, lies here. */
export const onSports=(x:number,z:number,room=0)=>!!grid.get(key(Math.floor(x/cell),Math.floor(z/cell)))?.some(q=>holds(q,x,z,room))
/** Whether someone here stands in the water of a pool. */
export const inPool=(x:number,z:number)=>!!grid.get(key(Math.floor(x/cell),Math.floor(z/cell)))?.some(q=>q.g[0]==='pool'&&holds(q,x,z,0))
