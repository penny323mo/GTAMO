import type {Building,Point} from '../world/types.ts'
import {Face,type Assembly} from './hang-kei-kit.ts'
import {sample,tint} from './hang-kei-surfaces.ts'
const masonry=[0xe0ded1,0xdeddd4,0xe1dfd4,0xdedcd0]
const frames=[0x5a5b57,0x565c59,0x636768,0x888980,0x484c4a,0x807970,0x98958b]
const windows=[0x59615e,0x738c83,0x484f4c,0x446862,0x768d89,0x303b3b,0x586d6a,0x78908d,0x434b4b,0x363f40]
const compress=[0xc3c0ad,0xd4d1c4,0xc6c7bc,0xdddccf,0xd5d3bf,0xc9c4b2]
export const pick=(colors:number[],seed:number)=>colors[Math.floor(sample(seed)*colors.length)]
function boxAC(f:Face,u:number,y:number,d:number,k:number,range:number){
  const housing=pick(compress,k+8)
  const w=.65+sample(k+54)*.24,h=.42+sample(k+84)*.18
  const depth=.347+sample(k+12)*.082
  const line=d+depth
  f.part('paint',u,y,d+depth*.5,w,h,depth,housing,range)
  f.part('fan',u-.106,y,line+.007,h*.86,h*.86,.01,0xe3e0d7,range)
  f.part('metal',u,y-h*.53,d+depth*.44,w+.11,.036,depth+.13,0x62655d,range)
  const close=range?Math.min(29,range):32
  for(const s of [-1,1]){
    f.part('metal',u+s*w*.32,y-h*.59,d+.20,.037,.048,.49,0x767874,close)
    f.part('metal',u+s*w*.32,y-h*.76,d+.094,.027,.29,.035,0x726f63,close,0,-.74)
  }
  const t=u+w*.30
  f.part('paint',t,y,line+.009,.187,h*.81,.012,tint(housing,.76),close)
  f.part('paint',t,y+h*.22,line+.019,.125,.046,.018,k%2?0x618492:0x846059,close)
  for(let i=0;i<5;i++)f.part('metal',t,y-h*.30+i*.036,line+.019,.128,.011,.016,0x625e55,close)
  for(let j=0;j<3;j++)f.part('metal',u-w*.505,y-.13+j*.10,d+depth*.44,.015,.029,depth*.67,0x817e71,close)
  f.part('pipe',u+w*.53,y-.168,d+.148,.03,.365,.03,0xbbb8a6,close)
  if(y<13.5&&f.z> -15){
    // Folded steel tray and raised lip, visible from the pavement below.
    f.part('sash',u,y-h*.53+.019,d+depth*.94+.067,.065,w+.11,.019,0x8e9086,39,Math.PI*.5)
    for(const s of [-1,1])f.part('metal',u+s*(w*.5+.045),y-h*.53+.028,d+depth*.44,.018,.082,depth+.13,0x797e76,33)
  }
}
function conduit(f:Face,u:number,low:number,top:number,rank:number){
  const thickness=.077+.035*sample(rank)
  f.part('pipe',u,(low+top)*.5,.105,thickness,top-low,thickness,0xb4b1a3,68)
  f.part('pipe',u+.105,(low+top)*.5,.053,.025,top-low,.025,0x867a69,42)
  for(let k=low+.49;k<top-.32;k+=2.89){
    f.part('metal',u,k,.088,thickness+.035,.066,thickness+.093,0x868578,43)
    f.wash(u-.15,u+.134,k-.83,k-.028,.018,'minerals')
    if(sample(k*425|0)>.47)f.part('pipe',u-.168,k+.08,.111,.033,.385,.033,0xbdb4a5,37,1.29)
  }
  f.part('pipe',u,low-.12,.161,thickness,.293,thickness,0xaea799,41,0,-.45)
}

type Bay={lo:number;hi:number;type:number}
function bays(length:number,module:number,seed:number):Bay[]{
  const count=Math.max(1,Math.round((length-.1)/module))
  const order=[1.17,1.12,.82,.80,1.14,.91,1.08,1.13,.82]
  const typical=Array.from({length:count},(_,k)=>order[(k+seed)%order.length])
  const unit=(length-.24)/typical.reduce((a,b)=>a+b,0)
  let start=.12
  return typical.map((w,i)=>{
    const lo=start
    start+=w*unit
    return {lo,hi:start,type:(i+seed)%order.length}
  })
}

function aperture(f:Face,x:number,y:number,w:number,h:number,d:number,k:number,major:boolean,extract:boolean,front:boolean){
  const edge=pick(frames,k*3+21)
  const lit=sample(k+222)<.178
  const style=sample(k+35)
  const shade=pick(windows,k+645)
  const range=major?62:45
  const frame=.058+(major?.032:.009)
  const z=d-.11
  f.plane('trim',x-w*.5-.011,x+w*.5+.011,y-h*.5-.01,y+h*.5+.01,z-.004,tint(edge,.60))
  const divider=x+(style>.65?.112:style<.25?-.052:0)*w
  const glass=lit?'life':'pane'
  if(major&&front){
    // Independent upper fanlights pivot at the head. Keep the external guards clear.
    const transom=y+h*.18,base=y-h*.5+frame,head=y+h*.5-frame
    const cuts=[x-w*.5+frame,x-w*.268,divider,x+w*.272,x+w*.5-frame]
    const vent=style>.325&&style<.714?(k%2?1:2):-1
    for(let i=0;i<4;i++){
      const u=(cuts[i]+cuts[i+1])*.5,span=cuts[i+1]-cuts[i]
      const dye=tint(shade,.72+.45*sample(33*k+i))
      f.part(glass,u,(base+transom)*.5,z+.010,span,transom-base,.048,dye)
      const tilt=i===vent?.19+.14*sample(k+34):0
      const height=(head-transom)/Math.cos(tilt),lift=height*Math.sin(tilt)
      f.part(glass,u,(head+transom)*.5,z+.010+lift*.5,span,height,.048,tint(dye,i===vent?.68:1.07),0,0,-tilt)
      if(tilt){
        for(const side of [-1,1])f.part('sash',u+side*(span-.032)*.5,(head+transom)*.5,
          z+.041+lift*.5,.035,height,.046,edge,0,0,-tilt)
        f.part('sash',u,transom,z+.044+lift,.048,span,.054,edge,0,Math.PI*.5)
      }
    }
    f.part('sash',x,base+.012,z+.051,.032,w-2*frame,.046,tint(edge,.58),36,Math.PI*.5)
    f.part('sash',x,head-.009,z+.055,.026,w-2*frame,.063,tint(edge,.64),36,Math.PI*.5)
  }else f.part(glass,x,y,z+.010,w-2*frame,h-2*frame,.048,shade)
  f.part('sash',divider,y,z+.047,.043,h,.051,edge,front?0:63)
  f.part('sash',x,y+h*(major?.18:.227),z+.056,.043,w,.048,edge,front?0:67,Math.PI*.5)
  if(w>2.5||major){
    f.part('sash',x-w*.268,y,z+.048,.038,h,.044,edge,range)
    f.part('sash',x+w*.272,y,z+.048,.039,h,.043,edge,range)
  }
  if(major&&style<.24||!major&&style<.19){
    // Staggered fabric slats, caught at different heights inside separate homes.
    const gap=(w-.181)/12
    const left=x-w*.5+.09
    const drop=h*(.31+.46*sample(k+95))
    const count=style<.085?12:5+Math.floor(sample(k+127)*6)
    for(let j=0;j<count;j++){
      const h2=drop+.045*sample(k*53+j)
      const col=tint(k%2?0x959586:0x8b9589,.80+.25*sample(k*79+j))
      f.part('curtain',left+(j+.5)*gap,y+h*.5-.11-h2*.5,z+.039,gap*.91,h2,.012,col,major?42:34)
    }
  }
  if(!major&&style>.222&&style<.311){
    // Cool roller shades, not uniform panes of the same colour.
    const sh=h*(.29+sample(k)*.41)
    f.part('curtain',x,y+h*.5-sh*.5-.065,z+.041,w-.18,sh,.022,0x9b9b8b,48)
    f.part('metal',x,y+h*.5-sh-.065,z+.059,w-.16,.028,.027,0x77766b,48)
  }
  if((major&&style>.758)||(!major&&style>.814)){
    // Recessed inset sections have an extra horizontal guard and a different depth.
    const a=x-w*.5+.066,b=x+w*.5-.066
    for(const u of [a,b])f.part('metal',u,y,d+.046,.048,h-.09,.174,0x6b6e67,46)
    f.part('sash',x,y-.125*h,d+.099,.051,w-.087,.053,0x595d55,42,Math.PI/2)
    f.part('sash',x,y+.162*h,d+.102,.039,w-.087,.049,0x60635a,42,Math.PI/2)
    if(major){
      for(let i=0;i<8;i++)f.part('sash',a+(b-a)*(i+.5)/8,y,d+.088,.025,h-.107,.035,0x717167,37)
    }
  }
  if(!major&&style>.76){
    f.part('paint',x,y-h*.5-.037,d+.075,w+.18,.11,.31,0xa9a79b,front?0:52)
    f.part('metal',x,y-h*.5+.145,d+.20,w+.075,.029,.035,0x605e55,range)
    for(let j=0;j<7;j++)f.part('metal',x+w*(j-3)/7,y-h*.5+.045,d+.194,.018,.235,.025,0x71736a,29)
  }
  if(style>.89||major&&style<.30){
    const top=y+h*.5
    f.part('metal',x,top+.083,d+.197,w+.14,.064,.578,0x797b72,range,0,.105)
    for(const i of [-1,1])f.part('metal',x+i*w*.42,top+.195,d+.18,.029,.50,.026,0x575957,36,0,-1.08)
  }
  if(extract){
    const spot=x+(k%2===0?1:-1)*Math.min(.64,w*.264)
    const height=major?.14+sample(k+64)*.46:.08+sample(k+94)*.22
    boxAC(f,spot,y-h*.49+height,d+.044,k+93,major?0:front?75:39)
    if(major){
      const end=spot+(k%2?.48:-.48)
      const base=y-h*.49+height
      f.part('pipe',end,base+.204,d+.182,.031,.61,.031,0xb3ac98,39)
      f.part('pipe',end+(k%2?-.104:.104),base+.498,d+.182,.031,.233,.031,0xa9a493,37,Math.PI/2)
      f.part('metal',spot,base-.371,d+.249,.904,.051,.606,0x6d736c,42)
    }
    if(major&&w>2.83&&style>.34)boxAC(f,x-(spot-x),y-h*.48+.41,d+.043,k+122,52)
  }else if(major&&sample(k+49)<.41){
    const layers=14
    for(let j=0;j<layers;j++)f.part('metal',x,y-h*.46+h*.926*j/(layers-1),d+.022,w-.03,.041,.095,0x777b74,41,0,.38)
    for(const s of [-1,1])f.part('metal',x+s*w*.31,y,d+.071,.029,h,.056,edge,41)
  }
}

/** Irregular apartment bays, with a structurally repeated pattern between floors. */
function infill(f:Face,b:Bay[],low:number,hi:number,row:number,hue:number,seed:number,major:boolean,front:boolean){
  const rise=hi-low
  const depth=major?.075:0
  f.wall(0,.12,low,hi,depth,hue)
  f.wall(f.length-.12,f.length,low,hi,depth,hue)
  for(let i=0;i<b.length;i++){
    const {lo,hi:end,type}=b[i]
    const k=seed+i*61+row*113
    const width=end-lo
    const service=type===2||type===8
    const pct=major?.88:service?.619:type===0||type===5?.783:.712
    const w=width*pct
    const x=(lo+end)/2
    const z0=x-w*.5,z1=x+w*.5
    const lower=low+rise*(major?.218:service?.308:.253)
    const upper=hi-rise*(major?.185:service?.19:.158)
    const tinting=tint(hue,.962+sample(i*663+seed)*.061)
    f.wall(lo,end,low,lower,depth,tinting,[.95,.958,.772,.73])
    f.wall(lo,end,upper,hi,depth,tinting,[.96,1.,.967,.95])
    f.wall(lo,z0,lower,upper,depth,tinting,[.913,.775,.842,.972])
    f.wall(z1,end,lower,upper,depth,tinting,[.776,.968,.962,.83])
    f.reveal(z0,z1,lower,upper,depth,depth-.122,0xa29f91)
    const ac=sample(k+257)<(major?.73:front?.485:.29)
    if(major||front){
      const longest=Math.min(lower-low-.014,.25+.75*sample(k+733))
      if(ac||sample(k+90)<.37){
        const spot=x+(k%2===0?1:-1)*Math.min(.64,w*.264)
        const drip=ac?spot:x
        f.wash(drip-.603,drip+.536,lower-longest,lower-.027,depth+.009,'minerals')
      }
      f.wash(z0,z1,lower-.166,lower+.015,depth+.007,'shadow')
      if(major||sample(k+164)>.45)f.wash(z0,z1,lower,upper,depth-.027,'edge')
    }
    aperture(f,x,(lower+upper)/2,w,upper-lower,depth,k,major,ac,front)
    if(major||type===1||type===5){
      f.part('stone',x,lower-.029,depth+.011,w+.145,.064,.165,0xb2afa1,front?0:58)
      f.part('metal',x,lower+.003,depth+.101,w+.11,.029,.039,0x77766c,33)
    }
    if(row===0&&!major&&i%4===2)conduit(f,end-.006,low+.12,hi+(hi-low)*12.9,seed+i)
  }
}

function flatEnds(f:Face,lo:number,top:number,hue:number){
  f.wall(0,f.length,lo,top,0,hue,[.73,.80,1,.956])
  f.part('stone',f.length*.5,top-.094,.03,f.length,.17,.22,0xbcb9af)
}
export function edgeSet(owner:Assembly,building:Building){
  const p=building.points
  const area=p.reduce((sum,[x,z],i)=>{
    const q=p[(i+1)%p.length]
    return sum+x*q[1]-z*q[0]
  },0)
  const points=area<0?p:p.slice().reverse()
  return points.map((a,i)=>new Face(owner,a,points[(i+1)%points.length])).filter(f=>f.length>.01)
}
export function tower(owner:Assembly,b:Building,podium:number,index:number){
  const top=b.height??54.5
  const floors=Math.max(1,Math.round(b.levels??17)-3)
  const storey=(top-podium)/floors
  const tone=masonry[index]
  owner.sheet('tile').top(b.points,top,0xb3b1a7)
  for(const f of edgeSet(owner,b)){
    const mid=f.point(f.length*.5,0,0)
    const front=mid[2]>-14.1||mid[0]<9||mid[0]>131.3
    const ventilated=f.length>2.67
    if(!ventilated){flatEnds(f,podium,top,tone);continue}
    const modules=bays(f.length,front?3.02:3.54,index*4)
    const baseSeed=Math.abs(Math.floor(f.x*117+f.z*231))
    for(let n=0;n<floors;n++){
      const start=podium+n*storey
      infill(f,modules,start,start+storey,n,tone,baseSeed,false,front)
    }
    f.part('stone',f.length*.5,top-.129,.029,f.length,.21,.254,0xcac8bb)
    f.part('metal',f.length*.5,top-.253,.055,f.length,.027,.20,0x77766e)
    if(front){
      for(let j=0;j<modules.length;j+=3){
        const b=modules[j]
        f.part('stone',b.lo,podium+(top-podium)*.5,.035,.102,top-podium-.22,.12,0xcecbbf)
      }
    }
  }
}
export function plinth(f:Face,top:number,index:number,front:boolean){
  const hue=index%2===0?0xd6d4c8:0xdad7c9
  if(f.length<2.24){flatEnds(f,4.07,top,hue);return}
  const r=bays(f.length,front?3.65:4.10,index)
  const s=Math.abs(Math.round(f.x*764+f.z*31))
  infill(f,r,4.07,8.47,0,hue,s,true,front)
  infill(f,bays(f.length,front?3.09:3.88,index*2),8.47,top,1,0xdad7cb,s+18,true,front)
  f.part('stone',f.length*.5,4.11,.094,f.length,.184,.34,0xb5b4ab)
  f.wash(0,f.length,top-.50,top-.133,.092,'shadow')
  f.wash(0,f.length,4.12,4.405,.093,'minerals')
  f.part('stone',.041,4.07+(top-4.07)*.5,.04,.245,top-4.07,.23,0xc8c6b9)
  f.part('stone',f.length-.041,4.07+(top-4.07)*.5,.04,.245,top-4.07,.23,0xc8c6b9)
  f.part('metal',f.length*.5,4.033,.16,f.length,.044,.29,0x625f59)
  f.part('stone',f.length*.5,top-.117,.084,f.length,.255,.23,0xc1bfb3)
  for(let i=0;i<r.length;i++){
    if(i%3!==1)continue
    const u=r[i].hi-.073
    conduit(f,u,4.32,top-.145,i+s)
    f.part('paint',u-.015,4.27,.229,.14,.082,.25,0x736a5d,43)
  }
}
export function garageHead(f:Face,top:number){
  const w=f.length,hue=0xd9d8cd
  f.wall(0,w,4.07,top,0,hue)
  f.wash(0,w,top-.67,top-.12,.008,'shadow')
  f.wash(0,w,4.08,5.19,.009,'minerals')
  for(const sign of [-1,1]){
    const x=w/2+sign*(w/2-3.38),a=x-2.976,b=x+2.976
    f.part('paint',x,6.07,.066,b-a,3.51,.179,0x333731)
    for(let i=0;i<26;i++)f.part('metal',x,4.39+i*.131,.216,b-a-.07,.064,.121,0x777873,57,0,.42)
    for(let i=0;i<4;i++)f.part('metal',a+.045+(b-a-.09)*i/3,6.06,.254,.091,3.51,.102,0x6c706b)
    f.part('stone',x,4.243,.079,6.11,.17,.463,0xb9b7ab)
    f.part('stone',x,7.88,.083,6.02,.123,.39,0xb7b6ad)
  }
  for(let i=0;i<2;i++){
    const y=i===0?6.43:10.54
    const x=w*.5
    const width=i===0?w-13.96:w-1.15
    f.part('paint',x,y,.017,width,1.60,.13,0x333a38)
    for(let j=0;j<6;j++)f.part('metal',x,y-.62+j*.238,.103,width-.04,.069,.144,0x5d625b,56,0,.23)
    for(let j=0;j<width/3.4;j++)f.part('stone',x-width/2+.20+j*3.4,y,.164,.105,1.67,.14,0xaeafa5)
    f.part('stone',x,y-.829,.08,width+.17,.112,.31,0xb9bcaf)
  }
  for(const u of [.095,w-.095])f.part('stone',u,(4.07+top)/2,.139,.29,top-4.07,.37,0xc2c0b6)
  f.part('stone',w/2,top-.12,.10,w,.18,.46,0xc7c4b7)
}
