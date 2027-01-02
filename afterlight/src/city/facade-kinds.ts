/** Sixteen kinds of ordinary street wall, painted from simple shapes after
 * looking at how blocks in the outer harbour are finished. Not one is a copy
 * of a real building and no photograph is embedded. */
import {weather} from '../render/weathering.ts'
import {BufferGeometry,CanvasTexture,Color,Float32BufferAttribute,Mesh,MeshStandardMaterial,RepeatWrapping,SRGBColorSpace,LinearMipmapLinearFilter} from 'three'
import type {Batch,Detail} from './architecture.ts'
import type {Elevation} from './facade-surface.ts'

type Box=readonly [l:number,b:number,r:number,t:number]
export type Paint={paint:(p:Painter,r:()=>number,floor:number)=>void}
export type Kind=Paint&{
  /** Opening as shares of the bay and the storey, measured from the lower left. */
  win:Box
  trim:number;rail:number;accent:number
  /** Shares of bays with an air conditioner, a balcony and a window cage. */
  ac:number;deck:number;cage:number
  rib?:number;band?:number;sill?:boolean;hood?:boolean;shutters?:boolean;round?:boolean
}
const floors=4,cell=256
export class Painter{
  private readonly map:CanvasRenderingContext2D
  private readonly finish:CanvasRenderingContext2D
  private readonly lamps:CanvasRenderingContext2D
  private x=0
  private y=0
  constructor(map:CanvasRenderingContext2D,finish:CanvasRenderingContext2D,lamps:CanvasRenderingContext2D){this.map=map;this.finish=finish;this.lamps=lamps}
  at(column:number,floor:number){this.x=column*cell;this.y=(floors-1-floor)*cell}
  clip(on:boolean){for(const c of [this.map,this.finish,this.lamps])if(on){c.save();c.beginPath();c.rect(this.x,this.y,cell,cell);c.clip()}else c.restore()}
  /** Shares of the cell, y upwards. Height and roughness go to the finish sheet. */
  rect(l:number,b:number,r:number,t:number,color:string,h=150,rough=215,metal=0,lamp=''){
    const x=this.x+l*cell,y=this.y+(1-t)*cell,w=(r-l)*cell,k=(t-b)*cell
    this.map.fillStyle=color;this.map.fillRect(x,y,w,k)
    this.finish.fillStyle='rgb('+h+','+rough+','+metal+')';this.finish.fillRect(x,y,w,k)
    this.lamps.fillStyle=lamp||'#000';this.lamps.fillRect(x,y,w,k)
  }
  shade(l:number,b:number,r:number,t:number,color:string){this.map.fillStyle=color;this.map.fillRect(this.x+l*cell,this.y+(1-t)*cell,(r-l)*cell,(t-b)*cell)}
  tiles(across:number,up:number,joint:string,light=.05,r:()=>number=Math.random){
    const w=1/across,h=1/up
    for(let i=0;i<across;i++)for(let j=0;j<up;j++){const n=r();if(n<.4)this.shade(i*w,j*h,(i+1)*w,(j+1)*h,n<.2?'rgba(0,0,0,'+light+')':'rgba(255,255,255,'+light+')')}
    for(let i=0;i<across;i++)this.shade(i*w,0,i*w+1.2/cell,1,joint)
    for(let j=0;j<up;j++)this.shade(0,j*h,1,j*h+1.2/cell,joint)
  }
  /** Rain marks running down from ledges, soot under slabs. */
  /** A stain without an edge. */
  cloud(x:number,y:number,w:number,h:number,rgb:string,dark:number){
    const c=this.map;c.save();c.translate(this.x+x*cell,this.y+(1-y)*cell);c.scale(w*cell,h*cell)
    const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,`rgba(${rgb},${dark.toFixed(3)})`);g.addColorStop(.55,`rgba(${rgb},${(dark*.55).toFixed(3)})`);g.addColorStop(1,`rgba(${rgb},0)`)
    c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
  }
  /** A crack no wider than a hair. */
  hair(points:readonly (readonly [number,number])[],wide:number,dark:number){
    const c=this.map;c.save();c.strokeStyle=`rgba(40,35,28,${dark})`;c.lineWidth=wide;c.lineJoin='round';c.beginPath()
    points.forEach(([u,v],i)=>{const x=this.x+u*cell,y=this.y+(1-v)*cell;if(i)c.lineTo(x,y);else c.moveTo(x,y)});c.stroke();c.restore()
  }
  /** Water that ran down from `top`: dark where it began, soft at the sides, gone at the end. */
  trickle(x:number,top:number,wide:number,long:number,rgb:string,dark:number){
    const c=this.map,y0=this.y+(1-top)*cell,y1=Math.min(this.y+cell,y0+long*cell)
    for(const [k,w] of [[.3,1],[.35,.62],[.35,.3]] as const){
      const g=c.createLinearGradient(0,y0,0,y1);g.addColorStop(0,`rgba(${rgb},${(dark*k).toFixed(3)})`);g.addColorStop(.3,`rgba(${rgb},${(dark*k*.6).toFixed(3)})`);g.addColorStop(1,`rgba(${rgb},0)`)
      const a=this.x+x*cell,h=w*wide*cell/2;c.fillStyle=g;c.beginPath();c.moveTo(a-h,y0);c.lineTo(a+h,y0);c.lineTo(a+h*.35,y1);c.lineTo(a-h*.35,y1);c.fill()
    }
  }
  weather(r:()=>number,much:number,under=.3){
    // Damp and soot lie in soft clouds; only a few thin marks run down out of them.
    for(let k=0;k<7*much;k++)this.cloud(r(),r(),.07+r()*.2,.04+r()*.13,r()<.28?'214,206,190':'46,42,35',.035+r()*.06)
    for(let k=0;k<5*much;k++){const t=r()<.6?under+r()*.03:1;this.trickle(r(),t,.008+r()*.018,.08+r()*.22*Math.min(2,much),'38,34,28',.06+r()*.13)}
    this.shade(0,.93,1,1,'rgba(30,26,22,.12)');this.shade(0,0,1,.035,'rgba(255,255,255,.08)')
  }
  glass(l:number,b:number,r:number,t:number,tone:[number,number,number],n:()=>number,curtains=true){
    const lit=n()<(curtains?.32:.2)?!curtains?'rgb(120,104,78)':n()<.6?'rgb(255,196,122)':'rgb(178,214,236)':'',steps=9
    for(let i=0;i<steps;i++){const k=.62+i/steps*.72,y0=b+(t-b)*i/steps,y1=b+(t-b)*(i+1)/steps+.002;this.rect(l,y0,r,Math.min(t,y1),'rgb('+tone.map(v=>Math.min(255,Math.round(v*k))).join()+')',96,52,150,lit)}
    if(curtains&&n()<.55){const w=(r-l)*(.14+n()*.34),c=['#c9bfa9','#e8e2d2','#8fa3a6','#b98f7a','#d8c9a1'][Math.floor(n()*5)]!,s=n()<.5;this.rect(s?l:r-w,b,s?l+w:r,t,c,100,190,0,lit&&'rgb(150,112,74)');for(let k=0;k<5;k++)this.shade((s?l:r-w)+w*k/5,b,(s?l:r-w)+w*(k+.35)/5,t,'rgba(0,0,0,.13)')}
    if(curtains&&n()<.25)this.rect(l,t-(t-b)*(.25+n()*.4),r,t,'#d9d5c7',104,190,0,lit&&'rgb(140,120,92)')
    // A slanting reflection of the sky and a dark lintel shadow.
    this.shade(l,b+(t-b)*.62,r,b+(t-b)*.7,'rgba(220,235,242,.16)');this.shade(l,t-.03,r,t,'rgba(0,0,0,.4)');this.shade(l,b,l+.016,t,'rgba(0,0,0,.28)')
  }
  frame(l:number,b:number,r:number,t:number,color:string,w=.014,across=2,transom=0){
    const f=(a:number,c:number,d:number,e:number)=>this.rect(a,c,d,e,color,184,120,90)
    f(l,b,r,b+w);f(l,t-w,r,t);f(l,b,l+w,t);f(r-w,b,r,t)
    for(let i=1;i<across;i++)f(l+(r-l)*i/across-w/2,b,l+(r-l)*i/across+w/2,t)
    if(transom)f(l,b+(t-b)*transom-w/2,r,b+(t-b)*transom+w/2)
  }
}
export const window=(p:Painter,r:()=>number,w:Box,tone:[number,number,number],frame:string,across=2,transom=.72,surround?:string)=>{
  if(surround)p.rect(w[0]-.03,w[1]-.03,w[2]+.03,w[3]+.03,surround,190)
  p.glass(...w,tone,r);p.frame(...w,frame,.014,across,transom);p.shade(w[0]-.03,w[1]-.05,w[2]+.03,w[1]-.02,'rgba(0,0,0,.2)')
}
const smoke:[number,number,number]=[58,70,78],green:[number,number,number]=[46,98,88],blue:[number,number,number]=[60,102,138],bronze:[number,number,number]=[92,70,52],teal:[number,number,number]=[42,106,112]
/** A tall window under a round head. */
const arch=(p:Painter,r:()=>number,[l,b,R,t]:Box,frame:string)=>{
  const c=(l+R)/2,h=(R-l)/2,spring=t-h*.9
  p.glass(l,b,R,spring,smoke,r)
  for(let i=0;i<14;i++){const y=i/14,w=h*Math.sqrt(1-y*y);p.rect(c-w,spring+y*h*.9,c+w,spring+(i+1)/14*h*.9,'#4a5960',96,52,150)}
  p.frame(l,b,R,spring,frame,.02,2,.55);p.rect(c-.01,spring,c+.01,t-.02,frame,184,120,90)
  p.shade(l,b,l+.03,spring,'rgba(0,0,0,.3)')
}
/** French windows behind a pair of louvred shutters, one of them sometimes open. */
const louvres=(p:Painter,r:()=>number,[l,b,R,t]:Box,color:string)=>{
  const open=r()<.45,c=(l+R)/2
  p.glass(l,b,R,t,smoke,r)
  for(const [x0,x1] of open?[[l,l+(R-l)*.2],[R-(R-l)*.2,R]]:[[l,c-.005],[c+.005,R]]){
    p.rect(x0!,b,x1!,t,color,170,190)
    for(let y=b+.03;y<t-.03;y+=.026)p.shade(x0!+.02,y,x1!-.02,y+.011,'rgba(0,0,0,.28)')
  }
  p.frame(l,b,R,t,color,.016,open?2:1,0);p.weather(r,.9,b)
}
export const oldTown=16
/** Plaster houses on pillars; the concrete one is the rarest. */
export const oldKind=(id:number)=>{let n=Math.abs(id|0);n=Math.imul(n^(n>>>16),0x45d9f3b)>>>0;n=(n^(n>>>15))>>>0;return oldTown+[0,1,2,3,4,0,1,3,0,5,4][n%11]!}
export const kinds:Kind[]=[
  {win:[.14,.3,.86,.8],trim:0xe6d4cb,rail:0x9aa0a0,accent:0xa2564c,ac:.6,deck:.05,cage:.3,sill:true,paint(p,r){p.rect(0,0,1,1,'#d9b0a4');p.tiles(24,24,'rgba(120,70,60,.22)',.07,r);p.rect(0,0,1,.07,'#efe3da',185);window(p,r,this.win,smoke,'#c3c8c8',3);p.weather(r,1.1)}},
  {win:[.05,.28,.95,.84],trim:0xa39a8c,rail:0x4c5552,accent:0x3c6a5b,ac:.7,deck:0,cage:.1,sill:true,hood:true,paint(p,r){p.rect(0,0,1,1,'#a79c8d');p.tiles(3,2,'rgba(60,52,44,.24)',.05,r);window(p,r,this.win,green,'#39443f',4,.66);p.weather(r,1.7)}},
  {win:[.2,.3,.8,.82],trim:0xede2c8,rail:0x7d8382,accent:0x6d7f6a,ac:.55,deck:.1,cage:.75,sill:true,paint(p,r){p.rect(0,0,1,1,'#e3d3b0');p.rect(0,.92,1,1,'#d3c095',175);window(p,r,this.win,smoke,'#d5d9d6',2);p.weather(r,1.4)}},
  {win:[.03,.36,.97,.82],trim:0xf0f1ec,rail:0x59676d,accent:0x3e6d97,ac:.35,deck:0,cage:0,paint(p,r){p.rect(0,0,1,1,'#e7ebe8');p.tiles(20,24,'rgba(110,130,140,.24)',.05,r);p.rect(0,.1,1,.27,'#5e8fb5',160);p.tiles(20,24,'rgba(110,130,140,.12)',.02,r);window(p,r,this.win,smoke,'#eef1f0',4);p.weather(r,.8,.36)}},
  {win:[.25,.24,.75,.78],trim:0xd9b9aa,rail:0x3f5b5c,accent:0x9b6a5c,ac:0,deck:0,cage:0,round:true,band:.1,paint(p,r,f){p.rect(0,0,1,1,'#c79c8d');p.tiles(4,4,'rgba(90,50,42,.35)',.06,r);if(f%2){window(p,r,this.win,teal,'#24413f',2,.5,'#b07f70')}else{p.rect(.36,.32,.64,.68,'#a97a6c',190);p.glass(.4,.37,.6,.63,teal,r,false);p.frame(.4,.37,.6,.63,'#24413f',.012,2,.5)}p.weather(r,.6)}},
  {win:[.1,.16,.9,.86],trim:0xb7aa9a,rail:0x4b5354,accent:0x8b8073,ac:0,deck:0,cage:0,rib:.34,band:.2,paint(p,r){p.rect(0,0,1,1,'#b1a494');p.tiles(3,3,'rgba(70,60,50,.36)',.05,r);p.rect(.1,.16,.9,.86,'#4c4a47',70);p.glass(.14,.2,.86,.7,smoke,r);p.frame(.14,.2,.86,.7,'#5d6464',.012,3);p.shade(.1,.72,.9,.86,'rgba(0,0,0,.38)');p.weather(r,.9,.16)}},
  {win:[.28,.22,.72,.82],trim:0xfff3d8,rail:0x2d5a4c,accent:0x2f6b57,ac:.15,deck:.35,cage:0,sill:true,hood:true,shutters:true,paint(p,r){p.rect(0,0,1,1,'#d4ad69');p.rect(0,.93,1,1,'#fbf0d6',200);p.rect(.22,.18,.78,.88,'#fbf0d6',195);window(p,r,this.win,smoke,'#f4ecd8',2,.7);p.weather(r,1.2,.2)}},
  {win:[0,.22,1,1],trim:0x8ea0a8,rail:0x2f3d45,accent:0x2f3d45,ac:0,deck:0,cage:0,rib:.08,paint(p,r){p.rect(0,0,1,.22,'#33424b',150,70,120);p.glass(0,.22,1,1,blue,r,false);p.frame(0,0,1,1,'#26323a',.012,3);p.frame(0,.22,1,1,'#26323a',.01,3)}},
  {win:[0,.34,1,.86],trim:0xbca78c,rail:0x4a3b2e,accent:0x6d523c,ac:0,deck:0,cage:0,band:.12,paint(p,r){p.rect(0,0,1,1,'#a88e72',160,150);p.tiles(4,2,'rgba(50,34,22,.36)',.05,r);p.glass(0,.34,1,.86,bronze,r);p.frame(0,.34,1,.86,'#382a20',.014,4);p.weather(r,.5,.34)}},
  {win:[.12,.3,.88,.78],trim:0xe4dccb,rail:0x858b89,accent:0xb48c67,ac:.8,deck:0,cage:.15,rib:.12,sill:true,paint(p,r){p.rect(0,0,1,1,'#d8ccb6');p.tiles(12,16,'rgba(100,84,62,.18)',.05,r);p.rect(.46,0,.54,1,'#b99c7c',180);p.glass(.12,.3,.45,.78,smoke,r);p.frame(.12,.3,.45,.78,'#cfd3d0',.012,2,.7);p.glass(.55,.3,.88,.78,smoke,r);p.frame(.55,.3,.88,.78,'#cfd3d0',.012,2,.7);p.weather(r,1)}},
  {win:[.24,.26,.76,.84],trim:0xc4c0b4,rail:0x53493d,accent:0x6f4a34,ac:.25,deck:.3,cage:.2,sill:true,hood:true,paint(p,r){p.rect(0,0,1,1,'#aeb0a7');for(let k=0;k<420;k++)p.shade(r(),r(),r()+.01,r()+.01,'rgba(60,60,54,.03)');p.rect(0,.94,1,1,'#c9c6b9',190);window(p,r,this.win,smoke,'#6f4a34',3,.7,'#c4c0b4');p.weather(r,2)}},
  {win:[.16,.24,.84,.84],trim:0xf4f4ea,rail:0xdfe6df,accent:0x4f8a73,ac:.4,deck:.7,cage:.05,sill:true,paint(p,r){p.rect(0,0,1,1,'#a5beae');p.tiles(18,18,'rgba(60,100,80,.16)',.05,r);p.rect(0,0,1,.1,'#f0f2e8',190);window(p,r,this.win,smoke,'#f1f4ee',3);p.weather(r,1.1,.24)}},
  {win:[0,.12,1,1],trim:0xa9bcc4,rail:0x496576,accent:0x5f8296,ac:0,deck:0,cage:0,band:.06,paint(p,r){p.rect(0,0,1,.12,'#8ba3ad',165,90,90);p.glass(0,.12,.5,1,[84,132,150],r,false);p.glass(.5,.12,1,1,[70,118,140],r,false);p.frame(0,.12,1,1,'#b7c6cb',.014,2,.3)}},
  {win:[.2,.08,.8,.94],trim:0xd8bb7c,rail:0x7b6437,accent:0xc49a4e,ac:0,deck:0,cage:0,rib:.3,paint(p,r){p.rect(0,0,1,1,'#cfb483',170,130,60);p.shade(0,0,.05,1,'rgba(90,60,20,.3)');p.glass(.2,.08,.8,.94,bronze,r);p.frame(.2,.08,.8,.94,'#8b6c38',.016,2,.5);p.weather(r,.4,.08)}},
  {win:[.14,.28,.86,.8],trim:0xe6ddd0,rail:0x5b5450,accent:0x7c3127,ac:.65,deck:.1,cage:.4,sill:true,paint(p,r){p.rect(0,0,1,1,'#a4523f');p.tiles(16,32,'rgba(240,210,190,.2)',.09,r);p.rect(0,0,1,.09,'#dfd5c5',188);window(p,r,this.win,smoke,'#dcdcd4',3,.7);p.weather(r,1.3)}},
  {win:[.05,.12,.95,.9],trim:0xdcd8cc,rail:0x6e7674,accent:0x57736e,ac:.5,deck:0,cage:0,band:.26,paint(p,r){p.rect(0,0,1,1,'#c8c3b6');p.rect(.05,.12,.95,.4,'#7fa39b',150);p.glass(.05,.4,.95,.9,green,r);p.frame(.05,.12,.95,.9,'#d9dcd7',.014,5,.36);p.weather(r,1.6,.12)}},
  // The old town: plaster houses of the twenties and thirties on pillars.
  {win:[.24,.14,.76,.86],trim:0xf3f0e6,rail:0x3c4746,accent:0xe9e5d8,ac:.1,deck:0,cage:0,rib:.13,band:.12,sill:true,paint(p,r){p.rect(0,0,1,1,'#ebe7da');p.rect(.16,.1,.84,.95,'#f6f3ea',185);arch(p,r,this.win,'#2f3836');p.weather(r,.8,.12)}},
  {win:[.22,.1,.78,.84],trim:0xfbf3dc,rail:0x2f5d4a,accent:0x2f6a52,ac:.15,deck:.3,cage:0,band:.1,shutters:false,hood:true,paint(p,r){p.rect(0,0,1,1,'#ead9ae');p.rect(0,.92,1,1,'#f9f0d8',190);p.rect(.16,.07,.84,.88,'#f9f0d8',190);louvres(p,r,this.win,'#2f6a52')}},
  {win:[.2,.18,.8,.84],trim:0xf2f5ec,rail:0xe6ece4,accent:0x6fae9a,ac:.2,deck:.15,cage:0,rib:.1,band:.1,sill:true,paint(p,r){p.rect(0,0,1,1,'#a6c6b8');p.rect(0,0,1,.1,'#eef4ea',185);p.rect(.15,.13,.85,.89,'#f1f5ec',190);window(p,r,this.win,smoke,'#f4f6f0',2,.68);p.weather(r,.9,.18)}},
  {win:[.24,.14,.76,.86],trim:0xf8ecdf,rail:0x4b4d4a,accent:0xb9665a,ac:.15,deck:.2,cage:0,rib:.11,band:.12,sill:true,paint(p,r){p.rect(0,0,1,1,'#e0a896');p.rect(.17,.09,.83,.94,'#f6e9db',188);arch(p,r,this.win,'#5a3a30');p.weather(r,1,.12)}},
  {win:[.24,.12,.76,.84],trim:0xfdf3d6,rail:0x40534c,accent:0x7a3f2c,ac:.2,deck:.25,cage:0,rib:.1,sill:true,hood:true,paint(p,r){p.rect(0,0,1,1,'#dfb663');p.rect(0,.93,1,1,'#fbf1d5',195);p.rect(.18,.08,.82,.88,'#fbf1d5',190);louvres(p,r,this.win,'#7a3f2c')}},
  {win:[.08,.34,.92,.82],trim:0xd9d6cb,rail:0x6b7370,accent:0x8b9a93,ac:.5,deck:.1,cage:.1,band:.34,paint(p,r){p.rect(0,0,1,1,'#cfcabd');p.rect(0,.1,1,.3,'#dfdacd',180);window(p,r,this.win,green,'#dfe2dc',4,.66);p.weather(r,1.6,.34)}},
]
/** Schools, clinics and government houses: long bands of glass between plain piers. */
export const publicKind=(id:number)=>{let n=Math.abs(id|0);n=Math.imul(n^(n>>>16),0x45d9f3b)>>>0;return [5,15,9,3,21][(n^(n>>>15))%5]!}
/** Which finishes suit a building of this use and height. */
export function kindOf(id:number,height:number,office:boolean,house=0){
  const list=height>43?office?[7,8,12,13]:[7,9,12,13,3,15,8]:office?[4,5,8,12,7]:height>24?[0,1,2,3,9,11,14,15,5]:[0,1,2,6,10,11,14,4,15]
  let n=Math.abs(id|0);n=Math.imul(n^(n>>>16),0x45d9f3b)>>>0;n=(n^(n>>>15))>>>0
  // Four steps along never lands on the same finish next door.
  const m=list.length
  return list[((n+house*(m%2?2:3))%m+m)%m]!
}
function dice(seed:number){let n=seed*7919+31;return ()=>{n=Math.imul(n^(n>>>15),0x2c1b3c6d);n=Math.imul(n^(n>>>12),0x297a2d39);n^=n>>>15;return (n>>>0)/4294967296}}
function build(list:readonly Paint[],name:string){
  const N=list.length
  const make=(k:number)=>{const c=document.createElement('canvas');c.width=N*cell*k;c.height=floors*cell*k;const g=c.getContext('2d')!;g.scale(k,k);return {c,g}}
  const map=make(1),finish=make(.5),lamps=make(.5),p=new Painter(map.g,finish.g,lamps.g)
  list.forEach((kind,i)=>{for(let f=0;f<floors;f++){const r=dice(i*17+f*5+3);p.at(i,f);p.clip(true);kind.paint(p,r,f);p.clip(false)}})
  const tex=(c:HTMLCanvasElement,name:string,srgb:boolean)=>{const t=new CanvasTexture(c);t.name=name;t.wrapT=RepeatWrapping;t.anisotropy=4;t.minFilter=LinearMipmapLinearFilter;if(srgb)t.colorSpace=SRGBColorSpace;return t}
  return {map:tex(map.c,name,true),finish:tex(finish.c,'Street wall relief',false),lamps:tex(lamps.c,'Rooms at night',true)}
}
const shared=new Map<string,{maps:ReturnType<typeof build>;users:number}>()

/** A tower is not one sheet of windows from top to bottom. Stretches of storeys, and
 * in the tallest an open refuge floor between them. */
export function storeys(rows:number,seed:number):readonly (readonly [from:number,to:number,open:boolean])[]{
  if(rows<22)return [[0,rows,false]]
  const at=Math.round(rows*(.42+(seed>>>4)%4*.05))
  return [[0,at,false],[at,at+1,true],[at+1,rows,false]]
}
/** How far the wells between the stacks of a tower are let in. */
export const wellDepth=1.7
/** Flats want air on two sides, so a residential tower is cut in by a well between every few stacks. */
export function inWell(f:Stretch,column:number,columns:number,rows:number){return toWell(f,column,columns,rows)===0}
/** A wall, or one length of a long wall that carries on into the next. */
export type Stretch={seed:number;joined?:boolean}
/** Columns from here to the nearest well. Long walls come in lengths of three or four
 * windows, so the well closes each length but the last; a wide wall of one piece has its own. */
function toWell({seed,joined}:Stretch,column:number,columns:number,rows:number){
  if(rows<10||columns<3)return Infinity
  let near=joined?columns-1-column:Infinity
  if(columns<5)return near
  const n=Math.max(1,Math.round(columns/(5+(seed>>>8)%2)))
  for(let i=1;i<=n;i++)near=Math.min(near,Math.abs(Math.floor(i*columns/(n+1)+(i*2>n+1?0:.01))-column))
  return near
}
/** A front of nothing but glass has no flats behind it. */
export const allGlass=(k:Kind)=>k.win[0]===0
/** Flats in a tower stand in stacks: a shaded well between every few of them, and on
 * some the tiles of one stack are another colour. */
export function bayTone(f:Stretch,column:number,columns:number,rows:number):readonly [number,number,number]{
  if(rows<10||columns<3)return [1,1,1]
  const style=(f.seed>>>6)%4,at=toWell(f,column,columns,rows)
  if(at===0)return [.72,.72,.76]
  if(style===1&&at===1)return [.86,.62,.52]
  if(style===2&&at===1)return [.66,.78,.8]
  if(at===2)return [1.05,1.05,1.04]
  return [1,1,1]
}
/** How far a stack of bay windows stands out, and the height it begins at: above the balconies,
 * cages and condensers that are modelled one by one against the flat of the wall. */
export const bayDepth=.62,bayFoot=25.5
/** Flats sell by their bay windows: on a tower whole stacks of rooms stand out from the
 * front, beside the wells, every other window or every third. From a square away that is what gives a tower its ribs. */
export function inBay(f:Stretch,column:number,columns:number,rows:number){
  const style=(f.seed>>>11)%3,at=toWell(f,column,columns,rows)
  return rows>=14&&columns>=3&&at>0&&(style===1?at===1:style===2?(at===Infinity?column:at)%2===1:column%3===1)
}
const plainBay=[1,1,1] as const
export class KindSheets{
  private readonly at:number[]=[]
  private readonly uv:number[]=[]
  private readonly tint:number[]=[]
  private readonly index:number[]=[]
  private readonly color=new Color()
  private readonly list:readonly Paint[]
  private readonly name:string
  constructor(list:readonly Paint[]=kinds,name='Street walls of every kind'){this.list=list;this.name=name}
  get count(){return this.index.length}
  get arrays(){return {position:this.at,uv:this.uv,color:this.tint,index:this.index}}
  panel(f:Elevation,bottom:number,columns:number,rows:number,kind:number|((column:number)=>number),shade:number,tone?:number){
    // Slight differences of age and paint between blocks of one kind.
    const c=this.color.setHSL((shade%7)/7*.09+.05,.14,.79+(shade>>>3)%6*.036),N=this.list.length
    if(tone!==undefined)c.multiply(new Color(tone))
    const step=(f.top-bottom)/rows,parts=storeys(rows,f.seed)
    for(let col=0;col<columns;col++){
      const sheet=typeof kind==='number'?kind:kind(col),flats=this.list!==kinds||!allGlass(kinds[sheet]!),bay=flats?bayTone(f,col,columns,rows):plainBay,well=flats&&inWell(f,col,columns,rows),back=well?-wellDepth:0
      const quad=(list:readonly (readonly [u:number,out:number,y:number,tu:number,tv:number])[],dim:number)=>{
        const first=this.at.length/3
        for(const [o,out,y,tu,tv] of list){this.at.push(f.x+f.c*o+f.s*out,y,f.z-f.s*o+f.c*out);this.tint.push(c.r*dim,c.g*dim,c.b*dim);this.uv.push((sheet+tu)/N,tv)}
        this.index.push(first,first+1,first+2,first,first+2,first+3)
      }
      for(const [n,[from,to,open]] of parts.entries()){
        const first=this.at.length/3,v0=((f.seed>>>9)+col*3+n)%floors,k=open?.34:1
        for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]] as const){
          const o=((col+u)/columns-.5)*f.width
          this.at.push(f.x+f.c*o+f.s*back,v?(to===rows?f.top:bottom+to*step):bottom+from*step,f.z-f.s*o+f.c*back);this.tint.push(c.r*bay[0]*k,c.g*bay[1]*k,c.b*bay[2]*k)
          this.uv.push((sheet+.004+u*.992)/N,(v0+v*(to-from))/floors)
        }
        this.index.push(first,first+1,first+2,first,first+2,first+3)
        if(!well)continue
        // The flanks of the well, plain wall from the plane of the front to its back.
        const o0=(col/columns-.5)*f.width,o1=((col+1)/columns-.5)*f.width,y0=bottom+from*step,y1=to===rows?f.top:bottom+to*step,v1=(v0+to-from)/floors
        quad([[o0,0,y0,.006,v0/floors],[o0,back,y0,.03,v0/floors],[o0,back,y1,.03,v1],[o0,0,y1,.006,v1]],.72)
        quad([[o1,back,y0,.03,v0/floors],[o1,0,y0,.006,v0/floors],[o1,0,y1,.006,v1],[o1,back,y1,.03,v1]],.66)
        if(!n)quad([[o0,0,y0,.006,.01],[o1,0,y0,.03,.01],[o1,back,y0,.03,.02],[o0,back,y0,.006,.02]],.6)
      }
      if(!flats||!inBay(f,col,columns,rows))continue
      const foot=Math.max(0,Math.ceil((bayFoot-bottom)/step))
      for(const [n,[low,to,open]] of parts.entries()){
        const from=Math.max(low,foot)
        if(open||to-from<3)continue
        const end=to===rows?to-1:to,o0=((col+.04)/columns-.5)*f.width,o1=((col+.96)/columns-.5)*f.width,y0=bottom+from*step,y1=bottom+end*step
        const v0=(((f.seed>>>9)+col*3+n)%floors+from-low)/floors,v1=v0+(end-from)/floors,d=bayDepth
        quad([[o0,d,y0,.04,v0],[o1,d,y0,.96,v0],[o1,d,y1,.96,v1],[o0,d,y1,.04,v1]],1.03)
        quad([[o0,0,y0,.006,v0],[o0,d,y0,.03,v0],[o0,d,y1,.03,v1],[o0,0,y1,.006,v1]],.86)
        quad([[o1,d,y0,.03,v0],[o1,0,y0,.006,v0],[o1,0,y1,.006,v1],[o1,d,y1,.03,v1]],.8)
        // Underside, and the slab that closes it on top.
        quad([[o0,0,y0,.006,.01],[o1,0,y0,.03,.01],[o1,d,y0,.03,.02],[o0,d,y0,.006,.02]],.5)
        quad([[o0,d,y1,.006,.01],[o1,d,y1,.03,.01],[o1,0,y1,.03,.02],[o0,0,y1,.006,.02]],1)
      }
    }
  }
  mesh(){
    if(!this.index.length||typeof document==='undefined')return
    const g=new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(this.at,3));g.setAttribute('uv',new Float32BufferAttribute(this.uv,2));g.setAttribute('color',new Float32BufferAttribute(this.tint,3))
    g.setIndex(this.index);g.computeVertexNormals();g.computeBoundingSphere()
    const held=shared.get(this.name)??{maps:build(this.list,this.name),users:0},{maps}=held
    held.users++;shared.set(this.name,held)
    const m=new MeshStandardMaterial({map:maps.map,emissiveMap:maps.lamps,bumpMap:maps.finish,bumpScale:.05,roughnessMap:maps.finish,metalnessMap:maps.finish,
      roughness:1,metalness:.5,emissive:0xffffff,emissiveIntensity:.02,vertexColors:true})
    weather(m,.7)
    const mesh=new Mesh(g,m);mesh.name=this.name;mesh.castShadow=mesh.receiveShadow=true
    const done=()=>{m.removeEventListener('dispose',done);if(!--held.users){maps.map.dispose();maps.finish.dispose();maps.lamps.dispose();shared.delete(this.name)}}
    m.addEventListener('dispose',done)
    return mesh
  }
}

export type Grid={bottom:number;rows:number;columns:number;span:number;step:number}
export type Side={joined?:boolean;width:number;top:number;y:number;seed:number;street:boolean;x:number;z:number;yaw:number}
type Pieces={condenser:(b:Batch,x:number,y:number,z:number)=>void;balcony:(b:Batch,x:number,y:number,z:number,span:number,p:{wall:number;trim:number;rail:number;accent:number;glass:number},d:Detail)=>void;sample:(a:number,b:number,c:number)=>number}
/** Modelled relief that lines up with the painted openings. */
export function kindRelief(k:Kind,f:Side,{bottom,rows,columns,span,step}:Grid,b:Batch,detail:Detail,{condenser,balcony,sample}:Pieces){
  const w=f.width,h=f.top-bottom,[l,lo,r,t]=k.win,part=(r-l)*span
  b.place(f)
  b.box(0,f.top-.16,.09,w+.03,.32,.38,k.trim);b.box(0,f.top+.06,.05,w+.03,.12,.3,k.accent)
  for(const s of [-1,1])b.box(s*(w/2-.07),bottom+h/2,.05,.14,h,.18,k.trim)
  // Parapets of different heights break the roofline between neighbours.
  const cap=(f.seed>>>5)%4*.34
  if(cap)b.box(0,f.top+.12+cap/2,-.02,w-.1,cap,.2,k.trim)
  if(detail===2)return
  // Stretches of wall between the wells, each with bands of its own.
  const runs:[number,number][]=[];for(let c=0;c<columns;c++)if(allGlass(k)||!inWell(f,c,columns,rows)){const last=runs.at(-1);if(last&&last[1]===c)last[1]=c+1;else runs.push([c,c+1])}
  if(k.band)for(let i=0;i<rows;i++)if(detail===0||i%2===0)for(const [a,z] of runs)b.box(((a+z)/2-columns/2)*span,bottom+i*step+.08,k.band/2,(z-a)*span,.2,k.band+.1,k.trim)
  if(k.rib)for(let i=0;i<=columns;i++)b.box((i-columns/2)*span,bottom+h/2,k.rib/2,k.rib>.2?.42:.12,h,k.rib+.05,k.trim)
  if(detail===1){
    if(f.street)b.box(0,bottom+.12,.12,w,.24,.4,k.trim)
    // Across a square a block without its clutter is a clean toy box. The same boxes,
    // cages, balconies and washing stand where they do close by, in one or two pieces each.
    for(let row=0;row<rows;row++){
      const y=bottom+row*step
      if(y+step<f.y||y>25)continue
      for(let col=0;col<columns;col++){
        if(!allGlass(k)&&inWell(f,col,columns,rows))continue
        const n=sample(f.seed,row,col),x=(col-columns/2+(l+r)/2)*span,wy=y+(lo+t)/2*step,wh=(t-lo)*step,pick=(s:number)=>((n>>>s)%100)/100
        if(f.street&&pick(3)<k.deck){
          const wide=Math.min(3.2,span*.94)
          b.box(x,y+.13,.34,wide,.165,.92,k.trim);b.box(x,y+.66,.76,wide-.1,.78,.05,k.rail);continue
        }
        if(k.sill)b.box(x,y+lo*step-.05,.12,part+.2,.09,.3,k.trim)
        if(pick(9)<k.cage&&y<18)for(const q of [0,.47,.94])b.box(x,y+lo*step+q*wh,.28,part+.08,q===.47?.03:.045,.5,k.rail)
        if(y<19&&pick(15)<k.ac*.55)b.box(Math.max(-w/2+.5,Math.min(w/2-.5,x+(n&1?1:-1)*part*.32)),y+Math.max(.32,lo*step-.36),.29,.79,.49,.42,0xd1cfc4)
        if(k.ac>.5&&n%11===0&&y<20)for(let i=0;i<4;i++)b.box(x-part*.32+i*part*.2,y+lo*step-.12,.62,.3,.55,.03,[0xe9e6da,0x5d7fa3,0xc2574c,0xd8b24a,0x3f4a55][(n>>>i)%5]!)
      }
    }
    return
  }
  for(let row=0;row<rows;row++){
    const y=bottom+row*step
    if(y+step<f.y||y>25)continue
    for(let col=0;col<columns;col++){
      if(!allGlass(k)&&inWell(f,col,columns,rows))continue
      const n=sample(f.seed,row,col),x=(col-columns/2+(l+r)/2)*span,wy=y+(lo+t)/2*step,wh=(t-lo)*step,pick=(s:number)=>((n>>>s)%100)/100
      if(k.sill)b.box(x,y+lo*step-.05,.12,part+.2,.09,.3,k.trim)
      if(k.hood)b.box(x,y+t*step+.09,.18,part+.26,.1,.42,k.trim)
      if(k.shutters)for(const s of [-1,1])b.box(x+s*(part/2+.24),wy,.06,.42,wh,.07,k.accent)
      const deck=f.street&&pick(3)<k.deck
      if(deck){balcony(b,x,y+.1,0,Math.min(3.2,span*.94),{trim:k.trim,wall:k.trim,rail:k.rail,accent:k.accent,glass:0x50606a},y<14?0:1);continue}
      if(pick(9)<k.cage&&y<18){
        // A window cage, with whatever the flat keeps in it.
        const out=.5
        for(const q of [0,1])b.box(x,y+lo*step+q*wh*.94,out/2+.03,part+.08,.035,out,k.rail,'iron')
        b.box(x,wy,out+.02,part+.08,.03,.03,k.rail,'iron')
        for(let i=0,m=Math.max(3,Math.round(part/.34));i<=m;i++)b.box(x-part/2+i*part/m,wy-.03*wh,out+.02,.024,wh*.94,.024,k.rail,'iron')
        for(const s of [-1,1])b.box(x+s*part/2,wy-.03*wh,out/2,.024,wh*.94,.024,k.rail,'iron')
        if(pick(1)<.6)b.box(x+(pick(5)-.5)*part*.6,y+lo*step+.17,.3,.34,.28,.26,[0x4c7a4a,0xb0603a,0xd8d4c6,0x4f7fa5][n%4]!)
      }
      if(y<19&&pick(15)<k.ac*.55)condenser(b,Math.max(-w/2+.5,Math.min(w/2-.5,x+(n&1?1:-1)*part*.32)),y+Math.max(.32,lo*step-.36),.06)
      // Washing on a pole.
      if(k.ac>.5&&n%11===0&&y<20){b.box(x,y+lo*step+.18,.62,part*.9,.025,.025,0xb9bcb6,'iron');for(let i=0;i<4;i++)b.box(x-part*.32+i*part*.2,y+lo*step-.12,.62,.3,.55,.03,[0xe9e6da,0x5d7fa3,0xc2574c,0xd8b24a,0x3f4a55][(n>>>i)%5]!)}
    }
  }
  const px=(f.seed&1?1:-1)*(w/2-.3)
  b.box(px,bottom+h/2,.12,.1,h,.1,0x8f928c,'drum')
}
