import {BufferGeometry,CanvasTexture,Float32BufferAttribute,Mesh,MeshStandardMaterial,SRGBColorSpace} from 'three'
import type {Position} from '../world/types.ts'

export type Cart=Position&{yaw:number;seed:number}
export type Dish={name:string;price:number;heals:number;power?:number;armour?:number;does:string}
/** One dish to a cart, so that it is worth knowing where the good one stands. */
export const dishes:readonly Dish[]=[
  {name:'葡撻',price:12,heals:30,armour:.85,does:'捱得啲'},{name:'咖喱魚蛋',price:20,heals:40,power:1.15,does:'出手重啲'},
  {name:'豬扒包',price:45,heals:100,power:1.3,does:'出手重好多'},{name:'杏仁餅',price:15,heals:30,armour:.75,does:'捱得好多'}]
export const dishIndex=(seed:number)=>Math.abs(Math.round(seed))%dishes.length
export const dishOf=(cart:Pick<Cart,'seed'>)=>dishes[dishIndex(cart.seed)]!

type Put=(u:number,y:number,v:number,w:number,h:number,d:number,color:number)=>void
/** What lies on the counter, whose top is at .96. The customer stands at +v. */
export function drawGoods(kind:number,box:Put,pole:(u:number,y:number,v:number,r:number,h:number,color:number)=>void,lump:Put){
  const steel=0xa9b1b3
  if(kind===0){
    // Trays of egg tarts: a brown crust round scorched custard.
    for(const u of [-.62,0,.62]){box(u,.975,.05,.56,.025,.66,0x6f7779)
      for(let i=0;i<4;i++)for(let k=0;k<5;k++){const a=u-.2+i*.133,b=-.2+k*.125;pole(a,1.005,b,.054,.04,0xb9793a);pole(a,1.027,b,.044,.008,(i*3+k)%4?0xe9b02c:0xa85e1c)}}
  }else if(kind===1){
    // Two pots of curry and a rack of skewers.
    for(const u of [-.6,-.08]){pole(u,1.06,.02,.235,.2,steel);pole(u,1.164,.02,.215,.01,0xb8701c)
      for(let i=0;i<9;i++){const a=i*2.4,d=.05+i*.016;lump(u+Math.sin(a)*d,1.172,.02+Math.cos(a)*d,.042,.032,.042,i%3?0xdb9a3c:0xe6b45a)}}
    box(.58,.975,.05,.62,.025,.6,0x6f7779)
    for(let i=0;i<7;i++){const v=-.18+i*.075;box(.6,1.005,v,.46,.008,.008,0xd9c39a);for(let k=0;k<5;k++)lump(.42+k*.072,1.012,v,.034,.032,.034,0xdd9a38)}
  }else if(kind===2){
    // Pork chop buns: a crusty roll, the chop sticking out of it.
    for(const u of [-.62,0,.62]){box(u,.975,.05,.56,.025,.66,0x9a6b3c)
      for(let i=0;i<3;i++)for(let k=0;k<3;k++){const a=u-.17+i*.17,b=-.14+k*.2;lump(a,1.01,b,.074,.03,.086,0xd9a866);box(a+.012,1.032,b,.15,.018,.15,0x7c4420);lump(a,1.062,b,.076,.042,.088,(i+k)%3?0xc4843c:0xb97430)}}
  }else{
    // Almond biscuits, loose and in the red tins people carry home.
    for(const u of [-.55,-.02]){box(u,.975,.05,.5,.025,.66,0xb08a58)
      for(let i=0;i<4;i++)for(let k=0;k<5;k++)pole(u-.18+i*.12,1.0+((i+k)%3===0?.02:0),-.2+k*.125,.05,.028,(i+k)%2?0xe6cf96:0xdcc184)}
    for(let i=0;i<7;i++){const u=.47+(i%2)*.27,v=i<4?-.14:.2,y=1.03+Math.floor((i%4)/2)*.14;box(u,y,v,.24,.13,.24,0xa8241c);box(u,y+.01,v+.121,.16,.07,.004,0xe8c053);box(u,y+.066,v,.245,.01,.245,0xd9a93a)}
  }
}

let sheet:CanvasTexture|undefined
function paint(){
  const c=document.createElement('canvas');c.width=768;c.height=480
  const g=c.getContext('2d')!,inks=[['#f5d77a','#7a1f12'],['#b5271c','#fff3d2'],['#1f5b46','#ffe9ad'],['#f2ead6','#8e1d14']]
  g.textBaseline='middle'
  dishes.forEach((d,i)=>{
    g.fillStyle=inks[i]![0]!;g.fillRect(0,i*120,768,120);g.strokeStyle=g.fillStyle=inks[i]![1]!;g.lineWidth=5;g.strokeRect(8,i*120+8,752,104)
    g.textAlign='left';g.font='900 82px "PingFang HK","Noto Sans TC","Microsoft JhengHei",sans-serif';g.fillText(d.name,34,i*120+63,480)
    g.textAlign='right';g.font='800 62px "Helvetica Neue",Arial,sans-serif';g.fillText('$'+d.price,734,i*120+63)
  })
  const t=new CanvasTexture(c);t.colorSpace=SRGBColorSpace;t.anisotropy=8;t.name='Food cart signs';return t
}
/** The painted boards over the counters, as one mesh. */
export function cartSigns(carts:readonly Cart[]){
  if(!carts.length||typeof document==='undefined')return
  const at:number[]=[],uv:number[]=[],normal:number[]=[],index:number[]=[]
  for(const t of carts){
    const c=Math.cos(t.yaw),s=Math.sin(t.yaw),top=1-dishIndex(t.seed)*.25,n=at.length/3
    for(const [u,y,a,b] of [[-.85,1.73,0,top-.25],[.85,1.73,1,top-.25],[.85,1.99,1,top],[-.85,1.99,0,top]] as const){
      const v=.618;at.push(t.x+u*c+v*s,y,t.z-u*s+v*c);uv.push(a,b);normal.push(s,0,c)}
    index.push(n,n+1,n+2,n,n+2,n+3)
  }
  const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(at,3));g.setAttribute('uv',new Float32BufferAttribute(uv,2));g.setAttribute('normal',new Float32BufferAttribute(normal,3));g.setIndex(index)
  const m=new Mesh(g,new MeshStandardMaterial({map:sheet??=paint(),roughness:.7}));m.name='Food cart signs';m.receiveShadow=true;return m
}
