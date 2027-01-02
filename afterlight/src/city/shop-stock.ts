import {atOnce} from '../render/steps.ts'
/** Painted stock, notices and shutters for the inside of the shops. All of it
 * is drawn here from simple shapes; no photograph or real label is used. */
import {weather} from '../render/weathering.ts'
import {BufferGeometry,CanvasTexture,DoubleSide,Float32BufferAttribute,Mesh,MeshStandardMaterial,SRGBColorSpace} from 'three'
import type {Trade} from './trades.ts'
import {drawGoods,withGoods,type Goods} from './goods-picture.ts'

const W=2048,H=2048
export const tw=512,th=256
export type Tile=readonly [x:number,y:number,w:number,h:number]
const order:Trade[]=['cafe','noodles','pharmacy','grocer','bakery','books','clothes','shoes','electric','phones',
  'hardware','property','salon','flowers','optician','pawn','fruit','tea','toys','laundry']
/** Trades whose wall of stock is a modelled one. */
const modelled:Partial<Record<Trade,Goods>>={pharmacy:'pharmacy',grocer:'grocer',bakery:'bakery',books:'books',clothes:'clothes',shoes:'shoes',electric:'electric',phones:'phones',
  hardware:'hardware',flowers:'flowers',optician:'optician',pawn:'watches',fruit:'fruit',tea:'tea',toys:'toys'}
export const wallOf=(t:Trade):Tile=>{const i=order.indexOf(t);return [(i%4)*tw,(i>>2)*th,tw,th]}
const low=5*th
export const tiles={
  shutter:[0,low,256,256],shutterOld:[256,low,256,256],gate:[512,low,128,256],panel:[640,low,128,256],
  floor:[768,low,128,128],plain:[770,low+130,60,60],warm:[834,low+130,60,60],dark:[770,low+194,60,58],wood:[834,low+194,60,58],
  notice:[896,low,96,128],offer:[992,low,96,128],menu:[1088,low,192,128],rent:[1280,low,128,128],
  poster:[896,low+128,128,128],poster2:[1024,low+128,128,128],price:[1152,low+128,128,128],
  fruit:[1408,low,256,128],boxes:[1408,low+128,256,128],lamps:[1664,low,128,64],vent:[1664,low+64,128,64],tiles:[1664,low+128,128,128],
  stain:[1792,low,128,256],mail:[1920,low,128,256],
} as const satisfies Record<string,Tile>

type C=CanvasRenderingContext2D
const cjk='"PingFang TC","Noto Sans TC","Heiti TC",sans-serif'
export function dice(seed:number){let n=seed*7919+17;return ()=>{n=Math.imul(n^(n>>>15),0x2c1b3c6d);n=Math.imul(n^(n>>>12),0x297a2d39);n^=n>>>15;return (n>>>0)/4294967296}}
type R=()=>number
const pick=<T,>(r:R,a:readonly T[])=>a[Math.floor(r()*a.length)]!
const bright=['#d8332e','#f1b51d','#2c7fc4','#2f9e5b','#f4efe2','#e8743b','#7a4aa0','#e9558c','#1d4e6b','#9ec83c','#fff','#c9a46a']
function box(c:C,x:number,y:number,w:number,h:number,fill:string,edge=.18){
  c.fillStyle=fill;c.fillRect(x,y,w,h)
  c.fillStyle='rgba(255,255,255,'+edge+')';c.fillRect(x,y,w,Math.max(1,h*.08));c.fillRect(x,y,Math.max(1,w*.1),h)
  c.fillStyle='rgba(0,0,0,'+edge*1.6+')';c.fillRect(x+w*.88,y,w*.12,h);c.fillRect(x,y+h*.94,w,h*.06)
}
function carton(c:C,r:R,x:number,y:number,w:number,h:number){
  box(c,x,y,w,h,pick(r,bright));c.fillStyle=pick(r,['#fff','#ffe9a8','#222']);c.fillRect(x+w*.18,y+h*.3,w*.64,h*.2)
  c.fillStyle='rgba(255,255,255,.6)';c.fillRect(x+w*.25,y+h*.62,w*.5,h*.07)
}
function bottle(c:C,r:R,x:number,y:number,w:number,h:number){
  const g=pick(r,['#3b7a3f','#8a4a1e','#d9ded6','#c4322a','#e6b33c','#2a5f9a','#efe9da']);c.fillStyle=g
  c.fillRect(x+w*.34,y,w*.32,h*.3);c.beginPath();c.roundRect(x+w*.1,y+h*.24,w*.8,h*.76,w*.18);c.fill()
  c.fillStyle='#f7f2e2';c.fillRect(x+w*.1,y+h*.48,w*.8,h*.3);c.fillStyle='rgba(255,255,255,.35)';c.fillRect(x+w*.2,y+h*.3,w*.12,h*.64)
}
function room(c:C,wall:string,floor='#8b8375'){
  const g=c.createLinearGradient(0,0,0,th);g.addColorStop(0,'#fff9e6');g.addColorStop(.1,wall);g.addColorStop(.88,wall);g.addColorStop(.9,floor);g.addColorStop(1,floor)
  c.fillStyle=g;c.fillRect(0,0,tw,th);c.fillStyle='rgba(60,50,38,.17)';c.fillRect(0,0,tw,th);c.fillStyle='rgba(0,0,0,.12)';for(const x of [0,tw-14])c.fillRect(x,0,14,th)
}
type Draw=(c:C,r:R,x:number,y:number,w:number,h:number)=>void
function shelves(c:C,r:R,x:number,y:number,w:number,h:number,rows:number,size:number,item:Draw,frame='#c9ccc8',back='#7b7f7c'){
  c.fillStyle=back;c.fillRect(x,y,w,h)
  const step=h/rows
  for(let i=0;i<rows;i++){
    const g=c.createLinearGradient(0,y+i*step,0,y+(i+1)*step);g.addColorStop(0,'rgba(0,0,0,.5)');g.addColorStop(.5,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(x,y+i*step,w,step)
    for(let k=x+3;k<x+w-size;){
      const run=1+Math.floor(r()*5),s=Math.floor(r()*1e6),wide=size*(.75+r()*.5),tall=step*(.55+r()*.28)
      for(let j=0;j<run&&k<x+w-wide;j++){item(c,dice(s),k,y+(i+1)*step-4-tall,wide-1,tall);k+=wide}
      k+=r()*3
    }
    c.fillStyle=frame;c.fillRect(x,y+(i+1)*step-4,w,4);c.fillStyle='#fff';for(let k=x+5;k<x+w-10;k+=17+r()*16)c.fillRect(k,y+(i+1)*step-4,9,4)
  }
  c.fillStyle=frame;for(let k=0;k<=3;k++)c.fillRect(x+k*(w-3)/3,y,3,h)
}
const text=(c:C,s:string,x:number,y:number,px:number,fill:string,font='bold ',max?:number)=>{c.font=font+px+'px '+cjk;c.fillStyle=fill;c.textAlign='center';c.textBaseline='middle';c.fillText(s,x,y,max)}
function board(c:C,r:R,x:number,y:number,w:number,h:number,ground:string,ink:string,rows=6){
  box(c,x,y,w,h,ground,.1)
  const dishes=['雲吞麵','牛腩麵','乾炒牛河','叉燒飯','凍奶茶','西多士','豬扒包','魚蛋河','例湯','沙嗲牛肉','公司三文治','檸檬茶','通心粉','淨牛腩','菠蘿油','咖喱雞飯','白粥','腸粉']
  // Each dish once, as on any real board, and dearer where there is meat on rice.
  for(let i=dishes.length-1;i>0;i--){const k=Math.floor(r()*(i+1)),d=dishes[i]!;dishes[i]=dishes[k]!;dishes[k]=d}
  for(let i=0;i<rows;i++)for(let j=0;j<2;j++){const yy=y+(i+.6)*h/rows,dish=dishes[(i*2+j)%dishes.length]!
    text(c,dish,x+w*(j*.5+.18),yy,h/rows*.62,ink,'bold ',w*.28);text(c,String((/飯|腩|河|肉/.test(dish)?38:14)+Math.floor(r()*12)),x+w*(j*.5+.42),yy,h/rows*.62,/^#[a-c][0-9a-f][23]/.test(ground)?'#ffe45c':'#d3271f')}
}
const table:Draw=(c,_r,x,y,w,h)=>{box(c,x,y,w,h*.16,'#e9e0cd');c.fillStyle='#5b5a56';c.fillRect(x+w*.45,y+h*.16,w*.1,h*.84)
  for(const s of [-.1,.86]){box(c,x+w*s,y+h*.02,w*.24,h*.5,'#a83a2c');c.fillStyle='#444';c.fillRect(x+w*(s+.1),y+h*.5,w*.05,h*.5)}}
export const garment:Draw=(c,r,x,y,w,h)=>{const t=pick(r,['#c94f4f','#2f4a6d','#e8dfcc','#4d6b52','#2b2b30','#d9a441','#9fb8cc','#b98aa8','#f5f3ee']),kind=r()
  c.strokeStyle='#7d8386';c.lineWidth=1.5;c.beginPath();c.moveTo(x+w*.5,y-5);c.lineTo(x+w*.5,y+1);c.lineTo(x+w*.2,y+h*.1);c.moveTo(x+w*.5,y+1);c.lineTo(x+w*.8,y+h*.1);c.stroke()
  const shape=(p:readonly number[])=>{c.beginPath();for(let i=0;i<p.length;i+=2)i?c.lineTo(x+w*p[i]!,y+h*p[i+1]!):c.moveTo(x+w*p[0]!,y+h*p[1]!);c.fill()};c.fillStyle=t
  if(kind<.24)shape([.3,.04,.42,.04,.5,.14,.58,.04,.7,.04,.72,.34,.94,1,.06,1,.28,.34])
  else if(kind<.6)shape([.34,.03,.42,.06,.58,.06,.66,.03,.96,.16,1,.72,.86,.73,.8,.3,.8,.86,.2,.86,.2,.3,.14,.73,0,.72,.04,.16])
  else shape([.34,.03,.42,.08,.58,.08,.66,.03,1,.2,.9,.38,.8,.32,.8,.78,.2,.78,.2,.32,.1,.38,0,.2])
  c.fillStyle='rgba(0,0,0,.16)';for(const q of [.32,.52,.7])c.fillRect(x+w*q,y+h*(.3+r()*.15),w*.05,h*.4)
  c.fillStyle='rgba(255,255,255,.2)';c.fillRect(x+w*.24,y+h*.2,w*.06,h*.5)
  if(kind>.6&&r()<.6){c.fillStyle=pick(r,['#ffffff','#f0c23c','#1f2a3c']);r()<.5?c.fillRect(x+w*.36,y+h*.28,w*.28,h*.14):[.3,.42,.54].forEach(q=>c.fillRect(x+w*.21,y+h*q,w*.58,h*.045))}}
const shoe:Draw=(c,r,x,y,w,h)=>{const b=y+h,X=(q:number)=>x+w*q,Y=(q:number)=>b-Math.min(h,w*.62)*q,sport=r()<.6
  c.fillStyle=pick(r,['#26262a','#eceae4','#b9382f','#2d5a94','#7a4a2a','#d7a9b4','#8b8f92','#3f6b52'])
  c.beginPath();c.moveTo(X(.05),Y(.14));c.lineTo(X(.05),Y(.86));c.quadraticCurveTo(X(.2),Y(.68),X(.36),Y(.92));c.quadraticCurveTo(X(.52),Y(.56),X(.72),Y(.5));c.quadraticCurveTo(X(.97),Y(.44),X(.96),Y(.14));c.fill()
  c.fillStyle='rgba(0,0,0,.45)';c.beginPath();c.ellipse(X(.2),Y(.82),w*.13,h*.04,0,0,7);c.fill()
  if(sport){c.strokeStyle='rgba(255,255,255,.85)';c.lineWidth=1.2;for(const q of [.4,.48,.56]){c.beginPath();c.moveTo(X(q),Y(.8-(q-.4)*1.6));c.lineTo(X(q-.08),Y(.5));c.stroke()}}
  c.fillStyle=sport?'#f8f6f0':'#33261d';c.fillRect(X(.03),Y(.16),w*.94,Math.max(2,h*.09))}
const book:Draw=(c,r,x,y,w,h)=>{for(let k=0;k<3;k++){const t=h*(.82+r()*.18);box(c,x+k*w/3,y+h-t,w/3-1,t,pick(r,bright),.12);c.fillStyle='rgba(255,255,255,.7)';c.fillRect(x+k*w/3+2,y+h-t*.7,Math.max(1,w/3-5),t*.2)}}
export const screen:Draw=(c,r,x,y,w,h)=>{box(c,x,y,w,h,'#15181b');const a=x+2,b=y+2,u=w-4,v=h-5,k=r(),g=c.createLinearGradient(a,b,a,b+v)
  c.save();c.beginPath();c.rect(a,b,u,v);c.clip()
  if(k<.45){g.addColorStop(0,pick(r,['#4c9bd6','#e58a52','#7a6cc0']));g.addColorStop(1,'#f4dfb4');c.fillStyle=g;c.fillRect(a,b,u,v);for(const [q,ink] of [[.5,'#4d7d86'],[.68,'#2f5a45']] as const){c.fillStyle=ink;c.beginPath();c.moveTo(a,b+v);for(let i=0;i<=5;i++)c.lineTo(a+u*i/5,b+v*(q+r()*.2-.1));c.lineTo(a+u,b+v);c.fill()}}
  else if(k<.75){c.fillStyle='#2e7d46';c.fillRect(a,b,u,v);c.fillStyle='rgba(255,255,255,.6)';c.fillRect(a+u*.5,b,1,v);for(let i=0;i<7;i++){c.fillStyle=i%2?'#d8332c':'#f4f4f0';c.fillRect(a+r()*u,b+r()*v*.8,Math.max(1,u*.05),Math.max(2,v*.14))}}
  else{c.fillStyle=pick(r,['#26364f','#5a2d3a','#2f4a46']);c.fillRect(a,b,u,v);c.fillStyle='#d9ab86';c.beginPath();c.arc(a+u*.5,b+v*.42,v*.2,0,7);c.fill();c.fillStyle=pick(r,['#e8e4da','#c94f4f','#33435e']);c.fillRect(a+u*.3,b+v*.62,u*.4,v*.4);c.fillStyle='#c22e28';c.fillRect(a,b+v*.84,u,v*.16)}
  c.fillStyle='rgba(255,255,255,.13)';c.beginPath();c.moveTo(a,b);c.lineTo(a+u*.42,b);c.lineTo(a+u*.12,b+v);c.lineTo(a,b+v);c.fill();c.restore()}
const jar:Draw=(c,r,x,y,w,h)=>{c.fillStyle=pick(r,['#b8792f','#7d4e25','#d9c08d','#5c3a22','#a43a2b']);c.beginPath();c.roundRect(x+1,y+h*.16,w-2,h*.84,4);c.fill();box(c,x+w*.12,y+h*.02,w*.76,h*.15,'#c9372d');c.fillStyle='#fbf3dc';c.fillRect(x+w*.2,y+h*.45,w*.6,h*.3)}
const plant:Draw=(c,r,x,y,w,h)=>{const mid=x+w*.5,rim=y+h*.62,ink=pick(r,['#d9405f','#f0b429','#f6f1ea','#b659b0','#e8743a','#f3a3b7','#7c6fcf']),heart=pick(r,['#f7dd6a','#6b3a1e','#fff3cf']),kind=r()
  for(let k=0;k<13;k++){const a=-1.35+2.7*r(),l=h*(.24+r()*.34);c.strokeStyle=pick(r,['#3b6e35','#5b8a3f','#2d5830']);c.lineWidth=Math.max(1.5,w*.03);c.beginPath();c.moveTo(mid,rim);c.quadraticCurveTo(mid+Math.sin(a)*l*.3,rim-l*.7,mid+Math.sin(a)*l,rim-Math.cos(a)*l);c.stroke()
    c.fillStyle=pick(r,['#3f7a3b','#649446','#2f6136']);c.beginPath();c.ellipse(mid+Math.sin(a)*l*.7,rim-Math.cos(a)*l*.66,w*.075,w*.028,a+.9,0,7);c.fill()}
  for(let k=0;k<(kind<.2?0:9);k++){const u=mid+w*(r()-.5)*.76,v=rim-h*(.14+r()*.44),q=w*(.052+r()*.026)
    c.fillStyle='rgba(20,30,16,.35)';c.beginPath();c.arc(u+q*.3,v+q*.5,q*1.25,0,7);c.fill();c.fillStyle=ink
    if(kind<.62){for(let m=0;m<6;m++){c.beginPath();c.ellipse(u+Math.cos(m*1.047)*q*.75,v+Math.sin(m*1.047)*q*.75,q*.62,q*.36,m*1.047,0,7);c.fill()}c.fillStyle=heart;c.beginPath();c.arc(u,v,q*.36,0,7);c.fill()}
    else{c.beginPath();c.arc(u,v,q*1.1,0,7);c.fill();c.strokeStyle='rgba(60,0,10,.35)';c.lineWidth=1;for(const m of [.75,.45,.2]){c.beginPath();c.arc(u,v,q*m,m*5,m*5+4.4);c.stroke()}}}
  c.fillStyle=pick(r,['#7f8f95','#b8653f','#e4dfd2','#4d6a80','#39443d']);c.beginPath();c.moveTo(mid-w*.23,rim);c.lineTo(mid+w*.23,rim);c.lineTo(mid+w*.17,y+h);c.lineTo(mid-w*.17,y+h);c.fill()
  c.fillStyle='rgba(255,255,255,.28)';c.fillRect(mid-w*.23,rim,w*.46,h*.035);c.fillStyle='rgba(0,0,0,.2)';c.fillRect(mid+w*.07,rim,w*.09,h*.38)
  if(r()<.4){c.fillStyle='#fff6c8';c.fillRect(mid-w*.1,y+h*.76,w*.2,h*.12);c.fillStyle='#c4281f';c.fillRect(mid-w*.06,y+h*.8,w*.12,h*.03)}}
const cake:Draw=(c,r,x,y,w,h)=>{box(c,x,y+h*.5,w,h*.5,pick(r,['#d99a4e','#f2d9a7','#b56a35','#f0c4c4','#6d4125']));c.fillStyle='#fff5df';c.fillRect(x,y+h*.44,w,h*.12);c.fillStyle='#c62f35';c.beginPath();c.arc(x+w/2,y+h*.38,w*.12,0,7);c.fill()}
const glint:Draw=(c,r,x,y,w,h)=>{c.strokeStyle=pick(r,['#e7c35a','#d9dde0','#222']);c.lineWidth=2;c.strokeRect(x+w*.05,y+h*.5,w*.36,h*.3);c.strokeRect(x+w*.55,y+h*.5,w*.36,h*.3);c.beginPath();c.moveTo(x+w*.41,y+h*.6);c.lineTo(x+w*.55,y+h*.6);c.stroke()}
const tool:Draw=(c,r,x,y,w,h)=>{r()<.5?carton(c,r,x,y+h*.2,w,h*.8):(c.fillStyle=pick(r,['#d5742a','#8f979b','#2c2f31','#d0b02c']),c.beginPath(),c.arc(x+w/2,y+h*.62,Math.min(w,h)*.36,0,7),c.fill(),c.fillStyle='#7b7f7c',c.beginPath(),c.arc(x+w/2,y+h*.62,Math.min(w,h)*.17,0,7),c.fill())}
const pile:Draw=(c,r,x,y,w,h)=>{const t=pick(r,['#e0892b','#c9302c','#7fa63a','#e9c53a','#6d2f5a','#d9b98a']);for(let k=0;k<14;k++){const a=x+w*(.08+r()*.84),b=y+h*(.5+r()*.42);c.fillStyle=t;c.beginPath();c.arc(a,b,w*.13,0,7);c.fill();c.fillStyle='rgba(255,255,255,.3)';c.beginPath();c.arc(a-w*.04,b-w*.05,w*.035,0,7);c.fill()}}
export const washer:Draw=(c,_r,x,y,w,h)=>{box(c,x+1,y,w-2,h,'#e9ecec',.12);c.fillStyle='#8d979c';c.beginPath();c.arc(x+w/2,y+h*.56,w*.34,0,7);c.fill();c.fillStyle='#26323b';c.beginPath();c.arc(x+w/2,y+h*.56,w*.26,0,7);c.fill();c.fillStyle='#3a86c8';c.fillRect(x+w*.12,y+h*.08,w*.3,h*.08)}

const paint:Record<Trade,(c:C,r:R)=>void>={
  cafe(c,r){room(c,'#dfeadf','#a49a86');c.fillStyle='#4f8f7c';c.fillRect(0,150,tw,80);for(let x=0;x<tw;x+=16)for(let y=150;y<230;y+=16){c.fillStyle='rgba(255,255,255,.16)';c.fillRect(x,y,15,1);c.fillRect(x,y,1,15)}
    board(c,r,20,34,190,104,'#fff8e2','#28332e');board(c,r,302,34,190,104,'#c7302a','#fff3cc');box(c,224,40,66,48,'#222');text(c,'下午茶',257,64,18,'#ffd76a');for(let k=0;k<4;k++)table(c,r,24+k*124,176,86,56)},
  noodles(c,r){room(c,'#f1e3c4','#8f7f6c');board(c,r,16,30,226,120,'#b5271f','#ffe9b0');board(c,r,270,30,226,120,'#fff6dc','#33251c');for(let k=0;k<4;k++)table(c,r,24+k*124,176,86,56)
    for(const x of [250,262]){c.fillStyle='#b32d22';c.beginPath();c.ellipse(x,44,9,12,0,0,7);c.fill()}},
  pharmacy(c,r){room(c,'#f2f6f4');shelves(c,r,8,24,496,166,6,13,(c,r,...a)=>r()<.55?carton(c,r,...a):bottle(c,r,...a),'#e6ebea','#9aa8a6');box(c,30,192,452,46,'#e8eeee');c.fillStyle='#1c8a56';c.fillRect(30,192,452,9)},
  grocer(c,r){room(c,'#eef0ea');shelves(c,r,6,22,330,208,6,15,(c,r,...a)=>r()<.5?carton(c,r,...a):bottle(c,r,...a));box(c,342,22,162,208,'#2b3438');for(let k=0;k<3;k++)shelves(c,r,346+k*53,28,49,198,6,10,bottle,'#cfe4ec','#bcd8e2')},
  bakery(c,r){room(c,'#f7e8c9','#96846d');shelves(c,r,10,30,300,120,4,24,cake,'#c49a5c','#e9d3a8');shelves(c,r,322,30,180,120,4,22,carton,'#c49a5c','#e0c594');box(c,10,160,492,74,'#8a5630');c.fillStyle='#fff3d6';c.fillRect(18,168,476,40);for(let x=24;x<480;x+=26)cake(c,r,x,170,22,36)},
  books(c,r){room(c,'#efe9dc');shelves(c,r,6,20,500,214,6,22,book,'#a67a48','#5d4a35')},
  clothes(c,r){room(c,'#f3efe9','#b7a88f');for(const y of [40,140]){c.fillStyle='rgba(0,0,0,.1)';c.fillRect(16,y+4,480,88);c.fillStyle='#8f9496';c.fillRect(20,y-6,472,4);for(let x=24;x<466;x+=27+r()*9)garment(c,r,x,y,40,84)}},
  shoes(c,r){room(c,'#f4f2ee');shelves(c,r,6,22,500,206,7,27,shoe,'#d9dbd8','#a7aaa6')},
  electric(c,r){room(c,'#eceff1');shelves(c,r,6,24,250,130,3,40,screen,'#c9ccc8','#7d8488');for(let k=0;k<4;k++){const x=268+k*60,h=150+Math.floor(r()*3)*20,y=230-h;box(c,x,y,52,h,pick(r,['#f2f3f2','#b9bfc3','#8e9599','#d8c9b4']),.14);c.fillStyle='rgba(0,0,0,.4)';c.fillRect(x,y+h*.36,52,2);c.fillStyle='#5a6165';c.fillRect(x+6,y+h*.16,4,h*.15);c.fillRect(x+6,y+h*.42,4,h*.22);box(c,x+22,y+h*.08,24,16,'#ffe45c');text(c,'$'+(1980+Math.floor(r()*30)*100),x+34,y+h*.08+8,9,'#c4281f')}for(let k=0;k<5;k++)washer(c,r,8+k*50,162,46,70)},
  phones(c,r){room(c,'#e9f0f6');box(c,10,28,492,14,'#1c69b8');shelves(c,r,10,46,492,104,4,17,screen,'#dfe5ea','#f4f7fa');box(c,10,160,492,74,'#dfe9f2');c.fillStyle='#ffffff';c.fillRect(18,168,476,30);for(let x=26;x<480;x+=20)screen(c,r,x,170,13,24)},
  hardware(c,r){room(c,'#d9d4c8');shelves(c,r,4,14,504,220,7,20,tool,'#8d8f8c','#6a645a')},
  property(c,r){room(c,'#f4efe4');for(let j=0;j<3;j++)for(let k=0;k<9;k++){box(c,12+k*55,28+j*46,50,41,pick(r,['#fff','#fff7c9','#ffe3df']),.06);c.fillStyle=pick(r,['#7da7c4','#b7a183','#8fb39a']);c.fillRect(16+k*55,32+j*46,42,18);text(c,(280+Math.floor(r()*900))+'萬',37+k*55,60+j*46,11,'#c5221c')}
    for(let k=0;k<3;k++){box(c,20+k*166,184,140,48,'#b98e5c');screen(c,r,60+k*166,164,46,26)}},
  salon(c,r){room(c,'#efe6ec','#9a8f92');for(let k=0;k<4;k++){const x=14+k*126;box(c,x,34,104,104,'#8f7f86');const g=c.createLinearGradient(x,34,x+104,138);g.addColorStop(0,'#dfe8ec');g.addColorStop(1,'#94a6b0');c.fillStyle=g;c.fillRect(x+5,39,94,94);box(c,x+6,142,92,10,'#f7f3ee');box(c,x+30,166,46,40,'#1f1d20');c.fillStyle='#8d9296';c.fillRect(x+50,206,6,28)}for(let x=16;x<490;x+=13)if(r()<.5)bottle(c,r,x,124,9,18)},
  flowers(c,r){room(c,'#e4ecdf','#7f7a68');for(const [y,s] of [[14,66],[76,74],[146,88]] as const){c.fillStyle='#8a6a48';c.fillRect(0,y+s,tw,7);c.fillStyle='rgba(0,0,0,.28)';c.fillRect(0,y+s+7,tw,6);for(let x=4;x<tw-s*.9;x+=s*.74)plant(c,r,x,y,s,s)}},
  optician(c,r){room(c,'#f3f6f7');shelves(c,r,8,26,496,132,6,26,glint,'#cfe0e6','#fbfdfd');box(c,8,166,496,66,'#d9e4e8');c.fillStyle='#fff';c.fillRect(16,174,480,26);for(let x=24;x<480;x+=30)glint(c,r,x,170,24,26)},
  pawn(c,r){room(c,'#5b1c18','#4b3a2c');box(c,20,24,472,110,'#7c241d');c.strokeStyle='#e4b548';c.lineWidth=4;c.strokeRect(28,32,456,94);text(c,'當',256,80,76,'#f0c456');box(c,10,146,492,86,'#c89a48');c.fillStyle='#fff3cf';c.fillRect(18,154,476,46);for(let x=26;x<480;x+=15){c.fillStyle=pick(r,['#e9b63c','#f6d77c','#d9dde2']);c.beginPath();c.arc(x,170+r()*18,4+r()*3,0,7);c.fill()}},
  fruit(c,r){room(c,'#dfe6cf');shelves(c,r,6,20,500,110,3,42,pile,'#8a6a3e','#4c5a37');for(let j=0;j<2;j++)for(let k=0;k<9;k++){box(c,6+k*56,138+j*48,54,46,'#a5743c');pile(c,r,8+k*56,126+j*48,50,50)}},
  tea(c,r){room(c,'#e7d3ab','#6f5238');shelves(c,r,6,20,500,150,4,23,jar,'#7a4a24','#4a2f1b');box(c,20,180,472,54,'#6d3f1f');c.fillStyle='#8b5630';for(let k=0;k<6;k++)c.fillRect(30+k*78,188,68,38)},
  toys(c,r){room(c,'#ffe9ef');shelves(c,r,6,20,500,214,5,25,carton,'#f0a8c0','#b8527a')},
  laundry(c,r){room(c,'#e3f0f6','#8f9aa0');for(let j=0;j<2;j++)for(let k=0;k<8;k++)washer(c,r,8+k*62,60+j*88,60,84);box(c,8,24,496,30,'#2a7fb8');text(c,'自助洗衣　乾衣',256,40,20,'#fff')},
}
/** Lent to the painters of other streets. Everything is drawn on 512 by 256. */
export const wares={box,shelves,text,room,screen,carton,garment}
export const stockWall=(c:C,t:Trade,r:R)=>paint[t](c,r)
function small(c:C,at:Tile,draw:(c:C,w:number,h:number)=>void){c.save();c.beginPath();c.rect(...at);c.clip();c.translate(at[0],at[1]);draw(c,at[2],at[3]);c.restore()}
function extras(c:C){
  const r=dice(77)
  for(const [t,old] of [[tiles.shutter,0],[tiles.shutterOld,1]] as const)small(c,t,(c,w,h)=>{
    c.fillStyle=old?'#6f8577':'#9aa3a6';c.fillRect(0,0,w,h)
    for(let y=0;y<h;y+=10){const g=c.createLinearGradient(0,y,0,y+10);g.addColorStop(0,'rgba(255,255,255,.28)');g.addColorStop(.6,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.42)');c.fillStyle=g;c.fillRect(0,y,w,10)}
    // Hands at waist height, rain down the slats, rust where the bottom rail stands in water.
    for(let k=0;k<34;k++){c.fillStyle='rgba(34,30,26,'+(.03+r()*.09)+')';c.fillRect(r()*w,0,1+r()*7,h*(.3+r()*.7))}
    for(let k=0;k<26;k++){c.fillStyle='rgba(28,26,24,'+r()*.07+')';c.beginPath();c.ellipse(w*(.3+r()*.4),h*(.5+r()*.24),8+r()*24,5+r()*13,0,0,7);c.fill()}
    for(let k=0;k<(old?70:22);k++){const u=h*(old?.45:.82);c.fillStyle='rgba(116,68,34,'+r()*(old?.34:.22)+')';c.fillRect(r()*w,u+r()*(h-u),2+r()*18,3+r()*26)}
    for(let k=0;k<(old?9:4);k++){c.fillStyle='rgba(226,226,216,.5)';c.fillRect(r()*w,h*(.2+r()*.5),4+r()*12,3+r()*8)}
    box(c,w/2-7,h-44,14,10,'#3c4144',.2)
    c.fillStyle='rgba(0,0,0,.25)';c.fillRect(0,h-24,w,24)})
  small(c,tiles.gate,(c,w,h)=>{c.fillStyle='#1c2123';c.fillRect(0,0,w,h);c.fillStyle='rgba(255,220,150,.25)';c.fillRect(20,30,w-40,60);c.strokeStyle='#a9b0ae';c.lineWidth=5
    for(let x=6;x<w;x+=16){c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke()}for(const y of [6,86,120,170,h-6]){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke()}box(c,40,118,48,56,'#8f9896')})
  small(c,tiles.panel,(c,w,h)=>{c.fillStyle='#7d5a3a';c.fillRect(0,0,w,h);for(let k=0;k<60;k++){c.fillStyle='rgba(40,20,5,'+r()*.12+')';c.fillRect(r()*w,0,1+r()*3,h)}c.fillStyle='rgba(0,0,0,.5)';c.fillRect(w/2-1,0,2,h)})
  small(c,tiles.floor,(c,w,h)=>{c.fillStyle='#b8b2a4';c.fillRect(0,0,w,h);for(let x=0;x<w;x+=32)for(let y=0;y<h;y+=32){c.fillStyle='rgba(0,0,0,'+(((x+y)/32)%2?.02:.1)+')';c.fillRect(x+1,y+1,30,30)}})
  for(const [t,f] of [[tiles.plain,'#b9bdb4'],[tiles.warm,'#fff0c8'],[tiles.dark,'#3a3632'],[tiles.wood,'#9a6c40']] as const)small(c,t,(c,w,h)=>{c.fillStyle=f;c.fillRect(0,0,w,h)})
  small(c,tiles.notice,(c,w,h)=>{box(c,0,0,w,h,'#eeb0b4',.05);text(c,'通告',w/2,24,28,'#2a1717');c.fillStyle='#553';for(let y=48;y<h-12;y+=11)c.fillRect(12,y,w-24-r()*24,3)})
  small(c,tiles.offer,(c,w,h)=>{box(c,0,0,w,h,'#d8231d',.05);text(c,'大減價',w/2,30,27,'#ffe24d');text(c,'5折',w/2,80,46,'#fff');text(c,'最後三日',w/2,114,16,'#ffe24d')})
  small(c,tiles.menu,(c,w,h)=>board(c,r,0,0,w,h,'#fffbe8','#222',7))
  small(c,tiles.rent,(c,w,h)=>{box(c,0,0,w,h,'#ffd93b',.05);text(c,'旺舖出租',w/2,34,26,'#c01f1a');text(c,'0928 0000',w/2,76,22,'#222');text(c,'業主自讓',w/2,106,18,'#222')})
  small(c,tiles.poster,(c,w,h)=>{const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#1d5fa8');g.addColorStop(1,'#76c6e8');c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle='#fff';c.beginPath();c.arc(w*.5,h*.42,30,0,7);c.fill();bottle(c,r,w*.38,h*.16,30,68);text(c,'新裝上市',w/2,h-20,20,'#fff')})
  small(c,tiles.poster2,(c,w,h)=>{c.fillStyle='#f6d9df';c.fillRect(0,0,w,h);garment(c,r,34,12,60,80);text(c,'SUMMER',w/2,h-18,20,'#a03355')})
  small(c,tiles.price,(c,w,h)=>{c.fillStyle='#fff';c.fillRect(0,0,w,h);for(let y=0;y<4;y++)for(let x=0;x<4;x++){box(c,3+x*32,3+y*32,27,27,pick(r,['#ffe45c','#ff7a66','#fff','#bdeaa8']),.05);text(c,'$'+(8+Math.floor(r()*80)),16+x*32,18+y*32,13,'#222')}})
  small(c,tiles.fruit,(c,w)=>{c.fillStyle='#51603a';c.fillRect(0,0,w,128);for(let j=0;j<2;j++)for(let k=0;k<5;k++){box(c,k*51+1,j*64+1,49,62,'#b98a4c');for(let q=0;q<3;q++)pile(c,dice(k+j*9+3),k*51+2,j*64-16+q*16,47,46)}})
  small(c,tiles.boxes,(c,w)=>{for(let j=0;j<2;j++)for(let k=0;k<5;k++){box(c,k*51,j*64,50,63,pick(r,['#c79a62','#b98753','#d6ad78']));c.fillStyle='#e7dcc0';c.fillRect(k*51+20,j*64,9,63);text(c,pick(r,['貨','飲品','小心','紙巾']),k*51+25,j*64+40,14,'#6b3c1a')}})
  small(c,tiles.lamps,(c,w,h)=>{c.fillStyle='#f3f0e4';c.fillRect(0,0,w,h);c.fillStyle='#fff';c.fillRect(0,h*.3,w,h*.4)})
  small(c,tiles.vent,(c,w,h)=>{c.fillStyle='#555c5e';c.fillRect(0,0,w,h);for(let y=2;y<h;y+=8){c.fillStyle='#a3aaaa';c.fillRect(0,y,w,4)}})
  small(c,tiles.tiles,(c,w,h)=>{c.fillStyle='#aaa598';c.fillRect(0,0,w,h);for(let x=0;x<w;x+=16)for(let y=0;y<h;y+=16){const n=Math.floor(196+r()*26);c.fillStyle='rgb('+n+','+(n-4)+','+(n-14)+')';c.fillRect(x,y,15,15)}})
  small(c,tiles.stain,(c,w,h)=>{c.fillStyle='#8e8b83';c.fillRect(0,0,w,h);for(let k=0;k<70;k++){c.fillStyle='rgba(40,36,30,'+r()*.11+')';const x=r()*w;c.fillRect(x,r()*h*.4,2+r()*9,h*(.2+r()*.8))}})
  small(c,tiles.mail,(c,w,h)=>{c.fillStyle='#5f5c55';c.fillRect(0,0,w,h);for(let y=0;y<8;y++)for(let x=0;x<3;x++){box(c,8+x*39,14+y*22,35,18,'#b9c0bd');c.fillStyle='#222';c.fillRect(16+x*39,20+y*22,18,3)}})
}

/** Sixteen stretches of wall between shops, each 2.7 m square at true size:
 * nobody designed them and no two owners kept them the same way. */
export const backs:readonly Tile[]=Array.from({length:16},(_,i)=>[i%8*256,(6+(i>>3))*th,256,256] as const)
function grime(c:C,r:R,w:number,h:number,much=1){
  for(let k=0;k<44*much;k++){c.fillStyle='rgba(38,33,27,'+(.02+r()*.07)+')';c.fillRect(r()*w,r()*h*.5,1+r()*8,h*(.15+r()*.6))}
  for(let k=0;k<20*much;k++){c.fillStyle='rgba(30,27,22,'+r()*.08+')';c.beginPath();c.ellipse(r()*w,h*(.55+r()*.45),8+r()*30,6+r()*18,0,0,7);c.fill()}
  const g=c.createLinearGradient(0,h*.74,0,h);g.addColorStop(0,'rgba(24,21,17,0)');g.addColorStop(1,'rgba(24,21,17,.42)');c.fillStyle=g;c.fillRect(0,h*.74,w,h*.26)
}
function drip(c:C,x:number,y:number,w:number,l:number,ink='44,34,24'){const g=c.createLinearGradient(0,y,0,y+l);g.addColorStop(0,'rgba('+ink+',.42)');g.addColorStop(1,'rgba('+ink+',0)');c.fillStyle=g;c.fillRect(x-w/2,y,w,l)}
function plaster(c:C,r:R,w:number,h:number,ground:string,patch:string){
  c.fillStyle=ground;c.fillRect(0,0,w,h)
  for(let k=0;k<7;k++){c.fillStyle=patch;c.globalAlpha=.25+r()*.4;c.beginPath();const x=r()*w,y=r()*h,q=14+r()*34;for(let i=0;i<9;i++){const a=i/9*6.28,d=q*(.6+r()*.6);c.lineTo(x+Math.cos(a)*d*1.3,y+Math.sin(a)*d)}c.fill()}
  c.globalAlpha=1;c.strokeStyle='rgba(30,26,22,.4)';c.lineWidth=1;for(let k=0;k<3;k++){let x=r()*w,y=r()*h*.4;c.beginPath();c.moveTo(x,y);for(let i=0;i<9;i++)c.lineTo(x+=(r()-.5)*14,y+=6+r()*10);c.stroke()}
}
function glazed(c:C,r:R,x0:number,y0:number,x1:number,y1:number,tw:number,th:number,grout:string,rgb:readonly [number,number,number],bond=false){
  c.fillStyle=grout;c.fillRect(x0,y0,x1-x0,y1-y0);c.save();c.beginPath();c.rect(x0,y0,x1-x0,y1-y0);c.clip()
  for(let y=y0,j=0;y<y1;y+=th,j++)for(let x=x0-(bond&&j%2?tw/2:0);x<x1;x+=tw){
    if(r()<.012)continue // fallen off
    const k=.86+r()*.2;c.fillStyle='rgb('+rgb.map(v=>Math.min(255,v*k|0)).join()+')';c.fillRect(x,y,tw-1,th-1)
  }
  c.restore()
}
function bars(c:C,x:number,y:number,w:number,h:number,gap:number,ink:string,cross=2){
  c.strokeStyle='rgba(0,0,0,.4)';c.lineWidth=3;for(let i=0;i<=w;i+=gap){c.beginPath();c.moveTo(x+i+2,y+2);c.lineTo(x+i+2,y+h);c.stroke()}
  c.strokeStyle=ink;for(let i=0;i<=w;i+=gap){c.beginPath();c.moveTo(x+i,y);c.lineTo(x+i,y+h);c.stroke()}
  for(let i=0;i<=cross;i++){c.beginPath();c.moveTo(x,y+h*i/cross);c.lineTo(x+w,y+h*i/cross);c.stroke()}
}
function pane(c:C,x:number,y:number,w:number,h:number,frame:string,glass='#4b5a5c'){
  c.fillStyle=frame;c.fillRect(x-4,y-4,w+8,h+8);const g=c.createLinearGradient(x,y,x+w,y+h);g.addColorStop(0,'#8a9a9a');g.addColorStop(.45,glass);g.addColorStop(1,'#2a3436');c.fillStyle=g;c.fillRect(x,y,w,h);c.fillStyle=frame;c.fillRect(x+w/2-2,y,4,h)
}
const walls:((c:C,r:R,w:number,h:number)=>void)[]=[
  // Patched render, a caged kitchen window, paint to waist height.
  (c,r,w,h)=>{plaster(c,r,w,h,'#c3b9a4','#a79d8a');c.fillStyle='#7f8b84';c.fillRect(0,h*.62,w,h*.38);pane(c,54,40,112,72,'#8b8f8a');bars(c,48,32,124,88,14,'#7a7f7b',3);drip(c,60,120,14,90);drip(c,166,120,10,70);box(c,196,60,34,34,'#55595a');drip(c,213,94,26,120,'50,36,20');grime(c,r,w,h)},
  // Cream mosaic with a row of water meters.
  (c,r,w,h)=>{glazed(c,r,0,0,w,h,9,9,'#8d8675',[206,198,176]);c.strokeStyle='#8a5a3c';c.lineWidth=6;c.beginPath();c.moveTo(14,0);c.lineTo(14,150);c.lineTo(240,150);c.stroke();for(let k=0;k<5;k++){const x=40+k*42;c.fillStyle='#5d7a86';c.beginPath();c.arc(x,150,11,0,7);c.fill();c.fillStyle='#d9dcd4';c.beginPath();c.arc(x,149,7,0,7);c.fill();c.fillStyle='#6d4a34';c.fillRect(x-3,160,6,60);drip(c,x,166,9,60,'92,54,26')}grime(c,r,w,h)},
  // Green glazed brick below, soot above, a steel staff door.
  (c,r,w,h)=>{plaster(c,r,w,h,'#b8b09c','#cfc7b2');glazed(c,r,0,h*.4,w,h,22,10,'#39443c',[72,112,92],true);box(c,92,38,88,h-38,'#4a4f4f',.05);box(c,98,44,76,h-44,'#7d8a8c',.1);c.fillStyle='#2b2f30';c.fillRect(160,150,6,18);box(c,112,84,48,22,'#f0ead8',.03);text(c,'員工通道',136,95,11,'#a3261d');drip(c,40,0,26,150);grime(c,r,w,h)},
  // Bare concrete with board marks and a stencilled warning.
  (c,r,w,h)=>{plaster(c,r,w,h,'#96938b','#a6a39a');for(let y=0;y<h;y+=32){c.fillStyle='rgba(0,0,0,.16)';c.fillRect(0,y,w,1.5)}for(const x of [40,128,216])for(const y of [48,144]){c.fillStyle='rgba(20,18,15,.5)';c.beginPath();c.arc(x,y,3,0,7);c.fill()}c.globalAlpha=.78;text(c,'不准泊車',128,96,44,'#b3271f');text(c,'PROIBIDO ESTACIONAR',128,130,17,'#b3271f');c.globalAlpha=1;grime(c,r,w,h,1.5)},
  // Pink mosaic round the gate of a stairway, a bulb inside.
  (c,r,w,h)=>{glazed(c,r,0,0,w,h,8,8,'#8b7a74',[199,164,152]);c.fillStyle='#16191a';c.fillRect(70,30,112,h-30);const g=c.createRadialGradient(126,62,4,126,72,74);g.addColorStop(0,'rgba(255,222,150,.85)');g.addColorStop(1,'rgba(255,200,120,0)');c.fillStyle=g;c.fillRect(70,30,112,130);for(let k=0;k<7;k++){c.fillStyle='rgba(150,140,125,'+(.55-k*.06)+')';c.fillRect(78+k*4,h-16-k*17,96-k*8,7)}bars(c,72,32,108,h-34,12,'#9aa19d',4);box(c,196,90,34,62,'#a9aeac');for(let k=0;k<8;k++){c.fillStyle='#3a3f40';c.fillRect(200,96+k*7,26,3)}text(c,'12',52,60,20,'#2a2f3a');grime(c,r,w,h)},
  // Flaking ochre under years of torn bills.
  (c,r,w,h)=>{plaster(c,r,w,h,'#b58f55','#d3c6a8');for(let k=0;k<26;k++){const x=r()*w-20,y=36+r()*130,a=24+r()*34;c.save();c.translate(x,y);c.rotate((r()-.5)*.09);c.globalAlpha=.55+r()*.45;box(c,0,0,a,a*1.35,pick(r,['#efe8d6','#e7d9a4','#d9b9b4','#cfdad2','#e4e0d4']),.04);c.fillStyle=pick(r,['#8d2f28','#3a4a5a','#5a4a3a']);for(let j=0;j<4;j++)c.fillRect(4,6+j*a*.28,(a-8)*(.4+r()*.6),j?2:6);c.restore()}for(let k=0;k<18;k++){c.fillStyle='rgba(236,230,214,.7)';c.beginPath();const x=r()*w,y=30+r()*150;for(let i=0;i<6;i++)c.lineTo(x+(r()-.5)*36,y+(r()-.5)*26);c.fill()}grime(c,r,w,h)},
  // The back of a kitchen: greasy steel, louvres and an extract duct.
  (c,r,w,h)=>{plaster(c,r,w,h,'#a8a294','#8d887c');c.fillStyle='#8b9294';c.fillRect(0,20,170,120);for(let k=0;k<11;k++){c.fillStyle='#4a5052';c.fillRect(12,30+k*9.4,146,4);c.fillStyle='#c0c6c6';c.fillRect(12,34+k*9.4,146,2)}box(c,186,0,46,150,'#9aa1a2',.2);for(let y=20;y<150;y+=32){c.fillStyle='rgba(0,0,0,.3)';c.fillRect(186,y,46,2)}box(c,180,146,58,20,'#6e7576',.2);for(const x of [24,70,120,150,208])drip(c,x,140,16+r()*20,112,'58,38,16');grime(c,r,w,h,1.3)},
  // Rust-brown tile, a frosted louvre window and the electricity box.
  (c,r,w,h)=>{glazed(c,r,0,0,w,h,28,14,'#5c4a40',[146,98,78]);c.fillStyle='#c9cdc6';c.fillRect(26,34,84,72);for(let k=0;k<7;k++){c.fillStyle='#9fb0ae';c.fillRect(32,40+k*9.2,72,7);c.fillStyle='rgba(0,0,0,.28)';c.fillRect(32,46+k*9.2,72,2)}box(c,150,64,74,98,'#8e9a90',.14);c.fillStyle='rgba(0,0,0,.4)';c.fillRect(186,68,2,90);c.fillStyle='#f0c62a';c.beginPath();c.moveTo(168,88);c.lineTo(181,111);c.lineTo(155,111);c.fill();c.strokeStyle='#26282a';c.lineWidth=5;c.beginPath();c.moveTo(206,64);c.lineTo(206,0);c.stroke();drip(c,68,108,30,110);grime(c,r,w,h)},
  // A small shutter left half open on the dark.
  (c,r,w,h)=>{plaster(c,r,w,h,'#aeb0aa','#c4c4bb');c.fillStyle='#171a1b';c.fillRect(34,50,150,h-50);for(let y=50;y<158;y+=9){c.fillStyle='#8a9aa3';c.fillRect(34,y,150,8);c.fillStyle='rgba(0,0,0,.35)';c.fillRect(34,y+6,150,3)}box(c,30,34,158,18,'#6f7a80',.15);c.fillStyle='rgba(180,150,100,.28)';c.fillRect(48,196,60,60);c.fillRect(116,212,40,44);drip(c,214,20,18,170);grime(c,r,w,h)},
  // White tile, and the earth god's shrine by the door.
  (c,r,w,h)=>{glazed(c,r,0,0,w,h,20,20,'#9a978c',[214,214,206]);c.fillStyle='#8c2a22';c.fillRect(0,h*.7,w,h*.3);box(c,76,166,72,74,'#b5251c',.1);c.fillStyle='#2a0e0a';c.fillRect(86,180,52,50);text(c,'土地',112,197,17,'#f3c64a');c.fillStyle='#e8b23c';c.fillRect(98,214,28,6);for(const x of [104,112,120]){c.fillStyle='#ffd98a';c.fillRect(x,206,2,9)}for(const x of [78,142])box(c,x,190,8,14,'#e36a2a');drip(c,190,0,20,120);grime(c,r,w,h)},
  // Corrugated sheet, painted blue once.
  (c,r,w,h)=>{c.fillStyle='#5c7f93';c.fillRect(0,0,w,h);for(let x=0;x<w;x+=12){const g=c.createLinearGradient(x,0,x+12,0);g.addColorStop(0,'rgba(255,255,255,.2)');g.addColorStop(.5,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.34)');c.fillStyle=g;c.fillRect(x,0,12,h)}for(let k=0;k<34;k++){c.fillStyle='rgba(126,70,34,'+(.12+r()*.4)+')';c.fillRect(Math.floor(r()*21)*12,r()*h*.8,4+r()*8,16+r()*60)}for(const y of [30,128,224])for(let x=6;x<w;x+=24){c.fillStyle='#39444a';c.fillRect(x,y,3,3)}box(c,150,86,58,40,'#e9e4d2',.05);text(c,'閒人',179,97,14,'#b3271f');text(c,'免進',179,115,14,'#b3271f');grime(c,r,w,h)},
  // Glass bricks beside a stairwell.
  (c,r,w,h)=>{plaster(c,r,w,h,'#c9c2ae','#b3ab96');for(let j=0;j<6;j++)for(let k=0;k<4;k++){const x=58+k*34,y=24+j*34,g=c.createLinearGradient(x,y,x+31,y+31);g.addColorStop(0,'#d3e2dd');g.addColorStop(.5,r()<.3?'#e9dcae':'#8fa9a4');g.addColorStop(1,'#5f7a78');c.fillStyle='#8a867a';c.fillRect(x-2,y-2,35,35);c.fillStyle=g;c.fillRect(x,y,31,31);c.strokeStyle='rgba(255,255,255,.35)';c.lineWidth=2;c.strokeRect(x+6,y+6,19,19)}drip(c,60,230,8,26);grime(c,r,w,h)},
  // An old wooden door with new year couplets.
  (c,r,w,h)=>{plaster(c,r,w,h,'#b9b3a0','#8f9a86');box(c,74,44,108,h-44,'#4d3526',.1);for(const x of [82,130]){c.fillStyle='#7a5236';c.fillRect(x,54,44,h-54);for(let k=0;k<22;k++){c.fillStyle='rgba(30,16,6,'+r()*.25+')';c.fillRect(x+r()*42,54,1+r()*2,h)}c.strokeStyle='rgba(20,10,4,.5)';c.lineWidth=2;c.strokeRect(x+7,66,30,74);c.strokeRect(x+7,152,30,90)}for(const [x,t] of [[50,'出入平安'],[188,'生意興隆']] as const){c.fillStyle='#c4261c';c.fillRect(x,60,19,118);[...t].forEach((ch,i)=>text(c,ch,x+9.5,76+i*28,16,'#f6cf5a'))}c.fillStyle='#c4261c';c.fillRect(92,26,72,16);text(c,'福星高照',128,34,13,'#f6cf5a');grime(c,r,w,h)},
  // Pierced concrete blocks airing a store room.
  (c,r,w,h)=>{plaster(c,r,w,h,'#a7a596','#bdb9a8');for(let j=0;j<3;j++)for(let k=0;k<6;k++){const x=20+k*36,y=22+j*36;c.fillStyle='#8d8b7e';c.fillRect(x,y,35,35);c.fillStyle='#20211f';for(const [a,b] of [[5,5],[19,5],[5,19],[19,19]] as const)c.fillRect(x+a,y+b,11,11)}for(let k=0;k<6;k++)drip(c,38+k*36,130,18,60+r()*60);c.fillStyle='#6f7f78';c.fillRect(0,h*.8,w,h*.2);grime(c,r,w,h)},
  // Letterboxes and a bell panel for the flats above.
  (c,r,w,h)=>{glazed(c,r,0,0,w,h,16,8,'#857f70',[186,178,154],true);box(c,34,54,132,120,'#5e6668',.1);for(let j=0;j<5;j++)for(let k=0;k<4;k++){box(c,39+k*31,60+j*22,28,18,pick(r,['#aab2b0','#9aa3a4','#b9b7a6']),.14);c.fillStyle='#24282a';c.fillRect(44+k*31,65+j*22,18,3);if(r()<.4)box(c,46+k*31,58+j*22,14,9,'#efe9d8',.04)}box(c,190,70,32,76,'#c3c6c2',.16);for(let j=0;j<6;j++)for(let k=0;k<2;k++){c.fillStyle='#33393b';c.fillRect(196+k*12,88+j*9,7,5)}text(c,'28',206,48,24,'#7a2a1e');grime(c,r,w,h)},
  // Grey stone with the fire brigade's inlet.
  (c,r,w,h)=>{glazed(c,r,0,0,w,h,64,42,'#5d5c57',[150,149,143],true);box(c,62,96,104,86,'#a92a20',.1);c.fillStyle='rgba(20,24,26,.75)';c.fillRect(70,116,88,58);for(const x of [92,136]){c.fillStyle='#c79a3c';c.beginPath();c.arc(x,146,15,0,7);c.fill();c.fillStyle='#6e4f16';c.beginPath();c.arc(x,146,8,0,7);c.fill()}text(c,'消防入水掣',114,106,14,'#fff');c.strokeStyle='#a92a20';c.lineWidth=9;c.beginPath();c.moveTo(196,h);c.lineTo(196,0);c.stroke();drip(c,114,182,60,60);grime(c,r,w,h)},
]
let shared:CanvasTexture|undefined,users=0
let forget:(()=>void)|undefined
function sheet(){
  if(typeof document==='undefined')return
  if(!shared){
    const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H
    const c=canvas.getContext('2d');if(!c)return
    order.forEach((t,i)=>small(c,[(i%4)*tw,(i>>2)*th,tw,th],c=>paint[t](c,dice(i+5))));extras(c);backs.forEach((t,i)=>small(c,t,(c,w,h)=>walls[i]!(c,dice(i+61),w,h)))
    shared=new CanvasTexture(canvas);shared.colorSpace=SRGBColorSpace;shared.anisotropy=4;shared.name='Painted shop stock'
    const t=shared;forget=withGoods(s=>{order.forEach((k,i)=>{const g=modelled[k];if(g)drawGoods(c,s,g,(i%4)*tw,(i>>2)*th,tw,th)});
      drawGoods(c,s,'fruit',...tiles.fruit,[.02,.58,.5,.41]);drawGoods(c,s,'grocer',...tiles.boxes,[.34,.34,.32,.32]);t.needsUpdate=true})
  }
  users++
  return shared
}
type Place={x:number;z:number;yaw:number}
/** Every printed surface in a block in one draw, seen at all distances. */
export class StockFaces{
  private readonly at:number[]=[]
  private readonly uv:number[]=[]
  private readonly index:number[]=[]
  private wall?:StockFaces
  /** Tiles, shutters and gates that only the street lights, never the shop. */
  get outside(){return this.wall??=new StockFaces()}
  /** Corners in the shop's own frame: left bottom, right bottom, right top, left top. */
  quad(p:Place,corners:readonly (readonly [number,number,number])[],tile:Tile,across=1,up=1){
    const first=this.at.length/3,c=Math.cos(p.yaw),s=Math.sin(p.yaw),[x,y,w,h]=tile,pad=1.5
    corners.forEach(([lx,ly,lz],i)=>{
      this.at.push(p.x+lx*c+lz*s,ly,p.z-lx*s+lz*c)
      const u=i===1||i===2?across:0,v=i>1?up:0
      this.uv.push((x+Math.sign(w)*pad+u*(w-Math.sign(w)*2*pad))/W,1-(y+h-pad-v*(h-2*pad))/H)
    })
    this.index.push(first,first+1,first+2,first,first+2,first+3)
  }
  front(p:Place,x:number,y:number,z:number,w:number,h:number,tile:Tile,across=1,up=1){
    this.quad(p,[[x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z]],tile,across,up)
  }
  get count(){return this.index.length/3}
  private shape(){
    const g=new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(this.at,3));g.setAttribute('uv',new Float32BufferAttribute(this.uv,2))
    g.setIndex(this.index);g.computeVertexNormals()
    return g
  }
  private unlit(map:CanvasTexture){
    if(!this.index.length)return
    const mesh=new Mesh(this.shape(),weather(new MeshStandardMaterial({map,roughness:.72,metalness:0,side:DoubleSide}),.55))
    mesh.name='Shutters, gates and street tiles';mesh.receiveShadow=true
    return mesh
  }
  mesh(){return atOnce(this.making())}
  *making():Generator<void,Mesh<BufferGeometry,MeshStandardMaterial>|undefined>{
    if(!this.index.length)return
    const map=sheet()
    if(!map)return
    yield
    const g=this.shape()
    yield
    // Shops are lit from inside all day; the recess itself lies in shade.
    const m=new MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.2,roughness:.8,metalness:0,side:DoubleSide})
    const mesh=new Mesh(g,m);mesh.name='Shop stock and notices';mesh.receiveShadow=true
    const wall=this.wall?.unlit(map);if(wall)mesh.add(wall)
    return mesh
  }
  static release(){if(users&&!--users){forget?.();shared?.dispose();shared=undefined}}
}
