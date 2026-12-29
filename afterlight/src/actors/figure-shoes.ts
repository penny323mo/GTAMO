import {Matrix4,Vector3,type SkinnedMesh} from 'three'

const smooth=(u:number)=>u<=0?0:u>=1?1:u*u*(3-2*u)

/** A shoe flexes over the ball of the foot. Neither calf should drag
 * the heel of an otherwise stationary planted shoe. Preserve the authored
 * silhouette, normals and upper cuff, fitting weights in bind space once. */
export function fitShoeWeights(mesh:SkinnedMesh){
  const {position,skinIndex,skinWeight}=mesh.geometry.attributes
  const index=skinIndex.clone(),weight=skinWeight.clone()
  const bones=mesh.skeleton.bones
  const sides=['Left','Right'].map(side=>{
    const id=(part:string)=>bones.findIndex(b=>b.name===side+part)
    const leg=id('Leg'),foot=id('Foot'),toe=id('ToeBase')
    if(Math.min(leg,foot,toe)<0)throw Error('Street shoe bones missing')
    const ball=new Vector3().setFromMatrixPosition(new Matrix4().copy(mesh.skeleton.boneInverses[toe]).invert())
    return {leg,foot,toe,ball}
  })
  for(let i=0;i<position.count;i++){
    const y=position.getY(i)
    if(y>=.135)continue
    const {leg,foot,toe,ball}=sides[position.getX(i)>0?0:1]
    let shin=0,front=0,total=0
    for(let k=0;k<4;k++){
      const joint=index.getComponent(i,k),w=weight.getComponent(i,k)
      if(joint===leg)shin+=w
      else if(joint===toe)front+=w
      else if(joint!==foot)continue
      total+=w
    }
    if(total<.9999)continue
    const cuff=smooth((y-.050)/.085)
    const bend=smooth((position.getZ(i)-ball.z)/.042)
    const s=shin*cuff,t=front*cuff+bend*(1-cuff)
    index.setXYZW(i,foot,toe,leg,0)
    weight.setXYZW(i,1-s-t,t,s,0)
  }
  mesh.geometry.setAttribute('skinWeight',weight)
  mesh.geometry.setAttribute('skinIndex',index)
}

export function shoePatch(mesh:SkinnedMesh|undefined,side:'L'|'R',ankle:Vector3){
  if(!mesh?.isSkinnedMesh)return {width:.065,heel:.095,toe:.20}
  const p=mesh.geometry.attributes.position
  let width=0,heel=0,toe=0
  for(let i=0;i<p.count;i++){
    if(p.getY(i)>.045||(p.getX(i)>0)!==(side==='L'))continue
    width=Math.max(width,Math.abs(p.getX(i)-ankle.x))
    heel=Math.max(heel,ankle.z-p.getZ(i))
    toe=Math.max(toe,p.getZ(i)-ankle.z)
  }
  return {width,heel,toe}
}
