/** The far walls of the Rua de Roma shops, seen straight on, and the bills stuck
 * on their glass. Drawn here from simple shapes; no photograph is used. */
import {drawGoods,type Goods} from '../city/goods-picture.ts'
import {dice,stockWall,wares} from '../city/shop-stock.ts'
import type {Trade} from '../city/trades.ts'
import type {RoomKind} from './shop-rooms.ts'

export const wallSheet={w:2048,h:1842,across:3,down:6} as const
const cw=wallSheet.w/wallSheet.across,ch=wallSheet.h/wallSheet.down
type C=CanvasRenderingContext2D
const {box,shelves,text,room,screen,carton}=wares
/** Cell of a wall in the sheet's own units, 0 to 1 with v upwards. */
export const wallCell=(i:number)=>{const x=i%wallSheet.across,y=Math.floor(i/wallSheet.across);return [x/wallSheet.across,1-(y+1)/wallSheet.down] as const}

const same:Partial<Record<RoomKind,Trade>>={cafe:'cafe',optician:'optician',estate:'property',tea:'tea',books:'books',tailor:'clothes',flowers:'flowers',hardware:'hardware',pharmacy:'pharmacy'}
// Each is drawn on 512 by 256.
const own:Partial<Record<RoomKind,(c:C,r:()=>number)=>void>>={
  travel(c,r){room(c,'#dcecef','#a9a294');const places=[['東京','#f2b46a','#7d93b8'],['曼谷','#7cc4e0','#e9b23c'],['里斯本','#5fa9d8','#d8683c'],['沖繩','#8fd6e4','#2f9a8c'],['巴黎','#c9a4cf','#5b4a78']] as const
    places.forEach(([name,sky,ink],i)=>{const x=14+i*98,g=c.createLinearGradient(0,34,0,120);g.addColorStop(0,sky);g.addColorStop(1,'#fdf0d2');box(c,x-3,31,94,122,'#f8f6ef',.05);c.fillStyle=g;c.fillRect(x,34,88,92);c.fillStyle=ink
      c.beginPath();c.moveTo(x,126);for(let k=0;k<=8;k++)c.lineTo(x+k*11,126-14-r()*44);c.lineTo(x+88,126);c.fill();text(c,name,x+44,140,17,'#26343c')})
    box(c,10,176,492,58,'#2f7f8a');c.fillStyle='#f4ead0';c.fillRect(10,176,492,7);for(let i=0;i<4;i++)screen(c,r,60+i*116,146,44,30)},
  bank(c){room(c,'#e5e2d9','#bcb5a5');c.fillStyle='#24409c';c.fillRect(0,24,512,38);text(c,'客戶服務   SERVIÇO AO CLIENTE',256,44,21,'#fff')
    for(let i=0;i<4;i++){const x=12+i*124;box(c,x,78,114,150,'#c9c0ae');c.fillStyle='#8fb0bd';c.fillRect(x+6,96,102,66);c.fillStyle='rgba(255,255,255,.35)';c.beginPath();c.moveTo(x+6,96);c.lineTo(x+52,96);c.lineTo(x+20,162);c.lineTo(x+6,162);c.fill()
      c.fillStyle='#24409c';c.fillRect(x,164,114,8);box(c,x+42,80,30,15,'#111',.05);text(c,String(i+1),x+57,88,13,'#ff7a5c')}},
  watches(c,r){room(c,'#4a3a30','#4b3b30');for(let i=0;i<5;i++){const x=10+i*100;box(c,x,28,92,132,'#1b1613');const g=c.createRadialGradient(x+46,34,3,x+46,70,86);g.addColorStop(0,'rgba(255,232,180,.85)');g.addColorStop(1,'rgba(255,214,140,0)');c.fillStyle=g;c.fillRect(x,28,92,132)
      for(let j=0;j<3;j++){c.fillStyle='#b9975a';c.fillRect(x+4,66+j*42,84,3);for(let k=0;k<4;k++){const u=x+15+k*21,v=52+j*42;c.fillStyle=r()<.5?'#e8c872':'#d8dde0';c.beginPath();c.arc(u,v,8,0,7);c.fill();c.fillRect(u-3,v-14,6,28);c.fillStyle='#fbf8ee';c.beginPath();c.arc(u,v,5.5,0,7);c.fill();c.strokeStyle='#222';c.lineWidth=1;c.beginPath();c.moveTo(u,v-4);c.lineTo(u,v);c.lineTo(u+3,v+1);c.stroke()}}}
    box(c,8,176,496,58,'#6b4a34');c.fillStyle='#f4ead2';c.fillRect(14,182,484,20);for(let x=24;x<490;x+=22){c.fillStyle=r()<.5?'#d9b04a':'#c6ccd0';c.beginPath();c.arc(x,192,5,0,7);c.fill()}},
  music(c,r){room(c,'#e7dcc8','#8d6a48');c.fillStyle='#8a6a48';c.fillRect(0,34,512,5);for(let i=0;i<11;i++){const x=28+i*45,ink=['#b5702f','#8a3f1f','#d9a45a','#2f2420','#7c1f1f'][Math.floor(r()*5)]!
      c.fillStyle='#4a3020';c.fillRect(x-2.5,42,5,62);c.fillRect(x-5,38,10,14);c.fillStyle=ink;for(const [y,q] of [[108,13],[128,17]] as const){c.beginPath();c.arc(x,y,q,0,7);c.fill()}c.fillStyle='#1d1512';c.beginPath();c.arc(x,114,5,0,7);c.fill();c.fillStyle='#e9e2d0';c.fillRect(x-.8,44,1.6,84);c.fillStyle='rgba(255,255,255,.28)';c.fillRect(x-11,120,4,14)}
    for(let i=0;i<3;i++){const x=14+i*166;box(c,x,172,150,60,'#231b18');c.fillStyle='#f7f4ea';c.fillRect(x+6,186,138,12);c.fillStyle='#16120f';for(let k=0;k<23;k++)if(k%7!==2&&k%7!==6)c.fillRect(x+10+k*6,186,3,7)}},
  photo(c,r){room(c,'#e9e7e2','#6f675e');for(let j=0;j<3;j++)for(let i=0;i<8;i++){const x=10+i*62,y=24+j*48;box(c,x,y,56,43,'#2a2623',.1);screen(c,()=>j%2?.95:.2+r()*.2,x+2,y+2,52,39)}
    box(c,8,176,496,58,'#d9d3c6');for(let k=0;k<13;k++){box(c,18+k*37,184,28,19,'#26282b',.2);c.fillStyle='#7d8b94';c.beginPath();c.arc(32+k*37,194,6.5,0,7);c.fill();c.fillStyle='#14171a';c.beginPath();c.arc(32+k*37,194,3.5,0,7);c.fill()}},
  studio(c,r){room(c,'#f0ede6','#a08a6c');for(let i=0;i<6;i++){const x=10+i*83,h=78+r()*40,t=['#ffffff','#26282b','#c9b48c','#e0563f','#2f6f8f'][Math.floor(r()*5)]!;box(c,x,28,74,h,t,.1)
      for(let k=0;k<5;k++){c.fillStyle=['#e0563f','#2f6f8f','#f0b63a','#3f7a52','#fff'][Math.floor(r()*5)]!;r()<.5?(c.beginPath(),c.arc(x+14+r()*46,44+r()*(h-32),5+r()*11,0,7),c.fill()):c.fillRect(x+6+r()*36,36+r()*(h-26),12+r()*20,4+r()*12)}}
    shelves(c,r,8,158,240,74,3,20,carton,'#cfc8ba','#8b8375');for(let i=0;i<3;i++){box(c,262+i*82,164,72,68,'#d3d6d6');c.fillStyle='#2b3134';c.fillRect(270+i*82,172,34,14);c.fillStyle='#fff';c.fillRect(266+i*82,196,64,6)}},
}
const modelled:Partial<Record<RoomKind,Goods>>={optician:'optician',watches:'watches',tea:'tea',books:'books',tailor:'clothes',flowers:'flowers',hardware:'hardware',pharmacy:'pharmacy'}
/** Modelled walls over the drawn ones, where there is one for the trade. */
export function laySheet(c:C,kinds:readonly RoomKind[],s:ImageBitmap){
  kinds.forEach((k,i)=>{const g=modelled[k];if(g)drawGoods(c,s,g,i%3*cw,Math.floor(i/3)*ch,cw,ch)})
}
export function paintWalls(c:C,kinds:readonly RoomKind[]){
  const put=(i:number,draw:()=>void)=>{c.save();c.beginPath();c.rect(i%3*cw,Math.floor(i/3)*ch,cw,ch);c.clip();c.translate(i%3*cw,Math.floor(i/3)*ch);c.scale(cw/512,ch/256);draw();c.restore()}
  kinds.forEach((k,i)=>put(i,()=>own[k]?own[k]!(c,dice(i+31)):stockWall(c,same[k]??'grocer',dice(i+31))))
  // The last cell: four bills for the glass, side by side.
  put(kinds.length,()=>{
    box(c,0,0,128,256,'#d8231d',.03);text(c,'大減價',64,66,34,'#ffe24d');text(c,'5折',64,140,60,'#fff');text(c,'最後三日',64,210,22,'#ffe24d')
    box(c,128,0,128,256,'#fffbe8',.03);text(c,'營業時間',192,40,25,'#26343c');['10:30','│','20:30'].forEach((s,i)=>text(c,s,192,92+i*36,27,'#26343c'));text(c,'星期三休息',192,220,19,'#b3261e')
    box(c,256,0,128,256,'#f4d34a',.03);text(c,'請人',320,70,46,'#7a1d14');for(let y=120;y<230;y+=16){c.fillStyle='#5b4a1c';c.fillRect(270,y,100-y%5*9,5)}
    box(c,384,0,128,256,'#f6ece0',.03);text(c,'歡迎',448,74,44,'#a03355');text(c,'參觀',448,128,44,'#a03355');text(c,'新貨到',448,206,28,'#26343c')
  })
}
