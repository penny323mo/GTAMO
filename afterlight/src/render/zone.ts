import {Group, type Vector3} from 'three'
import type {Surfaces} from './materials.ts'
import {createRomaSection,romaWay} from '../roma/section.ts'
import {coversView,type Scenery} from '../world/district.ts'
import {createBank} from './south-bank.ts'
import {createPromenadeDistrict,promenadeIds} from '../roma/promenade-district.ts'
import {createXianDistrict,xianIds} from '../roma/xian-district.ts'
import {Horizon} from './horizon.ts'
import {MarineMotion} from '../sim/marine-motion.ts'
import {createStraits} from '../roma/straits-bridges.ts'
import {createWestDistrict,westIds,westCanopyIds} from '../roma/west-district.ts'
import {createEastDistrict,eastIds} from '../roma/east-district.ts'
import {createCoastDistrict,coastIds} from '../roma/coast-district.ts'
import {createReclaimedGates} from '../roma/reclaimed-gates.ts'
import {createSouthYards} from '../roma/south-yards.ts'
import {createReclaimedGround} from '../roma/reclaimed-ground.ts'
import {createPublicWalks} from '../roma/public-walks.ts'
import {createPlaza} from '../roma/plaza.ts'
import {Avenue} from './avenue.ts'
import {createFootprintBlock} from '../city/footprint.ts'
import type {View} from '../world/stream.ts'
import type {RoadKernel} from '../world/street.ts'
import type {Obstacle} from '../sim/physics.ts'

type RenderBatch={street:Avenue;block:ReturnType<typeof createFootprintBlock>}

/** Single owner for the landmarks, Roma meshes and the far geometry. A change
 * of navigation data cannot invalidate the furniture or its selected vehicle. */
export class Waterfront extends Group{
  readonly roma:ReturnType<typeof createRomaSection>
  readonly bank:ReturnType<typeof createBank>
  readonly horizon:Horizon
  readonly straits:ReturnType<typeof createStraits>
  readonly motion:MarineMotion
  readonly plaza=createPlaza()
  readonly yards:ReturnType<typeof createSouthYards>
  readonly gates:ReturnType<typeof createReclaimedGates>
  readonly reclaimed:ReturnType<typeof createReclaimedGround>
  readonly gardens?:ReturnType<typeof createPublicWalks>
  readonly xian:ReturnType<typeof createXianDistrict>
  readonly promenade:ReturnType<typeof createPromenadeDistrict>
  readonly east:ReturnType<typeof createEastDistrict>
  readonly west:ReturnType<typeof createWestDistrict>
  readonly coast:ReturnType<typeof createCoastDistrict>
  readonly colliders:Obstacle[]
  readonly claimed:ReadonlySet<number>
  // A single capped return cache. Detached groups do not submit draws,
  // advance uniforms or get inserted into the active physics query.
  private resident?:{source:View;batch:RenderBatch}
  residentBatch(source:View,create:()=>RenderBatch){
    if(!this.resident)this.resident={source,batch:create()}
    return this.resident.source===source?this.resident.batch:create()
  }
  owns(street:Avenue){
    return this.resident?.batch.street===street
  }
  private released=false
  constructor(data:Scenery,kernel:RoadKernel,materials:Surfaces,claimedProps?:ReadonlySet<string>){
    super()
    this.yards=createSouthYards(data,materials)
    this.gates=createReclaimedGates(data)
    this.roma=createRomaSection(data.buildings,materials,true,claimedProps,this.yards.curb)
    this.east=createEastDistrict(data.buildings)
    this.west=createWestDistrict(data.buildings)
    this.coast=createCoastDistrict(data.buildings)
    this.xian=createXianDistrict(data.buildings)
    this.reclaimed=createReclaimedGround(data)
    this.add(this.reclaimed,this.yards,this.gates)
    if(data.ground)this.gardens=createPublicWalks(data)
    this.promenade=createPromenadeDistrict(data.buildings)
    this.claimed=new Set([...this.roma.claimed,...eastIds,...westIds,...westCanopyIds,...coastIds,...promenadeIds,...xianIds])
    this.bank=createBank(data.taipa)
    this.straits=createStraits(data.marine??[],data.altitude)
    this.motion=new MarineMotion(data.marine??[],data.altitude)
    this.horizon=new Horizon(data,kernel,this.claimed)
    this.colliders=[...this.plaza.colliders,...this.coast.colliders,...this.east.colliders,...this.west.colliders,...this.promenade.colliders,...this.xian.colliders,
      ...(this.gardens?.colliders??[]),...this.yards.colliders,...this.gates.colliders]
    this.add(this.roma,this.bank,this.straits,this.horizon,this.plaza,this.coast,this.east,this.west,this.promenade,this.xian)
    if(this.gardens)this.add(this.gardens)
  }
  update(camera:Vector3,night:number,wet:number){
    this.horizon.weather(night,wet)
    this.bank.update(camera,night,wet)
    this.straits.update(camera,night,wet)
    this.plaza.update(camera,night,wet)
    this.reclaimed.update(camera,night,wet)
    this.yards.update(camera,night,wet);this.gates.update(camera,night,wet)
    this.gardens?.update(camera,night,wet)
    this.west.update(camera,night,wet)
    this.east.update(camera,night,wet)
    this.coast.update(camera,night,wet)
    this.xian.update(camera,night,wet)
    this.promenade.update(camera,night,wet)
    this.roma.update(camera,night,wet)
  }
  dispose(){
    if(this.released)return
    this.released=true
    if(this.resident){
      const {street,block}=this.resident.batch
      street.dispose();block.dispose()
      this.resident=undefined
    }
    this.reclaimed.dispose();this.yards.dispose();this.gates.dispose()
    this.roma.dispose();this.horizon.dispose();this.gardens?.dispose();this.plaza.dispose();this.bank.dispose();this.straits.dispose()
    this.west.dispose();this.east.dispose();this.coast.dispose();this.xian.dispose();this.promenade.dispose()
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
  private readonly cached:boolean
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
    const build=():RenderBatch=>{
      const street=new Avenue(source,kernel,materials,this.roma?romaWay:undefined,!!this.resident)
      if(this.waterfront)for(const lamp of this.waterfront.straits.lamps){
        if(Math.abs(lamp.x-source.x)<226&&Math.abs(lamp.z-source.z)<226)street.lamps.push(lamp)
      }
      if(this.waterfront)for(const lamp of this.waterfront.yards.lamps){
        if(Math.abs(lamp.x-source.x)<226&&Math.abs(lamp.z-source.z)<226)street.lamps.push(lamp)
      }
      if(this.roma)street.lamps.push(...this.roma.furnish.lamps)
      const ordinary=this.waterfront?buildings.filter(b=>!this.waterfront!.claimed.has(b.id)):this.roma?.ordinary??buildings
      return {street,block:createFootprintBlock(ordinary,roads,{x:view.x,z:view.z})}
    }
    const batch=this.waterfront&&this.resident?this.waterfront.residentBatch(source,build):build()
    this.street=batch.street;this.block=batch.block
    this.cached=this.waterfront?.owns(batch.street)??false
    if(this.waterfront){
      this.waterfront.horizon.replace(source.district)
      this.add(this.waterfront)
    }
    if(this.roma&&!this.waterfront)this.add(this.roma)
    this.add(this.street,this.block)
    this.obstacles=[...this.block.colliders,...this.street.obstacles,...(this.roma?.colliders??this.waterfront?.roma.parked.colliders??[]),...(this.waterfront?.colliders??[]),
      ...(this.waterfront?.motion.near(view.x,view.z)??[])]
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
    if(!this.cached){this.street.dispose();this.block.dispose()}
    this.clear()
  }
}
