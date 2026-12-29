import {Color,Mesh,type Group,type MeshStandardMaterial,type SkinnedMesh} from 'three'
import {originalLook,palette,proportions,readLook,type Look} from './appearance.ts'
import {outlineFigure} from './ink.ts'
import {tailor} from './body.ts'

const facial=['face','eyes','nose','mouth','ears'] as const
type Part=SkinnedMesh & {material:MeshStandardMaterial}
type Delta=Record<string,string>
type Library=Record<typeof facial[number],(Delta|null)[]>
const decode=(b64:string)=>{
  const data=atob(b64)
  const a=new Uint8Array(data.length)
  for(let i=0;i<a.length;i++)a[i]=data.charCodeAt(i)
  if(a.length%14)throw Error('五官資料損壞')
  return new DataView(a.buffer)
}
function faces(root:Group){
  const library=root.userData.features as Library|undefined
  if(!library)return ()=>{}
  const table=new Map<string,DataView>()
  const closure=root.userData.closure as Library
  const parts=['Skin','Brows','Eyelashes','Iris','Cornea','Sclera','Glint','Ears','Corner','Mouth','BodySkin','Nape'].flatMap(name=>{
    const g=(root.getObjectByName(name) as Part).geometry
    const attributes=[{pos:g.attributes.position,nor:g.attributes.normal,morph:false}]
    const target=g.morphAttributes
    if(target.position&&target.normal)attributes.push({pos:target.position[0],nor:target.normal[0],morph:true})
    return attributes.map(({pos,nor,morph})=>({name,g,pos,nor,morph,base:pos.array.slice(),normals:nor.array.slice()}))
  })
  return (look:Look)=>{
    for(const {name,g,pos,nor,morph,base,normals} of parts){
      const p=pos.array,n=nor.array
      p.set(base);n.set(normals)
      for(const field of facial){
        const offsets=(morph?closure:library)[field][look[field]]?.[name]
        if(!offsets)continue
        const id=field+look[field]+name+Number(morph)
        if(!table.has(id))table.set(id,decode(offsets))
        const data=table.get(id)!
        for(let i=0;i<data.byteLength;i+=14){
          const at=data.getUint16(i,true)*3
          for(let j=0;j<3;j++){
            p[at+j]+=data.getInt16(i+2+j*2,true)*.000001
            n[at+j]+=data.getInt16(i+8+j*2,true)/16000
          }
        }
      }
      // Three packs relative targets into a separate GPU texture.
      if(morph)g.dispose()
      else g.normalizeNormals()
      pos.needsUpdate=true;nor.needsUpdate=true
    }
  }
}

function cloth(root:Group,natural:boolean){
  const part=(name:string)=>root.getObjectByName(name) as Part
  const satchel=part('CourierCanvas').geometry.attributes.color
  const bag=satchel.array.slice()
  const v=new Color()
  return (look:Look)=>{
    const {shirt,pants,shoes,bag:pack,skin,hairColor}=look
    const c=(key:number)=>palette.fabric[key][1]
    // Convert the painted base fabrics to comparable dye strengths in linear RGB.
    // The polo's median sRGB value is 146, the cargo weave is only 30/30/24.
    part('Polo').material.color.set(c(shirt)).multiplyScalar(2.83)
    part('Iris').material.color.set(palette.iris[look.iris][1]).multiply(new Color(5.7,3.8,1.15))
    part('Trousers').material.color.set(c(pants)).multiply(new Color(31,31,43))
    part('Trainers').material.color.set(c(shoes)).multiply(new Color(3.3,2.7,1.83))
    const tone=v.set(palette.skin[skin][1]).multiply(new Color(1.47,1.93,2.4))
    for(const name of ['Skin','Ears'])part(name).material.color.copy(tone)
    for(const name of ['BodySkin','Nape'])part(name).material.color.copy(tone).multiply(new Color(.89,.72,.61))
    for(const k of ['BodySkin','Nape','Skin','Ears']){
      const mat=part(k).material
      const face=k==='Skin'||k==='Ears'
      if(natural){
        mat.emissive.set(0)
      }else{
        mat.emissive.copy(mat.color).multiplyScalar(face?.53:.32)
        mat.color.multiplyScalar(face?.42:.61)
      }
    }
    const tint=v.set(palette.hair[hairColor][1]).multiply(new Color(97,173,121))
    part('Hair').material.color.copy(tint)
    part('Brows').material.color.set(0x352534)
    part('Brows').material.opacity=.99
    v.set(c(pack))
    for(let i=0;i<bag.length;i+=3){
      const r=bag[i],g=bag[i+1],b=bag[i+2]
      // Keep the woven dark strap, zipper teeth, furniture and watch distinct.
      if(r<g*1.62||g<b*1.14||r<.042)continue
      const intensity=(r*.63+.32*g+b*.05)*2.36
      satchel.setXYZ(i/3,v.r*intensity,v.g*intensity,v.b*intensity)
    }
    satchel.needsUpdate=true
    return part('Hair').material.color
  }
}

export function sculpt(root:Group,cuts:Group[],natural=false){
  const body=tailor(root)
  const modify=faces(root)
  const recolour=cloth(root,natural)
  const scalp=root.getObjectByName('Hair')!
  const head=root.getObjectByName('Head')!
  const styles:Group[]=[]
  const colour:MeshStandardMaterial[]=[]
  for(const [i,cut] of cuts.entries()){
    const key=i>=3?i+1:i
    head.add(cut)
    styles[key]=cut
    cut.visible=false
    cut.traverse(node=>{
      if(!(node instanceof Mesh))return
      const material=node.material as MeshStandardMaterial
      material.roughness=.87
      if(material.map)material.map.anisotropy=4
      colour.push(material)
      node.castShadow=node.receiveShadow=true
    })
  }
  const contours=natural?undefined:outlineFigure(root,cuts)
  let current:Look={...originalLook}
  let applied=false
  function apply(value:Look){
    const look=readLook(value)
    const shapeChanged=!applied||facial.some(k=>look[k]!==current[k])
    const bodyChanged=!applied||shapeChanged||look.build!==current.build||look.shoulders!==current.shoulders||look.muscle!==current.muscle
    if(shapeChanged)modify(look)
    if(bodyChanged){body.fit(look);contours?.()}
    if(!applied||look.height!==current.height)root.scale.setScalar(proportions(look).scale)
    const chosen=styles[look.hair]
    for(const cut of cuts)cut.visible=cut===chosen
    scalp.visible=!chosen
    const tint=recolour(look)
    for(const m of colour)m.color.copy(tint)
    current=look
    applied=true
  }
  return {
    apply,align:body.align,
    get look(){return current},
    get visibleCuts(){return Number(scalp.visible)+cuts.filter(c=>c.visible).length},
  }
}
