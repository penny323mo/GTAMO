import {
  BufferGeometry,Color,DataTexture,EquirectangularReflectionMapping,Float32BufferAttribute,
  LinearFilter,LinearMipmapLinearFilter,Mesh,RepeatWrapping,SRGBColorSpace,
} from 'three'
import {locate,type Edge,type Library} from './sightline-kit.ts'
import {brickPaving} from './paving.ts'
import type {Cuts} from './xian-tower.ts'
import type {Point} from '../world/types.ts'

/** The opaque glazing and its mullions have thickness. Only their tint film
 * needs a single outward face. All films share one indexed, coloured mesh. */
export class TintFilm{
  private readonly p:number[]=[]
  private readonly rgb:number[]=[]
  private readonly index:number[]=[]
  add(f:Edge,at:number,y:number,w:number,h:number,hex:number){
    const [x,z]=locate(f,at-w*.5,.028),[u,v]=locate(f,at+w*.5,.028)
    const low=y-h*.5,high=y+h*.5,k=this.p.length/3,c=new Color(hex)
    this.p.push(x,low,z,u,low,v,u,high,v,x,high,z)
    for(let i=0;i<4;i++)this.rgb.push(c.r,c.g,c.b)
    this.index.push(k,k+1,k+2,k,k+2,k+3)
  }
  finish({medium:m}:Cuts){
    const g=new BufferGeometry(),mat=m.lib.material(m.site,'window',0xfefefe)
    g.setAttribute('position',new Float32BufferAttribute(this.p,3))
    g.setAttribute('color',new Float32BufferAttribute(this.rgb,3))
    g.setIndex(this.index);g.computeVertexNormals()
    mat.vertexColors=true
    const mesh=new Mesh(g,mat);mesh.name='xian:curtain:tints'
    mesh.receiveShadow=true;m.group.add(mesh)
  }
}

function footway({close:d}:Cuts,[front,north,,south]:Edge[]){
  const p:number[]=[],uv:number[]=[],index:number[]=[]
  const quad=(points:Point[])=>{
    const i=p.length/3
    for(const [x,z] of points){p.push(x,-.008,z);uv.push(x,z)}
    index.push(i,i+1,i+2,i,i+2,i+3)
  }
  const w=2.946
  for(const f of [front,north,south]){
    quad([locate(f,0,0),locate(f,0,w),locate(f,f.l,w),locate(f,f.l,0)])
  }
  // Bridge the two outside mitres. UVs stay world-aligned across all five faces.
  for(const [a,b] of [[south,front],[front,north]]){
    const p0=locate(a,a.l,0),p1=locate(a,a.l,w),p3=locate(b,0,w)
    quad([p0,p1,[p1[0]+p3[0]-p0[0],p1[1]+p3[1]-p0[1]],p3])
  }
  const g=new BufferGeometry(),m=brickPaving()
  g.setAttribute('position',new Float32BufferAttribute(p,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setIndex(index);g.computeVertexNormals()
  const mesh=new Mesh(g,m);mesh.name='xian:footway';mesh.receiveShadow=true;d.group.add(mesh)
  return mesh
}

// A low-resolution approximation of the sky, museum spandrels, street trees
// and the shaded pavement for the glazing BRDF. No external artwork or pixels.
function streetLight(){
  const w=256,h=w/2,rgba=new Uint8Array(w*h*4)
  for(let i=0;i<w;i++){
    const u=(i+.5)/w,theta=(u-.5)*Math.PI*2,side=Math.abs(Math.sin(theta))
    const band=Math.abs(Math.cos(theta))>.53
    const parapet=band?.115+.063*side:.2+.065*(Math.floor(23*u)%4)
    const crown=.053+.037*Math.sin(theta*9)+.018*Math.cos(theta*33)
    for(let j=0;j<h;j++){
      const k=(j*w+i)*4,v=(j+.5)/h-.5,t=Math.max(0,v)*2
      let r=205-92*t,g=224-72*t,b=238-44*t
      if(v<-.025){
        const strip=v>-.083&&i%28<13?21:0
        r=75+strip;g=74+strip;b=68+strip
      }else if(v<parapet){
        const window=band?(j===73||j===78||j===79||j===80)&&i%16!==0:i%4!==0&&j%5<3
        const light=window?49:132+17*Math.cos(theta*9)
        r=light+8;g=light+14;b=light+(window?23:11)
        if(v<.014&&i%12<10){r=31;g=35;b=37}
        if(v<crown&&Math.sin(13*theta)>.11){r=49;g=70+30*Math.cos(theta*27);b=43}
      }
      rgba[k]=r;rgba[k+1]=g;rgba[k+2]=b;rgba[k+3]=255
    }
  }
  const t=new DataTexture(rgba,w,h)
  t.name='xian:street-light';t.mapping=EquirectangularReflectionMapping
  t.colorSpace=SRGBColorSpace;t.minFilter=t.magFilter=LinearFilter;t.needsUpdate=true
  return t
}
function patina(){
  const n=128,arr=new Uint8Array(n*n*4)
  let state=192179981
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    state=(Math.imul(1664525,state)+1013904223)>>>0
    const k=4*(y*n+x),s=x/n*Math.PI*2,t=y/n*Math.PI*2
    const tone=202+((state>>>26)-32)+Math.sin(s*7+t*10+2*Math.cos(4*t))*9+Math.cos(21*s-17*t)*7
    arr[k]=arr[k+1]=arr[k+2]=tone;arr[k+3]=255
  }
  const g=new DataTexture(arr,n,n)
  g.name='xian:polished-stone';g.wrapS=g.wrapT=RepeatWrapping
  g.magFilter=LinearFilter;g.minFilter=LinearMipmapLinearFilter;g.generateMipmaps=true;g.needsUpdate=true
  return g
}
export function finishes(kit:Cuts,faces:Edge[],lib:Library){
  const path=footway(kit,faces),sky=streetLight(),stone=patina()
  for(const {mat,finish} of lib.coats.values()){
    if(finish==='window'||finish==='shop'||finish==='bronze'||finish==='aurum'){
      mat.envMap=sky
      if(finish==='shop'){mat.depthWrite=false;mat.opacity=.45;mat.metalness=.46}
    }else if(finish==='masonry'){
      mat.bumpMap=mat.roughnessMap=stone;mat.bumpScale=.009
    }
  }
  return {
    update(night:number,wet:number){
      const day=1-.86*Math.min(1,Math.max(0,night)),w=Math.min(1,Math.max(0,wet))
      path.material.roughness=1-.56*w
      for(const {mat,finish} of lib.coats.values()){
        if(!mat.envMap)continue
        mat.envMapIntensity=(finish==='shop'?2.14:finish==='window'?.98:.84)*day
        if(finish==='shop'||finish==='window')mat.roughness=(finish==='shop'?.101:.155)-.037*w
      }
    },
    dispose(){
      // The paving material releases its own maps. Remove this mesh before
      // Library.release traverses the remaining office and disposes its sets.
      path.removeFromParent();path.geometry.dispose();path.material.dispose()
      sky.dispose();stone.dispose()
    },
  }
}
