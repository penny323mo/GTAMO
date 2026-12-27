import {at,rnd,tone} from './west-kit.ts'
import type {Row} from './roma-west-garden.ts'
import {imprint} from './roma-west-ink.ts'
import {gold} from './roma-west-type.ts'
import {foodCounter,brassLobby} from './roma-west-market.ts'

const slat=0x65675f,steel=0x797c77

function vent({f,b,trim}:Row,a:number,y:number,w:number,h:number,z:number){
  b.panel(f,a,y,z,w,h,.093,0x272d30,'reveal')
  const n=Math.max(4,Math.floor(h/.092))
  for(let i=0;i<n;i++)trim.face(f,a-w/2,a+w/2,y-h/2+(i+.1)*h/n,y-h/2+(i+.69)*h/n,z+.057,steel)
  for(const sign of [-1,1])trim.trim(f,a+sign*w*.5,y,z+.104,.057,h+.081,.12,slat)
}

function machineDoor(s:Row,a:number,z:number,w:number){
  const {f,b,metal}=s
  for(const side of [-1,1]){
    const x=a+side*w*.25
    b.panel(f,x,1.418,z,w*.5-.025,2.478,.088,0x868b7f,'alloy')
    for(const y of [.647,2.246])vent(s,x,y,w*.402,.56,z+.051)
    metal.trim(f,a+side*.107,1.267,z+.199,.044,.336,.103,0x333838)
  }
  metal.trim(f,a,2.687,z+.161,w+.17,.069,.301,0x4d504e)
}

function hood({b,f,metal}:Row,x:number,w:number){
  const p=(i:number,side:number)=>at(f,x+w*.5*side,3.206+.456*Math.sin(i*Math.PI/18),.231+.697*Math.cos(i*Math.PI/18))
  for(let i=0;i<9;i++){
    const a=p(i,-1),q=p(i,1),u=p(i+1,1),v=p(i+1,-1)
    metal.quad(a,q,u,v,i%3===0?0xa3a29d:0xb8b9b5)
    metal.quad(v,u,q,a,0x606469)
  }
  for(const side of [-1,1])b.beam(at(f,x+side*w*.457,2.72,.142),at(f,x+side*w*.457,3.19,.872),.039,0x515557)
}

function driveway(s:Row,x:number,pink:boolean){
  const {f,b,metal,trim,atX}=s
  const a=atX(x),w=pink?4.978:4.724
  // Dark ramp inside a full-depth recess. Only the private entrance is shown,
  // so a physical striped barrier marks the existing collision plane.
  b.panel(f,a,1.972,-4.76,w,3.97,.13,0x151818,'reveal')
  b.panel(f,a,3.74,-2.302,w,.367,4.896,0x5c5956)
  b.panel(f,a,4.161,.073,w+.57,.849,.464,pink?0xd4c2b7:0x7c7d7c)
  b.panel(f,a,.032,-2.176,w,.096,4.945,0x605f5d)
  for(const side of [-1,1]){
    b.panel(f,a+side*w*.5,1.95,-2.19,.211,3.904,4.845,0x757672)
    b.panel(f,a+side*(w*.5+.087),2.22,.068,.359,4.47,.364,pink?0xcebbb0:0x8d8984)
    trim.trim(f,a+side*(w*.5-.164),1.49,.138,.089,2.607,.258,0x42494d)
    if(!pink){
      b.panel(f,a+side*(w*.5-.44),1.694,.06,.76,3.085,.146,0x858883,'alloy')
      vent(s,a+side*(w*.5-.44),1.66,.693,2.943,.158)
    }
  }
  b.panel(f,a,3.437,-2.88,w*.406,.058,.337,0xe2dfc1,'lit')
  b.panel(f,a-w*.297,.735,-.045,.287,1.492,.451,0xbf9240,'alloy')
  b.panel(f,a,.944,.088,w*.806,.139,.16,0xc5c6b8,'alloy')
  for(let j=-3;j<=3;j++)metal.face(f,a+j*.53-.096,a+j*.53+.113,.88,1.009,.177,0xab3527)
  imprint(s,a,4.16,.305,2.415,.586,{zh:'停車場',pt:'PARQUE',ink:'#42322b'})
  if(!pink)hood(s,a,w+.36)
  else if(x> -80)vent(s,a,6.92,w,.852,.31)
}

function hall(s:Row,pink:boolean){
  const {f,b,d,atX,trim,metal,tile}=s
  const a=atX(pink?-79.60:-77.15),span=pink?14.67:9.31
  const pillar=pink?.498:.41,stone=pink?0x63413c:0x7b4036
  const high=pink?4.55:4.305
  b.panel(f,a,.129,-1.349,span,.253,3.403,0x8d8277)
  b.panel(f,a,high,-1.314,span,.342,3.22,0xaea28f)
  b.panel(f,a,2.25,-4.428,span,4.51,.119,0x514a44,'reveal')
  // Sloped threshold trim, tile joints, and a recessed reinforced slab.
  tile.trim(f,a,.186,.359,span,.159,3.147,0x978a7d)
  tile.trim(f,a,high-.333,-.485,span-.615,.318,1.108,0x9a8b7a)
  for(let i=1;i<34;i++){
    const u=a+(i/34-.5)*span
    trim.face(f,u-.008,u+.008,.068,.264,.364,0x544e49)
  }
  for(const offset of [-1,0,1]){
    const x=a+offset*(span-pillar)/2
    b.panel(f,x,high*.5,.105,pillar,high,.539,stone)
    for(let i=1;i<7;i++)trim.face(f,x-pillar*.48,x+pillar*.48,.64*i,.64*i+.012,.381,0x827169)
  }
  for(const side of [-1,1]){
    const x=a+side*span*.279
    const wall=a+side*(span-.23)*.5
    b.panel(f,wall,2.183,-2.227,.212,4.37,4.469,0x77736e)
    tile.trim(f,wall,2.146,.047,.23,4.177,4.41,0x797570)
    for(let j=0;j<14;j++){
      const u=a+side*span*(.09+j*.026)
      trim.face(f,u,u+.029+2*rnd(j)*.056,high-.463,high-.309,-.478,tone(0x8e8273,.85+.3*rnd(21*j)))
    }
    // Paired metal gates, vertical hinge stiles and a flight behind each gate.
    const width=pink?span*.472:2.22,z=pink?-.225:-1.628
    const hinge=pink?a+side*span*.246:x
    for(let i=0;i<=4;i++)metal.trim(f,hinge+width*(i*.25-.5),1.346,z,.042,2.229,.066,steel)
    for(const h of [.266,1.274,2.442])metal.trim(f,hinge,h,z,width,.053,.069,steel)
    for(let i=0;i<27;i++){
      const u=hinge+width*(i/27-.5)
      trim.face(f,u-.009,u+.009,.267,2.43,z-.019,0x656662)
    }
    const stairWidth=pink?2.88:1.947,step=z-.307
    for(let i=0;i<12;i++){
      const h=.185*i+.184
      d.panel(f,x,.224+h*.5,step-i*.202,stairWidth,h,.204,0x4f4c4a)
      trim.face(f,x-stairWidth*.5,x+stairWidth*.5,.224+h-.031,.224+h,step+.109-i*.202,0xa89d8a)
    }
    for(const k of [-1,1]){
      const u=x+stairWidth*.454*k
      b.beam(at(f,u,1.3,step+.121),at(f,u,3.368,step-2.189),.056,steel)
      for(const j of [0,5,10])d.panel(f,u,.858+.184*j,step-j*.202,.039,.931,.042,steel,'alloy')
    }
  }
  if(!pink){
    b.panel(f,a,2.23,-3.068,3.317,4.442,2.738,0x6a6560)
    b.panel(f,a,2.22,-1.693,3.29,4.386,.176,0xa39c91)
    tile.face(f,a-1.632,a+1.632,.275,4.105,-1.595,0xaaa79d)
    machineDoor(s,a-.314,-1.551,1.76)
    vent(s,a+1.079,1.239,.836,1.204,-1.538)
    vent(s,a+1.164,2.697,.39,.246,-1.538)
  }
  const top=pink?8.969:5.397
  b.panel(f,a,(top+high)/2,.126,span,top-high+.127,.489,stone)
  const n=pink?11:7,width=span/n
  for(let i=0;i<n;i++){
    const x=a-span*.5+i*width
    metal.face(f,x+.012,x+width-.012,high+.056,top,.383,tone(stone,.77+rnd(i*29)*.35))
    for(let j=0;j<3;j++){
      const u=x+.035+rnd(j+127*i)*width*.83,t=rnd(73*i+933*j)
      trim.face(f,u,u+.009+t*.024,top-.097-t*.615,top-.04,.389,0x735953)
    }
  }
  if(pink)imprint(s,a,6.965,.389,5.879,1.171,{zh:'東南亞花園',pt:'TONG NAM AH JARDIM',ink:gold,style:'formal'})
  else imprint(s,a,4.868,.389,4.578,.786,{zh:'建興龍廣場',pt:'PRAÇA KIN HENG LONG',ink:gold,style:'formal'})
  if(pink){
    for(const y of [5.50,6.58,7.68,8.762])trim.face(f,a-span*.5,a+span*.5,y,y+.021,.409,0x403635)
    // Mounting rail on the stone panel. No commercial artwork or logo.
    metal.trim(f,a,6.274,.446,span*.418,.044,.124,0x927458)
  }
}

export function serviceFront(s:Row,pink:boolean){
  const {f,b,atX,metal,trim,tile}=s
  const mid=f.l/2,pale=pink?0xd0b6aa:0xa7a6a2
  b.panel(f,mid,7.058,.017,f.l,4.984,.156,pale)
  tile.face(f,0,f.l,4.59,9.419,.108,pale)
  for(let i=0;i<7;i++){
    const x=mid+(i-3)*f.l/7
    tile.trim(f,x,10.044,-2.171,f.l/7-.074,.721,1.036,0x64645b)
    for(let j=0;j<6;j++){
      const t=17*i+19*j,u=x+f.l/7*(j/6-.43),h=.21+.53*rnd(t)
      tile.trim(f,u,10.23+h*.5,-1.879,.47+.2*rnd(t+13),h,.384,tone(0x46543e,.711+rnd(t+51)*.417))
    }
  }
  b.panel(f,mid,9.432,.16,f.l,.368,.515,pink?0xa88880:0x878883)
  b.panel(f,mid,9.617,-1.647,f.l,.094,3.734,0x6d705c)
  // Vertical drainage and rain staining across the service level.
  for(let k=0;k<26;k++){
    const a=(k+.23)*f.l/26
    trim.face(f,a,a+.031,7.412+1.3*rnd(k+17),9.223,.115,tone(pale,.73+.194*rnd(k)))
  }
  for(const x of (pink?[-69.6,-89.6]:[-69.9,-84.4]))driveway(s,x,pink)
  hall(s,pink)
  if(pink){
    const x=atX(-94)
    b.panel(f,x,2.233,.028,3.74,4.491,.227,pale)
    machineDoor(s,x-.832,.152,1.299);machineDoor(s,x+.79,.152,1.134)
    const p=atX(-91.362)
    b.panel(f,p,6.912,.127,8.847,3.562,.257,0x655f58,'window')
    vent(s,p-2.621,6.948,2.32,3.04,.368)
    for(const k of [-1,1]){
      const u=p+1.826*k+.997
      metal.trim(f,u,7.066,.477,1.593,1.881,.246,0xb0a34c)
      imprint(s,u,7.066,.477,.932,1.704,{zh:k<0?'維修':'工程',ink:'#322a24',style:'vertical'})
    }
    for(let j=0;j<=8;j++)metal.trim(f,p-4.158+j*1.053,6.858,.452,.065,3.588,.246,slat)
  }else{
    vent(s,atX(-70.8),7.36,4.926,2.335,.326)
    for(let j=0;j<3;j++){
      const x=atX(-71.63-j*2.36)
      b.panel(f,x,8.295,.214,1.022,.955,.205,0x3c4e4e,'window')
      for(const k of [-1,0,1])metal.trim(f,x+k*.44,8.296,.383,.041,1.039,.107,0x717771)
    }
    vent(s,atX(-84.41),4.873,4.728,.711,.294)
    vent(s,atX(-84.35),8.089,4.611,1.464,.191)
    brassLobby(s,atX(-89.411),4.312)
    foodCounter(s,atX(-93.716),4.298)
    const x=atX(-98.447)
    b.panel(f,x,2.305,.033,5.202,4.652,.223,0x78736a)
    vent(s,x,1.827,4.57,3.156,.26)
    b.panel(f,x,4.274,.263,5.177,1.32,.432,0xbaa23b)
    imprint(s,x,4.288,.479,4.912,.981,{zh:'暖陽冷氣工程',pt:'AR CONDICIONADO SOL',ink:'#522e24'})
    for(const sign of [-1,1])b.panel(f,x+2.393*sign,1.936,.335,.255,3.664,.224,sign===1?0x3d6592:0x684047)
  }
}
