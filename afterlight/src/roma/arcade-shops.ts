import {BufferGeometry,CanvasTexture,Float32BufferAttribute,Mesh,MeshStandardMaterial,SRGBColorSpace} from 'three'
import {Behind,glassOver} from './deep-shops.ts'
import {cw,paintRooms,roomCell,type RoomKind} from './shop-rooms.ts'

/** One bay of an arcade facing west: the plane of its glass and of its fascia. */
export type Bay={z:number;width:number;glass:number;sign:number;upper:number;sill:number;south:boolean;index:number}
type Kind=RoomKind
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
const W=2048,H=1536
const upper=(k:number)=>[k*cw+2,870+2,cw-4,252] as const
const plate=(k:number)=>[k%3*cw+2,1128+Math.floor(k/3)*81,cw-4,78] as const

function paint(c:CanvasRenderingContext2D){
  const {r,pick,box,text}=paintRooms(c,kinds)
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
  const at:number[]=[],uv:number[]=[],index:number[]=[],glass=new MeshStandardMaterial({name:'arcade glass'}),deep=glassOver(glass),panes:number[]=[],behind=new Behind()
  const quad=(x:number,z:number,w:number,lo:number,hi:number,[u,v,p,q]:readonly [number,number,number,number])=>{
    const i=at.length/3
    at.push(x,lo,z-w/2,x,lo,z+w/2,x,hi,z+w/2,x,hi,z-w/2)
    uv.push(u/W,1-(v+q)/H,(u+p)/W,1-(v+q)/H,(u+p)/W,1-v/H,u/W,1-v/H);index.push(i,i+1,i+2,i,i+2,i+3)
  }
  for(const b of bays){
    const n=shopOf(b.south,b.index),shuttered=!b.south&&b.index===0
    if(!shuttered&&deep){
      const w=b.width-.5,lo=b.sill+.02,x=b.glass,[a,c]=[b.z-w/2,b.z+w/2]
      panes.push(x,lo,a,x,lo,c,x,3.28,c,x,3.28,a);behind.pane(names[n]![4],w,3.28-lo)
    }else if(!shuttered)quad(b.glass,b.z,b.width-.5,b.sill+.02,3.28,roomCell(kinds.indexOf(names[n]![4])))
    quad(b.sign,b.z,b.width-.1,3.6,4.43,plate(n));quad(b.upper,b.z,b.width-.5,4.66,7.4,upper((b.index+(b.south?1:0))%3))
  }
  const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(at,3));g.setAttribute('uv',new Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals()
  const m=new Mesh(g,new MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.3,roughness:.4,metalness:0,name:'arcade shops'}))
  m.name='roma:alameda:shops'
  if(deep&&panes.length){
    const rooms=new BufferGeometry(),order:number[]=[];rooms.setAttribute('position',new Float32BufferAttribute(panes,3))
    for(let i=0;i<panes.length/3;i+=4)order.push(i,i+1,i+2,i,i+2,i+3)
    rooms.setIndex(order);rooms.computeVertexNormals();behind.dress(rooms)
    const pane=new Mesh(rooms,glass);pane.name='roma:alameda:rooms';m.add(pane)
  }
  return m
}
