import type {Material} from 'three'

// Only for opaque, independently owned ground batches. World-stable alpha
// hashing retains depth testing and avoids a transparent sort or shader
// switch as the camera turns back. Reuse the same meshes in both directions.
export function groundRange(full:number,limit:number,...parts:{visible:boolean;material:Material}[]){
 for(const part of parts)part.material.alphaHash=true
 return (d:number)=>{
  const t=Math.min(1,Math.max(0,(limit-d)/(limit-full)))
  const coverage=t*t*(3-2*t)
  for(const part of parts){
   part.visible=coverage>0
   part.material.opacity=coverage
  }
  return coverage>0
 }
}
