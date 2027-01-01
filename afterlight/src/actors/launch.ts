import {BufferGeometry,Color,Float32BufferAttribute,Group,Mesh,MeshPhysicalMaterial,MeshStandardMaterial} from 'three'
import {hull} from '../sim/boat.ts'

type V=[number,number,number]
const tone=new Color()
class Shape{
  p:number[]=[];c:number[]=[];i:number[]=[]
  quad(a:V,b:V,c:V,d:V,hex:number){
    tone.setHex(hex);const n=this.p.length/3
    for(const v of [a,b,c,d]){this.p.push(...v);this.c.push(tone.r,tone.g,tone.b)}
    this.i.push(n,n+1,n+2,n,n+2,n+3)
  }
  /** x to the left, y up, z ahead. `top` narrows or slides the upper face. */
  box(x:number,y:number,z:number,w:number,h:number,d:number,hex:number,top=1,slide=0){
    const a=w/2,b=d/2,t=a*top,u=b*top,L:V[]=[[x-a,y,z-b],[x+a,y,z-b],[x+a,y,z+b],[x-a,y,z+b]],H:V[]=[[x-t,y+h,z-u+slide],[x+t,y+h,z-u+slide],[x+t,y+h,z+u+slide],[x-t,y+h,z+u+slide]]
    this.quad(H[3]!,H[2]!,H[1]!,H[0]!,hex)
    for(let k=0;k<4;k++){const n=(k+1)%4;this.quad(L[n]!,L[k]!,H[k]!,H[n]!,hex)}
  }
  tube(a:V,b:V,r:number,hex:number,sides=6){
    const d:V=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...d)||1,n=d.map(v=>v/l) as V,h:V=Math.abs(n[1])>.9?[1,0,0]:[0,1,0]
    const u:V=[n[1]*h[2]-n[2]*h[1],n[2]*h[0]-n[0]*h[2],n[0]*h[1]-n[1]*h[0]],m=Math.hypot(...u);for(let k=0;k<3;k++)u[k]!/=m
    const w:V=[n[1]*u[2]-n[2]*u[1],n[2]*u[0]-n[0]*u[2],n[0]*u[1]-n[1]*u[0]]
    const at=(o:V,t:number):V=>{const s=Math.sin(t)*r,c=Math.cos(t)*r;return [o[0]+u[0]*c+w[0]*s,o[1]+u[1]*c+w[1]*s,o[2]+u[2]*c+w[2]*s]}
    for(let k=0;k<sides;k++){const s=k/sides*Math.PI*2,e=(k+1)/sides*Math.PI*2;this.quad(at(a,s),at(a,e),at(b,e),at(b,s),hex)}
  }
  geometry(){const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(this.p,3));g.setAttribute('color',new Float32BufferAttribute(this.c,3));g.setIndex(this.i);g.computeVertexNormals();g.computeBoundingSphere();return g}
}
/** Half breadth and the heights of keel, chine and rail along the hull, 0 stern to 1 stem. */
function section(t:number){
  const bow=Math.max(0,(t-.42)/.58),w=hull.beam/2*(t<.42?.93+.07*t/.42:Math.sqrt(Math.max(0,1-bow**2.5))),z=(t-.5)*hull.length
  return {z:z+.25*bow*bow,rail:w,chine:w*(.84-.34*bow),top:.62+.3*bow**1.6,mid:.02+.34*bow**2,keel:-hull.draught+.62*bow**3.2}
}
export const schemes=[[0xf0eee6,0x1f4e79],[0xeceae2,0xa62f2a],[0xe9eee9,0x1d6f62],[0xf2e8cf,0xc98a22]] as const
/** A fibreglass launch seen from every side: planked hull, well, console, screen, benches, rails, fenders and an outboard. */
export function createLaunch(scheme=0){
  const [white,band]=schemes[scheme%schemes.length]!,h=new Shape(),glass=new Shape(),n=18
  const S=Array.from({length:n+1},(_,k)=>section(k/n)),floor=hull.deck
  for(let k=0;k<n;k++){
    const a=S[k]!,b=S[k+1]!,stripe=(s:typeof a)=>s.mid+(s.top-s.mid)*.62
    for(const d of [-1,1]){
      const q=(p:V,o:V,r:V,s:V,hex:number)=>d>0?h.quad(p,o,r,s,hex):h.quad(s,r,o,p,hex)
      q([0,a.keel,a.z],[0,b.keel,b.z],[d*b.chine,b.mid,b.z],[d*a.chine,a.mid,a.z],0x8c2f28)
      const as=stripe(a),bs=stripe(b),ax=a.chine+(a.rail-a.chine)*.62,bx=b.chine+(b.rail-b.chine)*.62
      q([d*a.chine,a.mid,a.z],[d*b.chine,b.mid,b.z],[d*bx,bs,b.z],[d*ax,as,a.z],white)
      q([d*ax,as,a.z],[d*bx,bs,b.z],[d*b.rail,b.top,b.z],[d*a.rail,a.top,a.z],band)
      // A wide gunwale, and the inside of the well.
      const ai=Math.max(0,a.rail-.17),bi=Math.max(0,b.rail-.17)
      q([d*a.rail,a.top,a.z],[d*b.rail,b.top,b.z],[d*bi,b.top+.02,b.z],[d*ai,a.top+.02,a.z],0xd9d5c8)
      if(k<13)q([d*ai,a.top+.02,a.z],[d*bi,b.top+.02,b.z],[d*bi,floor,b.z],[d*ai,floor,a.z],0xc9cbc6)
    }
    const ai=Math.max(0,a.rail-.17),bi=Math.max(0,b.rail-.17)
    if(k<13)h.quad([ai,floor,a.z],[bi,floor,b.z],[-bi,floor,b.z],[-ai,floor,a.z],k%2?0x8f7a5c:0x988263)
    else h.quad([ai,a.top+.02,a.z],[bi,b.top+.02,b.z],[-bi,b.top+.02,b.z],[-ai,a.top+.02,a.z],0xe2ded2)
  }
  const s0=S[0]!,f=S[13]!
  h.quad([-s0.rail,s0.top,s0.z],[s0.rail,s0.top,s0.z],[s0.chine,s0.mid,s0.z],[-s0.chine,s0.mid,s0.z],white)
  h.quad([-s0.chine,s0.mid,s0.z],[s0.chine,s0.mid,s0.z],[0,s0.keel,s0.z],[0,s0.keel,s0.z],0x8c2f28)
  h.quad([s0.rail-.17,s0.top,s0.z+.16],[-s0.rail+.17,s0.top,s0.z+.16],[-s0.rail+.17,floor,s0.z+.16],[s0.rail-.17,floor,s0.z+.16],0xc9cbc6)
  h.quad([-s0.rail,s0.top,s0.z],[-s0.rail,s0.top,s0.z+.16],[s0.rail,s0.top,s0.z+.16],[s0.rail,s0.top,s0.z],0xd9d5c8)
  h.quad([-f.rail+.17,f.top,f.z],[f.rail-.17,f.top,f.z],[f.rail-.17,floor,f.z],[-f.rail+.17,floor,f.z],0xbfc2bd)
  // Console with dials and a wheel, seat behind it, a bench forward.
  h.box(0,floor,.62,.86,.72,.5,white,.86,-.03);h.box(0,floor+.72,.56,.72,.05,.34,0x2b2f33)
  for(const x of [-.2,0,.2])h.box(x,floor+.765,.56,.1,.02,.1,0xd8d2b0)
  const wheel:V=[0,floor+.78,.25];for(let k=0;k<12;k++){const a=k/12*Math.PI*2,b=(k+1)/12*Math.PI*2,p=(t:number):V=>[wheel[0]+Math.cos(t)*.19,wheel[1]+Math.sin(t)*.17,wheel[2]-Math.sin(t)*.08];h.tube(p(a),p(b),.014,0x202326,5)}
  h.tube(wheel,[0,floor+.68,.42],.022,0x6c7175)
  h.box(0,floor,-.62,.9,.4,.46,white,.96);h.box(0,floor+.4,-.62,.94,.1,.5,0x31506a,.94);h.box(0,floor+.48,-.86,.94,.42,.09,0x31506a,.96,-.05)
  h.box(0,floor,1.32,1.1,.34,.42,white,.96);h.box(0,floor+.34,1.32,1.12,.09,.44,0x31506a,.94)
  h.box(0,floor,-2.35,1.5,.36,.42,white);h.box(0,floor+.36,-2.35,1.52,.09,.44,0x31506a,.95)
  for(const d of [-1,1]){
    h.tube([d*.44,floor+.72,.72],[d*.4,floor+1.32,.42],.016,0xb9bec2)
    const r:V[]=[13,14,15,16,17].map(k=>{const s=S[k]!;return [d*Math.max(.03,s.rail-.1),s.top+.26,s.z]})
    for(let k=0;k<4;k++)h.tube(r[k]!,r[k+1]!,.017,0xc5cacd);for(const k of [0,2,4]){const [x,y,z]=r[k]!;h.tube([x,y-.26,z],[x,y,z],.014,0xc5cacd)}
    for(const z of [-1.9,-.2,1.3]){const s=S[Math.round((z/hull.length+.5)*n)]!;h.tube([d*(s.rail+.08),s.top-.12,z],[d*(s.rail+.06),s.top-.5,z],.075,0x27313a,8)}
  }
  h.tube([.4,floor+1.32,.42],[-.4,floor+1.32,.42],.016,0xb9bec2)
  glass.quad([-.43,floor+.74,.72],[.43,floor+.74,.72],[.39,floor+1.3,.43],[-.39,floor+1.3,.43],0xa9c6cf)
  // Outboard: cowl, leg and a skeg under the water.
  h.box(0,.55,-3.32,.36,.48,.5,0x23282c,.82);h.box(0,.68,-3.32,.375,.07,.515,band);h.box(0,-.45,-3.28,.14,1.02,.2,0x2b3034,1)
  h.box(0,.42,-3.1,.3,.16,.16,0x4a5054)
  h.tube([0,S[n]!.top+.05,S[n]!.z-.42],[0,S[n]!.top+.2,S[n]!.z-.42],.03,0x8b9094)
  const root=new Group(),shell=new Mesh(h.geometry(),new MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.04,side:2})),pane=new Mesh(glass.geometry(),new MeshPhysicalMaterial({vertexColors:true,transparent:true,opacity:.35,roughness:.06,side:2,depthWrite:false}))
  shell.castShadow=shell.receiveShadow=true;root.name='Launch';root.add(shell,pane)
  return {root,/** Where the helmsman stands. */helm:{x:0,y:floor,z:-.12},dispose(){for(const m of [shell,pane]){m.geometry.dispose();m.material.dispose()};root.removeFromParent()}}
}
