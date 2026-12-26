/** Recessed approaches, glass, steps and visible lobby construction. */
import {Face,localGrade as g} from './hang-kei-kit.ts'
import {block,bronze,clay,dampCourse,grate,nameplate,rail,silver,slab,slate,slot,windows} from './school-detail.ts'
const half=Math.PI/2

function lobby(f:Face,a:number,b:number,top:number,depth:number,main=false){
  const w=b-a,c=(a+b)/2
  const foot=g+(main?.306:.156),edge=main?.96:.57
  const hue=main?0x74716a:0x9f907d
  const jamb=main?0xb7b9b5:bronze
  const leaf=main?2.39:2.31
  const lintel=foot+leaf
  const back=-depth-3.61
  f.reveal(a,b,g,top,0,-depth,hue)
  f.reveal(a+.012,b-.012,foot,top,-depth,back,0xa49983)
  f.plane('trim',a,b,foot,top,back,0x3b413e,[.6,.6,.38,.38])
  f.part('paint',c,foot+.056,back+.09,w-.02,.1,.18,0x534e43)
  const gap=Math.min(2.42,w*.41)
  f.part('life',c,foot+1.21,back+.039,gap,2.42,.02,0x112529)
  for(const i of [-1,0,1]){
    f.part('metal',c+i*gap/3,foot+1.21,back+.061,.041,2.422,.055,0x6f7168,34)
  }
  rail(f,c-gap*.5,c+gap*.5,foot+.96,back+.078,.081,.073,0x837f70)
  rail(f,c-gap*.5,c+gap*.5,foot+2.133,back+.071,.061,.073,0x514e47)
  for(const side of [-1,1]){
    const x=c+side*gap*.5
    f.part('metal',x,foot+1.3,back+.086,.08,2.6,.12,jamb)
    for(let i=0;i<2;i++){
      const p=c+side*(.5*w-.49-i*.086)
      f.part('stone',p,(foot+top)/2,-depth-2.39+i*1.18,.294,top-foot,.31,0x84796d)
    }
    const notice=f.basis(c+side*.5*w,-depth-1.39,-side*half)
    notice.part('metal',0,foot+1.47,.063,1.26,.85,.06,0x5f6460)
    notice.part('paint',0,foot+1.47,.106,1.207,.794,.055,0x9b9383)
    for(const j of [-1,0,1])notice.part('paint',j*.377,foot+1.51,.139,.303,.46,.012,0xded4be)
  }
  for(let j=1;j<=3;j++){
    const z=-depth-j*.93
    f.part('metal',c,top-.063,z,1.27,.104,.267,0x494844)
    f.part('lantern',c,top-.121,z,1.19,.021,.201,0xf2e2c5)
    f.part('stone',c,foot-.035,z,w-.04,.07,.911,0x736c5d)
  }
  for(const side of [-1,1]){
    const x=c+side*(w/2-.641)
    f.part('pipe',x,foot+.232,-depth-1.02,.42,.46,.42,0x5a4134)
    for(let j=0;j<12;j++){
      const angle=j*.524
      const p=f.basis(x,-depth-1.02,angle)
      p.part('leaf',0,foot+.61+j*.029,.053,.18+j*.005,.61+j*.016,.55,j%2?0x345b38:0x426742,25,0,.26-j*.043)
    }
  }
  const steps=main?3:2
  for(let i=0;i<steps;i++){
    const t=(i+1)/steps
    const y=g+(foot-g)*t,z=-edge*i/steps
    block(f,a,b,g,y,z,depth+z+.018,i%2?0x7c756f:0x736d69)
    f.part('metal',c,y+.006,z-.054,w-.054,.012,.024,0xc1baad,24)
    f.part('metal',c,y+.006,z-.093,w-.054,.012,.019,0x333437,24)
  }
  f.part('paint',c,foot+.009,-depth+.22,w*.72,.018,.397,0x292b2a)
  for(let i=0;i<9;i++)f.part('metal',c,foot+.022,-depth+.051+i*.04,w*.71,.005,.009,0x605d55,15)
  const wings=main?4:6
  const left=a+.043,right=b-.043,part=(right-left)/wings
  const frame=-depth+.031
  for(let i=0;i<=wings;i++){
    const x=left+i*part
    f.part('metal',x,(foot+top)/2,frame,.077,top-foot,.118,jamb)
    f.part('metal',x+.026,(foot+top)/2,frame+.063,.021,top-foot,.018,0xc9c6ba,25)
    if(i===wings)continue
    const q=x+.5*part
    f.pane(q,foot+leaf*.5,frame-.034,part-.045,leaf-.016,i%2?0x8caaa7:0x819e9f)
    f.pane(q,(top+lintel)/2,frame-.038,part-.033,top-lintel-.043,0x819398)
    const door=main?i>=1&&i<=2:i>=1&&i<=4
    for(const s of [-1,1])f.part('sash',q+s*(part/2-.052),foot+leaf/2,frame-.012,.018,leaf,.059,0x393b35,27)
    for(const y of [foot+.115,lintel-.095])rail(f,x+.056,x+part-.056,y,frame+.022,.016,.032,0x373a34,27)
    if(!door){
      rail(f,x,x+part,foot+.881,frame,.034,.071,jamb)
      continue
    }
    for(const s of [-1,1])f.part('metal',q+s*(part/2-.065),foot+leaf/2,frame+.011,.049,leaf,.095,jamb)
    for(const y of [foot+.069,lintel-.056])rail(f,x+.036,x+part-.036,y,frame+.008,.102,.096,jamb)
    const side=i%2?1:-1,handle=q+side*(part*.5-.159)
    f.part('pipe',handle,foot+1.263,frame+.147,.029,1.217,.029,0xd4ccad,44)
    for(const y of [foot+.72,foot+1.803]){
      f.part('pipe',handle,y,frame+.066,.026,.162,.026,0x8e8c7c,44,0,half)
      f.part('pipe',handle,y,frame+.008,.054,.016,.054,0xc6c3af,44,0,half)
    }
    const hinge=q-side*(part*.5-.074)
    for(const y of [foot+.137,foot+1.088,lintel-.157]){
      f.part('pipe',hinge,y,frame+.092,.021,.109,.021,0x938f7c,21)
      f.part('metal',hinge,y,frame+.072,.044,.102,.018,0x777465,21)
    }
    f.part('metal',hinge+side*.146,lintel-.093,frame+.114,.311,.071,.109,0x98978b,21)
    f.part('pipe',hinge+side*.271,lintel-.026,frame+.151,.026,.126,.026,jamb,21)
    if(!main){
      f.pane(q,foot+.794,frame+.024,part-.129,1.049,0xbac0b1)
      rail(f,x+.075,x+part-.075,foot+1.33,frame+.026,.012,.014,silver,18)
    }
  }
  for(const y of [foot+.043,lintel,top-.049])rail(f,a,b,y,frame,.102,.148,jamb)
  for(let j=0;j<2;j++){
    const x=c+(j-.5)*w*.56
    f.part('pipe',x,top-.022,-depth*.48,.147,.031,.147,0x544f49)
    f.part('lantern',x,top-.047,-depth*.48,.107,.028,.107,0xffedce)
    f.wash(x-.78,x+.78,foot,top,-depth+.018,'light')
  }
  f.wash(a,b,foot,top,-depth+.076,'edge')
  f.contact(a,b,g+.003,-.015,.4)
  f.contact(c-w*.61,c+w*.61,g+.005,-.014,1.98,false,true)
  f.part('metal',b+.209,1.562,.042,.166,.281,.076,0x545857)
  f.part('metal',b+.209,1.562,.091,.131,.242,.026,0xbbbfba)
  f.part('pane',b+.209,1.611,.108,.089,.057,.013,0x192927)
  for(let i=0;i<4;i++)rail(f,b+.17,b+.249,1.478+i*.017,.112,.007,.008,0x4e5253,14)
  f.obstacle(c,-(depth+3)/2,w,3-depth+.1)
}

export function internationalDoor(f:Face,a:number,b:number,c:number,top:number){
  const left=c-3.32,right=c+3.32
  clay(f,a,left,g,3.246)
  clay(f,right,b,g,3.246)
  clay(f,a,b,3.246,4.177)
  const spans=[[a+1.05,left-1.28],[left+.022,right-.022],[right+1.42,b-1.01]]
  let last=a
  for(const [i,[p,q]] of spans.entries()){
    clay(f,last,p,4.177,5.592)
    f.reveal(p,q,4.177,5.592,0,-.21,0xb77148)
    windows(f,p+.023,q-.023,4.21,5.559,-.17,Math.max(2,Math.round((q-p)/1.21)),5532+i,'loft')
    last=q
  }
  clay(f,last,b,4.177,5.592)
  clay(f,a,b,5.592,top)
  for(const [l,h] of [[a,left],[right,b]]){
    dampCourse(f,l,h)
    f.obstacle((l+h)/2,-1.5,h-l,3)
  }
  const p=left-3.204
  nameplate(f,p,2.306,0,4.236,.876,'教業中學國際部','SECÇÃO INTERNACIONAL',0x68c5ce)
  f.part('metal',p,1.756,.023,3.98,.019,.046,0xb09e7b)
  f.part('metal',left-.417,1.381,.047,.238,.378,.046,0xb3ada0,35)
  for(let i=0;i<5;i++)rail(f,left-.506,left-.329,1.294+.048*i,.074,.011,.011,0x4b4e4d,16)
  f.part('pipe',a+.67,2.614,.057,.184,.093,.184,0x8d3922,44,0,half)
  f.part('pipe',a+.67,2.614,.118,.132,.084,.132,0xb54828,44,0,half)
  lobby(f,left,right,3.246,.838)
  f.wash(a,b,top-.96,top,.009,'minerals')
}

export function mainDoor(f:Face,a:number,b:number,c:number,top:number){
  const left=c-2.39,right=c+2.39,lo=4.013
  let prev=a
  for(const x of [c-6.044,c-4.26,c+4.26,c+6.044]){
    const p=x-.69,q=x+.69
    const l=x>c&&prev<c?right:prev
    slab(f,l,p,g,top)
    if(x<c&&q>c-4)slab(f,q,left,g,top)
    slab(f,p,q,g,.355)
    slab(f,p,q,2.89,3.458,0,0xd2d0c2)
    slab(f,p,q,5.596,top)
    f.reveal(p,q,.355,2.89,0,-.178,0x7f7b73)
    windows(f,p+.022,q-.022,.383,2.865,-.156,1,715+x,'loft')
    f.reveal(p,q,3.458,5.596,0,-.172,0x938d82)
    windows(f,p+.022,q-.022,3.492,5.573,-.156,1,693+x,'loft')
    prev=q
    dampCourse(f,p,q)
  }
  slab(f,prev,b,g,top)
  slab(f,left,right,5.675,top,0,slate)
  f.reveal(left,right,lo,5.675,0,-.762,0x6c6d67)
  windows(f,left+.038,right-.038,lo,5.675,-.738,5,594,'slot')
  nameplate(f,c,6.137,0,4.48,.746,'教業中學','',0xf4e9d8)
  const w=17.35
  for(const side of [-1,1]){
    const t=side<0?a:right,end=side<0?left:b
    f.obstacle((t+end)/2,-1.5,end-t,3)
  }
  lobby(f,left,right,lo,1.489,true)
  // Laminated green glazing and projecting metal box sections.
  const segments=12
  for(let i=0;i<=segments;i++){
    const u=c+w*(i/segments-.5)
    f.part('metal',u,4.224,1.286,.116,.127,2.67,0xbebfb8)
    if(i===segments)continue
    const p=u+w/segments*.5
    f.part('metal',p,4.208,2.563,w/segments-.028,.154,.148,0xe2e1d5)
    f.part('paint',p,4.231,1.283,w/segments-.082,.044,2.48,0x84aca6)
    for(const d of [.071,2.493])f.part('metal',p,4.272,d,w/segments,.045,.061,0x627b7f)
    if(i%2===1)f.part('lantern',p,4.165,1.17,.567,.041,.112,0xffebcf)
  }
  for(const t of [a+.43,b-.43]){
    f.part('metal',t,3.17,.064,.244,.162,.237,0x888c88,40)
    rail(f,t-.092,t+.092,3.16,.201,.075,.023,slot,40)
  }
  f.wash(a,b,2.12,4.194,.018,'shadow')
}
export function westCornerDoor(f:Face,a:number,b:number,top:number){
  const p=a+.93,q=b-1.989
  const ventA=q+.233,ventB=b-.383
  clay(f,a,p,g,top)
  clay(f,q,ventA,g,top)
  clay(f,ventA,ventB,g,1.139)
  clay(f,ventA,ventB,3.188,top)
  clay(f,ventB,b,g,top)
  clay(f,p,q,3.226,top)
  grate(f,ventA,ventB,1.139,3.188,0)
  f.reveal(p,q,g,3.226,0,-.715,0x875638)
  f.reveal(p,q,g,3.226,-.715,-2.417,0x775f4f)
  f.plane('trim',p,q,g,3.226,-2.417,0x363a37)
  f.part('life',(p+q)/2,1.437,-2.371,(q-p)*.69,2.49,.038,0x1f302c)
  f.part('metal',(p+q)/2,1.446,-2.33,.068,2.66,.088,0x464840)
  f.part('lantern',(p+q)/2,3.171,-1.694,.741,.041,.261,0xe4dfc9)
  for(let i=0;i<3;i++){
    const y=g+.137+i*.14
    block(f,p,q,g,y,-.716-i*.297,.334,0x747067)
  }
  const w=q-p
  for(let j=0;j<4;j++){
    const x=p+w*(j+.5)/4
    f.pane(x,1.659,-.571,w*.25-.022,2.996,0x60827f)
    for(const s of [-1,1])f.part('sash',x+s*(w/8-.031),1.659,-.537,.016,3.011,.048,0x4b4940,27)
    f.part('metal',x+w/8,1.659,-.539,.045,3.039,.081,0x64635e)
    if(j===1||j===2)f.part('pipe',x+(j===1?1:-1)*(w/8-.108),1.314,-.445,.027,.853,.027,0xbbbfaa,28)
  }
  for(const y of [.195,2.64,3.156])rail(f,p,q,y,-.526,.052,.092,0x817e6e)
  for(const x of [p+.042,q-.042])f.part('metal',x,1.661,-.536,.071,3.074,.099,0x786f62)
  f.part('metal',p-.164,1.446,.033,.163,.243,.097,0x594a3f,35)
  f.part('pane',p-.164,1.473,.086,.11,.083,.023,0x263236,35)
  f.part('pipe',p-.164,1.396,.101,.025,.019,.025,0xd0b79e,24,0,half)
  f.obstacle((p+q)/2,-1.77,w,2.46)
  f.obstacle((a+p)/2,-1.5,p-a,3)
  f.obstacle((q+b)/2,-1.5,b-q,3)
  f.part('stone',(p+q)/2,g+.041,-.358,w,.081,.71,0x695e53)
  f.part('lantern',(p+q)/2,3.179,-.339,.64,.031,.085,0xdccaae)
  f.wash(p,q,g,3.226,-.503,'edge')
  f.contact(p,q,g+.003,-.017,.33)
  for(const [x,z] of [[a,p],[q,b]])dampCourse(f,x,z)
}
