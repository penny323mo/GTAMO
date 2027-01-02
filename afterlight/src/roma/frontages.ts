import {BufferAttribute,BufferGeometry,CanvasTexture,Color,DataTexture,DoubleSide,Group,LinearFilter,LinearMipmapLinearFilter,Mesh,MeshBasicMaterial,MeshStandardMaterial,
  RepeatWrapping,SRGBColorSpace,Sphere,Vector3,type Material} from 'three'
import type {Building} from '../world/types.ts'
import {contains} from '../world/index.ts'
import {dressGables} from './gables.ts'
import {roomKinds,type Rooms} from '../city/rooms.ts'
import {residentWalls,type MappedCollider} from '../city/footprint.ts'

/** Street frontages packed by tools/frontage/pack.py. Positions are centimetres from each part's origin. */
type Part={m:number;f:number;o:[number,number,number];n:number;t:number;p:number;d:number;c:number;u?:number;w:2|4;i:number}
/** Ground rectangle x0, z0, x1, z1 of a van, planter or column in front of a building. */
/** x0, z0, x1, z1 and how high it stands, in metres. */
export type Box=[number,number,number,number,number?]
export type FrontagePack={ids:number[];solids:Box[];parts:Part[];data:ArrayBuffer;at:number}

export function readFrontages(raw:ArrayBuffer):FrontagePack{
  const size=new DataView(raw).getUint32(0,true)
  const head=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,4,size))) as {v:number;ids:number[];solids?:Box[];parts:Part[]}
  if(head.v!==1)throw new Error('Unknown frontage format')
  return {ids:head.ids,solids:head.solids??[],parts:head.parts,data:raw,at:4+size}
}
export async function loadFrontages(signal?:AbortSignal,url='./assets/frontages.bin'){
  const answer=await fetch(url,{signal})
  if(!answer.ok||!answer.body)throw new Error('Frontages '+answer.status)
  return readFrontages(await new Response(answer.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
}

const chance=(i:number)=>{const v=Math.sin(i*127.1+11.7)*43758.5453;return v-Math.floor(v)}
/** Windows drawn once: a frame, blinds at different heights, and lamps behind some of them. */
function panes(cols:number,rows:number,cell:number,spandrel:number,wall:readonly number[]){
  const w=cols*cell,h=rows*cell,face=new Uint8Array(w*h*4),glow=new Uint8Array(w*h*4)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const id=Math.floor(y/cell)*cols+Math.floor(x/cell),u=(x%cell+.5)/cell,v=(y%cell+.5)/cell,k=(y*w+x)*4
    const solid=v<spandrel||v>.95||u<.06||u>.94,mullion=Math.abs(u-.5)<.022,blind=v>1-.6*chance(id+5),lit=chance(id+31)>.62
    const tone=.75+.5*chance(id),c=solid?wall:mullion?[52,56,60]:blind?[120*tone,126*tone,124*tone]:[34*tone,50*tone,62*tone]
    const warm=chance(id+77)>.3,g=!solid&&!mullion&&lit?(blind?.55:.95)*(.6+.4*v):0
    for(let e=0;e<3;e++){face[k+e]=Math.min(255,c[e]);glow[k+e]=g*(warm?[255,190,112]:[205,226,255])[e]}
    face[k+3]=glow[k+3]=255
  }
  return [face,glow].map(data=>{
    const t=new DataTexture(data,w,h)
    t.colorSpace=SRGBColorSpace;t.wrapS=t.wrapT=RepeatWrapping;t.magFilter=LinearFilter;t.minFilter=LinearMipmapLinearFilter
    t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true
    return t
  })
}
/** Stone cladding, 4 by 4 slabs of 1.48 by 0.82 m: a tone per slab, fine grain, streaks and dark joints. */
function slabs(){
  const w=256,h=256,data=new Uint8Array(w*h*4)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const id=Math.floor(y/64)*4+Math.floor(x/64),k=(y*w+x)*4,joint=x%64<1||y%64<2
    const v=(.93+.09*chance(id+3)+.05*(chance(x*3.1+y*811)-.5)+.03*Math.sin(x*.19+Math.sin(y*.049)*2))*(joint?.66:1)
    data[k]=data[k+1]=data[k+2]=Math.min(255,v*250);data[k+3]=255
  }
  const t=new DataTexture(data,w,h)
  t.colorSpace=SRGBColorSpace;t.wrapS=t.wrapT=RepeatWrapping;t.magFilter=LinearFilter;t.minFilter=LinearMipmapLinearFilter
  t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true
  return t
}
/** The same slabs over 24 by 13 m, after some rainy seasons: patches cleaned or replaced
 * at another time, and dark runs below the joints where the water comes down. */
function wornSlabs(){
  const n=1024,data=new Uint8Array(n*n*4),run=new Float32Array(n*n)
  for(let i=0;i<150;i++){
    const x=Math.floor(chance(i+900)*n),top=Math.floor(chance(i+1300)*16)*64,long=60+chance(i+1700)*330,wide=2+chance(i+2100)*9,much=.05+.13*chance(i+2500)
    for(let y=0;y<long;y++)for(let k=-wide;k<=wide;k++){
      const at=((top-y+n*2)%n)*n+(x+Math.round(k+Math.sin(y*.05+i)*1.5)+n)%n
      run[at]=Math.min(.3,run[at]+much*(1-y/long)*(1-Math.abs(k)/(wide+1)))
    }
  }
  const turn=Math.PI*2/n,tones=Array.from({length:256},(_,i)=>.92+.08*chance(i+3)),cloud=new Float32Array(129*129)
  // Whole periods across the sheet, so it repeats without a seam.
  for(let y=0;y<=128;y++)for(let x=0;x<=128;x++)cloud[y*129+x]=.055*Math.sin(x*8*turn*2+Math.sin(y*8*turn*3)*1.7)*Math.sin(y*8*turn*2+Math.sin(x*8*turn*3+1)*1.4)
  let noise=1979
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const k=(y*n+x)*4,joint=x%64<1||y%64<2,c=(y>>3)*129+(x>>3),a=(x&7)/8,b=(y&7)/8
    noise=noise*16807%2147483647
    const patch=(cloud[c]!*(1-a)+cloud[c+1]!*a)*(1-b)+(cloud[c+129]!*(1-a)+cloud[c+130]!*a)*b
    const v=(tones[(y>>6)*16+(x>>6)]!+.05*(noise/2147483647-.5)+patch-run[y*n+x]!)*(joint?.68:1)
    data[k]=Math.min(255,v*252);data[k+1]=Math.min(255,v*249);data[k+2]=Math.min(255,v*243);data[k+3]=255
  }
  return sheet(data,n,n)
}
function sheet(data:Uint8Array,w:number,h:number){
  const t=new DataTexture(data,w,h)
  t.colorSpace=SRGBColorSpace;t.wrapS=t.wrapT=RepeatWrapping;t.magFilter=LinearFilter;t.minFilter=LinearMipmapLinearFilter
  t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true
  return t
}
/** Eight by eight windows as seen from the street by day, to lay over tinted
 * glass: frame, sky in the upper half, curtains, blinds and ceiling lights.
 * The bottom row has no curtains, for doors and lobbies. */
function lights(){
  const pick=Array.from({length:200},(_,i)=>chance(i))
  const cell=64,w=cell*8,face=new Uint8Array(w*w*4),glow=new Uint8Array(w*w*4)
  for(let y=0;y<w;y++)for(let x=0;x<w;x++){
    const row=Math.floor(y/cell),id=row*8+Math.floor(x/cell),u=(x%cell+.5)/cell,v=(y%cell+.5)/cell,k=(y*w+x)*4
    const edge=Math.min(u,1-u,v,1-v),home=row>0,style=pick[id+41]!,tone=.8+.35*pick[id+7]!
    const frame=edge<.03||home&&pick[id+17]!<.6&&Math.abs(u-.5)<.014
    const drawn=home&&style<.42&&(u<.12+.3*pick[id+53]!||style<.2&&u>.86-.2*pick[id+59]!),blind=home&&style>.7&&v>1-.75*pick[id+61]!
    let c=[.3+.42*v*v,.34+.46*v*v,.37+.5*v*v].map(e=>e*tone)
    // The sky and the roof line opposite, broken by the give of the pane.
    if(v+.03*Math.sin(u*(3+6*pick[id+83]!)+id*2.4)+(u-.5)*.3*(pick[id+89]!-.5)>.45+.4*pick[id+97]!)c=c.map((e,i)=>e+[.16,.18,.2][i]!)
    if(v>.8&&v<.85&&pick[id+67]!>.45&&u%.34>.08&&u%.34<.26)c=[.95,.93,.84]
    if(drawn){const fold=.8+.2*Math.sin(u*95),cloth=[[.86,.8,.68],[.9,.88,.84],[.56,.62,.64],[.76,.6,.52]][Math.floor(pick[id+71]!*4)]!;c=cloth.map(e=>e*fold*.86)}
    if(blind)c=[.8,.79,.75].map(e=>e*(y%5<1?.72:1)*.9)
    if(frame)c=[.2,.21,.22]
    else c=c.map(e=>e*(1-.4*Math.max(0,1-edge/.09)*.6))
    const on=pick[id+31]!>.6&&!frame?(drawn||blind?.5:.9)*(.55+.45*v):0,warm=pick[id+77]!>.35
    for(let e=0;e<3;e++){face[k+e]=Math.min(255,c[e]!*255);glow[k+e]=on*(warm?[255,190,112]:[205,226,255])[e]!}
    face[k+3]=glow[k+3]=255
  }
  return [sheet(face,w,w),sheet(glow,w,w)] as const
}
/** Every pane its own corner points, with one window of the sheet to about two
 * metres of width and one to a storey. */
export function glaze(o:readonly number[],g:BufferGeometry,index:Uint16Array|Uint32Array){
  const p=g.attributes.position!.array,n=g.attributes.normal!.array,c=g.attributes.color!.array,N=index.length
  const P=new Int16Array(N*4),D=new Int8Array(N*4),C=new Uint8Array(N*4),uv=new Float32Array(N*2)
  for(let t=0;t<N;t+=3){
    const i=index[t]!*4,l=Math.hypot(n[i]!,n[i+2]!)||1,nx=n[i]!/l,nz=n[i+2]!/l,flat=Math.abs(n[i+1]!)<40
    const at=[0,1,2].map(k=>{const q=index[t+k]!*4,x=p[q]!/100+o[0]!,z=p[q+2]!/100+o[2]!;return [x*nz-z*nx,p[q+1]!/100+o[1]!] as const})
    const a=Math.min(...at.map(q=>q[0])),b=Math.max(...at.map(q=>q[0])),low=Math.min(...at.map(q=>q[1])),top=Math.max(...at.map(q=>q[1]))
    const bays=Math.max(1,Math.round((b-a)/2)),storeys=Math.max(1,Math.round((top-low)/3.4)),seed=Math.abs(Math.round(a*7)*31+Math.round(low*5)*17+Math.round((p[i]!/100+o[0]!)*nx+(p[i+2]!/100+o[2]!)*nz))
    const col=seed%8,row=low<3?0:1+(seed>>3)%7
    for(let k=0;k<3;k++){
      const q=index[t+k]!*4,m=t+k
      for(let e=0;e<4;e++){P[m*4+e]=p[q+e]!;D[m*4+e]=n[q+e]!;C[m*4+e]=c[q+e]!}
      const u=b>a?(at[k]![0]-a)/(b-a):.5,v=top>low?(at[k]![1]-low)/(top-low):.5
      uv[m*2]=flat?(col+u*bays)/8:.06;uv[m*2+1]=flat?(row+v*storeys)/8:.07
    }
  }
  g.setAttribute('position',new BufferAttribute(P,4,false));g.setAttribute('normal',new BufferAttribute(D,4,true))
  g.setAttribute('color',new BufferAttribute(C,4,true));g.setAttribute('uv',new BufferAttribute(uv,2))
  return N>65535?Uint32Array.from({length:N},(_,i)=>i):Uint16Array.from({length:N},(_,i)=>i)
}
/** Metres along the wall and up it, so slabs line up between neighbouring faces. */
function cladding(g:BufferGeometry,o:readonly number[],wide=1){
  const W=5.92*wide,H=3.28*wide
  const p=g.attributes.position.array,n=g.attributes.normal.array,uv=new Float32Array(p.length/2)
  for(let i=0;i<p.length/4;i++){
    const x=p[i*4]/100+o[0],y=p[i*4+1]/100,z=p[i*4+2]/100+o[2],a=n[i*4]/127,b=n[i*4+1]/127,c=n[i*4+2]/127
    if(Math.abs(b)>.6){uv[i*2]=x/W;uv[i*2+1]=z/W}
    else{const l=Math.hypot(a,c)||1;uv[i*2]=(c*x-a*z)/l/W;uv[i*2+1]=y/H}
  }
  g.setAttribute('uv',new BufferAttribute(uv,2))
}
/** Four original slides for the corner screen, stacked in one texture. */
const slides=4,slideSeconds=7
function screen(){
  if(typeof document==='undefined'){const t=new DataTexture(new Uint8Array([210,150,70,255]),1,1);t.colorSpace=SRGBColorSpace;t.needsUpdate=true;return t}
  const w=1024,h=256,c=document.createElement('canvas');c.width=w;c.height=h*slides
  const g=c.getContext('2d')!
  const looks=[['#5a1108','#e2962c','美高梅  MGM','澳門 · 外港新填海區'],['#eef7ee','#3fbf3a','夏日水舞','每晚八時  天幕廣場'],['#0b1f4d','#2fb4e8','濠江之夜','光影  音樂  美食'],['#3b0d3f','#e0508c','新春賀歲','恭喜發財  萬事如意']]
  looks.forEach(([a,b,title,line],i)=>{
    const y=i*h,f=g.createLinearGradient(0,y,w,y+h);f.addColorStop(0,a);f.addColorStop(.55,b);f.addColorStop(1,a)
    g.save();g.beginPath();g.rect(0,y,w,h);g.clip();g.fillStyle=f;g.fillRect(0,y,w,h)
    for(let k=0;k<9;k++){
      g.beginPath();g.moveTo(0,y+40+k*26)
      for(let x=0;x<=w;x+=32)g.lineTo(x,y+30+k*24+(28+k*3)*Math.sin((x/w)*Math.PI*2*(1+(k+i)%3)+k*.7))
      g.strokeStyle=k%2?'rgba(255,255,255,.2)':b;g.lineWidth=5+k*1.6;g.stroke()
    }
    g.textAlign='center';g.fillStyle='#fff';g.shadowColor='rgba(0,0,0,.65)';g.shadowBlur=14
    g.font='700 96px "Noto Sans TC","PingFang TC",sans-serif';g.fillText(title,w*.5,y+136)
    g.font='600 38px "Noto Sans TC","PingFang TC",sans-serif';g.fillText(line,w*.5,y+202);g.restore()
  })
  const t=new CanvasTexture(c);t.colorSpace=SRGBColorSpace;t.wrapS=RepeatWrapping;t.repeat.set(1,1/slides);t.anisotropy=8
  return t
}
/** Wide panes at street level become rooms to look into. Gives back whatever
 * glass is left: doors, narrow lights, upper floors, and any pane without the
 * depth of its own building behind it. */
export function openUp(part:Pick<Part,'o'>,g:BufferGeometry,index:Uint16Array|Uint32Array,site:readonly Building[],rooms:Rooms){
  const p=g.attributes.position!.array,n=g.attributes.normal!.array,[ox,oy,oz]=part.o,left:number[]=[],made=new Map<string,boolean>()
  for(let t=0;t<index.length;t+=3){
    const v=[0,1,2].map(k=>{const i=index[t+k]!*4;return [p[i]!/100+ox,p[i+1]!/100+oy,p[i+2]!/100+oz] as const}),i=index[t]!*4
    const l=Math.hypot(n[i]!,n[i+2]!)||1,nx=n[i]!/l,nz=n[i+2]!/l,low=Math.min(...v.map(q=>q[1])),top=Math.max(...v.map(q=>q[1]))
    const along=v.map(q=>q[0]*nz-q[2]*nx),a=Math.min(...along),b=Math.max(...along),out=v[0]![0]*nx+v[0]![2]*nz
    const key=[a,b,low,top,out,nx,nz].map(q=>q.toFixed(1)).join()
    let open=made.get(key)
    if(open===undefined){
      const at=(u:number,y:number,d:number)=>[u*nz+(out-d)*nx,y,-u*nx+(out-d)*nz] as const
      const home=(d:number)=>[a+.05,(a+b)/2,b-.05].every(u=>{const [x,,z]=at(u,0,d);return site.some(s=>contains(x,z,s.points))})
      const depth=Math.abs(n[i+1]!)>30||b-a<2.2||low>1.2||top>6||top-low<2?0:[4.2,3,2].find(d=>home(d)&&home(d/2))??0
      made.set(key,open=depth>0)
      if(open){const seed=Math.abs(Math.round(a*7+out*13));rooms.add(at,a,b,low,top,0,depth,roomKinds[seed%roomKinds.length]!,seed)}
    }
    if(!open)left.push(index[t]!,index[t+1]!,index[t+2]!)
  }
  return index instanceof Uint32Array?new Uint32Array(left):new Uint16Array(left)
}
/** Pink stone as it stands in the street, not as fresh paint: strong rose tones
 * lose two fifths of their colour and keep their brightness. */
export function dusty(c:Uint8Array){
  const out=c.slice()
  for(let i=0;i<c.length;i+=4){
    const r=c[i]!,g=c[i+1]!,b=c[i+2]!
    if(r<60||g>r*.55||b<g*.8)continue
    const y=.2126*r+.7152*g+.0722*b
    for(const [k,v] of [r,g,b].entries())out[i+k]=Math.round(v+(y-v)*.4)
  }
  return out
}
export type Reach={fine:number;far:number}
/** Narrow slabs overhead: the beam of a shop sign between two pillars, a canopy
 * over a door. Nobody can walk into them, so they have no solid of their own,
 * but a lens that stops inside one shows nothing except its paint. */
export function overhead(pack:FrontagePack|undefined){
  const out:{x:number;z:number;width:number;depth:number;yaw:number;base:number;height:number}[]=[]
  for(const q of pack?.parts??[]){
    const {data,at}=pack!,p=new Int16Array(data,at+q.p,q.n*4),index=q.w===4?new Uint32Array(data,at+q.i,q.t*3):new Uint16Array(data,at+q.i,q.t*3)
    for(let i=0;i<index.length;i+=3){
      const [a,b,c]=[index[i]!*4,index[i+1]!*4,index[i+2]!*4],low=Math.min(p[a+1]!,p[b+1]!,p[c+1]!),top=Math.max(p[a+1]!,p[b+1]!,p[c+1]!),y=q.o[1]!+top*.01
      if(top-low>5||y<2.6||y>6.5)continue
      const area=Math.abs((p[b]!-p[a]!)*(p[c+2]!-p[a+2]!)-(p[b+2]!-p[a+2]!)*(p[c]!-p[a]!))*.00005
      if(area<.8)continue
      const x0=Math.min(p[a]!,p[b]!,p[c]!)*.01,x1=Math.max(p[a]!,p[b]!,p[c]!)*.01,z0=Math.min(p[a+2]!,p[b+2]!,p[c+2]!)*.01,z1=Math.max(p[a+2]!,p[b+2]!,p[c+2]!)*.01
      // Half of an upright rectangle, no wider than a canopy. A floor or a roof is the building's own affair.
      const width=x1-x0,depth=z1-z0,short=Math.min(width,depth)
      if(short<.5||short>2.8||area<width*depth*.44)continue
      const x=q.o[0]!+(x0+x1)/2,z=q.o[2]!+(z0+z1)/2,same=out.find(s=>Math.abs(s.x-x)<.12&&Math.abs(s.z-z)<.12&&Math.abs(s.width-width)<.3&&Math.abs(s.depth-depth)<.3&&y>s.base-.7&&y<s.height+.7)
      if(same){same.base=Math.min(same.base,y-.06);same.height=Math.max(same.height,y)}else out.push({x,z,width,depth,yaw:0,base:y-.06,height:y})
    }
  }
  return out
}
export const phoneReach:Reach={fine:62,far:420},deskReach:Reach={fine:125,far:900}

export class Frontages extends Group{
  readonly claimed:readonly number[]
  readonly colliders:MappedCollider[]
  private readonly near:{mesh:Mesh;fine:boolean}[]=[]
  private readonly finishes:Material[]
  private readonly reach:Reach
  private readonly backs:Mesh[]=[]
  private last=-1
  constructor(buildings:Building[],pack:FrontagePack|undefined,reach:Reach=deskReach,rooms?:Rooms){
    super()
    this.reach=reach
    this.name='street frontages'
    const known=new Set(buildings.map(b=>b.id)),ids=new Set((pack?.ids??[]).filter(id=>known.has(id)))
    this.claimed=[...ids]
    const site=buildings.filter(b=>ids.has(b.id))
    this.colliders=residentWalls(site,ids).flatMap(b=>b.walls)
    for(const [x0,z0,x1,z1,top=1.6] of pack?.solids??[])this.colliders.push({id:-1,kind:'column',seed:0,x:(x0+x1)/2,z:(z0+z1)/2,width:x1-x0,depth:z1-z0,yaw:0,base:0,mappedBase:0,height:top,
      heightSource:'estimated',points:[[x0,z0],[x1,z0],[x1,z1],[x0,z1]]})
    const paint={vertexColors:true,side:DoubleSide}
    const [bay,bayGlow]=panes(8,8,32,.0,[70,74,78]),[flat,flatGlow]=panes(14,8,24,.34,[206,202,194])
    const window=rooms&&lights()
    this.finishes=[
      new MeshStandardMaterial({...paint,name:'stone',roughness:.78,map:rooms?wornSlabs():slabs()}),
      new MeshStandardMaterial({...paint,name:'metal',roughness:.36,metalness:.45}),
      new MeshStandardMaterial({...paint,name:'glass',roughness:window?.2:.13,metalness:window?.2:.35,...(window&&{color:new Color(1.9,1.9,1.9),map:window[0],emissiveMap:window[1],emissive:0xffffff})}),
      new MeshStandardMaterial({...paint,name:'room',roughness:.2,metalness:.2,map:bay,emissiveMap:bayGlow,emissive:0xffffff}),
      new MeshBasicMaterial({...paint,name:'sign'}),
      new MeshStandardMaterial({...paint,name:'flat',roughness:.6,map:flat,emissiveMap:flatGlow,emissive:0xffffff}),
      new MeshStandardMaterial({...paint,name:'lobby',roughness:.16,metalness:.25,emissive:0xffb469}),
      new MeshBasicMaterial({name:'screen',side:DoubleSide,map:screen()}),
    ]
    for(const part of pack?.parts??[]){
      const g=new BufferGeometry(),{data,at}=pack!
      g.setAttribute('position',new BufferAttribute(new Int16Array(data,at+part.p,part.n*4),4,false))
      g.setAttribute('normal',new BufferAttribute(new Int8Array(data,at+part.d,part.n*4),4,true))
      const own=new Uint8Array(data,at+part.c,part.n*4)
      g.setAttribute('color',new BufferAttribute(rooms&&part.m===0?dusty(own):own,4,true))
      // Housing walls carry metres, glazing one unit per bay and storey.
      if(part.u!==undefined){
        const uv=new Float32Array(data.slice(at+part.u,at+part.u+part.n*8)),[a,b]=part.m===5?[1/23,1/25.6]:part.m===7?[1,1]:[1/8,1/8]
        for(let i=0;i<uv.length;i+=2){uv[i]*=a;uv[i+1]*=b}
        g.setAttribute('uv',new BufferAttribute(uv,2))
      }
      if(part.m===0)cladding(g,part.o,rooms?4:1)
      const index=part.w===4?new Uint32Array(data,at+part.i,part.t*3):new Uint16Array(data,at+part.i,part.t*3)
      const kept=rooms&&(part.m===6||part.m===2)?openUp(part,g,index,site,rooms):index
      if(!kept.length){g.dispose();continue}
      g.setIndex(new BufferAttribute(rooms&&part.m===2?glaze(part.o,g,kept):kept,1))
      const box=new Vector3(),p=g.attributes.position.array,lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9]
      for(let i=0;i<p.length;i++)if(i%4<3){lo[i%4]=Math.min(lo[i%4],p[i]);hi[i%4]=Math.max(hi[i%4],p[i])}
      box.set((lo[0]+hi[0])/2,(lo[1]+hi[1])/2,(lo[2]+hi[2])/2)
      g.boundingSphere=new Sphere(box,Math.hypot(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])/2)
      const mesh=new Mesh(g,this.finishes[part.m]),fine=!!part.f
      mesh.name='frontage:'+mesh.material.name+(fine?':fine':'')
      mesh.position.set(...part.o);mesh.scale.setScalar(.01)
      mesh.updateMatrix();mesh.matrixAutoUpdate=false
      mesh.receiveShadow=part.m!==4&&part.m!==7;mesh.castShadow=!fine&&(part.m===0||part.m===5)
      this.add(mesh);this.near.push({mesh,fine})
    }
    this.updateMatrixWorld(true)
  }
  /** Windows, pipes and condensers for the big bare walls between the offices. */
  dress(){
    if(this.backs.length||!this.near.length)return
    const {trim,meshes}=dressGables(this.finishes[2]!)
    this.finishes.push(trim)
    for(const mesh of meshes){this.add(mesh);this.backs.push(mesh);mesh.updateMatrixWorld(true)}
  }
  update(camera:Vector3,night:number,wet:number){
    for(const {mesh,fine} of this.near){
      const s=mesh.geometry.boundingSphere!,r=s.radius*.01
      const x=mesh.position.x+s.center.x*.01-camera.x,y=s.center.y*.01-camera.y,z=mesh.position.z+s.center.z*.01-camera.z
      // Measure to the near side, so a long part does not vanish while the player stands beside it.
      mesh.visible=Math.hypot(x,y,z)-r*.6<(fine?this.reach.fine:this.reach.far)
    }
    const show=(this.finishes[7] as MeshBasicMaterial).map!,slide=Math.floor(performance.now()/1000/slideSeconds)%slides
    show.offset.set(0,1-(slide+1)/slides)
    const state=Math.round(night*100)*200+Math.round(wet*100)
    if(state===this.last)return
    this.last=state
    for(const m of this.finishes){
      if(m instanceof MeshBasicMaterial)m.color.setScalar(m.name==='screen'?1.05+.5*night:.8+.85*night)
      else if(m instanceof MeshStandardMaterial)m.emissiveIntensity=m.name==='room'||m.name==='flat'?.02+.85*night:m.name==='lobby'?.16+.6*night:m.name==='glass'&&m.emissiveMap?.02+.7*night:0
      if(m.name==='stone')(m as MeshStandardMaterial).roughness=.78-.25*wet
    }
  }
  dispose(){
    for(const {mesh} of this.near)mesh.geometry.dispose()
    for(const mesh of this.backs)mesh.geometry.dispose()
    for(const m of this.finishes){if(m instanceof MeshBasicMaterial)m.map?.dispose();if(m instanceof MeshStandardMaterial){m.map?.dispose();m.emissiveMap?.dispose()}m.dispose()}
    this.clear()
  }
}
