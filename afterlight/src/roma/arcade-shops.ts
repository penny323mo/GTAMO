import {BufferGeometry,CanvasTexture,Float32BufferAttribute,Mesh,MeshStandardMaterial,SRGBColorSpace} from 'three'

/** One bay of an arcade facing west: the plane of its glass and of its fascia. */
export type Bay={z:number;width:number;glass:number;sign:number;upper:number;sill:number;south:boolean;index:number}
type Kind='pharmacy'|'cafe'|'optician'|'travel'|'bank'|'watches'|'estate'|'tea'|'books'
const kinds:readonly Kind[]=['pharmacy','cafe','optician','travel','bank','watches','estate','tea','books']
const names:readonly (readonly [string,string,string,string,Kind])[]=[
  ['濠匯銀行','BANCO HOU WUI','#24409c','#ffffff','bank'],['濠匯銀行 理財中心','BANCO HOU WUI','#24409c','#ffffff','bank'],['暖日咖啡','CAFÉ SOL','#5a3823','#f6dfae','cafe'],
  ['明視眼鏡','ÓPTICA MENG SI','#e9ecea','#1b4d86','optician'],['遠行旅遊','AGÊNCIA DE VIAGENS UN HANG','#0f7f8a','#fff3b0','travel'],['寶朗鐘錶','RELOJOARIA POU LONG','#1d1b1c','#d9b45a','watches'],['石板街甜品','SOBREMESAS SEK PAN','#b9476a','#fff2dc','tea'],
  ['康怡藥房','FARMÁCIA HONG I','#157a45','#ffffff','pharmacy'],['信步地產','FOMENTO PREDIAL SON POU','#c9351f','#ffffff','estate'],['青葉茶飲','CASA DE CHÁ CHENG IP','#dfe8cf','#2f6a35','tea'],
  ['半日書房','LIVRARIA PUN IAT','#33404f','#f1ead6','books'],['晴朗眼鏡','ÓPTICA CHENG LONG','#8c1f3a','#ffffff','optician'],['南灣餅店','PASTELARIA NAM VAN','#f0c23a','#6d2417','cafe'],
  ['百草堂','ERVANÁRIA PAK CHOU','#6e4a22','#f5e3b2','pharmacy'],['海風旅運','VIAGENS HOI FONG','#1c5fa8','#ffffff','travel'],
]
/** Which shop a bay holds. The bank keeps the northern corner. */
export const shopOf=(south:boolean,index:number)=>south?7+index%8:index%7
const W=2048,H=1536,cw=682,ch=290
const window_=(k:number)=>[k%3*cw+2,Math.floor(k/3)*ch+2,cw-4,ch-4] as const
const upper=(k:number)=>[k*cw+2,870+2,cw-4,252] as const
const plate=(k:number)=>[k%3*cw+2,1128+Math.floor(k/3)*81,cw-4,78] as const

function paint(c:CanvasRenderingContext2D){
  let seed=90217;const r=()=>(seed=seed*16807%2147483647)/2147483647,pick=<T>(a:readonly T[])=>a[Math.floor(r()*a.length)]!
  const box=(x:number,y:number,w:number,h:number,ink:string)=>{c.fillStyle=ink;c.fillRect(x,y,w,h)}
  const poly=(p:number[],ink:string)=>{c.fillStyle=ink;c.beginPath();for(let i=0;i<p.length;i+=2)i?c.lineTo(p[i]!,p[i+1]!):c.moveTo(p[0]!,p[1]!);c.fill()}
  const font=(n:number,w=700)=>w+' '+n+'px "PingFang TC","Noto Sans TC","Heiti TC",sans-serif'
  const text=(s:string,x:number,y:number,n:number,ink:string,most=400)=>{c.fillStyle=ink;c.font=font(n);c.textAlign='center';c.textBaseline='middle';c.fillText(s,x,y,most)}
  // A room seen straight on: back wall, floor, ceiling and sides, then its goods.
  const l=92,t=44,R=cw-l,b=206
  const room=(wall:string,side:string,floor:string)=>{
    box(0,0,cw,ch,wall);poly([0,0,cw,0,R,t,l,t],'#e9e2d2');poly([0,ch,cw,ch,R,b,l,b],floor);poly([0,0,l,t,l,b,0,ch],side);poly([cw,0,R,t,R,b,cw,ch],side)
    for(const x of [.24,.5,.76]){poly([cw*x-46,12,cw*x+46,12,cw*x*.8+cw*.1+34,28,cw*x*.8+cw*.1-34,28],'#fffbe8')}
    for(let i=1;i<9;i++){c.strokeStyle='rgba(0,0,0,.1)';c.lineWidth=1;c.beginPath();c.moveTo(l+(R-l)*i/9,b);c.lineTo(cw*i/9,ch);c.stroke()}
  }
  const shelves=(x:number,y:number,w:number,h:number,rows:number,ink:readonly string[],wood='#d8d2c4')=>{
    box(x,y,w,h,'rgba(0,0,0,.28)')
    for(let j=0;j<rows;j++){const y1=y+h*(j+1)/rows;for(let q=x+3;q<x+w-8;){const g=4+r()*8,k=h/rows*(.45+r()*.4),tone=pick(ink);const n=1+Math.floor(r()*4);for(let m=0;m<n&&q<x+w-8;m++){box(q,y1-3-k,g,k,tone);box(q+1,y1-3-k*.7,g-2,k*.25,'rgba(255,255,255,.5)');q+=g+1}q+=2}box(x,y1-3,w,4,wood)}
  }
  const counter=(x:number,w:number,ink:string,top:string)=>{box(x,196,w,56,ink);box(x-5,190,w+10,8,top);box(x,244,w,8,'rgba(0,0,0,.35)')}
  const person=(x:number,y:number,ink:string,s=1)=>{c.fillStyle='#22201f';c.beginPath();c.arc(x,y-4*s,9*s,0,7);c.fill();c.fillStyle='#c99b78';c.beginPath();c.arc(x,y,8*s,0,7);c.fill();c.fillStyle=ink;c.beginPath();c.roundRect(x-15*s,y+9*s,30*s,46*s,8*s);c.fill()}
  const goods=['#e8e3d6','#3f8f5b','#c8402f','#e2b23a','#3a6fb0','#f4f0e6','#d98aa5','#7cc0c4']
  const draw:Record<Kind,()=>void>={
    pharmacy(){room('#eef0e8','#dfe3da','#b9bdb6');for(let i=0;i<4;i++)shelves(l+8+i*121,58,112,120,5,goods);counter(210,270,'#f4f4ee','#2f8f58');text('配藥處',345,222,20,'#2f8f58');person(300,150,'#f7f7f2');shelves(8,120,70,150,4,goods);shelves(cw-78,120,70,150,4,goods)},
    cafe(){room('#a9764a','#8b5d39','#6d4a33');box(l+20,56,220,86,'#2b2420');for(let j=0;j<5;j++)box(l+34,68+j*14,90+r()*80,4,'#e9dcc0');counter(300,230,'#7a4d2c','#e6d3ab');for(let i=0;i<9;i++)box(312+i*24,204,17,12,pick(['#d9963f','#e8c480','#8a4a22','#f0dfb8']));box(440,150,54,40,'#b8bcbe');box(450,162,34,18,'#3a3d40');person(395,142,'#30463b');for(const x of [250,350,450]){box(x,0,2,60,'#1d1a18');c.fillStyle='#ffe4a0';c.beginPath();c.arc(x,64,11,0,7);c.fill()}for(const x of [70,170]){box(x,222,64,7,'#e2c28f');box(x+29,228,6,44,'#241d18');person(x+8,190,pick(['#31557a','#8a3040','#d8cfbd']),1.05)}},
    optician(){room('#f3f4f2','#dfe6ea','#c9c3b7');for(let i=0;i<3;i++){box(l+12+i*165,58,150,124,'#ffffff');for(let j=0;j<5;j++)for(let k=0;k<5;k++){const x=l+24+i*165+k*28,y=70+j*23;c.strokeStyle=pick(['#1f2021','#7a4a2b','#a83a4a','#3c5f88']);c.lineWidth=2;c.strokeRect(x,y,8,7);c.strokeRect(x+11,y,8,7)}}counter(140,150,'#dfe7ec','#1b4d86');counter(400,150,'#dfe7ec','#1b4d86');person(330,152,'#24303e');text('驗眼 · 配鏡',340,52,14,'#1b4d86')},
    travel(){room('#dcecef','#bfdadf','#a9a294');for(let i=0;i<4;i++){const x=l+12+i*122,g=c.createLinearGradient(0,60,0,150);g.addColorStop(0,pick(['#4aa3d8','#f3a64c','#7cc6e8']));g.addColorStop(1,pick(['#f7e3b0','#2f7f8a','#e86f4a']));c.fillStyle=g;c.fillRect(x,58,108,92);poly([x,150,x+30,104,x+56,130,x+80,96,x+108,150],pick(['#28624e','#3b4f76','#7c4d3b']));text(['東京五日','里斯本','峇里','首爾四日'][i]!,x+54,140,16,'#ffffff')}for(const x of [120,300,470]){counter(x,120,'#f3f1ea','#0f7f8a');box(x+20,164,34,24,'#23282c');person(x+86,150,pick(['#0f7f8a','#f4f1e8']))}},
    bank(){room('#e5e2d9','#cfcabd','#bcb5a5');box(l,52,R-l,34,'#24409c');text('客戶服務   SERVIÇO AO CLIENTE',340,69,17,'#ffffff');for(let i=0;i<4;i++){const x=l+16+i*120;box(x,104,104,78,'#90a9b5');box(x+4,108,96,70,'#c8dadd');text(String(i+1),x+14,120,14,'#24409c');person(x+56,136,'#24303e',.9);box(x-4,180,112,64,'#d6cfbf');box(x-4,178,112,6,'#7a6a4f')}for(let i=0;i<5;i++)box(40+i*28,232,22,30,'#33466f');box(596,110,54,130,'#2c5aa8');box(604,124,38,26,'#bfe3f0')},
    watches(){room('#3a2f28','#2b2320','#4b3b30');for(let i=0;i<4;i++){box(l+10+i*122,58,110,110,'#14110f');for(let j=0;j<3;j++)for(let k=0;k<4;k++){const x=l+26+i*122+k*26,y=78+j*34;c.fillStyle='#f5e2ac';c.beginPath();c.arc(x,y,9,0,7);c.fill();c.fillStyle='#f8f8f4';c.beginPath();c.arc(x,y,6,0,7);c.fill();box(x-1,y-5,1.6,6,'#222');box(x,y,5,1.6,'#222')}}for(const x of [60,250,440]){box(x,196,170,50,'#6d4a2c');box(x+6,186,158,16,'#f7ecc6');for(let i=0;i<12;i++)box(x+12+i*12.6,190,7,7,pick(['#c79a3c','#dfe3e5','#8d2430']))}person(345,140,'#191919')},
    estate(){room('#f1ede4','#ded6c7','#a99f8c');for(let j=0;j<3;j++)for(let i=0;i<11;i++){const x=l+6+i*45,y=52+j*46;box(x,y,40,42,'#ffffff');box(x+3,y+3,34,17,pick(['#9cc3da','#d9b48a','#a8c09a','#c7c4be']));box(x+3,y+23,24,3,'#c9351f');box(x+3,y+29,32,2,'#777');box(x+3,y+34,28,2,'#777')}for(const x of [130,390]){counter(x,150,'#d9c6a6','#7a5b3a');box(x+24,160,36,27,'#22272b');person(x+104,146,'#f3f3ee')}},
    tea(){room('#e9efdc','#cfdcbb','#c2b79d');for(let i=0;i<3;i++){box(l+24+i*156,54,140,66,'#f8f8ee');for(let j=0;j<4;j++){box(l+34+i*156,64+j*13,70,4,'#2f6a35');box(l+134+i*156,64+j*13,16,4,'#c8402f')}}counter(110,460,'#8fae6c','#f4eedb');for(let i=0;i<15;i++){const x=130+i*28;box(x,168,13,20,pick(['#c98d54','#e9c79a','#9cc27a','#f0a8a0']));box(x-1,165,15,4,'#ffffff');box(x+6,156,2,10,'#2f6a35')}person(250,136,'#2f6a35');person(420,138,'#2f6a35')},
    books(){room('#cdb793','#a98f68','#7f6547');const spine=['#8c2f2a','#2f4f6f','#d8c79a','#3f6b4d','#c9803a','#e9e2d0','#4a3d5c'];for(let i=0;i<4;i++)shelves(l+6+i*123,50,116,150,5,spine,'#5d4327');shelves(6,70,74,190,5,spine,'#5d4327');shelves(cw-80,70,74,190,5,spine,'#5d4327');box(210,214,260,10,'#8a6238');for(let i=0;i<9;i++)box(222+i*27,206-r()*6,22,12,pick(spine));person(530,150,'#d8d2c4')},
  }
  kinds.forEach((k,i)=>{
    const [x,y,w,h]=window_(i);c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.translate(x,y);draw[k]()
    // Things stuck on the glass, the street lying in it, and shade under the fascia.
    if(k!=='books'&&k!=='watches'){box(24,176,54,64,pick(['#f4d34a','#ffffff','#e9574a']));text(pick(['優惠','八折','新到']),51,196,20,'#7a1d14');box(32,212,38,3,'#555');box(32,220,30,3,'#555')}
    const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'rgba(205,225,235,.26)');g.addColorStop(.32,'rgba(205,225,235,.03)');g.addColorStop(.6,'rgba(205,225,235,.14)');g.addColorStop(1,'rgba(20,28,34,.22)');c.fillStyle=g;c.fillRect(0,0,w,h);c.restore()
  })
  for(let k=0;k<3;k++){
    const [x,y,w,h]=upper(k);box(x,y,w,h,'#33404a')
    for(let i=0;i<5;i++){
      const a=x+i*w/5,q=w/5,lit=r()<.5
      const g=c.createLinearGradient(0,y,0,y+h);g.addColorStop(0,lit?'#cdbb91':'#59697350');g.addColorStop(1,lit?'#6d6350':'#28333b');c.fillStyle=g;c.fillRect(a,y,q,h)
      if(lit)for(const v of [.12,.24])box(a+q*.15,y+h*v,q*.7,5,'#fff6d8')
      const drop=h*(.1+r()*.6);if(r()<.65)for(let v=0;v<drop;v+=6)box(a+3,y+v,q-6,4,'#c9c6bb')
      else{box(a+4,y,q*.2,h,'#a79b88');box(a+q*.74,y,q*.22,h,'#a79b88')}
      box(a+q*.1,y+h*.82,q*(.3+r()*.4),h*.18,pick(['#4d4238','#6f7a80','#8b7c62']))
    }
  }
  names.forEach(([zh,pt,ground,ink],i)=>{
    const [x,y,w,h]=plate(i);box(x,y,w,h,ground);const g=c.createLinearGradient(0,y,0,y+h);g.addColorStop(0,'rgba(255,255,255,.16)');g.addColorStop(1,'rgba(0,0,0,.2)');c.fillStyle=g;c.fillRect(x,y,w,h)
    c.fillStyle=ink;c.beginPath();c.arc(x+100,y+h/2,27,0,7);c.fill();text(zh[0]!,x+100,y+h/2+2,34,ground)
    text(zh,x+w*.55,y+31,42,ink,430);text(pt,x+w*.55,y+64,15,ink,430)
  })
}
/** Lit rooms behind the glass, and names on the fascias, as one mesh. */
export function arcadeShops(bays:readonly Bay[]){
  if(typeof document==='undefined')return
  const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H
  const c=canvas.getContext('2d');if(!c)return
  paint(c)
  const map=new CanvasTexture(canvas);map.colorSpace=SRGBColorSpace;map.anisotropy=8
  const at:number[]=[],uv:number[]=[],index:number[]=[]
  const quad=(x:number,z:number,w:number,lo:number,hi:number,[u,v,p,q]:readonly [number,number,number,number])=>{
    const i=at.length/3
    at.push(x,lo,z-w/2,x,lo,z+w/2,x,hi,z+w/2,x,hi,z-w/2)
    uv.push(u/W,1-(v+q)/H,(u+p)/W,1-(v+q)/H,(u+p)/W,1-v/H,u/W,1-v/H);index.push(i,i+1,i+2,i,i+2,i+3)
  }
  for(const b of bays){
    const n=shopOf(b.south,b.index),shuttered=!b.south&&b.index===0
    if(!shuttered)quad(b.glass,b.z,b.width-.5,b.sill+.02,3.28,window_(kinds.indexOf(names[n]![4])))
    quad(b.sign,b.z,b.width-.1,3.6,4.43,plate(n));quad(b.upper,b.z,b.width-.5,4.66,7.4,upper((b.index+(b.south?1:0))%3))
  }
  const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(at,3));g.setAttribute('uv',new Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals()
  const m=new Mesh(g,new MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.3,roughness:.4,metalness:0,name:'arcade shops'}))
  m.name='roma:alameda:shops';return m
}
