import type {Point} from '../world/types.ts'
import {edge,edges,locate,type Edge} from './sightline-kit.ts'
import {at,rnd,tone,type Site,type Vertex} from './west-kit.ts'
import {arch} from './west-fronts.ts'
import {cornice,hood,recess,stroke,vestibule} from './west-portals.ts'
import {wynnPodium,wynnCourt} from './west-anchors.ts'
import {encoreEntry,copperDeck,lakeGallery,lakeWing,bayGallery} from './west-wynn-arrival.ts'

export const wynnOpenings=[1,18,28,29,30,31,32]
const ochre=0xfac476,white=0xfff7e5,champagne=0xecc580,bronze=0x614631
const spring=7.43

/** A cut arch. Opaque spandrels close only the space above the arched opening.
 * The cove between the two raised mouldings and the inner reveal is left in shade. */
function opening(s:Site,f:Edge,x:number,y:number,r:number,portal=false){
  const b=s.mid.body,m=portal?20:12,h=y+r+1.36
  const q=(i:number,d:number)=>at(f,x+r*Math.cos(Math.PI*i/m),y+r*Math.sin(Math.PI*i/m),d)
  const peak=(i:number)=>at(f,x+r*Math.cos(Math.PI*i/m),h,0)
  for(let i=0;i<m;i++){
    b.quad(q(i+1,0),q(i,0),peak(i),peak(i+1),ochre)
    b.quad(q(i,-.52),q(i,.12),q(i+1,.12),q(i+1,-.52),0x8c6a48)
  }
  const g=s.mid.glass
  g.face(f,x-r,x+r,y-.04,y+r+.08,-.49,portal?0x27212a:0x334247,[8,9])
  const large=portal?.36:.26
  arch(b,f,x,y,r,large,.58,white,.48,m)
  arch(b,f,x,y,r+large,.124,.241,0x967543,1,m)
  arch(b,f,x,y,r+large+.125,large*.71,.705,white,.24,m)
  arch(s.near.body,f,x,y,r-.094,.091,.038,champagne,1,m)
  const t=s.near.body
  const rays=portal?17:7
  for(let j=1;j<rays;j++){
    const a=Math.PI*j/rays
    const px=(k:number)=>x+Math.cos(a)*r*k,py=(k:number)=>y+Math.sin(a)*r*k
    stroke(t,f,px(.035),py(.035),px(.992),py(.992),-.421,portal?.067:.046,0xa89475,portal?1:0)
    if(!portal||j%2===0)continue
    // A custom Art Deco sunburst. Individual brass leaves stand proud of the dark glass.
    const leaf=(k:number,theta:number)=>at(f,x+r*k*Math.cos(theta),y+r*k*Math.sin(theta),-.323)
    b.quad(leaf(.199,a),leaf(.53,a-.079),leaf(j%4===1?.8:.68,a),leaf(.53,a+.079),champagne,2)
  }
  if(portal){
    arch(b,f,x,y,r*.14,.065,-.18,champagne,2,14)
    arch(b,f,x,y,r*.86,.05,-.28,champagne,1,18)
  }
}

/** Projecting pilaster, stepped base and capital, fluted middle and a small gilded collar. */
function pier(s:Site,f:Edge,x:number,h:number,w:number){
  const b=s.mid.body,n=s.near.body
  b.trim(f,x,h/2,.492,w,h,.54,white,[9,8])
  b.trim(f,x,.64,.664,w*1.24,1.28,.72,0xecd6b3)
  b.trim(f,x,h-.44,.70,w*1.28,.77,.74,white)
  for(const u of [-.3,-.1,.1,.3])n.face(f,x+(u-.044)*w,x+(u+.044)*w,1.68,h-.98,.523,0xc6ae91)
  for(const [y,c] of [[1.34,champagne],[1.49,white],[h-.97,champagne],[h-.824,white],[h-.049,white]]){
    n.trim(f,x,y,.786,w*1.38,.121,.49,c)
  }
}

/** Curved, scallop-edged awning built in radial sectors with independent valances. */
function scallop(s:Site,f:Edge,x:number,y:number,r:number){
  const sectors=14
  const q=(k:number,j:number)=>{
    const a=.018+(Math.PI-.036)*k/sectors,t=j*Math.PI/8
    return at(f,x+r*Math.cos(a),y+r*Math.sin(a)*Math.cos(t),.11+r*Math.sin(a)*Math.sin(t)*.69)
  }
  for(let k=0;k<sectors;k++){
    for(let i=0;i<4;i++){
      s.mid.body.quad(q(k+1,i+1),q(k,i+1),q(k,i),q(k+1,i),k%2?0xe8d9ae:0xfff6da)
    }
    const low=(u:number)=>{
      const p=q(u,4)
      p[1]-=.26+(u%1?.19:0)
      return p
    }
    for(const t of [k,k+.5])s.near.body.quad(low(t+.5),low(t),q(t,4),q(t+.5,4),champagne,1)
  }
}

function shop(s:Site,f:Edge,x:number,w:number,index:number){
  const r=w*.324,h=spring+r+1.36,b=s.mid.body
  b.face(f,x-w*.5,x-r,0,h,0,ochre)
  b.face(f,x+r,x+w*.5,0,h,0,ochre)
  b.face(f,x-w*.5,x+w*.5,h,16.24,0,ochre)
  opening(s,f,x,spring,r)
  for(const d of [-r,r]){
    const [a,c]=d<0?[0,-.52]:[-.52,0]
    b.quad(at(f,x+d,0,a),at(f,x+d,0,c),at(f,x+d,spring,c),at(f,x+d,spring,a),bronze)
    b.trim(f,x+d,3.67,.34,.31,7.34,.88,white)
  }
  s.mid.glass.face(f,x-r,x+r,.06,spring,-.486,index%2?0x22282d:0x3e494b,[8,9])
  for(const j of [-1,0,1]){
    const x1=x+j*r*.5
    s.near.body.face(f,x1-.057,x1+.057,.04,spring,-.386,0x866b4a)
  }
  b.trim(f,x,spring-.14,.11,2*r,.27,.68,bronze)
  s.near.body.trim(f,x,3.89,-.284,2*r,.108,.26,0xc4a979)
  if(index%3===0)scallop(s,f,x,spring,r-.045)
  else s.near.body.trim(f,x,4.37,.89,2*r,.19,1.39,0x736044)
  pier(s,f,x-w*.5+.38,15.32,.77)
}

/** The lower gallery uses a warm limestone field, broad white fascia and two
 * individually stepped cornices. The top ribbon turns the full podium corner. */
function crown(s:Site,f:Edge,prev?:Edge,next?:Edge){
  const b=s.mid.body,w=f.l
  b.face(f,0,w,16.2,23.1,0,ochre)
  const lower=prev||next?[14.29,2.47,1.12]:[16.14,1.11,1.24]
  for(const [y,h,k] of [lower,[18.69,1.19,1.21],[21.71,1.31,1.41]]){
    cornice(b,f,0,w,[[y,-.035],[y,k-.34,0xb49772],[y+.116,k-.22,white],
      [y+.204,k-.19,0x99785b],[y+.244,k-.158,white],[y+h-.17,k,white,.13],
      [y+h-.085,k+.14,white],[y+h,k+.17,0xf5eade,.26],[y+h,-.06,0xcbb695]],prev,next)
  }
  for(let i=0;i<f.l;i+=3.34){
    const u=Math.min(f.l-.046,i)
    s.near.body.face(f,u,u+.035,16.87,22.24,.054,0xbc8f51)
  }
}

/** Feature reception. The ceiling stops short of the upper fan so its full
 * arch and the shadow cast by the inner lip remain visible from the crossing. */
function reception(s:Site,f:Edge,a:number,b:number,lake=false){
  const x=(a+b)*.5,w=b-a,r=Math.min(w*.361,lake?7.18:5.21)
  const h=lake?8.01:6.62,depth=lake?3.04:1.63
  const y=h+r+1.36
  const k=s.mid.body
  recess(s,f,x-r,x+r,h,depth)
  s.far.body.face(f,x-r,x+r,h,23.1,-.6,0x996d44)
  for(const [left,right] of [[a,x-r],[x+r,b]]){
    k.face(f,left,right,0,16.29,0,ochre)
    s.far.body.face(f,left,right,0,23.1,-.66,0xce995b)
    const tx=(left+right)/2
    if(right-left>3.18){
      k.face(f,left+.23,right-.23,.25,h-.91,.109,0x49382c)
      for(let j=0;j<5;j++){
        const u=tx+(j-2)*(right-left)*.14
        k.face(f,u-.157,u+.157,.38,h-1.05,.16,j%2?0x896732:0x495536,[8,9])
      }
    }
  }
  k.face(f,x-r,x+r,y,Math.max(y+.075,16.31),0,ochre)
  opening(s,f,x,h,r,true)
  for(const sign of [-1,1])pier(s,f,x+sign*(r+.58),15.51,1.1)
  const n=lake?2:1
  for(let j=0;j<n;j++){
    vestibule(s,f,x-r+(j+.5)*r*2/n,2*r/n-.08,h,depth)
  }
  const span=lake?14.85:r+1.88
  hood(s,f,x,h-1.19,span,lake?9.84:4.04)
  k.trim(f,x,h-1.88,.361,r*1.94,.79,.68,0x684b32)
  for(const sign of [-1,1]){
    k.trim(f,x+sign*r*.76,h-1.87,.399,r*.433,.087,.125,0xd1a35f,2)
  }
  if(lake)for(const side of [-1,1]){
    const u=x+side*11.61
    pier(s,f,u,15.49,1.43)
    k.trim(f,u,11.43,.86,2.24,3.49,.891,0x9a6a39,[10,11])
    for(const z of [-1,1])s.near.body.trim(f,u+z*.78,11.43,.97,.14,3.02,.194,white)
  }
}

/** Copper hips cover the two mapped stepped-back volumes inside relation 6279959.
 * The underlying buildings, ownership and collision volumes are left intact. */
function hip(s:Site,inner:Point[],top:number,reach:number){
  const centre=inner.reduce((p,v)=>[p[0]+v[0]/inner.length,p[1]+v[1]/inner.length] as Point,[0,0] as Point)
  const outer=(v:Point,d:number):Point=>[v[0]+(v[0]-centre[0])*d,v[1]+(v[1]-centre[1])*d]
  const eave=top>30?26.49:23.61
  const cap=inner.map(p=>outer(p,.06))
  const b=s.far.body
  b.roof(cap,top,0x658b7b)
  for(const f of edges(inner)){
    const a=locate(f,0,0),z=locate(f,f.l,0)
    const p=(i:number,k:number,y:number):Vertex=>{
      const [x,v]=outer([a[0]+(z[0]-a[0])*i,a[1]+(z[1]-a[1])*i],k)
      return [x,y,v]
    }
    const n=Math.max(2,Math.round(f.l/.79))
    for(let j=0;j<n;j++){
      const left=j/n,right=(j+1)/n
      b.quad(p(left,reach,eave),p(right,reach,eave),p(right,.06,top),p(left,.06,top),
        j%2?0x608c7b:0x678f7e)
      s.near.body.quad(p(left,reach+.003,eave+.03),p(left+.118/n,reach+.003,eave+.03),
        p(left+.118/n,.066,top),p(left,.066,top),0x345449)
    }
    for(const [base,lo,hi,col] of [[reach-.018,22.35,eave-1.18,ochre],[reach-.009,eave-1.18,eave-.27,white],[reach,eave-.27,eave,0x395d51]]){
      b.quad(p(0,base,lo),p(1,base,lo),p(1,base,hi),p(0,base,hi),col)
    }
  }
}

export function wynnStreet(s:Site){
  const faces=edges(wynnPodium)
  encoreEntry(s,faces[1]);copperDeck(s,wynnPodium,wynnCourt)
  const gallery=(f:Edge,start:number,end:number,n:number)=>{
    if(end-start<1)return
    const width=(end-start)/n
    s.far.body.face(f,start,end,0,23.1,-.582,0xc7945d)
    for(let i=0;i<n;i++)shop(s,f,start+(i+.5)*width,width,i)
  }
  const front=faces[28],east=faces[32],lake=faces[18]
  gallery(front,0,54,5);reception(s,front,54,80);gallery(front,80,front.l,5)
  gallery(east,0,east.l,9)
  reception(s,lake,0,lake.l,true);lakeGallery(s,lake)
  for(const i of [7,8,10,26,27])lakeWing(s,faces[i])
  bayGallery(s,faces[0],39);bayGallery(s,faces[5],114);bayGallery(s,faces[6])
  const f=faces[30],mid=edge(locate(f,-2.79,0),locate(f,f.l+2.79,0))
  const south=edge(wynnPodium[32],locate(mid,0,0)),north=edge(locate(mid,mid.l,0),wynnPodium[29])
  reception(s,mid,0,mid.l)
  for(const wing of [north,south]){
    s.far.body.face(wing,0,wing.l,0,23.1,0,ochre)
    pier(s,wing,wing.l*.48,15.52,1.05)
    for(let j=0;j<8;j++){
      const u=(j+.5)*wing.l/8
      s.mid.body.face(wing,u-.021,u+.021,0,15.5,.035,0xc98947)
    }
    for(let j=0;j<=7;j++)s.mid.body.face(wing,0,wing.l,1.91*j,1.91*j+.044,.08,0xc28549)
    // Living trellis belongs to the walls, within the projected coping line.
    const n=s.near.body
    const left=wing===south?.15:wing.l*.55,right=wing===south?wing.l*.4:wing.l-.19
    for(let row=0;row<4;row++)for(let j=0;j<2;j++){
      const a=left+(right-left)*j*.5,z=left+(right-left)*(j+1)*.5
      const y=.18+row*1.28
      for(const k of [-1,1]){
        const start=k===1?a:z,end=k===1?z:a
        stroke(n,wing,start,y,end,y+1.28,.215,.132,0x3e4526)
        for(let t=0;t<11;t++){
          const seed=137*row+941*j+t*3+k,ratio=t/10
          const x=start+(end-start)*ratio+.28*(rnd(seed)-.5),h=y+ratio*1.28+.29*(rnd(seed-3)-.5)
          const d=.27+.18*rnd(seed+1),r=.084+.119*rnd(seed+7)
          const tint=tone(0x497035,.46+1.26*rnd(seed+4))
          n.quad(at(wing,x-r,h,d),at(wing,x+r*.21,h-r*.62,d+.107),
            at(wing,x+r,h+r*.45,d+.07),at(wing,x-r*.36,h+r,d),tint)
        }
      }
    }
  }
  const chain=[east,south,mid,north,front]
  for(const [i,f] of chain.entries())crown(s,f,chain[i-1],chain[i+1])
  crown(s,lake)
  // OSM ways 1418312719 (33.8 m) and 1418312718 (27.2 m) keep their
  // original shells. The skin clears both copings, including at skyline LOD.
  hip(s,[[-526.02,-207.55],[-527.49,-181.13],[-506.03,-162.64],[-485.78,-163.05],
    [-483.97,-191.29],[-490.14,-194.57],[-494.89,-199.83],[-499.68,-207.45]],34.04,.165)
  hip(s,[[-531.23,-205.9],[-545.59,-206.18],[-546.26,-163.13],[-537.22,-162.96],[-531.78,-170.54]],27.56,.2)
}
