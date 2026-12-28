import {
  AdditiveBlending, Mesh, MeshDepthMaterial, MeshPhongMaterial, MeshStandardMaterial, SkinnedMesh,
  type Group, type Skeleton, type Texture,
} from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {inkMaterial} from './ink.ts'
import {sculpt} from './sculpt.ts'
import {loadLook} from './wardrobe.ts'
import {baseLook,type Look} from './appearance.ts'
import {bindHumanoid} from './humanoid.ts'
import {freeGroup} from '../render/geometry.ts'

/** Standardise the character once for the street, the inspection camera and QA. */
export function fitLead(root:Group,cuts:Group[]=[],initial:Look=baseLook) {
  const rig=bindHumanoid(root)
  const skeletons=new Set<Skeleton>()
  root.userData.person=true
  const textures=new Set<Texture>()
  const fitted=new Set<string>()
  root.traverse(node=>{
    if(!(node instanceof SkinnedMesh))return
    const material=node.material as MeshStandardMaterial
    if(!(material instanceof MeshStandardMaterial))throw Error('角色材質不符 '+node.name)
    skeletons.add(node.skeleton)
    fitted.add(node.name)
    node.frustumCulled=false
    node.castShadow=!['Iris','Cornea','Eyelashes','Brows','Crown'].includes(node.name)
    node.receiveShadow=!['Iris','Cornea','Eyelashes'].includes(node.name)
    for(const t of [material.map,material.normalMap]){
      if(t){textures.add(t);t.anisotropy=4}
    }
    if(node.name==='Cornea'){
      // Evaluate the specular lobe on the outer dome. The iris is lit by
      // its own diffuse shader. Eyelids occlude both via the depth buffer.
      node.material=new MeshPhongMaterial({name:'Cornea',color:0x000000,specular:0x8894aa,
        shininess:265,blending:AdditiveBlending,transparent:true,opacity:.21,depthWrite:false,fog:false})
      node.renderOrder=1
      material.dispose()
    }else if(node.name==='Hair'){
      material.roughness=.87
    }else if(node.name==='Brows'||node.name==='Eyelashes'){
      material.depthWrite=false
      node.renderOrder=2
    }
    inkMaterial(node)
  })
  const feet=[rig.joints['foot.L']!,rig.joints['foot.R']!]
  if(!['Polo','Skin','Hair','Iris','Cornea','Trousers','Trainers','CourierCanvas'].every(n=>fitted.has(n)))
    throw Error('角色模型不完整')
  const maker=sculpt(root,cuts)
  // Parenting the driver to a vehicle changes the shadow traversal order.
  // Give each rigid hair mesh a stable depth material so its mapped, two-
  // sided pass is ready on foot, before that first seat transition.
  const cutDepths:MeshDepthMaterial[]=[]
  for(const cut of cuts)cut.traverse(node=>{
    if(node instanceof Mesh&&node.castShadow&&!node.customDepthMaterial){
      const depth=new MeshDepthMaterial()
      node.customDepthMaterial=depth
      cutDepths.push(depth)
    }
    if('material' in node){
      const map=(node.material as MeshStandardMaterial).map
      if(map)textures.add(map)
    }
  })
  maker.apply(initial)
  let disposed=false
  const jointCount=new Set(Array.from(skeletons).flatMap(s=>s.bones)).size
  return {...rig,feet,jointCount,partCount:fitted.size,
    dress:maker.apply,get look(){return maker.look},get visibleCuts(){return maker.visibleCuts},
    reset(){rig.reset();maker.align()},
    dispose(){
    if(disposed)return
    disposed=true
    rig.dispose()
    for(const depth of cutDepths)depth.dispose()
    for(const s of skeletons)s.dispose()
    for(const t of textures){
      const bitmap=t.source.data
      if(typeof ImageBitmap!=='undefined'&&bitmap instanceof ImageBitmap)bitmap.close()
    }
    freeGroup(root)
  }}
}

export async function loadLead(url='./assets/long.glb'){
  const loader=new GLTFLoader()
  const [gltf,cuts,look]=await Promise.all([loader.loadAsync(url),loader.loadAsync('./assets/cuts.glb'),loadLook()])
  return fitLead(gltf.scene,cuts.scenes,look)
}
export type Lead=ReturnType<typeof fitLead>
