import {Color,DataTexture,DoubleSide,DynamicDrawUsage,Group,InstancedMesh,LinearFilter,LinearMipmapLinearFilter,
 Matrix4,Mesh,MeshStandardMaterial,RepeatWrapping,Sphere,SRGBColorSpace,Vector3} from 'three'
import {Faces,freeGroup} from '../render/geometry.ts'
import type {Scenery} from '../world/district.ts'
import {clamp,projectToSegment,type Point} from '../world/types.ts'
import {Form,random,tau,type V} from './furnish-form.ts'
import {reclaimedContours} from './reclaimed-contours.ts'
import {zoneB} from './zone-b-data.ts'

const height=.001,reach=39,capacity=1024
const lush=(x:number,z:number)=>.5+.26*Math.sin(.31*x+.075*z+Math.sin(z*.43))
  +.15*Math.cos(z*.72+x*.37)+.09*Math.sin(.66*z-.034*x)

/** Tileable fine aggregate, short straw and exposed silt. The second UV transform
 * modulates broad damp hollows across the whole parcel without repeating a tile. */
function earth(){
 const n=256,bits=new Uint8Array(n*n*4),rng=random(192180024),noise=new Float32Array(n*n)
 for(let t=4;t<=64;t*=2){
   const values=Float32Array.from({length:t*t},()=>rng()-.5)
   const at=(x:number,z:number)=>values[(x&(t-1))+t*(z&(t-1))]
   for(let j=0;j<n;j++)for(let i=0;i<n;i++){
     const a=i*t/n,b=j*t/n,x=a|0,z=b|0,u=a-x,v=b-z
     noise[j*n+i]+=((1-u)*at(x,z)+u*at(x+1,z))*(1-v)+((1-u)*at(x,z+1)+u*at(x+1,z+1))*v
   }
 }
 for(let i=0;i<n*n;i++){
   const grit=(rng()-.5)*45+(rng()<.07?35:0),dry=clamp(.38+noise[i]*.74,0,1)
   bits[i*4]=90+dry*66+grit
   bits[i*4+1]=110+dry*24+grit
   bits[i*4+2]=57+dry*42+grit*.83
   bits[i*4+3]=255
 }
 for(let i=0;i<4800;i++){
   const x=rng()*n|0,z=rng()*n|0,len=2+(rng()*6|0),slope=rng()*1.7-.8,glint=rng()<.5?-23:38
   for(let j=0;j<len;j++){
     const k=4*(((x+Math.round(j*slope))&255)+n*((z+j)&255))
     for(let c=0;c<3;c++)bits[k+c]=clamp(bits[k+c]+glint*(1-j/len),0,255)
   }
 }
 const grain=new DataTexture(bits,n,n)
 grain.name='Zona B · straw and silt'
 grain.colorSpace=SRGBColorSpace;grain.wrapS=grain.wrapT=RepeatWrapping
 grain.repeat.set(1/4.36,1/4.36);grain.anisotropy=4
 const tide=new Uint8Array(n*n*2)
 for(let j=0;j<n/2;j++)for(let i=0;i<n;i++){
   const x=-980+740*i/n,z=650-760*j/n,k=4*(j*n+i)
   tide[k]=tide[k+1]=tide[k+2]=clamp(239-90*lush(x,z)+16*Math.sin(x*.095+z*.083)+27*(rng()-.5),0,255)
   tide[k+3]=255
 }
 const seep=new DataTexture(tide,n,n/2)
 seep.name='Zona B · irregular damp patches'
 seep.offset.set(980/740,650/380);seep.repeat.set(1/740,1/380)
 for(const m of [grain,seep]){
   m.minFilter=LinearMipmapLinearFilter;m.magFilter=LinearFilter;m.generateMipmaps=true;m.needsUpdate=true
 }
 return new MeshStandardMaterial({map:grain,bumpMap:grain,bumpScale:.034,aoMap:seep,roughness:.97})
}

/** Tapered bent leaves with tips in the sun and darker folded bases. */
function tussock(){
 const f=new Form(),rng=random(548115256)
 for(let i=0;i<12;i++){
   const a=i*2.39996+rng()*.23,u=Math.cos(a),v=Math.sin(a)
   const r=.04+rng()*.105,h=.148+rng()*.245,w=.012+.015*rng(),splay=.062+rng()*.108
   const at=(d:number,y:number,k:number):V=>[(r+d)*u+k*v,y,(r+d)*v-k*u]
   const col=[0x899549,0x929549,0xc0a560,0x869044,0xaca259,0x6f843b][i%6]
   const a0=f.vertex(at(0,-.003,w),col,.38),b=f.vertex(at(0,-.003,-w),col,.38)
   const c=f.vertex(at(splay*.34,h*.65,-w*.71),col,.86),d=f.vertex(at(splay*.34,h*.65,w*.71),col,.92)
   const tip=f.vertex(at(splay,h,w*.28),col,1.26)
   f.tri(a0,b,c);f.tri(a0,c,d);f.tri(d,c,tip)
 }
 return f.geometry()
}

type Shoot={x:number;z:number;size:number;angle:number;tint:number}
type Edge=[Point,Point]
const cell=(x:number,z:number)=>Math.floor(x/16)*2048+Math.floor(z/16)
function seed(f:Faces){
 const refs=new Map<number,Edge[]>(),sites=new Map<number,Shoot[]>()
 for(const ring of reclaimedContours)for(let i=0;i<ring.length;i++){
   const a=ring[i],b=ring[(i+1)%ring.length],pair:Edge=[a,b]
   for(let x=Math.floor((Math.min(a[0],b[0])-.61)/16);x<=Math.floor((Math.max(a[0],b[0])+.61)/16);x++)
    for(let z=Math.floor((Math.min(a[1],b[1])-.61)/16);z<=Math.floor((Math.max(a[1],b[1])+.61)/16);z++){
      const k=x*2048+z
      let list=refs.get(k);if(!list)refs.set(k,list=[])
      list.push(pair)
    }
 }
 const rng=random(1093053329),p=f.xyz
 for(let i=0;i<f.indices.length;i+=3){
   const a=f.indices[i]*3,b=f.indices[i+1]*3,c=f.indices[i+2]*3
   const x=p[a],z=p[a+2],dx=p[b]-x,dz=p[b+2]-z,ex=p[c]-x,ez=p[c+2]-z
   const count=Math.floor(Math.abs(dx*ez-ex*dz)/10+rng())
   for(let j=0;j<count;j++){
     const u=Math.sqrt(rng()),v=rng()*u,px=x+(u-v)*dx+v*ex,pz=z+(u-v)*dz+v*ez
     const green=lush(px,pz),k=cell(px,pz)
     if(rng()>.17+.9*green||refs.get(k)?.some(([a,b])=>projectToSegment(px,pz,a,b).distance<.6))continue
     let list=sites.get(k);if(!list)sites.set(k,list=[])
     list.push({x:px,z:pz,size:.53+rng()*.4+green*.42,angle:rng()*tau,tint:green})
   }
 }
 return sites
}

export function createReclaimedGround(data:Scenery){
 const root=new Group()
 root.name='Zona B · reclaimed terrain'
 const site=data.ground?.parks.find(g=>g.id===zoneB.grass.id)
 // This cut is valid for one footprint. Do not apply it to a shifted parcel.
 if(!site||site.points.length!==zoneB.grass.points.length||site.points.some(([x,z],i)=>
   x!==zoneB.grass.points[i][0]||z!==zoneB.grass.points[i][1]))return Object.assign(root,{
     update(_camera:Vector3,_night:number,_wet:number){},dispose(){root.removeFromParent()},
   })
 const faces=new Faces()
 for(const ring of reclaimedContours)faces.polygon(ring,height,1)
 const soil=new Mesh(faces.geometry(),earth())
 soil.name='Zona B · rough grass';soil.receiveShadow=true
 const sites=seed(faces)
 const tufts=new InstancedMesh(tussock(),new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.96}),capacity)
 tufts.name='Zona B · tussocks';tufts.receiveShadow=true
 tufts.instanceMatrix.setUsage(DynamicDrawUsage)
 const model=new Matrix4(),scale=new Vector3(),tint=new Color()
 tufts.setColorAt(0,tint);tufts.instanceColor!.setUsage(DynamicDrawUsage)
 tufts.boundingSphere=new Sphere(new Vector3(),reach+1)
 tufts.visible=false;tufts.count=0
 root.add(soil,tufts)
 let lastX=Infinity,lastZ=Infinity,released=false
 function update(camera:Vector3,night:number,wet:number){
   if(released)return
   const {x,z}=camera,d=Math.hypot(Math.max(0,-979-x,x+242),Math.max(0,270-z,z-650))
   root.visible=d<295
   soil.material.roughness=.97-.34*wet
   soil.material.color.setScalar(1-.26*wet)
   tufts.material.roughness=.96-.27*wet
   tufts.material.color.setScalar(1-.21*wet-.05*night)
   if(Math.abs(x-lastX)+Math.abs(z-lastZ)<.8)return
   lastX=x;lastZ=z
   tufts.count=0;tufts.visible=false
   if(d>=reach)return
   for(let i=Math.floor((x-reach)/16);i<=Math.floor((x+reach)/16);i++)
    for(let j=Math.floor((z-reach)/16);j<=Math.floor((z+reach)/16);j++){
     const shots=sites.get(i*2048+j)
     if(!shots)continue
     for(const s of shots){
       const dist=Math.hypot(x-s.x,z-s.z)
       if(dist>=reach||tufts.count>=capacity)continue
       const size=s.size*Math.min(1,(reach-dist)/11)
       model.makeRotationY(s.angle).scale(scale.set(size,size,size)).setPosition(s.x,height,s.z)
       tint.setRGB(1.11-.36*s.tint,.88+.13*s.tint,.83-.18*s.tint)
       tufts.setMatrixAt(tufts.count,model);tufts.setColorAt(tufts.count++,tint)
     }
    }
   if(!tufts.count)return
   tufts.visible=true;tufts.boundingSphere!.center.set(x,0,z)
   tufts.instanceMatrix.needsUpdate=true;tufts.instanceColor!.needsUpdate=true
 }
 return Object.assign(root,{update,dispose(){
   if(released)return
   released=true;sites.clear();freeGroup(root)
 }})
}
