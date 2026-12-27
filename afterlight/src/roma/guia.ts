/** 松山 · Fortaleza da Guia. Survey and competing datums in design/roma/guia.md. */
import {DoubleSide,Group,Mesh,MeshBasicMaterial,MeshStandardMaterial,type Vector3} from 'three'
import type {Scenery} from '../world/district.ts'
import type {Obstacle} from '../sim/physics.ts'
import {projectToSegment,type Point} from '../world/types.ts'
import {contains} from '../world/index.ts'
import {Form} from './furnish-form.ts'
import {foliageMap} from '../city/street-trees.ts'
import {mapping,whitewash} from './guia-finish.ts'
import {footprint,trails} from './guia-survey.ts'
import {toe} from './guia-profile.ts'
import {hillside} from './guia-hill.ts'
import {fortress} from './guia-fort.ts'
import {chapel} from './guia-chapel.ts'
import {lantern} from './guia-lantern.ts'

const ids=Object.keys(footprint).map(Number)
const same=(a:Point[],b:Point[])=>a.length===b.length&&a.every(([x,z],i)=>x===b[i][0]&&z===b[i][1])
function matches(data:Scenery){
  for(const id of ids){
    const rows=data.buildings.filter(b=>b.id===id),b=rows[0]
    const h=id===230576208?104.2:id===230576210?97.8:null
    if(rows.length!==1||b.kind!=='yes'||b.base!==0||b.levels!==null||b.height!==h||
        b.heightSource!==(h?'height':'unknown')||!same(b.points,footprint[id]))return false
  }
  if(!data.ground?.parks.some(p=>p.id===170004499))return false
  for(const [id,p]of Object.entries(trails)){
    if(!data.ground.paths.some(r=>r.id===+id&&same(r.points,p)))return false
  }
  for(const id of [307196610,707357004,707357007,139156754]){
    if(!data.roads.some(r=>r.id===id&&r.width===6.95&&!r.bridge&&!r.tunnel&&r.layer===0))return false
  }
  // A changed or new street may invalidate the hillside even if the tower
  // itself is unchanged. Account for full road width and the outer grid cells.
  for(const r of data.roads)for(let i=1;i<r.points.length;i++){
    const a=r.points[i-1],b=r.points[i],reach=r.width*.5+5.4
    if(Math.min(a[0],b[0])>111+reach||Math.max(a[0],b[0])< -49-reach||
       Math.min(a[1],b[1])> -781+reach||Math.max(a[1],b[1])< -922-reach)continue
    if(contains(...a,toe)||contains(...b,toe))return false
    const side=([x,z]:Point)=>(b[0]-a[0])*(z-a[1])-(b[1]-a[1])*(x-a[0])
    for(let j=0;j<toe.length;j++){
      const c=toe[j],d=toe[(j+1)%toe.length]
      if(projectToSegment(...c,a,b).distance<reach||projectToSegment(...a,c,d).distance<reach||
         projectToSegment(...b,c,d).distance<reach)return false
      if(side(c)*side(d)<0){
        const t=side(c)/(side(c)-side(d))
        if(projectToSegment(c[0]+(d[0]-c[0])*t,c[1]+(d[1]-c[1])*t,a,b).distance<reach)return false
      }
    }
  }
  return true
}

/** Marine bureau F-3416, Fl(2) 10 s. Seconds, not frames. */
export function guiaFlash(seconds:number){
  const t=seconds%10
  return t>=0&&(t<1||t>=3&&t<4)
}

export function createGuia(data:Scenery){
  const root=new Group(),claimed=new Set<number>(),colliders:Obstacle[]=[]
  const meshes:Mesh[]=[],materials:(MeshBasicMaterial|MeshStandardMaterial)[]=[]
  const mid=new Group(),near=new Group(),textures:ReturnType<typeof whitewash>[]=[]
  let stone:MeshStandardMaterial|undefined,beacon:Mesh<Mesh['geometry'],MeshBasicMaterial>|undefined,released=false
  root.name='東望洋炮台 · Fortaleza da Guia'
  if(matches(data)){
    for(const id of ids)claimed.add(id)
    const shapes={stone:new Form(),hill:new Form(),wood:new Form(),middle:new Form(),detail:new Form(),leaves:new Form(),light:new Form(),colliders}
    hillside(shapes);fortress(shapes);chapel(shapes);lantern(shapes)
    const opts={vertexColors:true,side:DoubleSide}
    const plaster=whitewash(),mask=foliageMap()
    textures.push(plaster,mask)
    stone=new MeshStandardMaterial({...opts,roughness:.85,map:plaster,bumpMap:plaster,bumpScale:.027})
    const slope=new MeshStandardMaterial({...opts,map:plaster,roughness:.95})
    const foliage=new MeshStandardMaterial({...opts,roughness:.96,map:mask,color:0xc9d2bf,alphaTest:.31,alphaToCoverage:true})
    const lens=new MeshBasicMaterial({...opts,toneMapped:false})
    materials.push(stone,slope,foliage,lens)
    function add<T extends MeshStandardMaterial|MeshBasicMaterial>(layer:Group,f:Form,m:T,name:string){
      const mesh=new Mesh(f.geometry(),m)
      if(m!==lens)mapping(mesh.geometry,m===foliage)
      mesh.name=name;mesh.receiveShadow=m!==lens;mesh.castShadow=m===stone&&layer!==near
      meshes.push(mesh);layer.add(mesh)
      return mesh
    }
    add(root,shapes.hill,slope,'松山山坡')
    add(root,shapes.wood,foliage,'松山樹冠')
    add(root,shapes.stone,stone,'炮台及教堂')
    beacon=add(root,shapes.light,lens,'雙閃航標燈')
    add(mid,shapes.middle,stone,'石階與雙層燈廊')
    add(near,shapes.detail,stone,'瓦壟與花窗')
    add(near,shapes.leaves,foliage,'次生林')
    root.add(mid,near)
    mid.visible=near.visible=beacon.visible=false
  }
  return Object.assign(root,{
    claimed:claimed as ReadonlySet<number>,colliders,
    update(camera:Vector3,night:number,wet:number,seconds=performance.now()*.001){
      if(released||!beacon||!stone)return
      const distance=Math.hypot(camera.x-25.4,camera.z+838.83)
      mid.visible=distance<(mid.visible?486:448)
      near.visible=distance<(near.visible?218:196)
      stone.roughness=.85-.34*wet
      stone.emissive.setHex(0xffda9a);stone.emissiveIntensity=.055*night
      beacon.visible=night>.03&&guiaFlash(seconds)
      beacon.material.color.setScalar(.62+night*1.65)
    },
    dispose(){
      if(released)return
      released=true
      for(const mesh of meshes)mesh.geometry.dispose()
      for(const material of materials)material.dispose()
      for(const t of textures)t.dispose()
      textures.length=meshes.length=materials.length=colliders.length=0
      near.clear();mid.clear();root.removeFromParent();root.clear()
    },
  })
}
