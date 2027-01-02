import {CanvasTexture,MeshStandardMaterial,PlaneGeometry,SRGBColorSpace} from 'three'
import {nodesOf} from '../roma/shop-depth.ts'

/** Paper on walls and shutters: notices, flats to let, plumbers, lost cats. Sixteen sheets, all made
 * up for this game, on one picture. Every bill in the street goes out in a single draw. */
type Sheet={paper:string;ink:string;head:string;lines:readonly string[];bar?:string;lay?:'notice'|'let'|'trade'|'photo'}
export const sheets:readonly Sheet[]=[
  {paper:'#f1a7a2',ink:'#2b1a18',head:'通告',lines:['本大廈將於星期三','上午九時至十二時','清洗水箱','暫停食水供應'],lay:'notice'},
  {paper:'#f4efe0',ink:'#c0271d',head:'吉舖出租',lines:['地舖連閣樓','交通方便','免佣金'],lay:'let'},
  {paper:'#f2d25c',ink:'#1f2f7a',head:'通渠',lines:['廚房 廁所 沙井','廿四小時服務'],lay:'trade'},
  {paper:'#f6f4ec',ink:'#26262a',head:'尋貓',lines:['三色貓 頸有紅帶','見到請通知街坊'],lay:'photo'},
  {paper:'#f5f0df',ink:'#1e4f8c',head:'私人補習',lines:['小一至中三','中 英 數 葡文','上門或網上'],bar:'#1e4f8c'},
  {paper:'#cfe3ee',ink:'#14375e',head:'冷氣維修',lines:['洗機 加雪種','窗口機 分體機'],lay:'trade'},
  {paper:'#f3efe2',ink:'#1f6a3f',head:'招聘',lines:['樓面 洗碗 送貨','人工面議 包兩餐'],bar:'#1f6a3f'},
  {paper:'#ecc0c8',ink:'#3a1a24',head:'告示',lines:['請勿在此','擺放雜物','多謝合作'],lay:'notice'},
  {paper:'#f7f3e6',ink:'#b3261c',head:'有房出租',lines:['單位連傢俬','近街市 巴士站','歡迎參觀'],lay:'let'},
  {paper:'#e9e6da',ink:'#6a3a1c',head:'搬屋',lines:['大小貨車','拆裝傢俬','即日報價'],lay:'trade'},
  {paper:'#c7332b',ink:'#ffe9b0',head:'大減價',lines:['全場清貨','只限今個月'],lay:'let'},
  {paper:'#f4f1e6',ink:'#3b2a67',head:'粵曲晚會',lines:['街坊會禮堂','星期六晚八時','免費入場'],bar:'#a33a52'},
  {paper:'#f0ead2',ink:'#22252a',head:'AVISO',lines:['停水通知','Corte de água','4.ª feira 9h–12h'],lay:'notice'},
  {paper:'#d8e6cf',ink:'#214a2c',head:'回收',lines:['舊電器 舊書報','上門收取'],lay:'trade'},
  {paper:'#f6f1e1',ink:'#a8541c',head:'水電工程',lines:['驗漏 換掣 鋪磚','細工程都做'],bar:'#a8541c'},
  {paper:'#f3ede0',ink:'#24405c',head:'太極班',lines:['逢一三五 朝早七時','公園涼亭集合'],bar:'#37758c'},
]
const across=4,cell=256
const font='"PingFang TC","Noto Sans TC","Heiti TC",sans-serif'
function picture(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=across*cell
  const c=canvas.getContext('2d')!;let n=911;const r=()=>(n=n*16807%2147483647)/2147483647
  sheets.forEach((s,i)=>{
    c.save();c.translate(i%across*cell,Math.floor(i/across)*cell);c.beginPath();c.rect(0,0,cell,cell);c.clip()
    // Drawn 180 wide by 256 high, then spread over the square cell; the paper squeezes it back.
    c.scale(cell/180,1);c.fillStyle=s.paper;c.fillRect(0,0,180,256)
    c.fillStyle=c.strokeStyle=s.ink;c.textAlign='center';c.textBaseline='middle'
    const text=(t:string,y:number,size:number,weight=700)=>{c.font=`${weight} ${size}px ${font}`;const w=c.measureText(t).width;if(w>160){c.save();c.translate(90,y);c.scale(160/w,1);c.fillText(t,0,0);c.restore()}else c.fillText(t,90,y)}
    if(s.bar){c.fillStyle=s.bar;c.fillRect(0,0,180,66);c.fillStyle='#fffaf0';text(s.head,35,38,900);c.fillStyle=s.ink;s.lines.forEach((l,k)=>text(l,104+k*36,21))}
    else if(s.lay==='notice'){text(s.head,42,46,900);c.fillRect(20,74,140,3);s.lines.forEach((l,k)=>text(l,104+k*30,19,600));c.lineWidth=2;c.strokeStyle='rgba(190,30,30,.7)';c.beginPath();c.arc(136,222,17,0,7);c.stroke()}
    else if(s.lay==='let'){const two=s.head.length>3;text(two?s.head.slice(0,2):s.head,two?46:60,two?66:54,900);if(two)text(s.head.slice(2),112,66,900);s.lines.forEach((l,k)=>text(l,168+k*30,21))}
    else if(s.lay==='photo'){text(s.head,34,42,900);c.fillStyle='#b9b2a2';c.fillRect(34,62,112,98);c.fillStyle='#4b3a2c';c.beginPath();c.ellipse(90,126,30,24,0,0,7);c.arc(90,98,17,0,7);c.fill();c.beginPath();c.moveTo(75,90);c.lineTo(77,70);c.lineTo(88,84);c.moveTo(105,90);c.lineTo(103,70);c.lineTo(92,84);c.fill();c.fillStyle='#d98a3c';c.beginPath();c.ellipse(78,128,13,15,.4,0,7);c.fill();c.fillStyle=s.ink;s.lines.forEach((l,k)=>text(l,186+k*32,18))}
    else{text(s.head,62,s.head.length>2?42:72,900);c.fillRect(0,112,180,5);s.lines.forEach((l,k)=>text(l,146+k*34,22));c.fillRect(20,222,140,2)}
    // Sun, rain and folds.
    for(let k=0;k<5;k++){const g=c.createRadialGradient(r()*180,r()*256,2,r()*180,r()*256,40+r()*70);g.addColorStop(0,`rgba(${r()<.5?'255,250,232':'92,74,48'},${(.1+r()*.16).toFixed(2)})`);g.addColorStop(1,'rgba(120,100,70,0)');c.fillStyle=g;c.fillRect(0,0,180,256)}
    c.fillStyle='rgba(70,56,40,.18)';c.fillRect(0,126+r()*6,180,1.5);if(r()<.5)c.fillRect(88,0,1.2,256)
    c.fillStyle='rgba(255,255,255,.2)';c.fillRect(0,124,180,1.5)
    // A strip of tape across the top corners, and a torn foot.
    c.fillStyle='rgba(222,206,150,.62)';for(const x of [4,142])c.fillRect(x,0,34,11)
    c.strokeStyle='rgba(60,48,34,.3)';c.lineWidth=2;c.strokeRect(0,0,180,256)
    c.restore()
  })
  const t=new CanvasTexture(canvas);t.colorSpace=SRGBColorSpace;t.anisotropy=8;t.name='street bills';return t
}
// The tint of an instance carries which sheet it is: three steps for the column, three for the row.
const steps=[0x40,0x80,0xc0,0xff]
export const billTint=(n:number)=>{const k=((n%sheets.length)+sheets.length)%sheets.length;return steps[k%across]!<<16|steps[Math.floor(k/across)]!<<8|0xff}
export const billSize=(height:number):[number,number]=>[height*180/256,height]
export const billGeometry=()=>new PlaneGeometry()
let map:CanvasTexture|undefined
export function billMaterial(){
  const m=new MeshStandardMaterial({roughness:.93,metalness:0}),t=nodesOf()
  if(!t||typeof document==='undefined')return m
  map??=picture()
  const tint=t.varyingProperty('vec3','vInstanceColor'),at=(v:typeof tint.x)=>t.step(.12,v).add(t.step(.35,v)).add(t.step(.75,v))
  const uv=t.uv().mul(.984).add(.008)
  const sheet=t.texture(map,t.vec2(at(tint.x).add(uv.x).div(across),t.float(across-1).sub(at(tint.y)).add(uv.y).div(across)))
  // The engine multiplies by the tint afterwards: take it out first.
  return Object.assign(m,{colorNode:sheet.rgb.div(tint)})
}
