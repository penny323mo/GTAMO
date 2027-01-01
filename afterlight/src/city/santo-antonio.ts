import {DoubleSide,Group,MeshStandardMaterial} from 'three'
import type {Point} from '../world/types.ts'
import {arcadeLevel,layArcades} from '../world/arcade-floor.ts'
import {OldTown,antonioAt as at,antonioYard,calcada,type Stone} from './old-landmarks.ts'
import {arch,cross,leaf,oval,stand,stucco,urn} from './church-fronts.ts'
import type {Solid} from './ponte-horta.ts'
import {Furniture,box,round} from './square-kit.ts'

/** St Anthony's above its eight steps, after open photographs: grey ashlar, green
 * shutters, a bell tower to the right, the granite cross at the corner of the
 * terrace, and the fountain of the roundabout before it. */
const y0=arcadeLevel,rise=.16,steps=8,middle=-3.57,half=3.1,tread=.42,edge=12
export const antonioTop=y0+rise*steps
export const antonio={a:[-855.5,-1504.7] as Point,b:[-853.1,-1482.2] as Point,eave:12.3}
const stone=0x9c9a90,light=0xaeaca1,dark=0x7b7972,joint=0x73716a,wallStone=0x85827b,green=0x0f4a30,iron=0x1d5b45
const yaw=Math.atan2(-(antonio.b[1]-antonio.a[1]),antonio.b[0]-antonio.a[0])
const plate=(...p:Point[])=>p.map(([u,v])=>at(u,v))
/** The raised court, its near corner cut off. */
export const antonioCourt=plate([-11.5,0],[-11.5,10],[-9.6,edge],[4.6,edge],[6.4,8],[11.5,7],[11.5,0])
/** Treads from the street up; each lies inside the one below it. */
export const antonioSteps=Array.from({length:steps-1},(_,k)=>{const n=steps-1-k,w=half+tread*n,v=edge+tread*n;return {y:y0+rise*(k+1),w,v,ring:plate([middle-w,edge-.3],[middle-w,v],[middle+w,v],[middle+w,edge-.3])}})
/** Parapets of the court, leaving the gate open. */
const runs:readonly [Point,Point][]=[[[-11.5,0],[-11.5,10]],[[-11.5,10],[-9.6,edge]],[[-9.6,edge],[middle-half,edge]],[[middle+half,edge],[4.6,edge]],[[4.6,edge],[6.4,8]],[[6.4,8],[11.5,7]],[[11.5,7],[11.5,0]]]
const rail=antonioTop+1.02,corner:Point=[-10,10.4],basin:Point=[-886.26,-1493.62]
const posts=Array.from({length:8},(_,i)=>{const a=(i+.5)*Math.PI/4;return [basin[0]+2.7*Math.sin(a),basin[1]+2.7*Math.cos(a)] as Point})
const studs=[-3.6,0,3.6].map(u=>at(middle+u,15.25)),pots=[-9.6,-6.6,-.6,1.9].map(u=>at(u,.75))
export const antonioSolids:readonly Solid[]=[
  ...runs.map(([p,q])=>{const a=at(...p),b=at(...q);return box((a[0]+b[0])/2,(a[1]+b[1])/2,Math.hypot(b[0]-a[0],b[1]-a[1]),.44,rail,Math.atan2(-(b[1]-a[1]),b[0]-a[0]))}),
  ...[-1,1].map(k=>box(...at(middle+k*(half+.45),edge),.95,.95,antonioTop+2.9,yaw)),box(...at(...corner),.8,.8,antonioTop+7,yaw),
  ...round(...basin,2.35,1.9),...posts.map(([x,z])=>box(x,z,.2,.2,.9)),...studs.map(([x,z])=>box(x,z,.2,.2,.9)),...pots.map(([x,z])=>box(x,z,.5,.5,antonioTop+.5,0,antonioTop)),
]
function front(s:Stone){
  // A hand's breadth before the plain wall of the house, which would hide the joints.
  const l=stand(s,antonio.a,antonio.b),e=antonio.eave,y=antonioTop,f={...s.f,x:s.f.x+.12*s.f.s,z:s.f.z+.12*s.f.c};s.f=f
  s.box(0,0,l,e,-.5,.02,stone,true);s.box(0,0,l,y+.7,0,.1,dark)
  // Coursed ashlar, its joints staggered.
  const open=(u:number,q:number)=>[middle-4.1,middle,middle+4.1,7.5].some(c=>Math.abs(u-c)<1.5&&(q<y+4.4||q>y+5.9&&q<y+9.2))
  for(let j=0;y+.8+j*.5<e-.9;j++){const q=y+.8+j*.5;s.quad(-l/2,q,l/2,q+.022,.03,joint);for(let u=-l/2+(j%2?.5:1);u<l/2;u+=1)if(!open(u,q+.25))s.quad(u-.011,q,u+.011,q+.5,.03,joint)}
  // Flat pilasters, doubled where the tower begins.
  for(const u of [-10.75,3.55,4.75,10.75]){s.box(u,y,.95,.9,0,.24,light);s.box(u,y+.9,.75,e-y-1.9,0,.16,light);s.box(u,e-1.05,.95,.22,0,.26,light);s.box(u,y+4.95,.95,.2,0,.24,light)}
  s.box(0,y+5.05,l,.14,0,.14,light)
  const panes=(u:number,q:number,w:number,h:number)=>{leaf(s,u,q,w,h,green,light,false);for(let i=1;i<4;i++)s.quad(u-w/2,q+h*i/4-.02,u+w/2,q+h*i/4+.02,.1,0x0e3f29)}
  const hood=(u:number,q:number,w:number)=>{s.box(u,q,w+.5,.14,0,.28,light);s.gable(u,q+.14,w+.5,.42,0,.26,stone,light,.1)}
  for(const d of [-4.1,0,4.1]){
    const u=middle+d
    panes(u,y+6.5,1.65,2.05);hood(u,y+8.9,1.95)
    s.box(u,y+5.75,2.3,.12,0,.34,light);s.box(u,y+6.3,2.3,.12,0,.34,light);for(let i=-4;i<=4;i++)s.box(u+i*.24,y+5.87,.11,.43,.14,.27,light)
    if(d){leaf(s,u,y,1.5,3.2,green,light,false);s.box(u,y+3.5,2.3,.16,0,.3,light);s.box(u,y+3.66,2.1,.1,0,.2,light);for(const k of [-1,1])s.box(u+k*.95,y+3.1,.2,.4,0,.24,light)}
    else{s.box(u,y,3,3.9,0,.14,light);s.quad(u-1.1,y+.02,u+1.1,y+3.5,.16,0x15110e);for(const k of [-1,1])s.box(u+k*1.02,y,.18,3.4,.14,.2,0x3a2a1c);s.box(u,y+3.9,3.5,.18,0,.4,light);for(const k of [-1,1])s.box(u+k*1.4,y+3.3,.24,.6,0,.3,light);s.gable(u,y+4.08,3.3,.66,0,.3,stone,light,.12);stucco(s,u,y+4.3,1,.3,light)}
  }
  panes(7.5,y+6.5,1.3,2);hood(7.5,y+8.85,1.6);leaf(s,7.5,y,1.3,2.9,green,light,false);s.box(7.5,y+3.2,2,.16,0,.28,light)
  // Notices beside the small door.
  for(const k of [-1,1]){s.box(7.5+k*1.7,y+1.15,.95,.8,0,.13,0x2a2521);s.quad(7.5+k*1.7-.4,y+1.22,7.5+k*1.7+.4,y+1.88,.14,0xe9e6db)}
  // A heavy cornice on blocks over the whole front.
  for(const [d,h,v,hex] of [[-.75,.12,.16,light],[-.3,.16,.22,light],[.12,.16,.75,light],[.28,.14,.9,dark]] as const)s.box(0,e+d,l+v*1.4,h,-.5,v,hex,true)
  for(let u=-l/2;u<=l/2+.01;u+=l/28)s.box(u,e-.12,.3,.24,0,.62,light)
  const p=e+.42,w=15.4,g=3.5
  s.gable(middle,p,w,g,-.5,.3,stone,light,.2)
  for(const k of [-1,1])for(let i=0;i<13;i++){const t=(i+.5)/13;s.box(middle+k*w/2*(1-t),p+g*t-.06,.26,.2,.1,.62,light)}
  for(const k of [-1,1])s.face(k>0?[[middle+w/2+.7,p+.02,.78],[middle+w/2+.7,p+.26,.78],[middle,p+g+.42,.78],[middle,p+g+.12,.78]]:[[middle-w/2-.7,p+.26,.78],[middle-w/2-.7,p+.02,.78],[middle,p+g+.12,.78],[middle,p+g+.42,.78]],light)
  for(const k of [-1,1]){const A=[middle+k*(w/2+.7),p+.26] as const,B=[middle,p+g+.42] as const;s.face(k>0?[[A[0],A[1],.78],[A[0],A[1],-.5],[B[0],B[1],-.5],[B[0],B[1],.78]]:[[A[0],A[1],-.5],[A[0],A[1],.78],[B[0],B[1],.78],[B[0],B[1],-.5]],dark)}
  // The saint with the child, dark in an oval niche.
  oval(s,middle,p+1.35,0,.62,.2,0x77746a,1.35);oval(s,middle,p+1.35,.6,.78,.3,light,1.35);s.box(middle,p+.75,.36,.85,.2,.36,0x3a322a);oval(s,middle,p+1.78,0,.14,.34,0x4a3f34);s.box(middle+.2,p+1.25,.18,.34,.2,.42,0x5a4c3c);s.box(middle,p+.62,.6,.14,.1,.42,light)
  for(const u of [-10.95,3.85]){s.box(u,p,.9,1.15,-.2,.7,light,true);s.box(u,p+1.15,1.06,.14,-.28,.78,light,true);s.f={...f,x:f.x+.35*f.s,z:f.z+.35*f.c};urn(s,u,p+1.29,light);s.f=f}
  // A ball and an iron cross on the ridge.
  const ball=(u:number,q:number,r:number,v:number)=>{s.f={x:f.x+u*f.c+v*f.s,z:f.z-u*f.s+v*f.c,c:f.c,s:f.s};for(let j=0;j<5;j++){const a=j*Math.PI/5,b=a+Math.PI/5;for(let i=0;i<10;i++){const m=i*Math.PI/5,n=m+Math.PI/5,o=(t:number,z:number)=>[r*Math.sin(t)*Math.sin(z),q-r*Math.cos(t),r*Math.sin(t)*Math.cos(z)] as const;s.face([o(a,m),o(a,n),o(b,n),o(b,m)],light)}}s.f=f}
  s.box(middle,p+g+.3,.5,.35,-.35,.15,light,true);ball(middle,p+g+1,.42,-.1);cross(s,middle,p+g+1.4,1.35,-.1,0x33383a)
  tower(s,f,7.1,e+.42)
}
/** Four arches with a bell, curved gables between small urns, and a little dome. */
function tower(s:Stone,f:Stone['f'],u:number,y:number){
  const w=4.9,h=4.6,c={x:f.x+u*f.c-2.5*f.s,z:f.z-u*f.s-2.5*f.c}
  const turn=(k:number)=>{const a=k*Math.PI/2,C=Math.cos(a),D=Math.sin(a),cc=f.c*C-f.s*D,ss=f.s*C+f.c*D;s.f={x:c.x+ss*w/2,z:c.z+cc*w/2,c:cc,s:ss}}
  for(let k=0;k<4;k++){
    turn(k);s.quad(-w/2,y,w/2,y+h,0,stone);for(let j=1;j<9;j++)s.quad(-w/2,y+j*.5,w/2,y+j*.5+.022,.01,joint)
    for(const q of [-1,1]){s.box(q*(w/2-.4),y,.7,h-.5,0,.12,light);s.box(q*(w/2-.4),y+h-.72,.86,.18,0,.2,light)}
    s.box(0,y,w+.2,.5,0,.1,light);arch(s,0,y+1.1,1.35,2.7,0x2c2a26,light)
    // The bell, green with age.
    for(const [a,b,q,v] of [[.42,.5,1.75,.3],[.32,.42,2.1,.28],[.18,.32,2.5,.26]] as const)s.face([[-b,y+q-.05,v],[b,y+q-.05,v],[a,y+q+.4,v],[-a,y+q+.4,v]],0x6f9a86)
    s.box(0,y+2.9,.9,.16,.06,.3,0x5d8674);s.box(0,y+.95,1.9,.14,0,.24,light)
    for(const [d,q,v] of [[-.45,.14,.18],[-.1,.16,.4],[.06,.14,.55]] as const)s.box(0,y+h+d,w+v*2,q,-.3,v,d>0?dark:light)
    // A curved gable with its scrollwork.
    const r=w/2-.5,n=10,base=y+h+.2;for(let i=0;i<n;i++){const a=Math.PI*i/n,b=Math.PI*(i+1)/n,p=(t:number,z:number,q=1)=>[-r*q*Math.cos(t),base+(.35+1.15*Math.sin(t))*q,z] as const;s.face([[p(a,.1)[0],base,.1],[p(b,.1)[0],base,.1],p(b,.1),p(a,.1)],stone);s.face([p(a,.24),p(b,.24),p(b,-.5),p(a,-.5)],light);s.face([p(a,.24,.9),p(b,.24,.9),p(b,.24),p(a,.24)],light)}
    stucco(s,0,base+.72,2.2,.55,light)
    const g={...s.f};urn(s,-w/2+.25,y+h+.2,light);s.f=g
  }
  s.f={...f,x:c.x,z:c.z};const ring=(r0:number,a:number,r1:number,b:number,hex:number,n=12,t=0)=>{for(let i=0;i<n;i++){const m=t+i*Math.PI*2/n,q=m+Math.PI*2/n;s.face([[r0*Math.sin(m),a,r0*Math.cos(m)],[r0*Math.sin(q),a,r0*Math.cos(q)],[r1*Math.sin(q),b,r1*Math.cos(q)],[r1*Math.sin(m),b,r1*Math.cos(m)]],hex)}}
  const d=y+h+.2;ring(3.1,d,2.5,d+.9,wallStone,4,Math.PI/4);ring(2.5,d+.9,1.6,d+1.7,wallStone,4,Math.PI/4);ring(1.5,d+1.7,1.5,d+2.1,light,4,Math.PI/4);ring(1.95,d+2.05,1.95,d+2.2,dark,4,Math.PI/4);ring(1.95,d+2.2,1,d+2.5,dark,4,Math.PI/4);ring(1.95,d+2.05,1.4,d+2.05,dark,4,Math.PI/4)
  ring(.9,d+2.45,.62,d+3,light);ring(.62,d+3,.3,d+3.3,light);ring(.3,d+3.3,.3,d+3.45,light);ring(.3,d+3.45,.38,d+3.7,light);ring(.38,d+3.7,.12,d+3.95,light);ring(.12,d+3.95,.02,d+4.7,light);s.f=f
}
/** Retaining wall of granite: a plinth, a sunk panel, a coping. */
function parapet(s:Stone,a:Point,b:Point){
  const l=stand(s,a,b),n=Math.max(1,Math.round(l/3.4)),base=antonioTop-.05
  s.box(0,0,l,base,-.26,.26,wallStone,true);s.box(0,base,l,.12,-.3,.3,light,true);s.box(0,base+.12,l,.72,-.16,.16,wallStone,true);s.box(0,rail-.16,l,.16,-.25,.25,light,true)
  for(let i=0;i<=n;i++)s.box(-l/2+i*l/n,base+.12,.42,.74,-.21,.21,light,true)
  for(let u=-l/2+1.4;u<l/2;u+=1.4)for(const v of [-.268,.262])s.box(u,.1,.02,base-.1,v,v+.006,0x7d776c,true)
  for(const v of [-.268,.262])s.box(0,.68,l,.02,v,v+.006,0x7d776c,true)
}
export function largoDeSantoAntonio(){
  const kit=new Furniture(y0),s=kit.s,group=new Group(),ink=new OldTown(),ring=(...a:Parameters<Furniture['ring']>)=>kit.ring(...a);group.name='St Anthony’s terrace'
  front(s);for(const [p,q] of runs)parapet(s,at(...p),at(...q))
  const stairs=()=>kit.put(...at(0,0),yaw)
  stairs()
  for(const [k,q] of antonioSteps.entries()){const hex=k%2?0xbdb29a:0xb3a890;s.box(middle,0,q.w*2,q.y-.05,edge-.3,q.v-.03,0x9f957f,true);s.box(middle,q.y-.05,q.w*2,.05,edge-.3,q.v,hex,true)}
  s.box(middle,antonioTop-.05,half*2,.055,edge-.5,edge+.02,0xbdb29a,true);s.box(middle,0,half*2,antonioTop-.05,edge-.4,edge,0x9f957f,true)
  // Gate piers under lanterns, the iron leaves folded back.
  for(const k of [-1,1]){
    const c=at(middle+k*(half+.45),edge),t=antonioTop;kit.put(...c,yaw)
    s.box(0,0,1.06,t+.5,-.53,.53,wallStone,true);s.box(0,t+.5,.86,1.7,-.43,.43,light,true);s.box(0,t+2.2,1.16,.16,-.58,.58,light,true);s.box(0,t+2.36,.94,.12,-.47,.47,dark,true);s.box(0,t+2.48,.5,.42,-.25,.25,wallStone,true)
    ring(.2,t+2.9,.3,t+3.4,0xd8d2b4,4,Math.PI/4);ring(.42,t+3.4,.42,t+3.45,iron,4,Math.PI/4);ring(.42,t+3.45,.04,t+3.72,iron,4,Math.PI/4);for(let i=0;i<4;i++){kit.put(...c,yaw+i*Math.PI/2);s.box(-.2,t+2.9,.04,.52,.17,.22,iron,true)}
    kit.put(...c,yaw);const x=-k*.62;for(let i=0;i<=10;i++)s.box(x,t+.1,.035,2.1+.25*Math.sin(i*Math.PI/10),-.6-i*.25-.018,-.6-i*.25+.018,iron,true);for(const q of [.14,1,1.5,2.05])s.box(x,t+q,.05,q===1?.42:.06,-3.12,-.58,iron,true)
    // A lower pier, and a handrail beside the steps.
    kit.put(...at(middle+k*(half+2.1),edge),yaw);s.box(0,0,.8,t+1.35,-.4,.4,wallStone,true);s.box(0,t+1.35,1,.14,-.5,.5,light,true);s.box(0,t+1.49,.7,.1,-.35,.35,dark,true)
  }
  // The great cross of granite, at the corner over the street, with the names of the two squares below.
  kit.put(...at(...corner),yaw+.55);const t=antonioTop;s.box(0,t,1.5,1,-.75,.75,wallStone,true);s.box(0,t+1,1.1,.3,-.55,.55,light,true);s.box(0,t+1.3,.52,6.1,-.24,.24,0xa79c86,true);s.box(0,t+5.6,2.9,.5,-.23,.23,0xa79c86,true);for(const k of [-1,1])s.box(k*1.42,t+5.52,.16,.66,-.27,.27,0xb3a890,true);s.box(0,t+7.35,.7,.16,-.27,.27,0xb3a890,true)
  const sign=at(-10.55,11);stand(s,at(-11.5,10),at(-9.6,edge));s.f={...s.f,x:sign[0]+.16*s.f.s,z:sign[1]+.16*s.f.c};ink.use(s.f)
  s.quad(-.85,t+.1,.85,t+.8,.04,0xf1eee6);s.quad(-.79,t+.15,.79,t+.75,.046,0x2b4f97);s.quad(-.76,t+.18,.76,t+.72,.05,0xf1eee6);ink.text('花王堂前地',0,t+.55,.24,.06,0x24468f,1.4);ink.text('LARGO DE SANTO ANTÓNIO',0,t+.3,.17,.06,0x24468f,1.4)
  // Fountain: an eight-sided basin and four yellow tiers.
  kit.put(...basin);ring(2.35,y0,2.35,y0+.16,0xcfc6b0);ring(2.35,y0+.16,2.2,y0+.2,0xd9d1bd);ring(2.2,y0+.2,2.2,y0+.72,0xe2dac6);ring(2.35,y0+.72,2.35,y0+.86,0xece5d3);ring(2.2,y0+.72,2.35,y0+.72,0xcfc6b0);ring(2.35,y0+.86,1.98,y0+.86,0xe7e0ce);ring(1.98,y0+.86,1.98,y0+.3,0xb9b49c);ring(1.98,y0+.66,.01,y0+.66,0x5f8a80)
  const gold=0xd9a94e,deep=0xb5842f;ring(1,y0+.6,1,y0+.85,deep);for(const [r,y] of [[1.6,.85],[1.28,1.12],[.92,1.38],[.5,1.62]] as const){ring(r*.72,y0+y,r,y0+y+.1,deep);ring(r,y0+y+.1,r,y0+y+.19,gold);ring(r,y0+y+.19,r*.7,y0+y+.27,gold)}ring(.36,y0+1.88,.01,y0+1.9,gold)
  const stud=(x:number,z:number)=>{kit.put(x,z);ring(.13,y0,.11,y0+.1,iron);ring(.075,y0+.1,.055,y0+.66,iron);ring(.085,y0+.66,.085,y0+.72,iron);ring(.05,y0+.72,.09,y0+.8,iron);ring(.09,y0+.8,.02,y0+.9,iron)}
  const chain=(a:Point,b:Point)=>{const l=stand(s,a,b),n=6,h=(t:number)=>y0+.68-.9*t*(1-t);for(let i=0;i<n;i++){const p=i/n,q=(i+1)/n;s.face([[(p-.5)*l,h(p),.012],[(q-.5)*l,h(q),.012],[(q-.5)*l,h(q)+.035,.012],[(p-.5)*l,h(p)+.035,.012]],0x2a5a48);s.face([[(q-.5)*l,h(q),-.012],[(p-.5)*l,h(p),-.012],[(p-.5)*l,h(p)+.035,-.012],[(q-.5)*l,h(q)+.035,-.012]],0x2a5a48)}}
  for(const [x,z] of [...posts,...studs])stud(x,z);posts.forEach((p,i)=>chain(p,posts[(i+1)%posts.length]!))
  for(const [x,z] of pots){kit.put(x,z);ring(.16,t,.25,t+.42,0x8a5138,10);ring(.25,t+.42,.01,t+.44,0x3b3424,10);for(let i=0;i<9;i++){const a=i*2.4,r=.18+.05*(i%3);s.face([[0,t+.42,0],[r*Math.sin(a)-.06,t+.8+.07*(i%4),r*Math.cos(a)],[r*1.7*Math.sin(a),t+.98+.06*(i%3),r*1.7*Math.cos(a)],[r*Math.sin(a)+.06,t+.74,r*Math.cos(a)]],i%2?0x3f6b38:0x527f43)}}
  const mesh=s.mesh(new MeshStandardMaterial({vertexColors:true,roughness:.82,side:DoubleSide}),'St Anthony’s Church');mesh.castShadow=true;group.add(mesh)
  const signs=ink.group();group.add(signs.group)
  const c=Math.cos(yaw),n=-Math.sin(yaw),low=calcada(antonioYard,c,n,false),high=calcada(antonioCourt,c,n,'plain');high.floor.position.y=antonioTop-y0;group.add(low.floor,high.floor)
  const lift=[layArcades([antonioYard],true),...antonioSteps.map(q=>layArcades([q.ring],true,q.y)),layArcades([antonioCourt,plate([middle-half,edge-.5],[middle-half,edge+.02],[middle+half,edge+.02],[middle+half,edge-.5])],true,antonioTop)]
  return {group,solids:antonioSolids,dispose(){for(const f of lift)f();low.drop();high.drop();signs.dispose?.();mesh.geometry.dispose()}}
}
