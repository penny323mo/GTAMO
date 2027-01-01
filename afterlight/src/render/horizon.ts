/** Coarse, permanently allocated outer city. OSM contributors, ODbL 1.0.
 * Positions and clearances share the same source and frame as the near simulation.
 */
import {DoubleSide,StaticDrawUsage,Group,Mesh,MeshStandardMaterial,type BufferGeometry} from 'three'
import {Envelope,facadeStyle,findPodiums,normalize} from '../city/footprint.ts'
import {addBowl,lakeShell} from '../roma/lake-pavilions.ts'
import {distantDeck} from '../roma/one-central-deck.ts'
import {FacadeSheets} from '../city/facade-surface.ts'
import type {District} from '../world/types.ts'
import type {Scenery} from '../world/district.ts'
import {ribbonData,type RoadKernel} from '../world/street.ts'
import {romaWay} from '../roma/section.ts'
import {Faces} from './geometry.ts'
import {carvalhoJoints} from './carvalho-joints.ts'
import {createFrancisco} from '../roma/francisco-viaduct.ts'

type Slice={id:number;start:number;end:number}
type Coarse=Mesh<BufferGeometry,MeshStandardMaterial>
/** Copy the visible spans into the original index allocation. Positions, normals,
 * UVs, textures and bindings survive changes of navigation district. */
function layer(mesh:Coarse,parts:Slice[]){
  const index=mesh.geometry.index!
  index.setUsage(StaticDrawUsage)
  const source=index.array.slice()
  mesh.castShadow=mesh.receiveShadow=false
  return (hidden:Set<number>)=>{
    let n=0
    for(const {id,start,end} of parts){
      if(hidden.has(id)||end===start)continue
      index.array.set(source.subarray(start,end),n)
      n+=end-start
    }
    mesh.geometry.setDrawRange(0,n)
    index.clearUpdateRanges()
    if(n)index.addUpdateRange(0,n)
    index.needsUpdate=true
    mesh.visible=n>0
  }
}
export class Horizon extends Group{
  private buildings=new Set<number>()
  private roads=new Set<number>()
  private hideBuildings=new Set<number>()
  private detailed=new Set<number>()
  private hideRoads=new Set<number>()
  private elevations:Coarse
  private road:Coarse
  private shells:MeshStandardMaterial
  private francisco?:ReturnType<typeof createFrancisco>
  private roofs:(set:Set<number>)=>void
  private fronts:(set:Set<number>)=>void
  private surface:(set:Set<number>)=>void
  constructor(data:Scenery,kernel:RoadKernel,claimed:ReadonlySet<number>,customFronts?:ReadonlySet<number>){
    super()
    this.name='皇朝區 · 遠景'
    const shells=new Envelope(),windows=new FacadeSheets(),tarmac=new Faces()
    const faces:Slice[]=[],caps:Slice[]=[],ways:Slice[]=[]
    const buildings=data.buildings.filter(b=>!claimed.has(b.id))
    const solids=buildings.map(normalize)
    findPodiums(solids)
    for(let j=0;j<solids.length;j++){
      const source=buildings[j],solid=solids[j],{id,base,height,points}=solid
      if(customFronts?.has(id)){
        const start=shells.count
        const stage=lakeShell(source)==='bowl'
        if(stage)addBowl(shells,points)
        else distantDeck(shells,points,height)
        caps.push({id,start,end:shells.count})
        this.buildings.add(id)
        if(!stage)this.detailed.add(id)
        continue
      }
      const {civic,color}=facadeStyle(source,solid)
      const span=height-base,raw=source.levels?span/source.levels:0
      const rows=Math.max(1,Math.round(span/(raw>2.45&&raw<5.2?raw:civic?3.85:3.25)))
      const a=windows.count,b=shells.count
      const office=source.kind==='office'
      // A continuous cornice catches the high sun. Exposed podium/tower steps
      // are retained even when the whole district subtends a few pixels.
      const top=height-Math.min(.5,.033*span)
      for(let i=0;i<points.length;i++){
        const p=points[i],q=points[(i+1)%points.length]
        const dx=q[0]-p[0],dz=q[1]-p[1],w=Math.hypot(dx,dz)
        if(w<.0001)continue
        if(w<1.68||span<2.54)shells.wall(p,q,base,top,color)
        else{
          const face={x:(p[0]+q[0])/2,z:(p[1]+q[1])/2,c:dx/w,s:-dz/w,width:w,top,seed:id+Math.imul(i,93131)}
          windows.panel(face,base,Math.max(1,Math.round(w/(office?2.75:3.38))),rows,color,
            civic?'civic':office?'office':'residential')
        }
        shells.wall(p,q,top,height,0xb5b8b9)
      }
      shells.cap(points,height,true,0x898c8d)
      if(solid.mappedBase>0)shells.cap(points,base,false,0x5d6265)
      caps.push({id,start:b,end:shells.count})
      faces.push({id,start:a,end:windows.count})
      this.buildings.add(id)
    }
    for(const r of data.roads){
      if(r.id===romaWay)continue
      const start=tarmac.indices.length
      const strip=ribbonData(kernel,r,data.altitude,-r.width/2,r.width/2)
      tarmac.strip(strip,-.008,2.05)
      carvalhoJoints(tarmac,r,strip)
      ways.push({id:r.id,start,end:tarmac.indices.length})
      this.roads.add(r.id)
    }
    this.road=new Mesh(tarmac.geometry(),new MeshStandardMaterial({side:DoubleSide,color:0x3c424c,roughness:.93}))
    this.road.name='NAPE road continuations'
    const roof=shells.mesh();this.shells=roof.material
    this.elevations=windows.mesh()!
    this.roofs=layer(roof,caps)
    this.fronts=layer(this.elevations,faces)
    this.surface=layer(this.road,ways)
    this.add(roof,this.elevations,this.road)
    this.francisco=createFrancisco(data.roads,data.ground?.paths??[],data.altitude,kernel,undefined,true)
    if(this.francisco)this.add(this.francisco.mesh)
    if(this.detailed.size)this.roofs(this.detailed)
  }
  /** The walls with windows and the plain painted surfaces, for others far away. */
  get finishes(){return [this.elevations.material,this.shells] as const}
  private refreshShells(){
    this.roofs(this.detailed.size?new Set([...this.hideBuildings,...this.detailed]):this.hideBuildings)
  }
  canTakeFront(id:number){return this.buildings.has(id)&&!this.hideBuildings.has(id)}
  setDetailed(id:number,active:boolean){
    if(this.detailed.has(id)===active)return
    if(active)this.detailed.add(id)
    else this.detailed.delete(id)
    this.refreshShells()
  }
  visibleBuilding(id:number){return this.canTakeFront(id)&&!this.detailed.has(id)}
  visibleRoad(id:number){return this.roads.has(id)&&!this.hideRoads.has(id)}
  replace(d:District){
    this.hideBuildings=new Set(d.buildings.map(b=>b.id))
    this.hideRoads=new Set(d.roads.map(r=>r.id))
    this.refreshShells()
    this.fronts(this.hideBuildings)
    this.surface(this.hideRoads)
    if(this.francisco)this.francisco.mesh.visible=!this.francisco.covered(d.roads)
  }
  weather(night:number,wet:number){
    this.elevations.material.emissiveIntensity=.028+1.17*night
    this.road.material.roughness=.93-wet*.52
  }
  dispose(){
    for(const child of this.children as Coarse[]){child.geometry.dispose();child.material.dispose()}
    this.removeFromParent();this.clear()
  }
}
