// Public works in progress. All dimensions in metres, +X towards Xian,
// +Z towards the waterfront. References and limitations in nape-offices.md.
import {Form,type V} from './furnish-form.ts'

export type Plate={x:number;z:number;w:number;d:number;levels:number}
export type Site={id:12|25;x:number;z:number;yaw:number;w:number;d:number;towers:Plate[]}
export const sites:Site[]=[
 {id:12,x:-293.2,z:115.515,yaw:-.00139,w:6480/56.5,d:56.5,towers:[
  {x:-31.25,z:-.2,w:39.4,d:43.8,levels:12},
  {x:30.65,z:1.13,w:32.8,d:49.1,levels:21}
 ]},
 {id:25,x:71.21,z:189.86,yaw:.00427,w:114.61,d:56.5,towers:[
  {x:-31.8,z:-.95,w:38.6,d:43.5,levels:12},
  {x:31.86,z:.65,w:39.2,d:46.3,levels:17}
 ]},
]
// Leave room inside the surveyed work area for cap returns and gate jambs.
export const inset=.97
export const floor=(i:number)=>i===0?0:5.95+3.945*(i-1)
export const forms=()=>({frame:new Form(),glass:new Form(),mesh:new Form(),detail:new Form(),lamps:new Form()})
export type Forms=ReturnType<typeof forms>
export function faces({x,z,w,d}:Omit<Plate,'levels'>){
 return [[0,1],[1,0],[0,-1],[-1,0]].map(([nx,nz])=>{
  const length=nx?d:w
  const point=(a:number,h:number,out:number):V=>[x+nx*(w/2+out)+nz*a,h,z+nz*(d/2+out)-nx*a]
  const bar=(f:Form,a:number,y:number,out:number,width:number,height:number,depth:number,c:number)=>{
   const [u,,v]=point(a,y,out)
   f.block(u,y,v,nx?depth:width,height,nx?width:depth,c)
  }
  const panel=(f:Form,a:number,b:number,low:number,high:number,out:number,c:number,gain=1)=>{
   f.quad(point(a,low,out),point(b,low,out),point(b,high,out),point(a,high,out),c,gain)
  }
  return {nx,nz,length,point,bar,panel}
 })
}
export function deck(f:Form,p:Plate,h:number,thick:number,lip:number,c:number){
 const w=p.w+lip*2,d=p.d+lip*2
 f.casting(p.x,p.z,[[h-thick,w-.12,d-.12,.56],[h-.076,w,d,.6],[h,w,d,.6]],c)
}
export function plant(f:Form,p:Plate,h:number){
 const {x,z,w,d}=p
 f.block(x,h+1.86,z,w*.43,3.72,d*.47,0xcaccbd)
 f.block(x,h+3.78,z,w*.44,.22,d*.48,0xeee9d9)
 f.block(x-.15*w,h+4.59,z+d*.084,4.7,1.46,7.32,0xb4beb7)
 for(let i=-1;i<=1;i++){
  f.block(x+4.46*i,h+4.55,z-5.05,3.91,1.4,4.44,0x89979b)
  f.column(x+4.46*i,z-5.05,[[h+5.22,1.55],[h+5.47,1.49]],0x3a4a51,8)
 }
}
