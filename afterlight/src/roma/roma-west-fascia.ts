import {imprint,bladeText} from './roma-west-ink.ts'
import {aqua,gold,milk,red,type Mark} from './roma-west-type.ts'
import type {Front} from './roma-west-corners.ts'

const south:Mark[]=[
  {zh:'清水花店',pt:'FLORES ÁGUA CLARA'},
  {zh:'燕子餅家',pt:'PASTELARIA ANDORINHA',ink:gold},
  {zh:'西岸眼鏡',pt:'ÓPTICA DA MARGEM',ink:aqua},
  {zh:'新港茶室',pt:'CASA DE CHÁ DO PORTO'},
  {zh:'青鳥畫室',pt:'ATELIÊ PÁSSARO AZUL'},
  {zh:'和豐文具',pt:'PAPELARIA WO FUNG',ink:gold},
]
const north:Mark[]=[
  {zh:'銀河五金',pt:'FERRAGENS GALÁXIA'},
  {zh:'藍橋照相館',pt:'FOTO PONTE AZUL'},
  {zh:'羅馬冰室',pt:'CAFÉ ROMA',ink:gold},
  {zh:'南星工程',pt:'OBRAS ESTRELA DO SUL',ink:aqua},
]
const avenueSouth:Mark[]=[
  {zh:'永和電器',pt:'ELECTRO WENG WO',ink:'#652b1f'},
  {zh:'風信工房',pt:'OFICINA DO VENTO',ink:gold},
  {zh:'琴海樂器',pt:'MÚSICA DO MAR'},
  {zh:'銀峰洋服',pt:'ALFAIATE SILVA'},
]
const avenueNorth:Mark[]=[
  {zh:'森森影室',pt:'FOTO BOSQUE'},
  {zh:'鏡湖文具',pt:'PAPELARIA DO LAGO',ink:aqua},
  {zh:'星月工藝',pt:'ARTES LUA E ESTRELA'},
]
const lounge:Mark={zh:'潮月酒廊',pt:'BAR MARÉ DA LUA',ink:'#ffb58c'}
const agency:Mark={zh:'海藍置業',pt:'AZUL IMÓVEIS',style:'banner'}
const service:Mark={zh:'物業服務',pt:'SERVIÇOS IMOBILIÁRIOS',ink:aqua,style:'banner'}

export function fascia(s:Front,a:number,w:number,i:number){
  const {f,pink,avenue,metal}=s
  if(i<2){
    if(pink){
      // The same corner lounge turns onto both streets. One title and
      // one short inscription on each return, below the black stone band.
      const secondary=avenue?i===1:i===0
      imprint(s,a,4.37,.344,w-.29,.668,secondary?{zh:'潮月',ink:gold,style:'banner'}:lounge)
    }else{
      metal.face(f,a-w*.5+.058,a+w*.5-.058,3.561,4.257,.558,0x24698a)
      imprint(s,a,3.905,.558,w-.301,.672,i?service:agency)
    }
    return
  }
  if(avenue&&i===2){
    if(pink){
      imprint(s,a,6.511,.632,.583,.583,{zh:'B',style:'stamp',ink:'#603c24'})
      imprint(s,a,5.125,.522,w*.924,.795,{zh:'東南亞花園',pt:'TONG NAM AH JARDIM',style:'formal',ink:'#533421'})
    }else imprint(s,a,4.565,.924,w*.933,1.093,{zh:'建興龍廣場',pt:'PRAÇA KIN HENG LONG',ink:gold,style:'formal'})
    return
  }
  const mark=avenue?(pink?avenueSouth:avenueNorth)[i-3]:(pink?south:north)[i-2]
  if(!mark)return
  if(avenue&&pink&&i===4)imprint(s,a,5.534,.248,w*.814,.748,mark)
  else{
    const awning=i%4===1||i===4
    imprint(s,a,awning?4.322:4.103,.545,w-.223,awning?.396:.692,awning?{zh:mark.zh,ink:mark.ink,style:'banner'}:mark)
  }
  if(avenue&&i===(pink?5:3))
    bladeText(s,a+w*.39,6.58,1.04,.24,.806,2.618,{zh:mark.zh,style:'vertical',ink:pink?milk:gold})
}

const tea:Mark[]=[
  {zh:'南風小館',pt:'CASA VENTO SUL',ink:aqua},
  {zh:'月光珠寶',pt:'OURIVESARIA LUAR',ink:'#653729'},
  {zh:'竹灣茶室',pt:'CHÁ DA BAÍA',ink:gold},
]
export function counterMark(s:Front,a:number,w:number,i:number){
  if(s.pink){
    imprint(s,a,3.861,.501,w*.748,.903,tea[i-8]);return
  }
  if(i===8){
    imprint(s,a,4.161,.447,w-.154,.696,{zh:'興海閣',pt:'PRAÇA KIN HENG LONG',ink:gold,style:'formal'})
  }else if(i===7){
    imprint(s,a,3.895,.501,w-.481,.853,{zh:'潮禾海鮮',pt:'MARISCO MARÉ DE JADE',ink:milk})
    bladeText(s,a-w*.5+.21,3.873,1.343,.15,1.519,.853,{zh:'潮禾',pt:'MARISCO',ink:red,style:'neon'})
  }else if(i===6){
    imprint(s,a,3.872,.501,w-.257,.939,{zh:'松月燒臘',pt:'ASSADOS LUA E PINHO',ink:gold,style:'banner'})
    imprint(s,a-.66,.721,.29,w*.535,.632,{zh:'燒鴨雙拼',pt:'PATO ASSADO E DUAS CARNES',ink:milk})
  }
}
