import {atOnce} from './steps.ts'
import {inSenado} from '../city/old-landmarks.ts'
import {postId} from '../world/open-roofs.ts'
import {fronting} from '../world/fronting.ts'
import {hillTrees} from '../world/hills.ts'
import {freestanding,handBuilt} from '../world/resort-lots.ts'
import {Resorts} from '../city/resorts.ts'
import {Venues,venueSolids} from '../city/venues.ts'
import {measureRanges} from './draw-ranges.ts'
import {freeGroup,Props} from './geometry.ts'
import {Group, type Vector3} from 'three'
import type {Surfaces} from './materials.ts'
import {createRomaSection,romaWay} from '../roma/section.ts'
import {kerbParking,paintKerbBays} from '../roma/kerbside.ts'
import {spareParking} from '../life/kerb-pool.ts'
import {coversView,type Scenery} from '../world/district.ts'
import {createBank} from './south-bank.ts'
import {createPromenadeDistrict,promenadeIds} from '../roma/promenade-district.ts'
import {createXianDistrict,xianIds} from '../roma/xian-district.ts'
import {Horizon} from './horizon.ts'
import {FarCity} from './far-city.ts'
import {MarineMotion} from '../sim/marine-motion.ts'
import {createStraits} from '../roma/straits-bridges.ts'
import {createWestDistrict,westIds,westCanopyIds} from '../roma/west-district.ts'
import {createSeaview} from '../roma/seaview.ts'
import {createLakeYards} from '../roma/lake-yards.ts'
import {createLusophone} from '../roma/lusophone.ts'
import {Frontages,overhead,deskReach,phoneReach,type FrontagePack} from '../roma/frontages.ts'
import {touchDisplay} from './frame-budget.ts'
import {createPresidentHotel} from '../roma/president-hotel.ts'
import {createAmizadeFuel} from '../roma/amizade-fuel.ts'
import {createArtsShelters} from '../roma/arts-shelters.ts'
import {createEp6,createWestParcel} from '../roma/ep6.ts'
import {createLakeView} from '../roma/lakeview.ts'
import {createKuongFai} from '../roma/kuong-fai.ts'
import {Rooms} from '../city/rooms.ts'
import {createClubeMilitar} from '../roma/clube-militar.ts'
import {createLandmarkPlaza} from '../roma/landmark-plaza.ts'
import {createCourt} from '../roma/court.ts'
import {createLakePavilions,lakeShell} from '../roma/lake-pavilions.ts'
import {createLakeHomes} from '../roma/one-central-homes.ts'
import {createOneCentralDeck} from '../roma/one-central-deck.ts'
import {createMacauTower} from '../roma/macau-tower.ts'
import {createScienceCentre} from '../roma/science-centre.ts'
import {createSunVerge} from '../roma/sun-verge.ts'
import {createTowerVenue} from '../roma/tower-venue.ts'
import {createGrandLisboa} from '../roma/grand-lisboa.ts'
import {createLargoCovers} from '../roma/largo-covers.ts'
import {createNapeOffices} from '../roma/nape-offices.ts'
import {createAmaral} from '../roma/amaral.ts'
import {createAmaralPortals} from '../roma/amaral-portals.ts'
import {createYoho} from '../roma/yoho.ts'
import {createGuia} from '../roma/guia.ts'
import {createBocMacau} from '../roma/boc-macau.ts'
import {createFerreiraStation} from '../roma/ferreira-station.ts'
import {createLisboaHotel} from '../roma/lisboa-hotel.ts'
import {createOneCentral} from '../roma/one-central.ts'
import {createEastDistrict,eastIds} from '../roma/east-district.ts'
import {createCoastDistrict,coastIds} from '../roma/coast-district.ts'
import {createReclaimedGates} from '../roma/reclaimed-gates.ts'
import {createSouthYards} from '../roma/south-yards.ts'
import {createReclaimedGround} from '../roma/reclaimed-ground.ts'
import {createPublicWalks} from '../roma/public-walks.ts'
import {createPlaza} from '../roma/plaza.ts'
import {Avenue} from './avenue.ts'
import {createFootprintBlock,residentWalls} from '../city/footprint.ts'
import type {Feature} from '../world/types.ts'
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
  /** The rest of the town, once somebody brings it. */
  town?:FarCity
  resorts?:Resorts
  venues?:Venues
  spread(ask:(i:number,j:number)=>void){const [wall,shell]=this.horizon.finishes;this.add(this.town=new FarCity(ask,wall,shell));return this.town}
  readonly straits:ReturnType<typeof createStraits>
  readonly motion:MarineMotion
  readonly plaza=createPlaza()
  readonly islets:Feature[]
  readonly yards:ReturnType<typeof createSouthYards>
  readonly gates:ReturnType<typeof createReclaimedGates>
  readonly reclaimed:ReturnType<typeof createReclaimedGround>
  readonly gardens?:ReturnType<typeof createPublicWalks>
  readonly xian:ReturnType<typeof createXianDistrict>
  readonly promenade:ReturnType<typeof createPromenadeDistrict>
  readonly east:ReturnType<typeof createEastDistrict>
  readonly west:ReturnType<typeof createWestDistrict>
  readonly seaview:ReturnType<typeof createSeaview>
  readonly tower:ReturnType<typeof createMacauTower>
  readonly science:ReturnType<typeof createScienceCentre>
  readonly verge:ReturnType<typeof createSunVerge>
  readonly venue:ReturnType<typeof createTowerVenue>
  readonly lisboa:ReturnType<typeof createGrandLisboa>
  readonly covers:ReturnType<typeof createLargoCovers>
  readonly offices=createNapeOffices(true)
  readonly amaral:ReturnType<typeof createAmaral>
  readonly amaralPortals:ReturnType<typeof createAmaralPortals>
  readonly yoho:ReturnType<typeof createYoho>
  readonly guia:ReturnType<typeof createGuia>
  readonly boc:ReturnType<typeof createBocMacau>
  readonly station:ReturnType<typeof createFerreiraStation>
  readonly hotel:ReturnType<typeof createLisboaHotel>
  readonly oneCentral:ReturnType<typeof createOneCentral>
  readonly lakeYards:ReturnType<typeof createLakeYards>
  readonly forum:ReturnType<typeof createLusophone>
  readonly fronts:Frontages
  readonly president:ReturnType<typeof createPresidentHotel>
  readonly amizadeFuel:ReturnType<typeof createAmizadeFuel>
  readonly artsShelters:ReturnType<typeof createArtsShelters>
  readonly ep6:ReturnType<typeof createEp6>
  readonly westParcel:ReturnType<typeof createWestParcel>
  readonly lakeview:ReturnType<typeof createLakeView>
  readonly kuong:ReturnType<typeof createKuongFai>
  /** What can be seen through ground-floor glass. */
  readonly rooms:ReturnType<Rooms['build']>
  readonly clube:ReturnType<typeof createClubeMilitar>
  readonly orient:ReturnType<typeof createLandmarkPlaza>
  readonly court:ReturnType<typeof createCourt>
  readonly pavilions:ReturnType<typeof createLakePavilions>
  readonly homes:ReturnType<typeof createLakeHomes>
  readonly homeWalls:ReturnType<typeof residentWalls>
  readonly customFronts:ReadonlySet<number>
  readonly oneCentralDeck:ReturnType<typeof createOneCentralDeck>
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
  private readonly bays=new Group()
  constructor(data:Scenery,kernel:RoadKernel,materials:Surfaces,claimedProps?:ReadonlySet<string>,frontages?:FrontagePack){
    super()
    // Keep the four lake islands and the Taipa landfall outside the 220 m
    // simulation window. Avenue defers to the local floor when it arrives.
    const islandIds=new Set([2,655072301,655139190,655139192,655139194])
    this.islets=data.ground?.land.filter(p=>islandIds.has(p.id))??[]
    this.yards=createSouthYards(data,materials)
    this.gates=createReclaimedGates(data)
    this.lakeYards=createLakeYards(data,materials)
    const rooms=typeof document==='undefined'?undefined:new Rooms()
    this.roma=createRomaSection(data.buildings,materials,true,claimedProps,[...this.yards.curb,...this.lakeYards.curb,...kerbParking(),...spareParking()],rooms)
    const bays=new Props();this.bays.name='kerbside bays';paintKerbBays((x,z,w,d,yaw)=>bays.stripe(x,.0035,z,w,d,0xe4e3da,yaw));bays.emit(this.bays);this.add(this.bays)
    this.east=createEastDistrict(data.buildings)
    this.west=createWestDistrict(data.buildings,rooms)
    this.seaview=createSeaview(data.buildings)
    this.tower=createMacauTower(data)
    this.science=createScienceCentre(data)
    this.verge=createSunVerge(data,materials)
    this.venue=createTowerVenue(data)
    this.lisboa=createGrandLisboa(data)
    this.covers=createLargoCovers(data)
    this.amaral=createAmaral(data)
    this.amaralPortals=createAmaralPortals(data)
    this.yoho=createYoho(data)
    this.guia=createGuia(data)
    this.boc=createBocMacau(data)
    this.station=createFerreiraStation(data)
    this.hotel=createLisboaHotel(data)
    this.oneCentral=createOneCentral(data.buildings)
    this.oneCentralDeck=createOneCentralDeck(data.buildings)
    this.homes=createLakeHomes(data.buildings)
    // Facade substitutions retain the base parcels for podiums and walls.
    this.pavilions=createLakePavilions(data.buildings)
    this.forum=createLusophone(data.buildings)
    this.president=createPresidentHotel(data.buildings)
    this.fronts=new Frontages(data.buildings,frontages,typeof matchMedia==='function'&&touchDisplay()?phoneReach:deskReach,rooms)
    if(rooms)this.fronts.dress()
    this.roma.cameraBounds.push(...overhead(frontages))
    this.amizadeFuel=createAmizadeFuel(data,kernel)
    this.lakeview=createLakeView(data.buildings)
    this.ep6=createEp6(data.buildings)
    this.artsShelters=createArtsShelters(data.buildings)
    this.westParcel=createWestParcel(data.buildings)
    this.kuong=createKuongFai(data.buildings,rooms)
    this.rooms=rooms?.build()
    if(this.rooms)this.add(this.rooms)
    this.clube=createClubeMilitar(data.buildings)
    this.orient=createLandmarkPlaza(data.buildings)
    this.court=createCourt(data.buildings)
    const special=data.buildings.filter(b=>this.pavilions.facades.has(b.id))
    const shed=special.filter(b=>lakeShell(b)==='shed')
    const shedWalls=residentWalls(shed.map(s=>({...s,height:6.97})),this.pavilions.facades)
    const stage=special.filter(b=>lakeShell(b)==='bowl').map(b=>b.id)
    this.customFronts=new Set([...this.oneCentralDeck.facades,...this.homes.facades,...stage,...(data.resorts?[...handBuilt]:[])])
    this.homeWalls=residentWalls(data.buildings.filter(b=>this.customFronts.has(b.id)),this.homes.facades)
    this.coast=createCoastDistrict(data.buildings)
    this.xian=createXianDistrict(data.buildings)
    this.reclaimed=createReclaimedGround(data)
    this.add(this.reclaimed,this.yards,this.gates)
    if(data.ground)this.gardens=createPublicWalks(data,kernel,this.orient.claimed)
    this.promenade=createPromenadeDistrict(data.buildings)
    this.claimed=new Set([...this.fronts.claimed,...this.roma.claimed,...this.forum.claimed,...this.president.claimed,...this.lakeview.claimed,...this.ep6.claimed,...this.artsShelters.claimed,...this.westParcel.claimed,...this.kuong.claimed,...this.clube.claimed,...this.orient.claimed,...this.court.claimed,...shed.map(b=>b.id),...(this.gardens?.claimed??[]),...eastIds,...westIds,...westCanopyIds,...this.seaview.claimed,...this.hotel.claimed,...this.station.claimed,...this.amaral.claimed,...this.amaralPortals.claimed,...this.yoho.claimed,...this.guia.claimed,...this.boc.claimed,...this.covers.claimed,...this.lisboa.claimed,...this.oneCentral.claimed,...coastIds,...promenadeIds,...xianIds])
    this.bank=createBank(data.taipa)
    this.straits=createStraits(data.marine??[],data.altitude)
    this.motion=new MarineMotion(data.marine??[],data.altitude)
    // The deck has a separate far shell. Homes have their own distant LOD.
    const residentFronts=new Set([...this.claimed,...this.homes.facades])
    if(data.resorts)this.add(this.resorts=new Resorts(data.resorts),this.venues=new Venues())
    this.horizon=new Horizon(data,kernel,residentFronts,new Set([...this.oneCentralDeck.facades,...stage]))
    this.colliders=[...this.fronts.colliders,...this.lakeYards.colliders,...this.forum.colliders,...this.president.colliders,...this.amizadeFuel.colliders,...this.lakeview.colliders,...this.ep6.colliders,...this.artsShelters.colliders,...this.westParcel.colliders,...this.kuong.colliders,...this.clube.colliders,...this.orient.colliders,...this.court.colliders,...shedWalls.flatMap(v=>v.walls),...this.plaza.colliders,...this.coast.colliders,...this.east.colliders,...this.west.colliders,...this.seaview.colliders,...this.tower.colliders,...this.science.colliders,...this.venue.colliders,...this.lisboa.colliders,...this.covers.colliders,...this.offices.colliders,...this.amaral.colliders,...this.amaralPortals.colliders,...this.yoho.colliders,...this.yoho.approachColliders,...this.guia.colliders,...this.boc.colliders,...this.station.colliders,...this.hotel.colliders,...this.oneCentral.colliders,...this.promenade.colliders,...this.xian.colliders,
      ...(this.gardens?.colliders??[]),...this.yards.colliders,...this.gates.colliders]
    this.add(this.fronts,this.roma,this.bank,this.straits,this.horizon,this.plaza,this.coast,this.east,this.west,this.tower,this.science,this.verge,this.venue,this.lisboa,this.covers,this.offices,this.amaral,this.amaralPortals,this.yoho,this.guia,this.boc,this.station,this.hotel,this.seaview,this.oneCentral,this.oneCentralDeck,this.homes,this.pavilions,this.lakeYards,this.forum,this.president,this.amizadeFuel,this.lakeview,this.ep6,this.artsShelters,this.westParcel,this.kuong,this.clube,this.orient,this.court,this.promenade,this.xian)
    if(this.gardens)this.add(this.gardens)
  }
  update(camera:Vector3,night:number,wet:number){
    this.horizon.weather(night,wet);this.town?.weather(night);this.resorts?.update(camera.x,camera.z,night);this.venues?.update(camera.x,camera.z,night)
    this.bank.update(camera,night,wet)
    this.straits.update(camera,night,wet)
    this.plaza.update(camera,night,wet)
    this.reclaimed.update(camera,night,wet)
    this.yards.update(camera,night,wet);this.gates.update(camera,night,wet)
    this.gardens?.update(camera,night,wet)
    this.west.update(camera,night,wet)
    this.seaview.update(camera,night,wet)
    this.tower.update(camera,night,wet)
    this.science.update(camera,night,wet)
    this.verge.update(camera,night,wet)
    this.venue.update(camera,night,wet)
    this.lisboa.update(camera,night,wet)
    this.covers.update(camera,night,wet)
    this.offices.update(camera,night,wet)
    this.amaral.update(camera,night,wet)
    this.amaralPortals.update(camera,night,wet)
    this.yoho.update(camera,night,wet)
    this.guia.update(camera,night,wet)
    this.boc.update(camera,night,wet)
    this.station.update(camera,night,wet)
    this.hotel.update(camera,night,wet)
    this.oneCentral.update(camera,night,wet)
    this.homes.update(camera,night,wet)
    this.pavilions.update(camera,night,wet)
    this.lakeYards.update(camera,night,wet)
    this.forum.update(camera,night,wet)
    this.fronts.update(camera,night,wet)
    this.president.update(camera,night,wet)
    this.amizadeFuel.update(camera,night,wet)
    this.lakeview.update(camera,night,wet)
    this.ep6.update(camera,night,wet)
    this.artsShelters.update(camera,night,wet)
    this.westParcel.update(camera,night,wet)
    this.kuong.update(camera,night,wet)
    this.rooms?.update(camera,night)
    this.clube.update(camera,night,wet)
    this.orient.update(camera,night,wet)
    this.court.update(camera,night,wet)
    const deck=this.oneCentralDeck
    for(const id of deck.facades){
      deck.update(camera,night,wet,this.horizon.canTakeFront(id))
      this.horizon.setDetailed(id,deck.visible)
    }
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
    freeGroup(this.bays);this.roma.dispose();this.town?.dispose();this.horizon.dispose();this.gardens?.dispose();this.plaza.dispose();this.bank.dispose();this.straits.dispose()
    this.fronts.dispose();this.west.dispose();this.seaview.dispose();this.tower.dispose();this.science.dispose();this.verge.dispose();this.venue.dispose();this.lisboa.dispose();this.covers.dispose();this.offices.dispose();this.amaral.dispose();this.amaralPortals.dispose();this.yoho.dispose();this.guia.dispose();this.boc.dispose();this.station.dispose();this.hotel.dispose();this.oneCentral.dispose();this.oneCentralDeck.dispose();this.homes.dispose();this.pavilions.dispose();this.venues?.dispose();this.lakeYards.dispose();this.forum.dispose();this.president.dispose();this.amizadeFuel.dispose();this.lakeview.dispose();this.ep6.dispose();this.artsShelters.dispose();this.westParcel.dispose();this.kuong.dispose();this.rooms?.dispose();this.clube.dispose();this.orient.dispose();this.court.dispose();this.east.dispose();this.coast.dispose();this.xian.dispose();this.promenade.dispose()
    this.removeFromParent();this.clear()
  }
}
function makeStreet(source:View,kernel:RoadKernel,materials:Surfaces,roma:Zone['roma'],resident:boolean,waterfront?:Waterfront,staged=false){
  return new Avenue(source,kernel,materials,roma?romaWay:undefined,resident,waterfront?.islets,!!roma?.west,waterfront?.gardens?.paved,staged)
}
function lightStreet(street:Avenue,source:View,roma:Zone['roma'],waterfront?:Waterfront){
  if(waterfront)for(const lamp of waterfront.straits.lamps){
    if(Math.abs(lamp.x-source.x)<226&&Math.abs(lamp.z-source.z)<226)street.lamps.push(lamp)
  }
  if(waterfront)for(const lamp of waterfront.yards.lamps){
    if(Math.abs(lamp.x-source.x)<226&&Math.abs(lamp.z-source.z)<226)street.lamps.push(lamp)
  }
  if(roma)street.lamps.push(...roma.furnish.lamps)
  return street
}
function makeBlock(source:View,view:View,roma:Zone['roma'],waterfront?:Waterfront,staged=false){
  const {buildings,roads}=source.district
  const ordinary=waterfront?buildings.filter(b=>!waterfront.claimed.has(b.id)):roma?.ordinary??buildings
  const block=createFootprintBlock(ordinary,roads===view.district.roads?fronting(view.district):[...roads,...fronting({...view.district,roads:[]})],{x:view.x,z:view.z},waterfront?.customFronts,true,staged)
  return block
}
function closeBlock(block:RenderBatch['block'],waterfront?:Waterfront){
  // Keep the three tower parcels with their always-mounted facades.
  // The detailed block already supplies its own walls while in range.
  for(const {solid,walls} of waterfront?.homeWalls??[]){
    if(block.solids.some(b=>b.id===solid.id))continue
    block.solids.push(solid)
    block.colliders.push(...walls)
  }
  return block
}

function solidsOf(view:View,street:Avenue,block:RenderBatch['block'],roma:Zone['roma'],waterfront?:Waterfront):Obstacle[]{
  const trunks=hillTrees(view.x,view.z,260).map(t=>({x:t.x,z:t.z,width:.42,depth:.42,yaw:t.turn,base:t.y-1,height:5}))
  for(const [x,z,r,h] of freestanding)if(Math.hypot(x-view.x,z-view.z)<320)trunks.push({x,z,width:2*r,depth:2*r,yaw:.422,base:0,height:h})
  for(const o of venueSolids)if(Math.hypot(o.x-view.x,o.z-view.z)<320)trunks.push(o as typeof trunks[number])
  return [...block.colliders,...trunks,...street.obstacles,...(roma?.colliders??waterfront?.roma.parked.colliders??[]),...(waterfront?.colliders??[]),
    ...(waterfront?.motion.near(view.x,view.z)??[])]
}

// Outside the permanent district the old batch still covers the player.
// Build off-scene, then switch the horizon, geometry and physics together.
export function* stageOutside(view:View,kernel:RoadKernel,materials:Surfaces,waterfront:Waterfront,commit:(next:Zone)=>void,settle?:(solids:Obstacle[])=>Generator<void,void>){
  const roma=view.district.roads.some(r=>r.id===romaWay)?waterfront.roma:undefined
  const street=makeStreet(view,kernel,materials,roma,false,waterfront,true)
  let block:RenderBatch['block']|undefined,attached=false
  try{
    yield* street.work
    lightStreet(street,view,roma,waterfront)
    yield
    block=makeBlock(view,view,roma,waterfront,true)
    yield* block.work
    closeBlock(block,waterfront)
    yield
    yield* street.goods(block.shops)
    yield
    yield* measureRanges(street)
    yield* measureRanges(block)
    const obstacles=solidsOf(view,street,block,roma,waterfront)
    if(settle)yield* settle(obstacles)
    const next=new Zone(view,kernel,materials,true,undefined,waterfront,{street,block,obstacles})
    attached=true
    commit(next)
  }finally{
    if(!attached){street.dispose();block?.dispose()}
  }
}
/** Walls, basins and planters of the squares laid out by hand: whoever walks goes round them. */
export const standingInSquares=<T extends {x:number;z:number;height?:number;base?:number;id?:number}>(list:readonly T[])=>list.filter(o=>(o.height??1)>.3&&(o.base??0)<2&&(o.id===postId||inSenado(o.x,o.z,1.2)))
export class Zone extends Group {
  street:Avenue
  block:ReturnType<typeof createFootprintBlock>
  obstacles:Obstacle[]
  roma?:ReturnType<typeof createRomaSection>
  readonly resident?:View
  readonly waterfront?:Waterfront
  private readonly cached:boolean
  data:View
  constructor(view:View,kernel:RoadKernel,materials:Surfaces,street=true,resident?:View,waterfront?:Waterfront,prepared?:RenderBatch&{obstacles?:Obstacle[]}){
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
      if(prepared)return prepared
      const street=makeStreet(source,kernel,materials,this.roma,!!this.resident,this.waterfront),block=closeBlock(makeBlock(source,view,this.roma,this.waterfront),this.waterfront)
      lightStreet(street,source,this.roma,this.waterfront)
      atOnce(street.goods(block.shops))
      return {street,block}
    }
    const batch=this.waterfront&&this.resident?this.waterfront.residentBatch(source,build):build()
    this.street=batch.street;this.block=batch.block
    this.cached=this.waterfront?.owns(batch.street)??false
    if(this.waterfront){
      this.waterfront.horizon.replace(source.district)
      this.waterfront.town?.replace(source.district)
      this.add(this.waterfront)
    }
    if(this.roma&&!this.waterfront)this.add(this.roma)
    this.add(this.street,this.block)
    this.obstacles=prepared?.obstacles??solidsOf(view,this.street,this.block,this.roma,this.waterfront)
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
