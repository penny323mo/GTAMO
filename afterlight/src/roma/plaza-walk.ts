import {Group,Mesh,ShapeUtils,Vector2} from 'three'
import type {Point} from '../world/types.ts'
import type {Obstacle} from '../sim/physics.ts'
import {Form,tau,random,type V} from './furnish-form.ts'
import {gardenPaving} from './plaza-garden-ground.ts'
import {driveWalks} from './plaza-drives.ts'
import {parkPaths} from './plaza-green.ts'
import {groundUV,calcada,lawnMaterial,type Patch} from './plaza-stone.ts'
import {awayFromDeck} from './plaza-profile.ts'

export function area(f:Form,points:Point[],h:number,c:number){
 const ids=points.map(([x,z])=>f.vertex([x,h,z],c))
 for(const [a,b,d] of ShapeUtils.triangulateShape(points.map(p=>new Vector2(...p)),[]))f.tri(ids[d],ids[b],ids[a])
}
export function path(f:Form,line:Point[],width:number,h:number,c:number){
 const half=width*.5
 let u:V|undefined,v:V|undefined
 for(let i=0;i<line.length;i++){
   const [x,z]=line[i],a=line[Math.max(0,i-1)],b=line[Math.min(line.length-1,i+1)]
   const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1
   const dx=(a[1]-b[1])*half/l,dz=(b[0]-a[0])*half/l
   const p:V=[x+dx,h,z+dz],q:V=[x-dx,h,z-dz]
   if(u&&v)f.quad(u,p,q,v,c)
   u=p;v=q
 }
}
function plaza(f:Form,h:number,x:number,z:number,r:number){
 const p:Point[]=[],q:Point[]=[]
 for(let i=0;i<=72;i++){
  const a=tau*i/72,u=Math.cos(a),v=Math.sin(a)
  if(i!==72)p.push([x+u*r,z+v*r])
  q.push([x+u*(r-.43),z+v*(r-.43)])
 }
 area(f,p,h,0xe4dccb);path(f,q,.32,h+.003,0x4f5450)
 for(let i=0;i<8;i++){
   const point=(k:number,d:number):Point=>[x+d*Math.cos((i+k)*tau/8),z+d*Math.sin((i+k)*tau/8)]
   area(f,[point(-.5,.13*r),point(0,.78*r),point(.5,.13*r),point(0,.083*r)],h+.004,i%2?0x65635d:0x8f836b)
 }
}
export function bench(form:Form,x:number,z:number,side:number){
 const iron=0x32433c,wood=0x814931
 for(const end of [-.781,.781]){
   const p=z+end
   for(const k of [-1,1])form.block(x+.196*k,.222,p,.054,.444,.097,iron)
   form.block(x,.408,p,.612,.069,.088,iron)
   form.pipe([x+side*.18,.374,p],[x+side*.33,.93,p],.034,.035,iron,6)
   form.line([[x-side*.19,.388,p],[x-side*.19,.68,p],[x+side*.267,.68,p]],.028,iron,6)
 }
 for(let k=0;k<5;k++)form.block(x-.216+.107*k,.48,z,.091,.058,2.035,k%2?0x91543a:wood)
 for(let k=0;k<4;k++)form.block(x+(.19+k*.028)*side,.569+k*.101,z,.049,.091,2.034,k%2?wood:0x8b543b)
}
export function streetLamp(body:Form,glass:Form,x:number,z:number){
 body.column(x,z,[[0,.134],[.143,.135],[.213,.101],[.56,.094],[.72,.063],[3.307,.046],[3.391,.104],
   [3.469,.113],[3.531,.168]],0x30413b,9)
 glass.column(x,z,[[3.53,.146],[3.772,.219],[3.846,.198]],0xe3e1c6,9)
 body.column(x,z,[[3.856,.237],[3.919,.242],[4.077,.064],[4.182,.024]],0x24302a,10)
 for(let i=0;i<4;i++){
   const a=i*Math.PI/2
   body.pipe([x+Math.sin(a)*.16,3.494,z+Math.cos(a)*.16],[x+Math.sin(a)*.228,3.859,z+Math.cos(a)*.228],.013,.011,0x35403d,5)
 }
}
export function gardens(parent:Group,metal:Form,lens:Form,colliders:Obstacle[],planting:Patch){
 const stone=new Form(),grass=new Form(),rng=random(35)
 const green=0xf6ffec
 area(grass,[[-214.8,-143.2],[-161.3,-143.2],[-161.3,140.4],[-214.6,140.5]],-.0151,green)
 area(grass,[[-216.9,163.2],[-155.5,163.2],[-155.5,224.8],[-217.2,224.8]],-.0151,0xfff7df)
 for(const {id,points,width} of parkPaths){
   path(stone,points,width,-.006-(id%17)*.00023,0xe0d9d1)
   if(width<4)continue
   for(const dir of [-1,1]){
    const edge=points.map(([x,z]):Point=>[x+dir*(width/2-.14),z])
    path(stone,edge,.196,.001,0x646561)
   }
 }
 // New paving meets the existing carriageway but never crosses either one-way lane.
 for(const [z,depth] of [[-148.21,5.6],[144.72,1.88],[164.96,5.1],[225.39,2.53]]){
   path(stone,[[-218,z],[-155,z]],depth,-.0015,0xe3ddce)
   path(stone,[[-217.4,z-.29],[-156,z-.29]],.31,.001,0xdeaa37)
 }
 path(stone,[[-199.04,142.93],[-171.57,142.93]],2.714,.003,0xf2ebdd)
 path(stone,[[-185.45,141.61],[-185.45,145.47]],6.36,.007,0xf6efe2)
 for(const side of [-1,1])path(stone,[[-185.45+side*2.72,141.78],[-185.45+side*2.72,145.47]],.104,.012,0x65635b)
 driveWalks(stone,metal,lens,colliders)
 gardenPaving(stone)
 plaza(stone,.001,-186.23,-78.01,7.22)
 for(const side of [-1,1]){
   for(const z of [-127,-102,-62,-24,1.4,19.5,56.6,80]){
     const x=-186+.0035*z+side*3.45
     bench(metal,x,z,side)
     colliders.push({x,z,width:.686,depth:2.056,height:.943,yaw:0})
   }
   for(const z of [-132,-108,-91,-54,-35,-11,12,25,49,65,84,169,191,213]){
     const x=(z>150?-186.19:-186+.0035*z)+(z>150?17.1:3.216)*side
     if(!awayFromDeck(x,z,.35))continue
     streetLamp(metal,lens,x,z)
     colliders.push({x,z,width:.216,depth:.216,height:4.14,yaw:0})
   }
 }
 // A low, dark outer stone frame and the pale walk inside it.
 for(const x of [-214.39,-159.12])for(let k=0;k<143;k++){
   const z=-141.3+2*k
   if(Math.abs(z)>40&&Math.abs(z)<131)continue
   if([36,94,133,-41,-78,-101].some(p=>Math.abs(z-p)<3.11))continue
   const colour=rng()>.5?0x9e9889:0x898783
   if(x===-159.12&&z> -37.8&&z<40)continue
   metal.block(x,.093,z,.318,.19,1.987,colour,.305,1.98)
 }
 const grassMesh=new Mesh(groundUV(grass.geometry()),lawnMaterial(planting))
 grassMesh.name='park · lawns';grassMesh.receiveShadow=true
 const tiled=new Mesh(groundUV(stone.geometry()),calcada())
 tiled.name='park · calçada';tiled.receiveShadow=true
 parent.add(grassMesh,tiled)
 return tiled.material
}
