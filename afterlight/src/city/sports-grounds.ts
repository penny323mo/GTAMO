import {DoubleSide,Group,MeshStandardMaterial,ShapeUtils,Vector2} from 'three'
import type {Point} from '../world/types.ts'
import type {Obstacle} from '../sim/physics.ts'
import type {Court} from '../world/sports-table.ts'
import {court,edge,onSports,shapes,within,type Shape} from '../world/sports.ts'
import {hillHeight} from '../world/hills.ts'
import {turf as lawn} from '../render/weathering.ts'
import {inSenado,Stone} from './old-landmarks.ts'

/** Courts, pitches, tracks, pools and playgrounds where the map has them, with
 * their lines, nets, goals, hoops and wire fences. */
type Bounds={x0:number;x1:number;z0:number;z1:number}
type Near=(x:number,z:number)=>boolean
const white=0xdedcd2,wire=0x2f5a45,steel=0x8d9496
const paints:readonly (readonly [number,number])[]=[[0x3f6b4c,0x8d4a3a],[0x35608a,0x3f7355],[0x8a4638,0x3d6c52],[0x40705a,0x2f5d86],[0x74807c,0x9a5a3f]]
const at=.012,line=.02
class Ground{
  readonly hard=new Stone()
  /** Floors and lines: these throw no shadow. */
  readonly floor=new Stone()
  readonly grass=new Stone()
  readonly net=new Stone()
  readonly water=new Stone()
  readonly obstacles:Obstacle[]=[]
  private readonly path:Near
  constructor(path:Near){this.path=path}
  put(q:Shape){this.hard.f=this.floor.f=this.grass.f=this.net.f=this.water.f={x:q.x,z:q.z,c:q.c,s:q.s}}
  flat(s:Stone,u0:number,v0:number,u1:number,v1:number,y:number,hex:number){s.face([[u0,y,v0],[u0,y,v1],[u1,y,v1],[u1,y,v0]],hex)}
  /** The outline of a box, its lines drawn inwards. */
  frame(u0:number,v0:number,u1:number,v1:number,w=.06){const s=this.floor;this.flat(s,u0,v0,u1,v0+w,line,white);this.flat(s,u0,v1-w,u1,v1,line,white);this.flat(s,u0,v0,u0+w,v1,line,white);this.flat(s,u1-w,v0,u1,v1,line,white)}
  arc(u:number,v:number,r:number,a:number,b:number,w=.06,n=24){for(let i=0;i<n;i++){const p=a+(b-a)*i/n,q=a+(b-a)*(i+1)/n,e=r-w;this.floor.face([[u+r*Math.cos(p),line,v+r*Math.sin(p)],[u+e*Math.cos(p),line,v+e*Math.sin(p)],[u+e*Math.cos(q),line,v+e*Math.sin(q)],[u+r*Math.cos(q),line,v+r*Math.sin(q)]],white)}}
  solid(q:Shape,u:number,v:number,width:number,depth:number,height:number){this.obstacles.push({x:q.x+u*q.c+v*q.s,z:q.z-u*q.s+v*q.c,yaw:Math.atan2(q.s,q.c),width,depth,height})}
  /** Wire on posts round a court; open where a path comes in, in the middle of both long sides, and towards the next court. */
  fence(q:Shape,l:number,w:number,h:number){
    for(const [side,len,half] of [[0,l,w/2],[1,w,l/2]] as const)for(const k of [-1,1]){
      const n=Math.max(2,Math.round(len/3)),p=len/n,free=(t:number)=>{const [u,v]=side?[k*(half+1.2),t]:[t,k*(half+1.2)],x=q.x+u*q.c+v*q.s,z=q.z-u*q.s+v*q.c;return !onSports(x,z)&&!this.path(x,z)}
      const on=Array.from({length:n},(_,i)=>!(side===0&&i===n>>1)&&free(-len/2+(i+.5)*p)),turn=(t:number,y:number)=>side?[k*half,y,t] as const:[t,y,k*half] as const
      let from=-1;for(let i=0;i<=n;i++){if(i<n&&on[i]){if(from<0)from=i;continue}if(from<0)continue
        const a=-len/2+from*p,b=-len/2+i*p;this.net.face([turn(a,.05),turn(b,.05),turn(b,h),turn(a,h)],wire)
        for(const y of [.08,h/2,h])this.hard.face([turn(a,y-.025),turn(b,y-.025),turn(b,y+.025),turn(a,y+.025)],wire)
        for(let j=from;j<=i;j++){const t=-len/2+j*p,[u,,v]=turn(t,0);this.hard.box(u,0,.07,h+.05,v-.035,v+.035,wire)}
        const [u,,v]=turn((a+b)/2,0);this.solid(q,u,v,side?.1:b-a,side?b-a:.1,h);from=-1}
    }
  }
  hoop(q:Shape,end:number,v:number){
    const s=this.hard,k=Math.sign(end)||1;s.box(end+k*.9,0,.16,2.9,v-.08,v+.08,steel);s.face([[end+k*.95,2.75,v-.05],[end-k*.25,3.1,v-.05],[end-k*.25,3.22,v-.05],[end+k*.95,2.93,v-.05]],steel);s.face([[end+k*.95,2.93,v-.06],[end-k*.25,3.22,v-.06],[end-k*.25,3.22,v+.06],[end+k*.95,2.93,v+.06]],steel)
    s.box(end-k*.3,2.9,.04,1.05,v-.9,v+.9,0xe4e6e4,true);for(const [y0,y1,a,b] of [[3.05,3.1,-.3,.3],[3.45,3.5,-.3,.3],[3.05,3.5,-.3,-.25],[3.05,3.5,.25,.3]] as const)for(const d of [-1,1])s.face([[end-k*.3+d*.025,y0,v+a],[end-k*.3+d*.025,y0,v+b],[end-k*.3+d*.025,y1,v+b],[end-k*.3+d*.025,y1,v+a]],0xb03a2a)
    const c=end-k*.68;for(let i=0;i<12;i++){const a=i*Math.PI/6,b=a+Math.PI/6,X=(t:number,r:number)=>c+r*Math.cos(t),Z=(t:number,r:number)=>v+r*Math.sin(t);s.face([[X(a,.23),3.05,Z(a,.23)],[X(b,.23),3.05,Z(b,.23)],[X(b,.25),3.07,Z(b,.25)],[X(a,.25),3.07,Z(a,.25)]],0xd0541e);this.net.face([[X(a,.22),3.04,Z(a,.22)],[X(b,.22),3.04,Z(b,.22)],[X(b,.13),2.65,Z(b,.13)],[X(a,.13),2.65,Z(a,.13)]],0xf0f0f0)}
    this.solid(q,end+k*.9,v,.3,.3,3)
  }
  goal(q:Shape,end:number,w:number,h:number){
    const s=this.hard,k=Math.sign(end),d=k*Math.min(1.6,h*.7);for(const e of [-1,1]){s.box(end,0,.1,h,e*w/2-.05,e*w/2+.05,0xeeeeea);s.face([[end,h,e*w/2],[end+d,0,e*w/2],[end+d,.07,e*w/2],[end,h-.07,e*w/2]],0xdddddd);this.net.face([[end,0,e*w/2],[end+d,0,e*w/2],[end,h,e*w/2]],0xe8e8e8);this.solid(q,end+d/2,e*w/2,Math.abs(d),.12,h)}
    s.box(end,h-.1,.1,.1,-w/2,w/2,0xeeeeea,true);this.net.face([[end,h,-w/2],[end,h,w/2],[end+d,0,w/2],[end+d,0,-w/2]],0xe8e8e8)
  }
  netting(q:Shape,half:number,h:number){const s=this.hard;for(const e of [-1,1])s.box(0,0,.09,h+.06,e*half-.045,e*half+.045,wire);this.net.face([[0,.1,-half],[0,.1,half],[0,h,half],[0,h,-half]],0x30343a);for(const d of [-1,1])s.face([[d*.02,h-.06,-half],[d*.02,h-.06,half],[d*.02,h,half],[d*.02,h,-half]],white);this.solid(q,0,0,.1,2*half,h)}
  court(q:Shape){
    const [kind,x,z,l,w]=q.g as Court;this.put(q);const pick=Math.abs(Math.round(x*7+z*3)),[apron,play]=paints[pick%paints.length]!,s=this.hard
    if(kind==='foot'){
      const L=l-2.4,W=w-2.4,k=Math.min(1,L/105,W/68),big=l>80;this.flat(this.grass,-l/2,-w/2,l/2,w/2,at,0xffffff);const t=.1
      const m=Math.max(4,Math.round(l/9));for(let i=1;i<m;i+=2)this.flat(this.grass,-l/2+i*l/m,-w/2,-l/2+(i+1)*l/m,w/2,at+.003,0xd2dcc4)
      this.frame(-L/2,-W/2,L/2,W/2,t);this.flat(this.floor,-t/2,-W/2,t/2,W/2,line,white);this.arc(0,0,9.15*k,0,Math.PI*2,t,36)
      for(const e of [-1,1]){const box=(d:number,h:number)=>this.frame(Math.min(e*L/2,e*(L/2-d)),-h/2,Math.max(e*L/2,e*(L/2-d)),h/2,t);box(16.5*k,Math.min(W*.8,40.3*k));if(big)box(5.5*k,18.3*k);this.goal(q,e*L/2,big?7.32:l>45?5:3,big?2.44:2)}
      if(big)for(const a of [-1,1])for(const b of [-1,1]){const u=a*(l/2+2.2),v=b*(w/2+2.2),X=q.x+u*q.c+v*q.s,Z=q.z-u*q.s+v*q.c;if(onSports(X,Z)||this.path(X,Z))continue;s.box(u,0,.34,15,v-.17,v+.17,steel);s.box(u,14.4,2.6,1.3,v-.12,v+.12,0xd8dcda,true);this.solid(q,u,v,.5,.5,15)}
      else this.fence(q,l,w,4)
      return
    }
    if(kind==='sand'){this.flat(this.floor,-l/2,-w/2,l/2,w/2,at,0xc9b283);if(l<32)this.netting(q,Math.min(w/2-.6,4.8),2.3);return}
    this.flat(this.floor,-l/2,-w/2,l/2,w/2,at,kind==='hard'?0x7c807c:apron)
    if(kind==='basket'){
      const k=Math.min(1,(l-1.6)/28,(w-.8)/15),L=28*k,W=15*k;this.flat(this.floor,-L/2,-W/2,L/2,W/2,at+.003,play);this.frame(-L/2,-W/2,L/2,W/2);const two=l/w>1.25
      if(two){this.flat(this.floor,-.03,-W/2,.03,W/2,line,white);this.arc(0,0,1.8*k,0,Math.PI*2)}
      for(const e of two?[-1,1]:[1]){const a=e*L/2,b=e*(L/2-5.8*k);this.flat(this.floor,Math.min(a,b),-2.45*k,Math.max(a,b),2.45*k,at+.006,apron);this.frame(Math.min(a,b),-2.45*k,Math.max(a,b),2.45*k);this.arc(b,0,1.8*k,e>0?Math.PI/2:-Math.PI/2,e>0?Math.PI*1.5:Math.PI/2);this.arc(e*(L/2-1.57*k),0,6.75*k,e>0?Math.PI/2:-Math.PI/2,e>0?Math.PI*1.5:Math.PI/2,.06,30);for(const d of [-1,1])this.flat(this.floor,Math.min(a,a-e*1.57*k),d*6.75*k-.03,Math.max(a,a-e*1.57*k),d*6.75*k+.03,line,white);this.hoop(q,e*(L/2-.9*k),0)}
      this.fence(q,l,w,3.4);return
    }
    const size=kind==='tennis'?[23.77,10.97,.91]:kind==='badminton'?[13.4,6.1,1.55]:kind==='volley'?[18,9,2.43]:undefined;if(!size)return
    const k=Math.min(1,(l-.6)/size[0]!,(w-.4)/size[1]!),L=size[0]!*k,W=size[1]!*k;this.flat(this.floor,-L/2,-W/2,L/2,W/2,at+.003,play);this.frame(-L/2,-W/2,L/2,W/2)
    if(kind==='tennis'){const i=4.115*k,m=6.4*k;for(const d of [-1,1]){this.flat(this.floor,-L/2,d*i-.03,L/2,d*i+.03,line,white);this.flat(this.floor,d*m-.03,-i,d*m+.03,i,line,white)}this.flat(this.floor,-m,-.03,m,.03,line,white)}
    else for(const d of [-1,1]){const m=(kind==='volley'?3:1.98)*k;this.flat(this.floor,d*m-.03,-W/2,d*m+.03,W/2,line,white);if(kind==='badminton')this.flat(this.floor,Math.min(d*m,d*L/2),-.02,Math.max(d*m,d*L/2),.02,line,white)}
    this.netting(q,W/2+.3*k,size[2]!);if(kind==='tennis')this.fence(q,l,w,3.4)
  }
  private fill(s:Stone,q:Shape,y:number,hex:number){for(const t of pieces(q))s.face(t.map(([x,z])=>[x-q.x,y,z-q.z] as const),hex)}
  plot(q:Shape){
    this.put(q);const kind=q.g[0],s=this.hard,pick=Math.abs(Math.round(q.x*5+q.z))
    const rim=(r:readonly Point[],w:number,y:number,hex:number,out=0,on=0)=>r.forEach((a,i)=>{const b=r[(i+1)%r.length]!,l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l,P=(p:Point,d:number,e:number)=>[p[0]-q.x+nx*d+nz*e,y,p[1]-q.z+nz*d-nx*e] as const;this.floor.face([P(a,out,-on),P(b,out,on),P(b,out+w,on),P(a,out+w,-on)],hex)})
    if(kind==='track'){
      this.fill(this.floor,q,at,0x934a3b)
      // Lanes run round the field inside; where the map draws only a band there are none.
      const inner=q.rings[1];if(inner){const A=inner.reduce((n,a,i)=>{const b=inner[(i+1)%inner.length]!;return n+a[0]*b[1]-b[0]*a[1]},0),sign=A>0?-1:1;const most=Math.min(8,Math.floor(Math.min(...inner.filter((_,i)=>i%3===0).map(p=>edge(p[0],p[1],q.rings[0]!)))/1.22));for(let k=0;k<=most;k++)rim(inner,.06*sign,line,white,sign*Math.max(.02,1.22*k-.08))}
      return
    }
    if(kind==='pool'){
      // A tiled basin below the ground, which is cut open for it, and clear water level with the rim.
      this.fill(this.floor,q,-deep,0x8fc6cf);this.fill(this.water,q,-.05,0xffffff)
      for(const r of q.rings){rim(r,.6,.03,0xd9d6cb,-.3,.3);r.forEach((a,i)=>{const b=r[(i+1)%r.length]!,P=(p:Point,y:number)=>[p[0]-q.x,y,p[1]-q.z] as const;this.floor.face([P(a,-deep),P(b,-deep),P(b,-.3),P(a,-.3)],0x9dd0d6);this.floor.face([P(a,-.3),P(b,-.3),P(b,.03),P(a,.03)],0x356f8f)})}
      return
    }
    this.fill(this.floor,q,at,[0x8e5140,0x4d7a58,0x3f6d8c][pick%3]!)
    // One climbing tower with a slide, where there is room for it.
    const ring=q.rings[0]!;if(!within(q.x,q.z,ring)||edge(q.x,q.z,ring)<3)return
    const turn=pick%6;s.f={x:q.x,z:q.z,c:Math.cos(turn),s:Math.sin(turn)};const o={...q,c:s.f.c,s:s.f.s}
    for(const a of [-.7,.7])for(const b of [-.7,.7])s.box(a,0,.1,2.9,b-.05,b+.05,0x3c6d9c);s.box(0,1.3,1.5,.08,-.75,.75,0xc9a04a,true)
    for(const [a,b] of [[-.95,.95],[.95,-.95]] as const)s.face([[a,2.75,-.95],[a,2.75,.95],[0,3.5,.95],[0,3.5,-.95]],b>0?0xc4472f:0xb23d28)
    s.face([[.75,1.36,-.3],[.75,1.36,.3],[3.2,.25,.3],[3.2,.25,-.3]],0xe0b43a);for(const e of [-1,1])s.face([[.75,1.36,e*.3],[3.2,.25,e*.3],[3.2,.45,e*.34],[.75,1.6,e*.34]],0xc79a2a)
    for(let i=0;i<5;i++)s.box(-.78,.2+i*.25,.05,.05,-.4,.4,steel,true);for(const e of [-1,1])s.box(0,1.9,1.4,.06,e*.7-.03,e*.7+.03,0xc4472f,true)
    this.solid(o,0,0,1.6,1.6,1.36);this.solid(o,2,0,2.4,.7,.9)
  }
}
const deep=1.7
/** A plot as triangles, its holes left out. */
function pieces(q:Shape):Point[][]{
  const v=q.rings.map(r=>r.map(p=>new Vector2(p[0],p[1])));if(!ShapeUtils.isClockWise(v[0]!))v[0]!.reverse()
  for(const h of v.slice(1))if(ShapeUtils.isClockWise(h))h.reverse()
  const list=v.flat();return ShapeUtils.triangulateShape(v[0]!,v.slice(1)).map(t=>t.map(i=>[list[i]!.x,list[i]!.y] as Point))
}
const shown=(b:Bounds)=>shapes.filter(q=>q.g[0]!=='course'&&q.x+q.r>b.x0&&q.x-q.r<b.x1&&q.z+q.r>b.z0&&q.z-q.r<b.z1&&!inSenado(q.x,q.z)&&![[0,0],[1,0],[-1,0],[0,1],[0,-1]].some(([u,v])=>hillHeight(q.x+u!*q.r*.7,q.z+v!*q.r*.7)>.05))
/** Where the ground has to be cut open for the pools. */
export const poolHoles=(b:Bounds)=>shown(b).filter(q=>q.g[0]==='pool').flatMap(pieces)
/** Everything that reaches into these bounds and lies on the level. */
export function sportsGrounds(b:Bounds,path:Near=()=>false){
  const g=new Ground(path),root=new Group();root.name='Sports grounds';let n=0
  for(const q of shown(b)){
    n++;if(court(q.g))g.court(q);else g.plot(q)
  }
  if(!n)return
  const add=(s:Stone,m:MeshStandardMaterial,name:string,shade=false)=>{if(!s.index.length)return;const o=s.mesh(m,name);o.castShadow=shade;o.receiveShadow=true;root.add(o)}
  add(g.grass,lawn(new MeshStandardMaterial({vertexColors:true,roughness:1,side:DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})),'Sports · grass')
  add(g.hard,new MeshStandardMaterial({vertexColors:true,roughness:.86,side:DoubleSide}),'Sports · gear',true)
  add(g.floor,new MeshStandardMaterial({vertexColors:true,roughness:.9,side:DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}),'Sports · floors')
  add(g.water,new MeshStandardMaterial({color:0x58b4c4,roughness:.06,side:DoubleSide,transparent:true,opacity:.5,depthWrite:false}),'Sports · pools')
  add(g.net,new MeshStandardMaterial({vertexColors:true,roughness:.8,side:DoubleSide,transparent:true,opacity:.26,depthWrite:false}),'Sports · wire')
  return {root,obstacles:g.obstacles,count:n}
}
