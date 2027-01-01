import {Matrix4,Vector3} from 'three'
import {type Loft,hash,seal,alloy,satin} from './parked-geometry.ts'
import {plateMounts,sedanReady} from '../actors/sedan.ts'
import {curbStyle} from './curb-style.ts'
import type {VehicleKind} from './parked.ts'

type Holder={face:number,z:number,y:number,w:number,h:number}
function mounts(kind:VehicleKind,style=0):Holder[]{
 if(kind==='scooter')return [{face:-1,z:-.929,y:.509,w:.17,h:.115}]
 if(sedanReady()){const {front,rear}=plateMounts(curbStyle(kind,style));return [{face:1,z:front+.008,y:.36,w:.46,h:.1},{face:-1,z:rear-.008,y:.55,w:.46,h:.1}]}
 const van=kind==='van',h=van?2.35:2.31
 return [
   {face:1,z:h+.058,y:van?.469:.493,w:.46,h:.1},
   {face:-1,z:-h-.029,y:van?.626:.562,w:.46,h:.1},
 ]
}
export function holders(g:Loft,kind:VehicleKind){
 for(const {face,z,y,w,h} of mounts(kind)){
   if(!g.mid){
     g.pad(seal,[0,y,z],[w,h,.023],.08,8)
     continue
   }
   g.pad(alloy,[0,y,z],[w+.007,h+.007,.022],.09,12)
   g.pad(0x0a0d10,[0,y,z+.009*face],[w,h,.013],.06,12)
   if(g.fine)for(const s of [-1,1])g.oval(satin(0xacb1b5),[s*(w*.5-.01),y,z+.017*face],[.003,.003,.002],6)
 }
}
// A deliberately fictional prefix and original open-stroke glyphs. The same
// seeded marks appear at both ends. No photograph or real plate is sampled.
const paths:Record<string,number[][][]>={
 M:[[[0,7],[0,0],[3,4],[6,0],[6,7]]],
 '◇':[[[3,0],[6,3.5],[3,7],[0,3.5],[3,0]]],
 '-':[[[1,3.5],[5,3.5]]],
 '0':[[[1,0],[5,0],[6,1],[6,6],[5,7],[1,7],[0,6],[0,1],[1,0]]],
 '1':[[[1,2],[3.5,0],[3.5,7]],[[1,7],[6,7]]],
 '2':[[[0,1],[1,0],[5,0],[6,1],[6,2.5],[0,6.5],[0,7],[6,7]]],
 '3':[[[0,0],[6,0],[3,3],[5,3],[6,4],[6,6],[5,7],[1,7],[0,6]]],
 '4':[[[4.7,7],[4.7,0],[0,4.5],[0,5],[6,5]]],
 '5':[[[6,0],[0,0],[0,3],[5,3],[6,4],[6,6],[5,7],[1,7],[0,6]]],
 '6':[[[5,.05],[3,0],[0,3],[0,6],[1,7],[5,7],[6,6],[6,4],[5,3],[0,3]]],
 '7':[[[0,0],[6,0],[2,7]]],
 '8':[[[1,3.5],[0,2.5],[0,1],[1,0],[5,0],[6,1],[6,2.5],[5,3.5],[1,3.5],[0,4.5],[0,6],[1,7],[5,7],[6,6],[6,4.5],[5,3.5]]],
 '9':[[[1,7],[3,7],[6,4],[6,1],[5,0],[1,0],[0,1],[0,3],[1,4],[6,4]]],
}
export function identifier(seed:number){
 const n=String(10000+hash(seed+491)%10000).slice(1)
 return 'M◇-'+n.slice(0,2)+'-'+n.slice(2)
}
export function strokes(kind:VehicleKind,seed:number,base:Matrix4,style=0){
 const chars=identifier(seed),bars:Matrix4[]=[]
 for(const {face,z,y,w} of mounts(kind,style)){
   const row=(text:string,h:number,spacing:number,offset=0)=>{
     const thick=h*.145
     for(let k=0;k<text.length;k++){
       const cx=spacing*(k-(text.length-1)*.5)
       for(const path of paths[text[k]]){
         for(let i=1;i<path.length;i++){
           const [a,b]=path[i-1],[c,d]=path[i]
           const x=face*(cx+((a+c)/2-3)*spacing*.103),dy=y+offset+(3.5-(b+d)*.5)*h/7
           const dx=(c-a)*spacing*.103*face,vy=(b-d)*h/7
           const bar=new Matrix4().makeRotationZ(Math.atan2(vy,dx))
           bar.scale(new Vector3(Math.hypot(dx,vy)+thick*.55,thick,1))
           bar.setPosition(x,dy,z+face*.018)
           bars.push(bar.premultiply(base))
         }
       }
     }
   }
   if(kind==='scooter'){
     row(chars.slice(0,2),.039,.035,.026)
     row(chars.slice(3),.039,.028,-.026)
   }else row(chars,.064,w*.116)
 }
 return bars
}
