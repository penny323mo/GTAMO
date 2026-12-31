import type {ShopName} from './shop-signs.ts'

/** What a shop sells. It decides the stock on the shelves and the furniture. */
export type Trade='cafe'|'noodles'|'pharmacy'|'grocer'|'bakery'|'books'|'clothes'|'shoes'|'electric'|'phones'|
  'hardware'|'property'|'salon'|'flowers'|'optician'|'pawn'|'fruit'|'tea'|'toys'|'laundry'
/** How the ground floor meets the pavement. */
export type Front='glazed'|'open'|'arcade'|'shut'
export type Shop=ShopName&{trade:Trade;front:Front;look:number;services:string[];tel:string}

// Invented house names. Any likeness to a real business is chance.
const houses:[string,string][]=[
  ['潮聲','CHIO SENG'],['藍橋','LAM KIO'],['晴灣','CHENG WAN'],['海月','HOI UT'],['雨巷','U HONG'],['白沙','PAK SA'],
  ['星渡','SENG TOU'],['燈河','TANG HO'],['曉嶼','HIO CHOI'],['赤灣','CHEK WAN'],['順泰隆','SON TAI LONG'],['恆祥','HANG CHEONG'],
  ['永福','WENG FOK'],['祥發','CHEONG FAT'],['金葉','KAM IP'],['松風','CHONG FONG'],['明苑','MENG UN'],['榮德','WENG TAK'],
  ['廣利源','KUONG LEI UN'],['新昌','SAN CHEONG'],['天和','TIN WO'],['麗影','LAI IENG'],['百匯','PAK WUI'],['大成','TAI SENG'],
  ['蓮溪','LIN KAI'],['東園','TONG UN'],['美倫','MEI LON'],['安瀾','ON LAN'],['寶光','POU KUONG'],['同心','TONG SAM'],
  ['信義','SON I'],['南屏','NAM PENG'],['鴻圖','HONG TOU'],['德興','TAK HENG'],['紫荊里','CHI KENG LEI'],['萬盛','MAN SENG'],['友誠','IAO SENG'],
]
const kinds:{zh:string;pt:string;trade:Trade;services:string[]}[]=[
  {zh:'冰室',pt:'CAFÉ',trade:'cafe',services:['早餐','奶茶','多士']},
  {zh:'藥房',pt:'FARMÁCIA',trade:'pharmacy',services:['中西成藥','配方','奶粉']},
  {zh:'五金',pt:'FERRAGENS',trade:'hardware',services:['水喉','電器','油漆']},
  {zh:'麵家',pt:'SOPA DE FITAS',trade:'noodles',services:['雲吞麵','牛腩','外賣']},
  {zh:'地產',pt:'IMOBILIÁRIA',trade:'property',services:['買賣','租務','按揭']},
  {zh:'鞋店',pt:'SAPATARIA',trade:'shoes',services:['男女裝鞋','運動鞋']},
  {zh:'餅家',pt:'PASTELARIA',trade:'bakery',services:['杏仁餅','蛋卷','手信']},
  {zh:'超市',pt:'SUPERMERCADO',trade:'grocer',services:['凍肉','飲品','雜貨']},
  {zh:'眼鏡',pt:'ÓPTICA',trade:'optician',services:['驗眼','配鏡']},
  {zh:'電器',pt:'ELECTRODOMÉSTICOS',trade:'electric',services:['冷氣','雪櫃','維修']},
  {zh:'生果',pt:'FRUTAS',trade:'fruit',services:['果籃','鮮榨果汁']},
  {zh:'書局',pt:'LIVRARIA',trade:'books',services:['文具','課本','影印']},
  {zh:'髮廊',pt:'CABELEIREIRO',trade:'salon',services:['剪髮','染髮','電髮']},
  {zh:'押',pt:'CASA DE PENHORES',trade:'pawn',services:['名錶','珠寶','金飾']},
  {zh:'花店',pt:'FLORISTA',trade:'flowers',services:['花束','花籃','盆栽']},
  {zh:'時裝',pt:'MODAS',trade:'clothes',services:['女裝','童裝','改衫']},
  {zh:'手機',pt:'TELEMÓVEIS',trade:'phones',services:['維修','充值','電話卡']},
  {zh:'茶莊',pt:'CASA DE CHÁ',trade:'tea',services:['普洱','鐵觀音','茶具']},
  {zh:'洗衣',pt:'LAVANDARIA',trade:'laundry',services:['乾濕洗','磅洗']},
  {zh:'玩具',pt:'BRINQUEDOS',trade:'toys',services:['模型','扭蛋']},
  {zh:'茶餐廳',pt:'RESTAURANTE',trade:'cafe',services:['碟頭飯','下午茶','外賣']},
  {zh:'參茸海味',pt:'PRODUTOS SECOS',trade:'tea',services:['花膠','鮑魚','燕窩']},
  {zh:'士多',pt:'MERCEARIA',trade:'grocer',services:['汽水','香煙','零食']},
  {zh:'粥品',pt:'CANJA',trade:'noodles',services:['生滾粥','腸粉','油器']},
  {zh:'燈飾',pt:'ILUMINAÇÃO',trade:'electric',services:['吊燈','光管','安裝']},
  {zh:'童鞋',pt:'CALÇADO INFANTIL',trade:'shoes',services:['校鞋','波鞋']},
  {zh:'西餅',pt:'PADARIA',trade:'bakery',services:['生日蛋糕','麵包']},
  {zh:'建材',pt:'MATERIAIS',trade:'hardware',services:['瓷磚','潔具','門鎖']},
  {zh:'影樓',pt:'FOTOGRAFIA',trade:'optician',services:['證件相','沖曬']},
  {zh:'旅行社',pt:'AGÊNCIA DE VIAGENS',trade:'property',services:['機票','酒店','簽證']},
  {zh:'內衣',pt:'LINGERIE E MALHAS',trade:'clothes',services:['襪','睡衣']},
  {zh:'美甲',pt:'MANICURE',trade:'salon',services:['美睫','修甲']},
  {zh:'電腦',pt:'INFORMÁTICA',trade:'phones',services:['維修','組裝','打印']},
  {zh:'鮮果',pt:'FRUTARIA',trade:'fruit',services:['椰子','榴槤']},
  {zh:'漫畫',pt:'BANDA DESENHADA',trade:'books',services:['雜誌','租書']},
  {zh:'中醫',pt:'MEDICINA CHINESA',trade:'pharmacy',services:['針灸','跌打','執藥']},
  {zh:'鐘錶',pt:'RELOJOARIA',trade:'pawn',services:['換電','維修']},
  {zh:'布藝',pt:'TECIDOS',trade:'clothes',services:['窗簾','度身訂造']},
  {zh:'甜品',pt:'SOBREMESAS',trade:'cafe',services:['芝麻糊','糖水']},
  {zh:'咖喱',pt:'CARIL',trade:'noodles',services:['牛筋腩','咖喱魚蛋']},
  {zh:'精品',pt:'LEMBRANÇAS',trade:'toys',services:['禮品','文創']},
]
export const variety=houses.length*kinds.length
const mod=(n:number,m:number)=>((n%m)+m)%m
const mix=(n:number)=>{n=Math.imul(n^(n>>>16),0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);return (n^(n>>>16))>>>0}

/** The shop at a place. It depends on the place alone, so a street keeps its
 * shops however the city is loaded, and the numbering is laid out so that no
 * name comes back anywhere near another shop that has it. */
export function shopAt(x:number,z:number):Shop{
  const ix=Math.round(x/3.5),iz=Math.round(z/3.5)
  const n=mod(ix*29+iz*1344,variety),house=houses[n%houses.length],kind=kinds[n%kinds.length],r=mix(n+1)
  const trade=kind.trade,open=trade==='fruit'||trade==='hardware'||trade==='grocer'&&r%3===0||trade==='flowers'&&r%2===0
  const front:Front=r%17===0?'shut':open?'open':r%5<2&&trade!=='pawn'?'arcade':'glazed'
  return {zh:house[0]+kind.zh,pt:kind.pt+' '+house[1],trade,front,look:(r>>>5)%14,services:kind.services,
    // No line in Macau begins with a nought.
    tel:'0'+(900+(r>>>9)%99)+' '+String((r>>>13)%10000).padStart(4,'0')}
}
