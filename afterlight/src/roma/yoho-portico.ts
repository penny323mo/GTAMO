/** Hotel porte-cochère. Local dimensions in metres, independently laid
 * out under the mapped north cantilever. See design/roma/yoho-entry.md. */
import type {Point} from '../world/types.ts'
import type {V} from './furnish-form.ts'
import {type Panels,beam,gold,offset} from './yoho-profile.ts'

const left:Point=[-43.28,9.85],right:Point=[-58.25,39.17]
const tile:[number,number,number,number]=[644,106,1020,238]

/** The folded field stays in the permanent glass batch. Long pendants are
 * real geometry under it, confined to the existing close-up hardware. */
export function portico(q:Panels){
  const rows=6,folds=8
  const p=(i:number,j:number,h:number)=>offset(left,right,.035+.93*i/rows,-1.23-10.46*j/folds,h)
  const crystal=(i:number,j:number)=>p(i,j,
    11.26-.3*Math.sin(Math.PI*i/rows)-.22*Math.sin(Math.PI*j/folds)**2+.09*Math.cos(Math.PI*j))
  beam(q.frames,left,right,11.74,12.43,-13.36,.74,0x725542)
  for(const d of [-12.7,-.88])beam(q.frames,left,right,11.48,11.75,d-.072,d+.072,0xb5804c)
  const edge=(a:V,b:V)=>{
    q.frames.quad(a,b,[b[0],11.76,b[2]],[a[0],11.76,a[2]],0x9b6c37)
  }
  for(let i=0;i<rows;i++)for(let j=0;j<folds;j++){
    const a=crystal(i,j),b=crystal(i+1,j),c=crystal(i+1,j+1),d=crystal(i,j+1)
    q.glass.inset(a,b,c,d,tile,tile,0xffefbb,1.42)
    if(i===0)edge(a,d)
    if(j===0)edge(b,a)
    if(i===rows-1)edge(c,b)
    if(j===folds-1)edge(d,c)
    // Stagger the tips and vary their drop. The anchors penetrate the
    // glass field slightly, so a join cannot open on a folded seam.
    for(let k=0;k<3;k++){
      const m=(k+.4+(j%2)*.21)/3,n=.38+.22*((k+i)%2)
      const [x,,z]=p(i+m,j+n,0)
      const h=a[1]+(b[1]-a[1])*m+(d[1]-a[1])*n
      const y=h-.15-.35*Math.sin(i*4.5+j*1.7+k*2.2)**2
      q.hardware.pipe([x,h+.08,z],[x,y,z],.014,.032,0xead0a1,3,false)
      const top=q.hardware.vertex([x,y+.036,z],gold)
      const tip=q.hardware.vertex([x,y-.153,z],0xfff5cf,1.52)
      const verts=[0,1,2].map(k=>{
        const r=2*Math.PI*k/3
        return q.hardware.vertex([x+.076*Math.cos(r),y-.068,z+.076*Math.sin(r)],k===1?0xbb752d:0xffe498)
      })
      for(let k=0;k<3;k++){
        const u=verts[k],v=verts[(k+1)%3]
        q.hardware.tri(top,v,u);q.hardware.tri(tip,u,v)
      }
    }
  }
}

/** Match each of the nine tapered faces of the support. The outer points
 * bed into the bronze jacket, with a raised ridge along each stamped cell. */
export function copperSleeve(q:Panels,u:number,v:number,height:number,r:number,foot:number){
  const metal=q.hardware
  const radius=(y:number)=>r*(1-.09*y/height)
  const pitch=(11.78-foot)/10.32
  for(const h of [foot,11.78]){
    q.frames.pipe([u,h-.071,v],[u,h+.071,v],radius(h)+.036,radius(h)+.036,0xd4a279,9,false)
  }
  for(let face=0;face<9;face++){
    const angle=(2*face+1)*Math.PI/9,nx=Math.sin(angle),nz=Math.cos(angle)
    const point=(x:number,h:number,d:number):V=>{
      const a=radius(h)*Math.cos(Math.PI/9)+d
      return [u+nx*a+nz*x,h,v+nz*a-nx*x]
    }
    for(let j=0;j<10;j++){
      const y=foot+(j+.5+.27*(face%2))*pitch
      const a=metal.vertex(point(0,y-.485*pitch,-.005),0x6e3627)
      const b=metal.vertex(point(.153,y-.326*pitch,-.005),0x995938)
      const c=metal.vertex(point(.153,y+.326*pitch,-.005),0xf7d295)
      const d=metal.vertex(point(0,y+.485*pitch,-.005),0x82543e)
      const e=metal.vertex(point(-.153,y+.326*pitch,-.005),0xb5855d)
      const f=metal.vertex(point(-.153,y-.326*pitch,-.005),0x724331)
      const l=metal.vertex(point(0,y-.22*pitch,.064),0xffd694)
      const h=metal.vertex(point(0,y+.22*pitch,.064),0xe0a16d)
      metal.tri(a,b,l);metal.tri(b,c,h);metal.tri(b,h,l);metal.tri(c,d,h)
      metal.tri(d,e,h);metal.tri(e,f,l);metal.tri(e,l,h);metal.tri(f,a,l)
    }
  }
}
