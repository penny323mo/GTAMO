import {
  BufferGeometry,Color,DataTexture,Float32BufferAttribute,Group,Mesh,MeshStandardMaterial,
  RepeatWrapping,ShapeUtils,Vector2,Vector3,SRGBColorSpace,LinearFilter,LinearMipmapLinearFilter,
  DoubleSide,CanvasTexture, type Texture
} from 'three'
import {foliageMap} from '../city/street-trees.ts'
import {mineral} from './coast-finish.ts'
import type {Obstacle} from '../sim/physics.ts'
import type {Point} from '../world/types.ts'
import {clamp} from '../world/types.ts'

export type XYZ=[number,number,number]
export type Skin='stone'|'gold'|'glass'|'lamp'|'iron'|'mosaic'|'plant'|'board'
type Bin={indices:number[];position:number[];colour:number[];uv:number[]}
type Band={group:Group;x:number;z:number;near:number;far:number}
export const turn=2*Math.PI
export const add=([x,y,z]:XYZ,[a,b,c]:XYZ):XYZ=>[x+a,y+b,z+c]
export const lerp=(x:number,y:number,t:number)=>x+(y-x)*t
export const pc=(x:number,z:number,y:number,r:number,a:number):XYZ=>[x+Math.sin(a)*r,y,z+Math.cos(a)*r]
export const dist=(a:Point,b:Point)=>Math.hypot(b[0]-a[0],b[1]-a[1])
const metal:Record<Skin,number>={stone:.035,gold:.71,glass:.37,lamp:.11,iron:.42,mosaic:.08,plant:.01,board:.13}
const rough:Record<Skin,number>={stone:.77,gold:.389,glass:.21,lamp:.34,iron:.45,mosaic:.8,plant:.86,board:.63}
const tint=new Color()
const yAxis=new Vector3(0,1,0),zAxis=new Vector3(0,0,1)
const aAxis=new Vector3(),uAxis=new Vector3(),vAxis=new Vector3()
export function rng(seed:number){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}

// A small deterministic granite sett field, repeated in metres on the quay.
function tesserae(){
  const size=256,bytes=new Uint8Array(size*size*4),roll=rng(702)
  const cells=Array.from({length:24*24},()=>roll())
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=(i+.5)*24/size,z=(j+.5)*24/size,k=4*(i+j*size)
    // Smooth staggered seams that tile across the 24-sett repeat.
    const tz=(24+z+.092*Math.sin(x*turn/3)+.076*Math.cos((x+z)*turn/8))%24
    const row=Math.floor(tz),offset=cells[row]
    const tx=(24+x+offset+.118*Math.sin(tz*turn/3)+.08*Math.cos((z-x)*turn/6))%24
    const dx=Math.abs(tx%1-.5),dz=Math.abs(tz%1-.5)
    const edge=.5-Math.max(dx,dz)-Math.max(0,dx+dz-.83)*.56
    const v=176+cells[Math.floor(tx)+24*row]*67+roll()*12
    const grout=Math.max(0,Math.min(1,(edge+roll()*.046-.026)*15))
    bytes[k]=74+(v-74)*grout;bytes[k+1]=bytes[k]*.978;bytes[k+2]=bytes[k]*.902;bytes[k+3]=255
  }
  const t=new DataTexture(bytes,size,size)
  t.wrapS=t.wrapT=RepeatWrapping
  t.colorSpace=SRGBColorSpace;t.generateMipmaps=true;t.minFilter=LinearMipmapLinearFilter;t.magFilter=LinearFilter
  t.repeat.set(1.64,1.64);t.anisotropy=4;t.needsUpdate=true
  return t
}
function signage():Texture{
  if(typeof document==='undefined')return new DataTexture(new Uint8Array([255,255,255,255]),1,1)
  const c=document.createElement('canvas');c.width=1024;c.height=512
  const ctx=c.getContext('2d')!
  ctx.textAlign='center';ctx.textBaseline='middle'
  const titles=[['觀音像海濱休憩區','Zona de Lazer da Marginal da Estátua de Kun Iam'],
    ['海角星岸','Cabo da Estrela'],['觀音蓮花苑','Centro Ecuménico Kun Iam'],['澳  門        •        853','MACAU']]
  titles.forEach(([zh,pt],i)=>{
    ctx.fillStyle=['#858d90','#144859','#30383d','#203337'][i];ctx.fillRect(0,i*128,1024,128)
    // The market panel is 4.38 × .883 m, narrower than a full atlas strip.
    const stretch=i===1?1.73:1
    ctx.save();ctx.scale(stretch,1)
    ctx.fillStyle=i?'#fff1cc':'#263137';ctx.font='500 62px system-ui, sans-serif'
    ctx.fillText(zh,512/stretch,i*128+47,999);ctx.font='500 26px system-ui, sans-serif'
    ctx.fillText(pt,512/stretch,i*128+98,1000)
    ctx.restore()
  })
  const tex=new CanvasTexture(c);tex.colorSpace=SRGBColorSpace;tex.anisotropy=4
  return tex
}

export class CoastKit{
  root=new Group()
  solids:Obstacle[]=[]
  private skins=new Map<Skin,MeshStandardMaterial>()
  private bands:Band[]=[]
  private released=false
  private readonly selectBatches:(()=>void)[]=[]
  selectSlices(mesh:Mesh,sections:{name:string;at:number;end:number}[],attached:boolean){
    const entries=sections.map(s=>{
      const owner=this.root.getObjectByName('coast:'+s.name)
      if(!owner)throw Error('Unbound coast LOD '+s.name)
      return {...s,owner,previous:undefined as boolean|undefined}
    })
    const index=mesh.geometry.index!,source=index.array.slice()
    this.selectBatches.push(()=>{
      let dirty=false
      for(const item of entries){
        if(item.previous!==item.owner.visible)dirty=true
        item.previous=item.owner.visible
      }
      if(!dirty)return
      let next=0
      for(const item of entries){
        if(item.owner.visible!==attached)continue
        index.array.set(source.subarray(item.at,item.end),next)
        next+=item.end-item.at
      }
      mesh.visible=next>0
      mesh.geometry.setDrawRange(0,next)
      index.needsUpdate=true
    })
  }
  material(s:Skin){
    let m=this.skins.get(s)
    if(m)return m
    m=new MeshStandardMaterial({metalness:metal[s],roughness:rough[s],vertexColors:true,
      side:DoubleSide,emissiveIntensity:0})
    m.name='coast:material:'+s
    if(s==='mosaic'){m.map=tesserae();m.bumpMap=m.map;m.bumpScale=.009}
    if(s==='stone'){m.map=mineral();m.bumpMap=m.map;m.bumpScale=.025}
    if(s==='gold'){m.bumpMap=mineral();m.bumpScale=.021;m.roughnessMap=m.bumpMap}
    if(s==='plant'){m.map=foliageMap();m.alphaTest=.41;m.alphaToCoverage=true}
    if(s==='board')m.map=signage()
    this.skins.set(s,m)
    return m
  }
  zone(name:string,x:number,z:number,far:number,build:(b:Forms)=>void,near=0){
    const group=new Group();group.name='coast:'+name
    this.root.add(group);this.bands.push({group,x,z,near,far})
    const b=new Forms(this)
    build(b);b.emit(group,near===0)
  }
  update(camera:Vector3,night:number,wet:number){
    if(this.released)return
    for(const b of this.bands){
      const d=Math.hypot(camera.x-b.x,camera.z-b.z)
      b.group.visible=d>=b.near&&d<b.far
    }
    for(const select of this.selectBatches)select()
    const n=clamp(night,0,1),w=clamp(wet,0,1)
    // The narrow gold fillets disappear below pixel scale. Carry their warm
    // reflected colour in the distant area average. Keep scene fog and depth.
    const gleam=clamp((Math.hypot(camera.x+185.1,camera.z-348.9)-340)/650,0,1)*(1-.58*w)*(1-.76*n)
    for(const [s,m] of this.skins){
      m.roughness=rough[s]*(1-(s==='mosaic'?.58:s==='plant'?.1:.26)*w)
      m.color.setScalar(1-w*(s==='mosaic'?.24:.055))
      if(s==='lamp'||s==='gold'||s==='board'||s==='glass'){
        m.emissive.setHex(s==='glass'?0xe49b54:s==='gold'?0xff8721:0xffcc80)
        if(s==='gold'){
          m.emissive.g*=1-.96*gleam
          m.emissive.b*=1-gleam
        }
        m.emissiveIntensity=s==='lamp'?.05+n*1.85:s==='gold'?.005+n*.26+gleam*2.6:s==='board'?n*.047:n*.21
      }
    }
  }
  dispose(){
    if(this.released)return
    this.released=true
    this.root.traverse(o=>{if(o instanceof Mesh)o.geometry.dispose()})
    for(const m of this.skins.values()){m.map?.dispose();if(m.bumpMap!==m.map)m.bumpMap?.dispose();m.dispose()}
    this.selectBatches.length=0;this.skins.clear();this.root.removeFromParent();this.root.clear();this.bands.length=0;this.solids.length=0
  }
}

/** Indexed parametric surfaces are batched by zone and roughness, not by object. */
export class Forms{
  private bins=new Map<Skin,Bin>()
  private kit:CoastKit
  private proxies:{name:string;at:number;end:number}[]=[]
  proxy(name:string,draw:()=>void,skin:'stone'|'board'='stone'){
    const b=this.bin(skin),at=b.indices.length
    draw()
    this.proxies.push({name,at,end:b.indices.length})
  }
  constructor(kit:CoastKit){this.kit=kit}
  private bin(s:Skin){
    let b=this.bins.get(s)
    if(!b){b={indices:[],position:[],colour:[],uv:[]};this.bins.set(s,b)}
    return b
  }
  private point(b:Bin,[x,y,z]:XYZ,c:number,l=1,u=x/2.2,v=z/2.2){
    b.position.push(x,y,z);b.uv.push(u,v);tint.setHex(c)
    b.colour.push(tint.r*l,tint.g*l,tint.b*l)
  }
  patch(nx:number,ny:number,fn:(u:number,v:number)=>XYZ,c:number,s:Skin='stone',loop=false,shade?:(u:number,v:number)=>number){
    if(s==='plant')loop=false
    const b=this.bin(s),start=b.position.length/3,pitch=loop?nx:nx+1
    for(let j=0;j<=ny;j++)for(let i=0;i<pitch;i++){
      const u=i/nx,v=j/ny
      if(s==='plant')this.point(b,fn(u,v),c,shade?.(u,v),u*3.3+start*.027,v*1.5+start*.034)
      else this.point(b,fn(u,v),c,shade?.(u,v))
      if(!j||(!loop&&i===nx))continue
      const h=start+(j-1)*pitch+i,k=start+(j-1)*pitch+(i+1)%pitch
      b.indices.push(h,k,h+pitch,k,k+pitch,h+pitch)
    }
  }
  quad(a:XYZ,d:XYZ,e:XYZ,f:XYZ,c:number,s:Skin='stone',label?:number){
    const b=this.bin(s),i=b.position.length/3
    if(label!==undefined){
      const t=1-label/4-.01,lo=t-.23
      this.point(b,a,c,1,.009,lo);this.point(b,d,c,1,.991,lo)
      this.point(b,e,c,1,.991,t);this.point(b,f,c,1,.009,t)
    }else if(s==='plant'){
      this.point(b,a,c,.87,0,0);this.point(b,d,c,.84,.411,0)
      this.point(b,e,c,1,.411,.518);this.point(b,f,c,1,0,.518)
    }else for(const p of [a,d,e,f])this.point(b,p,c)
    b.indices.push(i,i+1,i+2,i,i+2,i+3)
  }
  sign(x:number,y:number,z:number,w:number,h:number,label:number,side=-1){
    const a=x-side*w*.5,d=x+side*w*.5
    this.quad([a,y-h/2,z],[d,y-h/2,z],[d,y+h/2,z],[a,y+h/2,z],0xffffff,'board',label)
  }
  slab(p:Point[],lo:number,hi:number,c:number,s:Skin='stone',sideColour=c){
    const b=this.bin(s),i=b.position.length/3
    for(const [x,z] of p)this.point(b,[x,hi,z],c)
    for(const [a,d,e] of ShapeUtils.triangulateShape(p.map(([x,z])=>new Vector2(x,z)),[]))b.indices.push(i+a,i+e,i+d)
    if(lo===hi)return
    for(let k=0;k<p.length;k++){
      const [x,z]=p[k],[u,v]=p[(k+1)%p.length]
      this.quad([x,lo,z],[u,lo,v],[u,hi,v],[x,hi,z],sideColour,'stone')
    }
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,c:number,s:Skin='stone',yaw=0){
    const a=Math.cos(yaw)*w/2,b=-Math.sin(yaw)*w/2,e=Math.sin(yaw)*d/2,f=Math.cos(yaw)*d/2
    const ring=(t:number):XYZ[]=>[[x-a-e,t,z-b-f],[x+a-e,t,z+b-f],[x+a+e,t,z+b+f],[x-a+e,t,z-b+f]]
    const p=ring(y-h/2),q=ring(y+h/2)
    this.quad(q[3],q[2],q[1],q[0],c,s)
    this.quad(p[0],p[1],p[2],p[3],c,s)
    for(let i=0;i<4;i++){const j=(i+1)%4;this.quad(p[j],p[i],q[i],q[j],c,s)}
  }
  solid(x:number,z:number,width:number,depth:number,height:number,yaw=0,base=0){
    this.kit.solids.push({x,z,width,depth,height,yaw,base})
  }
  rail(a:Point,b:Point,depth:number,height:number,base=0){
    this.solid((a[0]+b[0])/2,(a[1]+b[1])/2,dist(a,b)+.018,depth,height,-Math.atan2(b[1]-a[1],b[0]-a[0]),base)
  }
  rod(a:XYZ,b:XYZ,r:number,c:number,s:Skin='iron',n=6,r2=r){
    aAxis.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize()
    vAxis.crossVectors(aAxis,Math.abs(aAxis.y)>.9?zAxis:yAxis).normalize()
    uAxis.crossVectors(aAxis,vAxis)
    this.patch(n,1,(u,v)=>{
      const t=u*turn,rad=lerp(r,r2,v),f=Math.sin(t)*rad,g=Math.cos(t)*rad
      return [lerp(a[0],b[0],v)+uAxis.x*f+vAxis.x*g,lerp(a[1],b[1],v)+uAxis.y*f+vAxis.y*g,
        lerp(a[2],b[2],v)+uAxis.z*f+vAxis.z*g]
    },c,s,true)
  }
  disc(x:number,z:number,y:number,r:number,c:number,s:Skin='stone',n=24){
    this.slab(Array.from({length:n},(_,i):Point=>[x+r*Math.sin(turn*i/n),z+r*Math.cos(turn*i/n)]),y,y,c,s)
  }
  oval(x:number,y:number,z:number,w:number,h:number,d:number,c:number,s:Skin='stone',n=12,m=7){
    this.patch(n,m,(u,v)=>{
      const a=turn*u,t=(v-.5)*(Math.PI-.001),r=Math.cos(t)
      return [x+w*Math.sin(a)*r,y+h*Math.sin(t),z+d*Math.cos(a)*r]
    },c,s,true,(_,v)=>.74+.26*v)
  }
  line(points:XYZ[],r:number,c:number,s:Skin='iron',n=5){
    for(let i=1;i<points.length;i++)this.rod(points[i-1],points[i],r,c,s,n)
  }
  emit(group:Group,shadow:boolean){
    for(const [skin,b] of this.bins){
      const g=new BufferGeometry()
      g.setAttribute('position',new Float32BufferAttribute(b.position,3))
      g.setAttribute('color',new Float32BufferAttribute(b.colour,3))
      if(skin==='stone'||skin==='gold'){
        const f=.54
        for(let j=0;j<b.position.length;j+=3){
          const x=b.position[j],y=b.position[j+1],z=b.position[j+2]
          b.uv[j/3*2]=f*(x+.421*y+.23*z)
          b.uv[j/3*2+1]=f*(z+1.13*y-.24*x)
        }
      }
      if(skin==='mosaic'||skin==='board'||skin==='plant'||skin==='stone'||skin==='gold')g.setAttribute('uv',new Float32BufferAttribute(b.uv,2))
      g.setIndex(b.indices);g.computeVertexNormals();g.computeBoundingSphere()
      const m=new Mesh(g,this.kit.material(skin))
      m.name=group.name+':'+skin;m.receiveShadow=true;m.castShadow=shadow&&skin!=='lamp'&&skin!=='board'&&skin!=='mosaic'
      if(this.proxies.length){m.castShadow=false;this.kit.selectSlices(m,this.proxies,skin==='board')}
      group.add(m)
    }
    this.bins.clear()
  }
}
