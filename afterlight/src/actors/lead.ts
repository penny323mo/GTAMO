import {
  AdditiveBlending, Mesh, MeshDepthMaterial, MeshPhongMaterial, MeshStandardMaterial, SkinnedMesh,
  type Group, type Skeleton, type Texture,
} from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {inkMaterial} from './ink.ts'
import {sculpt} from './sculpt.ts'
import {loadWardrobe} from './wardrobe.ts'
import {baseLook,type Look} from './appearance.ts'
import {bindHumanoid} from './humanoid.ts'
import {freeGroup} from '../render/geometry.ts'

import {attachFigure,type FigureFinish} from './figure-adapter.ts'

/** Standardise the character once for the street, the inspection camera and QA. */
export function fitLead(root:Group,cuts:Group[]=[],initial:Look=baseLook,finish:FigureFinish='ink',extra?:Group) {
  const guest=attachFigure(root,finish,extra)
  const rig=bindHumanoid(root)
  const skeletons=new Set<Skeleton>()
  root.userData.person=true
  const textures=new Set<Texture>()
  const wardrobe:SkinnedMesh[]=[]
  root.traverse(node=>{
    if(!(node instanceof SkinnedMesh))return
    const material=node.material as MeshStandardMaterial
    if(!(material instanceof MeshStandardMaterial))throw Error('角色材質不符 '+node.name)
    skeletons.add(node.skeleton)
    if(node!==guest)wardrobe.push(node)
    node.frustumCulled=false
    node.castShadow=!['Iris','Cornea','Eyelashes','Brows','Crown'].includes(node.name)
    node.receiveShadow=!['Iris','Cornea','Eyelashes'].includes(node.name)
    for(const t of [material.map,material.normalMap,material.roughnessMap]){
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
    if(finish==='ink')inkMaterial(node)
    else if(node.name!=='Cornea'){
      // Keep the original colour, tangent-space normal and alpha maps. In
      // overcast, back-light and interiors the same direct and sky light
      // now reach the face, hands, hair and cloth.
      material.emissive.set(0)
      material.toneMapped=true
      material.metalness=node.name==='CourierMetal'?material.metalness:0
      const skin=['Skin','BodySkin','Nape','Ears'].includes(node.name)
      if(skin)material.roughness=.68
      if(node.name==='Iris'||node.name==='Sclera')material.roughness=.42
      if(['Glint','Eyelashes','Brows','Corner'].includes(node.name)){
        material.transparent=true;material.depthWrite=false;node.renderOrder=node.name==='Glint'?3:4
      }
      node.receiveShadow=true
    }
  })
  const feet=[rig.joints['foot.L']!,rig.joints['foot.R']!]
  const maker=sculpt(root,cuts,finish!=='ink')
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
  let accepted=false
  function editing(edit:boolean){
    if(!guest||accepted)return
    const changed=guest.visible===edit
    guest.visible=!edit
    for(const part of wardrobe)part.visible=edit
    if(edit)maker.apply(maker.look)
    else for(const cut of cuts)cut.visible=false
    if(changed){rig.reset();maker.align()}
  }
  editing(false)
  let disposed=false
  const jointCount=new Set(Array.from(skeletons).flatMap(s=>s.bones)).size
  return {...rig,feet,jointCount,editing,
    // Only the creator's successful finish path can commit a preview.
    // Closing the portrait or cancelling an edit leaves the guest selected.
    acceptLook(){if(guest&&!guest.visible)accepted=true},
    get finish():FigureFinish{return accepted?'natural':finish},
    get hasFingers(){return !guest?.visible||finish!=='tee'},
    get partCount(){return guest?.visible?1:wardrobe.length},
    dress(value:Look){maker.apply(value);if(guest?.visible)editing(false)},
    get look(){return maker.look},
    get visibleCuts(){return guest?.visible?0:maker.visibleCuts},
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

export async function loadLead(url='./assets/long.glb',finish:FigureFinish='ink'){
  const loader=new GLTFLoader()
  const selection=loadWardrobe(finish).then(async ({look,finish})=>{
    const extra=finish==='tee'||finish==='casual'?await loader.loadAsync('./assets/'+finish+'.glb'):undefined
    return {look,finish,extra}
  })
  const [gltf,cuts,choice]=await Promise.all([loader.loadAsync(url),loader.loadAsync('./assets/cuts.glb'),selection])
  return fitLead(gltf.scene,cuts.scenes,choice.look,choice.finish,choice.extra?.scene)
}
export type Lead=ReturnType<typeof fitLead>
