import type {BufferGeometry,Matrix4} from 'three'
import type {Obstacle} from '../sim/physics.ts'

// Keep movement, vaults and vehicle physics on the original trunk. Rendered
// timber leans beyond it. Cache a few vertical sections of the actual mesh
// for the foot camera only. Keys die with the district's collider objects.
const forks=new WeakMap<Obstacle,Obstacle[]>()
export function cameraTrees(items:readonly Obstacle[]){
  const extras:Obstacle[]=[]
  for(const item of items){
    const volume=forks.get(item)
    if(volume)extras.push(...volume)
  }
  return extras
}

// Build once per mesh variant, before instancing. Include edge intersections
// at each slice boundary, since the largest branch can span several slices.
export function trunkProfile(mesh:BufferGeometry){
  const pos=mesh.getAttribute('position'),indices=mesh.index!.array
  // Local metres through the main fork. Use smaller slices as boughs
  // spread, before placing them with each instance’s non-uniform scale.
  const edges=[1.35,1.91,2.36,2.83,3.19,3.58,3.94]
  const slices=edges.slice(1).map((top,i)=>{
    const base=edges[i]
    let left=Infinity,right=-Infinity,front=Infinity,back=-Infinity
    function include(x:number,z:number){
      left=Math.min(x,left);right=Math.max(x,right)
      front=Math.min(z,front);back=Math.max(z,back)
    }
    for(let i=0;i<indices.length;i+=3)for(let k=0;k<3;k++){
      const a=indices[i+k],b=indices[i+(k+1)%3],y=pos.getY(a),v=pos.getY(b)
      if(y<base&&v<base||y>top&&v>top)continue
      const x=pos.getX(a),z=pos.getZ(a)
      if(y>=base&&y<=top)include(x,z)
      for(let side=0;side<2;side++){
        const level=side?top:base
        if((y-level)*(v-level)>=0)continue
        const t=(level-y)/(v-y)
        include(x+(pos.getX(b)-x)*t,z+(pos.getZ(b)-z)*t)
      }
    }
    return {x:(left+right)*.5,z:(front+back)*.5,width:right-left,depth:back-front,base,height:top-base}
  }).filter(slice=>slice.width>0&&slice.depth>0)
  return (item:Obstacle,matrix:Matrix4)=>{
    const e=matrix.elements,yaw=Math.atan2(-e[2],e[0]),sx=Math.hypot(e[0],e[2]),sz=Math.hypot(e[8],e[10])
    forks.set(item,slices.map(p=>({
      x:e[12]+e[0]*p.x+e[8]*p.z,z:e[14]+e[2]*p.x+e[10]*p.z,
      width:sx*p.width,depth:sz*p.depth,base:e[13]+e[5]*p.base,height:e[5]*p.height,yaw
    })))
  }
}
