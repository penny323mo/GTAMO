import {
  BufferGeometry,Color,DoubleSide,StaticDrawUsage,Float32BufferAttribute,Group,InstancedMesh,
  Matrix4,MeshBasicMaterial,MeshStandardMaterial,Sphere,Vector3,
} from 'three'
import type {Material} from 'three'
import type {Building} from '../world/types.ts'
import type {Obstacle} from '../sim/physics.ts'
import {furnishingPlan} from './furnish-layout.ts'
import type {FurnishingKind,FurnishingOptions,Location} from './furnish-layout.ts'
import {Form} from './furnish-form.ts'
import {crownProfile,trunkProfile} from '../render/tree-lens.ts'
import {hardware,enamelTexture,enamelUV} from './furnish-hardware.ts'
import {soften,treeModel,leafCrown,sprayMaps,barkRelief} from './furnish-trees.ts'
import {sharedSprays} from '../city/leaf-sprays.ts'

export {furnishingEvidence,furnishingPlan,romaCurb} from './furnish-layout.ts'
export type {FurnishingOptions,Location,Side} from './furnish-layout.ts'

type Furnishings=Group&{
  colliders:Obstacle[]
  canopy:Obstacle[]
  lamps:Lamp[]
  update(camera:Vector3,night:number,wet:number):void
  dispose():void
}
const dimensions:Record<FurnishingKind,[number,number,number]>={
  tree:[.459,.459,2.69],sapling:[.909,.909,1.69],post:[.186,.186,.742],hydrant:[.59,.294,.846],
  bin:[.55,.59,.997],meter:[.21,.18,1.431],cabinet:[.927,.69,2.464],arm:[.213,.213,7.96],twin:[.24,.24,3.63],
}
type Pose={point:Location;transform:Matrix4;color:Color}
type InstanceSet={mesh:InstancedMesh;poses:Pose[];distance:number;active:boolean[]}
type Lamp={x:number;y:number;z:number;kind:'arm'|'twin'}
const saturation=(n:number)=>Math.max(0,Math.min(1,n))
function contact(){
  // Vertex alpha describes ground contact only. No texture, camera alignment or shadow billboard.
  const xyz:number[]=[],rgba:number[]=[],index:number[]=[],normal:number[]=[]
  const circles=[[.001,.54],[.49,.274],[1,0]]
  const steps=8
  for(let j=0;j<circles.length;j++)for(let i=0;i<steps;i++){
    const a=i*Math.PI*2/steps,[r,alpha]=circles[j]
    xyz.push(Math.cos(a)*r,.014,Math.sin(a)*r)
    normal.push(0,1,0);rgba.push(.017,.012,.007,alpha)
    if(j>0){const l=(j-1)*steps+i,r=(j-1)*steps+(i+1)%steps;index.push(l,r,l+steps,r,r+steps,l+steps)}
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(xyz,3))
  geo.setAttribute('normal',new Float32BufferAttribute(normal,3))
  geo.setAttribute('color',new Float32BufferAttribute(rgba,4))
  geo.setIndex(index);return geo
}
function placement(point:Location,kind:'base'|'arbor'|'shadow'):Pose{
  const {x,y,z,size,variant,yaw}=point,form=new Matrix4(),color=new Color()
  let w=size,h=size,d=size,angle=yaw
  if(kind==='arbor'){
    const t=Math.sin(variant*71.68),k=Math.sin(variant*167.83)
    angle+=.037*k;w*=1.11+.147*t;d*=.957+.062*k;h*=1+.068*k
    color.setRGB(.88+t*.093,.957+t*.081,.84+.063*k)
  }else if(kind==='shadow'){
    const [width,depth]=dimensions[point.kind]
    w=Math.min(1.07,width*.99+.196);d=Math.min(point.setback+.075,depth*.94+.186);h=1
    if(point.kind==='tree'){w=1.25;d=.737}
  }else{
    const shade=.956+.067*Math.sin(variant*143.41)
    color.setRGB(shade,shade,shade)
  }
  form.makeRotationY(angle).scale(new Vector3(w,h,d)).setPosition(x,y,z)
  return {point,transform:form,color}
}
function refresh(batch:InstanceSet,camera:Vector3,force=false){
  const {mesh,poses,distance,active}=batch
  let change=force
  for(let i=0;i<poses.length;i++){
    const p=poses[i].point,d=(p.x-camera.x)**2+(p.z-camera.z)**2+Math.max(0,camera.y-6)**2
    const range=distance+(active[i]?1.9:0)
    const on=d<range*range
    if(on!==active[i]){active[i]=on;change=true}
  }
  if(!change)return
  mesh.count=0
  for(let i=0;i<poses.length;i++)if(active[i]){
    mesh.setMatrixAt(mesh.count,poses[i].transform);mesh.setColorAt(mesh.count,poses[i].color);mesh.count++
  }
  mesh.visible=mesh.count>0
  if(!mesh.count)return
  mesh.instanceMatrix.needsUpdate=true
  mesh.instanceColor!.needsUpdate=true
  mesh.computeBoundingBox()
  mesh.boundingSphere=mesh.boundingBox!.getBoundingSphere(mesh.boundingSphere??new Sphere())
}

export function createFurnishings(buildings:Building[],options:FurnishingOptions&{claimed?:ReadonlySet<string>;extra?:Location[]}={}):Furnishings{
  const plan=furnishingPlan(buildings,options).concat(options.extra??[]).filter(p=>!options.claimed?.has(p.id)),root=new Group()
  root.name='roma:furnishings'
  const colliders:Obstacle[]=[],canopy:Obstacle[]=[],batches:InstanceSet[]=[],lamps:Lamp[]=[]
  if(!plan.length)return Object.assign(root,{colliders,canopy,lamps,update(){},dispose(){}})
  const enamel=enamelTexture(),finished=typeof document!=='undefined'
  const steel=new MeshStandardMaterial({vertexColors:true,metalness:.307,roughness:.58,envMapIntensity:.38,
    bumpMap:enamel,bumpScale:.006,roughnessMap:enamel})
  const timber=new MeshStandardMaterial({vertexColors:true,roughness:.979,envMapIntensity:.17})
  const relief=barkRelief()
  timber.aoMap=relief;timber.aoMapIntensity=.84;timber.bumpMap=relief;timber.bumpScale=.028
  const greenery=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.914,metalness:0,envMapIntensity:.14,
    emissive:0x334826,emissiveIntensity:.021})
  const {mask,veins,normals}=sprayMaps(finished),sprays=greenery.clone()
  sprays.alphaMap=mask;sprays.alphaTest=.396
  sprays.normalMap=normals;sprays.normalScale.setScalar(finished?1:1.55);sprays.aoMap=veins;sprays.aoMapIntensity=.74
  sprays.emissiveMap=veins;sprays.emissive.setHex(finished?0x6f9a2c:0x71864d)
  const leaf=finished?new MeshStandardMaterial({vertexColors:true,map:sharedSprays(),roughness:.93,color:0xd0d2b8,alphaTest:.42,alphaToCoverage:true,side:DoubleSide}):undefined
  const lens=new MeshStandardMaterial({vertexColors:true,roughness:.28,emissive:0xffdea8,emissiveIntensity:0})
  const shade=new MeshBasicMaterial({transparent:true,vertexColors:true,depthWrite:false,opacity:.76,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
  const materials=[steel,timber,greenery,sprays,lens,shade,...leaf?[leaf]:[]]
  const register=(name:string,geo:BufferGeometry,mat:Material,poses:Pose[],distance:number,shadow:boolean)=>{
    const mesh=new InstancedMesh(mat===steel?enamelUV(geo):geo,mat,poses.length)
    mesh.name='roma:'+name
    mesh.castShadow=shadow;mesh.receiveShadow=mat!==shade
    mesh.instanceMatrix.setUsage(StaticDrawUsage)
    batches.push({mesh,poses,distance,active:[]})
    root.add(mesh)
  }
  const points=new Map<FurnishingKind,Pose[]>(),trees=new Map<number,(Pose&{collider:Obstacle})[]>()
  for(const point of plan){
    const {kind,x,y,z,yaw,size,variant}=point
    const [w,d,h]=dimensions[kind]
    const collider={x,z,width:w*size,depth:d*size,base:y,height:h*size,yaw}
    colliders.push(collider)
    const slot=points.get(kind)??[]
    slot.push(placement(point,'base'));points.set(kind,slot)
    if(kind==='tree'||kind==='sapling'){
      const type=kind==='sapling'?3:variant%3
      // Lens clearance for the spreading crown is separate from the trunk.
      const span=(type===3?1.95:4.18)*size
      canopy.push({x,z,width:span,depth:span,base:y+2.04*size,height:4.25*size,yaw:0})
      const collection=trees.get(type)??[]
      collection.push({...placement(point,'arbor'),collider});trees.set(type,collection)
    }else if(kind==='twin'||kind==='arm'){
      // Pass physical bulb centres to the existing game lighting rig. No extra point lights.
      const reach=kind==='arm'?2.069*size:0
      for(const x0 of kind==='arm'?[0]:[-.682*size,.682*size]){
        lamps.push({x:x+Math.sin(yaw)*reach+Math.cos(yaw)*x0,z:z+Math.cos(yaw)*reach-Math.sin(yaw)*x0,
          y:y+(kind==='arm'?7.7:3.684)*size,kind})
      }
    }
  }
  const metal=new Form(),glass=new Form()
  for(const [kind,poses] of points){
    const {body,detail,bulb}=hardware(kind)
    for(const p of poses){
      metal.place(body,p.transform,p.color)
      if(bulb)glass.place(bulb,p.transform,p.color)
    }
    body.dispose();bulb?.dispose()
    register(kind+':finish',detail,steel,poses,kind==='twin'||kind==='cabinet'?31:15,false)
  }
  const fixed=[{point:{...plan[0],x:options.extra?.length?0:69,z:options.offsetZ??0},transform:new Matrix4(),color:new Color()}]
  register('fixtures',metal.geometry(),steel,fixed,236,true)
  if(!glass.empty)register('glass',glass.geometry(),lens,fixed,236,false)
  for(const [variant,poses] of trees){
    const tree=treeModel(variant,variant===3)
    const addLens=trunkProfile(tree.trunk)
    const young=variant===3
    if(finished){
      tree.inner.dispose();tree.sprays.dispose();tree.outer.dispose()
      tree.inner=leafCrown(tree.boughs,young,false,6217+variant);tree.sprays=leafCrown(tree.boughs,young,true,8101+variant)
    }
    const addCrown=crownProfile(finished?[tree.inner,tree.sprays]:[tree.inner,tree.sprays,tree.outer])
    for(const pose of poses){
      addLens(pose.collider,pose.transform)
      addCrown(pose.collider,pose.transform)
    }
    const suffix=':'+variant
    register('bark'+suffix,tree.trunk,timber,poses,182,true)
    register('shoots'+suffix,tree.twigs,timber,poses,15,false)
    register('foliage:inner'+suffix,tree.inner,leaf??sprays,poses,182,true)
    register('foliage:middle'+suffix,tree.sprays,leaf??sprays,poses,34,false)
    if(!finished)register('foliage:outer'+suffix,tree.outer,greenery,poses,13,false)
  }
  if(plan.length)register('contact',contact(),shade,plan.map(p=>placement(p,'shadow')),68,false)
  root.userData.sites=plan.length
  let released=false
  const initial=new Vector3(24,1.65,-5.65),prior=new Vector3()
  for(const b of batches)refresh(b,initial,true)
  prior.copy(initial)
  return Object.assign(root,{
    colliders,canopy,lamps,
    update(camera:Vector3,night:number,wet:number){
      if(released)return
      const n=saturation(night),w=saturation(wet)
      greenery.roughness=.93-.24*w;greenery.emissiveIntensity=.071-n*.03
      sprays.roughness=greenery.roughness;sprays.emissiveIntensity=finished?.2*(1-n)*(1-.4*w)+.022*n:.112-n*.09
      timber.roughness=.966-.224*w
      steel.roughness=.62-.253*w
      lens.emissiveIntensity=.012+n*2.71
      shade.opacity=.79-.22*n-.11*w
      if(camera.distanceToSquared(prior)>.49){
        for(const b of batches)refresh(b,camera)
        prior.copy(camera)
      }
    },
    dispose(){
      if(released)return
      released=true
      for(const {mesh} of batches){mesh.geometry.dispose();mesh.dispose()}
      for(const mat of materials)mat.dispose()
      mask.dispose();veins.dispose();normals.dispose();relief.dispose();enamel.dispose();colliders.length=0;batches.length=0;lamps.length=0;root.clear()
    },
  })
}
