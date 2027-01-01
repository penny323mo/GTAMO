import {DoubleSide,Group,MeshStandardMaterial} from 'three'
import type {Point} from '../world/types.ts'
import {arcadeLevel,layArcades} from '../world/arcade-floor.ts'
import {calcada,laurenceYard,type Stone} from './old-landmarks.ts'
import {arch,column,cornice,cross,leaf,oval,stand,stucco} from './church-fronts.ts'
import {palm} from './church-squares.ts'
import type {Solid} from './ponte-horta.ts'
import {Furniture,bedOf,box,planted,round,type Banyan} from './square-kit.ts'

/** St Lawrence's in its walled garden, after open photographs of 2023: cream walls
 * with white mouldings, two kneeling angels, a blue-roofed shrine and tiled paths.
 * The real garden lies some two metres above the street; here it is level with it. */
const y0=arcadeLevel
export const laurence={a:[-1465.8,-723.9] as Point,b:[-1445.9,-720.5] as Point,eave:12}
const cream=0xe9cf93,white=0xf3f0e6,granite=0x9d978a,iron=0x22282a,glass=0x3a3330
/** Garden walls from corner to corner, with their gates. */
type Wall={a:Point;b:Point;gate?:[at:number,half:number]}
const walls:readonly Wall[]=[
  {a:[-1482.5,-747],b:[-1480.8,-735]},{a:[-1480.8,-735],b:[-1475.2,-708],gate:[13.2,1.7]},{a:[-1475.2,-708],b:[-1472,-704.6]},
  {a:[-1472,-704.6],b:[-1434.2,-713.4],gate:[14.4,2.3]},{a:[-1434.2,-713.4],b:[-1432,-727]},{a:[-1432,-727],b:[-1442.2,-727.9]},{a:[-1466.2,-748.6],b:[-1482.5,-747]},
]
const along=(w:Wall,t:number):Point=>{const l=Math.hypot(w.b[0]-w.a[0],w.b[1]-w.a[1]);return [w.a[0]+(w.b[0]-w.a[0])*t/l,w.a[1]+(w.b[1]-w.a[1])*t/l]}
const runs=walls.flatMap(w=>{const l=Math.hypot(w.b[0]-w.a[0],w.b[1]-w.a[1]);return w.gate?[{a:w.a,b:along(w,w.gate[0]-w.gate[1])},{a:along(w,w.gate[0]+w.gate[1]),b:w.b}]:[{a:w.a,b:w.b}]}).filter(r=>Math.hypot(r.a[0]-r.b[0],r.a[1]-r.b[1])>.3)
const gates=walls.flatMap(w=>w.gate?[-1,1].map(k=>({at:along(w,w.gate![0]+k*w.gate![1]),turn:Math.atan2(-(w.b[1]-w.a[1]),w.b[0]-w.a[0])})):[])
const palms:readonly Point[]=[[-1470.6,-716.5],[-1441.2,-717.2],[-1475.6,-738.5]],shrine:Point=[-1439.4,-722.8],statue:Point=[-1472.6,-727.5]
const trees:readonly Banyan[]=[{x:-1477,z:-743.4,reach:4.2,turn:.7}]
const angels:readonly [number,number,number][]=[[-1462.3,-713.4,.35],[-1453.2,-714.8,-.55]],beds:readonly Point[]=[[-1461.6,-720.6],[-1450.2,-718.7]]
const benches:readonly [number,number,number][]=[[-1467.6,-708.9,-.23],[-1447.5,-713.2,-.23]]
const turnOf=Math.atan2(-(laurence.b[1]-laurence.a[1]),laurence.b[0]-laurence.a[0])
export const laurenceWalls=runs,laurenceSolids:readonly Solid[]=[
  ...runs.map(r=>box((r.a[0]+r.b[0])/2,(r.a[1]+r.b[1])/2,Math.hypot(r.b[0]-r.a[0],r.b[1]-r.a[1]),.4,1.55,Math.atan2(-(r.b[1]-r.a[1]),r.b[0]-r.a[0]))),
  ...gates.map(g=>box(g.at[0],g.at[1],.75,.75,2.6,g.turn)),...palms.flatMap(([x,z])=>round(x,z,.34,7)),...round(...shrine,1.25,3.6),...round(...statue,2,y0+.8),
  ...trees.flatMap(t=>round(t.x,t.z,.8,5)),...angels.map(([x,z,a])=>box(x,z,1,1,2.3,a)),...beds.map(([x,z])=>box(x,z,3.2,1.3,y0+.4,turnOf)),...benches.map(([x,z,a])=>box(x,z,1.9,.5,y0+.46,a)),
]
function front(s:Stone){
  const l=stand(s,laurence.a,laurence.b),e=laurence.eave
  s.box(0,0,l,e,-.5,.02,cream,true);s.box(0,0,l,.7,0,.14,granite);for(const k of [0,1])s.box(0,0,7.4-k*.5,.16*(2-k),0,.7+.36*k,0xaaa394)
  // Broad white strips part the door from the feet of the two towers.
  for(const u of [-9.45,-4.75,4.75,9.45])s.box(u,.7,1.35,e-.7,0,.14,white)
  const outline=(u:number,y:number,w:number,h:number)=>{for(const [x,q,a,b] of [[u,y,w,.07],[u,y+h,w,.07],[u-w/2,y,.07,h],[u+w/2,y,.07,h+.07]] as const)s.box(x,q,a,b,0,.08,white);oval(s,u,y+.16,.1,.19,.09,white);oval(s,u,y+h-.12,.1,.19,.09,white)}
  const fluted=(u:number,y:number,h:number)=>{
    s.box(u,y,1.02,.5,0,.34,white);s.box(u,y+.5,.9,.16,0,.28,cream);s.box(u,y+.66,.72,h-1.1,0,.2,cream);for(let k=-2;k<=2;k++)s.box(u+k*.14,y+.74,.075,h-1.3,.19,.235,white)
    s.box(u,y+h-.44,.84,.16,0,.28,white);s.box(u,y+h-.28,1,.28,0,.36,white)}
  /** A moulded roof over a window, with a shell in it. */
  const hood=(u:number,y:number,w:number)=>{s.box(u,y,w+.5,.16,0,.3,white);s.box(u,y-.5,w+.16,.34,0,.1,white);s.gable(u,y+.16,w+.56,.62,0,.28,white,white,.11);stucco(s,u,y+.42,w*.6,.32,0xe3dcc8)}
  for(const u of [-7.1,7.1]){
    leaf(s,u,1.5,1.9,2.7,0x2b2724,white,false);for(let i=0;i<9;i++)s.box(u,1.62+i*.3,1.86,.045,.08,.12,0x57534c);hood(u,4.85,2)
    leaf(s,u,7,1.8,3,glass,white,false);for(let k=-3;k<=3;k++)s.quad(u+k*.26-.018,7.05,u+k*.26+.018,9.95,.13,0x8b7f6b);hood(u,10.6,2)
    s.box(u,6.84,2.4,.16,0,.22,white)
  }
  // The door stands open on a dark hall.
  s.box(0,.32,3.6,4.7,0,.16,granite);s.quad(-1.42,.34,1.42,4.55,.18,0x17120f);for(const k of [-1,1]){s.box(k*1.28,.34,.3,4.2,.16,.3,0x3a2418);s.quad(k*.62-.5,.4,k*.62+.5,3.1,.19,0x2b1c14);for(let i=-2;i<=2;i++)s.quad(k*.62+i*.2-.012,.45,k*.62+i*.2+.012,3.05,.2,0x6a5a3c)}
  s.box(0,3.14,2.8,.1,.18,.24,0x3a2418);oval(s,0,3.7,0,.3,.21,0xffd98a);oval(s,0,3.7,.34,.4,.21,0xc79c4a)
  for(const k of [-1,1]){fluted(k*2.45,.5,5);outline(k*3.52,1.5,.8,3.1);fluted(k*2.45,6.5,4.9);outline(k*3.52,7.1,.8,3.3)}
  s.box(0,5.5,6.6,.34,0,.4,white);s.box(0,5.84,6.3,.3,0,.2,cream);s.box(0,6.14,7,.22,0,.62,white);s.box(0,6.36,6.6,.14,0,.42,white)
  arch(s,0,7.1,1.8,3.7,glass,white,5);for(const y of [7.25,8.05])s.box(0,y,2.3,.05,.3,.35,iron);for(let i=0;i<=12;i++)s.quad(-1.15+i*2.3/12-.014,7.1,-1.15+i*2.3/12+.014,8.08,.33,iron);hood(0,11.15,2.2)
  cornice(s,l,e-.35,white,[-9.45,-4.75,4.75,9.45])
  // A pediment, and behind it a smaller one that carries the cross.
  const p=e+.4;s.box(0,p,9.6,.5,-.5,.06,cream,true);s.gable(0,p+.5,9.4,1.6,-.5,.36,cream,white,.26);oval(s,0,p+1.15,.28,.4,.1,white);for(const k of [-1,1])oval(s,k*1.1,p+1,0,.2,.1,white,.6)
  s.box(0,p+1.4,4.4,1.75,-.6,-.2,cream,true);const f={...s.f};s.f={...f,x:f.x-.2*f.s,z:f.z-.2*f.c}
  s.gable(0,p+3.15,4.7,.95,-.4,.34,cream,white,.2);oval(s,0,p+2.7,0,.58,.16,0xc8452f);oval(s,0,p+2.7,.56,.74,.24,white);s.box(0,p+2.32,.1,.78,.16,.2,0xf0c96a);s.box(0,p+2.76,.5,.1,.16,.2,0xf0c96a)
  s.box(0,p+4.1,.42,.36,-.3,.1,white,true);cross(s,0,p+4.45,1.3,-.1,0x3a3f42);s.f=f
  // Round windows under both belfries; the left one is the clock.
  for(const k of [-1,1]){
    const u=k*(l/2-2.7),y=e+3;s.quad(u-2.02,e+.35,u+2.02,y+2.3,.13,cream);oval(s,u,y,0,1,.15,k<0?0x23282c:0x35302b);oval(s,u,y,.98,1.25,.24,white)
    if(k<0){for(let i=0;i<12;i++){const a=i*Math.PI/6;s.quad(u+.8*Math.sin(a)-.045,y+.8*Math.cos(a)-.07,u+.8*Math.sin(a)+.045,y+.8*Math.cos(a)+.07,.17,0xe7e3d4)}s.quad(u-.035,y-.1,u+.035,y+.7,.18,0xe7e3d4);s.quad(u-.05,y-.035,u+.5,y+.035,.18,0xe7e3d4)}
    else for(const c of [-.4,0,.4]){s.quad(u+c-.03,y-.9,u+c+.03,y+.9,.17,white);s.quad(u-.9,y+c-.03,u+.9,y+c+.03,.17,white)}
    stucco(s,u,y+1.75,2.2,.5,white);s.box(u,y-1.7,3.6,.14,0,.26,white)
  }
}
/** Granite below, a cream panel in a white frame, and a white coping. */
function wall(s:Stone,a:Point,b:Point){
  const l=stand(s,a,b),n=Math.max(1,Math.round(l/4.2))
  s.box(0,0,l,.55,-.2,.2,granite,true);s.box(0,.55,l,.82,-.14,.14,cream,true);s.box(0,1.37,l,.16,-.22,.22,white,true)
  for(let i=0;i<n;i++){const u=-l/2+(i+.5)*l/n,w=l/n-.5;for(const v of [.145,-.16])s.box(u,.72,w,.5,v,v+.015,white,true)}
  for(let i=0;i<=n;i++)s.box(-l/2+i*l/n,.55,.36,.9,-.18,.18,white,true)
}
/** Kneels with folded hands on a cream block, wings up behind. */
function angel(kit:Furniture,x:number,z:number,turn:number){
  const s=kit.s,m=0xf1efe8;kit.put(x,z,turn);s.box(0,y0,1,.16,-.5,.5,white,true);s.box(0,y0+.16,.84,.86,-.42,.42,cream,true);s.box(0,y0+1.02,1,.14,-.5,.5,white,true)
  const b=y0+1.16,f={...s.f}
  // Rounded limbs, shaded smoothly: each face is turned to the outward line of its egg.
  const egg=(c:readonly [number,number,number],r:readonly [number,number,number],lean=0,rows=8,n=14)=>{
    const cl=Math.cos(lean),sl=Math.sin(lean),p=(j:number,i:number)=>{const a=Math.PI*j/rows,q=i*Math.PI*2/n,x=r[0]*Math.sin(a)*Math.sin(q),y=-r[1]*Math.cos(a),z=r[2]*Math.sin(a)*Math.cos(q);return [c[0]+x,c[1]+y*cl-z*sl,c[2]+y*sl+z*cl] as const}
    for(let j=0;j<rows;j++)for(let i=0;i<n;i++){const k=s.normal.length,q=[p(j,i),p(j,i+1),p(j+1,i+1),p(j+1,i)];s.face(q,m);for(let v=0;v*3+k<s.normal.length;v++){const w=q[v]!,y=(w[1]-c[1])*cl+(w[2]-c[2])*sl,z=(w[2]-c[2])*cl-(w[1]-c[1])*sl,g=[(w[0]-c[0])/r[0]**2,y/r[1]**2,z/r[2]**2] as const,h=[g[0],g[1]*cl-g[2]*sl,g[1]*sl+g[2]*cl] as const,o=1/Math.hypot(...h);s.normal.splice(k+v*3,3,(h[0]*f.c+h[2]*f.s)*o,h[1]*o,(h[2]*f.c-h[0]*f.s)*o)}}
  }
  // Robe over folded legs, trunk, shoulders, bowed head with its hair, praying arms.
  egg([0,b+.14,-.04],[.34,.2,.42]);egg([0,b+.16,.2],[.26,.17,.26]);egg([0,b+.45,-.08],[.21,.4,.19],.12);egg([0,b+.72,-.02],[.24,.16,.16]);egg([0,b+1,.07],[.1,.135,.12],.35);egg([0,b+1.04,.03],[.12,.13,.13]);egg([0,b+.88,.03],[.065,.1,.065])
  for(const k of [-1,1]){egg([k*.22,b+.62,.06],[.07,.19,.08],-.5);egg([k*.11,b+.6,.24],[.06,.06,.17],-.35);egg([k*.025,b+.72,.37],[.03,.12,.04],.15)
    // A wing of three rows of feathers, folded high behind the shoulder.
    for(const [row,count,long] of [[0,7,.62],[1,6,.42],[2,4,.24]] as const)for(let i=0;i<count;i++){const t=i/(count-1),x=k*(.1+.3*t),y=b+.72+.34*Math.sin(t*2.2),z=-.2-.1*t+row*.018,d=long*(1-.25*t),e=k*.1*(1-t),w=.055;const q=[[x-w,y,z],[x+w,y,z],[x+e+w*.9,y-d*.8,z-.05],[x+e,y-d,z-.06],[x+e-w*.9,y-d*.8,z-.05]] as const;s.face(q,i%2?0xe6e3da:m);s.face([...q].reverse(),0xe0ddd4)}
  }
}
export function largoDeSaoLourenco(){
  const kit=new Furniture(y0),s=kit.s,group=new Group();group.name='St Lawrence’s garden'
  const ring=(...a:Parameters<Furniture['ring']>)=>kit.ring(...a)
  front(s);for(const r of runs)wall(s,r.a,r.b)
  for(const g of gates){kit.put(...g.at,g.turn);s.box(0,0,.84,.6,-.42,.42,granite,true);s.box(0,.6,.7,1.45,-.35,.35,cream,true);s.box(0,2.05,.92,.16,-.46,.46,white,true);s.box(0,2.21,.66,.14,-.33,.33,white,true);ring(.1,2.35,.24,2.5,white,10);ring(.24,2.5,.24,2.62,white,10);ring(.24,2.62,.02,2.82,white,10)}
  // Iron leaves folded back into the garden.
  for(const [i,g] of gates.entries()){const inward=i%2?1:-1;kit.put(...g.at,g.turn);const d=i<2?1.35:1.9;for(let k=0;k<=9;k++)s.box(-inward*.1,.12,.03,1.75+.12*Math.sin(k*Math.PI/9),-.4-d*k/9-.015,-.4-d*k/9+.015,iron,true);for(const y of [.25,1.1,1.8])s.box(-inward*.1,y,.04,.05,-.4-d,-.4,iron,true)}
  // Yellow bands through the grey tiles.
  const c=Math.cos(turnOf),e=Math.sin(turnOf),inside=(x:number,z:number)=>{let o=false;const p=laurenceYard;for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,b]=p[i]!,[f,g]=p[j]!;if((b>z)!==(g>z)&&x<(f-a)*(z-b)/(g-b)+a)o=!o}return o}
  s.f={x:0,z:0,c:1,s:0}
  for(const across of [false,true])for(let m=-9;m<=9;m++)for(let n=-60;n<60;n++){
    const u=across?n*.8:m*3.2,v=across?m*3.2:n*.8,at=(du:number,dv:number)=>{const U=u+du,V=v+dv;return [-1457+U*c+V*e,y0+.01,-716-U*e+V*c] as const},q=across?[at(0,-.14),at(.8,-.14),at(.8,.14),at(0,.14)]:[at(-.14,0),at(.14,0),at(.14,.8),at(-.14,.8)]
    if(q.every(p=>inside(p[0],p[2])))s.face([...q].reverse(),0xcdb06a)
  }
  for(const [x,z,a] of angels)angel(kit,x,z,a)
  // The little shrine: four posts, glass between, and a tall roof of blue tiles.
  kit.put(...shrine);ring(1.25,y0,1.25,y0+.16,0x3a3530,6);ring(1.1,y0+.16,1.1,y0+1,0x2c2a28,6);ring(1.12,y0+.3,1.12,y0+.86,0xe9e4d4,6);ring(1.02,y0+1,1.02,y0+2.1,0x59645f,6);ring(1.12,y0+2.1,1.12,y0+2.3,0x8d5a2f,6);ring(1.5,y0+2.24,.5,y0+3.1,0x2f5f96,6);ring(1.5,y0+2.24,1.1,y0+2.26,0x24486f,6);ring(.5,y0+3.1,.03,y0+3.9,0x3a70ab,6)
  for(let i=0;i<6;i++){const a=.3927+i*Math.PI/3;kit.put(shrine[0]+1.08*Math.sin(a),shrine[1]+1.08*Math.cos(a),a);s.box(0,y0+.16,.14,2,-.07,.07,0x9a6334,true)}
  // A round bed with a hedge and a white figure.
  kit.put(...statue);ring(2,y0,2,y0+.62,0xd6b87c,24);ring(2,y0+.62,1.7,y0+.66,0xe2c88f,24);ring(1.7,y0+.66,.01,y0+.7,0x3b3424,24)
  ring(.42,y0+.7,.42,y0+1.5,white,8);const m=0xf1efe8,h=y0+1.5;ring(.3,h,.22,h+.75,m,12);ring(.22,h+.75,.26,h+1.15,m,12);ring(.26,h+1.15,.07,h+1.3,m,12);ring(.07,h+1.3,.12,h+1.4,m,12);ring(.12,h+1.4,.12,h+1.52,m,12);ring(.12,h+1.52,.02,h+1.62,m,12);for(const k of [-1,1])s.face([[k*.2,h+1.1,0],[k*.5,h+.85,.25],[k*.48,h+.7,.28],[k*.18,h+.8,.05]],m)
  palms.forEach(([x,z],i)=>{kit.put(x,z);ring(.9,y0,.9,y0+.2,0xc9ac72,16);ring(.9,y0+.2,.01,y0+.22,0x3b3424,16);palm(kit,x,z,6.2+i*.6,i*1.7)})
  for(const [x,z] of beds){kit.put(x,z,turnOf);s.box(0,y0,3.2,.3,-.65,.65,0xc9ac72,true);s.box(0,y0+.3,3,.03,-.55,.55,0x3b3424,true)}
  for(const [x,z,a] of benches){kit.put(x,z,a);for(const k of [-.65,.65])s.box(k,y0,.24,.4,-.2,.2,granite,true);s.box(0,y0+.4,1.9,.12,-.26,.26,0xb0aa9c,true)}
  const mesh=s.mesh(new MeshStandardMaterial({vertexColors:true,roughness:.8,side:DoubleSide}),'St Lawrence’s Church');mesh.castShadow=true;group.add(mesh)
  const paved=calcada(laurenceYard,c,-e,'plain');group.add(paved.floor)
  const shrubs=[...beds.flatMap(([x,z])=>[-1.1,-.4,.4,1.1].map(u=>({at:[x+u*c,y0+.62,z-u*e] as [number,number,number],size:[.62,.5,.6] as [number,number,number],light:.95+.1*u,minor:false}))),...bedOf(...statue,y0+.9,1.25,12),...bedOf(...statue,y0+.9,.8,7)]
  const leaves=planted(group,'St Lawrence’s garden',trees,shrubs,y0,83),lift=layArcades([laurenceYard],true)
  return {group,solids:laurenceSolids,dispose(){lift();leaves();paved.drop();mesh.geometry.dispose()}}
}
