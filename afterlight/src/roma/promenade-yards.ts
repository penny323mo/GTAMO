import type {Form,V} from './furnish-form.ts'
import type {Plot} from './promenade-kit.ts'

/** A shallow folded steel roof with eaves, capping, visible end triangles and standing seams. */
function roof(p:Plot,eave:number,rise:number,slate:number,pale:number){
 const {width:w,depth:d,shell:s,metal:m,facing:f}=p
 const a=w/2+.222,r=eave+rise
 for(const k of [-1,1]){
  const end=-d/2+k*(d/2+.285)
  const tri:V[]=[[-a,eave,end],[a,eave,end],[a,r,-d/2],[-a,r,-d/2]]
  const tint=k<0?slate:pale
  if(k<0)tri.reverse()
  s.quad(tri[0],tri[1],tri[2],tri[3],tint)
  const low=tri.map(([u,y,v]):V=>[u,y-.114,v])
  s.quad(low[3],low[2],low[1],low[0],0x5c5d55)
  for(let j=0;j<4;j++){
   const n=(j+1)%4
   if(tri[j][2]===-d/2&&tri[n][2]===-d/2)continue
   s.quad(low[j],low[n],tri[n],tri[j],0x777b73)
  }
  const x=k*(w*.5-.045)
  const base:V=[x,eave-.199,-d*.5]
  const sides:V[]=[[x,eave-.199,-d],[x,r-.121,-d/2],[x,eave-.199,0]]
  if(k<0)sides.reverse()
  const ids=sides.map(v=>s.vertex(v,0xaba792))
  s.tri(ids[0],ids[1],ids[2])
  f.block(x,eave-.02,base[2],.136,.263,d+.12,0x978975)
  f.block(0,eave-.096,end,w+.55,.14,.131,0x635f53)
  const seams=Math.floor(w/.94)
  for(let i=0;i<=seams;i++){
   const u=(i/seams-.5)*w
   m.pipe([u,eave+.011,end],[u,r+.011,-d/2],.022,.021,tint,4,false)
  }
 }
 s.block(0,r+.023,-d/2,w+.57,.083,.262,0xc1b9a3)
}

function shutter(m:Form,f:Form,x:number,w:number,h:number,blue:number){
 f.block(x,h*.5+.02,.047,w+.293,h+.019,.132,0x293737)
 f.block(x,h*.5+.038,.136,w,h-.086,.079,blue)
 const rows=Math.floor(h/.155)
 for(let i=1;i<rows;i++){
  const y=i*h/rows
  m.quad([x-w*.497,y,.192],[x+w*.497,y,.192],[x+w*.497,y+.039,.238],[x-w*.497,y+.039,.238],0x84928c)
 }
 m.block(x,.119,.223,w-.09,.141,.087,0x414c4b)
 f.block(x,h+.121,.189,w+.59,.27,.441,0x8d8d79)
 for(const side of [-1,1]){
  f.block(x+side*(w*.5+.098),h*.5,.18,.193,h,.235,0x8d9488)
  m.line([[x+side*.31,.719,.191],[x+side*.31,.719,.307],[x+side*.31,.868,.307],[x+side*.31,.868,.191]],.018,0x414342,6)
 }
}

export function shed(p:Plot){
 const {width:w,depth:d,shell:s,metal:m,facing:f,lamps:l}=p
 const i=p.id-1026990113,short=i===0||i===4
 const h=[3.74,4.22,4.45,4.14,3.64][i],ridge=[.84,.97,1.01,.96,.91][i]
 const paint=[0xb8c0b5,0xb6aaa0,0xb5b7ad,0xd0bca3,0xa2b7b2][i]
 const trim=[0x6c807b,0x98725c,0x757d77,0x536f74,0x8f7862][i]
 s.block(0,-.018,-d/2+.43,w+.88,.121,d+2.47,0x9f9b8e)
 const apron=[3.68,3.07,3.02,3.54,3.42][i]
 s.block(0,-.037,-d/2+.918,w+1.01,.089,d+2*apron-1.836,0x928e82)
 for(let j=1;j<=5;j++)f.block((j/6-.5)*w,.0083,apron*.5+.753,.036,.006,apron-1.536,0x635f56)
 s.block(0,h*.5-.031,-d/2,w-.096,h-.065,d-.061,paint)
 s.block(0,.29,-d/2,w+.009,.513,d+.031,0x737772)
 p.solid(0,-d/2+.036,w-.05,d+.18,h)
 roof(p,h,ridge,[0xc5c1ad,0xc4c6b2,0xb1b2a6,0x8b5640,0xd5bb98][i],[0xcfc5ad,0xc9cabd,0xcbd1c4,0xcbbfa4,0xd6cdb8][i])
 const doors=short?1:2
 const pitch=w/(short?2.61:3.28)
 for(let j=0;j<doors;j++){
  const x=(j-(doors-1)/2)*pitch-(short?1.24:.59)
  shutter(m,f,x,short?4.87:5.246,h-.82,trim)
  f.block(x,h-.455,.38,short?5.68:6.13,.149,1.02,0x7a8179)
  l.block(x,h-.554,.644,1.27,.056,.104,0xffce83)
  for(const side of [-1,1]){
   const u=x+side*2.335
   m.pipe([u,h-.514,.861],[u,h-1.013,.084],.037,.037,0x697474,6,false)
  }
 }
 const entry=w*.5-1.717
 f.block(entry,1.171,.055,1.297,2.348,.162,0x404c4e)
 f.block(entry,1.15,.168,1.125,2.207,.093,trim)
 m.block(entry,1.639,.223,.753,.48,.026,0x36484b)
 for(let j=0;j<5;j++)m.block(entry,1.443+j*.102,.252,.746,.032,.054,0x78857b)
 m.block(entry-.41,1.118,.262,.172,.061,.127,0xbcb998)
 m.block(entry,2.492,.142,.42,.157,.058,0xe8d090)
 for(let j=0;j<=4;j++){
  const x=(j/4-.5)*(w-.24)
  f.block(x,h*.5,-d-.047,.103,h-.084,.089,trim)
  if(j===0||j===4)f.block(x,h*.5,.103,.13,h-.18,.206,trim)
 }
 for(const side of [-1,1]){
  const x=side*(w*.5+.054)
  const bays=Math.ceil(d/4.02)
  for(let b=0;b<bays;b++){
   const z=(b+.5)*-d/bays
   s.block(x,h-.857,z,.138,.782,d/bays-.49,0x4e6262)
   for(let k=0;k<5;k++)m.block(x+side*.076,h-1.166+k*.146,z,.136,.057,d/bays-.46,0x878c81)
  }
  for(let j=0;j<=bays;j++)s.block(x,1.82,-d*j/bays,.195,3.514,.145,trim)
  for(const z of [.218,-d-.216]){
   m.line([[x,h+.01,z],[x,h-.174,z],[x+.089*side,h-.315,z],[x+.089*side,.205,z],[x+.266*side,.13,z]],.05,0x6a7372,7)
  }
 }
 // Low ventilation hood on two of the roofs, each set independently of the other bays.
 if(!short&&i!==2){
  f.block(-.22*w,h+ridge+.099,-d/2,2.12,.43,.912,0x616e6a)
  f.block(-.22*w,h+ridge+.347,-d/2,2.43,.104,1.07,0xb4b5ac)
  for(let j=0;j<3;j++)m.block(-.22*w,h+ridge+j*.104,-d/2+.47,2.02,.044,.06,0xa6aa9b)
 }
}


/** Transportable bundles above timber bearers. The underlying pad stays accessible. */
function girders(p:Plot,x:number,z:number,length:number,n:number,layers:number,rust:number){
 const {shell:s,facing:f,metal:m}=p
 const pitch=.384,depth=n*pitch,top=.201+.314*layers
 const direction=x<0?-1:1
 for(const j of [-1,0,1]){
  f.block(x+length*j*.36,.128,z,.217,.154,depth+.26,0x795338)
  m.block(x+length*j*.36,.212,z,.151,.038,depth+.05,0xc6884a)
 }
 // The distant mass is recessed so that the close-range channels remain physically hollow.
 s.block(x,.5*(top+.22),z,length-.734,top-.22,depth-.27,rust)
 p.solid(x,z,length+.08,depth+.2,top+.05)
 for(let i=0;i<n;i++){
  const dz=z+(i-(n-1)/2)*pitch
  const edge=i===0||i===n-1,jog=.035*((i+layers)%3)*direction
  const color=[rust,0xbc622e,0xa74425,0xb5663e,0x934c30][(i+layers)%5]
  for(let j=0;j<layers;j++){
   const y=.24+j*.314
   if(edge||j===layers-1){
    f.block(x+jog,y+.121,dz,length,.241,.051,0x743621)
    f.block(x+jog,y,dz,length,.05,.343,color)
    f.block(x+jog,y+.25,dz,length,.055,.343,color)
   }else for(const side of [-1,1]){
    const u=x+jog+side*(length/2-.25)
    f.block(u,y+.12,dz,.522,.24,.053,0x843925)
    f.block(u,y+.247,dz,.522,.048,.339,color)
    f.block(u,y,dz,.522,.044,.339,color)
   }
  }
 }
 for(const side of [-1,1]){
  const u=x+side*.327*length
  m.block(u,top+.032,z,.054,.043,depth+.044,0x455150)
  for(const k of [-1,1])m.block(u,(top+.21)*.5,z+k*(depth/2+.029),.054,top-.149,.036,0x465252)
 }
}

/** A low corrugated job box, rollers and recessed locking hardware. */
function locker(p:Plot,x:number,z:number,w:number,depth:number){
 const {shell:s,facing:f,metal:m}=p
 const h=2.44
 s.block(x,h*.5+.069,z,w,h,depth,0x528486)
 p.solid(x,z,w,depth,h+.11)
 s.block(x,h+.084,z,w+.13,.124,depth+.09,0x809b99)
 const n=Math.round(w/.235)
 for(let i=0;i<=n;i++){
  const u=x+w*(i/n-.5)
  for(const k of [-1,1])f.block(u,1.31,z+k*(depth/2+.034),.104,2.242,.112,0x618e8f)
 }
 for(const k of [-1,1]){
  const u=x+k*(w/2+.049)
  for(const side of [-1,1]){
   const dz=z+side*depth*.235
   f.block(u,1.31,dz,.084,2.171,depth*.45,0x356668)
   for(const t of [-1,1]){
    const v=dz+t*.292
    m.pipe([u+k*.079,.26,v],[u+k*.079,2.346,v],.024,.024,0xb5b8af,7)
    m.block(u+k*.093,.989,v,.08,.058,.34,0x8c9f98)
   }
  }
  m.block(u,1.281,z,.123,2.35,.086,0xa8b9b0)
 }
}

export function yard(p:Plot){
 const {width:w,depth:d,shell:s,facing:f,metal:m,lamps:l}=p
 const east=p.id===1026990111
 // Landuse=construction includes both earlier, unnamed building outlines. No occupied floor claim.
 s.block(0,-.019,-d*.5,w+.216,.127,d+.273,0xab9b86)
 for(let i=0;i<8;i++)f.block(w*(i/8-.5),.051,-d*.5,.036,.017,d-.2,0x7e7162)
 const screen=east?0x688f95:0x748990
 const bays=Math.floor(w/2)
 for(let j=0;j<bays;j++){
  const u=w*((j+.5)/bays-.5),width=w/bays
  s.block(u,1.09,-d+.164,width-.019,2.07,.084,screen)
  f.block(u,.216,-d+.238,width-.047,.182,.069,0xcfc7ac)
  m.block(u+width*.5-.046,1.16,-d+.253,.091,2.252,.139,0x657579)
  for(let k=0;k<5;k++)m.block(u+width*(k/5-.463),1.156,-d+.215,.068,1.707,.051,0x8fa4a0)
  if(j%4===1){
   m.block(u,1.69,-d+.237,.382,.36,.067,0x324c57)
   l.block(u,1.696,-d+.292,.296,.243,.117,0xface84)
  }
 }
 s.block(0,2.146,-d+.145,w+.039,.106,.188,0x496575)
 p.solid(0,-d+.168,w,.32,2.21)
 if(east){
  for(let i=0;i<3;i++){
   const x=(i-1)*10.32
   girders(p,x,-1.93,9.58,7,3+i,0xbd5526)
   girders(p,x+.11,-5.474,9.16,7,4+(i+1)%3,0xad492a)
  }
 }else{
  locker(p,-5.15,-8.72,6.08,2.57)
  girders(p,3.89,-8.52,9.37,9,5,0xa25333)
  girders(p,-4.89,-3.52,7.22,8,4,0xc87035)
  girders(p,3.75,-3.61,8.32,8,3,0xa34a29)
 }
 for(const side of [-1,1]){
  const x=side*(w*.5-.363)
  const extent=east?1.12:1.37
  f.block(x,.131,-extent,.463,.195,.436,0x8b8270)
  m.pipe([x,.18,-extent],[x,1.262,-extent],.086,.085,0xd99531,11)
  for(const y of [.42,.79,1.097])m.pipe([x,y,-extent],[x,y+.13,-extent],.089,.089,0x443e36,11,false)
  p.solid(x,-extent,.33,.33,1.27)
 }
}
