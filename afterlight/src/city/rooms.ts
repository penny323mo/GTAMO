/** Lit rooms behind the ground-floor glass of offices and hotels. Real boxes
 * with a floor, a ceiling, a painted far wall and a counter, so that they shift
 * as somebody walks past. Everything is drawn here; no photograph is used. */
import {BufferGeometry,CanvasTexture,Color,DoubleSide,Float32BufferAttribute,Group,Mesh,MeshStandardMaterial,SRGBColorSpace} from 'three'

type V=readonly [number,number,number]
/** Along the front, up, and inwards from it. */
export type Frame=(along:number,y:number,depth:number)=>V
export type Room='bank'|'lifts'|'cafe'|'gallery'|'travel'|'clinic'|'tailor'|'dining'|'pharmacy'|'grocery'|'electro'|'salon'
export const roomKinds:readonly Room[]=['bank','lifts','cafe','gallery','travel','clinic','tailor','dining','pharmacy','grocery','electro','salon']
const W=2048,H=1024
type Tile=readonly [number,number,number,number]
const wall=(k:Room):Tile=>{const i=roomKinds.indexOf(k);return [(i%4)*512,i<8?(i>>2)*256:768,512,256]}
const plain={stone:[0,512,256,256],timber:[256,512,256,256],ceiling:[512,512,256,256],side:[768,512,256,256],
  counter:[1024,512,256,128],top:[1024,640,64,64],leaf:[1088,640,64,64],pot:[1152,640,64,64],seat:[1216,640,64,64],lamp:[1280,640,64,64]} as const satisfies Record<string,Tile>

type C=CanvasRenderingContext2D
const cjk='"PingFang TC","Noto Sans TC","Heiti TC",sans-serif'
const say=(c:C,s:string,x:number,y:number,px:number,fill:string)=>{c.font='600 '+px+'px '+cjk;c.fillStyle=fill;c.textAlign='center';c.textBaseline='middle';c.fillText(s,x,y)}
function paint(c:C){
  const fill=(x:number,y:number,w:number,h:number,f:string)=>{c.fillStyle=f;c.fillRect(x,y,w,h)}
  const back:Record<Room,[string,(x:number,y:number)=>void]>={
    bank:['#d9cdb8',(x,y)=>{fill(x+30,y+34,452,64,'#1e4f55');say(c,'客戶服務  ATENDIMENTO',x+256,y+67,28,'#f4ead0')
      for(let i=0;i<4;i++){fill(x+36+i*114,y+118,98,86,'#8fa7a8');fill(x+36+i*114,y+182,98,10,'#5a4636');fill(x+70+i*114,y+140,30,42,'#33424a');say(c,String(i+1),x+85+i*114,y+128,16,'#fff')}}],
    lifts:['#b9a48a',(x,y)=>{for(let i=0;i<8;i++)fill(x+i*64,y,2,256,'#8e7a62');for(let i=0;i<3;i++){const a=x+60+i*146;fill(a-8,y+62,116,194,'#6b5a48');fill(a,y+70,49,186,'#c9ccca');fill(a+51,y+70,49,186,'#b4b8b6');fill(a+38,y+42,26,14,'#ffb84a')}
      say(c,'升降機  ELEVADORES',x+256,y+22,20,'#4a3a2a')}],
    cafe:['#6f4d38',(x,y)=>{fill(x+22,y+26,300,92,'#22282a');for(let i=0;i<4;i++){fill(x+36,y+42+i*18,120+i*9,5,'#e9e2d0');fill(x+190,y+42+i*18,100-i*8,5,'#d7b46a')}
      for(let j=0;j<3;j++){fill(x+344,y+48+j*48,146,6,'#c8a070');for(let i=0;i<9;i++)fill(x+350+i*15,y+28+j*48,9,20,['#e8dfcc','#b0532f','#405b52'][(i+j)%3])}
      fill(x+20,y+150,300,50,'#dfe4e0');for(let i=0;i<8;i++)fill(x+32+i*36,y+162,24,22,['#d9a24f','#8a4e2c','#f0dfb8'][i%3]);say(c,'咖啡',x+90,y+134,22,'#ffe2a8')}],
    gallery:['#e6e2d8',(x,y)=>{const a=['#2f6f83','#c8643c','#d9b64a','#54754c'];for(let i=0;i<4;i++){fill(x+28+i*120,y+58,96,120,'#3a3631');fill(x+34+i*120,y+64,84,108,'#f7f4ea');fill(x+42+i*120,y+72+i*6,68,60,a[i]);c.fillStyle=a[(i+2)%4];c.beginPath();c.arc(x+76+i*120,y+112,20,0,7);c.fill()}}],
    travel:['#cfe0e4',(x,y)=>{const a=['#f0a43c','#2f86a8','#5aa06a','#c94f4a','#7a5a9c'];for(let i=0;i<5;i++){fill(x+22+i*96,y+36,84,112,a[i]);c.fillStyle='rgba(255,255,255,.75)';c.beginPath();c.moveTo(x+22+i*96,y+148);c.lineTo(x+56+i*96,y+90);c.lineTo(x+106+i*96,y+148);c.fill()}
      for(let i=0;i<22;i++)fill(x+24+i*21,y+166,16,24,a[(i*3)%5]);say(c,'旅遊  VIAGENS',x+256,y+18,20,'#23414a')}],
    clinic:['#e9efec',(x,y)=>{fill(x,y+150,512,6,'#58a59a');fill(x+40,y+50,180,80,'#58a59a');say(c,'候診處',x+130,y+90,38,'#fff');fill(x+270,y+52,90,204,'#b9cdc8');fill(x+390,y+52,90,204,'#b9cdc8');fill(x+346,y+150,8,18,'#777');fill(x+466,y+150,8,18,'#777')}],
    tailor:['#5c5047',(x,y)=>{fill(x+20,y+44,472,6,'#c9b38c');const a=['#26303c','#6b6f76','#b8ab92','#3d2b2b','#8c8f7a','#1e1e22'];for(let i=0;i<22;i++)fill(x+28+i*21,y+50,17,92+(i*7)%16,a[(i*5)%6]);for(let i=0;i<6;i++)for(let j=0;j<3;j++)fill(x+30+i*78,y+170+j*18,62,14,a[(i+j*2)%6])}],
    dining:['#7c2f28',(x,y)=>{fill(x+130,y+30,252,128,'#c99a48');fill(x+138,y+38,236,112,'#a83a2c');c.strokeStyle='#e9c675';c.lineWidth=5;c.beginPath();c.arc(x+256,y+94,42,0,7);c.stroke();say(c,'福',x+256,y+96,48,'#f0d48a')
      for(const a of [30,410])for(let i=0;i<4;i++)fill(x+a+i*20,y+30,6,170,'#c99a48')}],
    pharmacy:['#dfe6df',(x,y)=>{const a=['#f3f1e8','#c94f4a','#3f7fa6','#e2b84c','#4f9a6c','#8b6fa8'];for(let j=0;j<4;j++){fill(x+14,y+66+j*36,346,5,'#9aa69c');for(let i=0;i<24;i++)fill(x+18+i*14,y+42+j*36+(i*5+j)%7,11,24-(i*5+j)%7,a[(i*7+j*3)%6])}
      fill(x+374,y+36,124,176,'#7a5638');for(let j=0;j<7;j++)for(let i=0;i<4;i++){fill(x+379+i*30,y+41+j*24,26,20,'#8f6845');fill(x+390+i*30,y+50+j*24,4,4,'#d8bd78')}
      fill(x+148,y+6,90,28,'#1f7a57');say(c,'配藥',x+193,y+20,20,'#fff');fill(x+268,y+8,8,24,'#1f9a5f');fill(x+260,y+16,24,8,'#1f9a5f')}],
    grocery:['#cfc3a6',(x,y)=>{const a=['#c8432f','#e0a62e','#4f8a45','#e9e2cf','#2f6f9a','#d9722b','#7a3f5a'];for(let j=0;j<5;j++){fill(x+12,y+48+j*38,488,5,'#8a7452');for(let i=0;i<30;i++){const h=20+(i*11+j*5)%12;fill(x+15+i*16,y+48+j*38-h,13,h,a[(i*3+j*2+(i>>2))%7]);fill(x+17+i*16,y+48+j*38-h+6,9,4,'rgba(255,255,255,.55)')}}
      for(let i=0;i<9;i++)fill(x+30+i*52,y+4,30,12,'#f3d94a')}],
    electro:['#3a4148',(x,y)=>{const a=['#3f86c0','#d2643c','#4fa07a','#c9a53c','#8a5fae','#2f9aa8'];for(let j=0;j<2;j++)for(let i=0;i<4;i++){const u=x+20+i*122,v=y+34+j*84;fill(u,v,108,64,'#14181b');const g=c.createLinearGradient(u,v,u+100,v+60);g.addColorStop(0,a[(i+j*3)%6]);g.addColorStop(1,'#e9e4d2');c.fillStyle=g;c.fillRect(u+4,v+4,100,54);fill(u+44,v+64,20,5,'#22282c')}
      for(let i=0;i<6;i++)fill(x+18+i*82,y+200,60,56,i%2?'#dfe3e4':'#b9c0c3');say(c,'家電  ELECTRO',x+256,y+16,20,'#f2e6b8')}],
    salon:['#d9c9c9',(x,y)=>{for(let i=0;i<4;i++){fill(x+22+i*122,y+34,102,128,'#8a5a72');const g=c.createLinearGradient(x+28+i*122,y+40,x+118+i*122,y+156);g.addColorStop(0,'#eef4f5');g.addColorStop(.5,'#b9cacf');g.addColorStop(1,'#dfe9ea');c.fillStyle=g;c.fillRect(x+28+i*122,y+40,90,116);for(let k=0;k<5;k++)fill(x+34+i*122+k*18,y+36,8,4,'#fff3c4')
      fill(x+22+i*122,y+168,102,10,'#6b4a5a');for(let k=0;k<6;k++)fill(x+30+i*122+k*15,y+156-(k*5)%8,7,12+(k*5)%8,['#c94f7a','#f0e6d2','#3f7fa6'][k%3])}}],
  }
  for(const k of roomKinds){
    const [x,y]=wall(k),[tone,draw]=back[k];fill(x,y,512,256,tone);c.save();c.beginPath();c.rect(x,y,512,256);c.clip();draw(x,y)
    // Pools of light from the ceiling, and the shade at the foot.
    for(let i=0;i<4;i++){const g=c.createRadialGradient(x+64+i*128,y-6,4,x+64+i*128,y+20,120);g.addColorStop(0,'rgba(255,240,205,.6)');g.addColorStop(1,'rgba(255,240,205,0)');fill(x,y,512,170,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(x,y,512,170)}
    const g=c.createLinearGradient(0,y+120,0,y+256);g.addColorStop(0,'rgba(20,14,8,0)');g.addColorStop(1,'rgba(20,14,8,.42)');c.fillStyle=g;c.fillRect(x,y,512,256);c.restore()
  }
  for(const [name,a,b] of [['stone','#cfc6b6','#b9ae9b'],['timber','#8c6a4a','#79583b']] as const){
    const [x,y]=plain[name];fill(x,y,256,256,a);for(let i=0;i<4;i++)for(let j=0;j<4;j++)if((i+j)%2)fill(x+i*64,y+j*64,64,64,b)
    c.strokeStyle='rgba(0,0,0,.16)';c.lineWidth=2;for(let i=0;i<=4;i++){c.strokeRect(x+i*64,y,.1,256);c.strokeRect(x,y+i*64,256,.1)}
  }
  {const [x,y]=plain.ceiling;fill(x,y,256,256,'#d6d2c6');for(let i=0;i<4;i++)for(let j=0;j<4;j++){c.fillStyle='#fffbe8';c.beginPath();c.arc(x+32+i*64,y+32+j*64,11,0,7);c.fill()}}
  {const [x,y]=plain.side;const g=c.createLinearGradient(0,y,0,y+256);g.addColorStop(0,'#e4dbc8');g.addColorStop(1,'#968c7b');c.fillStyle=g;c.fillRect(x,y,256,256)}
  {const [x,y]=plain.counter;fill(x,y,256,128,'#6a4f3a');for(let i=0;i<16;i++)fill(x+i*16,y,2,128,'#54402f');fill(x,y+112,256,16,'#33271d')}
  for(const [name,f] of [['top','#e9e4d8'],['leaf','#3f7a43'],['pot','#c4beb2'],['seat','#7a3f38'],['lamp','#ffe9bd']] as const){const [x,y]=plain[name];fill(x,y,64,64,f)}
}
let sheet:CanvasTexture|undefined,users=0
function painted(){
  if(typeof document==='undefined')return
  users++
  if(sheet)return sheet
  const e=document.createElement('canvas');e.width=W;e.height=H
  const c=e.getContext('2d');if(!c)return
  paint(c);sheet=new CanvasTexture(e);sheet.colorSpace=SRGBColorSpace;sheet.anisotropy=4
  return sheet
}

type Cell={at:number[];uv:number[];tone:number[];pane:number[]}
const cellSize=70
/** Beyond this the glass is simply dark, as it was. */
export const roomReach=150

export class Rooms{
  private readonly cells=new Map<string,Cell>()
  private now:Cell={at:[],uv:[],tone:[],pane:[]}
  get count(){let n=0;for(const c of this.cells.values())n+=c.at.length/18;return n}
  private get at(){return this.now.at}
  private get uv(){return this.now.uv}
  private get tone(){return this.now.tone}
  private get pane(){return this.now.pane}
  private quad(q:readonly V[],[x,y,w,h]:Tile,gain=1,across=1){
    for(const i of [0,1,2,0,2,3]){
      this.at.push(...q[i]!)
      this.uv.push((x+2+(i===1||i===2?across:0)*(w-4))/W,1-(y+h-2-(i>1?1:0)*(h-4))/H);this.tone.push(gain,gain,gain)
    }
  }
  private box(f:Frame,l:number,r:number,b:number,t:number,front:number,back:number,side:Tile,top:Tile=side){
    this.quad([f(l,b,front),f(r,b,front),f(r,t,front),f(l,t,front)],side)
    this.quad([f(l,t,front),f(r,t,front),f(r,t,back),f(l,t,back)],top,1.05)
    this.quad([f(l,b,back),f(l,b,front),f(l,t,front),f(l,t,back)],side,.75)
    this.quad([f(r,b,front),f(r,b,back),f(r,t,back),f(r,t,front)],side,.75)
  }
  /** One room between two uprights of the front, from the glass inwards. */
  add(f:Frame,l:number,r:number,floor:number,ceiling:number,glass:number,depth:number,kind:Room,seed=0){
    const back=glass+depth,w=r-l,h=ceiling-floor,m=(l+r)/2
    const [x,,z]=f(m,floor,glass),key=Math.floor(x/cellSize)+','+Math.floor(z/cellSize)
    let cell=this.cells.get(key);if(!cell)this.cells.set(key,cell={at:[],uv:[],tone:[],pane:[]})
    this.now=cell
    this.quad([f(l,floor,back),f(r,floor,back),f(r,ceiling,back),f(l,ceiling,back)],wall(kind),1,Math.min(1,w/h/2))
    const ground=kind==='cafe'||kind==='tailor'||kind==='dining'||kind==='grocery'?plain.timber:plain.stone
    this.quad([f(l,floor,glass),f(r,floor,glass),f(r,floor,back),f(l,floor,back)],ground,.8)
    this.quad([f(l,ceiling,back),f(r,ceiling,back),f(r,ceiling,glass),f(l,ceiling,glass)],plain.ceiling)
    this.quad([f(l,floor,glass),f(l,floor,back),f(l,ceiling,back),f(l,ceiling,glass)],plain.side,.8)
    this.quad([f(r,floor,back),f(r,floor,glass),f(r,ceiling,glass),f(r,ceiling,back)],plain.side,.72)
    const hand=seed%2?1:-1
    if(kind==='bank'||kind==='cafe'||kind==='travel'||kind==='clinic'||kind==='pharmacy'||kind==='grocery'||kind==='electro')this.box(f,m-w*.3,m+w*.3,floor,floor+1.06,back-1.3,back-.75,plain.counter,plain.top)
    else if(kind==='salon')for(let i=-1;i<=1;i++){
      const a=m+i*w*.26,d=back-1.5;this.box(f,a-.28,a+.28,floor+.42,floor+.56,d,d+.55,plain.seat);this.box(f,a-.26,a+.26,floor+.56,floor+1.05,d,d+.1,plain.seat);this.box(f,a-.05,a+.05,floor,floor+.42,d+.22,d+.33,plain.pot)
    }else if(kind==='dining'||kind==='tailor')for(const s of [-1,1]){
      const a=m+s*w*.23,d=glass+depth*.42;this.box(f,a-.45,a+.45,floor+.68,floor+.75,d,d+.8,plain.top);this.box(f,a-.06,a+.06,floor,floor+.68,d+.34,d+.46,plain.pot)
      this.box(f,a-.22,a+.22,floor,floor+.46,d-.62,d-.2,plain.seat)
    }else this.box(f,m-w*.22,m+w*.22,floor,floor+.44,glass+depth*.45,glass+depth*.45+.55,plain.seat)
    // A plant by the glass, and hanging lamps over the counter.
    const p=m+hand*w*.38,g=glass+.55
    this.box(f,p-.2,p+.2,floor,floor+.42,g,g+.4,plain.pot)
    for(let i=0;i<5;i++){
      const a=i*1.26+seed,x=Math.cos(a)*.34,z=Math.sin(a)*.3
      this.quad([f(p-.05,floor+.4,g+.2),f(p+.05,floor+.4,g+.2),f(p+x+.09,floor+1.05+.1*(i%3),g+.2+z),f(p+x-.09,floor+1.12+.1*(i%3),g+.2+z)],plain.leaf,.7+.12*(i%3))
    }
    for(let i=-1;i<=1;i++){const a=m+i*w*.2;this.box(f,a-.12,a+.12,ceiling-.62,ceiling-.44,back-1.15,back-.91,plain.lamp)}
    for(const i of [0,1,2,0,2,3])this.pane.push(...([f(l,floor,glass),f(r,floor,glass),f(r,ceiling,glass),f(l,ceiling,glass)][i]!))
  }
  build(){
    const map=painted()
    if(!map||!this.cells.size)return
    const shape=(at:number[],uv?:number[],tone?:number[])=>{
      const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(at,3))
      if(uv)g.setAttribute('uv',new Float32BufferAttribute(uv,2))
      if(tone)g.setAttribute('color',new Float32BufferAttribute(tone,3))
      g.computeVertexNormals();g.computeBoundingSphere();return g
    }
    const inside=new MeshStandardMaterial({map,emissiveMap:map,emissive:new Color(0xfff0d8),emissiveIntensity:.34,vertexColors:true,roughness:.85,metalness:0,side:DoubleSide})
    const clear=new MeshStandardMaterial({color:0x2a3a40,transparent:true,opacity:.2,roughness:.06,metalness:.55,side:DoubleSide,depthWrite:false})
    const dark=new MeshStandardMaterial({color:0x46545a,roughness:.18,metalness:.4,side:DoubleSide,emissive:0xffb469,emissiveIntensity:.03})
    const root=new Group(),parts:{room:Mesh;pane:Mesh}[]=[];root.name='Ground-floor rooms'
    for(const c of this.cells.values()){
      const room=new Mesh(shape(c.at,c.uv,c.tone),inside),pane=new Mesh(shape(c.pane),dark)
      room.name='Rooms behind glass';pane.name='Shop-front glass';room.visible=false
      root.add(room,pane);parts.push({room,pane})
    }
    this.cells.clear()
    return Object.assign(root,{
      update(eye:{x:number;y:number;z:number},night:number){
        for(const {room,pane} of parts){
          const {center:c,radius}=room.geometry.boundingSphere!,d=Math.hypot(c.x-eye.x,c.z-eye.z)-radius
          room.visible=d<roomReach+(room.visible?8:0);pane.material=room.visible?clear:dark
        }
        inside.emissiveIntensity=.34+.5*night;dark.emissiveIntensity=.03+.3*night
      },
      dispose(){
        for(const {room,pane} of parts){room.geometry.dispose();pane.geometry.dispose()}
        inside.dispose();clear.dispose();dark.dispose();root.clear()
        if(users&&!--users){sheet?.dispose();sheet=undefined}
      },
    })
  }
}
