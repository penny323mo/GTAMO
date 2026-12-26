import {CatmullRomCurve3,Vector3} from 'three'
import type {Point} from '../world/types.ts'
import {type CoastKit,type Forms,type XYZ,lerp,turn,pc} from './coast-kit.ts'
import {gateball,roller,court,play,smallPlay} from './coast-survey.ts'

const turquoise=0x429b8a,green=0x5f9440,brown=0x7e4833,cream=0xffe5b2,blue=0x2266b1,coral=0xe6723d
function chute(b:Forms,nodes:XYZ[],paint:number){
  const curve=new CatmullRomCurve3(nodes.map(p=>new Vector3(...p)))
  const N=42,{normals,binormals}=curve.computeFrenetFrames(N,false)
  const points=curve.getSpacedPoints(N)
  const at=(i:number,u:number,r:number):XYZ=>{
    const a=u*turn,c=Math.cos(a)*r,s=Math.sin(a)*r,p=points[i],n=normals[i],v=binormals[i]
    return [p.x+n.x*c+v.x*s,p.y+n.y*c+v.y*s,p.z+n.z*c+v.z*s]
  }
  for(let i=0;i<N;i+=6){
    b.patch(14,6,(u,v)=>at(i+Math.round(v*6),u,.524),i%12?cream:paint,'stone',true)
    b.patch(16,1,(u,v)=>at(i+Math.round(v),u,.561),0x474c49,'stone',true)
  }
  b.patch(14,4,(u,v)=>at(N-Math.round(v*4),u,.456),0x66544a,'stone',true)
  b.patch(14,1,(u,v)=>at(N,u,.456+.091*v),paint,'stone',true)
  const [ex,,ez]=nodes[nodes.length-1],[sx,,sz]=nodes[nodes.length-2]
  b.rail([sx,sz],[ex,ez],1.12,1.6)
}
function ballCage(b:Forms,x:number,y:number,z:number,r:number){
  for(let i=0;i<13;i++){
    const a=i*turn/13
    b.line(Array.from({length:10},(_,j)=>{
      const t=j*Math.PI/9
      return pc(x,z,y+Math.cos(t)*r,Math.sin(t)*r,a)
    }),.036,coral,'stone',4)
  }
  for(let i=1;i<9;i++){
    const t=i*Math.PI/9
    b.line(Array.from({length:15},(_,j)=>pc(x,z,y+Math.cos(t)*r,Math.sin(t)*r,j*turn/14)),.03,0xf29a4a,'stone',4)
  }
  for(const side of [-1,1]){
    const base:XYZ=[x+side*1.38,.04,z+.62]
    b.rod(base,[x+side*.23,y-.7,z],.154,green,'stone',8,.12)
    b.solid(base[0],base[2],.36,.36,2.5)
  }
}
function ropeBridge(b:Forms,ax:number,bx:number,y:number,z:number){
  const line=(u:number,v:number):XYZ=>[lerp(ax,bx,u),y+.77*Math.cos(v*turn)-.61*Math.sin(u*Math.PI),z+.77*Math.sin(v*turn)]
  for(let i=0;i<12;i++){
    const q=i/12
    b.line(Array.from({length:10},(_,j)=>line(j/9,q)),.024,brown,'stone',4)
  }
  for(let i=0;i<16;i++)b.line(Array.from({length:11},(_,j)=>line((i+.5)/16,j/10)),.024,0x57332a,'stone',4)
}
function tower(b:Forms,x:number,z:number,height:number){
  for(const a of [-1,1])for(const d of [-1,1]){
    b.rod([x+a*1.61,0,z+d*1.42],[x+a*.96,height+.51,z+d*.90],.136,green,'stone')
    b.solid(x+a*1.56,z+d*1.37,.42,.42,2.6)
  }
  b.rod([x,height-1.24,z],[x,height+1.24,z],1.39,0xdcae6e,'stone',6,1.82)
  b.rod([x,height+1.24,z],[x,height+1.67,z],1.91,0x584339,'stone',6,.03)
  b.rod([x,height-1.27,z],[x,height-1.14,z],1.44,0x43322f,'stone',6,1.49)
  for(let j=-2;j<=2;j++)b.box(x+j*.187,height+.36,z-1.474,.107,.67,.07,0x443930)
  for(let i=0;i<6;i++){
    b.rod(pc(x,z,height-1.16,1.41,turn*i/6),pc(x,z,height+1.24,1.86,turn*i/6),.075,brown,'stone')
  }
}
function grove(b:Forms){
  b.slab(play,.008,.023,0xc69367)
  for(const [x,z,r,c] of [[-101,271,8.7,0xa85533],[-81,269,8.25,0xb67542],[-67,271,7.2,0x8b9849],[-48,271,8,0x91573b],[-24,268,7.5,0x619d9b],[0,272,6,0xdfaf5e]])
    b.disc(x,z,.027,r,c)
  for(const [x,h] of [[-105,5.32],[-91,6.31],[-78,5.8],[-64,5.32]])tower(b,x,268,h)
  for(const [x,h] of [[-98,5.77],[-71,5.52]]){
    ballCage(b,x,h,268,1.33)
    ropeBridge(b,x-5.65,x-1.1,h,268);ropeBridge(b,x+1.1,x+5.65,h,268)
  }
  ropeBridge(b,-89.48,-79.45,5.93,268)
  chute(b,[[-91,6.19,269],[-91,6.28,271.1],[-88,5.13,273.61],[-86.37,3.72,274.35],[-82.87,1.4,275.9],[-80.71,.7,276.38]],blue)
  chute(b,[[-105,5.29,268],[-107.6,5.44,269.4],[-108.75,4.12,271.1],[-109.25,2.05,274.1],[-110,.77,275.51],[-111.8,.61,276.15]],green)
  chute(b,[[-64,5.38,267.7],[-64,5.46,265.91],[-66.54,4.32,264.4],[-70.51,1.3,263.17],[-72.01,.69,263.41]],blue)
  for(const x of [-101,-95,-75]){
    b.oval(x,1.32,277,1.23,1.41,1.22,0xcda163,'stone',14,8)
    b.oval(x,2.48,277,1.22,.43,1.20,0x5b3830,'stone',14,6)
    b.box(x,.81,278.05,.69,1.15,.144,0x473434)
    b.solid(x,277,2.13,2.13,2.8)
  }
  // Open-sided timber climbing tower with a steel twin slide.
  for(const x of [-55,-50])for(const z of [265,270]){
    b.rod([x,.02,z],[x,6.88,z],.157,0x253842,'stone',7)
    b.solid(x,z,.38,.38,6.9)
  }
  for(let j=0;j<3;j++){
    const y=1.27+j*2.06
    b.box(-52.5,y,267.5,5.12,.19,5.12,0x4b3731)
    for(let i=0;i<=20;i++)b.box(-55+i*.25,y+.61,265,.061,1.22,.071,0x243035)
    for(const side of [-1,1])b.box(-52.5,y+1.27,267.5+side*2.51,5.14,.133,.15,0xb6c834)
  }
  for(const x of [-53.41,-51.59]){
    const at=(u:number,t:number):XYZ=>[x+(u-.5)*1.45,.33+5.13*(.5+.5*Math.cos(Math.PI*t))+.28*Math.pow(2*u-1,10),269.8+t*9.6]
    b.patch(12,20,at,0xb8b9b7,'iron')
    for(const u of [0,1])b.line(Array.from({length:19},(_,j)=>at(u,j/18)),.065,0x94acba)
    b.solid(x,276.05,1.48,6.77,1.07)
  }
  b.solid(-52.5,267.4,5.15,5.15,5.28)
  for(let j=0;j<4;j++)for(let i=0;i<5-j;i++){
    const x=-47.45+j*.8+i*1.56,y=.78+j*1.23
    b.rod([x,y,267],[x,y,269.62],.776,j%2?0x596877:0xb7573b,'stone',8,.76)
    b.patch(10,1,(u,v)=>[x+Math.sin(u*turn)*(.55+v*.205),y+Math.cos(u*turn)*(.55+v*.205),269.66],0x444349,'stone',true)
  }
  b.solid(-44.35,268.32,7.8,2.7,3.42)
  for(const [x,z] of [[-31,270],[-18,269],[-3.5,271]]){
    const h=4.62
    b.rod([x,0,z],[x,h+.9,z],.136,0x243e45,'stone',8)
    for(let i=0;i<10;i++){
      const a=i*turn/10
      b.rod(pc(x,z,.14,3.81,a),[x,h,z],.038,0xcc5732,'stone',5)
    }
    for(let j=0;j<7;j++){
      const radius=3.5-j*.45
      b.line(Array.from({length:11},(_,i)=>pc(x,z,.49+j*.52,radius,i*turn/10)),.032,0x754a34,'stone',4)
    }
    b.solid(x,z,4.9,4.9,2.74)
  }
}
function playEast(b:Forms){
  b.slab(smallPlay,.008,.028,0x80aa93)
  for(const [x,z] of [[76,273],[91,273]]){
    b.disc(x,z,.031,5.8,0xe4a354)
    for(const dx of [-3,3])for(const s of [-1,1]){
      b.rod([x+dx,0,z+1.42*s],[x+dx,3.08,z],.091,turquoise,'stone')
      b.solid(x+dx,z+1.42*s,.23,.23,2.9)
    }
    b.rod([x-3.23,3,z],[x+3.23,3,z],.098,0x235f68,'stone')
    for(const dx of [-1.36,1.36]){
      for(const s of [-1,1])b.rod([x+dx+.34*s,3,z],[x+dx+.31*s,.56,z+.28],.027,brown,'stone',5)
      b.box(x+dx,.53,z+.28,.85,.12,.53,coral)
      b.solid(x+dx,z+.28,.84,.6,.71)
    }
  }
}
function fence(b:Forms,a:Point,d:Point,h:number,wire=false){
  const at=(t:number,y:number):XYZ=>[lerp(a[0],d[0],t),y,lerp(a[1],d[1],t)]
  const n=Math.ceil(Math.hypot(d[0]-a[0],d[1]-a[1])/2.65)
  for(let i=0;i<=n;i++)b.rod(at(i/n,.02),at(i/n,h),.054,0x2c6561,'stone')
  for(const y of [.19,h])b.rod(at(0,y),at(1,y),.054,0x2c6561,'stone')
  if(wire){
    for(let i=1;i<n*7;i++)b.rod(at(i/(n*7),.19),at(i/(n*7),h),.011,0x34524a,'stone',4)
    for(let i=1;i<=9;i++)b.rod(at(0,h*i/10),at(1,h*i/10),.011,0x34524a,'stone',4)
  }
  b.rail(a,d,.11,h)
}
function courtLine(b:Forms,x:number,z:number,w:number,d:number){
  for(const sign of [-1,1]){
    b.box(x+w*.5*sign,.048,z,.092,.013,d,0xf9f4e5)
    b.box(x,.048,z+d*.5*sign,w,.013,.092,0xf9f4e5)
  }
}
export function playground(k:CoastKit){
  k.zone('slides',-56,271,172,grove)
  k.zone('play',84,272,146,playEast)
  k.zone('gateball',119,272,163,b=>{
    b.slab(gateball,.01,.038,0x57935f)
    courtLine(b,118.9,271.96,21.8,14.93)
    for(const [x,z] of [[112,267],[119,277],[126,269]]){
      for(const s of [-1,1])b.rod([x,.04,z+s*.3],[x,.45,z+s*.3],.031,0xf7f9eb,'stone')
      b.rod([x,.46,z-.32],[x,.46,z+.32],.031,0xf7f9eb,'stone')
    }
  })
  k.zone('roller',145,272,169,b=>{
    b.slab(roller,.01,.038,0x80a7b9)
    courtLine(b,144.85,272.17,22.1,15.52)
    for(let i=0;i<3;i++)fence(b,roller[i],roller[i+1],.97)
    b.patch(36,1,(u,v)=>pc(144.85,272.17,.051,2.74+v*.12,u*turn),0xfdf7ed,'stone',true)
  })
  k.zone('ball',194,272,188,b=>{
    b.slab(court,.01,.038,0x4c907b)
    courtLine(b,193.88,271.52,32.68,17.05)
    b.box(193.88,.048,271.52,.086,.009,17,0xf8f6e6)
    b.patch(42,1,(u,v)=>pc(193.88,271.52,.053,2.8+.098*v,turn*u),0xf5f5ed,'stone',true)
    for(const side of [-1,1]){
      const x=193.88+side*15.45
      b.box(x-side*2.1,.042,271.52,5.72,.006,5.21,0xb66b51)
      courtLine(b,x-side*2.1,271.52,5.72,5.21)
      b.rod([x+side,.015,271.52],[x+side,3.67,271.52],.078,0x275b59,'stone')
      b.rod([x+side,3.48,271.52],[x,3.48,271.52],.09,0x275b59,'stone')
      b.solid(x+side,271.52,.24,.24,3.61)
      b.box(x,3.46,271.52,.08,1.1,1.87,0xf0f4e8)
      b.patch(23,1,(u,v)=>pc(x-.35*side,271.52,3.01+v*.061,.31,u*turn),0xe15735,'stone',true)
      for(let i=0;i<10;i++){
        const a=turn*i/10
        b.rod(pc(x-.35*side,271.52,3.01,.31,a),pc(x-.35*side,271.52,2.54,.156,a),.013,0xd5dfd0,'stone',4)
      }
    }
    for(let i=0;i<3;i++)fence(b,court[i],court[i+1],3.55,true)
    fence(b,court[3],[175.94,273.17],3.55,true);fence(b,[175.87,270.05],court[0],3.55,true)
  })
}
