import {BufferGeometry,CanvasTexture,Float32BufferAttribute,Mesh,MeshStandardMaterial,SRGBColorSpace} from 'three'
import {faces,inset,type Site} from './nape-offices-frame.ts'

// Printed boards for the long white hoarding. Four original pictures; no
// developer, contractor or authority is named, and nothing is copied.
const W=1024,H=256
export function wrapSheet(){
 if(typeof document==='undefined')return
 const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H*4
 const g=canvas.getContext('2d');if(!g)return
 const rect=(x:number,y:number,w:number,h:number,c:string)=>{g.fillStyle=c;g.fillRect(x,y,w,h)}
 const poly=(p:readonly number[],c:string)=>{g.fillStyle=c;g.beginPath();for(let i=0;i<p.length;i+=2)g.lineTo(p[i]!,p[i+1]!);g.closePath();g.fill()}
 const text=(s:string,x:number,y:number,size:number,c:string)=>{g.font='bold '+size+'px "PingFang TC","Noto Sans TC",sans-serif';g.fillStyle=c;g.fillText(s,x,y)}
 // The waterfront at dusk.
 const sky=g.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#17455a');sky.addColorStop(.7,'#e79a5c');sky.addColorStop(1,'#f3c987')
 g.fillStyle=sky;g.fillRect(0,0,W,H)
 for(let i=0;i<34;i++){const w=20+(i*37)%26,h=44+(i*53)%104;rect(i*31,H-46-h,w,h,i%3?'#1d3a48':'#284d5a');for(let k=0;k<h-14;k+=12)if((i+k)%5)rect(i*31+5,H-40-h+k,w-10,3,'#f6cf83')}
 rect(0,H-46,W,46,'#1b5566');for(let i=0;i<30;i++)rect((i*71)%W,H-40+(i*13)%34,40,2,'#f0b578')
 // Painted tiles, as on old walls in town.
 rect(0,H,W,H,'#f3f1e6')
 for(let i=0;i<16;i++)for(let j=0;j<4;j++){
  const x=i*64+32,y=H+j*64+32;g.strokeStyle='#cfd3cf';g.lineWidth=2;g.strokeRect(x-32,y-32,64,64)
  g.strokeStyle=g.fillStyle='#25589a';g.lineWidth=4
  if((i+j)%2){g.beginPath();g.arc(x,y,19,0,7);g.stroke();for(let k=0;k<4;k++){const a=k*Math.PI/2+.785;g.beginPath();g.arc(x+Math.cos(a)*25,y+Math.sin(a)*25,6,0,7);g.fill()}}
  else for(let k=0;k<4;k++){const a=k*Math.PI/2;g.beginPath();g.ellipse(x+Math.cos(a)*14,y+Math.sin(a)*14,13,6,a,0,7);g.fill()}
 }
 // Boats going out.
 rect(0,2*H,W,H,'#f2d9a6');g.fillStyle='#e2673f';g.beginPath();g.arc(760,2*H+112,58,0,7);g.fill()
 rect(0,2*H+150,W,106,'#2b7f8c');for(let i=0;i<44;i++)rect((i*97)%W,2*H+158+(i*17)%92,54,3,'#7fc0c0')
 for(const [x,s] of [[170,1.15],[430,.8],[905,.95]] as const){
  const y=2*H+178;poly([x-70*s,y-14*s,x+78*s,y-20*s,x+54*s,y+18*s,x-50*s,y+18*s],'#4a2c22')
  for(const [a,h] of [[-34,92],[14,118]] as const)poly([x+a*s,y-18*s,x+(a+4)*s,y-h*s,x+(a+46)*s,y-(h-34)*s,x+(a+40)*s,y-24*s],'#a83f2b')
 }
 // Site safety.
 rect(0,3*H,W,H,'#1f7a68');for(let i=0;i<40;i++)poly([i*52,3*H+226,i*52+26,3*H+226,i*52+4,4*H,i*52-22,4*H],i%2?'#f2c23c':'#20302e')
 text('安全施工　共建社區',44,3*H+106,78,'#fff');text('OBRA SEGURA  ·  POR UMA CIDADE MELHOR',48,3*H+176,37,'#d8efe6')
 const map=new CanvasTexture(canvas);map.colorSpace=SRGBColorSpace;map.anisotropy=4
 return new MeshStandardMaterial({map,roughness:.74,metalness:0})
}
/** Where the boards go along one side: clear of the gate and its notices. */
export function boards(length:number,gate:number,w=6.4){
 const out:number[]=[],free=(a:number)=>a+w/2<gate-4.9||a-w/2>gate+10.4
 for(let a=-length/2+w/2+.5;a+w/2<length/2-.4;a+=.25)if(free(a)&&(!out.length||a-out.at(-1)!>=w+.35))out.push(a)
 return out
}
export function wraps(site:Site,material:MeshStandardMaterial){
 const xyz:number[]=[],uv:number[]=[]
 let n=site.id
 for(const {length,nz,point} of faces({x:0,z:0,w:site.w-2*inset,d:site.d-2*inset})){
  for(const a of boards(length,nz?0:-length*.18)){
   const row=n++%4,l=point(a-3.2,.72,.135),r=point(a+3.2,.72,.135),t=point(a+3.2,2.3,.135),h=point(a-3.2,2.3,.135)
   xyz.push(...l,...r,...t,...l,...t,...h)
   const b=1-(row+1)/4+.002,c=1-row/4-.002;uv.push(0,b,1,b,1,c,0,b,1,c,0,c)
  }
 }
 const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(xyz,3));g.setAttribute('uv',new Float32BufferAttribute(uv,2));g.computeVertexNormals()
 const obj=new Mesh(g,material);obj.name='NAPE · '+site.id+' · hoarding pictures';obj.receiveShadow=true
 return obj
}
