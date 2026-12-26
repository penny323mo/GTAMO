import R from '@dimforge/rapier3d-compat'
import {cuts,eastReturn,roadEdge,sideSign,westReturn} from '../roma/road-profile.ts'

type Floor=(x:number,z:number)=>number|undefined
/** A narrow collision skin through the real crossing cuts and garage ramps.
 * At a kerb both levels must coexist under a tilted body. Sampling only the
 * centre lets the uphill end sink into the pavement when the centre rolls off. */
export function installKerb(world:R.World,ground:Floor){
  const xyz:number[]=[],tri:number[]=[]
  for(const side of ['north','south'] as const){
    const sign=sideSign(side),knots=new Set([westReturn,eastReturn])
    for(let x=4;x<=133.5;x+=.5)knots.add(x)
    for(const c of cuts[side])for(const x of [c.start,c.low,c.high,c.end])knots.add(x)
    const depths=[-.012,.001,.018,.375,.82]
    let last=-1
    for(const x of [...knots].sort((a,b)=>a-b)){
      const z=roadEdge(x,side),start=xyz.length/3
      for(const d of depths){
        const v=z+sign*d
        xyz.push(x,ground(x,v)??0,v)
      }
      if(last>=0)for(let j=1;j<depths.length;j++){
        const k=last+j-1,i=start+j-1
        if(sign>0)tri.push(k,k+1,i,i,k+1,i+1)
        else tri.push(k,i,k+1,i,i+1,k+1)
      }
      last=start
    }
  }
  world.createCollider(R.ColliderDesc.trimesh(new Float32Array(xyz),new Uint32Array(tri),
    R.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(.57).setCollisionGroups((0x40<<16)|0x3f))
}
/** Lower the moving support just beneath the fixed skin when both surfaces
 * would otherwise touch. Elsewhere a per-body ground query follows the map. */
export function supportHeight(x:number,z:number,y:number){
  if(x<westReturn+.68||x>eastReturn-.68)return y
  const side=z<0?'north':'south',d=(z-roadEdge(x,side))*sideSign(side)
  return d>=0&&d<.111?Math.min(y,0):y
}
