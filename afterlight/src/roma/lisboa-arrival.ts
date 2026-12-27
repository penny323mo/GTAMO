import type {Obstacle} from '../sim/physics.ts'
import {Form,random,tau,type V} from './furnish-form.ts'
import {landingLevel,stairAngle,stairPoint,threshold} from './lisboa-arrival-profile.ts'

type Layers={stone:Form;trim:Form;metal:Form;detail:Form}
const p=(s:number,d:number,y:number):V=>{
  const [x,z]=stairPoint(s,d)
  return [x,y,z]
}
const pale=0xe9e1d1,slate=0x615e56,pearl=0xe7dec6,granite=0xb1a793,bronze=0x867255
function top(f:Form,a:number,b:number,l:number,r:number,h:number,y:number,c:number,gain=1){
  f.quad(p(a,l,h),p(a,r,y),p(b,r,y),p(b,l,h),c,gain)
}
/** Return the planter's rounded stonework around the pedestrian corner. */
function box(f:Form,a:number,b:number,l:number,r:number,h:number,y:number,c:number){
  const rad=.46,lo:V[]=[],hi:V[]=[]
  for(let k=0;k<4;k++)for(let i=0;i<=3;i++){
    const t=(k+i/3)*tau/4
    const u=(k===1||k===2?a+rad:b-rad)+Math.cos(t)*rad
    const d=(k<2?r-rad:l+rad)+Math.sin(t)*rad
    lo.push(p(u,d,h));hi.push(p(u,d,y))
  }
  const cap=f.vertex(p((a+b)/2,(l+r)/2,y),c)
  const ring=hi.map(t=>f.vertex(t,c))
  for(let i=0;i<lo.length;i++){
    const j=(i+1)%lo.length
    f.quad(lo[i],hi[i],hi[j],lo[j],c,.9+.08*Math.sin(i*.37))
    f.tri(cap,ring[j],ring[i])
  }
}

function palms(f:Form,detail:Form,boxes:Obstacle[]){
  // West side of the hotel entrance. The palm stems stay in the existing bed.
  for(const [u,d,y] of [[-8.94,6.9,5.32],[-6.31,4.78,4.88]]){
    const [x,z]=stairPoint(u,d)
    f.column(x,z,[[.67,.184],[2.59,.138],[y-.33,.124],[y,.19],[y+.16,.06]],0x79604a,8)
    for(let k=0;k<9;k++){
      const y0=y-.4-.185*k
      detail.pipe([x,y0,z],[x,y0+.054,z],.163,.144,0x635143,7,false)
    }
    for(let j=0;j<16;j++){
      const t=j*2.39996+u,v=(j%4)/3
      const reach=1.46+.47*Math.sin(11.23*j+u),ry=.43+.49*v
      const leaf=(i:number,k:number):V=>{
        const a=i/5,r=reach*a,b=k*(.025+.276*Math.sin(Math.PI*a)**.72)
        return p(u+Math.cos(t)*r-Math.sin(t)*b,d+Math.sin(t)*r+Math.cos(t)*b,
          y+ry*Math.sin(a*2.98)-(.94-v)*a*a-.29*Math.abs(k)*Math.sin(Math.PI*a))
      }
      for(let i=0;i<5;i++)for(const sign of [-1,1]){
        const col=[0x40592f,0x648045,0x617f43,0x809450][j%4]
        f.quad(leaf(i,0),leaf(i+1,0),leaf(i+1,sign),leaf(i,sign),col,sign>0?.75:1.02)
      }
    }
  }
  const u=-5.46,d=9.87,[x,z]=stairPoint(u,d)
  detail.column(x,z,[[0,.168],[.108,.193],[.159,.142],[.44,.145],[.639,.187],[.85,.173],[.931,.07]],0x9b322b,10)
  for(const k of [-1,1])detail.pipe(p(u+k*.104,d,.58),p(u+k*.251,d,.58),.083,.098,0x85888a,8)
  detail.pipe(p(u,d,.789),p(u,d,.856),.185,.18,0xb8b6aa,10)
  detail.pipe(p(u,d,.904),p(u,d,.987),.087,.067,0x882821,7)
  boxes.push({x,z,yaw:stairAngle,width:.47,depth:.36,height:.99})
}

/** Flanking evergreen planting is solid, with two nested whorls of branch
 * clusters per tree. All feet and foliage stay off the walking centreline. */
function shrub(f:Form,a:number,d:number,y:number,h:number,r:number,rnd:()=>number){
  const [x,z]=stairPoint(a,d)
  const n=7,top=f.vertex([x+.083,y+h,z-.084],0x61834c)
  const rings:number[][]=[]
  for(let k=0;k<3;k++){
    const row=[]
    for(let j=0;j<n;j++){
      const t=(j+.17*k+rnd()*.28)*tau/n,b=r*[.64,1,.65][k]*(.86+rnd()*.32)
      row.push(f.vertex([x+Math.cos(t)*b,y+h*(k*.34+rnd()*.11),z+Math.sin(t)*b],k===0?0x203c25:0x476936,.71+rnd()*.44))
    }
    rings.push(row)
  }
  for(let j=0;j<n;j++){
    const t=j*2.39996+rnd()*.5,y0=y+h*(.26+.11*(j%4))
    const branch=(d:number,b:number,level:number):V=>[x+r*(Math.cos(t)*d-Math.sin(t)*b),
      y0+level*h,z+r*(Math.sin(t)*d+Math.cos(t)*b)]
    f.quad(branch(.32,0,-.09),branch(1.11,.39,.07),branch(1.22,0,.28),branch(.89,-.34,.18),
      j%3?0x486f38:0x739251,.74+rnd()*.57)
    const u=(j+1)%n
    for(let k=1;k<3;k++){
      const a=rings[k-1],b=rings[k]
      f.tri(a[j],b[j],b[u]);f.tri(a[j],b[u],a[u])
    }
    f.tri(top,rings[2][u],rings[2][j])
  }
}

export function arrival(q:Layers,boxes:Obstacle[]){
  const {stone,trim,detail}=q,{half:w,steps:n,rise,run,base,landing,return:tie}=threshold
  const low=base-n*run,y=n*rise,rnd=random(1350302373)
  // A continuous support surface under separate stair nosings. The short
  // inner slope ties the landing back to the simulated drop-off, not the kerb.
  top(stone,-w,w,tie-.32,tie,.009,.012,granite)
  top(stone,-w,w,tie,landing,.012,y+.01,granite)
  top(stone,-w,w,landing,low,y+.01,y+.01,pearl)
  for(let i=0;i<n;i++){
    const h=(i+.5)*rise,d=base-i*run
    top(stone,-w,w,d-run,d,h,h,i%3?0xc4b7a0:0xb8ad9b)
    stone.quad(p(-w,d,h-rise),p(w,d,h-rise),p(w,d,h),p(-w,d,h),0x948978)
    top(detail,-w,w,d-.057,d,h+.012,h+.012,pearl)
    top(detail,-w,w,d-.116,d-.096,h+.009,h+.009,slate)
    for(let j=0;j<7;j++){
      const a=-w+.48+(j+i%2*.5)*.94
      top(detail,a,a+.017,d-run+.02,d-.05,h+.004,h+.004,slate)
    }
  }
  trim.quad(p(-w,low,y-rise*.5),p(w,low,y-rise*.5),p(w,low,y+.01),p(-w,low,y+.01),granite)
  for(let j=0;j<8;j++){
    const s=-w+.8*j+.37
    top(detail,s,s+.024,landing,low,y+.017,y+.017,slate)
  }
  for(const side of [-1,1]){
    const a=side*w,b=side*(w+.57)
    for(const [u,v]of [[tie,landing],[landing,low],[low,base]]){
      const h=landingLevel(u)+.46,l=landingLevel(v)+.46
      for(const t of [a,b])trim.quad(p(t,u,0),p(t,v,0),p(t,v,l),p(t,u,h),pale)
      top(trim,a,b,u,v,h,l,pearl)
      for(const d of [u,v]){
        const y=landingLevel(d)+.46
        detail.quad(p(a,d,0),p(b,d,0),p(b,d,y),p(a,d,y),granite)
      }
    }
    const [x,z]=stairPoint(side*(w+.274),(base+tie)/2)
    boxes.push({x,z,yaw:stairAngle,width:.56,depth:base-tie,base:0,height:y+.46})
    for(const d of [base-.31,base-2.08,low+.26,landing]){
      const t=side*(w+.28),h=landingLevel(d)+.466
      const [x,z]=stairPoint(t,d)
      detail.column(x,z,[[h,.124],[h+.21,.227],[h+.268,.227]],bronze,7)
      shrub(detail,t,d,h+.21,.38,.265,rnd)
    }
    // White rounded flower boxes and layered juniper tops along the two parks.
    const left=side<0,l=left?-10.2:4.04,r=left?-4.04:9.44
    const far=left?9.18:8.66
    box(trim,l,r,3.35,far,-.034,.69,pale)
    box(detail,l-.02,r+.02,3.33,far+.02,.344,.419,0x353a37)
    top(detail,l+.11,r-.11,3.53,far-.16,.703,.703,0x443a28)
    const [px,pz]=stairPoint((l+r)/2,(3.35+far)/2)
    boxes.push({x:px,z:pz,yaw:stairAngle,width:r-l,depth:far-3.35,base:0,height:.71})
    for(let i=0;i<18;i++){
      const s=l+.44+(i%6)*(r-l-.88)/5,d=4.01+Math.floor(i/6)*(far-4.51)*.5
      const h=(i<6?2.67:i<12?1.74:.79)*(.68+rnd()*.52)
      shrub(detail,s,d,.695,h,.66+rnd()*.25,rnd)
      if(i<12)shrub(detail,s+.23,d+.39,.697,h*.77,.58,rnd)
    }
  }
  palms(trim,detail,boxes)
  // Dark Portuguese stone borders and fans laid on the existing pavement.
  top(trim,-9.8,9.8,base,15.05,.012,.012,0xcaba9f)
  for(let j=-6;j<=6;j++)for(let k=0;k<8;k++){
    const t=k*Math.PI/8,u=t+Math.PI/8
    const v=(a:number,r:number)=>p(j*1.46+r*Math.cos(a),12.4+r*Math.sin(a),.026)
    detail.quad(v(t,.94),v(t,1.12),v(u,1.12),v(u,.94),0x534f48)
  }
  for(const d of [11.73,14.18,14.58])top(detail,-9.8,9.8,d,d+.129,.021,.021,slate)
}
