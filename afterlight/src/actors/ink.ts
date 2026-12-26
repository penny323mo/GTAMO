import {
  BackSide, Color, DoubleSide, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial,
  SkinnedMesh, type Group, type Material,
} from 'three'

/** Use separate artwork for facial lines. Ordinary metallic shading adds
 * hard specular lobes on the nose and buries the ink beneath the fringe. */
export function inkMaterial(node:Mesh){
  const old=node.material as MeshStandardMaterial
  const face=['Skin','Ears','Glint','Eyelashes','Brows','Iris','Sclera','Corner','Mouth','Nape','BodySkin']
  if(!face.includes(node.name))return
  if(['Skin','Ears','BodySkin','Nape'].includes(node.name)){
    // Keep a painted fill and let the moving light describe cheeks, elbows
    // and fingers without putting a hard specular lobe over the drawn eyes.
    node.material=new MeshLambertMaterial({name:node.name,map:old.map,emissiveMap:old.map,
      vertexColors:old.vertexColors,side:old.side,toneMapped:false})
    node.receiveShadow=false
    node.castShadow=true
    old.dispose()
    return
  }
  const line=['Glint','Eyelashes','Brows','Corner'].includes(node.name)
  const mat=new MeshBasicMaterial({name:node.name,map:old.map,vertexColors:old.vertexColors,
    transparent:line,depthWrite:!line,alphaTest:old.alphaTest,toneMapped:false,
    color:node.name==='Eyelashes'?0x241d2e:0xffffff,side:line?DoubleSide:old.side})
  node.material=mat
  if(line)node.renderOrder=node.name==='Glint'?3:4
  node.receiveShadow=false
  node.castShadow=node.name==='Skin'||node.name==='Nape'||node.name==='BodySkin'
  old.dispose()
}

function silhouette(mesh:Mesh,width:number,material:Material){
  const outline=mesh.clone(false)
  outline.name='Contour-'+mesh.name
  outline.geometry=mesh.geometry.clone()
  outline.material=material
  outline.castShadow=outline.receiveShadow=outline.frustumCulled=false
  outline.renderOrder=-1
  if(mesh instanceof SkinnedMesh)outline.morphTargetInfluences=mesh.morphTargetInfluences
  const {position,normal}=mesh.geometry.attributes,stroke=outline.geometry.attributes.position
  function expand(){
    const p=position.array,n=normal.array,d=stroke.array
    for(let i=0;i<p.length;i+=3){
      // Fade the ink along the join, where the adjacent head contour takes over.
      const scale=mesh.name==='BodySkin'?Math.min(1,Math.max(0,(1.488-p[i+1])/.058)):1
      for(let k=0;k<3;k++)d[i+k]=p[i+k]+n[i+k]*width*scale
    }
    stroke.needsUpdate=true
  }
  expand()
  mesh.add(outline)
  return expand
}
export function outlineFigure(root:Group,cuts:Group[]){
  const line=new MeshBasicMaterial({color:new Color(0x231d2a),side:BackSide,toneMapped:false})
  const update:(()=>void)[]=[]
  for(const [name,width] of Object.entries({Skin:.00056,Ears:.00058,Hair:.00071,Polo:.0011,Trousers:.00126,Trainers:.00115,BodySkin:.00081})){
    const mesh=root.getObjectByName(name) as Mesh
    update.push(silhouette(mesh,width,line))
  }
  for(const cut of cuts){
    const meshes:Mesh[]=[]
    cut.traverse(o=>{if(o instanceof Mesh)meshes.push(o)})
    for(const m of meshes)silhouette(m,.00074,line)
  }
  return ()=>{for(const expand of update)expand()}
}
