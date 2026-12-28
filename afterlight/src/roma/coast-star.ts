import {themedCarts} from './coast-carts.ts'
import type {CoastKit,Forms,XYZ} from './coast-kit.ts'
import {turn} from './coast-kit.ts'
import {seat,shade,rampart,starRibbon} from './coast-park.ts'

const orange=0xf29e22,white=0xfbf3da,ink=0x263238,navy=0x1c6264

function tram(b:Forms){
  const x=117,z=252.61
  const rail=(r:number,y:number,c:number)=>{
    for(const d of [-1,1]){
      b.rod([x-1.72,y,z+d*r],[x+1.72,y,z+d*r],.033,c,'stone')
      const arc:XYZ[]=Array.from({length:17},(_,j)=>[x+d*(1.72+r*Math.sin(j*Math.PI/16)),y,z+r*Math.cos(j*Math.PI/16)])
      b.line(arc,.033,c,'stone',5)
    }
  }
  // Steam-bent corner surrounds, inset teak cab windows and the street-side serving hatch.
  for(const d of [-1,1]){
    const curve=(a:number,r:number,y:number):XYZ=>[x+d*(1.72+r*Math.sin(a*Math.PI)),y,z+r*Math.cos(a*Math.PI)]
    b.patch(24,2,(u,v)=>curve(u,1.03,.34+v*.94),orange)
    b.patch(24,2,(u,v)=>curve(u,1.02,1.24+v*1.29),white)
    b.patch(24,3,(u,v)=>curve(u,1.108-.21*v*v,2.48+v*.31),0x5d6467)
    b.patch(24,3,(u,v)=>curve(u,.933*(1-.99*v),2.78+v*.083),0x4a5557)
    for(let i=0;i<4;i++){
      const t=i*.25+.018
      b.patch(8,3,(u,v)=>curve(t+.212*u,1.033,1.32+v*(.997+.065*Math.sin(u*Math.PI))),0x20383d,'glass')
      b.patch(9,1,(u,v)=>curve(t+.212*u,1.044,2.312+.065*Math.sin(u*Math.PI)+v*.049),0x784e32)
      b.patch(8,1,(u,v)=>curve(t+.212*u,1.04,1.842+v*.037),0x79553f)
    }
    b.box(x,.81,z+1.001*d,3.45,.96,.049,orange)
    b.box(x,1.87,z+d,3.45,1.29,.051,white)
    b.box(x,2.58,z+d*1.031,3.46,.22,.142,0x62696b)
    for(let j=0;j<4;j++){
      b.box(x-1.275+j*.85,1.846,z+d*1.043,.729,1.013,.077,0x55382b)
      b.box(x-1.275+j*.85,1.82,z+d*1.086,.653,.927,.036,0x273f43,'glass')
      b.box(x-1.275+j*.85,1.98,z+d*1.119,.681,.053,.034,0x75492e)
    }
    for(const dx of [-1.59,1.59]){
      b.rod([x+dx,.28,z+d*.621],[x+dx,.28,z+d*.939],.273,ink,'stone',14)
      b.rod([x+dx,.28,z+d*.929],[x+dx,.28,z+d*.97],.202,0x52514e,'stone',14)
      b.oval(x+dx,.28,z+d*.976,.118,.117,.026,0x383738,'stone',10,5)
    }
    b.box(x,1.254,z+d*1.12,2.97,.096,.29,0x9b6c40)
    b.box(x,.844,z+d*1.051,1.27,.418,.073,0x41514e)
    b.oval(x+d*2.755,.875,z,.093,.168,.168,0x9a6b35,'stone',12,6)
    b.oval(x+d*2.813,.875,z,.069,.132,.132,0xffdf9f,'lamp',12,6)
    b.box(x+1.01*d,1.11,z+d*1.11,.615,1.55,.074,0x724932)
    b.box(x+1.01*d,1.47,z+d*1.16,.487,.739,.064,0x253336,'glass')
    b.box(x+1.01*d,.361,z+d*1.18,.76,.089,.219,0x524437)
    for(let i=0;i<4;i++)b.box(x+d*(.81+i*.143),.771,z+d*1.16,.104,.46,.04,orange)
  }
  b.box(x,.297,z,4.44,.163,1.98,0x643631)
  b.box(x,2.773,z,3.5,.17,1.98,0x666e72)
  for(const [y,c,r] of [[.27,0x82382c,1.063],[.35,0x783c2e,1.091],[.52,0xc6801c,1.045],[1.258,0x8e6834,1.052],[2.47,0x30383b,1.096]])rail(r,y,c)
  b.box(x,2.939,z,1.25,.239,.8,0x414640)
  b.box(x,3.112,z-.346,1.43,.399,.28,ink)
  b.rod([x-.19,3.04,z],[x+1.59,4.13,z],.035,0x51372d,'stone')
  b.rod([x+1.59,4.13,z-.35],[x+1.59,4.13,z+.35],.041,0x4c3b31,'stone')
  b.solid(x,z,5.56,2.19,3.07)
  b.box(132.18,.521,254.51,6.48,1.03,.57,0xbeb9aa)
  b.solid(132.18,254.51,6.48,.57,1.04)
}
function market(b:Forms){
  starRibbon(b)
  b.box(218.89,-.054,372.19,20.67,.125,159.41,0xb7b0a4)
  b.box(222.19,.011,347,10.62,.029,77.97,0x83a265)
  rampart(b,[210.71,291.13],[211.18,451.14])
  b.box(211.04,.086,371.14,.76,.177,160.02,0x807f74)
  for(let i=0;i<13;i++){
    const z=311+i*11.13
    if(i===4)continue
    if(i%2)seat(b,215.9,z+2.53)
    b.rod([212.48,.016,z],[212.48,4.69,z],.079,0x645e52,'stone',8,.043)
    b.oval(212.48,4.58,z,.218,.22,.22,0xffd69b,'lamp',9,5)
    b.solid(212.48,z,.22,.22,4.68)
  }
  themedCarts(b)
  // Keep the southern concession as an estimated generic stall, not a third documented theme.
  {
    const x=223.7,z=398,paint=0x326579
    b.box(x,1.29,z,2.88,2.45,5.67,paint)
    b.rod([x,2.53,z-2.84],[x,2.53,z+2.84],1.43,white,'stone',18)
    for(const d of [-1,1]){
      b.box(x+d*1.46,1.85,z,.11,1.33,4.47,ink)
      b.box(x+d*1.69,1.15,z,.68,.108,4.81,0xc09768)
      b.box(x+d*1.75,2.56,z,.94,.13,5.05,white)
      for(let j=0;j<6;j++)b.box(x+d*1.78,2.46,z-2.31+j*.86,.84,.18,.43,paint)
      for(const line of [-1,1]){
        b.oval(x+d*1.32,.388,z+line*1.59,.306,.401,.402,ink,'stone',12,7)
        b.oval(x+d*1.59,.382,z+line*1.59,.061,.199,.199,0xa7aaa4,'stone',10,5)
      }
      for(let i=0;i<13;i++)b.box(x+d*1.461,.766,z-2.16+i*.358,.093,.434,.061,0xffcb83)
      for(let i=0;i<9;i++){
        const tint=[0xffb968,0xdd6e3d,0x668973][i%3]
        b.rod([x+d*1.663,1.214,z-1.79+i*.36],[x+d*1.663,1.501,z-1.79+i*.36],.086,tint,'stone',7,.099)
      }
      b.box(x+d*1.56,1.95,z+1.64,.063,.82,.69,0x524030)
      for(let j=0;j<4;j++)b.box(x+d*1.60,1.71+j*.139,z+1.64,.029,.039,.5-j*.056,0xe2d4a5)
      b.oval(x,2.47,z+d*2.84,1.421,1.48,.067,paint,'stone',16,9)
      for(let j=0;j<8;j++)b.oval(x+d*1.94,2.32,z-2.12+j*.611,.053,.071,.053,0xfece99,'lamp',6,4)
    }
    b.solid(x,z,3.6,5.68,3.25)
  }
  for(const z of [337,347,369,381,415,429]){
    shade(b,[[219.14,z+1.6],[224.24,z-3.79],[227.11,z+2.14]],3.85)
    for(const x of [220,225.95]){
      b.rod([x,.036,z],[x,.708,z],.075,ink,'stone')
      b.disc(x,z,.748,.65,white,'stone',15)
      b.rod([x,.684,z],[x,.748,z],.651,white,'stone',15)
      b.solid(x,z,1.02,2.68,.76)
      for(const s of [-1,1]){
        b.rod([x,.023,z+s*1.03],[x,.46,z+s*1.03],.27,s>0?orange:navy,'stone',9,.311)
        b.disc(x,z+s*1.03,.464,.31,s>0?orange:navy,'stone',9)
        // Adjacent stool gaps are smaller than a capsule; use one dining-set footprint.
      }
    }
  }
  // Original constellation installation on the lawn with open space in front.
  const sx=222.9,sz=358.67
  b.disc(sx,sz,.075,4.76,0xd0ba91,'stone',36)
  for(let i=0;i<3;i++){
    const line:XYZ[]=Array.from({length:39},(_,j)=>{
      const a=j*turn/38,dx=3.06*Math.cos(a)
      return [sx+dx*Math.cos(i*.76),3.10+Math.sin(a)*2.92,sz+dx*Math.sin(i*.76)]
    })
    b.line(line,.069,i===1?0x78c2cb:0xc48139,'stone',7)
    for(let j=0;j<5;j++)b.oval(...line[j*7+2],.099,.10,.099,white,'lamp',6,4)
  }
  b.solid(sx,sz,1.27,1.39,4.71)
  b.box(223.7,1.24,302.76,4.67,2.44,.39,navy)
  b.solid(223.7,302.76,4.67,.39,2.47)
}
function arena(b:Forms){
  b.box(47.02,.022,271.71,32.31,.031,17.63,0x96928a)
  for(const s of [-1,1]){
    for(let j=0;j<18;j++)b.box(31.74+j*1.793,.18,271.71+8.73*s,1.80,.31,.25,j%2?ink:orange)
    for(let j=0;j<9;j++)b.box(47.02+16.09*s,.18,263.88+j*1.95,.27,.31,1.96,j%2?ink:orange)
    b.solid(47.02,271.71+8.73*s,32.24,.25,.32)
    b.solid(47.02+16.09*s,271.71,.25,17.7,.32)
  }
  for(const [x,z,c] of [[39.12,269.7,0xa764bd],[47.34,274.32,0xfdc738],[52.19,267.76,0x5f9dd7],[57.32,274.61,0xbb4d41]]){
    b.rod([x,.16,z],[x,.33,z],.813,ink,'stone',14)
    b.oval(x,.43,z,.751,.26,.751,c,'stone',13,7)
    b.oval(x-.41,.81,z,.293,.49,.545,c,'stone',11,7)
    b.oval(x,.632,z,.342,.026,.386,ink,'stone',10,6)
    b.oval(x-.328,.967,z,.168,.274,.401,0x27343c,'stone',10,6)
    b.oval(x-.281,.794,z,.218,.152,.356,0x3d4546,'stone',10,6)
    b.rod([x+.259,.54,z],[x+.269,.819,z],.036,0x515458,'stone',6)
    b.rod([x+.265,.824,z-.176],[x+.265,.824,z+.176],.039,ink,'stone',6)
    for(const s of [-1,1]){
      b.oval(x+.62,.536,z+s*.254,.096,.073,.085,0xf9f6df,'stone',8,5)
      b.oval(x-.55,.619,z+s*.423,.074,.051,.133,0xffefd9,'stone',8,5)
    }
    b.solid(x,z,1.47,1.47,1.12)
  }
  for(let i=0;i<3;i++){
    const x=35+i*11.43
    b.box(x,3.08,260.16,9.86,.19,3.29,0x423b35)
    for(const s of [-1,1]){
      b.box(x+s*4.72,1.51,260.18,.18,3.08,.19,slateColour)
      b.solid(x+s*4.72,260.18,.18,.19,3.1)
      seat(b,x+s*2.23,260.05,3.77)
    }
  }
}
const slateColour=0x4b524d
export function star(k:CoastKit){
  k.zone('star',222,372,172,market)
  k.zone('tram',117,253,105,tram)
  k.zone('bumper',47,271,130,arena)
  // One atlas, one draw. Include each range only when its physical frame is present.
  k.zone('direction-boards',173,314,260,b=>{
    b.proxy('tram',()=>{
      const x=117,z=252.61
      for(const d of [-1,1])b.sign(x,.844,z+d*1.10,1.22,.397,3,d)
      b.sign(x,3.126,z-.501,1.33,.33,3)
      b.sign(132.18,.59,254.20,5.92,.804,0)
    },'board')
    b.proxy('star',()=>b.sign(223.7,1.44,302.53,4.38,.883,1),'board')
  })
}
