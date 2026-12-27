import type {Point} from '../world/types.ts'
import {type V} from './furnish-form.ts'
import {Panels,cap,roundPlan,rise,offset,lerp,beam,silver,bronze,iron,warm,pearl,gold} from './yoho-profile.ts'

const base=23.38,brow=65.86,roof=72.1
// Both ends turn back into the court. On the north the return folds in
// around a narrow balcony stack. On the south the lift bay steps forward.
const outline=roundPlan([
  [-53,1.7,6.5],[39.1,1.7,9.3],[43.8,7.6,4],[54.3,42.8,7],
  [33.9,49.2,5.2],[28,33.5,3.9],[28,30,1],[20,30,1],[20,24.4,.9],
  [-34,24.4,3.5],[-40,33.3,2],[-33.2,40.2,3.3],[-34.4,44.1,1.7],
  [-53,51.5,5.2],[-63.3,40.6,6],[-61.6,19.2,6.2],
],2.12)
const windowColors=[0xe1ad79,0xdfbd94,0xd3aa7a,0xcfaa79,0xdabb97]
function trim(q:Panels,a:Point,b:Point,h:number,depth:number,half:number,light:number){
  const pt=(t:number,y:number,d:number)=>offset(a,b,t,d,h+y)
  q.shell.quad(pt(0,-half,depth),pt(1,-half,depth),pt(1,half,depth),pt(0,half,depth),silver)
  q.frames.quad(pt(0,-half,0),pt(1,-half,0),pt(1,-half,depth),pt(0,-half,depth),iron)
  q.lamps.quad(pt(0,-half*.72,depth+.02),pt(1,-half*.72,depth+.02),
    pt(1,half*.72,depth+.02),pt(0,half*.72,depth+.02),light)
}
function fin(q:Panels,a:Point,b:Point,t:number,lo:number,hi:number){
  const u=(b[0]-a[0]),v=b[1]-a[1],r=.135/Math.hypot(u,v)
  const p=(i:number,d:number,y:number)=>offset(a,b,t+i*r,d,y)
  q.shell.quad(p(-1,.17,lo),p(1,.17,lo),p(1,.17,hi),p(-1,.17,hi),silver,1.24)
  q.lamps.quad(p(-.66,.193,lo),p(.66,.193,lo),p(.66,.193,hi),p(-.66,.193,hi),pearl)
  for(const k of [-1,1])q.frames.quad(p(k,-.02,lo),p(k,.17,lo),p(k,.17,hi),p(k,-.02,hi),k<0?bronze:iron)
}
function display(q:Panels){
  const l=-47.2,r=-36.9,screen=(u:number,y:number):V=>[u,y,1.28]
  // Vertical lights above the display, staggered instead of a repeated grid.
  for(let j=0;j<5;j++)for(let k=0;k<4;k++){
    const u=l+1.43+j*1.87,y=39.8+5.96*k+(j%2)*2.67
    q.shell.block(u,y+1.69,1.48,.24,3.38,.28,0xc9b39c)
    q.lamps.quad(screen(u-.094,y),screen(u+.094,y),screen(u+.094,y+3.38),screen(u-.094,y+3.38),warm)
  }
  for(const [u,v] of [[l,-1],[r,1]]){
    for(const [y,d] of [[base,1],[brow,-1]]){
      const arc:V[]=[]
      for(let i=0;i<=7;i++){
        const angle=i*Math.PI/14
        arc.push([u+v*2.27*(1-Math.sin(angle)),y+d*2.27*(1-Math.cos(angle)),1.47])
      }
      q.shell.line(arc,.174,silver,5)
      q.lamps.line(arc.map(([x,y,z])=>[x,y,z-.135]),.094,pearl,4)
    }
    fin(q,[l,1.7],[r,1.7],v<0?0:1,base+2.26,brow-2.26)
  }
  const a=l+1,b=r-1
  q.shell.block((l+r)*.5,31.72,1.38,b-a+.58,12.18,.8,iron)
  q.glass.inset([b,25.9,.939],[a,25.9,.939],[a,37.54,.939],[b,37.54,.939],[817,375,1022,510])
  for(const x of [a-.13,b+.13])q.lamps.block(x,31.72,.945,.155,12,.105,warm)
  for(const y of [25.77,37.67])q.lamps.block((l+r)/2,y,.945,b-a+.34,.155,.105,warm)
}
function lettering(q:Panels){
  // Each plate reads left to right from its respective public viewpoint.
  for(const [u,v,sign,span] of [[-4.6,1.62,-1,36.7],[-5.8,24.49,1,35.2]]){
    const p=(f:number,y:number):V=>[u+sign*span*f,y,v]
    q.glass.inset(p(-.5,66.85),p(.5,66.85),p(.5,70.7),p(-.5,70.7),[12,1,1011,95])
  }
  for(const u of [-49.12,30.51]){
    const ix=outline.findIndex(([x,v],i)=>x<=u&&outline[(i+1)%outline.length][0]>=u&&v<4)
    const a=outline[ix],b=outline[ix+1]
    const d=(u-a[0])/(b[0]-a[0]),half=1.08/Math.hypot(b[0]-a[0],b[1]-a[1])
    for(let i=0;i<9;i++){
      const x=i*89,h=63.7-i*2.57
      const p=(k:number,y:number)=>offset(a,b,d+k*half,.165,h+y)
      q.glass.inset(p(1,-1.07),p(-1,-1.07),p(-1,1.07),p(1,1.07),[x+2,375,x+87,465])
    }
  }
}
function parapet(q:Panels){
  cap(q.shell,outline,71.05,0x82878c)
  // The bright open steel trellis is visible from the opposite towers.
  // It steps in around the plant on each wing and leaves the court clear.
  for(const [u,v,span,depth] of [[-46.6,12.3,13.4,12.1],[-50.6,28.8,12.2,15.5],
      [-48,41.8,13,6.8],[34.2,14.6,9.5,15.8],[39.4,33.2,11.8,15.8]]){
    for(const sign of [-1,1]){
      q.hardware.block(u+span*.46*sign,71.59,v,.3,1.02,depth,silver)
      q.hardware.block(u,71.55,v+sign*depth*.45,span,.94,.3,silver)
    }
    for(let j=-1;j<=1;j++){
      q.hardware.block(u,71.89,v+j*depth*.235,span,.42,.31,0xc5cbc9)
      q.hardware.block(u+j*.23*span,71.78,v,.26,.42,depth,0xc6cacc)
    }
    q.hardware.block(u,71.32,v,span-.91,.49,depth-.93,0x475667)
  }
  for(const v of [5,16.74,20.8]){
    q.hardware.block(-7.3,71.29,v,68.5,.41,.42,silver)
    for(let j=0;j<18;j++)q.hardware.block(-40+j*3.8,71.35,v,.19,.56,2.35,0xc3cacc)
  }
  for(let k=0;k<9;k++){
    const u=-36+k*7.6
    q.frames.block(u,71.54,11.4,6.5,1,6.2,0xaeb1ad)
    for(const v of [10,12.85]){
      q.hardware.pipe([u,72.04,v],[u,72.22,v],1.22,1.26,iron,10)
      q.hardware.pipe([u,72.22,v],[u,72.26,v],.54,.54,silver,8)
    }
  }
}
export function tower(q:Panels){
  const n=outline.length
  for(let i=0;i<n;i++){
    const a=outline[i],b=outline[(i+1)%n],[u,v]=lerp(a,b,.5)
    const face=v<1.71,panel=face&&u>-48.2&&u< -35.9
    const lift=v>29.9&&v<30.1&&u>20&&u<28
    const side=u< -47&&v>9,alcove=v>23&&v<25&&u> -31&&u<19
    const stacks=(u< -37&&u> -41.2&&v>44)||(u<-60.8&&v>27&&v<30)
    const nearType=face&&((a[0]>-50.8&&a[0]<-47)||(a[0]>28.5&&a[0]<32.4))
    const p=(k:number,h:number,d=0)=>offset(a,b,k,d,h)
    for(let j=0;j<13;j++){
      const crown=j===12,y=base+j*3.54,high=crown?roof:y+3.54
      const seed=(i*47+j*107+(i%7)*j*13)%157
      const tint=crown?0x976e51:stacks?0x202831:lift?0x7399a4:panel?0x6d5043:
        side?0x896e62:windowColors[(Math.floor(i/3)+Math.floor(j/7)*2)%5]
      // Narrow panels have a related colour down the entire stack. A faint
      // second skyline breaks up large flat portions of the reflective wall.
      const ripple=1.17+.108*Math.sin(i*1.43)+.034*Math.cos(seed)+.011*j
      const bay=Math.max(0,6*Math.sin(i*.64)**4+2-j)*.031
      const emissive=!crown&&!panel&&!lift&&!stacks&&!nearType&&seed%13===5
      if(crown||stacks||panel)q.glass.pane(rise(a,y),rise(b,y),rise(b,high),rise(a,high),tint,ripple-bay,seed)
      else q.glass.mirror(rise(a,y),rise(b,y),rise(b,high),rise(a,high),tint,ripple-bay,i,j,emissive)
      if(!crown&&stacks){
        beam(q.frames,a,b,y+.18,y+1.24,0,.39,bronze)
        q.frames.pipe(p(0,y+1.37,.42),p(1,y+1.37,.42),.055,.055,gold,4,false)
      }
      if(alcove&&j<3&&i%4===1){
        beam(q.frames,a,b,y+.06,y+.25,0,.62,bronze)
        for(const k of [0,1])q.frames.pipe(p(k,y+.1,.49),p(k,y+2.69,.49),.089,.089,silver,4,false)
        q.frames.pipe(p(0,y+2.68,.49),p(1,y+2.68,.49),.085,.085,silver,4,false)
      }
    }
    if(i%2===0&&!panel&&!lift&&!nearType&&!(face&&Math.abs(a[0]+42)<6.5))fin(q,a,b,0,base,brow)
    if(!panel){
      trim(q,a,b,lift?brow+1.8:brow,.205,.24,pearl)
      trim(q,a,b,base+.06,.214,.2,pearl)
    }
    q.shell.quad(p(0,roof-.49,.06),p(1,roof-.49,.06),p(1,roof,.16),p(0,roof,.16),bronze)
    q.frames.quad(p(0,roof,.16),p(1,roof,.16),p(1,roof,-.36),p(0,roof,-.36),gold)
    q.lamps.quad(p(0,roof-.31,.19),p(1,roof-.31,.19),p(1,roof-.18,.19),p(0,roof-.18,.19),warm)
    if(i%2===0)q.frames.quad(p(0,brow,.082),p(.091,brow,.082),p(.091,roof-.45,.082),p(0,roof-.45,.082),bronze)
    q.frames.quad(p(0,base,.036),p(.032,base,.036),p(.032,brow,.036),p(0,brow,.036),iron)
  }
  display(q);lettering(q);parapet(q)
}
