import {Group, type Vector3} from 'three'
import type {Surfaces} from './materials.ts'
import {createRomaSection,romaWay} from '../roma/section.ts'
import {coversView,type Scenery} from '../world/district.ts'
import {Horizon} from './horizon.ts'
import {Avenue} from './avenue.ts'
import {createFootprintBlock} from '../city/footprint.ts'
import type {View} from '../world/stream.ts'
import type {RoadKernel} from '../world/street.ts'
import type {Obstacle} from '../sim/physics.ts'

/** Single owner for the landmarks, Roma meshes and the far geometry. A change
 * of navigation data cannot invalidate the furniture or its selected vehicle. */
export class Waterfront extends Group{
  readonly roma:ReturnType<typeof createRomaSection>
  readonly horizon:Horizon
  readonly claimed:ReadonlySet<number>
  private released=false
  constructor(data:Scenery,kernel:RoadKernel,materials:Surfaces){
    super()
    this.roma=createRomaSection(data.buildings,materials)
    this.claimed=this.roma.claimed
    this.horizon=new Horizon(data,kernel,this.claimed)
    this.add(this.roma,this.horizon)
  }
  update(camera:Vector3,night:number,wet:number){
    this.horizon.weather(night,wet)
    this.roma.update(camera,night,wet)
  }
  dispose(){
    if(this.released)return
    this.released=true
    this.roma.dispose();this.horizon.dispose()
    this.removeFromParent();this.clear()
  }
}
export class Zone extends Group {
  street:Avenue
  block:ReturnType<typeof createFootprintBlock>
  obstacles:Obstacle[]
  roma?:ReturnType<typeof createRomaSection>
  readonly resident?:View
  readonly waterfront?:Waterfront
  data:View
  constructor(view:View,kernel:RoadKernel,materials:Surfaces,street=true,resident?:View,waterfront?:Waterfront){
    super()
    this.data=view
    if(street&&resident&&coversView(resident,view))this.resident=resident
    const source=this.resident??view
    const {buildings,roads}=source.district
    if(street&&waterfront){
      this.waterfront=waterfront
      if(roads.some(r=>r.id===romaWay))this.roma=waterfront.roma
    }else if(street&&roads.some(r=>r.id===romaWay))this.roma=createRomaSection(buildings,materials)
    this.street=new Avenue(source,kernel,materials,this.roma?romaWay:undefined,!!this.resident)
    const ordinary=this.waterfront?buildings.filter(b=>!this.waterfront!.claimed.has(b.id)):this.roma?.ordinary??buildings
    this.block=createFootprintBlock(ordinary,roads,{x:view.x,z:view.z})
    if(this.waterfront){
      this.waterfront.horizon.replace(source.district)
      this.add(this.waterfront)
    }
    if(this.roma){
      if(!this.waterfront)this.add(this.roma)
      this.street.lamps.push(...this.roma.furnish.lamps)
    }
    this.add(this.street,this.block)
    this.obstacles=[...this.block.colliders,...this.street.obstacles,...(this.roma?.colliders??[])]
  }
  // Change navigation data immediately. The resident render set already
  // covers the full incoming worker view, including its static obstacles.
  retain(view:View){
    if(!this.resident||!coversView(this.resident,view))return false
    this.data=view
    return true
  }
  update(camera:Vector3,night:number,wet:number){
    this.street.weather(wet,night,camera);this.block.update(camera,night)
    const landmarks=this.waterfront??this.roma
    landmarks?.update(camera,night,wet)
  }
  dispose(){
    this.removeFromParent()
    if(!this.waterfront)this.roma?.dispose()
    this.street.dispose();this.block.dispose();this.clear()
  }
}
