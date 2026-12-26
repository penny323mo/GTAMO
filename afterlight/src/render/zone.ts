import {Group, type Vector3} from 'three'
import type {Surfaces} from './materials.ts'
import {Avenue} from './avenue.ts'
import {createFootprintBlock} from '../city/footprint.ts'
import type {View} from '../world/stream.ts'
import type {RoadKernel} from '../world/street.ts'
import type {Obstacle} from '../sim/physics.ts'
export class Zone extends Group {
  street:Avenue
  block:ReturnType<typeof createFootprintBlock>
  obstacles:Obstacle[]
  data:View
  constructor(view:View,kernel:RoadKernel,materials:Surfaces){
    super()
    this.data=view
    this.street=new Avenue(view,kernel,materials)
    this.block=createFootprintBlock(view.district.buildings,view.district.roads,{x:view.x,z:view.z})
    this.add(this.street,this.block)
    this.obstacles=[...this.block.colliders,...this.street.obstacles]
  }
  update(camera:Vector3,night:number,wet:number){
    this.street.weather(wet,night,camera);this.block.update(camera,night)
  }
  dispose(){
    this.removeFromParent();this.street.dispose();this.block.dispose();this.clear()
  }
}
