/** Curved fenders flanking the Carvalho navigation gate.
 * Projected ways 230561334 and 230561339 © OpenStreetMap contributors, ODbL.
 * For survey dates, direction of view and approximations see carvalho-fender-sight.md. */
import {clamp,distance,mix,projectToSegment,type Point} from '../world/types.ts'
import type {Form,V} from './furnish-form.ts'
import {member,type Station} from './straits-frames.ts'

const north:Point[]=[
  [-1141.46,607.04],[-1134.35,621.13],[-1128.65,631.16],[-1119.11,638.52],
  [-1103.68,643.4],[-1076.42,649.67],[-1054.17,653.95],[-1037.55,656.85],
  [-1013.19,659.62],[-1003.52,659.43],[-994.5,656.81],[-989.34,653.45],
  [-981.34,647.21],[-974.76,638.54],
]
const south:Point[]=[
  [-1168.46,768.72],[-1169.67,758],[-1168.71,747.84],[-1164.97,740.35],
  [-1159.01,732.26],[-1150.9,725.08],[-1143.41,719.83],[-1136.18,717.03],
  [-1125.59,714.24],[-1112.91,715.38],[-1097.25,717.76],[-1062.31,723.45],
  [-1036.89,729.15],[-1027.08,731.42],[-1021.86,733.95],[-1014.89,739.32],
  [-1007.24,750.26],[-1003.49,759.57],[-1001.32,770.94],[-1001.17,781.01],
  [-1002.34,788.56],[-1004.99,795.14],[-1008.77,802.72],
]
const dark=0x303536,pale=0xf2f1e9

function row(b:Form,axis:Station,trace:Point[],sign:number,colour:number){
  // Keep the full 70 m fairway including the thickness of the rubbing strips.
  // Both traces run west to east, with the painted return facing the shore.
  const points=trace.map(([x,z],i)=>{
    const distance=sign*((x-axis.x)*axis.dx+(z-axis.z)*axis.dz)
    const shift=sign*Math.max(0,35.65-distance)
    const left=trace[Math.max(0,i-1)],right=trace[Math.min(trace.length-1,i+1)]
    const dx=right[0]-left[0],dz=right[1]-left[1],gain=sign*.58/Math.hypot(dx,dz)
    return {x:x+shift*axis.dx,z:z+shift*axis.dz,nx:-gain*dz,nz:gain*dx}
  })
  let walked=0,next=1,pile=0
  for(let i=1;i<points.length;i++){
    const a=points[i-1],c=points[i],length=distance(trace[i-1],trace[i])
    // Match the same colour on both sides of each panel. A pair is
    // about 2.35 m wide, rounded to complete pairs on the bends.
    const stripes=2*Math.round(length/2.35)
    // The SE mark sits 0.50 m from the projected centreline. Shoulder
    // the channel face around its shaft, leaving the shore face intact.
    const mark=projectToSegment(-1010.62,744.56,trace[i-1],trace[i])
    const cut=mark.distance<1?Math.round(mark.t*stripes):-3
    const at=(j:number,v:number,y:number):V=>{
      if(v<0)v+=1.08*clamp(2-Math.abs(j-cut),0,1)
      const u=j/stripes
      return [mix(a.x+v*a.nx,c.x+v*c.nx,u),y,mix(a.z+v*a.nz,c.z+v*c.nz,u)]
    }
    // Two dark rubbing courses stand proud of a recessed joint. The
    // narrow painted edge above them is visible from across the channel.
    const bottom=.2,top=1.21,back=-.72,lip=.94
    const breaks=cut<0?[0,stripes]:[0,cut-2,cut-1,cut+1,cut+2,stripes]
    for(let k=1;k<breaks.length;k++){
      const u=breaks[k-1],v=breaks[k]
      const face=(s:number,y:number,t:number,h:number,shade:number,gain=1)=>
        b.quad(at(u,s,y),at(v,s,y),at(v,t,h),at(u,t,h),shade,gain)
      face(1,bottom,-1,bottom,dark,.72)
      face(-1,bottom,-1,.55,0x24292c)
      face(-1,.55,back,.55,dark)
      face(back,.55,back,.65,0x121619)
      face(back,.65,-1,.65,dark,.54)
      face(-1,.65,-1,lip,0x292e30)
      face(-1,lip,back,lip,dark)
      face(back,top,1,top,0x838780)
    }
    for(let j=0;j<stripes;j++){
      const paint=j%2?pale:colour
      b.quad(at(j,1,bottom),at(j+1,1,bottom),at(j+1,1,top),at(j,1,top),paint)
      b.quad(at(j,back,lip),at(j+1,back,lip),at(j+1,back,top),at(j,back,top),paint)
    }
    for(const j of [0,stripes])if(j?i===points.length-1:i===1){
      b.quad(at(j,back,bottom),at(j,1,bottom),at(j,1,top),at(j,back,top),dark)
      for(const [lo,hi] of [[bottom,.55],[.65,lip]])
        b.quad(at(j,-1,lo),at(j,back,lo),at(j,back,hi),at(j,-1,hi),dark)
    }
    for(;next<walked+length;next+=2.9,pile++){
      const u=(next-walked)/length,x=mix(a.x,c.x,u),z=mix(a.z,c.z,u)
      // The middle of each beam is embedded in the main caisson.
      if(Math.abs((x-axis.x)*axis.dz-(z-axis.z)*axis.dx)<4.5)continue
      member(b,[x,-2.38,z],[x,.02,z],.46,dark,.44)
      member(b,[x,.02,z],[x,bottom,z],.44,0xada58f,.45)
      if(pile%6===3){
        const r=.32,h=4.27,step=(h-top)/5
        for(let j=0;j<5;j++)member(b,[x,top+j*step,z],[x,top+(j+1)*step,z],r,j%2?pale:colour)
        b.quad([x,h,z+r],[x+r,h,z],[x,h,z-r],[x-r,h,z],colour)
      }
    }
    walked+=length
  }
}

export function carvalhoFenders(b:Form,axis:Station){
  row(b,axis,north,-1,0x245844)
  row(b,axis,south,1,0xad3830)
}
