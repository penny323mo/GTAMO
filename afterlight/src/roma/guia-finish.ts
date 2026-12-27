import {DataTexture,Float32BufferAttribute,LinearFilter,LinearMipmapLinearFilter,RepeatWrapping,type BufferGeometry} from 'three'
import {random,tau} from './furnish-form.ts'

/** Periodic chalk flecks, fine spikes and anisotropic weather streaks on a
 * whitewash base. Original linear-space material, no photographic pixels. */
export function whitewash(){
  const n=192,bytes=new Uint8Array(n*n*4),rnd=random(230576208)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const a=x*tau/n,b=y*tau/n
    const wave=Math.sin(4*a+b)+Math.cos(3*b+2*a)+.8*Math.sin(7*a+5*b)+.7*Math.cos(14*a-3*b)
    const stain=Math.max(0,wave-.65)*Math.max(0,.55*Math.cos(22*a+Math.sin(11*b))+.4*Math.sin(39*a+b)+.65)
    const speck=rnd()<.044?rnd()*86:0
    const c=Math.min(254,227+rnd()*29-8*Math.abs(wave)-stain*25-speck)
    bytes.set([c,c-stain,c-2*stain,255],(x+y*n)*4)
  }
  const tex=new DataTexture(bytes,n,n)
  tex.wrapS=tex.wrapT=RepeatWrapping;tex.minFilter=LinearMipmapLinearFilter;tex.magFilter=LinearFilter
  tex.generateMipmaps=true;tex.needsUpdate=true
  return tex
}

/** Project a complete face on its dominant plane. At a projection seam
 * duplicate only that vertex and retain its original smooth crown normal. */
export function mapping(g:BufferGeometry,trees:boolean){
  const {position:p,normal:n,color:c}=g.attributes,indices=g.index!.array
  const used=new Int32Array(p.count*3),xyz:number[]=[],norm:number[]=[],color:number[]=[],uv:number[]=[],faces:number[]=[]
  const size=trees?.208:.42
  function corner(i:number,d:number){
    const key=i*3+d
    if(!used[key]){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      xyz.push(x,y,z);norm.push(n.getX(i),n.getY(i),n.getZ(i));color.push(c.getX(i),c.getY(i),c.getZ(i))
      uv.push((d===0?z:x)*size,(d===1?z:y)*size)
      used[key]=xyz.length/3
    }
    faces.push(used[key]-1)
  }
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2]
    const u=p.getX(b)-p.getX(a),v=p.getY(b)-p.getY(a),w=p.getZ(b)-p.getZ(a)
    const r=p.getX(c)-p.getX(a),s=p.getY(c)-p.getY(a),t=p.getZ(c)-p.getZ(a)
    const x=Math.abs(v*t-w*s),y=Math.abs(w*r-u*t),z=Math.abs(u*s-v*r)
    const axis=x>y&&x>z?0:y>z?1:2
    corner(a,axis);corner(b,axis);corner(c,axis)
  }
  g.setAttribute('position',new Float32BufferAttribute(xyz,3))
  g.setAttribute('normal',new Float32BufferAttribute(norm,3))
  g.setAttribute('color',new Float32BufferAttribute(color,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setIndex(faces)
}
