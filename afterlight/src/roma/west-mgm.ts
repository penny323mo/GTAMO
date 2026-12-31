import {dropOff} from './west-canopy.ts'
import {roomKinds} from '../city/rooms.ts'
import type {Point} from '../world/types.ts'
import {edges,type Edge} from './sightline-kit.ts'
import {at,rnd,tone,type Site} from './west-kit.ts'
import {cornice,hood,recess,shaft,vestibule} from './west-portals.ts'

import {waterfrontEdges,waterfrontReturn} from './west-waterfront.ts'

const entrances=[7,27]
export const mgmOpenings=[...entrances,...waterfrontEdges]
const stone=0xddd2b9,brass=0xd5a456,cream=0xffebbb

/** Brushed vertical scales turned round the two returns of the hotel entrance.
 * Each strip folds toward the next, with a darker inner leaf and a bright edge. */
function flutes(s:Site,f:Edge,x:number,direction:number,crown:number){
  const count=17
  const pt=(t:number,y:number,delta:number)=>{
    const curve=Math.sin(t*Math.PI)
    const d=.41+curve*2.97
    return at(f,x+direction*(12.03+t*12.02),y,d+delta)
  }
  for(let j=0;j<count;j++){
    const a=j/count,z=(j+1)/count,m=(j+.31)/count
    const hue=tone(brass,.89+.11*Math.sin(j*.89))
    for(let k=0;k<4;k++){
      const y=4.92+k*(crown-4.92)/4,h=y+(crown-4.92)/4
      for(const [l,r,d0,d1,tint] of [[a,m,.012,.304,.67],[m,z,.304,.012,1.18]]){
        const [u,v,t,b]=direction>0?[l,r,d0,d1]:[r,l,d1,d0]
        s.mid.body.quad(pt(u,y,t),pt(v,y,b),pt(v,h,b+.061),pt(u,h,t+.061),tone(hue,tint),[9,8])
        s.near.body.quad(pt(u,h-.077,t+.069),pt(v,h-.077,b+.069),pt(v,h,b+.067),pt(u,h,t+.067),0x897348)
      }
    }
    const l=direction>0?a:z,r=direction>0?z:a
    s.mid.body.quad(pt(l,4.92,-3.6),pt(r,4.92,-3.6),pt(r,4.92,.01),pt(l,4.92,.01),0x775539)
  }
}

function wing(s:Site,f:Edge,a:number,z:number,h:number,south:boolean){
  const count=Math.max(1,Math.round((z-a)/10.53)),w=(z-a)/count
  s.far.body.face(f,a,z,s.rooms?4.73:0,h,0,stone)
  const b=s.mid.body
  for(let j=0;j<count;j++){
    const x=a+(j+.5)*w,dx=w*.374
    const feature=j%3===1,trim=feature?0x705747:0xcbb893
    if(s.rooms){
      const l=a+j*w
      s.far.body.face(f,l,x-dx,0,4.73,0,stone);s.far.body.face(f,x+dx,l+w,0,4.73,0,stone);s.far.body.face(f,x-dx,x+dx,0,.22,0,stone)
      s.rooms.add((u,y,d)=>at(f,u,y,.069-d),x-dx,x+dx,.22,4.73,0,4.2,roomKinds[(j*3+(south?1:4))%roomKinds.length]!,j)
    }else s.mid.glass.face(f,x-dx,x+dx,.22,4.73,.069,0x283741,[8,9])
    for(let k=-2;k<=2;k++)s.near.body.face(f,x+dx*k/2-.061,x+dx*k/2+.061,.23,4.79,.157,0x887451)
    b.trim(f,x,5.03,1.64,w,.49,1.67,0xe6d6bf)
    b.trim(f,x,4.74,1.52,w,.084,1.48,0xa88547,1)
    for(const side of [-1,1]){
      const u=x+side*(dx+.26)
      b.trim(f,u,11.97,.53,.41,13.57,.57,trim)
      s.near.body.face(f,u-.04,u+.04,5.44,h-.75,.56,cream,1)
    }
    const tall=south||feature,low=tall?5.39:7.98
    s.mid.glass.face(f,x-dx,x+dx,low,h-.89,.146,tone(tall?0x594f48:0x786045,.83+.34*rnd(1331+j)))
    for(let k=-2;k<=2;k++){
      const u=x+k*dx/3
      b.face(f,u-.064,u+.064,low,h-.87,.215,trim)
    }
    for(let k=0;k<5;k++){
      const y=low+(h-.89-low)*k/5
      s.near.body.face(f,x-dx,x+dx,y,y+.083,.219,0x796753)
    }
    if(j%3===1&&south)hood(s,f,x,5.31,w*.63,4.3,true)
  }
}

/** South elevation, under the centre of the three wave tiers. Quieter glazed
 * returns and separate vehicle hoods sit to either side of the tall main foyer. */
function harbour(s:Site,f:Edge,h:number){
  const x=69.76,r=12.03,b=s.mid.body,depth=3.81
  wing(s,f,0,x-24.05,h,true);wing(s,f,x+24.05,f.l,h,true)
  recess(s,f,x-r,x+r,16.75,depth)
  for(const sign of [-1,1]){
    const c=x+sign*18.04
    s.far.body.face(f,c-6.01,c+6.01,0,h,0,stone)
    s.mid.glass.face(f,c-4.84,c+4.84,.34,5.03,.037,0x3d4644,[8,9])
    flutes(s,f,x,sign,h-.79)
    s.overhang(f,c,6.01,t=>.75+2.97*Math.cos(Math.PI*.5*t),4.92,h-.79)
    shaft(b,f,x+sign*(r-.39),-.23,.804,0,16.75,0xe9d9b8,16)
    shaft(s.near.body,f,x+sign*(r-.39),-.23,.873,0,.84,0x443f39,16)
  }
  s.far.body.face(f,x-r,x+r,16.75,h,0,0x886840)
  for(let j=-1;j<=1;j++)vestibule(s,f,x+j*7.69,7.68,6.4,depth)
  const n=18
  const q=(j:number,y:number)=>at(f,x+(2*j/n-1)*r,y,-.17-1.38*Math.cos((j/n-.5)*Math.PI))
  for(let j=0;j<n;j++){
    const dark=.58+.38*Math.sin((j+.4)*.747)**2
    s.mid.glass.quad(q(j,5.76),q(j+1,5.76),q(j+1,16.74),q(j,16.74),tone(0x897154,dark),[11,10])
    s.near.body.quad(q(j+.025,5.76),q(j+.107,5.76),q(j+.107,16.74),q(j+.025,16.74),brass,1)
    s.mid.body.quad(q(j,16.74),q(j+1,16.74),at(f,x+(2*(j+1)/n-1)*r,16.74,.36),at(f,x+(2*j/n-1)*r,16.74,.36),0x684b35)
  }
  cornice(b,f,x-r,x+r,[[16.74,-.22],[16.74,1.51,0x715439],[16.95,1.68,cream,2],
    [17.33,1.58,0x916c42],[18.71,1.02,0xb99d67],[19.17,.86,0xf0d5a0],[19.43,0,0xab945b]])
  dropOff(s,f,x)
}

/** The Praceta entry has a distinct convex metal drum and a shallower hood. */
function praceta(s:Site,f:Edge,h:number){
  const x=91,r=16.44,depth=2.68
  wing(s,f,0,x-r,h,false);wing(s,f,x+r,f.l,h,false)
  recess(s,f,x-r,x+r,5.52,depth)
  s.far.body.face(f,x-r,x+r,5.52,h,0,brass)
  const n=46
  const p=(k:number,y:number,d:number)=>{
    const t=k/n*2-1
    return at(f,x+r*t,y,.47+3.04*Math.cos(Math.PI*.5*t)+d)
  }
  for(let k=0;k<n;k++){
    const c=tone(0xdbbb80,.94+.077*Math.cos(k*.32))
    s.mid.body.quad(p(k,5.52,0),p(k+1,5.52,0),p(k+1,h-.52,0),p(k,h-.52,0),c,[9,8])
    s.near.body.quad(p(k,5.52,.04),p(k+.084,5.52,.04),p(k+.084,h-.52,.04),p(k,h-.52,.04),0x826d51)
    s.mid.body.quad(p(k,h-.52,.026),p(k+1,h-.52,.026),p(k+1,h,.071),p(k,h,.071),0x73563c)
  }
  for(let j=-1;j<=1;j++)vestibule(s,f,x+j*10.5,10.3,5.52,depth)
  s.overhang(f,x,r,t=>.55+3.04*Math.cos(Math.PI*.5*t),5.52,h)
  hood(s,f,x,5.28,19.66,7.91,true)
}

export function mgmStreet(s:Site,p:Point[],h:number){
  const faces=edges(p)
  harbour(s,faces[7],h);praceta(s,faces[27],h)
  waterfrontReturn(s,faces,h)
  for(const i of entrances){
    const f=faces[i]
    cornice(s.mid.body,f,0,f.l,[[h-.72,-.04],[h-.72,.47,0x65523b],[h-.54,.54,brass,1],
      [h-.25,.53,stone],[h,.61,cream],[h,-.11,0x867058]])
  }
}
