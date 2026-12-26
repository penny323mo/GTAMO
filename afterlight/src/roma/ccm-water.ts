import {
  BufferGeometry,DoubleSide,DynamicDrawUsage,Float32BufferAttribute,Group,Mesh,MeshBasicMaterial,MeshStandardMaterial,
  Sphere,Vector3
} from 'three'
import {Form,random,tau,type V} from './furnish-form.ts'

/** Water garden by the public footpath. Only the planters and sprays are
 * modelled. The installed sculptural work is outside this reconstruction. */
function bay(f:Form,x:number,z:number,rng:()=>number){
 const stone=0x998f7e
 f.block(x,.024,z,1.65,.231,2.26,stone)
 f.block(x,.144,z,1.716,.115,2.33,0xb1a897)
 f.block(x,.224,z,1.477,.061,2.093,0x534632)
 for(const sign of [-1,1]){
   f.block(x+sign*.783,.249,z,.158,.12,2.338,0xe1d8c3)
   f.block(x,.247,z+sign*1.096,1.421,.111,.138,0xe8ddc9)
 }
 const wood=0x584332
 f.pipe([x,.25,z],[x+.068,1.25,z-.024],.095,.059,wood,8,false)
 for(let j=0;j<7;j++){
   const a=tau*j/7
   f.pipe([x+.048,.76+rng()*.36,z],[x+.37*Math.sin(a),1.63+rng()*.58,z+.37*Math.cos(a)],.042,.019,wood,6,false)
 }
 // A layered crown of broad, slightly cupped leaves. Denser shade below the outer shoots.
 for(let row=0;row<13;row++){
   const t=(row+.46)/13,y=.964+t*2.98
   const radius=.903*Math.pow(Math.sin(t*Math.PI),.436)*(1.127-.31*t)
   const n=Math.max(12,Math.round(radius*37))
   for(let k=0;k<n;k++){
     const a=tau*(k+rng()*.58)/n,c=Math.cos(a),s=Math.sin(a)
     const reach=radius*(.906+.192*rng())
     const p=(r:number,d:number,h:number):V=>[x+.05+c*r-s*d,y+h,z+s*r+c*d]
     const gain=.46+.41*t+.43*rng()+.08*s
     const ink=k%3?0x39612b:0x568442
     const v=rng()*.118
     const a0=p(reach*.64,0,-.243),end=p(reach+.049,.033,.301+v)
     f.quad(a0,p(reach,-.151,-.012),end,p(reach,.153,v),ink,gain)
     f.quad(p(reach*.79,.09,-.039),p(reach+.111,.02,.157),p(reach+.122,.058,.281+v),p(reach+.108,.124,.136),0x62814a,gain)
   }
 }
 for(let i=0;i<119;i++){
   const cx=x+(rng()-.5)*1.39,cz=z+(rng()-.5)*2.093
   const a=rng()*tau,r=.147+rng()*.111,c=r*Math.cos(a),s=r*Math.sin(a),h=.365+rng()*.178
   f.quad([cx,.252,cz],[cx+.86*c-.4*s,h-.038,cz+.86*s+.4*c],[cx+c,h,cz+s],
     [cx+.68*c+.47*s,h+.044,cz+.68*s-.47*c],i%3?0x83a442:0x527636,.73+rng()*.42)
 }
}
function plumes(){
 const rng=random(402296681)
 const drops=Array.from({length:3600},(_,i)=>{
   // Same five rings and twelve brass tips as the ground hardware.
   const z0=1.88+5.4+(i%5)*13.7
   const a=tau*(Math.floor(i/5)%12)/12,c=Math.cos(a),s=Math.sin(a)
   const h=.31+.61*rng(),fall=Math.sqrt(9.81/(8*h))
   const reach=.392+rng()*.485
   return {x:155.5+.78*c,z:z0+.78*s,dx:-c*reach+(rng()-.5)*.35,dz:-s*reach+(rng()-.5)*.35,fall,
      phase:rng(),h,width:.012+rng()*.022}
 })
 const g=new BufferGeometry()
 const p=new Float32BufferAttribute(new Float32Array(drops.length*9),3).setUsage(DynamicDrawUsage)
 g.setAttribute('position',p)
 g.boundingSphere=new Sphere(new Vector3(155.8,.48,37.7),31)
 const m=new MeshBasicMaterial({color:0xe7f8fa,transparent:true,opacity:.68,depthWrite:false,side:DoubleSide})
 const spray=new Mesh(g,m)
 spray.name='文化廣場 · spray'
 function pulse(t:number,wet:number){
   m.opacity=.646+.08*wet
   for(let i=0;i<drops.length;i++){
     const d=drops[i]
     const u=(d.phase+t*d.fall)%1
     const x=d.x+d.dx*u,z=d.z+d.dz*u
     const amount=.88+.108*Math.sin(2.6*t+d.z*.87)
     const y=.096+4*u*(1-u)*d.h*amount
     const w=d.width*(.81+.39*u)
     const sx=(i%2?.96:.18)*w,sz=(i%2?-.18:.96)*w
     p.setXYZ(i*3,x-sx,y,z-sz)
     p.setXYZ(i*3+1,x+sx,y,z+sz)
     p.setXYZ(i*3+2,x+.055*d.dx,y+w*(1.15+3.62*Math.abs(1-2*u)),z+.055*d.dz)
   }
   p.needsUpdate=true
 }
 return {spray,pulse}
}
export function waterCourt(parent:Group){
 const f=new Form(),rng=random(485141927)
 for(let i=0;i<10;i++)bay(f,153.77+.028*i,6.18+i*6.977,rng)
 const fixtures=new Mesh(f.geometry(),new MeshStandardMaterial({vertexColors:true,roughness:.866,side:DoubleSide}))
 fixtures.name='文化廣場 · planters'
 fixtures.castShadow=fixtures.receiveShadow=true
 const {spray,pulse}=plumes()
 parent.add(fixtures,spray)
 let last=-Infinity
 return (camera:Vector3,time:number,wet:number)=>{
   const d=Math.hypot(camera.x-155,Math.max(0,Math.abs(camera.z-37)-34))
   fixtures.visible=d<223
   fixtures.castShadow=d<59
   spray.visible=d<119
   if(spray.visible&&(d<45||Math.abs(time-last)>.053)){
     pulse(time,wet);last=time
   }
 }
}
