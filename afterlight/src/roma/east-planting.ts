import {warmOnArrival} from '../render/arrival-view.ts'
import {Color,DoubleSide,Group,InstancedMesh,Matrix4,MeshStandardMaterial,Sphere,Vector3} from 'three'
import type {Obstacle} from '../sim/physics.ts'
import {treeModel,sprayTexture} from './furnish-trees.ts'

/** Estimate based on the tree row in the museum's exterior view. Keep the
 * real OSM access lane, ramp, stairs and south approach free of trunks. */
export function planting(root:Group,colliders:Obstacle[]){
  const row=[[156.82,108,1.22],[156.72,123.6,1.33],[156.91,137.9,1.18],
    [156.76,168.42,1.2],[156.82,181.95,1.35],[156.95,198.91,1.22]]
  const {trunk,twigs,inner,sprays,outer}=treeModel(2,false)
  twigs.dispose();sprays.dispose();outer.dispose()
  const leafMask=sprayTexture()
  const wood=new InstancedMesh(trunk,new MeshStandardMaterial({vertexColors:true,roughness:.96}),row.length)
  const leaf=new InstancedMesh(inner,new MeshStandardMaterial({vertexColors:true,side:DoubleSide,
    roughness:.94,envMapIntensity:.22,alphaMap:leafMask,alphaTest:.35}),row.length)
  wood.name='east:gallery-trunk';leaf.name='east:gallery-leaf'
  warmOnArrival(wood,leaf)
  const mat=new Matrix4(),scale=new Vector3(),shade=new Color()
  row.forEach(([x,z,size],i)=>{
    mat.makeRotationY(-1.5+Math.cos(i*1.69)*.38)
      .scale(scale.set(size*1.52,size*1.19,size*1.38)).setPosition(x,0,z)
    shade.setRGB(.91+.089*Math.sin(i*9),.93+.089*Math.cos(i*3),.91+.089*Math.cos(i*5))
    for(const mesh of [wood,leaf]){mesh.setMatrixAt(i,mat);mesh.setColorAt(i,shade)}
    colliders.push({x,z,width:.51,depth:.53,height:2.95,yaw:0})
  })
  for(const mesh of [wood,leaf]){
    mesh.castShadow=mesh.receiveShadow=true;mesh.computeBoundingBox()
    mesh.boundingSphere=mesh.boundingBox!.getBoundingSphere(new Sphere());root.add(mesh)
  }
  return {
    update(eye:Vector3,night:number,wet:number){
      const d=Math.hypot(eye.x-156.82,Math.max(0,108-eye.z,eye.z-199),eye.y*.65)
      leaf.visible=wood.visible=d<(leaf.visible?156:149)
      wood.material.roughness=.96-.27*wet;leaf.material.roughness=.94-.26*wet
      leaf.material.emissive.setHex(0x303b22).multiplyScalar(.022+.018*night)
    },
    dispose(){
      for(const mesh of [leaf,wood]){
        mesh.removeFromParent();mesh.dispose();mesh.material.dispose();mesh.geometry.dispose()
      }
      leafMask.dispose()
    },
  }
}
