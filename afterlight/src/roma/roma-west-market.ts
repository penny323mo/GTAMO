import {at,rnd,Sheet,tone} from './west-kit.ts'
import {imprint,bladeText} from './roma-west-ink.ts'
import {aqua,gold,type Mark} from './roma-west-type.ts'
import {room} from './west-panes.ts'
import type {RoomKind} from './shop-rooms.ts'
import type {Row} from './roma-west-garden.ts'
import {goldArcade} from './roma-west-arches.ts'

const brass=0xa38452,red=0xb82021

function recess({f,b,metal}:Row,a:number,w:number,colour:number,back:number){
  b.panel(f,a,2.357,-1.76,w,4.737,.148,back,'reveal')
  b.panel(f,a,.133,-.611,w,.26,2.069,0x898079)
  b.panel(f,a,3.85,-.598,w,.281,2.223,colour)
  b.panel(f,a,3.691,-.632,w*.723,.051,.247,0xffdaa1,'lit')
  for(const sign of [-1,1]){
    const x=a+sign*(w/2-.162)
    b.panel(f,x,2.341,-.642,.324,4.704,2.334,colour)
    metal.trim(f,x,2.24,.551,.088,4.085,.056,tone(colour,1.36))
  }
}

function blade(s:Row,a:number,top:number,w:number,h:number,colour:number,mark:Mark,offset=.474){
  const {b,f,metal}=s
  b.panel(f,a,top-h/2,w/2+offset,.196,h,w,colour,'alloy')
  for(const y of [top+.046,top-h-.053])metal.trim(f,a,y,w+offset+.028,.232,.079,w+offset+.143,0x3a3633)
  bladeText(s,a,top-h*.5,w/2+offset,.196,w-.069,h-.104,mark)
}

export function brassLobby(s:Row,a:number,w:number){
  const {b,f,metal,trim}=s
  recess(s,a,w,0x896b40,0xb5a583)
  b.panel(f,a,1.906,.046,w-.667,3.26,.051,0x756444,'shop')
  b.panel(f,a,5.88,.187,w-.017,4.701,.38,0x9d7e50,'alloy')
  b.panel(f,a,5.819,.414,w*.804,3.419,.131,0xc9c1b0)
  for(let i=0;i<17;i++)trim.trim(f,a+(i-8)*w*.055,5.991,.415,.043,4.253,.08,brass)
  for(const k of [-1,1]){
    for(let i=0;i<4;i++)metal.trim(f,a+k*(w*.305+i*.111),1.929,.274,.062,3.347,.162,brass)
    metal.trim(f,a+k*.36,1.461,.196,.04,.84,.121,brass)
  }
  const x=a+.786
  b.panel(f,x,.51,-.428,.361,.521,.393,0x868171)
  for(let j=0;j<9;j++)b.beam(at(f,x,.621,-.449),at(f,x+(rnd(4+j)-.5)*.914,1.146+rnd(83+j)*.663,-.408),.076,j%2?0x526343:0x345037,'reveal')
  imprint(s,a,6.384,.479,w*.732,1.144,{zh:'瓷光藝廊',pt:'GALERIA DA LUZ',ink:'#644422',style:'formal'})
  blade(s,a+w*.391,5.422,1.072,1.378,0x6d593d,{zh:'藝廊',ink:gold,style:'vertical'})
  for(const k of [-1,1])metal.trim(f,a+w*.391,4.723,1.046+.512*k,.219,1.369,.049,0x927651)
}

export function foodCounter(s:Row,a:number,w:number){
  const {b,f,metal,trim}=s
  recess(s,a,w,red,0x6b2b23)
  b.panel(f,a,4.697,.243,w-.008,3.086,.558,red)
  b.panel(f,a,3.716,.567,w-.352,.548,.153,0x416b5c)
  b.panel(f,a,5.789,.57,w-.216,.128,.193,0xd39149,'lit')
  b.panel(f,a,3.264,.488,w-.524,.117,.287,0xffdf91,'lit')
  const u=a+.41
  b.panel(f,u,.621,-.076,2.283,.823,1.174,0x344b3e)
  b.panel(f,u,1.033,.29,2.455,.096,1.344,0x928a76,'alloy')
  b.panel(f,u,1.086,.214,2.198,.032,.911,0xb7a27b)
  // Heat lamps, a rolled service rail, ochre backsplash and a raised menu surround.
  b.panel(f,u,1.918,-.875,2.316,1.614,.073,0x70402b,'reveal')
  b.panel(f,u,1.888,-.432,2.22,1.244,.112,0x30261f,'alloy')
  imprint(s,u,1.888,-.376,2.154,1.179,{zh:'今日小菜',style:'menu'})
  b.panel(f,u,2.872,-.181,2.242,.093,.721,0x965530,'alloy')
  b.panel(f,u,1.088,.958,2.462,.026,.045,0xcfc5ad,'alloy')
  for(let k=0;k<3;k++){
    const x=u+(k-1)*.718
    metal.trim(f,x,2.687,.218,.029,.374,.033,0x675650)
    metal.trim(f,x,2.483,.294,.232,.106,.264,0x503c33)
    b.panel(f,x,2.432,.181,.138,.031,.188,0xffd28d,'lit')
  }
  imprint(s,a,4.852,.522,w-.418,1.374,{zh:'三橋小食',pt:'CASA TRÊS PONTES',style:'banner'})
  imprint(s,a,3.709,.644,w-.641,.429,{zh:'燒鴨 雙拼 牛肉麵',ink:gold,style:'dishes'})
  imprint(s,u,.669,.511,1.842,.483,{zh:'外賣自取',pt:'PARA LEVAR'})
  for(const sign of [-1,1]){
    const x=a+sign*1.936
    trim.trim(f,x,1.891,.56,.267,1.894,.093,0x882b24)
    imprint(s,x,1.891,.56,.246,1.652,{zh:sign>0?'外賣自取':'今日小菜',ink:gold,style:'vertical'})
  }
  for(const k of [-1,1]){
    const x=u+k*1.043
    metal.trim(f,x,.628,.838,.067,.775,.074,0xa4977d)
    metal.trim(f,x,2.068,.721,.048,1.946,.059,0xa58e6a)
    b.panel(f,x,3.083,.387,.097,.091,.741,0xe0a856,'lit')
    b.panel(f,a+1.926*k,.455,.556,.276,.462,.124,0x3a83aa)
  }
  // Original countertop props. Rings, curved sides, a ceramic rim and an
  // inset serving are modelled separately, without a food photograph.
  const dishes=new Sheet()
  for(let j=0;j<3;j++)for(let i=0;i<5;i++){
    const x=u+(i-2)*.374+.026*rnd(i*35+j),z=.626-j*.348+.019*rnd(i+j),y=1.102
    const colour=[0xbe7a33,0xca9636,0x679044,0xaa582d,0xdcb352][(i+2*j)%5]
    const p=(k:number,r:number,h:number)=>at(f,x+r*Math.cos(k*Math.PI/6),y+h,z+r*Math.sin(k*Math.PI/6))
    for(let k=0;k<12;k++){
      const patch=(r:number,h:number,t:number,q:number,c:number)=>dishes.quad(p(k,r,h),p(k,t,q),p(k+1,t,q),p(k+1,r,h),c)
      patch(.088,0,.147,.072,0xf1e3ca)
      patch(.147,.072,.157,.101,0x556253)
      patch(.157,.101,.137,.109,0xf6e6cd)
      patch(.137,.109,.129,.08,0xd1c3a7)
      patch(.129,.08,.049,.112,tone(colour,.76+.54*rnd(k+17*i+51*j)))
    }
    for(let k=0;k<12;k+=2)dishes.quad(p(k+2,.05,.112),p(k+1,.05,.112),p(k,.05,.112),p(k,0,.126),colour)
    for(let k=0;k<6;k++){
      const t=j*311+i*31+k,angle=k*Math.PI/3+.47*rnd(t)
      const point=(u:number,v:number,h:number)=>at(f,x+u*Math.cos(angle)-v*Math.sin(angle),y+h,z+u*Math.sin(angle)+v*Math.cos(angle))
      const h=.13+rnd(t+93)*.008
      dishes.quad(point(.009,0,.12),point(.044,.018,h),point(.077,0,.095),point(.049,-.019,h),k%3?0xe4b460:0x5e7636)
    }
  }
  s.finish(dishes,'tableware')
  blade(s,a-w*.401,4.111,1.427,.918,0xaf372a,{zh:'三橋小食',pt:'TRÊS PONTES',style:'small'},.858)
}

function shutter({f,b,metal,trim}:Row,a:number,w:number){
  b.panel(f,a,1.893,.052,w,3.64,.148,0x383e42,'reveal')
  b.panel(f,a,.779,.137,w-.171,1.068,.073,0x737273,'alloy')
  for(let i=0;i<29;i++){
    const y=.299+i*.109
    trim.trim(f,a,y,.239,w-.17,.041,.065,i<9?0x53545a:0x817f7a)
  }
  for(let i=-3;i<=3;i++)metal.trim(f,a+i*w*.122,2.405,.201,.032,2.138,.053,0x646361)
  for(const k of [-1,1]){
    b.panel(f,a+(w/2-.189)*k,2.168,.142,.381,4.336,.784,0x9f9d98)
    metal.trim(f,a+(w/2-.162)*k,.36,.55,.368,.368,.119,0x564e44)
  }
  b.panel(f,a,.133,.266,w,.252,.605,0x615856)
}

function windowShop(s:Row,a:number,w:number,colour:number,kind:RoomKind){
  const {f,b,metal,trim}=s
  recess(s,a,w,colour,0x635340)
  b.panel(f,a,1.78,.127,w-.683,3.14,.067,0x476165,'shop')
  b.panel(f,a,3.838,.181,w,1.087,.645,colour)
  b.panel(f,a,3.21,.163,w-.412,.081,.463,0xded4bd,'lit')
  room(s,a,w-.7,.24,3.16,.161,kind)
  for(let i=-1;i<=1;i++)metal.trim(f,a+i*(w-.628)*.294,1.77,.221,.063,3.127,.184,0x877a65)
  for(let i=0;i<2;i++)trim.trim(f,a,.994+i*.617,-.492,w-.959,.059,.405,0xab9065)
}

export function counterSide(s:Row){
  const {f,b,atX,metal}=s,mid=f.l/2
  b.panel(f,mid,8.749,.036,f.l,8.685,.176,0x999890)
  if(f.l<5)shutter(s,mid,f.l)
  else{
    windowShop(s,atX(-103.697),5.309,0x665456,'studio')
    windowShop(s,atX(-108.906),5.138,0x787e81,'estate')
    imprint(s,atX(-103.697),3.833,.504,4.922,.824,{zh:'印象工房',pt:'OFICINA IMPRESSÃO'})
    imprint(s,atX(-108.906),3.833,.504,4.672,.836,{zh:'青帆置業',pt:'IMÓVEIS VELA AZUL',ink:aqua})
    blade(s,atX(-108.19),4.814,1.152,.87,0x3f4987,{zh:'青帆',pt:'IMÓVEIS',style:'small'})
    for(let j=0;j<4;j++)shutter(s,atX(-113.98-j*4.987),4.986)
  }
  const end=f.l<5?f.l:20.264
  b.panel(f,end/2,4.056,.445,end,1.177,.426,0x344fb2)
  if(f.l>=5)imprint(s,end/2,4.058,.658,8.192,1.018,{zh:'西灣商行',pt:'COMÉRCIO BAÍA OESTE',style:'banner'})
  metal.trim(f,end/2,3.479,.692,end,.056,.323,0xc5bbb3)
  b.panel(f,end/2,3.43,.616,end-.14,.038,.086,0xffcd7c,'lit')
  const n=Math.max(1,Math.round(f.l/4.82)),pitch=f.l/n
  for(let j=0;j<n;j++){
    const x=pitch*(j+.5)
    b.panel(f,x,8.018,.179,pitch-.49,5.889,.217,j%2?0x515854:0x424e52,'window')
    for(const k of [-1,0,1])metal.trim(f,x+k*pitch*.22,8.046,.363,.069,5.98,.156,0x99948a)
    b.panel(f,x,8.348,.34,pitch-.221,.37,.432,0x8d877b)
    metal.trim(f,x,5.038,.414,pitch-.078,.145,.443,0x5a554c)
  }
  b.panel(f,mid,12.77,.18,f.l,1.412,.473,0xb6af9f)
}

export function goldSide(s:Row){
  const {f,b,metal,atX}=s,mid=f.l/2
  b.panel(f,mid,8.45,.067,f.l,7.648,.266,0xa58e82)
  s.tile.face(f,0,f.l,4.66,11.948,.205,0xab9488)
  for(let k=0;k<Math.floor(f.l/.84);k++){
    const x=.412+k*.84
    s.tile.trim(f,x,12.545,.561,.67,.229+rnd(k)*.366,.439,tone(0x344033,rnd(11*k)*.62+.721))
  }
  b.panel(f,mid,12.699,.193,f.l,.887,.685,0x59534e,'reveal')
  b.panel(f,mid,11.95,.458,f.l,.195,.551,0x777565)
  if(f.l<5){
    windowShop(s,mid,f.l,0x6ba0ad,'books')
    for(let k=0;k<4;k++)b.panel(f,mid,5.131+k*1.419,.525,f.l,1.294,.87,0x9d7d70)
    return
  }
  windowShop(s,atX(-99.29),6.84,0x83534d,'tailor')
  windowShop(s,atX(-104.78),4.145,0x747679,'studio')
  goldArcade(s,atX(-112.77),11.78)
  windowShop(s,atX(-121.46),5.554,0x557e95,'music')
  windowShop(s,atX(-127.259),6.066,0x7298a4,'travel')
  imprint(s,atX(-99.29),3.81,.504,5.182,.879,{zh:'海星洋服',pt:'ALFAIATE ESTRELA DO MAR'})
  imprint(s,atX(-104.78),3.84,.504,3.927,.903,{zh:'九號設計',pt:'DESIGN NOVE'})
  imprint(s,atX(-121.46),3.86,.504,5.271,.934,{zh:'晴禾琴室',pt:'ESCOLA DE PIANO'})
  imprint(s,atX(-127.259),3.86,.504,5.795,.949,{zh:'水色旅遊',pt:'VIAGENS ÁGUA AZUL'})
  imprint(s,atX(-126.553),6.918,.361,2.665,3.683,{zh:'東南亞商業中心',ink:gold,style:'office'})
  const back=atX(-99.29)
  b.panel(f,back,6.491,.319,6.39,3.871,.255,0x6d504c)
  b.panel(f,back,6.51,.461,5.941,3.226,.117,0x878181,'window')
  for(let j=0;j<8;j++)metal.trim(f,back+(j-3.5)*.773,6.487,.582,.044,3.246,.132,0x56585b)
  s.tile.trim(f,atX(-104.792),6.75,.518,3.634,4.52,.311,0xa8a9a1)
  const x=atX(-121.34)
  b.panel(f,x,6.952,.228,5.091,3.801,.176,0x393730,'window')
  b.panel(f,x,5.149,.366,5.439,1.136,.326,0xb8b5a7)
  b.panel(f,atX(-126.553),6.879,.239,2.834,4.035,.244,0x714043)
  for(let j=0;j<6;j++)metal.trim(f,x+(j-2.5)*.785,7.185,.402,.064,3.346,.165,0x4d4843)
}
