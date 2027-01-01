import {DoubleSide,Group,MeshStandardMaterial} from 'three'
import type {Point} from '../world/types.ts'
import {arcadeLevel,layArcades} from '../world/arcade-floor.ts'
import {calcada,dominicSquare,pots,seSquare} from './old-landmarks.ts'
import {cathedral,cathedralFront,dominic,dominicFront} from './church-fronts.ts'
import type {Solid} from './ponte-horta.ts'
import {Furniture,bedOf,box,planted,round,type Banyan} from './square-kit.ts'

/** Largo de São Domingos before the yellow church, and Largo da Sé with its fountain
 * and stone cross before the cathedral, after open photographs. */
const y0=arcadeLevel
const front=(a:Point,b:Point,u:number,v:number):Point=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]),c=(b[0]-a[0])/l,s=(b[1]-a[1])/l;return [(a[0]+b[0])/2+u*c-v*s,(a[1]+b[1])/2+u*s+v*c]}
const palms:readonly Point[]=[[-934.9,-994.6],[-949.6,-995.8]]
const fountain:Point=[-908.6,-890.6],stone:Point=[-904.2,-905.6],tree:Banyan={x:-916.6,z:-884.4,reach:5,turn:.4}
const seLamps:readonly Point[]=[[-920.6,-902.4],[-898.6,-889.4],[-910.8,-909.3]],seBenches:readonly [number,number,number][]=[[-918.9,-893.6,1.35],[-920.2,-898.4,1.35],[-897.4,-896.6,-1.5]]
/** Flower boxes and iron posts along the kerb: gaps of more than two metres let people through. */
const boxes:readonly Point[]=[[-897.9,-883.9],[-904.4,-882.3],[-911,-881],[-895.6,-889.4]]
const posts:readonly Point[]=[[-901.1,-883],[-907.7,-881.6],[-896.9,-886.6]]
const churchYaw=Math.atan2(-(dominic.b[1]-dominic.a[1]),dominic.b[0]-dominic.a[0])
const steps=(a:Point,b:Point,w:number,d:number,h:number)=>{const [x,z]=front(a,b,0,d/2);return box(x,z,w,d,h,Math.atan2(-(b[1]-a[1]),b[0]-a[0]))}
export const dominicSolids:readonly Solid[]=[...palms.flatMap(([x,z])=>[...round(x,z,1.35,y0+.46),...round(x,z,.3,7)]),steps(dominic.a,dominic.b,16,.9,y0+.16)]
export const seSolids:readonly Solid[]=[
  ...round(...fountain,4.1,y0+.95),...round(...fountain,.9,4.6),box(stone[0],stone[1],2.9,2.9,y0+.5),box(stone[0],stone[1],1.5,1.5,5.4),
  ...round(tree.x,tree.z,2.7,y0+.46),...round(tree.x,tree.z,.8,5),...seLamps.map(([x,z])=>box(x,z,.34,.34,4)),...seBenches.map(([x,z,a])=>box(x,z,1.7,.5,y0+.46,a)),
  ...boxes.map(([x,z])=>box(x,z,1,1,y0+.72)),...posts.map(([x,z])=>box(x,z,.2,.2,.95)),steps(cathedral.a,cathedral.b,15,1.6,y0+.16),
]
/** A royal palm: a pale ringed trunk, a green neck, and fronds that arch over. */
export function palm(kit:Furniture,x:number,z:number,h:number,turn:number){
  const s=kit.s;kit.put(x,z)
  for(let i=0;i<9;i++){const r=(k:number)=>.25-.011*k+(k>1&&k<6?.03:0);kit.ring(r(i),y0+.3+h*i/9,r(i+1),y0+.3+h*(i+1)/9,i%2?0x9b9486:0x8c8577,10)}
  kit.ring(.15,y0+.3+h,.1,y0+1.5+h,0x6f9450,8)
  const top=y0+1.4+h
  for(let i=0;i<15;i++){
    const a=i*2.4+turn,up=.35+.5*((i*7)%5)/4,c=Math.cos(a),e=Math.sin(a),R=2.7+.3*(i%3),n=6
    const q=(k:number)=>{const t=k/n;return [R*t,top+up*2.6*t-(2.1+up)*t*t*1.35] as const},hex=[0x3f6a35,0x4c7a3d,0x56853f][i%3]!
    for(let k=0;k<n;k++){const [r0,h0]=q(k),[r1,h1]=q(k+1),w=(t:number)=>.52*Math.sin(Math.PI*Math.min(.96,.12+t*.88)),w0=w(k/n),w1=w((k+1)/n)
      // Leaflets hang to both sides of the rib, cut by gaps.
      for(const f of [-1,1])for(const g of [0,.5]){const u0=r0+(r1-r0)*g,u1=u0+(r1-r0)*.4,v0=h0+(h1-h0)*g,v1=v0+(h1-h0)*.4,o=w0+(w1-w0)*g,tip=u1+.22
        s.face([[u0*c,v0,u0*e],[u1*c,v1,u1*e],[tip*c-f*o*e,v1-o*.55,tip*e+f*o*c],[(tip-.2)*c-f*o*e,v0-o*.55,(tip-.2)*e+f*o*c]],hex)}}
  }
}
const finish=(kit:Furniture,group:Group,name:string)=>{const m=kit.s.mesh(new MeshStandardMaterial({vertexColors:true,roughness:.78,side:DoubleSide}),name);m.castShadow=true;group.add(m)}
export function largoDeSaoDomingos(){
  const kit=new Furniture(y0),group=new Group();group.name='Largo de São Domingos'
  palms.forEach(([x,z],i)=>{kit.put(x,z);kit.ring(1.35,y0,1.35,y0+.4,0x8f8b80,24);kit.ring(1.35,y0+.4,1.02,y0+.4,0xa5a195,24);kit.ring(1.02,y0+.4,.01,y0+.34,0x3b3424,24);palm(kit,x,z,7.4+i*.7,i*1.3)})
  dominicFront(kit.s);finish(kit,group,'St Dominic’s Church')
  const paved=calcada(dominicSquare,Math.cos(churchYaw),-Math.sin(churchYaw),false);group.add(paved.floor)
  const leaves=planted(group,'Largo de São Domingos',[],palms.flatMap(([x,z])=>bedOf(x,z,y0+.5,.72,7)),y0,61),lift=layArcades([dominicSquare],true)
  return {group,solids:dominicSolids,dispose(){lift();leaves();paved.drop()}}
}
export function largoDaSe(){
  const kit=new Furniture(y0),s=kit.s,group=new Group();group.name='Largo da Sé'
  const ring=(...a:Parameters<Furniture['ring']>)=>kit.ring(...a),[fx,fz]=fountain
  // Dark rings in the pale stones, one set round the fountain and one round the cross.
  const inside=(x:number,z:number)=>{let c=false;const p=seSquare;for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,b]=p[i]!,[e,f]=p[j]!;if((b>z)!==(f>z)&&x<(e-a)*(z-b)/(f-b)+a)c=!c}return c}
  for(const [x,z,radii] of [[fx,fz,[5.2,6.7,6.95,8.6,10.4,10.65]],[stone[0],stone[1],[2.6,3.9,4.15,5.4]]] as const){
    kit.put(x,z);for(const r of radii){const n=Math.round(r*9),p=(i:number,q:number)=>{const a=i*Math.PI*2/n;return [q*Math.sin(a),y0+.012,q*Math.cos(a)] as const}
      for(let i=0;i<n;i++){const a=(i+.5)*Math.PI*2/n,px=x+r*Math.sin(a),pz=z+r*Math.cos(a),other=x===fx?stone:fountain,clear=x===fx?5.9:10.9
        if(inside(px,pz)&&inside(px+.3,pz+.3)&&inside(px-.3,pz-.3)&&Math.hypot(px-other[0],pz-other[1])>clear)s.face([p(i,r-.07),p(i+1,r-.07),p(i+1,r+.07),p(i,r+.07)],0x4b4a47)}}
  }
  // The fountain: an eight-sided basin, a stem of stone, two bowls and a globe of iron.
  kit.put(fx,fz);ring(4.2,y0,4.2,y0+.16,0x8f8b81);ring(4.2,y0+.16,4.05,y0+.22,0xa9a598);ring(4.05,y0+.22,4.05,y0+.78,0xa29d90);ring(4.05,y0+.78,4.2,y0+.84,0xb0ab9e);ring(4.2,y0+.84,4.2,y0+.95,0xb4afa2);ring(4.2,y0+.95,3.75,y0+.95,0xb9b4a7);ring(3.75,y0+.95,3.75,y0+.7,0x77756c);ring(3.75,y0+.7,.01,y0+.7,0x6f979b)
  const ochre=0xa89a72,worn=0x8c8061
  ring(1.15,y0+.6,.95,y0+.95,worn,16);ring(.95,y0+.95,.5,y0+1.15,ochre,16);ring(.5,y0+1.15,.4,y0+2,worn,16);ring(.4,y0+2,.55,y0+2.25,ochre,16)
  for(let i=0;i<4;i++){const a=i*Math.PI/2+.4;s.f={x:fx+.72*Math.sin(a),z:fz+.72*Math.cos(a),c:Math.cos(a),s:Math.sin(a)};const P=[[.24,.95,0],[.27,1.25,.06],[.2,1.6,-.05],[.13,1.95,-.16],[.2,2.15,-.1]] as const;for(let k=1;k<P.length;k++)for(let j=0;j<8;j++){const b=j*Math.PI/4,d=b+Math.PI/4,[r,h,o]=P[k-1]!,[q,g,m]=P[k]!;s.face([[r*Math.sin(b),y0+h,o+r*Math.cos(b)],[r*Math.sin(d),y0+h,o+r*Math.cos(d)],[q*Math.sin(d),y0+g,m+q*Math.cos(d)],[q*Math.sin(b),y0+g,m+q*Math.cos(b)]],j%2?ochre:worn)}}
  const bowl=(y:number,R:number)=>{kit.put(fx,fz);const n=32,scallop=(i:number)=>R*(1+.035*(i%2?1:-1));for(let i=0;i<n;i++){const a=i*Math.PI*2/n,b=(i+1)*Math.PI*2/n,p=(r:number,h:number,t:number)=>[r*Math.sin(t),y+h,r*Math.cos(t)] as const;for(const [r0,h0,r1,h1,hex] of [[.3,0,.72,.14,worn],[.72,.14,1,.4,ochre],[1,.4,1.02,.5,0xb7aa82],[1.02,.5,.9,.5,0xb7aa82]] as const)s.face([p(scallop(i)*r0,h0,a),p(scallop(i+1)*r0,h0,b),p(scallop(i+1)*r1,h1,b),p(scallop(i)*r1,h1,a)],hex)}ring(R*.92,y+.44,.01,y+.44,0x7fa6ae,n)}
  bowl(y0+2.25,1.75);kit.put(fx,fz);for(let i=0;i<5;i++){ring(.3,y0+2.7+i*.24,.38,y0+2.82+i*.24,i%2?ochre:worn,14);ring(.38,y0+2.82+i*.24,.3,y0+2.94+i*.24,ochre,14)}
  bowl(y0+3.85,.98);kit.put(fx,fz);ring(.34,y0+4.25,.3,y0+5,worn,14);ring(.3,y0+5,.5,y0+5.25,ochre,14);ring(.5,y0+5.25,.02,y0+5.3,worn,14)
  for(let i=0;i<8;i++){const a=i*Math.PI/4;s.f={x:fx+1.6*Math.sin(a),z:fz+1.6*Math.cos(a),c:1,s:0};for(let k=0;k<4;k++){const r=.035+.012*k,y=y0+2.7-k*.5,o=k*.16,p=(k+1)*.16;s.face([[o*Math.sin(a)-r*Math.cos(a),y,o*Math.cos(a)+r*Math.sin(a)],[o*Math.sin(a)+r*Math.cos(a),y,o*Math.cos(a)-r*Math.sin(a)],[p*Math.sin(a)+r*Math.cos(a),y-.5,p*Math.cos(a)-r*Math.sin(a)],[p*Math.sin(a)-r*Math.cos(a),y-.5,p*Math.cos(a)+r*Math.sin(a)]],0xe4eff1)}}
  kit.put(fx,fz);const hoop=(tilt:number,spin:number,R=.62,lift=0)=>{const c=Math.cos(tilt),e=Math.sin(tilt),p=(i:number,w:number)=>{const a=i*Math.PI/12,x=(R+w)*Math.cos(a),y=(R+w)*Math.sin(a);return [x*Math.cos(spin)+y*e*Math.sin(spin),y0+5.95+lift+y*c,y*e*Math.cos(spin)-x*Math.sin(spin)] as const};for(let i=0;i<24;i++)s.face([p(i,-.025),p(i,.025),p(i+1,.025),p(i+1,-.025)],0x35505e)}
  for(let i=0;i<5;i++)hoop(0,i*Math.PI/5);hoop(Math.PI/2,0);hoop(Math.PI/2,0,.5,.35);hoop(Math.PI/2,0,.5,-.35)
  // The stone cross on its steps.
  kit.put(...stone,.32);for(const [w,y,h] of [[2.9,0,.2],[2.5,.2,.2],[1.55,.4,.9],[1.75,1.3,.16]] as const)s.box(0,y0+y,w,h,-w/2,w/2,0xb3aea1,true)
  s.box(0,y0+1.46,.5,3.6,-.2,.2,0xbcb7aa,true);s.box(0,y0+3.72,2,.48,-.2,.2,0xbcb7aa,true);for(const e of [-1,1])s.box(e*.96,y0+3.64,.14,.64,-.24,.24,0xb3aea1,true);s.box(0,y0+4.98,.66,.14,-.24,.24,0xb3aea1,true)
  kit.planter(tree.x,tree.z,2.7);seLamps.forEach(([x,z],i)=>kit.lamp(x,z,i*.8+.3));for(const [x,z] of posts)kit.bollard(x,z)
  for(const [x,z,a] of seBenches){kit.put(x,z,a);for(const k of [-.7,.7]){s.box(k,y0,.06,.42,-.22,.2,0x1c2624,true);s.box(k,y0+.42,.06,.42,-.24,-.18,0x1c2624,true)}for(let q=0;q<4;q++)s.box(0,y0+.42,1.7,.035,-.2+q*.11,-.11+q*.11,0x8a5a36,true);for(let q=0;q<3;q++)s.box(0,y0+.52+q*.12,1.7,.08,-.25,-.22,0x8a5a36,true)}
  cathedralFront(s);finish(kit,group,'Sé Cathedral');group.add(pots(boxes))
  const paved=calcada(seSquare,1,0,'plain');group.add(paved.floor)
  const leaves=planted(group,'Largo da Sé',[tree],bedOf(tree.x,tree.z,y0+.98,1.15,9),y0,47),lift=layArcades([seSquare],true)
  return {group,solids:seSolids,dispose(){lift();leaves();paved.drop()}}
}
