import {Color,DoubleSide,Group,Mesh,MeshStandardMaterial,type Vector3} from 'three'
import {Form,type V} from '../roma/furnish-form.ts'
import {terrain} from '../roma/taipa-relief.ts'
import type {TaipaBackdrop} from '../world/district.ts'
import {clamp,type Point} from '../world/types.ts'

function land(b:Form,shore:Point[]){
 // Retain the measured coastline, including the inlets, without filling the
 // water between the island and the peninsula with a rectangular green floor.
 for(let k=1;k<shore.length;k++){
   const [a,c]=shore[k-1],[x,z]=shore[k]
   if(Math.hypot(a-x,c-z)>760)continue
   b.quad([a,-2,c],[x,-2,z],[x,4,z],[a,4,c],0x716e67)
   b.quad([a,4,c],[x,4,z],[x,4,4250],[a,4,4250],0x575745)
 }
 for(const {x,z,step,rows} of terrain){
   const n=rows[0].length,ids=rows.map((row,j)=>row.map((y,i)=>{
     const v=1+.122*Math.sin(x+i*6.45+j*14.4)
     return b.vertex([x+i*step,y||1.2,z+j*step],y>26?0x394b40:0x516258,v)
   }))
   for(let j=0;j<ids.length-1;j++)for(let i=0;i<n-1;i++){
     if(!(rows[j][i]||rows[j][i+1]||rows[j+1][i]||rows[j+1][i+1]))continue
     b.tri(ids[j][i],ids[j+1][i],ids[j][i+1])
     b.tri(ids[j+1][i],ids[j+1][i+1],ids[j][i+1])
   }
 }
}
function highRises(f:Form,d:TaipaBackdrop){
 for(const tower of d.towers){
   const {id,points,base}=tower,y=tower.height!
   let x=0,z=0
   for(const [a,b] of points){x+=a;z+=b}
   x/=points.length;z/=points.length
   const body=[0x878e93,0x899196,0x988f86,0x686d72,0x8c9187,0xa4968b][id%6]
   for(let i=0;i<points.length;i++){
     const [a,c]=points[i],[u,v]=points[(i+1)%points.length]
     const length=Math.hypot(a-u,c-v)
     if(length<.04)continue
     const q:V=[a,y,c],r:V=[u,y,v]
     const k=.79+.22*Math.abs(((c-v)+.23*(a-u))/length)
     f.quad([a,base,c],[u,base,v],r,q,body,k)
     const roofA:V=[a+(x-a)*.19,y+1.87,c+(z-c)*.19],roofB:V=[u+(x-u)*.19,y+1.87,v+(z-v)*.19]
     f.quad(q,r,roofB,roofA,0x999992)
     f.tri(f.vertex([x,y+1.87,z],0x7b7970),f.vertex(roofA,0x7b7970),f.vertex(roofB,0x7b7970))
     if(length>9&&y-base>=32){
       // Deep end bays and a parapet remain readable when the facade is only a few pixels across.
       const l=Math.max(.07,1.02/length),nx=(c-v)/length*.32,nz=(u-a)/length*.32
       for(const side of [-1,1]){
         const p=(t:number,h:number):V=>[a+t*(u-a)+side*nx,h,c+t*(v-c)+side*nz]
         f.quad(p(l,base+5),p(1-l,base+5),p(1-l,y-3.3),p(l,y-3.3),0x5f6e79,k)
       }
     }
   }
 }
}

/** Kilometer-scale silhouettes have a longer atmospheric path than the
 * streets. An explicit marine haze keeps their depth without near-road fog
 * turning the entire opposite bank into one solid screen colour. */
export function createBank(data?:TaipaBackdrop){
 const root=new Group()
 root.name='氹仔北岸 · Taipa'
 const batches:Mesh<ReturnType<Form['geometry']>,MeshStandardMaterial>[]=[]
 if(data?.shoreline.length){
   const terrainForm=new Form(),towerForm=new Form()
   land(terrainForm,data.shoreline);highRises(towerForm,data)
   for(const [i,b] of [terrainForm,towerForm].entries()){
     if(b.empty)continue
     const material=new MeshStandardMaterial({side:DoubleSide,vertexColors:true,roughness:.87,fog:false})
     const mesh=new Mesh(b.geometry(),material)
     mesh.name=i?'Taipa · tagged towers':'Taipa · survey ridges'
     batches.push(mesh);root.add(mesh)
   }
 }
 const blue=new Color(0x6c889b),grey=new Color(0x91a2a9),dark=new Color(0x1b2434)
 let released=false
 return Object.assign(root,{
   update(p:Vector3,night:number,wet:number){
     if(released)return
     root.visible=p.z<1505&&Math.abs(p.x)<2180&&p.z> -1130
     if(!root.visible)return
     const end=clamp((p.z-1050)/456,0,1),fog=clamp(wet*.876+end,0,1)
     for(const [i,o] of batches.entries()){
       const m=o.material
       m.color.setScalar((i?.62:.69)*(1-.79*fog)*(1-.55*night))
       m.emissive.copy(blue).lerp(grey,fog).lerp(dark,night)
       m.emissiveIntensity=(i?.37:.39)+fog*.57+night*.093
     }
   },
   dispose(){
     if(released)return
     released=true
     for(const b of batches){b.material.dispose();b.geometry.dispose()}
     batches.length=0;root.removeFromParent();root.clear()
   }
 })
}
