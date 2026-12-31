import type {Face} from './hang-kei-kit.ts'
import {setSlopedFront} from '../sim/contact-profile.ts'
import {footLevel as ground,garages,lobbyFinish,lobbyPier,shops,type Landing} from './hang-kei-thresholds.ts'
import {sample,tint} from './hang-kei-surfaces.ts'
import type {Room,Rooms} from '../city/rooms.ts'
import {interior,plant,type Use} from './hang-kei-furnish.ts'

type Profile={zh:string;pt:string;wall:number;sign:number;ink:number}
const profiles:Record<Use,Profile>={
  west:{zh:'新濱洋行',pt:'CASA MARGINAL',wall:0xb9b4a5,sign:0xc7c4b7,ink:0xb28a4a},
  arc:{zh:'禾田',pt:'CAMPO',wall:0x8b9371,sign:0x557743,ink:0xece4bd},
  counter:{zh:'南窗冰室',pt:'CAFÉ JANELA SUL',wall:0x817361,sign:0x503b31,ink:0xf4ddac},
  flowers:{zh:'林間花房',pt:'ENTRE FOLHAS',wall:0x38433a,sign:0x222d29,ink:0xe2c58c},
  blue:{zh:'澄川',pt:'ÁGUA CLARA',wall:0xb8b7af,sign:0x466783,ink:0xf0eee4},
  shutter:{zh:'',pt:'',wall:0x93887d,sign:0x685d52,ink:0xd0baa0},
  linen:{zh:'新織布行',pt:'LINHOS NOVOS',wall:0xc7bbb0,sign:0xb9a98f,ink:0x5b453b},
  broker:{zh:'海巷置業',pt:'IMOBILIÁRIA DO PORTO',wall:0x168777,sign:0x187e6c,ink:0xeff6df},
  white:{zh:'白蘭坊',pt:'MAGNÓLIA',wall:0xd1cec0,sign:0xd7d4c5,ink:0x494741},
  cream:{zh:'朝露',pt:'ORVALHO',wall:0xacaa9c,sign:0x8f8069,ink:0xe6d7b9},
  lime:{zh:'柚日',pt:'POMELO • CASA',wall:0x72b83c,sign:0x72b83c,ink:0xf4f2d6},
  studio:{zh:'一隅',pt:'RECANTO',wall:0xc8c0b4,sign:0xc6bfb3,ink:0x313438},
  charcoal:{zh:'近岸居',pt:'CASA À BEIRA',wall:0x363839,sign:0x353838,ink:0xeae1d0},
  tea:{zh:'茗潮',pt:'MARÉ DE CHÁ',wall:0xb1a98f,sign:0x825440,ink:0xebdcb2},
  east:{zh:'遠帆行',pt:'VELAS DO ORIENTE',wall:0xdbd3bf,sign:0xe0dbc9,ink:0x524e44},
}
function thresholdParts(f:Face,landing:Landing,stoneTint:number,stripTint=0,stripRange=0){
  const {x,stone,strips}=landing
  f.part('stone',x,stone.y,stone.d,stone.width,stone.height,stone.depth,stoneTint)
  for(const b of strips)f.part('metal',x,b.y,b.d,b.width,b.height,b.depth,stripTint,stripRange)
}
function cladding(f:Face,x:number,w:number,h:number,color:number,d:number,y=ground){
  if(f.point(x,0,0)[2]> -18){
    // Preserve the old outer boundary. The darker core shows only through recessed joints.
    f.part('paint',x,y+h*.5,d-.132,w-.008,h,.201,tint(color,.36))
    const count=Math.round(h/.786),rise=h/count
    for(let k=0;k<count;k++){
      const shade=.97+.115*sample(311*k+Math.round(x*91))
      f.slab(x,y+(k+.5)*rise,d+.0125,w-.002,rise-.007,.057,tint(color,shade))
    }
    f.slab(x,y+.103,d+.056,w+.026,.205,.098,tint(color,.46))
  }else{
    f.part('stone',x,y+h*.5,d-.11,w,h,.245,color)
    for(let k=.766;k<h-.05;k+=.786){
      f.part('paint',x,y+k,d+.016,w+.002,.014,.009,tint(color,.545),35)
    }
    f.part('stone',x,y+.103,d+.007,w+.026,.205,.098,tint(color,.44))
  }
}
function roller(f:Face,x:number,u:number,width:number,height:number,d:number,skin:number){
  f.part('metal',x,u,d,width,height,.081,skin)
  const slats=Math.round(height/.096)
  for(let i=0;i<slats;i++){
    const y=u-height*.5+(i+.55)*height/slats
    if(f.c>.95&&f.z> -15){
      // A folded nose catches the light, an undercut returns to the shutter sheet.
      const l=x-width*.5+.063,r=x+width*.5-.063
      const seam=(a:number,b:number,da:number,db:number,tone:number)=>{
        f.owner.sheet('trim').add(f.point(l,y+a,d+da),f.point(r,y+a,d+da),
          f.point(r,y+b,d+db),f.point(l,y+b,d+db),tint(skin,tone),undefined,[.81,1,.96,.86])
      }
      const tone=.86+.18*sample(i+301)
      seam(-.022,-.009,.041,.061,tone*.38)
      seam(-.009,.004,.061,.063,tone*.72)
      seam(.004,.024,.063,.041,tone*1.16)
    }else f.part('metal',x,y,d+.051,width-.06,.020,.028,tint(skin,i%4===0?.467:.57),44)
  }
  for(const sign of [-1,1])f.part('metal',x+sign*(width*.5-.043),u,d+.043,.084,height,.116,tint(skin,.48))
  f.part('metal',x,u-height*.5+.037,d+.061,width,.074,.115,0x525352)
}
function blade(f:Face,x:number,z:number,label:string,face:number,text:number){
  f.part('metal',x,3.40,z+.479,.047,.054,.98,0x4d4a3f,66)
  f.part('metal',x,3.24,z+.776,.046,.33,.047,0x514d43,60)
  f.part('disc',x,3.059,z+.789,.805,.129,.805,0xc9c1a2,0,Math.PI/2)
  f.part('disc',x,3.059,z+.789,.752,.153,.752,face,0,Math.PI/2)
  for(const side of [-1,1])f.basis(x+side*.079,z+.789,side*Math.PI/2)
    .glyph(0,3.059,0,.727,.727,{zh:label,pt:'',ink:text,style:'round'})
}
function canopy(f:Face,x:number,w:number,k:number,base:number){
  const pitch=Math.atan2(.473,1.15)
  const n=Math.ceil(w/.423)
  for(let i=0;i<n;i++){
    const u=x+w*((i+.5)/n-.5)
    const cloth=k===2?(i%2?0x634134:0x875649):(i%2?0xb27e45:0xae7238)
    f.part('paint',u,3.137,base+.551,w/n,.034,1.258,cloth,0,0,pitch)
    f.part('paint',u,2.826,base+1.128,w/n,.157,.044,tint(cloth,.82))
    f.part('metal',u-w/n*.49,3.124,base+.555,.014,.027,1.258,tint(cloth,.52),28,0,pitch)
    f.part('paint',u,2.752,base+1.156,w/n-.01,.025,.024,0xd6ba83,32)
  }
  for(const sign of [-1,1]){
    f.part('metal',x+sign*(w*.5-.103),2.835,base+.523,.029,.031,1.14,0x686052,38,0,-.14)
  }
}
function shopGlass(f:Face,x:number,w:number,z:number,sill:number,top:number,frame:number,k:number){
  const low=ground+sill
  const h=top-low
  const wide=Math.max(.4,w-1.17)
  const left=x-w*.5
  const doorWidth=w-wide
  const door=left+doorWidth*.5
  const doorTop=Math.min(2.55,top-.10)
  const doorLow=ground+.076
  f.pane(door,(doorTop+doorLow)*.5,z-.029,doorWidth,doorTop-doorLow)
  f.pane(door,(top+doorTop)*.5,z-.023,doorWidth,top-doorTop)
  f.part('metal',door,doorTop,z,doorWidth,.067,.094,frame)
  f.part('metal',door,doorLow,z,doorWidth,.103,.084,frame)
  f.part('pipe',door+doorWidth*.328,1.233,z+.078,.028,.556,.028,0xcab590,34)
  for(let i=0;i<2;i++)f.part('metal',door+doorWidth*.328,.99+.49*i,z+.044,.027,.027,.078,0xb8b39e,37)
  const divisions=Math.max(1,Math.round(wide/1.75))
  const wideStart=left+doorWidth
  for(let i=0;i<divisions;i++){
    const u=wideStart+(i+.5)*wide/divisions
    f.pane(u,low+h*.5,z-.018,wide/divisions,h,k%2?0xa1cbd1:0xc1d0c7)
    const post=u-wide/divisions*.5
    f.part('metal',post,low+h*.5,z,.054,h,.078,frame)
    f.part('sash',post,low+h*.5,z+.041,.017,h-.02,.009,tint(frame,1.56),32)
    for(const side of [-1,1])f.part('sash',post+side*.034,low+h*.5,z+.002,.016,h-.012,.043,0x232824,26)
  }
  for(const u of [left,left+w])f.part('metal',u,ground+(top-ground)*.5,z,.071,top-ground,.095,frame)
  f.part('metal',x,top-.029,z,w,.056,.105,frame)
  f.part('metal',wideStart+wide*.5,low+.025,z,wide,.051,.125,frame)
  f.part('metal',wideStart+wide*.5,low+.061,z+.008,wide,.022,.066,0x252824,32)
  f.part('sash',wideStart+wide*.5,low+.044,z+.065,.011,wide,.009,tint(frame,1.57),26,Math.PI/2)
  if(sill>.132)f.part('stone',wideStart+wide*.5,ground+sill*.5,z-.065,wide,sill,.234,0xa39884)
  if(k%3===0)f.part('metal',x,2.46,z+.008,w,.054,.082,frame)
}
function boutique(f:Face,start:number,end:number,kind:Use,k:number,landing:Landing){
  const w=end-start
  const x=(start+end)/2
  const p=profiles[kind]
  const pierTone=kind==='lime'?0xbdb7a7:p.wall
  const pale=kind==='east'||kind==='west'
  const thick=kind==='east'?.605:pale?.435:kind==='studio'?.317:kind==='charcoal'?.284:.222
  const width=w-2*thick
  const d=kind==='lime'?.273:kind==='charcoal'?.206:pale?.142:.115
  const z=landing.door
  const top=kind==='lime'?3.11:kind==='studio'?3.381:kind==='charcoal'?3.125:3.012+sample(k)*.19
  const head=4.07
  const frame=kind==='lime'||kind==='west'?0x7c7e71:kind==='east'?0x94816b:0x373a39
  // Structural side piers, overhead lintel, soffit and stone threshold.
  const interiorWidth=width-.042
  f.reveal(start+thick-.012,end-thick+.012,ground+.041,top,d-.018,z-.04,tint(p.wall,.82))
  for(const s of [-1,1]){
    const u=x+s*(w-thick)*.5
    cladding(f,u,thick,head-ground,pierTone,kind==='lime'?-.007:d-.02)
    f.part('paint',u,1.911,(d+z)*.5-(kind==='lime'?.308:.065),thick-.012,3.58,d-z+.12,tint(pierTone,.68))
    f.obstacle(u,d-.406,thick,.82)
  }
  thresholdParts(f,landing,tint(p.wall,.62),0x776f62)
  f.part('stone',x,(head+top)*.5,z-.105,w-.012,head-top+.028,.31,tint(p.wall,.84))
  // Do not fill the public pavement with one rectangular collision proxy.
  f.obstacle(x,landing.block.d,w+.014,landing.block.depth)
  f.contact(start,end,ground+.003,-.052,.705)
  f.wash(start+.063,end-.058,3.744,4.034,d+.062,'shadow')
  if(kind!=='shutter'){
    f.contact(start+thick,end-thick,ground+.006,.006,1.38,false,true)
    f.wash(start+thick,end-thick,ground+.099,top,z+.021,'edge')
  }
  if(kind==='shutter'){
    roller(f,x,(top+ground)*.5,width,top-ground-.062,z+.085,k%2?0x9a998f:0x736f64)
    f.slab(x,(head+top)*.5,.127,width,head-top,.182,p.wall)
    f.part('enamel',x-width*.284,1.602,z+.151,.367,.232,.041,0x863f37,42)
    f.glyph(x-width*.284,1.607,z+.176,.327,.186,{zh:'休息',pt:'FECHADO',ink:0xffe1ba})
    f.part('metal',x,.342,z+.177,.199,.182,.038,0x68675f,38)
    f.part('metal',x,.386,z+.232,.133,.026,.117,0x858173,32)
    f.part('enamel',x-.018,.293,z+.232,.078,.116,.063,0xa0895b,27)
    f.wash(start+thick,end-thick,ground+.077,top,z+.157,'edge')
    for(const sign of [-1,1]){
      f.part('paint',x+sign*width*.281,.901,z+.151,.238,.023,.065,0x524e43,28)
      for(const shift of [-1,1])f.part('metal',x+sign*width*.281+shift*.104,.937,z+.146,.022,.108,.069,0x636059,29)
    }
    f.part('metal',x,3.593,.151,width-.38,.517,.103,0x3c3d39)
    for(let j=0;j<7;j++)f.part('metal',x,3.371+.072*j,.224,width-.42,.026,.076,0x6e6e66,46,0,.32)
    return
  }
  interior(f,x,interiorWidth,z,kind,k)
  if(kind!=='counter')shopGlass(f,x,width,z,kind==='east'?.48:kind==='west'?.264:.087,top,frame,k)
  else{
    f.part('metal',x,2.892,z,width,.216,.174,0x534637)
    for(const s of [-1,1])f.part('metal',x+s*(width*.5-.076),1.558,z,.123,2.832,.09,0x393932)
  }
  if(kind==='lime'){
    f.surround(x,2.082,d,w-.084,3.903,.795,.336,.582,p.sign)
    f.part('paint',x,3.424,d-.161,w-.749,.644,.301,p.sign)
    f.part('metal',x,3.091,d+.006,w-1.22,.024,.068,0xb3cda2)
    f.glyph(x,3.453,d+.019,w*.764,.689,{zh:p.zh,pt:p.pt,ink:0xf9f5d7,style:'formal'})
  }else{
    const bandW=kind==='charcoal'?w-.025:pale?w-.097:width+.125
    f.slab(x,(head+top)*.5,d+.013,bandW,head-top-.02,.182,p.sign,.012)
    f.part('metal',x,top+.057,d+.024,bandW,.052,.092,tint(p.sign,.526))
    f.part('metal',x,head-.067,d+.017,bandW,.036,.11,tint(p.sign,.52))
    if(kind==='west'||kind==='east'||kind==='tea'){
      f.part('metal',x,top+.139,d+.036,bandW-.062,.018,.025,0xb9a575,43)
    }
    const fontW=kind==='studio'?width-.16:kind==='charcoal'?3.54:Math.min(4.77,bandW*.85)
    const fontH=kind==='studio'?.422:kind==='charcoal'?.547:Math.min(.77,head-top-.15)
    f.glyph(x,(head+top)*.5+.006,d+.05,fontW,fontH,
      {zh:p.zh,pt:p.pt,ink:p.ink,style:pale||kind==='flowers'||kind==='tea'?'formal':'dark'})
  }
  if(kind==='counter'||kind==='linen'&&k>15)canopy(f,x,width+.286,k,d+.019)
  if(kind==='flowers'||kind==='lime'||kind==='tea'||kind==='arc')
    blade(f,end-.205,d,p.zh[0],p.sign,p.ink)
  if(kind==='flowers'||kind==='studio'||kind==='counter'||kind==='broker'){
    const left=kind==='flowers'?.282:kind==='studio'||kind==='counter'?1.23:.226
    const size=.816+sample(17*k)*.41
    plant(f,start+thick+.179,ground,.067,size,k)
    plant(f,end-thick-left,ground,.145,.672,k+48)
    f.contact(start+thick-.224,start+thick+.585,ground+.009,-.123,.462,true)
    f.contact(end-thick-left-.354,end-thick-left+.354,ground+.009,-.054,.466,true)
    // The rim is solid but the leaves above it cannot support a landing.
    setSlopedFront(f.obstacle(start+thick+.179,.045,.351,.33,.68,ground),size*.329)
    setSlopedFront(f.obstacle(end-thick-left,.122,.278,.278,.49,ground),.672*.329)
  }
  if(kind==='studio'||kind==='counter'){
    const side=f.basis(end-.658,.214,-.197)
    side.part('paint',0,.694,.0,.507,.866,.063,0x293331,41,0,-.113)
    side.glyph(0,.718,.085,.46,.713,{zh:kind==='studio'?'展覽':'今日',pt:'',ink:0xeee6c8,style:'menu'})
    for(const u of [-.216,.216])side.part('paint',u,.572,-.07,.042,.93,.042,0x8b6c4c,32)
  }
  if(kind==='east'){
    f.part('enamel',end-.323,2.604,d+.028,.578,.292,.044,0xefece4)
    const rails=width-1.25
    for(let j=0;j<8;j++)f.part('metal',start+thick+1.244+rails*j/7,1.794,z-.158,.039,2.432,.049,0xa89163,44)
    for(let j=0;j<3;j++)f.part('metal',x+.592,1.038+j*.59,z-.161,rails,.039,.048,0x9b825e,45)
    f.glyph(end-.323,2.604,d+.054,.549,.246,{zh:'羅馬街',pt:'RUA DE ROMA',ink:0x224680,style:'street'})
  }
  if(pale||kind==='charcoal'){
    const count=Math.ceil(width/1.714)
    for(let i=0;i<count;i++){
      const u=x+((i+.5)/count-.5)*width
      f.part('pipe',u,top-.053,z*.29,.139,.052,.139,0x645f55,41)
      f.part('lantern',u,top-.082,z*.29,.094,.014,.095,0xffdeaa,45)
    }
  }
}
/** Inset glazing and a two-leaf service hatch behind a dressed stone surround. */
function servicePier(f:Face,u:number,w:number,hue:number,open:boolean){
  const face=.1685,half=w*.335,depth=.068
  const courses=[ground,.369,.991,1.692,2.387,3.108,3.618,4.066]
  f.part('paint',u,2.08,.079,w-.007,3.95,.018,0x302e27)
  for(let j=0;j<courses.length-1;j++){
    const a=courses[j],b=courses[j+1]
    if(j===1||j===3||j===4){
      const width=w*.5-half
      for(const s of [-1,1])f.slab(u+s*(half+width*.5),(a+b)*.5,face,width-.002,b-a-.006,depth,hue)
    }else f.slab(u,(a+b)*.5,face,w-.002,b-a-.006,depth,hue)
  }
  f.slab(u,ground+.103,.212,w+.026,.205,.098,tint(hue,.46))
  for(const [a,b] of [[courses[1],courses[2]],[courses[3],courses[5]]]){
    f.reveal(u-half,u+half,a,b,face-.009,.087,tint(hue,.71))
    for(const y of [a+.014,b-.014])f.part('metal',u,y,.127,2*half,.028,.058,0x766650)
    for(const s of [-1,1])f.part('metal',u+s*(half-.013),(a+b)*.5,.118,.026,b-a,.05,0x574f43)
  }
  for(const s of [-1,1]){
    f.part('metal',u+s*half*.5,.68,.101,half-.032,.561,.024,0x282926)
    f.part('metal',u+s*.031,.677,.134,.017,.119,.021,0x938775,32)
    for(let j=0;j<6;j++)f.part('metal',u+s*half*.5,.459+j*.052,.121,half-.071,.016,.023,0x53534a,29,0,.34)
  }
  f.part('metal',u,.68,.129,.019,.594,.047,0x746653)
  f.part('pane',u,2.40,.092,half*2-.044,1.37,.023,0x1c2929)
  f.part('metal',u,2.004,.114,half*2-.032,.032,.047,0x635a49)
  if(open){
    f.part('pane',u,1.867,.119,half*2-.054,.25,.018,0x4c615b,0,0,-.246)
    f.part('metal',u,1.748,.154,half*2-.045,.032,.024,0x898374)
  }
}
function lobby(f:Face,start:number,end:number,n:number,landing:Landing){
  const w=end-start,x=(start+end)/2
  const hue=n===3?0x816654:0x7e6853
  const pilaster=lobbyPier
  const inside=w-pilaster*2
  const door=landing.door
  const threshold=lobbyFinish
  for(const s of [-1,1]){
    const u=x+s*(w-pilaster)*.5
    if(s===(n===3?-1:1))servicePier(f,u+s*.015,pilaster-.03,hue,n===2)
    else cladding(f,u+s*.015,pilaster-.03,3.961,hue,.156)
    f.part('stone',u+s*.027,1.993,-1.98,pilaster-.054,3.78,4.12,tint(hue,.58))
    f.obstacle(u,-2.01,pilaster,4.32)
    // Return panels sit flush with the original clear width. The reveal and backing stay behind.
    const cheek=f.basis(x+s*inside*.5,0,-s*Math.PI*.5)
    const width=(.165-door)/2,rise=(3.454-threshold)/4
    for(let col=0;col<2;col++)for(let row=0;row<4;row++){
      const tone=.84+.19*sample(n*53+s*6+row*87+col*91)
      cheek.slab(s*(door+(col+.5)*width),threshold+(row+.5)*rise,0,width-.009,rise-.009,.042,tint(hue,tone))
    }
    // Recessed brass end stops, skirting and the door's shadow reveal.
    cheek.part('metal',s*(door+.039),1.836,-.012,.067,3.23,.026,0x856f50,32)
    cheek.part('metal',s*(door+.165)*.5,threshold+.059,-.0095,.165-door,.118,.021,0x534638,34)
    cheek.part('metal',s*.159,1.836,-.014,.021,3.23,.029,0x9e825e,32)
    cheek.wash(s<0?-.156:door,s<0?-door:.156,threshold,3.453,.003,'edge')
  }
  f.reveal(x-inside*.5-.046,x+inside*.5+.046,threshold,3.454,.153,door,tint(hue,.61))
  f.slab(x,3.773,.1665,w,.614,.533,tint(hue,1.12),.012)
  f.part('metal',x,3.46,.107,inside,.023,.111,0x886d48)
  f.part('metal',x,4.026,.17,w,.027,.068,0x574935)
  thresholdParts(f,landing,0xa99c83,0x9d967d,34)
  f.glyph(x,3.797,.172,Math.min(3.90,inside-.15),.453,
    {zh:'恆基花園',pt:'JARDIM HANG KEI',ink:0xe3cf9d,style:'formal'})
  const numeral=x+(n===3?-1:1)*(w-pilaster)*.5
  f.glyph(numeral,2.40,.111,.419,.603,{zh:String(n),pt:'',ink:0xf6d69a,style:'number'})
  f.part('metal',numeral,1.423,.188,.278,.450,.062,0x918264)
  f.part('pane',numeral,1.484,.222,.202,.179,.021,0x3c433e)
  for(let i=0;i<3;i++)f.part('metal',numeral,1.308+i*.038,.229,.129,.016,.015,0x484741,24)
  f.part('stone',x,1.891,door-2.54,inside,3.464,.143,0x594c42)
  f.part('stone',x,.177,door-1.18,inside,.11,2.699,0x817665)
  f.part('paint',x,3.386,door-1.382,inside,.22,2.84,0x6f685d)
  for(let k=0;k<3;k++)f.part('lantern',x,3.276,door-2.13+k*.77,inside-.516,.041,.19,0xffe2b8,54)
  for(let i=0;i<4;i++){
    const u=x+inside*((i+.5)/4-.5)
    f.pane(u,1.811,door,inside/4,3.188)
    f.part('metal',u-inside*.125,1.816,door+.025,.053,3.198,.091,0x6a6151)
    f.part('metal',u,.306,door+.02,inside/4,.138,.081,0x918468)
    if(i===1||i===2)f.part('pipe',x+(i-1.5)*.262,1.414,door+.09,.037,.748,.037,0xc8aa71,42)
    f.part('pipe',u,3.403,-.692,.192,.082,.192,0x625749,53)
    f.part('lantern',u,3.353,-.692,.143,.022,.143,0xfde3bc,53)
  }
  f.part('metal',x,2.726,door+.04,inside,.08,.097,0x786655)
  f.obstacle(x,landing.block.d,inside,landing.block.depth)
  f.contact(start,end,ground+.004,.016,.99)
  f.wash(start,end,3.648,4.041,.175,'shadow')
  f.wash(x-inside*.5,x+inside*.5,threshold,3.447,door+.037,'edge')
  f.contact(start+pilaster,end-pilaster,ground+.005,.05,1.54,false,true)
  for(const s of [-1,1])plant(f,x+s*(inside*.5-.264),threshold,-.542,1.226,101+n*s)
}
export function retail(f:Face,westSide:boolean){
  const rows=shops(f.length,westSide)
  for(let i=0;i<rows.length;i++){
    const {start,end,kind,landing}=rows[i]
    if(kind==='lobby3'||kind==='lobby2')lobby(f,start,end,kind==='lobby3'?3:2,landing)
    else boutique(f,start,end,kind,i+(westSide?0:12),landing)
  }
}

export function carpark(f:Face){
  const width=f.length
  const {side,entries}=garages(width)
  const center=width-2*side
  for(const sideIndex of [0,1]){
    const landing=entries[sideIndex],x=landing.x
    const clear=landing.stone.width
    const hue=0xbebfb6
    for(const s of [-1,1]){
      const u=x+s*(side*.5-.176)
      cladding(f,u,.352,4.005,hue,.117)
      f.part('stone',u,1.771,-3.896,.305,3.515,7.944,0x696961)
      f.obstacle(u,-3.873,.354,7.999)
    }
    f.reveal(x-clear*.5,x+clear*.5,ground,3.196,.114,-7.91,hue)
    thresholdParts(f,landing,0x85877e)
    f.part('paint',x,1.674,-7.883,clear,3.349,.182,0x242922)
    f.part('stone',x,3.667,-.105,clear,.904,.442,hue)
    f.part('metal',x,3.624,.153,clear-.068,.708,.115,0x3d4039)
    f.part('metal',x,3.274,.153,clear-.026,.061,.235,0x8b897c)
    // No verified traffic direction. Keep the lettering at the atlas cell's aspect on the full-width fascia.
    f.glyph(x,3.637,.219,2.17,.599,
      {zh:'停車場',pt:'AUTO-SILO',ink:0xeddfbc,style:'address'})
    for(let i=0;i<4;i++){
      f.part('paint',x,2.952,-1.61*i-1.02,clear,.42,.243,0x706e60)
      f.part('lantern',x,2.727,-1.61*i-.984,2.14,.047,.087,0xffe6bd,52)
    }
    for(const s of [-1,1]){
      f.part('metal',x+s*(clear*.5-.14),.451,-3.899,.251,.661,7.67,0x77786a)
      for(let j=0;j<6;j++){
        f.part('paint',x+s*(clear*.5-.278),.544,-.639-j*1.20,.037,.329,.586,0xc2a14e,39)
      }
    }
    const gate=x+(sideIndex?1:-1)*1.742
    f.part('enamel',gate,.669,-2.584,.332,1.177,.477,0x8e4934,49)
    f.part('metal',gate,1.221,-2.584,.354,.154,.496,0x44413a,48)
    f.part('paint',x,1.148,landing.door,3.648,.088,.084,0xd0cab9)
    for(let i=0;i<6;i++)f.part('paint',x-1.53+i*.601,1.148,-2.499,.28,.091,.023,0x9d4432,50)
    // Hooded indicator, hanging clearance rail and yellow wall guards.
    const sideSign=sideIndex?1:-1
    const signal=x+sideSign*(clear*.5-.285)
    f.part('metal',signal,2.544,-.698,.407,.671,.235,0x343631,53)
    for(let i=0;i<2;i++){
      f.part('disc',signal,2.408+.279*i,-.556,.202,.058,.202,i===sideIndex?0x27675d:0xb4543d,46,0,Math.PI/2)
      f.part('metal',signal,2.532+.279*i,-.498,.264,.031,.24,0x373d38,35)
    }
    for(const sign of [-1,1]){
      f.part('pipe',x+sign*1.583,2.967,-.322,.019,.392,.019,0x464942,33)
      f.part('paint',x+sign*(clear*.5-.034),1.004,-.241,.082,1.659,.089,0x333631,49)
      for(let i=0;i<4;i++){
        f.part('paint',x+sign*(clear*.5-.034),.471+.356*i,-.185,.079,.161,.049,0xd5a451,43)
      }
    }
    f.part('paint',x,2.752,-.322,3.798,.097,.095,0xe4d297,50)
    for(let i=0;i<9;i++)f.part('paint',x-1.714+i*.428,2.752,-.266,.183,.101,.024,0x654e38,43,-.027)
    f.wash(x-clear*.5,x+clear*.5,ground+.02,3.197,-.237,'edge')
    f.wash(x-clear*.5,x+clear*.5,1.67,3.198,-1.356,'shadow')
    f.contact(x-clear*.5,x+clear*.5,ground+.027,-2.39,-.654)
    f.obstacle(x,landing.block.d,clear,landing.block.depth)
  }
  const mid=width*.5
  f.contact(side,width-side,ground+.005,.01,.80)
  f.wash(side,width-side,.562,3.212,-2.188,'edge')
  f.part('paint',mid,2.273,-2.322,center,4.02,.201,0x292e27)
  f.part('stone',mid,3.624,.014,center,.921,.24,0xbfbeb0)
  f.part('stone',mid,.391,.005,center,.607,.241,0xaaa99b)
  for(const sign of [-1,1]){
    const x=mid+sign*center*.341
    f.part('stone',x,.464,-.162,center*.318,.708,.969,0xbcbcb3)
    f.part('stone',x,.797,-.169,center*.330,.117,1.012,0xcdcbbd)
    for(let i=0;i<8;i++){
      const u=x+(i-3.5)*center*.0379
      plant(f,u,.823,-.146,1.146+.497*sample(i*41+sign),i*37+sign,false)
    }
  }
  f.obstacle(mid,-2.45,center,5.52)
  // The small scarlet cabinet against the wall is separate from the pavement kiosk.
  const cabinet=width-side-.425
  f.part('enamel',cabinet,.841,.271,.613,1.451,.315,0x9f372c)
  f.part('metal',cabinet,1.559,.271,.650,.068,.348,0x722824)
  f.part('metal',cabinet,.946,.43,.491,1.042,.029,0x9a2e27,52)
  f.part('paint',cabinet,1.277,.451,.309,.13,.018,0xe4c8a2,48)
  f.part('metal',cabinet-.173,.943,.474,.039,.126,.046,0xa69e89,39)
  f.obstacle(cabinet,.226,.682,.501,1.62,ground)
}

type Side={zh:string;pt:string;sign:number;ink:number;frame:number;room:Room;blind?:number}
// Small trades of the kind that fill the sides of a block. All invented.
const sides:readonly Side[]=[
  {zh:'永順布行',pt:'TECIDOS VENG SON',sign:0xa7322b,ink:0xf6e7b4,frame:0x5b5f5e,room:'tailor',blind:0xb23a31},
  {zh:'錦記燒臘',pt:'ASSADOS KAM KEI',sign:0xd8a02b,ink:0x7a1f17,frame:0x8b3a26,room:'dining'},
  {zh:'康和藥房',pt:'FARMÁCIA HONG WO',sign:0x1f7a57,ink:0xf4f6ec,frame:0xc9cfca,room:'pharmacy',blind:0x2b8a66},
  {zh:'小城洗衣',pt:'LAVANDARIA CIDADE',sign:0x2f6fa3,ink:0xf3f7fb,frame:0xd4d7d6,room:'tailor'},
  {zh:'海記粥麵',pt:'SOPA DE FITAS HOI KEI',sign:0xefe8d6,ink:0xa52a22,frame:0x7a5236,room:'dining',blind:0xc9b48a},
  {zh:'百樂文具',pt:'PAPELARIA PAK LOK',sign:0x35508f,ink:0xffe27a,frame:0x46515c,room:'gallery'},
  {zh:'晨光眼鏡',pt:'ÓPTICA AURORA',sign:0xe9ebe8,ink:0x20425c,frame:0x2e3436,room:'bank'},
  {zh:'葡式餅家',pt:'PASTELARIA DO LARGO',sign:0x6d3d25,ink:0xf3dfb4,frame:0x5a3a26,room:'cafe',blind:0x7c4a2e},
  {zh:'雲峰茶行',pt:'CASA DE CHÁ VAN FONG',sign:0x2f4a37,ink:0xe6cf92,frame:0x3a4a3d,room:'tailor'},
  {zh:'新馬髮廊',pt:'CABELEIREIRO SAN MA',sign:0x7c3a68,ink:0xf7e9f2,frame:0x9a9c9e,room:'salon'},
  {zh:'海星票務',pt:'BILHETES ESTRELA DO MAR',sign:0x3f6d8c,ink:0xf6efd2,frame:0xb4b8b8,room:'travel',blind:0x3f6d8c},
  {zh:'滿堂家電',pt:'ELECTRO MUN TONG',sign:0xd9571f,ink:0xffffff,frame:0x3c4043,room:'electro'},
  {zh:'福園小廚',pt:'COZINHA FOK YUEN',sign:0x8f1d22,ink:0xf2cf74,frame:0x5b2a22,room:'dining'},
  {zh:'仁愛牙科',pt:'CLÍNICA DENTÁRIA YAN OI',sign:0xdfe9ec,ink:0x1c6d86,frame:0xc4ccd0,room:'clinic'},
  {zh:'金葉士多',pt:'MERCEARIA FOLHA DE OURO',sign:0xe3b52c,ink:0x24522f,frame:0x67705f,room:'grocery',blind:0x3d7a48},
  {zh:'德記鐘錶',pt:'RELOJOARIA TAK KEI',sign:0x23272b,ink:0xd8bd78,frame:0x71603c,room:'bank'},
  {zh:'和平裁縫',pt:'ALFAIATARIA PAZ',sign:0xcfc4ad,ink:0x3a322b,frame:0x4e443a,room:'tailor',blind:0x5b5348},
  {zh:'南灣旅遊',pt:'VIAGENS PRAIA GRANDE',sign:0x1c86a8,ink:0xfff4c2,frame:0xd2d6d5,room:'travel'},
]
/** A narrow shop: three lights and a door under a lit sign, with a room behind. */
function sideShop(f:Face,rooms:Rooms,x:number,w:number,i:number){
  const s=sides[i%sides.length]!,l=x-w/2,r=x+w/2,turn=i%2?-1:1,sill=.42,head=3.02,wide=1.06
  const door=turn>0?r-wide/2-.05:l+wide/2+.05,a=turn>0?l:l+wide+.1,b=turn>0?r-wide-.1:r,m=(a+b)/2
  rooms.add((u,y,d)=>f.point(u,y,-d),l,r,.1,head,.1,3.9,s.room,i*17+3)
  f.part('stone',m,.1+(sill-.1)/2,-.02,b-a,sill-.1,.2,tint(s.frame,.7))
  f.part('stone',door,.06,.2,wide+.12,.12,.52,0xa9a69c)
  f.part('metal',x,head+.03,-.04,w,.09,.16,s.frame)
  for(const u of [l+.03,r-.03,turn>0?r-wide-.07:l+wide+.07])f.part('metal',u,(head+.1)/2,-.04,.07,head-.1,.14,s.frame)
  for(let k=1;k<3;k++)f.part('metal',a+(b-a)*k/3,(head+sill)/2,-.05,.045,head-sill,.1,s.frame)
  f.part('metal',door,2.32,-.05,wide,.05,.1,s.frame)
  f.part('metal',door-turn*wide*.36,1.2,.03,.035,.62,.05,0xc6b698,40)
  // Sign box, lit from under its front edge.
  f.part('enamel',x,3.6,.2,w,.86,.24,s.sign)
  f.part('metal',x,4.05,.2,w+.05,.05,.3,tint(s.sign,.55))
  f.glyph(x,3.6,.33,Math.min(w-.3,3.3),.76,{zh:s.zh,pt:s.pt,ink:s.ink})
  f.part('lantern',x,3.15,.17,w-.4,.03,.05,0xffe6bd,52)
  if(s.blind!==undefined){
    // A cloth blind on two arms, with a hanging edge in strips.
    const n=Math.max(6,Math.round(w/.42))
    for(let k=0;k<n;k++){
      const u=l+(k+.5)*w/n,tone=k%2?s.blind:0xeae4d3
      f.owner.sheet('trim').add(f.point(u-w/n/2,2.72,1.12),f.point(u+w/n/2,2.72,1.12),f.point(u+w/n/2,3.12,.12),f.point(u-w/n/2,3.12,.12),tone,undefined,[.92,.92,1,1])
      f.part('paint',u,2.64,1.12,w/n,.17,.02,tone)
    }
  }
  const mark={zh:s.zh,pt:s.pt,ink:s.ink}
  if(i%3!==1){
    // The same name on a box over the pavement, for whoever comes along it.
    const u=turn>0?l+.3:r-.3,y=4.62+.16*(i%2),b=f.basis(u,1.18,Math.PI/2),long=1.55
    f.part('enamel',u,y,1.18,.17,.5,long,s.sign)
    for(const e of [y+.27,y-.27])f.part('metal',u,e,1.18,.2,.04,long+.04,tint(s.sign,.5))
    for(const e of [.5,1.7])f.part('metal',u,y+.42,e,.035,.34,.035,0x5a5d5c)
    f.part('metal',u,y+.58,1.05,.045,.045,2,0x5a5d5c)
    b.glyph(0,y,.092,long-.1,.45,mark);f.basis(u,1.18,-Math.PI/2).glyph(0,y,.092,long-.1,.45,mark)
  }
  wares(f,s.room,i,m,(b-a)*.5)
  f.contact(l,r,ground+.005,-.006,.62)
}
/** What is put out on the pavement in the morning, close under the window. */
function wares(f:Face,room:Room,i:number,x:number,half:number){
  const at=x+(i%2?-1:1)*half*.45,floor=.02
  if(room==='cafe'||room==='gallery'||room==='grocery'){
    // Crates in two steps, each heaped with one colour.
    for(let k=0;k<3;k++)for(let j=0;j<2;j++){
      const u=at+(k-1)*.56,y=floor+.2+j*.26,d=.72-j*.3
      f.part('paint',u,y,d,.5,.2,.32,0x9a7a50,45)
      f.part('stone',u,y+.12,d,.43,.09,.26,[0xd9822b,0xb8332c,0x6f9a3a,0xe0c04a,0x8a5a9a,0xd4a06a][(k*2+j+i)%6]!,45)
    }
    f.obstacle(at,.56,1.72,.66,.6)
  }else if(room==='dining'){
    // A board with the dishes of the day, and stools stacked by the door.
    const board=f.basis(at,.62,i%2?.5:-.5)
    for(const s of [-1,1])board.part('paint',0,.5,s*.14,.56,.92,.03,0x2b302c,45,0,s*.2)
    for(let k=0;k<4;k++)board.part('paint',-.04+.03*(k%2),.72-k*.14,.19+.02*k,.34-.05*(k%3),.035,.012,k?0xe9e4d2:0xe2b84c,24,0,.2)
    for(let k=0;k<4;k++)f.part('disc',at+.75,.3+k*.1,.42,.32,.07,.32,k%2?0xc0392b:0xb5332a,45)
    f.obstacle(at,.62,.62,.42,.95);f.obstacle(at+.75,.42,.32,.32,.66)
  }else if(room==='tailor'){
    // A rail of clothes on wheels.
    for(const s of [-1,1])f.part('metal',at+s*.6,.72,.6,.03,1.42,.03,0x8b8f8f,45)
    f.part('metal',at,1.42,.6,1.23,.03,.03,0x8b8f8f,45)
    for(let k=0;k<9;k++)f.part('paint',at-.5+k*.125,1.0,.6,.05,.74-.08*(k%3),.42,[0x2f4f6f,0xb9b1a0,0x7c2f35,0xe5e0d2,0x3d5a45,0x9a7f55,0x262a30][(k+i)%7]!,45)
    f.obstacle(at,.6,1.26,.44,1.42)
  }
}
/** Service doors continue around the other three sides. Both front corners have a glass return. */
export function returnShops(f:Face,westSide:boolean,eastSide:boolean,rooms?:Rooms,from=0){
  let next=from
  const corner=westSide||eastSide
  const reserved=corner?Math.min(4.91,f.length*.43):0
  const length=f.length-reserved
  const offset=eastSide?reserved:0
  const count=Math.max(1,Math.round(length/5.94))
  if(corner){
    const x=westSide?f.length-reserved*.5:reserved*.5
    const p=westSide?profiles.west:profiles.east
    for(const s of [-1,1])cladding(f,x+s*(reserved*.5-.259),.518,3.966,p.wall,.124)
    const width=reserved-1.032
    f.reveal(x-width*.5,x+width*.5,ground+.472,3.062,.133,-.314,p.wall)
    f.part('stone',x,.341,.028,width,.504,.277,p.wall)
    f.part('stone',x,3.567,.033,width,1.005,.275,p.wall)
    f.glyph(x,3.576,.184,width-.193,.693,{zh:p.zh,pt:p.pt,ink:p.ink,style:'formal'})
    f.pane(x,1.851,-.298,width,2.541,0x94aaa8)
    f.part('paint',x,1.851,-.766,width,2.564,.081,0x423f32)
    for(let j=0;j<4;j++){
      const y=.754+.529*j
      f.part('metal',x,y,-.476,width-.128,.046,.354,0x887d62,48)
      f.part('lantern',x,y+.031,-.684,width-.163,.019,.034,0xffdfa9,40)
      for(let i=0;i<11;i++){
        const u=x-width*.433+i*width*.0868
        f.part('paint',u,y+.16,-.547,.197,.238,.132,i%3===0?0x806241:0x877f65,40)
        f.part('paint',u,y+.161,-.472,.129,.069,.024,i%2===0?0xbab295:0xd2bd91,32)
      }
    }
    f.wash(x-width*.5,x+width*.5,.59,3.093,-.235,'edge')
    f.contact(x-reserved*.5,x+reserved*.5,ground+.005,-.006,.674)
    for(let j=0;j<4;j++)f.part('metal',x-width*.5+width*j/3,1.845,-.256,.069,2.574,.082,0x9e9176)
    f.obstacle(x,-2.55,reserved,5.21)
  }
  for(let i=0;i<count;i++){
    const w=length/count,x=offset+(i+.5)*w
    if(w<.84)continue
    cladding(f,x-w*.5+.166,.331,3.981,0xb5b4a8,.088)
    f.part('stone',x+.173,3.586,.025,w-.33,1.00,.145,0x9b998c)
    if(rooms&&w>3.4&&i%4){sideShop(f,rooms,x+.166,w-.34,next++);f.obstacle(x,-2.707,w,5.414);continue}
    f.part('paint',x+.163,1.561,-.207,w-.312,3.07,.145,0x414642)
    if(i%4===0)roller(f,x+.172,1.606,w-.419,2.91,-.073,0x767771)
    else{
      f.part('pane',x+.164,1.647,-.072,w-.446,2.786,.094,0x536766)
      f.part('metal',x+.158,2.355,.012,w-.366,.042,.061,0x66675c)
      for(let j=1;j<4;j++)f.part('metal',x+.158+w*(j/4-.5),1.639,-.003,.062,2.912,.086,0x616462)
    }
    f.obstacle(x,-2.707,w,5.414)
  }
  return next
}
