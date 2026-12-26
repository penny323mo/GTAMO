import type {Face} from './hang-kei-kit.ts'
import {localGrade as ground} from './hang-kei-kit.ts'
import {sample,tint} from './hang-kei-surfaces.ts'
import {pick} from './hang-kei-upper.ts'
export type Use='west'|'arc'|'counter'|'flowers'|'blue'|'shutter'|'linen'|'broker'|'white'|'cream'|'lime'|'studio'|'charcoal'|'tea'|'east'
const ceramic=[0xb09f82,0x969b93,0xa07150,0x727570,0xe1ceac,0x565d57]
const stock=[0xaf7951,0xa2a69a,0xccb488,0x6c7157,0x9c5438,0xb68348,0x817251,0x9c936e,0x83796f,0xc0b394]
const leaf=[0x3e5726,0x455f2e,0x688039,0x647834,0x81973b,0x668643,0x3d5727,0x364825]
export function plant(f:Face,u:number,y:number,d:number,size:number,k:number,box=true){
  const pot=pick(ceramic,k)
  if(box){
    f.part('pipe',u,y+size*.15,d,size*.29,size*.295,size*.29,pot,32)
    f.part('pipe',u,y+size*.291,d,size*.316,size*.056,size*.316,tint(pot,1.19),32)
    f.part('pipe',u,y+size*.320,d,size*.28,size*.018,size*.28,0x3d3024,32)
    y+=size*.32
  }
  for(let j=0;j<24;j++){
    const a=j*2.401+k*1.9
    const h=(.355+sample(k*13+j)*.355)*size
    const v=size*(.109+sample(j*7+k*13)*.11)
    const dx=Math.cos(a)*v,dz=Math.sin(a)*v
    f.part('leaf',u+dx,y+h*.457,d+dz,size*(.088+sample(j+k)*.048),h,size*.23,pick(leaf,j+k*21),34,
      -.88*Math.cos(a),.78*Math.sin(a))
  }
}
export function counter(f:Face,x:number,d:number,w:number,k:number){
  const wood=k%2?0x775037:0x494d40
  f.part('paint',x,.60,d,w,.92,.57,wood,48)
  f.part('stone',x,1.086,d,w+.07,.079,.67,0xbcb099,47)
  f.part('paint',x,.20,d+.298,w-.09,.105,.032,0x37332b,36)
  for(let j=0;j<w/.13-1;j++)f.part('paint',x-w*.5+.09+.13*j,.635,d+.295,.041,.747,.032,tint(wood,1.24),24)
  f.part('enamel',x+w*.247,1.19,d,.297,.148,.235,0x343935,26)
  f.part('paint',x+w*.25,1.31,d+.025,.29,.159,.046,0x252c2e,26,0,-.19)
  f.part('life',x+w*.25,1.318,d+.05,.23,.091,.017,0x82a4a4,27,0,-.19)
  for(let j=0;j<5;j++){
    const u=x-w*.33+.13*j
    f.part('pipe',u,1.203,d+.096,.083,.177,.083,pick(ceramic,j+k),23)
    f.part('pipe',u,1.296,d+.096,.091,.027,.091,0xd1c8b9,23)
  }
}
function shelves(f:Face,x:number,d:number,w:number,k:number){
  const width=Math.min(3.8,w)
  for(const s of [-1,1]){
    f.part('metal',x+s*width*.489,1.48,d,.046,2.69,.38,0x888176,41)
  }
  f.part('paint',x,1.46,d-.20,width,2.67,.06,0x5d4c39,43)
  for(let j=0;j<5;j++){
    const h=.474+j*.487
    f.part('paint',x,h,d,width,.064,.493,0x958369,38)
    f.part('lantern',x,h+.051,d-.071,width-.085,.023,.027,0xffd8a8,33)
    for(let i=0;i<Math.floor((width-.20)/.253);i++){
      const r=k*73+j*267+i*44
      const u=x-width/2+.204+i*.253
      const hgt=.14+sample(r)%1*.183
      if(sample(r+16)>.68){
        f.part('pipe',u,h+.033+hgt*.5,d+.08,.151,hgt,.151,pick(stock,r),24)
        f.part('pipe',u,h+.064+hgt,d+.08,.098,.062,.098,0x837564,24)
      }else{
        f.part('paint',u,h+.033+hgt*.5,d+.08,.203,hgt,.244,pick(stock,r),27)
        f.part('paint',u,h+.045+hgt*.46,d+.206,.156,.066,.008,0xc3b597,22)
      }
    }
  }
}
function lounge(f:Face,x:number,z:number,k:number){
  const linen=k%2?0x8d7a67:0xaca38d
  for(const u of [-1,1]){
    for(const d of [-1,1])f.part('pipe',x+u*.976,.198,z+d*.253,.061,.19,.061,0x44372b,28)
    f.part('enamel',x+u*1.044,.54,z,.23,.50,.82,linen,29)
  }
  f.part('enamel',x,.38,z,2.16,.204,.855,0x655545,38)
  for(const u of [-.614,0,.614]){
    f.part('enamel',x+u,.534,z+.077,.593,.204,.650,linen,39)
    f.part('enamel',x+u,.752,z-.274,.603,.629,.196,tint(linen,.91),39,0,-.16)
  }
  f.part('enamel',x-.752,.855,z+.015,.349,.374,.211,0x63796d,36,.21,-.16)
  f.part('enamel',x+.748,.861,z+.022,.375,.393,.195,0xa4724b,36,-.25,-.15)
  f.part('pipe',x,.449,z+.981,.824,.07,.824,0xbcad8c,36)
  f.part('pipe',x,.272,z+.981,.046,.31,.046,0x3d3832,33)
  f.part('pipe',x,.138,z+.981,.425,.054,.425,0x665949,33)
  plant(f,x+.134,.483,z+.973,.393,k)
}
function lanterns(f:Face,x:number,depth:number,n:number,w:number,seed:number){
  for(let i=0;i<n;i++){
    const u=x+w*((i+.5)/n-.5)
    const h=.443+sample(seed*37+i)*.462
    f.part('pipe',u,3.30-h*.5,depth,.014,h,.014,0x383635,32)
    f.part('pipe',u,3.28-h,depth,.231,.155,.231,0x796245,44)
    f.part('pipe',u,3.202-h,depth,.261,.027,.261,0xba9e6b,38)
    f.part('lantern',u,3.167-h,depth,.198,.041,.197,0xffd090,52)
  }
}
export function interior(f:Face,x:number,w:number,depth:number,kind:Use,k:number){
  const ink=kind==='charcoal'||kind==='flowers'?0x464641:kind==='lime'?0x716347:0x817564
  const z=depth-4.88
  f.part('stone',x,ground+.031,depth-2.417,w,.064,4.862,0x91816d)
  f.part('paint',x,1.862,z,w,3.66,.115,tint(ink,.52))
  f.part('paint',x,3.543,depth-2.427,w,.144,4.876,0x5d5647)
  for(const s of [-1,1]){
    f.part('paint',x+s*(w*.5-.072),1.815,depth-2.409,.141,3.442,4.855,tint(ink,s===1?.78:.74))
    const side=f.basis(x+s*(w*.5-.149),depth-2.435,-s*Math.PI/2)
    side.wash(-2.392,2.392,.195,3.441,.015,'edge')
    if(kind==='charcoal'||kind==='flowers'||kind==='studio'||kind==='lime'){
      for(let j=0;j<18;j++){
        side.part('paint',-2.23+j*.254,1.811,.031,.145,3.209,.051,tint(ink,.74+sample(k*11+j)*.48),32)
      }
      side.part('metal',0,1.948,.106,2.14,1.372,.091,0x544e41,40)
      side.part('paint',0,1.948,.161,2.001,1.248,.044,0x978874,38)
      side.part('paint',0,1.93,.196,1.805,1.052,.038,0x445e60,38)
      const accent=kind==='charcoal'?0xb78952:kind==='studio'?0x907261:kind==='flowers'?0x90915d:0x9dac63
      if(kind==='charcoal')side.part('disc',.343,2.001,.238,.628,.038,.628,accent,38,0,Math.PI/2)
      else{
        for(let j=0;j<4;j++){
          const u=(j-1.5)*.324
          side.part('paint',u,2.019,.246,.253,.51+sample(j+k)*.314,.029,tint(accent,.76+sample(k+j)*.53),31,(j-1.5)*.105)
        }
      }
      for(let j=0;j<6;j++){
        side.part('paint',-.289,1.641+j*.042,.269,1.18,.024,.011,0xc6b589,29,.044*j)
      }
      for(let j=0;j<3;j++)side.wash(-1.54+j*1.103,-.536+j*1.103,1.277,3.381,.295,'light')
    }else{
      if(kind!=='counter'||s===1)shelves(side,0,.242,3.26,103*k+s)
      side.part('metal',0,2.873,.261,3.64,.041,.645,0x6d6655,36)
      for(let j=0;j<5;j++)side.part('lantern',-1.386+j*.693,2.818,.554,.195,.035,.076,0xffdfa7,37)
    }
  }
  for(let j=0;j<3;j++)f.part('lantern',x,3.411,depth-.65-j*1.52,w-.46,.028,.089,0xffddb4,47)
  f.wash(x-w*.48,x+w*.48,.181,3.462,z+.096,'edge')
  f.contact(x-w*.465,x+w*.465,.173,z+.122,z+1.11)
  f.contact(x-w*.442,x+w*.442,.174,depth-2.15,depth-.69,true)
  f.wash(x-w*.425,x+w*.425,2.671,3.477,depth-.048,'shadow')
  const flowers=kind==='flowers'
  if(kind==='charcoal'){
    lounge(f,x+1.12,depth-1.79,k)
    lounge(f,x-1.20,depth-3.29,k+1)
    lanterns(f,x+.845,depth-1.924,3,2.134,k)
    f.part('stone',x+1.59,1.92,z+.122,2.16,1.39,.1,0xc8bda7,38)
    f.part('paint',x+1.59,1.92,z+.20,1.83,1.10,.08,0x737160,38)
    plant(f,x+w*.407,.176,depth-.719,1.723,k+12)
  }else if(kind==='broker'||kind==='white'){
    for(let i=0;i<3;i++)for(let j=0;j<3;j++){
      const u=x-w*.116+i*.673,y=.778+j*.601
      f.part('metal',u,y,depth-.195,.618,.531,.062,0x555d58,43)
      f.part('paint',u,y,depth-.155,.546,.452,.031,0xd5cebc,43)
      f.part('paint',u,y+.064,depth-.128,.464,.231,.025,pick(stock,31+i*5+j*23),31)
      for(let n=0;n<3;n++)f.part('paint',u-.035,y-.096-n*.037,depth-.121,.36-.044*n,.016,.011,0x696652,23)
    }
    counter(f,x-.40,depth-2.767,w*.47,k)
  }else{
    shelves(f,x+w*.049,z+.438,w*.72,k)
    if(kind==='counter'){
      counter(f,x+.026,depth+.048,w-.516,k)
      refreshment(f,x,w,depth,k)
      lanterns(f,x,depth-1.124,4,w*.82,k)
    }else{
      counter(f,x+.28,depth-1.812,w*.55,k)
      if(kind==='tea'||kind==='lime'||flowers)lanterns(f,x,depth-.773,3,w*.77,k)
    }
    if(flowers)blooms(f,x+.24,depth-.54,k)
    if(flowers||kind==='lime'||kind==='tea'){
      for(let i=0;i<4;i++)plant(f,x+w*.275-.575*i,.170,depth-.45,1.21-.18*(i%3),k+i)
    }
  }
}

/** A stainless drink rail with glazed tea jars and a pair of hanging boards. */
function refreshment(f:Face,x:number,w:number,d:number,k:number){
  const rear=d-2.19
  f.part('metal',x,.739,rear,w-.308,1.13,.608,0x5b5e58,34)
  f.part('stone',x,1.345,rear,w-.246,.085,.733,0xb2a894,36)
  for(let i=0;i<3;i++){
    const u=x+w*(i-1)*.206
    f.part('pipe',u,1.711,rear+.103,.366,.63,.366,0x8b8b81,34)
    f.part('pipe',u,2.039,rear+.103,.399,.050,.399,0xa69d87,31)
    f.part('pipe',u,2.081,rear+.103,.12,.047,.12,0x413d31,27)
    f.part('metal',u,1.544,rear+.321,.053,.056,.183,0x777267,25)
    f.part('pipe',u,1.50,rear+.415,.029,.090,.029,0x7c766a,25)
    f.part('paint',u,1.635,rear+.291,.173,.061,.015,[0x875031,0x9c874d,0x64743b][i],29)
  }
  for(const s of [-1,1]){
    const u=x+s*.394
    f.part('paint',u,2.533,d-.603,.594,.732,.063,0x564435,34)
    f.part('paint',u,2.533,d-.568,.537,.671,.024,0x2a3937,34)
    f.glyph(u,2.533,d-.549,.512,.653,{zh:s>0?'茶點':'飲品',pt:'',ink:0xd7c9aa,style:'menu'})
    for(const dx of [-1,1])f.part('pipe',u+.195*dx,3.181,d-.597,.011,.552,.011,0x65543e,35)
  }
  // A compact hot display on the counter, with actual shelves visible through its two panes.
  const caseU=x+w*.044
  f.part('metal',caseU,1.231,d+.146,.684,.209,.407,0x6c6255,36)
  for(const s of [-1,1])f.part('metal',caseU+s*.332,1.471,d+.272,.023,.47,.038,0x756950,28)
  for(let i=0;i<3;i++){
    f.part('metal',caseU,1.311+i*.189,d+.129,.684,.023,.399,0x786c50,34)
    if(i<2)for(let j=0;j<4;j++)f.part('enamel',caseU-.215+j*.142,1.37+i*.189,d+.147,.132,.083,.175,pick(stock,k+j*14+i),20)
  }
  f.part('lantern',caseU,1.663,d+.228,.619,.017,.043,0xffdb9a,27)
  f.pane(caseU,1.514,d+.336,.651,.367,0xb7bcb5)
}
function blooms(f:Face,x:number,d:number,k:number){
  const colors=[0xc18e79,0xc06458,0xa66c69,0xdbc494,0xc4b597,0xe2c8b3,0xe3b05f]
  for(let i=0;i<9;i++){
    const u=x+(i%3-1)*.394,y=.71+Math.floor(i/3)*.384,z=d-.21*Math.floor(i/3)
    f.part('pipe',u,y-.212,z,.234,.404,.234,pick(ceramic,k+i),32)
    for(let j=0;j<6;j++){
      const a=j*2.31+i*3.44,dx=Math.cos(a)*.143,dz=Math.sin(a)*.13
      const h=.275+sample(k+14*i+j)*.176
      f.part('leaf',u+dx*.62,y+h*.30,z+dz*.64,.118,h,.126,pick(leaf,i+k+j),24,-dx*3.2,dz*3.6)
      f.part('leaf',u+dx,y+h*.755,z+dz,.136,.125,.141,pick(colors,i*k+431*j),26,.40+Math.sin(a),Math.cos(a))
    }
  }
}
