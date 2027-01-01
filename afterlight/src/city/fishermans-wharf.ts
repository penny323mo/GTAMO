import {DoubleSide,Group,MeshStandardMaterial} from 'three'
import {weather} from '../render/weathering.ts'
import {layArcades} from '../world/arcade-floor.ts'
import type {Point} from '../world/types.ts'
import {cornice,oval,stand} from './church-fronts.ts'
import {Stone} from './old-landmarks.ts'
import {box,round} from './square-kit.ts'

/** What stands at Fisherman's Wharf beyond the plain walls of its houses, after open photographs of
 * 2007 to 2025: the Roman arena, the column, the sails over the street, the Dutch gables, the
 * Venetian tower and the green and gold casino. Places come from the map; heights are estimates. */
const pale=0xcfc6b0,stone=0xb3a78d,worn=0x94886f,deep=0x2a2b2a
type Solid=ReturnType<typeof box>
const finish=(s:Stone,name:string,solids:Solid[]=[],drop?:()=>void)=>{
  const group=new Group(),m=s.mesh(weather(new MeshStandardMaterial({vertexColors:true,roughness:.87}),.5),name);m.castShadow=true;group.add(m)
  // The block that takes the group in also releases its meshes.
  return {group,solids,dispose(){drop?.()}}
}
const walls=(ring:readonly Point[])=>{
  const area=ring.reduce((n,a,i)=>{const b=ring[(i+1)%ring.length]!;return n+a[0]*b[1]-b[0]*a[1]},0),p=area>0?[...ring].reverse():ring
  return p.map((a,i)=>[a,p[(i+1)%p.length]!] as const)
}

// The arena: rows of seats on an arc about the stage, under a rim of open arches.
export const arena={x:496,z:-310,r0:28,rows:15,run:1.13,y0:1.5,rise:.5,span:1.2,gap:2.6,rim:47.4}
const aisles=[-.86,-.44,.44,.86],seatTop=arena.y0+arena.rise*(arena.rows-1),rimTop=13.6,sill=seatTop+1
const round0=(r:number,a:number):Point=>[arena.x+r*Math.sin(a),arena.z+r*Math.cos(a)]
const start=(r:number)=>Math.asin(arena.gap/r)
/** The height of the seats at this distance from the middle of the stage. */
export const tier=(r:number)=>arena.y0+arena.rise*Math.max(0,Math.min(arena.rows-1,Math.floor((r-arena.r0)/arena.run)))
function steps(){
  const out:{points:Point[];y:number}[]=[]
  for(let i=0;i<arena.rows;i++){
    const r=arena.r0+i*arena.run,R=i===arena.rows-1?arena.rim:r+arena.run+.06
    for(const k of [-1,1])for(let j=0;j<3;j++){
      const at=(q:number,t:number)=>round0(q,k*(start(q)+(arena.span-start(q))*t)),p:Point[]=[];for(let n=0;n<=4;n++)p.push(at(r,(j+n/4)/3));for(let n=4;n>=0;n--)p.push(at(R,(j+n/4)/3));out.push({points:p,y:arena.y0+i*arena.rise})
    }
  }
  for(const a of aisles)for(let i=0;i<3;i++){const r=arena.r0-1.35+i*.45,c=Math.cos(a),s=Math.sin(a),p=(q:number,u:number):Point=>[arena.x+q*s+u*c,arena.z+q*c-u*s];out.push({points:[p(r,-.8),p(r,.8),p(arena.r0+.05,.8),p(arena.r0+.05,-.8)],y:.45+i*.4})}
  return out
}
export function romanArena(){
  const s=new Stone(),solids:Solid[]=[],flat=(p:readonly Point[],y:number,hex:number)=>{s.f={x:0,z:0,c:1,s:0};s.face(p.map(([x,z])=>[x,y,z] as const),hex)}
  /** An upright piece between two places, seen from the side its normal faces. */
  const up=(a:Point,b:Point,y0:number,y1:number,hex:number,Y0=y0,Y1=y1)=>{s.f={x:0,z:0,c:1,s:0};s.face([[a[0],y0,a[1]],[b[0],Y0,b[1]],[b[0],Y1,b[1]],[a[0],y1,a[1]]],hex)}
  const wall=(a:Point,b:Point,thick:number,height:number,base=0)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]);solids.push(box((a[0]+b[0])/2,(a[1]+b[1])/2,l,thick,height,-Math.atan2(b[1]-a[1],b[0]-a[0]),base))}
  for(const k of [-1,1])for(let i=0;i<arena.rows;i++){
    const r=arena.r0+i*arena.run,last=i===arena.rows-1,R=last?arena.rim:r+arena.run,y=arena.y0+i*arena.rise,low=i?y-arena.rise:0,n=14
    for(let j=0;j<n;j++){
      const a=(q:number,m:number)=>k*(start(q)+(arena.span-start(q))*m/n),p=round0(r,a(r,j)),q=round0(r,a(r,j+1)),P=round0(R,a(R,j)),Q=round0(R,a(R,j+1))
      if(k>0){up(q,p,low,y,i?worn:stone);flat([p,P,Q,q],y,i%2?0xa79d88:0x9f957f)}else{up(p,q,low,y,i?worn:stone);flat([q,Q,P,p],y,i%2?0xa79d88:0x9f957f)}
      if(!i){if(!aisles.some(t=>Math.abs(t)>Math.min(Math.abs(a(r,j)),Math.abs(a(r,j+1)))-.03&&Math.abs(t)<Math.max(Math.abs(a(r,j)),Math.abs(a(r,j+1)))+.03))wall(p,q,.3,2.1);for(const h of [.5,1])up(...(k>0?[q,p]:[p,q]) as [Point,Point],h,h+.05,worn)}
    }
    if(last)continue
    // Seats: a low back and its cushion, a hand apart, none across an aisle.
    const f=r+arena.run*.5,count=Math.floor((arena.span-start(f)-.03)*f/.62)
    for(let j=0;j<count;j++){
      const a=k*(start(f)+.02+(j+.5)*.62/f);if(aisles.some(t=>Math.abs(t-a)*f<.75))continue
      const [x,z]=round0(f,a),hex=(j*7+i*13)%29<2?0xc07a4c:(j+i)%2?0xb7a9a4:0xa99b97;s.f={x,z,c:-Math.cos(a),s:-Math.sin(a)}
      // The frame looks down to the stage.
      s.face([[-.25,y+.4,.14],[.25,y+.4,.14],[.25,y+.4,-.2],[-.25,y+.4,-.2]],hex);s.quad(-.25,y+.06,.25,y+.4,.14,0x7f7470);s.face([[-.25,y+.4,-.2],[.25,y+.4,-.2],[.25,y+.82,-.27],[-.25,y+.82,-.27]],hex);s.face([[.25,y+.4,-.24],[-.25,y+.4,-.24],[-.25,y+.82,-.29],[.25,y+.82,-.29]],0x7f7470)
    }
  }
  for(const a of aisles){const c=Math.cos(a),n=Math.sin(a);for(let i=0;i<3;i++){const r=arena.r0-1.35+i*.45;s.f={x:arena.x+r*n,z:arena.z+r*c,c:-c,s:-n};s.box(0,0,1.6,.45+i*.4,-.46,0,stone,true)}}
  // Sides of the seats, at the two ends and along the way in.
  const side=(at:(r:number)=>Point,turn:boolean)=>{for(let i=0;i<arena.rows;i++){const r=arena.r0+i*arena.run,R=i===arena.rows-1?arena.rim:r+arena.run,y=arena.y0+(i+1)*arena.rise+.45,a=at(r),b=at(R);if(turn)up(b,a,0,y,stone);else up(a,b,0,y,stone);if(turn)up(a,b,y-1,y,worn);else up(b,a,y-1,y,worn)}
    for(let j=0;j<4;j++){const a=arena.r0+(arena.rim-arena.r0)*j/4,b=arena.r0+(arena.rim-arena.r0)*(j+1)/4;wall(at(a),at(b),.3,tier((a+b)/2)+1)}}
  side(r=>round0(r,arena.span),false);side(r=>round0(r,-arena.span),true);side(r=>round0(r,start(r)),true);side(r=>round0(r,-start(r)),false)
  // The rim: solid and lined with blind arches below, open arches above the last row.
  const bays=15
  for(const k of [-1,1])for(let j=0;j<bays;j++){
    const a0=start(arena.rim)+.03,m=k*(a0+(arena.span-a0)*(j+.5)/bays),w=(arena.span-a0)/bays*arena.rim+.05,c=Math.cos(m),n=Math.sin(m),x=arena.x+arena.rim*n,z=arena.z+arena.rim*c,h=w*.33,spring=sill+1.15,thick=.9
    for(const back of [1,-1]){
      s.f={x:x+(back>0?n:-n)*thick/2,z:z+(back>0?c:-c)*thick/2,c:back*c,s:back*n}
      const y0=back>0?0:seatTop
      s.quad(-w/2,y0,w/2,sill,0,(j+(back>0?0:1))%2?stone:0xaa9e85);for(const q of [-1,1])s.quad(q<0?-w/2:h,sill,q<0?-h:w/2,rimTop,0,pale)
      for(let i=0;i<8;i++){const A=Math.PI*i/8,B=Math.PI*(i+1)/8;s.face([[h*Math.cos(B),spring+h*Math.sin(B),0],[h*Math.cos(A),spring+h*Math.sin(A),0],[h*Math.cos(A),rimTop,0],[h*Math.cos(B),rimTop,0]],pale);s.face([[h*Math.cos(A),spring+h*Math.sin(A),-thick],[h*Math.cos(B),spring+h*Math.sin(B),-thick],[h*Math.cos(B),spring+h*Math.sin(B),0],[h*Math.cos(A),spring+h*Math.sin(A),0]],worn)}
      oval(s,0,spring,h,h+.28,.05,0xbcb199,1,0,Math.PI);s.box(0,sill-.12,w,.22,0,.14,0xbcb199);s.box(0,rimTop,w,.4,-thick/2,.2,0xc4b99f,true)
      if(back>0){s.quad(-h,0,h,4.6,.03,deep);oval(s,0,4.6,0,h,.03,deep,1,0,Math.PI);oval(s,0,4.6,h,h+.3,.06,0xbcb199,1,0,Math.PI);s.box(0,6.6,w,.24,0,.2,0xbcb199);s.box(-w/2,0,.5,sill,0,.2,0xbcb199)}
    }
    s.f={x,z,c,s:n};for(const q of [-1,1])s.face(q<0?[[-h,sill,.45],[-h,sill,-.45],[-h,spring,-.45],[-h,spring,.45]]:[[h,sill,-.45],[h,sill,.45],[h,spring,.45],[h,spring,-.45]],worn);s.face([[-h,sill,.45],[h,sill,.45],[h,sill,-.45],[-h,sill,-.45]],worn)
    solids.push(box(x,z,w,thick,sill,m))
  }
  // The box over the way in, with its dark windows to the stage.
  s.f={x:arena.x,z:arena.z+45.6,c:-1,s:0};s.box(0,4.4,8.2,8.6,-2.6,1.9,0xbfb49b,true);s.box(0,13,8.8,.4,-2.9,2.2,pale,true);for(let i=0;i<4;i++)for(const [y,h] of [[10.9,1.3],[8.9,1.3]] as const)s.quad(-3.5+i*1.8,y,-1.9+i*1.8,y+h,1.94,deep);s.box(0,7.2,7.6,.25,1.9,2.2,pale)
  for(const q of [-1,1])s.box(q*3.3,0,1.3,4.4,-2.6,1.9,stone,true);solids.push(box(arena.x,arena.z+45.6,8.2,4.5,13,0,4.4))
  // On the stage: two columns that still carry their beam, a broken arch and stumps.
  const shaft=(x:number,z:number,y:number,h:number,r:number,cap=true)=>{const n=10;s.f={x,z,c:1,s:0};const ring=(r0:number,y0:number,r1:number,y1:number,hex:number)=>{for(let i=0;i<n;i++){const a=i*Math.PI*2/n,b=(i+1)*Math.PI*2/n;s.face([[r0*Math.sin(a),y0,r0*Math.cos(a)],[r0*Math.sin(b),y0,r0*Math.cos(b)],[r1*Math.sin(b),y1,r1*Math.cos(b)],[r1*Math.sin(a),y1,r1*Math.cos(a)]],hex)}}
    ring(r*1.35,y,r*1.35,y+.16,pale);ring(r*1.15,y+.16,r,y+.34,pale);ring(r,y+.34,r*.86,y+h-.6,0xd6cdb6);if(cap){ring(r*.86,y+h-.6,r*1.35,y+h-.12,0xc9bfa6);s.box(0,y+h-.12,r*3,.2,-r*1.5,r*1.5,pale,true)}else ring(r*.86,y+h-.6,0,y+h-.45,worn)}
  const sx=arena.x-9,sz=arena.z+9
  s.f={x:sx,z:sz,c:1,s:0};s.box(0,0,6.4,1.5,-1,1,0xc8bda3,true);shaft(sx-1.9,sz,1.5,6.4,.42);shaft(sx+1.9,sz,1.5,6.4,.42);s.f={x:sx,z:sz,c:1,s:0};s.box(-.1,8,5.9,.8,-.5,.5,0xcfc4aa,true);s.box(.3,8.8,4.4,.3,-.62,.62,pale,true);solids.push(box(sx,sz,6.4,2,1.5))
  s.f={x:sx-7,z:sz+1,c:.97,s:.24};s.box(0,0,3.2,1.3,-1,1,0xbfb499,true);s.box(.5,1.3,1.5,5.2,-.7,.7,0xc5baa0,true);s.face([[-.25,6.5,.7],[1.25,6.5,.7],[1.25,8.3,.7],[-1.6,8.6,.7],[-1.5,7.9,.7]],0xc5baa0);s.face([[1.25,6.5,-.7],[-.25,6.5,-.7],[-1.5,7.9,-.7],[-1.6,8.6,-.7],[1.25,8.3,-.7]],0xb6ab92);s.face([[-1.6,8.6,.7],[1.25,8.3,.7],[1.25,8.3,-.7],[-1.6,8.6,-.7]],pale);s.face([[1.25,6.5,.7],[1.25,6.5,-.7],[1.25,8.3,-.7],[1.25,8.3,.7]],0xb6ab92);solids.push(box(sx-7,sz+1,3.2,2,8,.24))
  shaft(sx+19,sz+.6,0,3.4,.44,false);shaft(sx+22,sz-1,0,2.1,.44,false);shaft(sx+25.5,sz+.4,0,6,.42);for(const [u,v] of [[19,.6],[22,-1],[25.5,.4]] as const)solids.push(...round(sx+u,sz+v,.5,2))
  // The column on its square block, a rider at the top.
  const [cx,cz]=column0;s.f={x:cx,z:cz,c:1,s:0};s.box(0,0,6.4,.5,-3.2,3.2,stone,true);s.box(0,.5,4.6,4.4,-2.3,2.3,0xd3cab4,true);s.box(0,4.9,5.3,.5,-2.65,2.65,pale,true);for(const t of [0,1,2,3]){const a=t*Math.PI/2;s.f={x:cx,z:cz,c:Math.cos(a),s:Math.sin(a)};s.quad(-1.7,1.2,1.7,4.1,2.33,0xbdb39a);s.box(0,1.05,3.8,.15,2.3,2.4,pale)}
  shaft(cx,cz,5.4,23,1.5);s.f={x:cx,z:cz,c:1,s:0};s.box(0,28.4,4.4,.3,-2.2,2.2,pale,true);for(let i=0;i<4;i++){const a=i*Math.PI/2;s.f={x:cx,z:cz,c:Math.cos(a),s:Math.sin(a)};for(let q=-3;q<=3;q++)s.box(q*.62,28.7,.16,.8,1.9,2.06,pale);s.box(0,29.5,4.2,.16,1.86,2.1,pale)}
  s.f={x:cx,z:cz,c:0,s:1};s.box(0,28.7,2,2.1,-1,1,0xd3cab4,true);const bronze=0x3c4038
  s.box(0,32.1,2.1,.9,-.36,.36,bronze,true);for(const [u,v] of [[-.8,-.24],[-.7,.24],[.75,.24]] as const)s.box(u,30.8,.2,1.4,v-.1,v+.1,bronze,true);s.box(1.15,31.6,.7,.18,-.33,-.15,bronze,true)
  s.face([[.7,32.4,.24],[1.2,32.5,.24],[1.75,33.7,.14],[1.25,34,.14]],bronze);s.face([[1.2,32.5,-.24],[.7,32.4,-.24],[1.25,34,-.14],[1.75,33.7,-.14]],bronze);s.box(1.75,33.4,.75,.4,-.14,.14,bronze,true);s.box(-.05,32.9,.5,1.2,-.3,.3,bronze,true);s.box(0,34.1,.36,.42,-.17,.17,bronze,true);s.box(.3,33.7,.9,.18,.3,.46,bronze,true);s.box(-1.2,32,.16,1,-.1,.1,bronze,true)
  solids.push(box(cx,cz,4.8,4.8,5.4),...round(cx,cz,1.5,28))
  const lift=steps().map(q=>layArcades([q.points],true,q.y))
  return finish(s,'Fisherman’s Wharf · arena',solids,()=>{for(const f of lift)f()})
}
export const column0:Point=[436,-268]

/** White sails on steel arches over the street between the two rows of houses. */
export const sails={x:505.5,half:14,z0:-221,z1:34,bays:17,eave:17.3}
export function boulevardSails(clear:(x:number,z:number)=>boolean){
  const cloth=new Stone(),s=new Stone(),solids:Solid[]=[],long=(sails.z1-sails.z0)/sails.bays
  const at=(j:number,t:number,u:number)=>{const k=Math.sin(Math.PI*t),w=sails.half-1.5*k;return [sails.x+u*w,sails.eave+(1-u*u)*(2.1+3.4*Math.sqrt(k)),sails.z0+(j+t)*long] as const}
  cloth.f=s.f={x:0,z:0,c:1,s:0}
  for(let j=0;j<sails.bays;j++)for(let i=0;i<7;i++)for(let k=0;k<8;k++){const a=-1+k/4,b=a+.25;cloth.face([at(j,i/7,a),at(j,(i+1)/7,a),at(j,(i+1)/7,b),at(j,i/7,b)],k%2?0xf1efe9:0xe9e7e0)}
  for(let j=0;j<=sails.bays;j++){
    const z=sails.z0+j*long;s.f={x:sails.x,z,c:1,s:0}
    for(let k=0;k<10;k++){const a=-1+k/5,b=a+.2,y=(u:number)=>sails.eave-.12+(1-u*u)*2.1,w=sails.half;for(const v of [.1,-.1])s.face(v>0?[[a*w,y(a)-.22,v],[b*w,y(b)-.22,v],[b*w,y(b),v],[a*w,y(a),v]]:[[b*w,y(b)-.22,v],[a*w,y(a)-.22,v],[a*w,y(a),v],[b*w,y(b),v]],0xd5d8d8);s.face([[a*w,y(a)-.22,-.1],[b*w,y(b)-.22,-.1],[b*w,y(b)-.22,.1],[a*w,y(a)-.22,.1]],0xbfc3c4)}
    // A mast at either side wherever no house is in its way, with two arms up to the arch.
    for(const u of [-7.2,4.4]){if(!clear(sails.x+u,z))continue
      s.f={x:sails.x+u,z,c:1,s:0};s.box(0,0,.26,13.4,-.13,.13,0xc9cdcd,true);s.box(0,0,.7,.5,-.35,.35,0x8d9192,true);for(const q of [-3.4,3.4]){const e=(u+q)/sails.half,y=sails.eave-.3+(1-e*e)*2.1;for(const v of [.08,-.08]){const p=[[-.12,13.2,v],[.12,13.2,v],[q+.1,y,v],[q-.1,y,v]] as const;s.face(v>0===q>0?p:[...p].reverse(),0xc9cdcd);s.face(v>0===q>0?[...p].reverse():p,0xc9cdcd)}}solids.push(box(sails.x+u,z,.5,.5,13))}
  }
  const out=finish(s,'Fisherman’s Wharf · masts',solids),sheet=cloth.mesh(new MeshStandardMaterial({vertexColors:true,roughness:.8,side:DoubleSide,emissive:0xfff4e0,emissiveIntensity:.42}),'Fisherman’s Wharf · sails')
  out.group.add(sheet);return out
}

// The outlines that carry extra work, as the map has them.
const amsterdam:readonly Point[]=[[511.4,-80.6],[517.5,-80.8],[516.7,-111.4],[530.6,-111.7],[530.6,-110.8],[536.2,-110.9],[536.8,-85.4],[530.8,-85.3],[530.9,-81.4],[531.6,-81.5],[532,-67.5],[511.8,-67.1]]
const bricks=[0x703a2b,0x94764f,0x57342a,0xab9c7e,0x84503a,0x4c403a,0x955a3c] as const
export const gableEave=13.2
/** A row of canal houses, each of its own brick, width and gable. */
function canalHouses(s:Stone,a:Point,b:Point,seed:number){
  const l=stand(s,a,b);if(l<4)return
  const n=Math.max(1,Math.round(l/5.3)),w=l/n,frame=0xe9e6da,pane=0x28333a
  for(let i=0;i<n;i++){
    const u=-l/2+(i+.5)*w,hex=bricks[(i*3+seed)%bricks.length]!,h=w/2-.04,kind=(i+seed)%3,top=3.9+(i*5+seed)%3*.45,y=gableEave
    s.box(u,0,w-.06,y,0,.14,hex);s.box(u,0,w-.06,.7,.14,.2,0x7d776b);s.box(u,3.55,w-.1,.22,.14,.3,frame)
    // Shop or door below, three rows of sash windows above, smaller as they rise.
    s.quad(u-w*.38,.7,u+w*.14,3.2,.17,pane);for(const q of [-.38,-.12,.14])s.box(u+w*q,.7,.1,2.5,.14,.24,frame);s.box(u-w*.12,3.1,w*.56,.14,.14,.26,frame);s.quad(u+w*.2,.1,u+w*.4,3,.17,[0x1f4a3a,0x6b2a26,0x23364e][(i+seed)%3]!);s.box(u+w*.3,3,w*.24,.14,.14,.26,frame)
    for(const [r,[yy,hh]] of ([[4.35,2.1],[7.45,1.95],[10.4,1.7]] as const).entries())for(const q of [-.29,0,.29]){const c=u+q*w,o=w*.1;s.quad(c-o,yy,c+o,yy+hh,.16,pane);for(const e of [-1,1])s.box(c+e*o,yy-.06,.09,hh+.12,.14,.22,frame);for(const e of [0,.5,1])s.quad(c-o,yy+hh*e-.04,c+o,yy+hh*e+.04,.19,frame);s.box(c,yy+hh,w*.25,.2,.14,.24,r?frame:0xb9ad95)}
    // Stepped, bell-shaped or spouted.
    const edge:[number,number][]=kind===0?[[h,0],[h,top*.3],[h*.68,top*.3],[h*.68,top*.6],[h*.37,top*.6],[h*.37,top*.88],[h*.16,top*.88],[h*.16,top*1.06]]:kind===1?[[h,0],[h*.97,top*.12],[h*.72,top*.3],[h*.55,top*.52],[h*.46,top*.78],[h*.34,top*.9],[h*.18,top],[0,top*1.05]]:[[h,0],[h,top*.1],[h*.22,top*.86],[h*.22,top*1.04]]
    for(let k=0;k+1<edge.length;k++){const [e0,y0]=edge[k]!,[e1,y1]=edge[k+1]!;if(y1>y0){s.face([[u-e0,y+y0,.14],[u+e0,y+y0,.14],[u+e1,y+y1,.14],[u-e1,y+y1,.14]],hex);s.face([[u+e0,y+y0,-.3],[u-e0,y+y0,-.3],[u-e1,y+y1,-.3],[u+e1,y+y1,-.3]],hex)}
      for(const q of [-1,1]){const p=[[u+q*e0,y+y0,.24],[u+q*e1,y+y1,.24],[u+q*e1,y+y1,-.34],[u+q*e0,y+y0,-.34]] as const;s.face(q<0?p:[...p].reverse(),frame);const m=.13,t=[[u+q*e0,y+y0,.24],[u+q*e1,y+y1,.24],[u+q*Math.max(0,e1-m),y+y1-(y1===y0?m:0),.24],[u+q*Math.max(0,e0-m),y+y0-(y1===y0?m:0),.24]] as const;s.face(q>0?t:[...t].reverse(),frame)}}
    const e=edge.at(-1)!;if(e[0]>0)s.box(u,y+e[1],e[0]*2+.2,.16,-.34,.28,frame,true)
    s.quad(u-.38,y+.55,u+.38,y+1.75,.17,pane);for(const q of [-1,1])s.box(u+q*.42,y+.5,.09,1.3,.14,.22,frame);s.box(u,y+1.75,.95,.14,.14,.24,frame);s.box(u,y+top*.72,.14,.16,.14,.75,0x4b3b2d,true)
    // The roof behind runs back from the gable.
    const d=5.6,ry=top*.84;s.face([[u-h,y,-.3],[u,y+ry,-.3],[u,y+ry,-d],[u-h,y,-d]].reverse() as [number,number,number][],0x6d4536);s.face([[u+h,y,-.3],[u,y+ry,-.3],[u,y+ry,-d],[u+h,y,-d]],0x764b3a);s.face([[u+h,y,-d],[u-h,y,-d],[u,y+ry,-d]],hex)
  }
}
export function dutchRow(){const s=new Stone();walls(amsterdam).forEach(([a,b],i)=>canalHouses(s,a,b,i));return finish(s,'Fisherman’s Wharf · Dutch houses')}

const babylon:readonly Point[]=[[473.5,46.5],[486.2,46.6],[492.1,46.6],[492.0,66.4],[474.4,66.2],[475.3,87.8],[476.9,87.8],[485.7,89.5],[490.9,93.6],[492.2,98.2],[491.2,106.7],[499.4,107.0],[499.1,133.7],[494.8,133.6],[494.2,153.3],[485.8,153.8],[485.1,134.6],[480.7,137.9],[480.0,147.5],[456.9,144.5],[446.4,140.4],[440.5,134.4],[436.0,130.0],[434.2,116.0],[439.6,102.3],[449.9,94.2],[461.6,89.4],[462.5,97.3],[468.3,98.0],[468.0,88.1],[470.3,88.0],[468.5,45.1],[473.4,44.9]]
const harbour:readonly Point[]=[[372.7,44.7],[421.8,45.6],[421.9,41.4],[425.8,41.5],[426.4,1.8],[426.8,-27.2],[421.2,-27.4],[421.2,-30.4],[400.2,-30.8],[400.5,-54.7],[396.7,-54.8],[397.1,-76.8],[382.3,-77.0],[381.6,-26.6],[373.8,-26.8]]
/** Green glass with gold chevrons between brown piers that end in shells. */
export function babylonFront(ring:readonly Point[]=babylon){
  const s=new Stone(),green=0x0d6a4c,dark=0x0f2019,gold=0xb08a30,brown=0x33221b,ridge=0x442f26,top=22
  for(const [a,b] of walls(ring)){const l=stand(s,a,b);if(l<2.2)continue
    const n=Math.max(1,Math.round(l/4.4)),w=l/n
    for(let i=0;i<n;i++){const u=-l/2+(i+.5)*w,h=w/2-.5
      s.quad(u-h,.3,u+h,4.3,.06,dark);for(const q of [-.5,0,.5])s.box(u+q*h*2*.98,.3,.1,4,.04,.14,gold);s.box(u,4.3,w,.7,0,.35,ridge)
      for(let r=0;r<3;r++){const y=5.2+r*5.6,H=4.9,c=(d:number,lift:number)=>[u+d*h,y+lift*H] as const,tri=(p:readonly (readonly [number,number])[],v:number,hex:number)=>s.face(p.map(([x,Y])=>[x,Y,v] as const),hex)
        s.quad(u-h,y,u+h,y+H,.05,green)
        // Three nested chevrons, gold and dark by turns.
        for(const [out,apex,v,hex] of [[1,.96,.07,gold],[.86,.84,.08,dark],[.66,.66,.09,gold],[.54,.54,.1,green]] as const)tri([c(-out,0),c(out,0),c(.08*out,apex),c(-.08*out,apex)],v,hex)
        s.quad(u-.05,y,u+.05,y+H,.12,gold);s.box(u,y+H,w,.7,0,.3,ridge);s.box(u,y+H+.5,w,.14,0,.42,0x5c4133)
      }
    }
    for(let i=0;i<=n;i++){const u=-l/2+i*w;s.box(u,0,1,top,0,.55,brown);s.box(u,0,1.3,1.2,0,.75,ridge);for(const y of [4.4,10.2,15.8])s.box(u,y,1.2,.8,0,.72,ridge)
      for(let k=0;k<5;k++){const p=(t:number)=>{const A=Math.PI*(.12+.76*t);return [u+Math.cos(A)*.95,top+.1+Math.sin(A)*1.5,.5] as const};s.face([[u,top-.3,.62],p(k/5),p((k+1)/5)],k%2?ridge:0x543a2e);s.face([[u,top-.3,-.1],[p((k+1)/5)[0],p((k+1)/5)[1],-.1],[p(k/5)[0],p(k/5)[1],-.1]],brown)}}
    s.box(0,top-.6,l,.6,0,.4,ridge)
  }
  return finish(s,'Fisherman’s Wharf · Babylon')
}

/** The hotel by the avenue: stacks of bay windows, painted panels and a gable over every other stack. */
export function harbourFronts(){
  const s=new Stone(),hues=[0xd9c48e,0xb9bccb,0x9a6a58,0xe2ddcc] as const,pane=0x26303a,top=46.6
  walls(harbour).forEach(([a,b],e)=>{const l=stand(s,a,b);if(l<12)return
    const n=Math.max(1,Math.round(l/15)),w=l/n
    for(let i=0;i<n;i++){const u=-l/2+(i+.5)*w,hex=hues[(i+e)%4]!,lip=0xe9e5da,h=1.75
      for(let r=0;r<8;r++){const y=14.3+r*3.6
        // Three sides of glass over a painted breast.
        for(const [p,q] of [[[-h,0],[-h*.55,.95]],[[-h*.55,.95],[h*.55,.95]],[[h*.55,.95],[h,0]]] as const){
          const on=(t:number,Y:number,out=0)=>[u+p[0]+(q[0]-p[0])*t,Y,p[1]+(q[1]-p[1])*t+out] as const
          s.face([on(0,y),on(1,y),on(1,y+1),on(0,y+1)],r%2?hex:0x8c6a50);s.face([on(0,y+1),on(1,y+1),on(1,y+3.25),on(0,y+3.25)],pane);s.face([on(0,y+3.25),on(1,y+3.25),on(1,y+3.6),on(0,y+3.6)],lip)
          for(const k of [0,.5,.95])s.face([on(k,y+1,.03),on(k+.05,y+1,.03),on(k+.05,y+3.25,.03),on(k,y+3.25,.03)],lip);s.face([on(0,y+2.5,.03),on(1,y+2.5,.03),on(1,y+2.58,.03),on(0,y+2.58,.03)],lip)}
      }
      s.face([[u-h,14.3,0],[u+h,14.3,0],[u+h*.55,14.3,.95],[u-h*.55,14.3,.95]],lip);s.face([[u-h,14.3,0],[u,12.6,0],[u+h*.55,14.3,.95],[u-h*.55,14.3,.95]].reverse() as [number,number,number][],hex);s.face([[u-h,43.1,0],[u-h*.55,43.1,.95],[u+h*.55,43.1,.95],[u+h,43.1,0]],0x55806f)
      for(const [q,o] of [[-h-.5,-1],[h+.5,1]] as const)for(let k=0;k<4;k++)s.quad(u+q-.28,16+k*7.2,u+q+.28,19+k*7.2,.05,o>0===(k%2>0)?0x9c7a58:hex)
      if((i+e)%2===0){for(let k=0;k<10;k++){const A=Math.PI*k/10,B=Math.PI*(k+1)/10,R=3.6,p=(v:number,m:number)=>[u+R*Math.cos(v)*m,top+R*.8*Math.sin(v)*m,0] as const,z=(q:readonly number[],v:number)=>[q[0]!,q[1]!,v] as const;s.face([[u,top,.12],z(p(A,1),.12),z(p(B,1),.12)],hex);s.face([[u,top,-.4],z(p(B,1),-.4),z(p(A,1),-.4)],hex);s.face([z(p(A,1),.3),z(p(A,1),-.45),z(p(B,1),-.45),z(p(B,1),.3)],lip);s.face([z(p(A,.9),.3),z(p(A,1),.3),z(p(B,1),.3),z(p(B,.9),.3)],lip)}oval(s,u,top+1.2,0,.7,.16,pane);oval(s,u,top+1.2,.7,.95,.2,lip)}
      else for(let k=-2;k<=2;k++)s.box(u+k*1.1,top,.3,1.4,-.3,.2,0x55806f,true)
    }
    cornice(s,l,11.2,0xe3dfd2)
  })
  return finish(s,'Fisherman’s Wharf · hotel')
}

/** The white tower at the water's end of the palace, two storeys of arches above its roof. */
export function venetianTower(){
  const s=new Stone(),x=525.9,z=-208.3,half=4.6,white=0xdfe0da,trim=0xf0f0ea
  for(let t=0;t<4;t++){const a=t*Math.PI/2;s.f={x:x+Math.sin(a)*half,z:z+Math.cos(a)*half,c:Math.cos(a),s:Math.sin(a)}
    for(const [y,h] of [[17,4.6],[21.6,4.9]] as const){
      s.quad(-half,y,half,y+h,0,white);for(const u of [-2.3,0,2.3]){s.quad(u-.72,y+.9,u+.72,y+2.9,.03,deep);oval(s,u,y+2.9,0,.72,.03,deep,1.15,0,Math.PI);oval(s,u,y+2.9,.72,.96,.1,trim,1.15,0,Math.PI);for(const q of [-1,1])s.box(u+q*.84,y+.9,.2,2,0,.16,trim);s.box(u,y+.3,1.5,.5,0,.24,trim)}
      for(const q of [-1,1])s.box(q*(half-.35),y,.7,h,0,.18,trim);cornice(s,half*2,y+h-.75,trim)
    }
    for(let q=-7;q<=7;q++)s.box(q*.58,26.5,.2,.75,-.2,.02,trim,true);s.box(0,27.25,half*2+.2,.2,-.3,.12,trim,true);for(const q of [-1,1])s.box(q*(half-.25),26.5,.6,1.3,-.5,.1,trim,true)
  }
  s.f={x,z,c:1,s:0};s.face([[-half,26.5,half],[half,26.5,half],[half,26.5,-half],[-half,26.5,-half]],0xa39f95)
  return finish(s,'Fisherman’s Wharf · tower')
}
