import {CanvasTexture,DoubleSide,Group,Mesh,MeshStandardMaterial,PlaneGeometry,SRGBColorSpace} from 'three'
import type {Point} from '../world/types.ts'
import {arcadeLevel,layArcades} from '../world/arcade-floor.ts'
import {weather} from '../render/weathering.ts'
import {calcada,gateAt,type Stone} from './old-landmarks.ts'
import {oval} from './church-fronts.ts'
import type {Solid} from './ponte-horta.ts'
import {Furniture,box} from './square-kit.ts'

/** Portas do Cerco after open photographs of 2005 to 2025: the cream arch of
 * 1870 with its granite ribs and curling wings, and behind it the hall of the
 * border post under its fan of barrel roofs. */
const cream=0xcdc5a5,granite=0x857b6c,light=0xe2dfd4,ink=0x3d3a34,panel=0xa9adb0,metal=0xb9bdbd,beam=0x8c9092
export const hallEave=11
const R=2.05,rib=2.85,half=5.2,spring=4.35,top=7.7,deep=1.25
/** Front and back of every roof, from west to east, each chord from left to right as seen from outside. */
type Vault=readonly [Point,Point,Point,Point]
const vaults:readonly Vault[]=[
  [[669.7,-2946.1],[684.6,-2932.8],[686.7,-2976.7],[675.5,-2989]],[[702.4,-2939.3],[717.8,-2927.8],[718.2,-2965.3],[704.3,-2978.5]],
  [[721.3,-2921.2],[738.1,-2911.2],[746.6,-2964.6],[730.7,-2975.2]],[[743.1,-2904.4],[759.7,-2899.2],[760.5,-2953.1],[748,-2960.6]],
  [[749.4,-2881],[776.7,-2866.2],[776.8,-2943.3],[760.5,-2953.1]],[[781,-2877],[802.9,-2869.9],[796.3,-2932.7],[778.6,-2940.5]],
  [[801.7,-2861.8],[829.2,-2856.5],[814.9,-2928],[799.1,-2930.3]],[[833.1,-2853.9],[856.4,-2852.8],[837,-2920.9],[818.4,-2924.9]],
  [[864.6,-2851.3],[885.1,-2855.3],[858.4,-2919.1],[841.5,-2922.2]],[[890.7,-2854.4],[910,-2860.3],[876.4,-2920.3],[863.2,-2921.7]],
  [[917.5,-2858.4],[936.1,-2863.3],[895.4,-2923.2],[881.2,-2923.5]],[[939.8,-2850],[967,-2860.5],[920.5,-2912],[902.4,-2926.5]],
  [[959.1,-2877.8],[981.9,-2892.2],[965.1,-2911.3],[948,-2901.2]],
]
const at=(u:number,v:number):Point=>{const c=Math.cos(gateAt.turn),s=Math.sin(gateAt.turn);return [gateAt.x+u*c+v*s,gateAt.z-u*s+v*c]}
const wing=(t:number)=>1.5+3.3*(1-t)**2.1
export const gateSolids:readonly Solid[]=[-1,1].flatMap(k=>[box(...at(k*(R+half)/2,0),half-R,2*deep+.1,9,gateAt.turn),...[.15,.5,.85].map(t=>box(...at(k*(half+4.3*t),0),1.6,.6,wing(t),gateAt.turn))])
function arch(kit:Furniture){
  const s=kit.s;kit.put(gateAt.x,gateAt.z,gateAt.turn)
  const n=18,c=(i:number,r:number)=>{const a=i/n*Math.PI;return [-r*Math.cos(a),spring+r*Math.sin(a)] as const}
  for(const d of [1,-1]){const v=d*deep
    for(const k of [-1,1])s.quad(Math.min(k*R,k*half),0,Math.max(k*R,k*half),spring,v,cream)
    for(let i=0;i<n;i++){const [u,y]=c(i,R),[p,q]=c(i+1,R);s.face([[u,y,v],[p,q,v],[p,top,v],[u,top,v]],cream)
      const e=(r:number)=>c(i,r),f=(r:number)=>c(i+1,r),w=v+d*.09,[a0,a1]=e(rib),[b0,b1]=f(rib);s.face([[u,y,w],[p,q,w],[b0,b1,w],[a0,a1,w]],i%2?granite:0x7a7063);s.face([[a0,a1,w],[b0,b1,w],[b0,b1,v],[a0,a1,v]],granite)}
    for(const k of [-1,1]){s.quad(Math.min(k*R,k*half),spring,Math.max(k*R,k*half),top,v,cream)
      for(let j=0;j<8;j++)s.box(k*(R+.4),j*.54,.8,.52,Math.min(v,v+d*.1),Math.max(v,v+d*.1),j%2?granite:0x7c7265)
      s.box(k*(R+.4),spring-.16,1,.26,Math.min(v,v+d*.18),Math.max(v,v+d*.18),granite)
      s.box(k*3.5,spring-.1,1.3,.14,Math.min(v,v+d*.08),Math.max(v,v+d*.08),light)
      oval(s,k*3.53,5.75,0,.5,v+d*.05,cream);oval(s,k*3.53,5.75,.46,.62,v+d*.07,light)
      if(k<0){s.quad(-3.56,5.45,-3.5,6.08,v+d*.08,light);s.quad(-3.72,5.9,-3.34,5.96,v+d*.08,light);oval(s,-3.53,5.68,.2,.27,v+d*.08,light,1,Math.PI,Math.PI*2)}
      else for(const t of [-1,1])s.face([[3.53-t*.26,5.5,v+d*.08],[3.53-t*.2,5.44,v+d*.08],[3.53+t*.26,5.94,v+d*.08],[3.53+t*.2,6,v+d*.08]],light)
      s.quad(k*3.53-.42,1.35,k*3.53+.42,2.95,v+d*.05,0x8f8c82);s.quad(k*3.53-.34,1.43,k*3.53+.34,2.87,v+d*.06,0xa6a297);for(const [y,w] of [[2.5,.16],[2.1,.27],[1.7,.22]] as const)s.quad(k*3.53-w,y-.07,k*3.53+w,y+.07,v+d*.07,ink)}
    s.box(0,spring+R+.3,.5,.95,Math.min(v,v+d*.25),Math.max(v,v+d*.25),granite)
  }
  for(let i=0;i<n;i++){const [u,y]=c(i,R),[p,q]=c(i+1,R);s.face([[u,y,-deep],[p,q,-deep],[p,q,deep],[u,y,deep]],cream)}
  for(const k of [-1,1]){s.face([[k*R,0,-deep],[k*R,0,deep],[k*R,spring,deep],[k*R,spring,-deep]],cream)
    for(let j=0;j<15;j++)s.box(k*(half-.45),j*.52,j%2?1:.92,.5,-deep-.16,deep+.16,j%2?granite:0x7c7265,true)
    s.box(k*(half-.45),spring-.16,1.16,.26,-deep-.24,deep+.24,granite,true);s.box(k*(half-.45),top+.1,1.2,.3,-deep-.26,deep+.26,granite,true);s.box(k*(half-.45),top+.4,.95,.85,-deep-.1,deep+.1,granite,true);s.box(k*(half-.45),top+1.25,1.1,.14,-deep-.16,deep+.16,0x9a9081,true)
    for(const d of [-1,1]){const [x,z]=at(k*(half-.45),d*.8);kit.put(x,z,gateAt.turn);for(let j=0;j<6;j++){const a=-Math.PI/2+j*Math.PI/6,b=a+Math.PI/6;kit.ring(.3*Math.cos(a)+.02,top+1.72+.3*Math.sin(a),.3*Math.cos(b)+.02,top+1.72+.3*Math.sin(b),light,10)}}
    kit.put(gateAt.x,gateAt.z,gateAt.turn)
    // The wings sweep down from a curl under the granite.
    const m=14,X=(i:number)=>k*(half+4.3*i/m);for(let i=0;i<m;i++){const a=wing(i/m),b=wing((i+1)/m);for(const d of [-1,1]){s.face([[X(i),0,d*.3],[X(i+1),0,d*.3],[X(i+1),b,d*.3],[X(i),a,d*.3]],cream)};s.face([[X(i),a,-.36],[X(i+1),b,-.36],[X(i+1),b,.36],[X(i),a,.36]],light)}
    s.face([[X(m),0,-.3],[X(m),0,.3],[X(m),wing(1),.3],[X(m),wing(1),-.3]],cream)
    for(const d of [-1,1]){oval(s,k*(half+.72),4.25,0,.66,d*.325,cream);oval(s,k*(half+.72),4.25,.6,.7,d*.335,light)}
    for(const d of [-1,1])for(let i=0;i<30;i++){const a=i*.42,b=a+.42,r=.06+i*.016,q=r+.016,x=k*(half+.72),y=4.25;s.face([[x+k*r*Math.cos(a),y+r*Math.sin(a),d*.34],[x+k*q*Math.cos(b),y+q*Math.sin(b),d*.34],[x+k*(q+.06)*Math.cos(b),y+(q+.06)*Math.sin(b),d*.34],[x+k*(r+.06)*Math.cos(a),y+(r+.06)*Math.sin(a),d*.34]],light)}
  }
  s.box(0,top-.3,2*half-1.8,.3,-deep-.2,deep+.2,light,true);s.box(0,top,2*half-1.8,.85,-deep,deep,cream,true);s.box(0,top+.85,2*half-1.7,.16,-deep-.14,deep+.14,light,true);s.box(0,top,.7,1.25,-deep-.08,deep+.08,light,true)
}
function roof(s:Stone,[a,b,c,d]:Vault){
  const mix=(p:Point,q:Point,t:number):Point=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t],far=(p:Point,q:Point,m:number):Point=>{const l=Math.hypot(q[0]-p[0],q[1]-p[1]);return [p[0]+(p[0]-q[0])/l*m,p[1]+(p[1]-q[1])/l*m]}
  const A=far(a,d,2.6),B=far(b,c,2.6),C=far(c,b,1.2),D=far(d,a,1.2),n=18,rise=(p:Point,q:Point)=>Math.hypot(q[0]-p[0],q[1]-p[1])*.25
  s.f={x:A[0],z:A[1],c:1,s:0};const o=s.f,pt=(p:Point,y:number)=>[p[0]-o.x,y,p[1]-o.z] as const
  const arc=(p:Point,q:Point,t:number,low=0)=>{const u=(1-Math.cos(t*Math.PI))/2;return pt(mix(p,q,u),hallEave+.5-low+(rise(p,q)-low*.2)*(1-(2*u-1)**2)**.62)}
  for(let j=0;j<4;j++){const p=mix(A,D,j/4),q=mix(B,C,j/4),P=mix(A,D,(j+1)/4),Q=mix(B,C,(j+1)/4);for(let i=0;i<n;i++)s.face([arc(p,q,i/n),arc(p,q,(i+1)/n),arc(P,Q,(i+1)/n),arc(P,Q,i/n)],i%2?metal:0xb2b6b6)}
  // Open lattice under the front rim, and the dark end wall a stride behind it.
  for(let i=0;i<n;i++){const e=arc(A,B,i/n),f=arc(A,B,(i+1)/n),g=arc(A,B,i/n,1.3),h=arc(A,B,(i+1)/n,1.3),bar=(p:typeof e,q:typeof e,w:number)=>s.face([p,q,[q[0],q[1]-w,q[2]],[p[0],p[1]-w,p[2]]],beam);bar(e,f,.32);if(i>1&&i<n-2){bar(g,h,.18);bar(i%2?g:e,i%2?f:h,.13)}}
  for(const [p,q] of [[mix(a,d,.03),mix(b,c,.03)],[d,c]] as const)for(let i=0;i<n;i++){const e=arc(p,q,i/n,.15),f=arc(p,q,(i+1)/n,.15);s.face([[e[0],hallEave-.1,e[2]],[f[0],hallEave-.1,f[2]],f,e],0x565d61)}
  // The gutters between two roofs are deep white beams that run out over the square.
  for(const [p,q] of [[A,D],[B,C]] as const){const l=Math.hypot(q[0]-p[0],q[1]-p[1]);s.f={x:(p[0]+q[0])/2,z:(p[1]+q[1])/2,c:(q[0]-p[0])/l,s:-(q[1]-p[1])/l};s.box(0,hallEave-.5,l,1.15,-.55,.55,0xc3c5c3,true)}
}
/** Painted letters on a clear sheet; nothing where there is no page to draw on. */
function letters(lines:readonly [string,string][],w:number,h:number,hex:string,bow=0){
  if(typeof document==='undefined')return
  const c=document.createElement('canvas');c.width=1024;c.height=Math.round(1024*h/w);const g=c.getContext('2d')!;g.fillStyle=hex;g.textAlign='center';g.textBaseline='middle'
  lines.forEach(([t,font],i)=>{g.font=font;g.fillText(t,512,c.height*(i+.5)/lines.length,1000)})
  const map=new CanvasTexture(c);map.colorSpace=SRGBColorSpace;map.anisotropy=4;const g2=new PlaneGeometry(w,h,bow?14:1,1),p=g2.attributes.position!;if(bow)for(let i=0;i<p.count;i++)p.setZ(i,bow*(1-(p.getX(i)/11.5)**2))
  return new Mesh(g2,new MeshStandardMaterial({map,transparent:true,alphaTest:.35,roughness:.8}))
}
export function borderGate(){
  const kit=new Furniture(arcadeLevel),s=kit.s,group=new Group();group.name='Portas do Cerco';arch(kit);for(const v of vaults)roof(s,v)
  const mesh=s.mesh(weather(new MeshStandardMaterial({vertexColors:true,roughness:.82,side:DoubleSide}),1,1),'Portas do Cerco · gate and roofs');mesh.castShadow=true;group.add(mesh)
  const ring=Array.from({length:16},(_,i)=>at(0,0).map((p,k)=>p+(k?Math.sin:Math.cos)(-i*Math.PI/8)*13.5) as Point),floor=calcada(ring,.715,.7,false);group.add(floor.floor)
  const lift=layArcades([ring],true)
  const signs:Mesh[]=[],hang=(m:Mesh|undefined,x:number,y:number,z:number,turn:number)=>{if(m){m.position.set(x,y,z);m.rotation.y=turn;group.add(m);signs.push(m)}}
  for(const [d,turn] of [[1,0],[-1,Math.PI]] as const)for(const [k,t] of [[-1,'A PATRIA HONRAI QUE A'],[1,'PATRIA VOS CONTEMPLA']] as const){const [x,z]=at(k*d*2.25,d*(deep+.03));hang(letters([[t,'900 76px Georgia,serif']],3.5,.5,'#2a2722'),x,top+.43+arcadeLevel*0,z,gateAt.turn+turn)}
  const [a,b]=vaults[5]!,l=Math.hypot(b[0]-a[0],b[1]-a[1]),n:Point=[-(b[1]-a[1])/l,(b[0]-a[0])/l];hang(letters([['關 閘 邊 檢 大 樓','700 92px "PingFang TC","Noto Sans TC",sans-serif'],['POSTO FRONTEIRIÇO DAS PORTAS DO CERCO','600 44px Helvetica,Arial,sans-serif']],15,3.1,'#f4f6f6',2.05),(a[0]+b[0])/2+n[0]*.16,8.6,(a[1]+b[1])/2+n[1]*.16,Math.atan2(n[0],n[1]))
  return {group,solids:gateSolids,dispose(){lift();floor.drop();mesh.geometry.dispose();for(const m of signs){const q=m.material as MeshStandardMaterial;m.geometry.dispose();q.map?.dispose();q.dispose()}}}
}
