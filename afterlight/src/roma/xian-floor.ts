import {BufferGeometry,Color,Float32BufferAttribute,Mesh} from 'three'
import type {Cuts} from './xian-tower.ts'
import {locate,type Edge} from './sightline-kit.ts'

/** Vertex colours carry the extra occlusion of the deep portico. The visible
 * face of the paving sits on top of a structural slab in xian-arcade. */
export function terrazzo({close:d}:Cuts,[front,north,,south]:Edge[]){
  const p:number[]=[],rgb:number[]=[],uv:number[]=[],index:number[]=[]
  const posts=d.lib.colliders.filter(c=>c.width<1.6)
  const cream=new Color(0xe3d8c2),brown=new Color(0x745849),trim=new Color(0x8c897a)
  function side(f:Edge,n:number,start:boolean,end:boolean){
    const depth=4.23,pitch=(f.l-1.22)/n
    const along=[0],across=[0,.119,.204,.531,1.054,1.216,1.71,2.56,3.512,3.917,depth]
    for(let j=0;j<n;j++){
      const a=.61+j*pitch
      for(const portion of [0,.069,.086,.183,.315,.324,.375,.625,.676,.685,.817,.914,.931]){
        along.push(a+portion*pitch)
      }
    }
    along.push(f.l-.61,f.l)
    const corner=(a:number,b:number,c:Color,inner:number)=>{
      // The two returns stop at the inner edge of the full-width front slab.
      // Project each seam onto the actual front normal to avoid a wedge of overlap.
      const k=f.u*front.u+f.v*front.v,h=f.v*front.u-f.u*front.v
      const u=start&&a===depth||end&&a===f.l-depth?
        a+(-depth+(f.x+a*f.u-front.x)*front.v-(f.z+a*f.v-front.z)*front.u+b*k)/h:a
      const [x,z]=locate(f,u,-b)
      let shadow=1-.47*Math.exp(-Math.max(0,4.02-b)*1.96)
      for(const post of posts){
        const distance=Math.max(0,Math.hypot(x-post.x,z-post.z)-.599)
        if(distance<2.42)shadow*=1-.71*Math.exp(-3.25*distance)
      }
      const scale=shadow*(1-.171*b/depth)*inner
      p.push(x,-.0015,z);uv.push(x*.683,z*.683)
      rgb.push(c.r*scale,c.g*scale,c.b*scale)
    }
    for(let i=1;i<along.length;i++)for(let j=1;j<across.length;j++){
      const a=along[i-1],b=along[i],u=across[j-1],v=across[j]
      if(start&&b<=depth||end&&a>=f.l-depth)continue
      const l=start?Math.max(depth,a):a,r=end?Math.min(b,f.l-depth):b
      const ratio=Math.abs(((l+r)*.5-.61)/pitch-Math.round(((l+r)*.5-.61)/pitch))
      const shade=ratio>.374?brown:ratio>.316&&ratio<.324||j===2?trim:cream
      const tone=1-.042*(.5+.5*Math.sin(i*1928.821+j*213.527))
      const base=p.length/3
      corner(l,u,shade,tone);corner(r,u,shade,tone);corner(r,v,shade,tone);corner(l,v,shade,tone)
      index.push(base,base+1,base+2,base,base+2,base+3)
    }
  }
  side(front,7,false,false);side(north,5,true,false);side(south,5,false,true)
  const mat=d.lib.material(d.site,'masonry',0xfcfcfc),g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(p,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setAttribute('color',new Float32BufferAttribute(rgb,3))
  g.setIndex(index);g.computeVertexNormals()
  mat.vertexColors=true
  const mesh=new Mesh(g,mat)
  mesh.name='xian:arcade:terrazzo';mesh.receiveShadow=true;d.group.add(mesh)
}
