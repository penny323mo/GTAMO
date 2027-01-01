import {BufferAttribute,BufferGeometry,Color,DoubleSide,Group,Mesh,MeshBasicMaterial,MeshStandardMaterial} from 'three'
import {distance,mix,type Point,type Road} from '../world/types.ts'
import {cutting,roofed,trenches,type Trench} from '../world/cuts.ts'
import type {Elevations} from '../world/street.ts'
import type {Obstacle} from '../sim/physics.ts'

/** Room above the carriageway, and how far the walls stand back from it. */
const headroom=4.7,thick=.3,kerb=.78
const tile=0xcfd2cb,band=0x3f6f78,skirt=0x77786f,raw=0xa39f94,cap=0xc6c2b7,ceiling=0x6d6c66,steel=0x9ba5aa
class Skin{
  readonly at:number[]=[];readonly tint:number[]=[];readonly index:number[]=[]
  private readonly c=new Color()
  quad(p:number[][],ink:number,gain=1){
    const n=this.at.length/3;this.c.setHex(ink).multiplyScalar(gain)
    for(const q of p){this.at.push(q[0]!,q[1]!,q[2]!);this.tint.push(this.c.r,this.c.g,this.c.b)}
    this.index.push(n,n+1,n+2,n,n+2,n+3)
  }
  geometry(){
    const g=new BufferGeometry()
    g.setAttribute('position',new BufferAttribute(new Float32Array(this.at),3));g.setAttribute('color',new BufferAttribute(new Float32Array(this.tint),3))
    g.setIndex(this.index);g.computeVertexNormals();return g
  }
}
/** Underside of the roof over a road at this level. */
const roof=(y:number)=>Math.min(y+headroom,-.3)

/** Cuttings with retaining walls and railings, portals, and lined tubes with
 * lamps: whatever a road needs that runs below the ground. */
export function createTunnels(roads:readonly Road[],alt:Elevations){
  const all=trenches(roads,alt)
  if(!all.length)return
  const skin=new Skin(),glow=new Skin(),obstacles:Obstacle[]=[]
  const box=(a:readonly number[],b:readonly number[],base:number,top:number,width:number,more:Partial<Obstacle>={})=>{
    const dx=b[0]!-a[0]!,dz=b[1]!-a[1]!,len=Math.hypot(dx,dz)
    if(len>.05)obstacles.push({x:(a[0]!+b[0]!)/2,z:(a[1]!+b[1]!)/2,yaw:Math.atan2(dx,dz),width,depth:len+.06,base,height:top-base,...more})
  }
  /** Another road down here at the same height: two tubes that join have no wall between them. */
  const shared=(own:Trench,x:number,z:number,y:number)=>all.some(t=>{
    if(t.road===own.road)return false
    const dx=t.b[0]-t.a[0],dz=t.b[1]-t.a[1],l2=dx*dx+dz*dz,k=((x-t.a[0])*dx+(z-t.a[1])*dz)/l2
    return k>-.02&&k<1.02&&Math.abs(mix(t.y0,t.y1,k)-y)<1.3&&Math.hypot(x-t.a[0]-dx*k,z-t.a[1]-dz*k)<t.road.width/2+.1
  })
  const ends=new Map<string,Trench[]>(),key=(p:Point)=>p[0].toFixed(1)+','+p[1].toFixed(1)
  for(const t of all)for(const p of [t.a,t.b]){const l=ends.get(key(p));if(l)l.push(t);else ends.set(key(p),[t])}
  for(const t of all){
    const half=t.road.width/2,len=distance(t.a,t.b),n=Math.max(1,Math.ceil(len/2))
    const edge=(k:number,side:number,out=0):[number,number]=>{const w=side*(half+out);return [mix(t.a[0]+t.sa[0]*w,t.b[0]+t.sb[0]*w,k),mix(t.a[1]+t.sa[1]*w,t.b[1]+t.sb[1]*w,k)]}
    const level=(k:number)=>mix(t.y0,t.y1,k)
    for(const side of [-1,1]){
      let from=-1
      const wall=(p:number,q:number)=>{
        const at=(k:number,out:number,h:number)=>{const [x,z]=edge(k,side,out);return [x,h,z]}
        const face=(h0:(y:number)=>number,h1:(y:number)=>number,ink:number,gain=1,out=0)=>skin.quad([at(p,out,h0(level(p))),at(q,out,h0(level(q))),at(q,out,h1(level(q))),at(p,out,h1(level(p)))],ink,gain)
        const low=Math.min(level(p),level(q)),top=(y:number)=>t.open?0:roof(y)
        face(y=>y-.1,y=>Math.min(y+.42,top(y)),skirt)
        if(t.open){
          face(y=>Math.min(y+.42,0),()=>kerb,raw)
          // Coping, and the outer face that stands on the pavement.
          skin.quad([at(p,0,kerb),at(q,0,kerb),at(q,thick,kerb),at(p,thick,kerb)],cap)
          face(()=>kerb,()=>-.1,raw,.94,thick)
          for(const [h0,h1] of [[.95,1.02]] as const)for(const o of [.1,.2])skin.quad([at(p,o,h0),at(q,o,h0),at(q,o,h1),at(p,o,h1)],steel,.85)
          skin.quad([at(p,.1,1.02),at(q,.1,1.02),at(q,.2,1.02),at(p,.2,1.02)],steel)
          const posts=Math.max(1,Math.round(len*(q-p)/2.6))
          for(let i=0;i<posts;i++){const k=mix(p,q,(i+.5)/posts),w=.03/len;for(const o of [.11,.19])skin.quad([at(k-w,o,kerb),at(k+w,o,kerb),at(k+w,o,.96),at(k-w,o,.96)],steel,.75)}
          box(edge(p,side,thick/2),edge(q,side,thick/2),low-.3,-.04,thick)
          box(edge(p,side,thick/2),edge(q,side,thick/2),-.04,1.02,thick,{rail:true,vault:true})
        }else{
          face(y=>y+.42,y=>y+2.3,tile);face(y=>y+2.3,y=>Math.min(y+2.55,top(y)),band);face(y=>Math.min(y+2.55,top(y)),top,tile,.8)
          box(edge(p,side,thick/2),edge(q,side,thick/2),low-.3,Math.max(top(level(p)),top(level(q)))+.1,thick)
        }
      }
      const close=(k:number)=>{
        if(from>=0){const pieces=Math.max(1,Math.ceil(Math.abs(level(from/n)-level(k/n))/.5),Math.ceil((k-from)*len/n/12));for(let i=0;i<pieces;i++)wall(mix(from/n,k/n,i/pieces),mix(from/n,k/n,(i+1)/pieces))}
        from=-1
      }
      for(let k=0;k<n;k++){
        const m=(k+.5)/n,[x,z]=edge(m,side,.12)
        if(shared(t,x,z,level(m)))close(k);else if(from<0)from=k
      }
      close(n)
    }
    if(!t.open){
      const q=(k:number,side:number,h:number)=>{const [x,z]=edge(k,side,thick);return [x,h,z]}
      skin.quad([q(0,-1,roof(t.y0)),q(1,-1,roof(t.y1)),q(1,1,roof(t.y1)),q(0,1,roof(t.y0))],ceiling)
      const pieces=Math.max(1,Math.ceil(len/8))
      for(let i=0;i<pieces;i++){
        const a=edge(i/pieces,0),b=edge((i+1)/pieces,0),h=Math.min(roof(level(i/pieces)),roof(level((i+1)/pieces)))
        box([t.a[0]+(t.b[0]-t.a[0])*i/pieces,t.a[1]+(t.b[1]-t.a[1])*i/pieces],[t.a[0]+(t.b[0]-t.a[0])*(i+1)/pieces,t.a[1]+(t.b[1]-t.a[1])*(i+1)/pieces],h,h+.25,t.road.width+.5)
        void a;void b
      }
      // A row of lamps along either side of the ceiling.
      const lamps=Math.max(1,Math.round(len/7))
      for(let i=0;i<lamps;i++)for(const side of [-1,1]){
        const k=(i+.5)/lamps,w=.9/len,o=-half*.42,y=(k:number)=>roof(level(k))-.06,p=(k:number,d:number)=>{const [x,z]=edge(k,side,o+d);return [x,y(k),z]}
        glow.quad([p(Math.max(0,k-w),-.11),p(Math.min(1,k+w),-.11),p(Math.min(1,k+w),.11),p(Math.max(0,k-w),.11)],0xfff0cf)
      }
    }
    // The mouth: a beam over the opening, or an end wall where the ground closes again.
    for(const [p,k,y,s] of [[t.a,0,t.y0,t.sa],[t.b,1,t.y1,t.sb]] as const){
      if(t.open||!(ends.get(key(p))??[]).some(o=>o!==t&&o.open))continue
      const L=edge(k,-1,thick),R=edge(k,1,thick),d=k?1:-1,u=(t.b[0]-t.a[0])/len*d,v=(t.b[1]-t.a[1])/len*d
      const out=(q:readonly number[],h:number,f:number)=>[q[0]!+u*f,h,q[1]!+v*f]
      const under=roof(y)
      skin.quad([out(L,under,.02),out(R,under,.02),out(R,kerb,.02),out(L,kerb,.02)],cap,.95)
      skin.quad([out(L,kerb,.02),out(R,kerb,.02),out(R,kerb,-thick),out(L,kerb,-thick)],cap);skin.quad([out(L,kerb,-thick),out(R,kerb,-thick),out(R,-.1,-thick),out(L,-.1,-thick)],raw,.94)
      skin.quad([out(L,under,.02),out(R,under,.02),out(R,under,-thick),out(L,under,-thick)],cap,.8)
      box([L[0]-u*thick/2,L[1]-v*thick/2],[R[0]-u*thick/2,R[1]-v*thick/2],-.04,kerb+.2,thick,{rail:true,vault:true})
      void s
    }
  }
  const root=new Group();root.name='Tunnels'
  const body=new Mesh(skin.geometry(),new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.72,metalness:.02}))
  body.name='Tunnels · walls';body.castShadow=body.receiveShadow=true;root.add(body)
  if(glow.index.length){const lit=new Mesh(glow.geometry(),new MeshBasicMaterial({vertexColors:true,side:DoubleSide}));lit.name='Tunnels · lamps';root.add(lit)}
  const open=all.filter(t=>t.open)
  return {root,obstacles,open,/** Whether the ground is open here, or nearly so. */over:(x:number,z:number,room=1)=>!!cutting(open,x,z,room),roofed}
}
