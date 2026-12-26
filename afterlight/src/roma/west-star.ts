import type {Point} from '../world/types.ts'
import {edge,edges,type Edge} from './sightline-kit.ts'
import {at,rnd,tone,type Site} from './west-kit.ts'
import {cornice,recess,shaft,stroke,vestibule} from './west-portals.ts'

/** The aluminium fascia and clerestory continue round the two end returns. */
function corner(s:Site,f:Edge,a:number,b:number){
  const w=b-a,n=Math.max(1,Math.round(w/2.48)),pitch=w/n
  const mid=s.mid.body
  cornice(mid,f,a,b,[[5.59,-.03],[5.59,1.75,0x4a4d47],[5.69,1.79,0x778481],
    [5.87,1.85,0xdce4de,13],[6.07,1.71,0x445052],[6.12,.56,0x242f37]])
  for(let i=0;i<n;i++){
    const x=a+i*pitch
    s.mid.glass.face(f,x,x+pitch,6.1,10.53,.55,tone(0xa2c2bc,.77+.32*rnd(7113+i)),[14,14.22+.48*rnd(i+907)])
    mid.face(f,x-.048,x+.048,6.1,10.52,.59,0x344445)
    const t=s.near.body
    t.face(f,x+.12,x+.16,6.13,10.44,.61,0xc7d5d5)
    t.quad(at(f,x,5.92,1.72),at(f,x+.105,5.92,1.72),at(f,x+.105,6.97,.54),at(f,x,6.97,.54),0xa2b5af)
  }
  mid.trim(f,(a+b)/2,10.5,.82,w,.32,.84,0x303636)
  mid.face(f,a,b,10.29,10.37,.78,0xc6d7d0,13)
}

/** Alternating facets take light from the street and sky. The broad colour field
 * turns continuously across 13 levels with narrow, projecting white rails. */
function veil(s:Site,f:Edge,a:number,b:number,cap:number){
  const n=43,w=(b-a)/n,low=10.67,rise=(cap-low)/13
  const bnd=s.mid.body
  for(let j=0;j<13;j++){
    const y=low+j*rise
    for(let k=0;k<n;k++){
      const x=a+k*w,t=k/n
      const wave=Math.sin(9*t+.31*j+1.29*Math.cos(9*t-.5*j))
      const cross=Math.cos(14*t-1.7*Math.sin(4.8*t+j*.35))
      const dye=wave+cross*.64
      const hex=dye<-.88?0x789c99:dye<-.17?0x9faaa0:dye<.6?0xc5c0a9:0xb49d8c
      const x1=x+w*.58,x2=x+w
      const v=.9+.34*rnd(1538*j+k)
      const point=(u:number,y:number,d:number)=>at(f,u,y,d)
      for(const [u,t,A,B,z] of [[x,x1,.78,1.03,.77],[x1,x2,1.03,.78,1.06]]){
        s.mid.glass.quad(point(u,y,A),point(t,y,B),point(t,y+rise,B),point(u,y+rise,A),
          tone(hex,z*v),k%5?[12,12.14+.22*rnd(256*j+k)]:[14,14.35])
      }
      const near=s.near.body
      near.face(f,x1-.043,x1+.046,y,y+rise,1.048,0x768589)
      near.face(f,x+.033,x+.081,y,y+rise,.813,0x4b5f62)
    }
    cornice(bnd,f,a,b,[[y,.71],[y,1.32,0x353e40],[y+.157,1.38,0x252e33],
      [y+.39,1.39,0xd0d9ce,3],[y+.46,.74,0x839088]])
  }
  for(const u of [a,b])bnd.trim(f,u,(low+cap)/2,1.13,.34,cap-low,1.18,0x9fa8a4)
}

export function starStreet(s:Site,p:Point[],top:number){
  const f=edge(p[8],p[3]),L=f.l
  const ends=edges(p),start=13.72,finish=L-.9
  for(const [i,face] of ends.entries()){
    if(i>=3&&i<=7)continue
    const w=face.l
    for(let j=0;j<13;j++){
      const y=9.74+j*5.90
      s.mid.body.trim(face,w*.5,y+2.75,.49,w+.013,.32,.51,0x918982)
    }
    s.mid.glass.face(face,0,w,6.37,9.56,.091,0x9fa9a3,[12,13])
  }
  const cut=3.27,head=5.65,lo=.75,hi=L-.76
  recess(s,f,lo,hi,head,cut)
  s.far.body.face(f,0,lo,0,head,0,0x644338)
  s.far.body.face(f,hi,L,0,head,0,0x644338)
  s.far.body.face(f,0,L,head,10.67,0,0x334347)
  s.far.glass.face(f,start,finish,10.67,top,0,0x939f9b)
  for(const [a,b] of [[0,start],[finish,L]])for(let i=0;i<13;i++){
    const h=(top-10.67)/13,y=10.67+h*i
    s.far.glass.face(f,a,b,y,y+h*.44,0,0x382e32)
    s.far.body.face(f,a,b,y+h*.44,y+h,0,0x854738)
    s.mid.body.trim(f,(a+b)/2,y+h*.49,.37,b-a,.22,.43,0xb2917a)
  }
  corner(s,f,0,L);corner(s,ends[8],ends[8].l-14,ends[8].l);corner(s,ends[2],0,13.8)
  veil(s,f,start,finish,top-.34)
  // The station interval leaves the original lobby sight line between columns.
  const count=10,w=(hi-lo)/count
  const b=s.mid.body,n=s.near.body
  for(let j=0;j<=count;j++){
    const x=lo+j*w
    shaft(b,f,x,-.27,.74,0,head,0xcccac4,12)
    shaft(n,f,x,-.27,.802,.01,.57,0x554f4c)
    shaft(n,f,x,-.27,.84,5.16,head,0x667879)
    if(j===count)continue
    const c=x+w*.5
    vestibule(s,f,c,w-.12,head,cut,true)
    b.trim(f,c,5.19,.41,w-.48,.253,cut+.42,0x424141)
    for(let i=0;i<5;i++){
      const u=x+w*(i+.5)/5
      n.trim(f,u,5.048,-1.48,.78,.045,.41,0xedc888,3)
      n.trim(f,u,5.43,1.46,.102,.34,2.45,0x505959)
    }
  }
  // A pair of bronze and brass streamlines cross at the main entrance.
  // Smaller satin ribs at each end keep the corners visually transparent.
  const centre=62.61
  for(let j=0;j<67;j++){
    const t=j/67
    const x=centre+41*(t-.5)
    for(const k of [-1,1]){
      const y=(a:number)=>8.23+k*Math.sin((a-.5)*Math.PI*2)*Math.sin(a*Math.PI)*1.22+.34*Math.cos(a*2*Math.PI)
      stroke(n,f,x,y(t)-.103,x+.63,y(t+1/67)-.103,.817,.319,0x664e37)
      stroke(n,f,x,y(t),x+.63,y(t+1/67),.861+k*.028,.199,0xf5c062,1)
    }
  }
  for(let k=-9;k<=9;k++){
    const x=centre+k*.31,dy=.26+1.32*(1-Math.abs(k)/10)**1.56
    n.trim(f,x,7.9,1.05,.13,dy*2,.38,0xe1b36c,1)
  }
  for(const u of [24,91])for(let k=-6;k<=6;k++){
    const x=u+k*.29
    n.face(f,x-.066,x+.05,6.43,9.95,.641,0x607b77,15)
  }
}
