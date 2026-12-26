import {DataTexture,Float32BufferAttribute,LinearFilter,LinearMipmapLinearFilter,RepeatWrapping,type BufferGeometry} from 'three'
import {Form,random,tau} from './furnish-form.ts'
import type {V} from './furnish-form.ts'
import type {FurnishingKind} from './furnish-layout.ts'

const green=0x155447,edge=0x34715e,deep=0x123b35,steel=0x8d918b
const iron=0x343c40,red=0xb72c29,darkRed=0x742a24,patina=0x574f3e
/** Cast metal with fine grain and occasional deeper pits, generated in object space. */
export function enamelTexture(){
  const rng=random(10851),n=96,pixels=new Uint8Array(n*n*4)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const t=i*tau/n,v=j*tau/n,variation=12*Math.sin(5*t+.52*Math.sin(v*4))*Math.cos(3*v)
    const k=(j*n+i)*4,pit=rng()<.032
    pixels[k]=Math.round(156+(rng()-.5)*52+variation-(pit?81:0))
    pixels[k+1]=Math.min(255,Math.round(222+(rng()-.5)*27-variation+(pit?21:0)))
    pixels[k+2]=pixels[k+3]=255
  }
  const tile=new DataTexture(pixels,n,n)
  tile.name='roma:powder-coat';tile.wrapS=tile.wrapT=RepeatWrapping
  tile.generateMipmaps=true;tile.minFilter=LinearMipmapLinearFilter;tile.magFilter=LinearFilter
  tile.needsUpdate=true;return tile
}
export function enamelUV(g:BufferGeometry){
  const p=g.getAttribute('position'),uv=new Float32Array(p.count*2)
  for(let i=0;i<p.count;i++){
    uv[i*2]=p.getX(i)*2.66+p.getZ(i)*1.937
    uv[i*2+1]=p.getY(i)*2.473+p.getZ(i)*.853
  }
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  return g
}

function pit(b:Form,d:Form,young:boolean){
  const w=young?1.18:1.26
  b.block(0,.006,0,w,.014,w,0x443b2c)
  const rim=young?0x33785c:0x82755e
  for(const side of [-1,1]){
    b.block(0,.018,side*(w/2-.03),w,.038,.058,rim)
    b.block(side*(w/2-.03),.018,0,.058,.038,w-.12,rim)
  }
  const seed=random(young?114:387)
  for(let i=0;i<23;i++){
    const x=(seed()-.5)*(w-.2),z=(seed()-.5)*(w-.2)
    d.block(x,.018,z,.029+seed()*.075,.012+seed()*.012,.019+seed()*.045,[0x6b583c,0x706245,0x9b784d,0x4e4a32][i%4])
  }
  if(!young)return
  for(let j=-8;j<=8;j++){
    const x=j*.061
    if(Math.abs(j)>2)d.block(x,.024,0,.023,.019,1.09,0x317b5b)
    else for(const side of [-1,1])d.block(x,.024,side*.378,.023,.019,.334,0x348665)
  }
  for(const side of [-1,1])d.block(0,.023,side*.215,1.084,.018,.026,0x28594d)
  const enamel=0x267953
  for(let i=0;i<3;i++){
    const a=i*tau/3+.41,x=Math.cos(a),z=Math.sin(a)
    const foot:V=[x*.548,.048,z*.548],top:V=[x*.102,1.633,z*.102]
    b.pipe(foot,top,.027,.024,enamel,6)
    b.block(foot[0],.061,foot[2],.116,.048,.103,edge)
    d.pipe([foot[0],.078,foot[2]],[foot[0],.111,foot[2]],.023,.023,iron,6)
    d.pipe(top,[x*.06,1.635,z*.06],.028,.023,iron,6)
  }
  b.column(0,0,[[1.575,.106],[1.604,.105],[1.653,.109],[1.687,.101]],deep,10)
  d.column(0,0,[[1.591,.109],[1.614,.114]],edge,10)
}
function bollard(b:Form,d:Form){
  b.column(0,0,[[.004,.11],[.047,.111],[.088,.077],[.49,.044],[.554,.067],
    [.621,.041],[.651,.032],[.668,.054],[.698,.059],[.729,.037],[.741,.008]],green,8)
  for(const y of [.079,.46,.517,.601]){
    const r=y<.1?.098:y<.512?.054:.06
    d.column(0,0,[[y,r],[y+.015,r+.003],[y+.024,r-.003]],y===.517?0x758b71:deep,10)
  }
  d.pipe([-.088,.03,.049],[-.089,.061,.049],.013,.013,steel,6)
}
/** Alternating link planes follow the sag between the outlet and the lower flange. */
function links(d:Form,k:number){
  const curve=(t:number):V=>[k*(.222-.119*t*t),.443-.557*t+.427*t*t,.112+.024*Math.sin(t*Math.PI)]
  const count=11
  for(let i=0;i<count;i++){
    const a=curve(i/count),b=curve((i+1)/count)
    const theta=Math.atan2(b[1]-a[1],b[0]-a[0])
    const arc:V[]=[]
    for(let j=0;j<=8;j++){
      const t=tau*j/8,along=.5+.678*Math.cos(t),lateral=Math.sin(t)*.0092
      const width=lateral*(i%2?.46:1)
      arc.push([a[0]+(b[0]-a[0])*along-width*Math.sin(theta),a[1]+(b[1]-a[1])*along+width*Math.cos(theta),
        a[2]+(b[2]-a[2])*along+lateral*(i%2?.985:-.115)])
    }
    d.line(arc,.0026,i%2?0x796341:patina,4)
  }
  d.pipe([k*.1,.311,.066],[k*.103,.311,.114],.012,.011,0x885031,6)
}
function hydrant(b:Form,d:Form){
  b.column(0,0,[[.001,.125],[.055,.125],[.077,.098],[.276,.092],[.297,.124],[.344,.121],[.37,.104],
    [.644,.119],[.68,.145],[.727,.146],[.765,.123],[.794,.082]],red,12)
  b.column(0,0,[[.788,.061],[.841,.06],[.848,.035]],darkRed,6)
  b.column(0,0,[[.672,.147],[.688,.151]],darkRed,12)
  b.pipe([-.229,.543,0],[.231,.543,0],.103,.103,red,12)
  for(const k of [-1,1]){
    b.pipe([k*.172,.543,0],[k*.222,.543,0],.138,.138,darkRed,12)
    b.pipe([k*.223,.543,0],[k*.26,.543,0],.122,.115,red,12)
    d.pipe([k*.259,.543,0],[k*.279,.543,0],.087,.084,0x953932,12)
    d.pipe([k*.274,.543,0],[k*.313,.543,0],.041,.04,0x833a2b,6)
    links(d,k)
    for(let i=0;i<8;i++){
      const a=i*tau/8
      const x=Math.cos(a)*.119,z=Math.sin(a)*.119
      if(k>0)d.pipe([x,.72,z],[x,.747,z],.013,.013,0x9c5141,6)
      d.pipe([k*.197,.543+x,z],[k*.226,.543+x,z],.012,.012,0x913125,6)
    }
  }
  b.pipe([0,.456,.055],[0,.456,.147],.068,.059,darkRed,10)
  d.pipe([0,.456,.146],[0,.456,.164],.042,.04,steel,6)
}
function bin(b:Form,d:Form){
  const paint=0x4c793e
  b.casting(0,0,[[.093,.419,.416,.057],[.126,.454,.456,.067],[.848,.551,.543,.052],[.911,.559,.564,.052]],paint)
  b.casting(0,-.008,[[.891,.576,.608,.051],[.917,.591,.626,.053],[.952,.581,.608,.063],[.974,.56,.583,.064]],0x345d33)
  b.casting(0,-.012,[[.966,.539,.561,.067],[.997,.513,.532,.079],[1.012,.431,.468,.062]],0x517b3e)
  for(const x of [-.15,-.051,.051,.15]){
    d.block(x,1.008,.006,.018,.018,.423,0x436a37)
  }
  b.block(0,.89,-.261,.551,.044,.087,0x304b29)
  for(const side of [-1,1]){
    b.pipe([side*.184,.097,-.209],[side*.265,.097,-.209],.094,.094,0x222723,10)
    d.pipe([side*.264,.097,-.209],[side*.27,.097,-.209],.039,.039,0x655f51,8)
    d.block(side*.168,.927,-.32,.049,.061,.116,deep)
    d.line([[side*.211,.21,.232],[side*.251,.871,.277]],.009,0x436636,5)
    d.block(side*.165,.066,.166,.064,.108,.072,0x384527)
  }
  d.pipe([-.23,.94,-.371],[.23,.94,-.371],.021,.021,0x30462a,7)
  d.block(0,.744,.274,.131,.028,.015,0x355926)
  d.block(0,.757,.279,.145,.014,.02,0x769056)
  d.block(0,.868,.283,.438,.025,.028,0x3d6033)
  for(const k of [-1,1])d.block(k*.184,.896,.297,.023,.054,.031,0x5a7d42)
  d.pipe([-.177,.904,.304],[.177,.904,.304],.011,.011,0x779153,7)
}
function meter(b:Form,d:Form){
  b.column(0,0,[[0,.082],[.045,.082],[.057,.059],[.89,.052],[1.032,.055]],0x3f4647,8)
  b.column(0,0,[[.073,.063],[.862,.061]],0xc49932,8)
  b.casting(0,0,[[.946,.172,.154,.025],[.971,.213,.161,.031],[1.308,.249,.209,.037],[1.363,.251,.211,.039]],0x353f43)
  b.casting(0,.003,[[1.337,.271,.223,.03],[1.368,.277,.229,.039],[1.416,.251,.213,.043],[1.435,.194,.178,.031]],0x262e31)
  b.block(0,1.249,.101,.197,.108,.023,0x252928)
  d.block(0,1.249,.114,.181,.091,.009,0x98ae95)
  d.block(0,1.183,.108,.177,.018,.013,0x212729)
  d.block(0,1.145,.101,.127,.033,.021,0x747879)
  d.block(0,1.145,.113,.115,.019,.009,0x131917)
  for(const x of [-.052,.052]){
    d.pipe([x,1.064,.086],[x,1.064,.101],.026,.026,0x151b1c,8)
    d.pipe([x,1.064,.1],[x,1.064,.114],.02,.018,x<0?0xc14f45:0x468958,8)
    d.block(x,1.064,.115,.019,.004,.003,0xdedcc5)
    if(x>0)d.block(x,1.064,.115,.004,.019,.004,0xdedcc5)
  }
  // Relief LCD segment bars and contactless reader, kept distinct from actual bay IDs and rates.
  const pixel=(x:number,y:number,w:number,h:number)=>d.block(x,1.25+y,.119,w,h,.0016,0x273931)
  for(const [x,segments] of [[-.046,'abcdef'],[.01,'fgbc'],[.051,'abged']] as const){
    for(const c of segments){
      const y=c==='a'?.024:c==='d'?-.024:c==='g'?0:c==='f'||c==='b'?.012:-.012
      if(c==='a'||c==='d'||c==='g')pixel(x,y,.021,.004)
      else pixel(x+(c==='e'||c==='f'?-.011:.011),y,.004,.021)
    }
  }
  for(const y of [-.011,.011])pixel(-.018,y,.005,.004)
  for(const s of [-1,1]){
    d.block(s*.121,1.245,.006,.009,.141,.112,0x343f41)
    for(let i=0;i<4;i++)d.block(s*.128,1.218+i*.021,.006,.009,.007,.076,0x161918)
    d.pipe([s*.114,1.105,.014],[s*.123,1.105,.014],.012,.012,0x838785,6)
  }
  d.block(0,1.218,-.104,.139,.114,.012,0x235383)
  for(const [x,y,w,h] of [[-.022,1.218,.014,.083],[.002,1.252,.05,.014],[.023,1.233,.012,.037],[.001,1.217,.049,.014]]){
    d.block(x,y,-.111,w,h,.005,0xdbdecd)
  }
  d.block(0,.888,.066,.163,.044,.025,0xdec55e)
}
/** An original brass and enamel relief. The reference supplies the red case silhouette only. */
function moonPanel(d:Form,s:number){
  const gold=0xd6ae6d,cream=0xeee3b2,teal=0x305f5c,ink=0x0f3b41
  const bar=(x:number,y:number,z:number,w:number,h:number,col:number)=>{
    d.block(x*s,y,z*s,w,h,.002,col)
  }
  const point=(x:number,y:number,z:number):V=>[s*x,y,s*z]
  function stroke(x:number,y:number,u:number,v:number,z:number,w:number,col:number){
    const length=Math.hypot(u-x,v-y),ix=-(v-y)*w/length,iy=(u-x)*w/length
    d.quad(point(x-ix,y-iy,z),point(u-ix,v-iy,z),point(u+ix,v+iy,z),point(x+ix,y+iy,z),col)
  }
  // Deep frame, an enamel field, sun rim, stepped harbour and folded sail.
  bar(0,.946,.352,.562,.878,gold);bar(0,.946,.355,.525,.845,ink)
  bar(0,.954,.357,.486,.807,teal)
  for(const [x,r,z,col] of [[.073,.125,.362,0xd89056],[.073,.111,.365,0xf4c16c]]){
    d.pipe(point(x,.931,z),point(x,.931,z+.001),r,r,col,24)
  }
  for(const [x,w,h] of [[-.198,.07,.071],[-.139,.044,.097],[-.107,.022,.16],[-.067,.051,.063],[-.018,.037,.105],[.033,.056,.049],[.181,.063,.072]]){
    bar(x,.805+h/2,.369,w,h,ink)
  }
  d.quad(point(-.173,.75,.374),point(.11,.75,.374),point(.165,.798,.374),point(-.22,.798,.374),0x132f38)
  d.quad(point(-.086,.82,.373),point(.054,.818,.373),point(-.009,.988,.373),point(-.086,1.051,.373),0xe7dcc1)
  d.quad(point(-.203,.82,.373),point(-.104,.816,.373),point(-.104,.999,.373),point(-.172,.923,.373),0xed9458)
  bar(-.095,.931,.378,.006,.291,gold)
  for(let i=0;i<4;i++){
    const y=.594+i*.043
    for(let j=0;j<9;j++){
      const x=-.217+j*.048
      const h=(n:number)=>Math.sin((n+i*.56)*1.57)*.009
      stroke(x,y+h(j),x+.048,y+h(j+1),.38,.004,i===3?gold:0x8bc1a8)
    }
  }
  // Hand-drawn 月光 and LUAR, oriented towards each pavement approach.
  const text=(x:number,y:number,scale:number,pairs:number[][])=>{
    for(const [a,b,c,e] of pairs)stroke(x+a*scale,y+b*scale,x+c*scale,y+e*scale,.38,.041*scale,cream)
  }
  text(-.161,1.185,.148,[[.15,.98,.87,.98],[.15,.99,.15,.35],[.15,.35,.03,0],[.15,.675,.83,.675],[.15,.37,.83,.37],[.866,1,.866,.032],[.866,.032,.649,.066]])
  text(.015,1.185,.148,[[.5,1.04,.5,.559],[.11,.934,.278,.687],[.88,.963,.701,.674],[.006,.536,.994,.536],[.372,.54,.295,.18],[.295,.18,.045,.002],[.619,.535,.619,.045],[.619,.045,.919,.045],[.919,.045,.96,.21]])
  const letters=[[[.05,1,.05,0],[.05,0,.76,0]],[[.04,1,.04,.14],[.04,.14,.185,0],[.185,0,.676,0],[.676,0,.81,.14],[.81,.14,.81,1]],
    [[.03,0,.424,1],[.424,1,.846,0],[.168,.377,.682,.377]],[[.045,0,.045,1],[.045,1,.703,1],[.703,1,.821,.874],[.821,.874,.821,.655],[.821,.655,.689,.516],[.689,.516,.045,.516],[.337,.516,.815,0]]]
  for(let i=0;i<4;i++)text(-.133+i*.071,1.096,.052,letters[i])
  for(const k of [-1,1]){
    bar(k*.296,.943,.365,.021,.944,0x8b632d)
    for(const y of [.519,1.373]){
      d.pipe(point(k*.296,y,.373),point(k*.296,y,.381),.008,.006,cream,6)
    }
    for(const y of [.672,1.226])d.column(k*.371,s*.314,[[y,.018],[y+.087,.018]],0x935344,6)
  }
}
function cabinet(b:Form,d:Form){
  // The slender freestanding red display is distinct from the building's wall cabinet.
  b.block(0,.099,0,.937,.203,.697,0x792827,.857,.612)
  b.block(0,1.037,0,.84,1.696,.61,0x98262a)
  b.block(0,1.913,0,1.324,.117,1.006,0xa22c30,1.212,.938)
  b.block(0,2.125,0,1.169,.335,.896,0x99242e,.134,.14)
  b.column(0,0,[[2.288,.091],[2.378,.067],[2.401,.031],[2.464,.03]],darkRed,8)
  b.column(0,0,[[2.448,.047],[2.482,.074],[2.52,.079],[2.551,.061],[2.575,.017]],0xc0b395,12)
  d.block(0,1.843,0,1.037,.045,.786,0x7a282b)
  d.block(0,1.885,0,1.251,.025,.934,0xd29659)
  d.block(0,.063,0,.962,.046,.719,0x623434)
  for(const s of [-1,1]){
    b.block(0,.945,s*.309,.638,.954,.044,0x5a2827)
    b.block(0,.948,s*.338,.578,.891,.022,0x849d78)
    moonPanel(d,s)
    for(let i=0;i<5;i++)d.block(0,1.542+.046*i,s*.319,.589,.026,.034,0x601f20)
    for(const t of [-1,1]){
      d.block(s*.422,1.011,t*.308,.034,1.656,.043,0x6b1d23)
      d.line([[s*.065,2.285,t*.065],[s*.582,1.958,t*.441],[s*.66,1.932,t*.498]],.017,0x781820,5)
    }
    for(const h of [.28,1.562,1.73])d.block(0,h,s*.327,.748,.022,.053,0x722123)
    d.block(s*.446,.992,.015,.046,1.665,.635,0x88242c)
    d.block(s*.474,.967,0,.019,.928,.365,0x803638)
    d.block(s*.489,1.275,0,.021,.119,.204,0xb09b6c)
  }
}
function singleArm(b:Form,d:Form,lit:Form){
  const pale=0x858b90
  b.column(0,0,[[0,.142],[.116,.146],[.169,.122],[1.04,.112],[1.128,.091],[7.715,.06],[7.95,.059]],pale,11)
  b.pipe([0,7.839,0],[0,7.873,1.889],.067,.041,pale,8)
  b.pipe([0,7.69,0],[0,7.858,.529],.031,.023,0x6e7376,6)
  b.block(0,7.843,2.052,.26,.138,.592,0x555e64,.21,.512)
  lit.block(0,7.765,2.069,.225,.035,.512,0xdce7de,.243,.54)
  d.block(0,.684,.106,.093,.442,.018,0x535a5b)
  d.block(0,.684,.117,.078,.417,.013,0x828382)
  for(const z of [1.864,1.98,2.103,2.23])d.block(0,7.743,z,.179,.011,.022,steel)
}
function twinLamp(b:Form,d:Form,lit:Form){
  b.column(0,0,[[0,.152],[.087,.152],[.151,.118],[.33,.096],[.758,.083],[.86,.068],[3.125,.049],[3.175,.084],
    [3.28,.072],[3.448,.045],[3.504,.026]],green,12)
  for(const s of [-1,1]){
    const x=s*.682
    b.pipe([0,3.241,0],[x,3.241,0],.033,.027,deep,8)
    const brace:V[]=[[0,2.901,0],[s*.234,3.011,0],[s*.401,3.099,0],[s*.545,3.202,0],[x,3.222,0]]
    b.line(brace,.019,green,6)
    d.line([[s*.171,3.201,0],[s*.184,3.155,0],[s*.126,3.12,0],[s*.067,3.136,0],[s*.064,3.202,0]],.013,green,6)
    b.column(x,0,[[3.193,.051],[3.249,.078],[3.319,.069],[3.411,.102]],green,8)
    lit.block(x,3.685,0,.191,.563,.191,0xc1cec1,.363,.363)
    for(const ix of [-1,1])for(const iz of [-1,1]){
      b.pipe([x+ix*.101,3.39,iz*.101],[x+ix*.183,3.974,iz*.183],.016,.015,green,5)
      d.pipe([x+ix*.101,3.39,iz*.101],[x+ix*.039,3.301,iz*.039],.012,.014,deep,5)
    }
    b.block(x,3.992,0,.451,.072,.451,deep,.446,.446)
    b.block(x,4.098,0,.413,.157,.413,green,.114,.114)
    d.block(x,4.046,0,.371,.024,.371,edge,.343,.343)
    b.column(x,0,[[4.175,.04],[4.215,.052],[4.273,.011]],green,8)
  }
  d.column(0,0,[[3.488,.027],[3.546,.073],[3.618,.056],[3.665,.01]],edge,10)
}
export function hardware(kind:FurnishingKind){
  const main=new Form(),detail=new Form(),light=new Form()
  if(kind==='tree'||kind==='sapling')pit(main,detail,kind==='sapling')
  else if(kind==='post')bollard(main,detail)
  else if(kind==='hydrant')hydrant(main,detail)
  else if(kind==='bin')bin(main,detail)
  else if(kind==='meter')meter(main,detail)
  else if(kind==='cabinet')cabinet(main,detail)
  else if(kind==='twin')twinLamp(main,detail,light)
  else singleArm(main,detail,light)
  return {body:main.geometry(),detail:detail.geometry(),bulb:light.empty?null:light.geometry()}
}
