import {Mesh,MeshStandardMaterial} from 'three'
import {Form,random,type V} from './furnish-form.ts'
import {mappedWest} from './roma-west-profile.ts'
import {hedgeLeaves,type Clipped} from '../city/leaf-sprays.ts'
import type {Obstacle} from '../sim/physics.ts'
import type {Road} from '../world/types.ts'

// Mean centre of the opposed carriageways. 5171899570–71 and 5171899568–69
// give the two crossing axes. Leave them and the eastbound lane unobstructed.
export const westAxis=(z:number)=>-5.015+z*.00432
export const beds=[[-63.34,-15.94],[-11.64,-5.86],[5.03,9.01],[13.35,60.37]]
export function inWestMedian(x:number,z:number){
 return z> -64.5&&z<61.6&&Math.abs(x-westAxis(z))<1.68
}

function clipped(f:Form,x:number,z:number,length:number,random:()=>number){
 const h=.721,leafy=typeof document!=='undefined'
 f.casting(x,z,[[-.027,2.66,length,.63],[.19,2.66,length,.63],[.242,2.59,length-.066,.61]],0x76746b)
 f.casting(x,z,[[.236,2.45,length-.16,.57],[.28,2.43,length-.18,.56]],0x463628)
 f.casting(x,z,[[.261,2.38,length-.28,.57],[.468,2.28,length-.39,.53],[.503,2.19,length-.47,.50]],leafy?0x16260f:0x22431e)
 f.casting(x,z,[[.474,1.86,length-.74,.5],[h-.041,1.79,length-.79,.48],[h,1.65,length-.86,.45]],leafy?0x1d3112:0x366523)
 // Groups of sprigs along the crown and shoulders of the clipped hedge.
 // Each bears two folded, two-tone leaves. A narrower end follows the kerb.
 if(!leafy)for(let i=0;i<length*19;i++){
   const u=(random()-.5)*(length-.91),v=length*.5-.455-Math.abs(u)
   const lateral=(random()-.5)*2.19*Math.min(1,.53+v*1.54)
   const step=Math.abs(lateral)>.876||v<.024
   const y=(step?.503:h)+random()*.064-.016,a=random()*6.28
   const c=random()<.33?0x578133:step?0x355726:0x437528
   for(const side of [-1,1]){
     const p:V=[x+lateral,y-.063,z+u],r=.079+random()*.074
     const tx=Math.cos(a)*r*side,tz=Math.sin(a)*r*side
     const q:V=[p[0]+tx,y,p[2]+tz]
     f.quad(p,[p[0]+tx*.34-tz*.38,y-.025,p[2]+tz*.34+tx*.38],q,
       [p[0]+tx*.71+tz*.31,y+.014,p[2]+tz*.71-tx*.31],c,.74+random()*.49)
   }
 }
}

export function createWestRefuge(roads:Road[]){
 const way=(id:number,node:number)=>roads.some(r=>r.id===id&&r.width===6.95&&r.layer===0&&
    !r.tunnel&&!r.bridge&&r.nodes.includes(node))
 if(!roads.some(mappedWest)||!way(173873588,5171899571)||!way(41896782,5171899570))return
 const f=new Form(),rng=random(533034775),colliders:Obstacle[]=[]
 for(const [a,b] of beds){
   const z=(a+b)*.5,x=westAxis(z),depth=b-a
   clipped(f,x,z,depth,rng)
   colliders.push({x,z,yaw:Math.atan(.00432),width:2.61,depth:depth-.13,height:.76,vault:true})
 }
 for(const [mid,slope] of [[-13.8,-.028],[11.185,-.005]]){
   for(const side of [-1,1])for(const t of [-1.63,-.72,1.47]){
     const x=westAxis(mid)+side*1.03,z=mid+t+side*slope
     f.column(x,z,[[0,.081],[.042,.087],[.083,.072],[.74,.068],[.76,.078],[.785,.076],[.802,.054]],0x16544e,9)
     f.column(x,z,[[.798,.056],[.815,.037],[.82,.004]],0x316961,9)
     colliders.push({x,z,width:.153,depth:.153,height:.82,yaw:0})
   }
 }
 const mesh=new Mesh(f.geometry(),new MeshStandardMaterial({vertexColors:true,roughness:.91}))
 mesh.name='Marques · planted crossing islands'
 mesh.castShadow=mesh.receiveShadow=true
 if(typeof document!=='undefined'){
   const shapes:Clipped[]=beds.flatMap(([a,b])=>{const at={x:westAxis((a+b)/2),z:(a+b)/2,yaw:Math.atan(.00432)};return [{...at,run:(b-a)/2-.19,half:1.22,low:.25,high:.5,under:.93},{...at,run:(b-a)/2-.4,half:.975,low:.5,high:.72}]})
   mesh.add(hedgeLeaves(shapes,90211,32))
 }
 return {mesh,colliders}
}
