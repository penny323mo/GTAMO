import type {Group} from 'three'
import type {Building} from '../world/types.ts'
import {finishInk,imprint} from './roma-west-ink.ts'
import {finishRooms,room} from './west-panes.ts'
import {aqua,gold,type Mark} from './roma-west-type.ts'
import type {RoomKind} from './shop-rooms.ts'
import {westGarden} from './roma-west-garden.ts'
import {westCorners} from './roma-west-corners.ts'
import {edges,layer} from './sightline-kit.ts'
import type {Batch,Edge,Inventory,Library} from './sightline-kit.ts'

const china=[0xcfc6bc,0xd5d1c9,0xd6d1c6,0xc4bdb5,0xc9bfb4]
const grey=[0xbabcb6,0xc0c2c3,0xb2b6b3,0xc2c2bb,0xacaeae]
const glass=[0x24343a,0x426368,0x314347,0x242a30,0x394b4c,0x648381,0x657774]
const stone=0x918c83,iron=0x565753,offWhite=0xd7d5c8
const front=(f:Edge)=>f.v<-.85 && f.x> -20
const alongStreet=(f:Edge,pink:boolean)=>pink?f.u<-.85&&f.z<11:f.u>.85&&f.z> -19

// Invented tenants for the long side elevations, each with the goods its name promises.
const tenants:readonly (readonly [RoomKind,Mark])[]=[
  ['books',{zh:'滿月書店',pt:'LIVRARIA LUA CHEIA'}],
  ['cafe',{zh:'晨光咖啡',pt:'CAFÉ AURORA',ink:gold}],
  ['travel',{zh:'海風旅遊',pt:'VIAGENS BRISA',ink:aqua}],
  ['flowers',{zh:'小島花藝',pt:'FLORES DA ILHA'}],
  ['tea',{zh:'松風茶行',pt:'CHÁ DO PINHAL',ink:gold}],
  ['tailor',{zh:'四季洋服',pt:'ALFAIATE QUATRO ESTAÇÕES'}],
  ['optician',{zh:'白鴿眼鏡',pt:'ÓPTICA POMBA BRANCA',ink:aqua}],
  ['music',{zh:'潮聲琴行',pt:'MÚSICA DA MARÉ'}],
  ['photo',{zh:'星光攝影',pt:'FOTO ESTRELA',ink:gold}],
  ['estate',{zh:'雲岸置業',pt:'IMÓVEIS NUVEM',ink:aqua}],
]
const awnings=[0x8c3b34,0x2f5d63,0x5a4a72,0x8a6a2f,0x35597f,0x4f6b3f]

function shop(b:Batch,d:Batch,f:Edge,pink:boolean,tenanted:boolean){
  if(f.l<1)return
  const width=f.l,mid=width/2
  const inner=alongStreet(f,pink)
  const major=front(f)||inner
  const wall=pink?0x9c9995:0x8a8881
  b.wall(f,mid,.105,width+.025,.65,13.55)
  b.panel(f,mid,7.09,.081,width,5.02,.19,wall)
  b.panel(f,mid,2.36,-1.13,width,4.72,.22,0x282928,'reveal')
  b.panel(f,mid,.184,.21,width,.368,.43,0x51504c)
  const count=Math.max(1,Math.round(width/(major?5.38:7.25))),pitch=width/count
  const opening=pitch-.57
  if(opening<.25)return
  for(let j=0;j<count;j++){
    const a=(j+.5)*pitch
    const nearCorner=Math.abs(f.x+f.u*a)>26||Math.abs(f.z+f.v*a)>29?false:true
    const cornerShop=pink&&nearCorner
    const sign=!pink&&nearCorner
    const dark=cornerShop?0x201e22:j%3===0?0x273438:0x273536
    const trading=tenanted&&major&&!cornerShop,n0=j+(pink?0:6)+(inner?3:0)
    const fascia=trading?awnings[n0%6]!:sign?0xaca0b3:cornerShop?0x352d2f:[0x846157,0x575d62,0x8b8b7a,0x4c7873,0x82625b][j%5]
    b.panel(f,a,2.37,.207,opening,4.19,.091,dark,major?'shop':'window')
    if(major){
      const warm=j%3!==1
      b.panel(f,a,2.04,-.84,opening,3.62,.133,warm?0x685040:0x334042,'reveal')
      b.panel(f,a,3.13,-.74,opening*.86,.089,.24,warm?0xc5ab82:0xc3c5c3,'lit')
      b.panel(f,a,1.09,-.63,opening-.18,.098,.68,0x6a6156)
      b.panel(f,a,1.52,-.9,opening-.26,.66,.18,warm?0x784d39:0x5b6f6e)
      for(const side of [-1,1])b.panel(f,a+side*(opening/2-.02),1.93,-.439,.116,3.38,1.318,iron,'alloy')
      const door=a+(j%2===0?.2:-.2)*opening
      d.panel(f,door,1.52,.352,.059,.62,.129,0xb0a28c,'alloy')
      d.panel(f,a,2.92,.266,opening,.072,.121,0x89837e,'alloy')
    }
    b.panel(f,a,7.25,.205,opening,3.84,.087,pink?0x292932:0x414344,'window')
    b.panel(f,a,4.26,.39,opening+.12,cornerShop?.72:1.47,.34,fascia,cornerShop?'reveal':'masonry')
    b.panel(f,a,9.45,.272,pitch,.315,.3,pink?0xbda8a3:0xa8a792)
    b.panel(f,a,11.27,.038,pitch-.03,3.28,.14,pink?0xcfaea5:0xcebf94)
    const n=pitch>4.1?2:1
    for(let k=0;k<n;k++)b.panel(f,a-pitch/2+(k+.5)*pitch/n,11.36,.16,pitch/n*.67,1.68,.13,glass[(k+2*j)%7],'window')
    if(!major)continue
    for(let s=0;s<3;s++)d.panel(f,a+opening*(s-1)/4,7.26,.277,.073,3.89,.091,iron,'alloy')
    for(const h of [6.41,7.62,8.48])b.panel(f,a,h,.288,opening,.07,.076,iron,'alloy')
    for(const p of [-.21,.21])d.panel(f,a+p*opening,1.92,.28,.079,3.39,.113,0x77746d,'alloy')
    if(cornerShop){
      b.panel(f,a,1.13,.295,opening-.14,1.02,.055,0x316462)
      b.panel(f,a,3.62,.338,opening,.17,.2,0x353638,'alloy')
    }else{
      b.panel(f,a,3.43,.66,opening+.22,.097,1.01,sign?0x645578:0x696a61,'alloy')
      d.panel(f,a,3.36,.967,opening-.22,.055,.086,0xe6d7ae,'lit')
      if(j%3===1&&!trading)for(let k=0;k<9;k++)d.panel(f,a,1.39+k*.182,.274,opening-.13,.165,.095,0x777e75,'alloy')
    }
    if(trading){
      const [kind,mark]=tenants[n0%tenants.length]!
      room({b,f},a,opening-.02,.38,3.37,.253,kind)
      imprint({b,f},a,4.27,.56,Math.min(opening-.3,2.9),.8,mark)
    }
    if(sign){
      d.panel(f,a,3.735,.568,opening-.2,.076,.04,0x524359)
      d.panel(f,a,4.779,.568,opening-.2,.076,.04,0x524359)
    }
  }
  for(let k=0;k<=count;k++){
    const a=k===0?.155:k===count?width-.155:k*pitch
    b.panel(f,a,4.77,.29,k===0||k===count?.31:.59,9.48,.28,major?wall:stone)
    if(major)for(const h of [.86,4.78,9.03])d.panel(f,a,h,.436,.52,.024,.018,0x625d57)
  }
  b.panel(f,mid,13.18,.18,width,.42,.39,pink?0xccb5ab:0xc4b582)
}

function condenser(d:Batch,f:Edge,a:number,y:number,seed:number){
  const c=seed%2?0x999889:0xaea998
  d.panel(f,a,y,.471,.798,.55,.446,c,'alloy')
  d.panel(f,a-.078,y,.701,.47,.41,.029,0x5a605b,'reveal')
  d.panel(f,a,y-.324,.465,.954,.055,.615,iron,'alloy')
  for(const dx of [-.26,-.115,.03,.16])d.panel(f,a+dx,y,.73,.022,.433,.027,0xb6b3a9,'alloy')
}

function bars(d:Batch,f:Edge,a:number,y:number,w:number){
  for(let i=0;i<7;i++)d.panel(f,a-w/2+w*i/6,y,.534,.029,1.02,.034,iron,'alloy')
  for(const h of [-.47,.47])d.panel(f,a,y+h,.524,w+.11,.041,.052,iron,'alloy')
  d.panel(f,a,y-.51,.331,w+.18,.092,.588,0x777069)
}

function residential(b:Batch,d:Batch,item:Building,pink:boolean,start:number,corners:ReturnType<typeof westCorners>){
  const h=item.height??55.1,rows=(item.levels??16)-3
  const step=(h-start-.52)/rows
  const wall=pink?0xd0c8bc:0xb7b9b7
  b.polygon(item.points,start,h,wall)
  for(const f of edges(item.points)){
    if(corners.home(f,item.id,start,h,rows))continue
    const major=front(f)||alongStreet(f,pink)
    // Keep the actual L-shaped courtyard and roof setback. No shopfronts on party walls.
    if(f.l<2.3)continue
    const n=Math.max(1,Math.round(f.l/(major?3.21:4.65))),pitch=f.l/n
    if(major){
      b.panel(f,f.l/2,h-.226,.109,f.l,.43,.381,pink?0xa06565:0xc4b58c)
      b.panel(f,f.l/2,h-.034,.181,f.l,.068,.338,0xd7d2bf)
    }
    for(let row=0;row<rows;row++){
      const floor=start+row*step
      const y=floor+step*.55
      if(!major){
        // Sparse openings on side elevations; individual fittings are unresolved.
        if(f.l>5)for(let j=0;j<n;j++)b.panel(f,(j+.5)*pitch,y,.032,pitch*.49,1.34,.092,glass[(j+row)%5],'window')
        continue
      }
      const band=pink?row===4||row===9:row%3===1
      b.panel(f,f.l/2,floor+.313,.115,f.l,band?.536:.622,.288,band?(pink?0x995f62:0xcebc87):wall)
      if(band)b.panel(f,f.l/2,floor+.54,.232,f.l,.097,.301,pink?0x814e53:0xafa374)
      for(let j=0;j<n;j++){
        const a=(j+.5)*pitch
        const seed=(Math.imul(j+7,577)+Math.imul(row+4,811)+item.id)%997
        const bay=(j+2)%5===0||j%7===4
        const w=pitch*(bay?.845:((j%3===0)?.56:.51)),wh=bay?1.58:1.37
        const reveal=bay?.218:.132,paint=(pink?china:grey)[(seed+j)%5]
        if(bay)b.panel(f,a,floor+step*.547,.124,pitch-.165,step-.58,.274,pink?0xd1aca3:0xb5b49e)
        // Panes are behind projecting returns, cornices, sills and the occasional cage.
        const shade=seed%12===0?'lit':'window'
        b.panel(f,a,y,reveal+.067,w,wh,.066,bay?glass[1+(seed%6)]:glass[seed%5],shade)
        b.panel(f,a,y-wh*.5-.075,reveal+.131,w+.253,.145,.369,seed%4?paint:stone)
        b.panel(f,a,y+wh*.5+.047,reveal+.114,w+.245,.115,.328,paint)
        const jamb=(pitch-w)/2
        b.panel(f,a-w*.5-jamb*.5,y,.068,jamb-.035,wh+.267,.225,paint)
        b.panel(f,a+w*.5+jamb*.5,y,.068,jamb-.035,wh+.267,.225,paint)
        d.panel(f,a,y,reveal+.125,.051,wh,.055,bay?offWhite:0x666662,'alloy')
        if(bay)d.panel(f,a,y+.41,reveal+.129,w,.038,.059,offWhite,'alloy')
        if(seed%7===2||bay&&seed%4===0)bars(d,f,a,y-.306,w*.937)
        else if(seed%5===2||seed%7===4)condenser(d,f,a+w*.34,y-wh*.5-.34,seed)
      }
    }
  }
}

function office(b:Batch,item:Building,pink:boolean,bottom:number,garden:ReturnType<typeof westGarden>){
  const high=item.height??(pink?87.2:84.5)
  b.polygon(item.points,garden&&pink?4.58:bottom,high,pink?0x4c8493:0x577b7b,'window')
  for(const f of edges(item.points)){
    if(f.l<2.2||garden?.officeFront(f,high))continue
    const bays=Math.max(1,Math.round(f.l/(pink?1.72:3.26)))
    if(pink){
      // The mirrored office block has a champagne lower curtain, blue crown and dark portico.
      const base=13.4,apex=high*.649
      b.panel(f,f.l/2,(base+apex)/2,.047,f.l,apex-base,.129,0xb3a78e,'bronze')
      b.panel(f,f.l/2,4.1,.05,f.l,8.2,.19,0x20272a,'window')
      b.panel(f,f.l/2,10.45,.095,f.l,4.5,.251,0x8e7770)
      b.panel(f,f.l/2,8.21,.34,f.l,.28,.72,0x96714f,'alloy')
      for(let i=0;i<bays;i+=4)b.panel(f,(i+.5)*f.l/bays,4.09,.196,.72,8.17,.73,0x3a3939)
      for(let i=0;i<bays;i++){
        const width=f.l/bays,top=apex+(i>2&&i<bays-4?9.4:0)+(Math.abs(i-bays/2)<3?8.2:0)
        if(top>apex)b.panel(f,(i+.5)*width,(apex+top)/2,.047,width,top-apex,.123,0x8e978c,'window')
      }
    }
    for(let i=0;i<=bays;i++){
      const thick=!pink&&(i===0||i===bays||i%6===0)
      const floor=pink?13.2:bottom
      b.panel(f,i*f.l/bays,(floor+high)/2,thick?.2:.133,thick?.57:.097,high-floor,thick?.5:.16,thick?0x9c9181:0x495358,'alloy')
    }
    const divisions=pink?38:19,begin=pink?13.24:bottom
    for(let j=0;j<divisions;j++)b.panel(f,f.l/2,begin+(high-begin)*(j+.5)/divisions,.125,f.l,.082,.19,pink?0x4a5556:0x6b7b74,'alloy')
    b.panel(f,f.l/2,high-.47,.258,f.l,.918,.58,pink?0x838475:0x9a947f)
    if(bottom===0)b.wall(f,f.l/2,.028,f.l,.58,high)
  }
}

export function west(parent:Group,lib:Library,data:Inventory,pink:boolean){
  const base=data.get(pink?328757047:328757027)
  const homes=pink?[328757044,192179943]:[192179954,334133641]
  const tower=data.get(pink?192179976:192179982)
  if(!base&&!tower&&!homes.some(id=>data.has(id)))return
  const group=layer(parent,pink?'tong-nam-ah':'kin-heng-long')
  const b=lib.batch(group,'residences'),detail=lib.batch(group,'residences',[-20,pink?19:-24,105])
  const corners=westCorners(b,detail,pink),garden=westGarden(b,pink,base,tower)
  const top=base?.height??(pink?13.6:13.5)
  // Shops only move in where the block stands at its surveyed corner.
  const [cx,cz]=pink?[-15.3,8.3]:[-13.7,-16.3]
  const tenanted=typeof document!=='undefined'&&!!base?.points.some(([x,z])=>Math.hypot(x-cx!,z-cz!)<1)
  if(base){
    if(garden)garden.platform(top)
    else b.polygon(base.points,4.58,top,pink?0xb7a393:0xada58c)
    for(const f of edges(base.points))if(!corners.shop(f)&&!garden?.baseFront(f))shop(b,detail,f,pink,tenanted)
  }
  for(const id of homes){
    const home=data.get(id)
    if(home)residential(b,detail,home,pink,top,corners)
  }
  corners.finish()
  if(tower)office(b,tower,pink,!pink&&base?top:0,garden)
  garden?.finish()
  finishInk(b);finishRooms(b)
}
