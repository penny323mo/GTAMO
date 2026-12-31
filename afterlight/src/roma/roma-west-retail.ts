import {room} from './west-panes.ts'
import type {RoomKind} from './shop-rooms.ts'
import {at,rnd,tone} from './west-kit.ts'
import {fascia} from './roma-west-fascia.ts'
import {thresholds} from './roma-west-thresholds.ts'
import type {Front} from './roma-west-corners.ts'

// The dark glazed pair and the lavender fascia wrap around their respective
// corners. Other widths are a visual fit to the observed bays, not lot lines.
const retail=[0x883f3d,0x435465,0x946c44,0x647673,0x645655,0x802f2a,0x516257]
function canopy(s:Front,a:number,width:number,fabric:number){
  const {b,f,metal,fine}=s
  const x=a-width/2,z=a+width/2
  const strip=(l:number,r:number,colour:number)=>{
    const p=at(f,l,3.70,1.24),q=at(f,r,3.70,1.24),u=at(f,r,4.15,.22),v=at(f,l,4.15,.22)
    metal.quad(p,q,u,v,colour)
    metal.quad(v,u,q,p,tone(colour,.59))
    metal.face(f,l,r,3.54,3.71,1.24,tone(colour,.78))
  }
  strip(x,z,fabric)
  for(const p of [x+.14,z-.14]){
    b.beam(at(f,p,3.64,1.21),at(f,p,3.09,.23),.041,0x858581)
    b.beam(at(f,p,3.64,1.21),at(f,p,4.11,.23),.056,0x4e5258)
  }
  fine.trim(f,a,3.55,1.26,width+.03,.035,.09,0xd4d3c8)
}

function roundel({f,metal}:Front,a:number,y:number,r:number,d:number,colour:number){
  const p=(i:number)=>at(f,a+Math.cos(i*Math.PI/10)*r,y+Math.sin(i*Math.PI/10)*r,d)
  for(let i=0;i<20;i+=2)metal.quad(p(i),p(i+1),p(i+2),at(f,a,y,d),colour)
}

function entryArch(s:Front,a:number,w:number){
  const {f,b,metal,wall}=s
  const r=w*.431,y=2.58
  const x=(i:number,k:number)=>a+Math.cos(i*Math.PI/14)*k
  const p=(i:number,k:number,d:number)=>at(f,x(i,k),y+Math.sin(i*Math.PI/14)*k,d)
  // A single arched door surround visible beside the two dark windows at 08:50.
  for(let i=0;i<14;i++){
    const q=p(i,r,.526),v=p(i+1,r,.526),u=p(i,r+.107,.526),j=p(i+1,r+.107,.526)
    metal.quad(q,u,j,v,0x765439)
    metal.quad(q,v,p(i+1,r,.211),p(i,r,.211),0x4e3428)
    wall.quad(u,at(f,x(i,r+.107),4.441,.52),at(f,x(i+1,r+.107),4.441,.52),j,0xd0c4b5)
  }
  for(const sign of [-1,1]){
    b.panel(f,a+sign*(r+.05),y/2,.41,.104,y,.213,0x74573c,'alloy')
    b.panel(f,a+sign*r*.47,2.6,.288,.058,1.275,.031,0xb69262,'alloy')
  }
  wall.trim(f,a,6.83,.522,w,4.79,.459,0xc9beb3)
  b.panel(f,a,8.26,.555,w*.72,.838,.106,0x3f464b,'window')
  for(const k of [-.29,0,.29])metal.trim(f,a+w*k,8.26,.651,.056,.842,.092,0x9b9d96)
  roundel(s,a,6.517,.526,.611,0x8b674a)
  roundel(s,a,6.517,.391,.632,0xbdb0a0)
  metal.trim(f,a,5.65,.68,w*.54,.092,.149,0x4f4643)
  b.panel(f,a,2.872,.299,r*1.78,.07,.076,0xd4a457,'lit')
}

/** What the name over the door promises. The dark bar and the arch keep their own rooms. */
function goods(pink:boolean,avenue:boolean,i:number):RoomKind|undefined{
  if(!pink&&i<2)return i?'bank':'estate'
  if(avenue)return pink?([,,,'hardware','studio','music','tailor'] as const)[i]:([,,,'photo','books','studio'] as const)[i]
  return pink?([,,'flowers','cafe','optician','tea','studio','books'] as const)[i]:([,,,'photo','cafe','hardware'] as const)[i]
}

function shop(s:Front,a:number,w:number,i:number){
  if(thresholds(s,a,w,i))return
  fascia(s,a,w,i)
  const {b,f,pink,avenue,wall,metal,fine}=s
  const dark=pink&&i<2,lavender=!pink&&i<2
  const cold=lavender||i===3,closed=!pink&&i===2&&!avenue
  const half=w*.5,left=a-half,right=a+half
  const cornice=dark?4.24:3.48
  // Recess under the reinforced slab. Two glass planes with a lateral return,
  // a door in a separate plane, flanking display cases and a recessed ceiling.
  b.panel(f,a,2.31,-1.07,w,4.62,.14,dark?0x1d1923:cold?0x264553:0x47322a,'reveal')
  b.panel(f,a,1.54,-.78,w*.83,2.51,.096,dark?0x352732:cold?0x4b767f:0x764f38,'reveal')
  b.panel(f,a,.82,-.52,w*.76,1.04,.47,dark?0x241e27:cold?0x418180:0x786756)
  for(let j=0;j<(dark?0:lavender?1:2+i%2);j++){
    const y=1.23+j*.49
    fine.trim(f,a,y,-.46,w*.76,.04,.28,0xbaa980)
    for(let k=0;k<5;k++){
      if((k+i+2*j)%4===1)continue
      const h=.105+rnd(k+71*i+293*j)*.24
      fine.face(f,a+(k-2.36)*w*.132,a+(k-1.66)*w*.132,y,y+h,-.49,[0x877661,0x535f62,0x998268,0x978e80][(i+j+k)%4])
    }
  }
  b.panel(f,a,cornice-.41,-.32,w*.72,.064,.29,cold?0xb4d9df:0xf6ca93,'lit')
  if(dark){
    // Two warm pendants over a long, low bench instead of another shop shelf.
    for(const k of [-.26,.26]){
      fine.trim(f,a+w*k,3.17,-.515,.02,1.22,.02,0x6f6256)
      b.panel(f,a+w*k,2.53,-.56,.27,.169,.177,0xcd8f5f,'lit')
    }
    b.panel(f,a,1.43,-.65,w*.81,.127,.289,0x755247)
  }
  const frame=dark?0x343138:lavender?0x909da2:0x56504b
  for(const j of [-1,1]){
    const x=a+j*half
    b.panel(f,x,2.22,-.42,.12,4.46,1.38,frame,'alloy')
    fine.trim(f,x,2.02,.273,.16,3.96,.084,0xa39e98)
  }
  b.panel(f,a,.122,.095,w,.244,.55,0x595450)
  if(closed){
    b.panel(f,a,1.82,.14,w,3.34,.1,0x716b61,'alloy')
    for(let j=0;j<22;j++)fine.trim(f,a,.22+j*.146,.207,w,.028,.058,0x423e3b)
  }else{
    const pieces=w>3.5?4:3,pitch=w/pieces
    for(let k=0;k<pieces;k++){
      const x=left+(k+.5)*pitch,door=k===1
      const tint=dark?(k%2===0?0x23242a:0x222735):cold?(k===2?0x376878:0x234058):0x3d4b4b
      b.panel(f,x,(cornice+.15)/2,door?.036:.164,pitch-.033,cornice-.18,.036,tint,'shop')
      metal.trim(f,x-pitch*.5,1.77,.251,.054,3.18,.1,frame)
      if(door){
        fine.trim(f,x+pitch*.32,1.38,.273,.04,.66,.066,0xd9c297)
        for(const y of [1.09,1.66])fine.trim(f,x+pitch*.32,y,.268,.04,.035,.24,0xa59e92)
      }else if(lavender&&i===0&&k===pieces-1){
        metal.face(f,x-.42*pitch,x+.42*pitch,.32,2.91,.219,0x39798c)
        for(let n=0;n<3;n++)fine.face(f,x-.32*pitch,x+(.31-.082*n)*pitch,1.62+n*.19,1.66+n*.19,.237,0xbad2cf)
      }
    }
    const kind=goods(pink,avenue,i)
    if(kind)room(s,a,w-.08,.26,cornice-.05,.182,kind)
    metal.trim(f,a,2.96,.283,w,.097,.161,frame)
    if(dark)metal.trim(f,a,3.36,.32,w,.5,.29,0x1e1c25)
  }
  if(avenue&&pink&&i===2){
    entryArch(s,a,w)
  }else if(dark){
    wall.trim(f,a,4.30,.326,w+.12,.94,.46,0x383537)
    for(let j=0;j<8;j++)fine.face(f,left,right,3.87+.095*j,3.902+.095*j,.351,0x23252a)
    if(i===1||!avenue)canopy(s,a,w-.04,avenue?0xd7d4ce:0x284780)
    if(avenue){
      // A small round vermilion light behind the first glazing plane.
      roundel(s,a,2.43,.371,.102,0x7c3330)
      roundel(s,a,2.43,.302,.115,0x562728)
    }
  }else{
    const sign=lavender?0xaf9ab6:avenue&&pink&&i===3?0xd3a83d:retail[(i+2*Number(pink))%retail.length]
    const y=lavender?3.95:4.015
    b.panel(f,a,y,.346,w+.035,lavender?1.06:1.2,.398,sign)
    metal.trim(f,a,y+(lavender?.464:.565),.627,w+.04,.06,.346,lavender?0x776a8a:0x544943)
    const ink=lavender?0x4393a9:i%2?0xdec886:0xc0ccbf
    const h=lavender?.53:.29
    metal.face(f,left+.031,right-.031,y-h,y-h+.092,.555,ink)
    b.panel(f,a,3.40,.404,w-.24,.041,.32,cold?0xcbe2dc:0xffdb9a,'lit')
    if(!lavender&&(i%4===1||i===4))canopy(s,a,w,retail[(i+1)%7])
  }
}

function mezzanine(s:Front,a:number,w:number,i:number){
  const {b,f,pink,avenue,wall,metal,fine}=s
  const width=w-.047,lo=a-width*.5,hi=a+width*.5
  const base=pink?5.13:6.14,top=pink?8.72:8.99
  const core=pink?0x6e7176:0xa29886,fr=pink?0x393840:0x7a7f7a
  if(!pink){
    wall.trim(f,a,5.35,.35,w+.08,1.57,.42,0x9b9389)
    // Rain-darkened concrete breast beneath the industrial windows.
    for(let k=0;k<10;k++){
      const u=lo+.04+rnd(i*30+k*99)*(width-.17),t=.12+rnd(i*79+43*k)*.61
      wall.face(f,u,u+.013+.081*rnd(k*49+i),6.10-t,6.12,.364,tone(0x998f81,.77+.2*rnd(k)))
    }
    metal.trim(f,a,6.14,.421,w+.08,.098,.43,0x706963)
    metal.face(f,lo,hi,4.68,4.78,.362,0x7b736c)
  }
  if(avenue&&pink&&i===2)return
  if(avenue&&((!pink&&i===2)||(pink&&i===4))){
    const granite=pink?0x392e29:0x642e39
    for(const sign of [-1,1])wall.trim(f,a+sign*w*.462,4.83,.584,.286,8.98,.558,granite)
    wall.trim(f,a,8.75,.572,w,.901,.493,granite)
    b.panel(f,a,6.67,.143,w-.41,3.38,.21,pink?0x342c2c:0x1e272f,'window')
    if(pink){
      for(const sign of [-1,1]){
        b.beam(at(f,a+sign*w*.347,6.11,.416),at(f,a,7.67,.418),.128,0xc8a671)
      }
      roundel(s,a,6.49,.228,.472,0xb9915d)
    }else{
      for(let j=0;j<4;j++)metal.trim(f,a+(j-1.5)*w*.212,6.65,.352,.053,3.31,.148,0x879194)
      b.panel(f,a,4.56,.726,w+.364,1.55,.396,0x202327)
    }
    return
  }
  if(pink&&i===3||i===5&&!avenue){
    b.panel(f,a,6.97,.162,w,3.9,.16,0x3d4044,'reveal')
    for(let j=0;j<20;j++)metal.trim(f,a,5.17+.18*j,.374,width,.076,.194,0x686969)
    return
  }
  const n=pink?Math.max(3,Math.round(width/1.06)):Math.max(5,Math.round(width/.54))
  for(let j=0;j<n;j++){
    const dx=width/n,u=lo+dx*(j+.5),seed=n*i+j
    const glass=pink?[0x201f2c,0x2c2936,0x252535]:[0x27383d,0x2d393d,0x385051,0x475958]
    b.panel(f,u,(base+top)/2,.105,dx-.012,top-base,.082,glass[seed%glass.length],'window')
    metal.trim(f,u-dx*.5,(base+top)/2,.248,.055,top-base,.124,fr)
    if(pink){
      const offset=seed%4
      if(offset)metal.face(f,u-dx*.45,u+dx*.45,8.46-offset*.61,8.56-offset*.61,.168,offset===1?0x675d4f:0x46434a)
    }else if(seed%7===2)fine.face(f,u-dx*.44,u+dx*.44,base+.13,7.39,.156,0x88a19f)
  }
  for(const h of (pink?[5.17,6.37,7.54,8.69]:[6.24,7.50,8.54,8.94]))metal.trim(f,a,h,.289,width,.076,.183,fr)
  wall.trim(f,a,top+.257,.374,w+.11,.503,.397,core)
  if(avenue&&i===(pink?5:3)){
    // Projecting sign housings, without merchant marks.
    const offset=w*.39
    for(const y of [5.42,7.62])b.panel(f,a+offset,y,.58,.133,.122,.92,0x545659,'alloy')
    b.panel(f,a+offset,6.58,1.04,.24,2.84,.946,pink?0x64517e:0x474370,'alloy')
  }
}

export function shopfront(s:Front){
  const {b,f,pink,avenue,wall,metal,fine,along}=s
  const widths=avenue?(pink?[5.33,4.92,3.22,3.06,3.74,4.16,3.42]:[4.88,4.94,3.92,3.26,3.64,5]):pink?
    [5.38,5.19,4.17,4.06,3.69,4.72,5.83,3.27,4.66,4.79,5.68]:[5.02,4.67,4.31,4.99,4.17,4.45,5.92,4.36,3.89,5.45,6.17]
  const scale=f.l/widths.reduce((a,b)=>a+b,0),mid=f.l/2
  b.wall(f,mid,.105,f.l+.025,.65,13.55)
  const cast=pink?0x76777c:0x9d998f,band=pink?0xdfb8b1:0xd8cda6
  wall.trim(f,mid,6.99,.055,f.l,4.95,.19,cast)
  let x=0
  for(const [i,width] of widths.entries()){
    const length=width*scale,u=along(x+length*.5),w=length-.52
    shop(s,u,w,i);mezzanine(s,u,w,i)
    const a=along(x),size=i===0?.74:.55
    wall.trim(f,a,4.72,.41,size,9.42,.83,cast)
    wall.trim(f,a,.29,.446,size+.04,.58,.66,0x5d5953)
    for(let j=1;j<=12;j++){
      const p=j*.706
      fine.face(f,a-size*.496,a+size*.496,p,p+.019,.424,0x4f4d4a)
    }
    x+=length
  }
  wall.trim(f,along(f.l-.11),4.7,.41,.29,9.36,.74,cast)
  wall.trim(f,mid,9.39,.318,f.l+.53,.44,.434,pink?cast:0x827768)
  const rowCount=avenue?(pink?11:12):(pink?21:24),pitch=f.l/rowCount
  wall.trim(f,mid,11.44,.038,f.l+.07,4.14,.26,band)
  wall.trim(f,mid,9.96,.208,f.l+.34,.95,.28,band)
  for(let j=0;j<rowCount;j++){
    const a=along((j+.5)*pitch),w=pitch*(pink?.68:.65),blind=!pink&&j<2
    if(blind)wall.trim(f,a,11.51,.187,w,1.708,.083,0xbeb49d)
    else b.panel(f,a,11.51,.203,w,1.716,.069,pink?0x273138:0x324d44,'window')
    const trim=pink?0xb1aca4:0x51574d
    for(const side of [-1,1]){
      wall.trim(f,a+side*(w+pitch)/4,11.55,.349,(pitch-w)/2,2.23,.248,band)
      if(!blind)metal.trim(f,a+side*w*.43,11.53,.289,.05,1.66,.087,trim)
    }
    wall.trim(f,a,12.49,.346,w,.278,.24,band)
    wall.trim(f,a,10.56,.353,w,.219,.265,band)
    if(blind)continue
    metal.trim(f,a,11.54,.289,.051,1.67,.088,trim)
    metal.trim(f,a,11.98,.285,w,.056,.096,trim)
    metal.trim(f,a,10.679,.419,w+.089,.089,.226,0x938979)
  }
  wall.trim(f,along(0),11.5,.343,.681,2.24,.663,band)
  wall.trim(f,mid,13.03,.263,f.l+.44,.84,.236,pink?0xe5d2c4:band)
}
