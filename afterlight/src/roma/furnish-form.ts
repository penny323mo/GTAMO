import {Box3,BufferAttribute,BufferGeometry,Color,ColorManagement,Float32BufferAttribute,LinearSRGBColorSpace,Sphere,SRGBColorSpace} from 'three'

export type V=[number,number,number]
export const tau=2*Math.PI
export const add=(a:V,b:V):V=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
export const sub=(a:V,b:V):V=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
export const mul=(v:V,s:number):V=>[v[0]*s,v[1]*s,v[2]*s]
export const cross=(a:V,b:V):V=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
export const unit=(a:V):V=>mul(a,1/(Math.hypot(...a)||1))
export const reach=(a:V,r:number,theta:number,y:number):V=>[a[0]+Math.cos(theta)*r,a[1]+y,a[2]+Math.sin(theta)*r]
export function random(seed:number){
  let value=seed>>>0
  return ()=>{value=(Math.imul(value,1664525)+1013904223)>>>0;return value/4294967296}
}

const color=new Color()
const srgb=ColorManagement.spaces[SRGBColorSpace],linear=ColorManagement.spaces[LinearSRGBColorSpace]
let paint:number|undefined
/** Indexed solid surfaces. Curved tubes, folded leaves and moulded sections share one buffer. */
export class Form{
  private xyz:number[]=[]
  private rgb:number[]=[]
  private idx:number[]=[]
  get empty(){return this.idx.length===0}
  vertex(p:V,hex:number,gain=1){
    this.xyz.push(p[0],p[1],p[2])
    // Most adjacent vertices share one paint. Only reuse the default
    // conversion, so a change to the working space cannot tint later props.
    const standard=ColorManagement.enabled&&ColorManagement.workingColorSpace===LinearSRGBColorSpace&&
      ColorManagement.spaces[SRGBColorSpace]===srgb&&ColorManagement.spaces[LinearSRGBColorSpace]===linear
    if(hex!==paint||!standard){
      color.setHex(hex)
      paint=standard?hex:undefined
    }
    this.rgb.push(color.r*gain,color.g*gain,color.b*gain)
    return this.xyz.length/3-1
  }
  /** Bake the fixed hardware and lamp covers once, keeping their hand-painted colours. */
  place(geometry:BufferGeometry,matrix:import('three').Matrix4,tint:Color){
    const p=geometry.getAttribute('position'),c=geometry.getAttribute('color'),m=matrix.elements
    const offset=this.xyz.length/3
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      this.xyz.push(x*m[0]+y*m[4]+z*m[8]+m[12],x*m[1]+y*m[5]+z*m[9]+m[13],x*m[2]+y*m[6]+z*m[10]+m[14])
      this.rgb.push(c.getX(i)*tint.r,c.getY(i)*tint.g,c.getZ(i)*tint.b)
    }
    for(const i of geometry.index!.array)this.idx.push(i+offset)
  }
  tri(a:number,b:number,c:number){this.idx.push(a,b,c)}
  quad(a:V,b:V,c:V,d:V,hex:number,gain=1){
    const i=this.vertex(a,hex,gain)
    this.vertex(b,hex,gain);this.vertex(c,hex,gain);this.vertex(d,hex,gain)
    this.idx.push(i,i+1,i+2,i,i+2,i+3)
  }
  /** Tapered rectangular profile, centred at x,z with different top and bottom widths. */
  block(x:number,y:number,z:number,width:number,height:number,depth:number,hex:number,topWidth=width,topDepth=depth){
    const ring=(h:number,w:number,d:number):V[]=>[[x-w/2,h,z-d/2],[x-w/2,h,z+d/2],[x+w/2,h,z+d/2],[x+w/2,h,z-d/2]]
    const a=ring(y-height/2,width,depth),b=ring(y+height/2,topWidth,topDepth)
    for(let i=0;i<4;i++){const j=(i+1)%4;this.quad(a[i],a[j],b[j],b[i],hex)}
    this.quad(a[3],a[2],a[1],a[0],hex,.67);this.quad(b[0],b[1],b[2],b[3],hex,1.04)
  }
  /** A bevelled casting. Each cross-section is [height, width, depth, corner radius]. */
  casting(x:number,z:number,sections:[number,number,number,number][],hex:number){
    let lower:V[]=[]
    for(let k=0;k<sections.length;k++){
      const [y,w,d,r]=sections[k],ring:V[]=[]
      for(let corner=0;corner<4;corner++){
        const cx=x+(w*.5-r)*(corner===1||corner===2?-1:1)
        const cz=z+(d*.5-r)*(corner>1?-1:1)
        for(let i=0;i<=2;i++){
          const t=(corner+.5*i)*tau/4
          ring.push([cx+r*Math.cos(t),y,cz+r*Math.sin(t)])
        }
      }
      if(k)for(let i=0;i<ring.length;i++){
        const j=(i+1)%ring.length
        this.quad(lower[i],ring[i],ring[j],lower[j],hex,k===1?.85:1)
      }
      if(k===0||k===sections.length-1){
        const center=this.vertex([x,y,z],hex,k?1.04:.72)
        const v=ring.map(p=>this.vertex(p,hex,k?1.04:.72))
        for(let i=0;i<ring.length;i++){
          const j=(i+1)%ring.length
          if(k)this.tri(center,v[j],v[i])
          else this.tri(center,v[i],v[j])
        }
      }
      lower=ring
    }
  }
  /** Both ends have nonzero diameters. Optional eccentric bark is fixed in local coordinates. */
  pipe(a:V,b:V,r0:number,r1:number,hex:number,steps=8,capped=true,rough=0){
    const axis=unit(sub(b,a)),u=unit(cross(Math.abs(axis[1])>.92?[1,0,0]:[0,1,0],axis)),v=cross(axis,u)
    const aRing:number[]=[],bRing:number[]=[]
    const pRing:V[]=[],qRing:V[]=[]
    for(let i=0;i<steps;i++){
      const t=i*tau/steps,jitter=1+rough*(.54*Math.cos(t*3.1)+.34*Math.sin(t*5))
      const dir=add(mul(u,Math.cos(t)*jitter),mul(v,Math.sin(t)*jitter))
      const p=add(a,mul(dir,r0)),q=add(b,mul(dir,r1))
      const shade=1+rough*(Math.sin(t*4+.2)*.9+Math.sin(t*2)*.65)
      aRing.push(this.vertex(p,hex,shade*.942));bRing.push(this.vertex(q,hex,shade))
      if(capped){pRing.push(p);qRing.push(q)}
    }
    for(let i=0;i<steps;i++){
      const j=(i+1)%steps
      this.idx.push(aRing[i],aRing[j],bRing[j],aRing[i],bRing[j],bRing[i])
    }
    if(capped){
      const lo=this.vertex(a,hex,.77),hi=this.vertex(b,hex,1.04)
      const lower=pRing.map(p=>this.vertex(p,hex,.77)),upper=qRing.map(p=>this.vertex(p,hex,1.04))
      for(let i=0;i<steps;i++){
        const j=(i+1)%steps
        this.idx.push(lo,lower[j],lower[i],hi,upper[i],upper[j])
      }
    }
  }
  line(points:V[],r:number,hex:number,steps=6){
    for(let i=1;i<points.length;i++)this.pipe(points[i-1],points[i],r,r,hex,steps,false)
  }
  column(x:number,z:number,profile:[number,number][],hex:number,steps=10){
    for(let i=1;i<profile.length;i++){
      const [a,ra]=profile[i-1],[b,rb]=profile[i]
      this.pipe([x,a,z],[x,b,z],ra,rb,hex,steps,false)
    }
    for(const i of [0,profile.length-1]){
      const [h,r]=profile[i],center=this.vertex([x,h,z],hex),ring=[]
      for(let j=0;j<steps;j++)ring.push(this.vertex([x+r*Math.cos(tau*j/steps),h,z+r*Math.sin(tau*j/steps)],hex))
      for(let j=0;j<steps;j++){
        const a=ring[j],b=ring[(j+1)%steps]
        if(i===0)this.tri(center,a,b)
        else this.tri(center,b,a)
      }
    }
  }
  geometry(){
    const g=new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(this.xyz,3))
    g.setAttribute('color',new Float32BufferAttribute(this.rgb,3))
    g.setIndex(this.idx)
    finish(g)
    return g
  }
}

// Form always emits packed XYZ triples and an index. Keep the native
// attribute layout, triangle order and Float32 rounding after every face.
function finish(g:BufferGeometry){
  const p=g.attributes.position.array,index=g.index!.array
  const n=new Float32Array(p.length)
  for(let i=0;i<index.length;i+=3){
    const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3
    const u=p[c]-p[b],v=p[c+1]-p[b+1],w=p[c+2]-p[b+2]
    const r=p[a]-p[b],s=p[a+1]-p[b+1],t=p[a+2]-p[b+2]
    const x=v*t-w*s,y=w*r-u*t,z=u*s-v*r
    n[a]+=x;n[a+1]+=y;n[a+2]+=z
    n[b]+=x;n[b+1]+=y;n[b+2]+=z
    n[c]+=x;n[c+1]+=y;n[c+2]+=z
  }
  // No morph targets. The sphere can reuse the box already needed by
  // the street, and its radius can be scanned while normalizing vertices.
  const box=g.boundingBox=new Box3().setFromArray(p)
  const sphere=g.boundingSphere=new Sphere()
  const center=box.getCenter(sphere.center)
  let radiusSq=0
  for(let i=0;i<p.length;i+=3){
    const x=n[i],y=n[i+1],z=n[i+2],inv=1/(Math.sqrt(x*x+y*y+z*z)||1)
    n[i]=x*inv;n[i+1]=y*inv;n[i+2]=z*inv
    const dx=center.x-p[i],dy=center.y-p[i+1],dz=center.z-p[i+2]
    radiusSq=Math.max(radiusSq,dx*dx+dy*dy+dz*dz)
  }
  sphere.radius=Math.sqrt(radiusSq)
  const normal=new BufferAttribute(n,3)
  normal.needsUpdate=true
  g.setAttribute('normal',normal)
}
