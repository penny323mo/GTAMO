import {figureSurface} from './figure-adapter.ts'
import {Quaternion,Vector3} from 'three'
import {Chain,type Body} from './encounter-pose-ik.ts'
import type {Vec3} from '../sim/physics.ts'

// A shoe leaves the footwell in car space and returns to a vertical body.
// Keep the measured tread on the same tilted deck during that change of axes.
export function exitFooting(actor:Body,car:Quaternion,at:Vec3){
  const {root,joints}=actor,hip=joints.pelvis!
  const shoes=figureSurface(root,'Trainers')
  if(!shoes?.isSkinnedMesh)return
  const ground=new Vector3(at.x,at.y,at.z)
  const normal=new Vector3(0,1,0).applyQuaternion(car)
  const pos=shoes.geometry.getAttribute('position')
  const legs=(['R','L'] as const).map(s=>{
    const thigh=joints[`thigh.${s}`]!,knee=joints[`knee.${s}`]!
    const joint=new Chain(hip.parent!,thigh,knee,joints[`foot.${s}`]!)
    const ids:number[]=[]
    for(let i=0;i<pos.count;i++)if(pos.getY(i)<.018&&(pos.getX(i)>0)===(s==='L'))ids.push(i)
    return {thigh,knee,joint,ids,land:s==='R'?.445:.665}
  })
  const v=new Vector3(),pole=new Vector3(),rise=new Vector3(),inverse=new Quaternion()
  return (t:number)=>{
    if(t<.445)return
    root.updateMatrixWorld(true)
    inverse.copy(root.quaternion).invert()
    for(const {thigh,knee,joint,ids,land} of legs){
      if(t<land)continue
      let low=Infinity
      for(const i of ids){
        shoes.getVertexPosition(i,v).applyMatrix4(shoes.matrixWorld)
        low=Math.min(low,v.sub(ground).dot(normal))
      }
      if(low>=0)continue
      joint.capture()
      rise.copy(normal).multiplyScalar(-low).applyQuaternion(inverse).divide(root.scale)
      pole.copy(knee.position).applyQuaternion(thigh.quaternion).applyQuaternion(hip.quaternion)
      joint.solve(joint.point.add(rise),joint.rotation,pole)
    }
  }
}
