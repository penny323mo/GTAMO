import {
  BufferGeometry,DoubleSide,DynamicDrawUsage,Float32BufferAttribute,Group,Mesh,MeshBasicMaterial,
  MeshStandardMaterial,ShapeUtils,Vector2,
} from 'three'
import type {Point} from '../world/types.ts'
import {Form,random,tau,type V} from './furnish-form.ts'
import {awayFromDeck,basin,lake} from './plaza-profile.ts'
import {lagoon,groundUV} from './plaza-stone.ts'

function surface(form:Form,p:Point[],y:number){
 const pts=p.map(([x,z])=>new Vector2(x,z))
 const idx=p.map(([x,z])=>form.vertex([x,y,z],0xb8cbca))
 for(const [a,b,c] of ShapeUtils.triangulateShape(pts,[]))form.tri(idx[c],idx[b],idx[a])
}
function cope(f:Form,p:Point[],h:number){
 for(let i=0;i<p.length;i++){
   const [x,z]=p[i],[a,b]=p[(i+1)%p.length],dx=a-x,dz=b-z,l=Math.hypot(dx,dz)
   const n=Math.ceil(l/.84),u=dx/l,v=dz/l
   const at=(t:number,s:number,y:number):V=>[x+dx*t-v*s,y,z+dz*t+u*s]
   for(let j=0;j<n;j++){
     const t=j/n,q=(j+1)/n
     if(!awayFromDeck(x+dx*(t+q)*.5,z+dz*(t+q)*.5,.13))continue
     const pale=j%3===0?0x958d7d:0xa39a88
     f.quad(at(t,-.144,h),at(t,.144,h),at(q,.144,h),at(q,-.144,h),pale)
     for(const s of [-1,1]){
       f.quad(at(t,.144*s,h),at(q,.144*s,h),at(q,.167*s,h-.028),at(t,.167*s,h-.028),0x948d7d)
       f.quad(at(t,.167*s,h-.028),at(q,.167*s,h-.028),at(q,.167*s,-.09),at(t,.167*s,-.09),0x625d52)
     }
   }
 }
}
type Spray={x:number;z:number;dx:number;dz:number;high:number;phase:number;r:number}
function fountain(){
 // Ballistic arcs around the northern bowl. No audio is sampled or embedded.
 const list:Spray[]=[],sides=5,strips=11
 for(let j=0;j<24;j++){
   const a=j*tau/24,s=Math.sin(a),c=Math.cos(a)
   const x=-186.31,z=180.15
   if(Math.abs(s-c)<.38)continue
   list.push({x:x+6.58*s,z:z+6.58*c,dx:s*-4.61,dz:c*-4.61,high:1.31,phase:a*3,r:.021})
   list.push({x:x+3.7*s,z:z+3.7*c,dx:-s*1.52,dz:-c*1.52,high:2.5+Math.sin(a*8)*.46,phase:a*2,r:.032})
 }
 for(let i=0;i<11;i++)for(const sign of [-1,1]){
   const z=189+i*1.97,w=(215.5-z)*.17
   list.push({x:-186.31+sign*w,z,dx:-sign*w*.78,dz:.27,high:1.6-i*.075,phase:i*.78,r:.019})
 }
 // Nozzle, descending water and separated droplets share one transparent pass.
 const rng=random(692801651),body=list.length*sides*(strips+1)
 const mist=Array.from({length:list.length*32},(_,i)=>{
   const stream=list[i%list.length],angle=rng()*tau
   const reach=.42*(rng()-.5),height=stream.high*(.88+rng()*.21)
   const w=.009+rng()*.021
   return {stream,offset:rng(),rate:Math.sqrt(9.81/(8*height)),height,
     dx:stream.dx+Math.cos(angle)*reach,dz:stream.dz+Math.sin(angle)*reach,
     sx:w*Math.sin(angle),sz:w*Math.cos(angle),w}
 })
 const values=new Float32Array((body+mist.length*3)*3)
 const geometry=new BufferGeometry(),idx:number[]=[]
 const attr=new Float32BufferAttribute(values,3).setUsage(DynamicDrawUsage)
 for(let j=0;j<list.length;j++)for(let k=0;k<strips;k++){
   const offset=(j*(strips+1)+k)*sides
   for(let i=0;i<sides;i++){
     const a=offset+i,b=offset+(i+1)%sides
     idx.push(a,b,b+sides,a,b+sides,a+sides)
   }
 }
 for(let i=body;i<values.length/3;i++)idx.push(i)
 geometry.setIndex(idx);geometry.setAttribute('position',attr)
 const mat=new MeshBasicMaterial({transparent:true,color:0xc8edff,opacity:.58,side:DoubleSide,depthWrite:false})
 mat.forceSinglePass=true
 const mesh=new Mesh(geometry,mat)
 mesh.name='park · fountain';mesh.renderOrder=1
 const geometryAt=(time:number)=>{
   let n=0
   for(const jet of list){
     const height=jet.high*(.91+.14*Math.sin(time*2+jet.phase)+.078*Math.sin(time*1.3))
     for(let i=0;i<=strips;i++){
       const t=i/strips,h=.01+4*height*t*(1-t)
       const radius=jet.r*(.835+.65*t-.56*t*t+.16*Math.cos(50*t-15*time))
       const x=jet.x+jet.dx*t+.06*Math.sin(32*t-5*time+jet.phase)*t*t,z=jet.z+jet.dz*t
       for(let k=0;k<sides;k++){
         const a=tau*k/sides
         attr.setXYZ(n++,x+radius*Math.cos(a),h+radius*.5*Math.cos(a),z+radius*Math.sin(a))
       }
     }
   }
   for(const m of mist){
     const u=(m.offset+time*m.rate)%1,q=4*u*(1-u)
     const x=m.stream.x+u*m.dx,z=m.stream.z+u*m.dz
     const y=.016+q*m.height*(.91+.14*Math.sin(time*2+m.stream.phase)+.078*Math.sin(time*1.3))
     attr.setXYZ(n++,x-m.sx,y,z-m.sz)
     attr.setXYZ(n++,x+m.sx,y,z+m.sz)
     attr.setXYZ(n++,x+.018*m.dx,y+m.w*2.8*(1-2*u),z+.018*m.dz)
   }
   attr.needsUpdate=true
 }
 geometryAt(0);geometry.computeBoundingSphere();geometry.boundingSphere!.radius+=1.6
 return {mesh,geometryAt}
}
export function waterGarden(parent:Group,f:Form){
 const body=new Form()
 for(const [p,h] of [[lake,.143],[basin,.233]] as const){
   surface(body,p,-.003)
   cope(f,p,h)
 }
 const mat=lagoon()
 const pool=new Mesh(groundUV(body.geometry()),mat)
 pool.name='park · water';pool.receiveShadow=true
 const jets=fountain()
 parent.add(pool,jets.mesh)
 // Thin ring highlights around the real water nozzles.
 const splash=new Form()
 for(const [radius,n] of [[3.7,24],[6.58,24]]){
   for(let i=0;i<n;i++){
    const a=i*tau/n
    if(Math.abs(Math.sin(a)-Math.cos(a))<.38)continue
    const x=-186.31+radius*Math.sin(a),z=180.15+radius*Math.cos(a)
    splash.column(x,z,[[-.02,.174],[.015,.141],[.032,.076]],0xb8c7b9,7)
   }
 }
 const tips=new Mesh(splash.geometry(),new MeshStandardMaterial({vertexColors:true,roughness:.22,metalness:.45}))
 tips.name='park · brass jets';parent.add(tips)
 let last=-1
 return (x:number,z:number,time:number,wet:number,night:number)=>{
   const d=Math.hypot(x+186,z-190)
   mat.roughness=.324-.102*wet
   mat.map!.offset.set((time*.039)%1,(time*.014)%1)
   jets.mesh.visible=d<294
   tips.visible=d<115
   jets.mesh.material.opacity=.51+.11*wet
   jets.mesh.material.color.setHex(night>.48?0x87c9ff:0xd8f0ff)
   if(jets.mesh.visible&&(d<70||Math.abs(last-time)>.084)){jets.geometryAt(time);last=time}
 }
}
