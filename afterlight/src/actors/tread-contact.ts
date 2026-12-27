import {Vector3,type Object3D,type SkinnedMesh} from 'three'
import type {Motion,GroundSample} from './locomotion.ts'

// The top of the granite kerb is a step, not a slope passing through the
// ankle. Only inspect the shoe skin where the sole can straddle two levels.
export function bindTreads(root:Object3D){
  const mesh=root.getObjectByName('Trainers') as SkinnedMesh|undefined
  if(!mesh?.isSkinnedMesh)return
  const pos=mesh.geometry.attributes.position
  const points:{L:number[];R:number[]}={L:[],R:[]},v=new Vector3()
  for(let i=0;i<pos.count;i++){
    if(pos.getY(i)<.018)points[pos.getX(i)>0?'L':'R'].push(i)
  }
  return (motion:Motion,ground:GroundSample)=>{
    let ready=false,changed=false
    for(const s of ['L','R'] as const){
      const f=motion[s],{x,z}=f.previous
      const height=ground(x,z),radius=.32*motion.scale.z
      if(height==null)continue
      const lip=(a:number,b:number)=>Math.abs((ground(a,b)??height)-height)>.05
      if(!lip(x+radius,z)&&!lip(x-radius,z)&&!lip(x,z+radius)&&!lip(x,z-radius))continue
      // Refresh the attached skin's inverse bind as well as the bones.
      if(!ready){root.updateMatrixWorld(true);ready=true}
      let low=Infinity
      for(const index of points[s]){
        mesh.getVertexPosition(index,v).applyMatrix4(mesh.matrixWorld)
        const h=ground(v.x,v.z)
        if(h!=null)low=Math.min(low,v.y-h)
      }
      if(!Number.isFinite(low)||!f.planted&&low>=0||Math.abs(low)<.0001)continue
      const dy=-low/motion.scale.y
      f.sole.y+=dy;f.ankle.y+=dy
      f.previous.y-=low
      if(f.planted)f.anchor.y-=low
      changed=true
    }
    return changed
  }
}
