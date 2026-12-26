import type {BufferGeometry,MeshStandardMaterial} from 'three'
import {clamp} from './parked-geometry.ts'

/** Use the original indexed lamp lenses. The packed material slot selects
 * front, stop, indicator and reverse groups without a second copy of a face. */
export function optics(trim:MeshStandardMaterial,bike:boolean){
 const light=(name:string,color:number)=>{
   const mat=trim.clone()
   mat.name=name;mat.emissive.setHex(color);mat.emissiveIntensity=0
   return mat
 }
 const dipped=light('dipped',0xfff3d4),tail=light('tail',0xd7000a)
 const left=light('left',0xff8105),right=light('right',0xff8105)
 const reverse=bike?undefined:light('reverse',0xe4edff)
 const materials=[trim,dipped,tail,left,right]
 if(reverse)materials.push(reverse)
 let night=0,stopping=false
 function rear(){tail.emissiveIntensity=stopping?2.64:.38*night}
 return {
   split(g:BufferGeometry){
     const ix=g.getIndex()!.array,pos=g.getAttribute('position'),uv=g.getAttribute('uv'),rgb=g.getAttribute('color')
     const groups=materials.map(()=>[] as number[])
     for(let i=0;i<ix.length;i+=3){
       const v=ix[i],z=pos.getZ(v),slot=Math.floor(8*uv.getX(v))
       const front=z>(bike?.58:1.944),back=z<(bike?-.795:-1.26)
       let group=0
       // The same PBR slot also holds the badge and the dark surrounds.
       if(front&&(slot===7||slot===4&&pos.getY(v)>.54&&rgb.getX(v)>.04&&Math.abs(pos.getX(v))>(bike?.025:.32)))group=1
       if(back&&slot===5&&rgb.getX(v)>.71&&(!bike||pos.getY(v)<.82))group=2
       if(slot===6)group=pos.getX(v)>0?3:4
       if(back&&slot===7&&!bike)group=5
       groups[group].push(v,ix[i+1],ix[i+2])
     }
     let cursor=0
     groups.forEach((indices,index)=>{
       if(!indices.length)return
       ix.set(indices,cursor)
       g.addGroup(cursor,indices.length,index)
       cursor+=indices.length
     })
     return materials
   },
   update(n:number){
     night=clamp((n-.14)*3)
     dipped.emissiveIntensity=.032+2.34*night;rear()
   },
   sync(braking:boolean,speed:number,signal:number){
     stopping=braking
     left.emissiveIntensity=signal>0?2.62:0
     right.emissiveIntensity=signal<0?2.62:0
     if(reverse)reverse.emissiveIntensity=speed<-.08?1.83:0
     rear()
   },
   dispose(){for(const m of materials)if(m!==trim)m.dispose()},
 }
}
