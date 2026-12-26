import {Group, type Vector3} from 'three'
import type {Surfaces} from './materials.ts'
import {createRomaSection,romaWay} from '../roma/section.ts'
import {onRoma} from '../world/district.ts'
import {Avenue} from './avenue.ts'
import {createFootprintBlock} from '../city/footprint.ts'
import type {View} from '../world/stream.ts'
import type {RoadKernel} from '../world/street.ts'
import type {Obstacle} from '../sim/physics.ts'
export class Zone extends Group {
  street:Avenue
  block:ReturnType<typeof createFootprintBlock>
  obstacles:Obstacle[]
  roma?:ReturnType<typeof createRomaSection>
  readonly resident?:View
  data:View
  constructor(view:View,kernel:RoadKernel,materials:Surfaces,street=true,resident?:View){
    super()
    this.data=view
    if(street&&resident&&onRoma(view))this.resident=resident
    const source=this.resident??view
    const {buildings,roads}=source.district
    if(street&&roads.some(r=>r.id===romaWay))this.roma=createRomaSection(buildings,materials)
    this.street=new Avenue(source,kernel,materials,this.roma?romaWay:undefined,!!this.resident)
    this.block=createFootprintBlock(this.roma?.ordinary??buildings,roads,{x:view.x,z:view.z})
    if(this.roma){
      this.add(this.roma)
      this.street.lamps.push(...this.roma.furnish.lamps)
    }
    this.add(this.street,this.block)
    this.obstacles=[...this.block.colliders,...this.street.obstacles,...(this.roma?.colliders??[])]
  }
  // Change navigation data immediately. The resident render set already
  // covers the full incoming worker view, including its static obstacles.
  retain(view:View){
    if(!this.resident||!onRoma(view))return false
    this.data=view
    return true
  }
  update(camera:Vector3,night:number,wet:number){
    this.street.weather(wet,night,camera);this.block.update(camera,night);this.roma?.update(camera,night,wet)
  }
  dispose(){
    this.removeFromParent();this.roma?.dispose();this.street.dispose();this.block.dispose();this.clear()
  }
}
