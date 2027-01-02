import {cartSigns} from '../city/cart-goods.ts'
import {onSports} from '../world/sports.ts'
import {poolHoles,sportsGrounds} from '../city/sports-grounds.ts'
import {fronting} from '../world/fronting.ts'
import {inSenado} from '../city/old-landmarks.ts'
import type {Light} from '../city/street-placement.ts'
import {kerbWays} from '../roma/kerbside.ts'
import {paintBays,streetBays,type Bay} from '../world/street-bays.ts'
import {createWestRefuge,inWestMedian} from '../roma/roma-west-refuge.ts'
import {alamedaWay,alamedaMin,alamedaMax} from '../roma/alameda-profile.ts'
import {mappedWest,westEnd,eastEnd} from '../roma/roma-west-profile.ts'
import {kerb,KerbSteps} from './kerb-step.ts'
import {Carriageways,PavementEdge,pavement,pavementLift} from './pavement-edge.ts'
import {joinKerbs,roundCorners,type KerbRun} from './kerb-corners.ts'
import {shadeWalls} from './wall-shade.ts'
import {edging,edgeLawns,findRuns} from './lawn-edge.ts'
import {layOver} from './laid-over.ts'
import {lawnBeds} from '../city/lawn-beds.ts'
import {leafClumps} from '../roma/plaza-green.ts'
import {Tufts} from './tufts.ts'
import {RoadWear,atKerb,busBays,busStopMarks,clearOf,jointMarks,laneArrows,roadMarks,type Mark} from './road-wear.ts'
import {busStops} from '../city/bus-stops.ts'
import {stopKerb,type StopKerb} from '../world/bus-stops.ts'
import {createCidadeRefuge} from '../roma/cidade-refuge.ts'
import {scienceSquare} from '../roma/science-square.ts'
import {createFrancisco} from '../roma/francisco-viaduct.ts'
import {createViaducts} from './viaducts.ts'
import {createTunnels} from './tunnels.ts'
import {basement,excavate,outline,trenches} from '../world/cuts.ts'
import {createNamVanCrossing} from '../roma/nam-van-crossing.ts'
import {sunApproach} from '../roma/sun-traffic.ts'
import {paintSunStop,walkLine,walkLines,type WalkLines,type SunStop} from '../roma/sun-stop.ts'
import {createSunIsland} from '../roma/sun-island.ts'
import {createSunGarden} from '../roma/sun-garden.ts'
import {presidenteStop} from '../roma/presidente-stop.ts'
import {sunRefugePaths} from '../roma/sun-refuge.ts'
import {paveSunJunction,sunCrossLink,sunJunction} from '../roma/sun-yat-sen.ts'
import {createReclaimedLanes} from '../roma/reclaimed-lanes.ts'
import {isMarineRoad} from '../world/marine-roads.ts'
import {isGardenPath,isLawn} from '../world/ground-cover.ts'
import {artsCrossing,crossingClearance,type CrossingOpening} from '../roma/arts-crossings.ts'
import {paintFerreiraCrossings} from '../roma/ferreira-crossings.ts'
import {openPlazaDrives} from '../roma/plaza-drives.ts'
import {lawnTile} from '../roma/plaza-stone.ts'
import {estuary} from './estuary.ts'
import {surveyedMultiLane,isAmaralRing} from '../world/lane-position.ts'
import {carvalhoArm,meetingStreets,streetsAround,streetJoints,roundJoint,forkSpans,carriedOn,type Carried} from './fork-edges.ts'
import {Streetscape} from '../city/streetscape.ts'
import {kerbPattern,things,type Thing,KerbFittings} from '../city/street-things.ts'
import {goodsOut} from '../city/shop-goods-out.ts'
import {wideWalkSteps} from '../city/wide-walks.ts'
import type {ShopAnchor} from '../city/shop-signs.ts'
import {squareSteps} from '../city/squares.ts'
import {serviceBaySteps} from '../city/footprint.ts'
import {shoreSteps} from '../city/shore.ts'
import {apart,type Zebra} from '../city/zebras.ts'
import {DoubleSide,Group,MeshStandardMaterial,type Vector3,Mesh} from 'three'
import type {View} from '../world/stream.ts'
import {landTest} from '../city/street-placement.ts'
import {walkFloor} from '../world/walks.ts'
import {hillHeight} from '../world/hills.ts'
import {arcaded} from '../world/arcades.ts'
import {romaDistance} from '../world/district.ts'
import {ribbonData, surface, type RoadKernel} from '../world/street.ts'
import {projectToSegment,distance,mix,type Feature,type Point,type Road} from '../world/types.ts'
import {Faces,freeGroup,Props} from './geometry.ts'
import {carvalhoJoints} from './carvalho-joints.ts'
import {turf as grassy} from './weathering.ts'
import {asphaltMaterial,bleached,pavementMaterial,type Surfaces} from './materials.ts'
import type {Obstacle} from '../sim/physics.ts'

export const practiceRail:Obstacle={x:72,z:-5.45,width:2.7,depth:.12,height:.86,yaw:Math.PI/2,vault:true}
/** Flyovers modelled one by one: the lake crossing and the One Central ramps. */
const ownDeck=new Set([138279930,138279927,1249374778,1205115421,1249374782])
type Lamp={x:number;z:number;y:number;deck?:import('../roma/straits-light.ts').DeckLamp['deck']}
/** How far each kerb of Rua de Roma stands back where it turns into an avenue. */
const romaFlare=4.72
/** The book shops' deep canopy on 馬濟時總督大馬路 reaches over the whole kerb. */
const underCanopy=(x:number,z:number)=>x>-15.5&&x<-13.4&&z>46&&z<68
export class Avenue extends Group {
  private steps=new KerbSteps()
  /** Raised pavements stand over the flat land, so a foot takes whichever is higher. */
  readonly footGround=Object.assign((x:number,z:number)=>this.pavement&&pavementLift(x,z)||this.steps.ground(x,z),{
    step:(x:number,z:number,yaw:number,size:number,stance:number)=>{
      const low=this.steps.ground.step(x,z,yaw,size,stance)
      return this.pavement?Math.max(low,pavementLift(x+Math.sin(yaw)*.075*size,z+Math.cos(yaw)*.075*size)):low
    }})
  private pavement?:PavementEdge
  private ways?:Carriageways
  private readonly zebras:(Zebra&{paint():void})[]=[]
  private readonly runs:(KerbRun&{road:Road;yellow:boolean;lay(run:KerbRun):Generator<void,void>|undefined})[]=[]
  private wear=new RoadWear()
  readonly lamps:Lamp[]=[]
  readonly obstacles:Obstacle[]=[]
  private asphalt!:MeshStandardMaterial
  private sidewalk!:MeshStandardMaterial
  private walk!:MeshStandardMaterial
  private squareLights?:(night:number,wet:number)=>void
  private sea=estuary()
  private props=new Props()
  private granite?:MeshStandardMaterial
  private dressing!:Streetscape
  private sellers?:readonly Thing[]
  /** The food carts on the squares, once all is laid out. */
  get carts(){return this.sellers??[]}
  private view!:View
  private reclaimed?:ReturnType<typeof createReclaimedLanes>
  private presidente?:ReturnType<typeof presidenteStop>
  private francisco?:ReturnType<typeof createFrancisco>
  /** Raised roads have parapets of their own. */
  private decks?:ReturnType<typeof createViaducts>
  /** Roads below the ground, and the cuttings that lead to them. */
  private tunnels?:ReturnType<typeof createTunnels>
  private hasWestRefuge=false
  private reserved?:number
  /** Places to park along the one-way streets, and the streets that have them. */
  bays:readonly Bay[]=[]
  private bayed:ReadonlySet<number>=new Set()
  private fullStreet!:boolean
  private dressed!:boolean
  constructor(view:View,kernel:RoadKernel,materials:Surfaces,replacedWay?:number,fullStreet=false,islets:Feature[]=[],romaWest=false,laid?:(x:number,z:number)=>boolean,staged=false){
    super()
    this.work=this.build(view,kernel,materials,replacedWay,fullStreet,islets,romaWest,laid)
    if(!staged)while(!this.work.next().done);
  }
  /** Building a street in many small steps, so that driving into one never stops the picture. */
  readonly work:Generator<void,void>
  private *build(view:View,kernel:RoadKernel,materials:Surfaces,replacedWay:number|undefined,fullStreet:boolean,islets:Feature[],romaWest:boolean,laid:((x:number,z:number)=>boolean)|undefined):Generator<void,void>{
    this.laid=laid
    this.view=view;this.dressed=Boolean(materials.pavers);this.fullStreet=fullStreet;this.reserved=replacedWay
    this.dressing=new Streetscape({...view,district:{...view.district,stops:[]}})
    this.asphalt=asphaltMaterial(materials.road)
    this.sidewalk=pavementMaterial(materials.pavers??materials.slab)
    this.walk=pavementMaterial(materials.pavers??materials.walk!)
    if(materials.pavers){
      this.granite=new MeshStandardMaterial({color:0xaea99f,roughness:.93,metalness:0,side:DoubleSide,normalMap:materials.slab.normal})
      this.granite.name='Granite border'
    }
    this.walk.color.setRGB(.83,.87,.91)
    const {district:d,altitude:alt}=view
    const ground=new Faces(),water=new Faces(),parks=new Faces(),streets=new Faces(),paths=new Faces(),border=new Faces()
    water.polygon([[-20000,-20000],[-20000,20000],[20000,20000],[20000,-20000]],-1.7,10)
    for(const p of d.land)ground.polygon(p.points,-.024,2.001)
    for(const p of islets)if(!d.land.some(l=>l.id===p.id))ground.polygon(p.points,-.024,2.001)
    for(const p of d.water)water.polygon(p.points,-.016,8)
    for(const p of d.parks)if(isLawn(p.id))parks.polygon(p.points,-.019,1)
    const junction=sunJunction(d.roads,alt,replacedWay)
    const control=junction&&replacedWay!==708078919?sunApproach(d,alt):undefined
    if(junction){
      paveSunJunction(streets,this.props)
      if(control){
        const {x,z,yaw,stop}=control
        paintSunStop(this.props,stop)
        this.obstacles.push({x,z,yaw,width:.30,depth:.30,height:3.83})
      }
      const island=createSunIsland(d.parks)
      if(island){
        this.add(island.root)
        this.obstacles.push(...island.obstacles)
      }
    }
    const marques=romaWest&&createWestRefuge(d.roads)
    if(marques){
      this.hasWestRefuge=true
      this.add(marques.mesh)
      this.obstacles.push(...marques.colliders)
    }
    yield
    const crossing=walkLines(d.crossings,d.paths)
    const junctions=new Map<number,number>()
    for(const r of d.roads)for(const id of r.nodes)junctions.set(id,(junctions.get(id)??0)+1)
    for(const r of sunRefugePaths(d,alt,replacedWay)){
      if(r.tunnel||r.bridge||r.layer!==0)continue
      paths.strip(ribbonData(kernel,r,alt,-r.width/2,r.width/2),-.014,1.8)
    }
    const flat=new Map<Road,Float32Array>()
    for(const r of d.roads){
      yield
      if(r.id===replacedWay)continue
      if(romaWest&&mappedWest(r)){
        // The inset parking courts and walking strips have one geometry
        // owner. Only retain the short connections to the intersecting ways.
        for(const [a,b] of [[r.points[0][0],westEnd],[eastEnd,r.points[4][0]]]){
          streets.polygon([[a,-3.1],[b,-3.1],[b,3.1],[a,3.1]],-.008,2.05)
        }
        continue
      }
      if(r.tunnel&&materials.pavers&&basement(r))continue
      const half=r.width/2
      const strip=ribbonData(kernel,r,alt,-half,half)
      if(isGardenPath(r.id)){
        paths.strip(strip,-.012,1.8)
        continue
      }
      streets.strip(strip,-.008+Math.max(-.001,Math.min(.001,r.layer*.0007)),2.05)
      carvalhoJoints(streets,r,strip)
      if(!r.bridge&&!r.tunnel&&r.layer===0&&r.nodes.every(n=>alt.get(n)===0)){
        flat.set(r,strip)
        // A granite border under the carriageway. Wherever two streets meet it
        // shows only along their common outline, corners included.
        if(materials.pavers&&!isMarineRoad(r))border.strip(ribbonData(kernel,r,alt,-half-.36,half+.36),-.0175,1.2)
      }
    }
    paintFerreiraCrossings(streets,this.props,d,alt,replacedWay)
    const refuge=createCidadeRefuge(d,alt,flat,replacedWay)
    if(refuge){
      // Level with the land it would flicker; keep it between that and the road.
      const island=refuge.mesh(materials.pavers?this.sidewalk:this.walk);island.position.y=.007
      this.add(island);refuge.paint(this.props)
    }
    this.francisco=createFrancisco(d.roads,d.paths,alt,kernel,replacedWay)
    if(this.francisco){this.add(this.francisco.mesh);this.obstacles.push(...this.francisco.obstacles)}
    if(materials.pavers){
      const firm=[...d.land,...d.parks].map(landTest),sea=(x:number,z:number)=>!firm.some(t=>t(x,z))
      const decks=createViaducts(d.roads,alt,r=>ownDeck.has(r.id)||r.id===replacedWay||isGardenPath(r.id)||!!this.francisco?.owns(r),d.buildings,firm.length?sea:undefined)
      if(decks){this.decks=decks;this.add(decks.mesh);this.obstacles.push(...decks.obstacles)}
      const low=this.tunnels=createTunnels(d.roads,alt)
      if(low){this.add(low.root);this.obstacles.push(...low.obstacles)}
    }
    if(materials.pavers){
      const city=[...flat.keys()].filter(r=>!isMarineRoad(r)&&!isGardenPath(r.id))
      const ways=this.ways=new Carriageways(d.roads.filter(r=>!r.bridge&&!r.tunnel&&r.layer===0))
      this.pavement=new PavementEdge(ways)
      for(const r of city){
        yield
        const joined=(id:number)=>(junctions.get(id)??0)===2
        this.wear.lanes(r,r.nodes.map(id=>alt.get(id)??0),!joined(r.nodes[0]),!joined(r.nodes.at(-1)!),
          r.layer===0&&!r.bridge?{edge:(x,z)=>[[0,0],[2.4,0],[-2.4,0],[0,2.4],[0,-2.4]].some(([i,j])=>ways.covers(x+i!,z+j!,r)),lane:(x,z)=>ways.yields(x,z,r)}:undefined)
        for(const m of roadMarks(r,i=>{
          const len=distance(r.points[i-1],r.points[i]),busy=(id:number)=>(junctions.get(id)??0)>1||crossing.has(id)?6.5:0
          return [busy(r.nodes[i-1]),len-busy(r.nodes[i])]
        }))if(atKerb(m,(x,z)=>ways.covers(x,z,r)))this.wear.mark(m)
      }
      const joint=(m:Mark)=>city.some(r=>r.nodes.some((id,i)=>(junctions.get(id)??0)>2&&distance(r.points[i],[m.x,m.z])<9))
      const words=busStopMarks(d.stops,city),bus=[...words,...busBays(words).filter(m=>!joint(m))]
      for(const m of bus)this.wear.mark(m)
      const arrows=city.flatMap(r=>laneArrows(r,d.roads)).filter(m=>clearOf(m,bus))
      for(const m of arrows)this.wear.mark(m)
      const level=city.filter(r=>r.layer===0&&!r.bridge&&r.kind!=='service'),painted=[...bus,...arrows]
      const raised=level.flatMap(r=>r.points.filter((_,i)=>Math.abs(alt.get(r.nodes[i]!)??0)>.02))
      for(const {at,radius} of streetJoints(level)){
        if(radius<2.6||raised.some(p=>distance(p,at)<14))continue
        const zebras=d.crossings.map(c=>c.p).filter(p=>distance(p,at)<26),room=Math.max(4.5,radius*.9)
        for(const m of jointMarks(at,radius,Math.round(at[0]*31+at[1]*17),(x,z)=>ways.covers(x,z)&&!zebras.some(p=>distance(p,[x,z])<room)))if(clearOf(m,painted))this.wear.mark(m)
      }
    }
    // Rua de Roma lays its own asphalt, but the kerbs of the avenues it runs into
    // must still open for it, as wide as its flared mouths.
    yield
    const mouths=new Map(flat)
    if(materials.pavers)for(const r of d.roads)if(r.id===replacedWay||romaWest&&mappedWest(r))mouths.set(r,ribbonData(kernel,r,alt,-r.width/2-romaFlare,r.width/2+romaFlare))
    const forks=materials.pavers?streetsAround(mouths):meetingStreets(flat)
    if(materials.pavers)this.carried=carriedOn(flat,junctions,forks,(x,z,r)=>!!this.ways?.covers(x,z,r))
    if(materials.pavers)for(const {at,radius} of streetJoints([...flat.keys()].filter(r=>!isMarineRoad(r)))){
      streets.polygon(roundJoint(at,radius),-.0125,2.05)
      border.polygon(roundJoint(at,radius+.36),-.0177,1.2)
    }
    yield
    const square=scienceSquare(d,flat,replacedWay)
    if(square){
      this.add(square.root);this.obstacles.push(...square.obstacles)
      this.squareLights=square.weather;this.lamps.push(...square.lamps)
    }
    // Streets with a row of bays along the right kerb: white lines there, not yellow.
    if(materials.pavers){this.bays=streetBays(d,alt);this.bayed=new Set(this.bays.map(b=>b.road))}
    paintBays(this.bays,(x,z,w,l,yaw)=>this.props.stripe(x,.0035,z,w,l,0xe4e3da,yaw))
    yield
    for(const r of d.roads){
      if((romaWest&&mappedWest(r))||r.id===replacedWay||square?.owns(r)||isGardenPath(r.id)||isMarineRoad(r)||(junction&&sunCrossLink(r.id)))continue
      if(this.francisco?.owns(r))continue
      yield
      this.details(r,crossing,junctions,control?.stop,forks.get(r),square?.arm(r),refuge?.opening(r))
    }
    for(const z of apart(this.zebras))z.paint()
    this.zebras.length=0
    for(const {chords,patch,radius,runs} of roundCorners(this.runs)){
      const [r,other]=runs as unknown as typeof this.runs
      streets.polygon(patch,-.0102,2.05)
      yield
      for(const c of chords){
        const yaw=Math.atan2(-c.v,c.u),beside=(d:number):Point=>[c.a[0]+c.u*c.length/2-c.s*d*c.v,c.a[1]+c.v*c.length/2+c.s*d*c.u]
        const [x,z]=beside(-.15),[kx,kz]=beside(kerb.half)
        if(r!.yellow&&other!.yellow)this.props.stripe(x,.003,z,c.length+.3*c.half,.091,0xf7c555,yaw)
        this.steps.add(kx,kz,c.u,c.v,c.length)
        this.pavement?.add(r!.road,c.a,c.u,c.v,c.s,0,0,c.length,-c.s*c.half,c.s*c.half,Math.min(pavement.reach,radius*.98))
      }
    }
    joinKerbs(this.runs)
    for(const run of this.runs){const rest=run.lay(run);if(rest)yield* rest;yield}
    this.runs.length=0
    openPlazaDrives(ground,water,d.roads,alt,replacedWay,streets)
    yield
    const area=this.view.coverage,span=area?{x0:area.west,x1:area.east,z0:area.north,z1:area.south}:{x0:this.view.x-130,x1:this.view.x+130,z0:this.view.z-130,z1:this.view.z+130}
    const holes=[...(this.tunnels?.open??[]).map(t=>outline(t,.02)),...this.dressed?poolHoles(span):[]]
    for(const f of [ground,parks,paths,border])excavate(f,holes)
    // The sea lies under the land as well. Inside a tunnel it would run across below the roof.
    excavate(water,[...holes,...trenches(d.roads,alt).filter(q=>!q.open&&q.a[0]>span.x0-120&&q.a[0]<span.x1+120&&q.a[1]>span.z0-120&&q.a[1]<span.z1+120).map(q=>outline(q,.02))])
    this.pavement?.open(holes)
    yield
    ground.addTo(this,this.sidewalk)
    yield
    paths.addTo(this,this.walk)
    if(this.granite)border.addTo(this,this.granite)
    water.addTo(this,this.sea.material)
    yield
    const turf=materials.grass??lawnTile()
    parks.addTo(this,grassy(new MeshStandardMaterial({map:turf,bumpMap:turf,bumpScale:.024,
      color:0xd0c6a1,side:DoubleSide,roughness:1}))).name='NAPE · planted ground'
    yield
    streets.addTo(this,this.asphalt)
    yield
    if(this.dressed){const ways=new Carriageways((d.paths as unknown as Road[]).filter(r=>r.width>0)),sports=sportsGrounds(span,(x,z)=>ways.covers(x,z));if(sports){this.add(sports.root);this.obstacles.push(...sports.obstacles)}yield}
    const margins=createNamVanCrossing(d.roads,alt,kernel,replacedWay)
    if(margins)this.add(margins)
    if(replacedWay===undefined)this.localProps()
    if(this.dressed){yield* this.shore();yield;yield* this.lanes();yield* this.squares();yield}
    this.props.emit(this);yield
    if(this.pavement)yield* this.pavement.emit(this,this.sidewalk)
    yield
    this.wear.emit(this);yield
    const edges=this.pavement
    if(edges&&typeof document!=='undefined'){const band=yield* shadeWalls(d.buildings,(x,z)=>edges.lift(x,z));if(band)this.add(band)
      yield
      const lawns=d.parks.filter(p=>isLawn(p.id)),inside=lawns.map(landTest),lakes=d.water.map(landTest),deck=new Carriageways([...d.roads,...d.paths as unknown as Road[]].filter(r=>r.width>0)),b=this.view.coverage
      const began=performance.now(),skins=[streets,border].map(f=>({at:f.xyz as ArrayLike<number>,index:f.indices as ArrayLike<number>}))
      this.traverse(o=>{if(o instanceof Mesh&&/^raised (kerb|pavement)$/.test(o.name)&&o.geometry.index)skins.push({at:o.geometry.getAttribute('position').array,index:o.geometry.index.array})})
      const over=yield* layOver(skins,lawns.map(p=>p.points))
      performance.measure('laid over',{start:began})
      yield
      const open=(x:number,z:number)=>!over(x,z)&&!onSports(x,z,.5)&&edges.lift(x,z)===0&&!deck.covers(x,z)&&walkFloor(x,z)===undefined&&!lakes.some(t=>t(x,z))
      const close=(x:number,z:number)=>Math.hypot(x-this.view.x,z-this.view.z)<edging.reach||!!b&&x>b.west&&x<b.east&&z>b.north&&z<b.south,grass=(x:number,z:number)=>inside.some(t=>t(x,z))
      const runs=yield* findRuns(lawns.map(p=>p.points),open,close,grass)
      yield
      const turned=yield* edgeLawns(runs)
      yield
      if(this.dressed){
        const beds=lawnBeds(runs,(x,z)=>grass(x,z)&&open(x,z)&&!this.laid?.(x,z),d.paths,[...this.obstacles,...this.dressing.placed])
        for(const h of beds.hedges)this.dressing.thing(h)
        if(beds.clumps.length)this.add(leafClumps(beds.clumps))
        yield
      }
      if(turned)this.add(turned)
      if(lawns.length)this.add(this.blades=new Tufts((x,z)=>inside.some(t=>t(x,z))&&open(x,z)&&!this.laid?.(x,z)))}
    this.reclaimed=createReclaimedLanes(view,materials)
    if(this.reclaimed)this.add(this.reclaimed)
    yield
    yield* this.dressing.steps()
    yield
    this.add(this.dressing)
    this.lamps.push(...this.dressing.lamps)
    this.obstacles.push(...this.dressing.obstacles)
    // The poles of the bus stops, by the kerb; under an arcade they stand between its pillars.
    const halts=materials.pavers?this.halts.flatMap(k=>{
        // A step along where a pillar or the corner of a house is in the way.
        for(const [s,t] of [0,-1,1,-2,2,-3,3,-4,4].flatMap(s=>[[s,0],[s,.5],[s,1]] as const)){
          const q={...k,x:k.x+k.ux*s+k.nx*t,z:k.z+k.uz*s+k.nz*t},x=q.x+k.nx*.4,z=q.z+k.nz*.4
          if((k.covered||!this.housed(x,z,0))&&!this.obstacles.some(o=>Math.abs((x-o.x)*Math.cos(o.yaw??0)-(z-o.z)*Math.sin(o.yaw??0))<o.width/2+.2&&Math.abs((x-o.x)*Math.sin(o.yaw??0)+(z-o.z)*Math.cos(o.yaw??0))<o.depth/2+.2))return [q]
        }
        return []
      })
      .sort((a,b)=>Math.hypot(a.x-view.x,a.z-view.z)-Math.hypot(b.x-view.x,b.z-view.z)):[]
    if(halts.length){const made=yield* busStops(halts);this.add(made.group);this.obstacles.push(...made.solids)}
    this.sellers=this.dressing.laid.filter(t=>t.kind==='stall')
    const signs=cartSigns(this.sellers)
    if(signs)this.add(signs)
    const garden=createSunGarden(d,alt,this.obstacles)
    if(garden){
      this.add(garden.root)
      this.obstacles.push(...garden.obstacles)
    }
    this.presidente=presidenteStop(d,alt,this.obstacles)
    if(this.presidente){
      this.add(this.presidente.root)
      this.obstacles.push(...this.presidente.obstacles)
    }
  }
  private blades?:Tufts
  private houses?:{x0:number;x1:number;z0:number;z1:number;points:readonly Point[]}[]
  /** Whether a point lies in a house or within so many metres of its walls. */
  private stopKerbs?:StopKerb[]
  private get halts(){
    const {district:d,x,z}=this.view
    return this.stopKerbs??=(d.stops??[]).filter(q=>Math.hypot(q.p[0]-x,q.p[1]-z)<=190).map(q=>stopKerb(q,d.roads)).filter(k=>k!==undefined)
  }
  /** The kerb a bus pulls up to is kept free of railings, bins and the like. */
  private boarding(x:number,z:number){
    return this.halts.some(k=>{const dx=x-k.x,dz=z-k.z,s=dx*k.ux+dz*k.uz;return s>-9.5&&s<2.2&&Math.abs(dx*k.nx+dz*k.nz-.5)<1.2})
  }
  private housed(x:number,z:number,room:number){
    this.houses??=this.view.district.buildings.filter(b=>(b.base??0)<3).map(({points})=>{const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);return {x0:Math.min(...xs),x1:Math.max(...xs),z0:Math.min(...zs),z1:Math.max(...zs),points}})
    return this.houses.some(h=>{
      if(x<h.x0-room||x>h.x1+room||z<h.z0-room||z>h.z1+room)return false
      let inside=false
      for(let i=0,j=h.points.length-1;i<h.points.length;j=i++){const p=h.points[i]!,q=h.points[j]!
        if((p[1]>z)!==(q[1]>z)&&x<(q[0]-p[0])*(z-p[1])/(q[1]-p[1])+p[0])inside=!inside
        if(room&&projectToSegment(x,z,p,q).distance<room)return true}
      return inside
    })
  }
  /** Paving somebody else laid over the lawns. */
  laid?:(x:number,z:number)=>boolean
  /** The next corner of a street beyond the end of its way, where another way carries it on. */
  private carried?:ReadonlyMap<Road,Carried>
  private details(r:Road,crossings:WalkLines,junctions:Map<number,number>,stop?:SunStop,fork?:Set<Float32Array>,approach=false,island?:CrossingOpening){
    const {altitude:alt,x:cx,z:cz}=this.view
    const b=this.view.coverage
    const range=b?(x:number,z:number)=>Math.hypot(Math.max(0,b.west-x,x-b.east),Math.max(0,b.north-z,z-b.south))
      :this.fullStreet?romaDistance:(x:number,z:number)=>Math.hypot(x-cx,z-cz)
    const art=island??artsCrossing(r,alt)
    const edge=r.width/2
    let travelled=0
    const alameda=this.hasWestRefuge&&r.id===alamedaWay&&r.oneway&&r.lanes===3&&r.width===10.1
    const clearMedian=(x:number,z:number)=>!this.tunnels?.over(x,z)&&!this.francisco?.under(x,z)&&!this.decks?.under(x,z)&&(!this.hasWestRefuge||!inWestMedian(x,z)&&
      !(alameda&&x> -146&&z>=alamedaMin&&z<=alamedaMax))
    const furniture=r.kind!=='service' && !r.tunnel,old=arcaded.has(r.zh)
    // A tree needs open pavement round it: not a house, an arcade or the sliver between two carriageways.
    const rooted=(x:number,z:number)=>!old&&!inSenado(x,z,1.5)&&!this.housed(x,z,1.15)&&!this.ways?.covers(x+1.9,z,r)&&!this.ways?.covers(x-1.9,z,r)&&!this.ways?.covers(x,z+1.9,r)&&!this.ways?.covers(x,z-1.9,r)
    // A bus lane mapped beside a street is part of it, and has the outer kerb.
    const joined=!furniture&&!r.tunnel&&!r.bridge&&!!this.pavement&&!!fork&&this.ways!.beside(r)
    for(let i=1;i<r.points.length;i++){
      const a=r.points[i-1],b=r.points[i],len=distance(a,b)
      if(len<.005)continue
      const u=(b[0]-a[0])/len,v=(b[1]-a[1])/len,yaw=Math.atan2(-v,u)
      const y0=alt.get(r.nodes[i-1])??0,y1=alt.get(r.nodes[i])??0
      const at=(l:number,side:number):Point=>[a[0]+l*u-side*v,a[1]+l*v+side*u]
      const place=(l:number,side:number,width:number,h:number,depth:number,col:number,y:number,angle=yaw)=>{
        const [x,z]=at(l,side)
        const elevation=mix(y0,y1,l/len)
        if(h<=.023&&Math.abs(y1-y0)<.001)this.props.stripe(x,elevation+.003,z,width,depth,col,angle)
        else this.props.box(x,elevation+y,z,width,h,depth,col,angle)
      }
      const near=Math.min(range(...a),range(...b))<240 || len>60,on=this.carried?.get(r)
      const prior=r.points[i-2]??on?.before,next=r.points[i+1]??on?.after
      if(!near || !furniture&&!joined){travelled+=len;continue}
      const start=(junctions.get(r.nodes[i-1])??0)>1?Math.min(len,5.8):0
      const end=len-((junctions.get(r.nodes[i])??0)>1?5.8:0)
      const room=end-start
      // Cut both edges back from the walk lines, including the extra
      // projection of the outer kerb corner at a skewed crossing.
      const opening=(id:number)=>{
        const w=crossings.get(id)
        if(!w||r.bridge)return 0
        const skew=Math.abs(u*w.x+v*w.z),normal=Math.abs(u*w.z-v*w.x)
        return normal>.6?(walkLine.edge+(edge+.14)*skew)/normal:0
      }
      const clear=art&&crossingClearance(art,a,u,v,len,edge)
      // The inner kerb of a bend is shorter at both ends, the outer one longer.
      const mitre=(p:Point|undefined,q:Point,n:Point|undefined)=>{
        if(!p||!n)return 0
        const x=q[0]-p[0],z=q[1]-p[1],X=n[0]-q[0],Z=n[1]-q[1],turn=Math.atan2(x*Z-z*X,x*X+z*Z)
        return Math.abs(turn)>1.2?0:(edge+.07)*Math.tan(turn/2)
      }
      // The clipped spans already stop at the real edge of every adjoining street.
      // Cutting back at each shared node too broke the kerb on plain bends.
      const whole=!!fork&&!!this.granite
      const lo=Math.max(whole?0:start,opening(r.nodes[i-1]),clear?.[0]??0)
      const hi=Math.min(whole?len:end,len-opening(r.nodes[i]),clear?.[1]??len)
      if(!approach&&hi-lo>(whole?.12:.4) && Math.abs(y1-y0)<.16){
        for(const s of [-1,1]){
          const spans=fork?forkSpans(fork,a,u,v,s,edge,lo,hi):[[lo,hi]]
          for(const [left,right] of spans){
            let from=left,to=right
            // Mitre the pieces round a bend, or each joint leaves a notch.
            if(this.granite){
              if(from<=0)from+=s*mitre(prior,a,b)
              if(to>=len)to-=s*mitre(a,b,next)
            }
            // Only trim the east return beside the two recessed parking
            // bays. Preserve the opposite kerb and the rest of each span.
            if(alameda&&s<0&&v>.99){
              const begin=(alamedaMin-a[1])/v,last=(alamedaMax-a[1])/v
              if(from>=begin&&from<last)from=last
              else if(to>begin&&to<=last)to=begin
            }
            const span=to-from,centre=(from+to)/2
            if(span<=(whole?.12:.4))continue
            const yellow=s<0||!this.bayed.has(r.id)&&(this.reserved===undefined||!kerbWays.has(r.id)),side=s*(edge+kerb.half)
            const upstand=(centre:number,span:number)=>{
              if(r.bridge&&this.decks&&!ownDeck.has(r.id))return
              if(yellow)place(centre,s*(edge-.15),span,.016,.091,0xf7c555,.008)
              place(centre,side,span,kerb.height,kerb.half*2,0xb0ada5,kerb.centre)
              if(!r.bridge&&!y0&&!y1)this.steps.add(...at(centre,side),u,v,span)
            }
            if(!this.pavement||r.bridge||y0||y1)upstand(centre,span)
            else{
              const bend=(p:Point|undefined,q:Point,n:Point|undefined,on:boolean)=>on&&p&&n?mitre(p,q,n)/(edge+.07):undefined
              const base=(l:number,t:number|undefined)=>t===undefined?l:l+s*(edge+.07)*t
              const turn=bend(prior,a,b,left<=0),ta=i===1&&on?.shut?.[0]&&left<=0?s:turn===undefined?undefined:-turn,tb=i===r.points.length-1&&on?.shut?.[1]&&right>=len?-s:bend(a,b,next,right>=len)
              // Laid once every street is known, so that blocks can have round corners.
              this.runs.push({road:r,yellow,a,u,v,s,edge,from:base(from,ta)-(i===1&&on?.shut?.[0]&&left<=0?.07:0),to:base(to,tb)+(i===r.points.length-1&&on?.shut?.[1]&&right>=len?.07:0),ta,tb,lay:q=>{
                const l=q.from-(ta===undefined?0:s*(edge+.07)*ta),h=q.to-(tb===undefined?0:s*(edge+.07)*tb)
                upstand((l+h)/2,h-l)
                return this.pavement?.laying(r,a,u,v,s,edge,q.from,q.to,q.ta,q.tb,undefined,q.butt)
              }})
            }
            if(r.bridge&&(!this.decks||ownDeck.has(r.id)))place(centre,s*(edge+.03),span,.91,.21,0x9a9da2,.46)
          }
        }
      }
      // A street that goes no further ends in a kerb and a pavement, with a line of bollards.
      for(const [last,shut] of [[false,i===1&&on?.shut?.[0]],[true,i===r.points.length-1&&on?.shut?.[1]]] as const)if(shut&&this.pavement&&!y0&&!y1){
        const g=last?1:-1,c=last?b:a,U=g*v,V=-g*u,o:Point=[c[0]-U*edge,c[1]-V*edge],w=r.width
        this.runs.push({road:r,yellow:true,a:o,u:U,v:V,s:1,edge:0,from:0,to:w,ta:1,tb:-1,lay:()=>{
          this.props.stripe(c[0]-g*u*.15,.003,c[1]-g*v*.15,w-.2,.091,0xf7c555,Math.atan2(-V,U))
          this.steps.add(c[0]+g*u*kerb.half,c[1]+g*v*kerb.half,U,V,w)
          return this.pavement?.laying(r,o,U,V,1,0,.0,w,1,-1)
        }})
        for(let k=1;k<4;k++){const x=c[0]-U*edge+U*w*k/4+g*u*.62,z=c[1]-V*edge+V*w*k/4+g*v*.62
          this.props.box(x,.5,z,.13,.95,.13,0x2f4f45,yaw);this.props.box(x,.86,z,.14,.1,.14,0xe9e6d8,yaw);this.obstacles.push({x,z,yaw,width:.2,depth:.2,height:.98})}
      }
      if(!furniture){travelled+=len;continue}
      if(surveyedMultiLane(r)){
        // Continue interrupted dashes either side of short OSM segments.
        // The roundabout keeps through dividers at the diverging exits.
        const ring=isAmaralRing(r)
        const lower=Math.max(ring?0:start,clear?.[0]??0,crossings.has(r.nodes[i-1])?walkLine.edge+.25:0)
        const upper=Math.min(ring?len:end,clear?.[1]??len,crossings.has(r.nodes[i])?len-walkLine.edge-.2:len)
        for(let l=2-travelled%5.6;l<len+1.125;l+=5.6){
          const l0=Math.max(l-1.125,lower),l1=Math.min(l+1.125,upper)
          if(l1-l0>.025)for(let k=1;k<r.lanes;k++)
            place((l0+l1)/2,r.width*(k/r.lanes-.5),l1-l0,.02,.098,0xeeeae1,.014)
        }
      }else if(!r.oneway||r.lanes>1){
        for(let l=2+((5.6-travelled%5.6)%5.6);l<len-1.2;l+=5.6){
          if(l<start || l>end)continue
          const limit=stop&&r.nodes[i]===8676744419?stop.setback+stop.depth/2:walkLine.edge
          const split=r.id===206824232&&r.lanes===3&&crossings.get(8676744420)
          const met=(id:number)=>this.granite?crossings.has(id):crossings.get(id)
          const lo=Math.max(l-1.125,clear?.[0]??0,met(r.nodes[i-1])?walkLine.edge+.25:0)
          const hi=Math.min(l+1.125,clear?.[1]??len,met(r.nodes[i])?len-limit-.2:len)
          if(hi-lo>.2){
            const offsets=split||alameda?[-r.width/6,r.width/6]:this.granite&&r.oneway&&r.lanes>2?
              Array.from({length:r.lanes-1},(_,k)=>r.width*((k+1)/r.lanes-.5)):[0]
            for(const offset of offsets)place((lo+hi)/2,offset,hi-lo,.02,.098,0xeeeae1,.014)
          }
        }
      }
      if(crossings.has(r.nodes[i-1]) && r.nodes[i-1]!==art?.node && !r.bridge){
        const walk=crossings.get(r.nodes[i-1])
        if(walk){
          for(const offset of [-walkLine.halfSpacing,walkLine.halfSpacing]){
            this.props.stripe(a[0]+offset*walk.z,y0+.003,a[1]-offset*walk.x,
              r.width-.70,walkLine.depth,0xebece2,Math.atan2(-walk.z,walk.x))
          }
        }else this.zebras.push({x:a[0],z:a[1],u,v,deep:2.74,wide:r.width,paint:()=>{for(let q=-edge+.54;q<edge-.14;q+=.76)place(0,q,2.74,.021,.39,0xebece2,.014)}})
      }
      // On two lanes the middle is the lane line; those get an arrow in each lane.
      if(room>26 && r.oneway && !surveyedMultiLane(r) && !(this.granite&&r.lanes>1)){
        const mid=start+room*.42
        place(mid,0,3,.022,.22,0xf3f2e9,.012)
        for(const s of [-1,1])place(mid+1.13,s*.31,1.48,.023,.23,0xf3f2e9,.013,yaw+s*.51)
      }
      if(!r.bridge && !r.tunnel && room>11 && !carvalhoArm(r) && r.id!==1463993665){
        for(let j=start+6;j<end-1.5;j+=21){
          const [x,z]=at(j,-edge-(old?.2:.83))
          if(range(x,z)<148&&!this.housed(x,z,old?0:.25)&&clearMedian(x,z)&&!underCanopy(x,z))this.dressing.lamp(x,z,yaw,r)
          if(j+7.8<end){
            const [x,z]=at(j+7.8,-edge-1.04)
            if(range(x,z)<136&&clearMedian(x,z)&&rooted(x,z))this.dressing.tree(x,z,yaw,r.id+i*11+Math.round(j))
          }
          if(room>33 && j+10<end){
            const [x,z]=at(j+10,edge+1.25)
            if(range(x,z)<163&&clearMedian(x,z)&&rooted(x,z))this.dressing.tree(x,z,yaw,r.id+Math.round(j))
          }
        }
      }
      // Fittings for ordinary streets; the surveyed ones have their own.
      if(this.dressed && !r.bridge && !r.tunnel && !carvalhoArm(r) && !['service','footway','motorway','motorway_link','trunk_link'].includes(r.kind)){
        for(const side of [-1,1])kerbPattern(start+1.5,end-1.5,r.id+i*17+side,[start>0,end<len],(along,setback,kind,seed)=>{
          const [x,z]=at(along,side*(edge+setback))
          if(range(x,z)<40&&clearMedian(x,z)&&!this.housed(x,z,.3)&&!this.boarding(x,z))this.dressing.thing({kind,x,z,yaw:side>0?yaw:yaw+Math.PI,seed})
        })
      }
      travelled+=len
    }
  }
  /** Bins, crates and gas bottles against the backs of buildings. */
  private *lanes(){
    const {district:d,x:cx,z:cz,coverage:b}=this.view
    const near=(x:number,z:number)=>b?x>b.west-40&&x<b.east+40&&z>b.north-40&&z<b.south+40:Math.hypot(x-cx,z-cz)<150
    const reach=b?undefined:{x0:cx-160,x1:cx+160,z0:cz-160,z1:cz+160}
    for(const p of yield* serviceBaySteps(d.buildings,fronting(d),reach)){
      const kind=(['bins','crates','gas','units','crates','bins'] as const)[(p.seed>>>4)%6]!,out=things[kind].v/2+.14
      const x=p.x+Math.sin(p.yaw)*out,z=p.z+Math.cos(p.yaw)*out
      if(near(x,z))this.dressing.thing({kind,x,z,yaw:p.yaw+Math.PI,seed:p.seed})
    }
  }
  /** Trees, seats and stalls on wide pavings with nothing on them. */
  private *squares(){
    const {district:d,x:cx,z:cz,coverage:b}=this.view
    const box=b?{x0:b.west-20,x1:b.east+20,z0:b.north-20,z1:b.south+20}:{x0:cx-130,x1:cx+130,z0:cz-130,z1:cz+130}
    const near=(x:number,z:number)=>x>box.x0&&x<box.x1&&z>box.z0&&z<box.z1
    // Only plain ground at street level: decks, steps and gardens have their own things.
    const flat=(x:number,z:number)=>!inSenado(x,z,1)&&!onSports(x,z,2)&&!this.tunnels?.over(x,z)&&!this.francisco?.under(x,z)&&!this.decks?.under(x,z)&&(!this.hasWestRefuge||!inWestMedian(x,z))&&[[0,0],[2.6,2.6],[-2.6,2.6],[2.6,-2.6],[-2.6,-2.6]].every(([u,v])=>Math.abs(walkFloor(x+u!,z+v!)??0)<.02&&hillHeight(x+u!*1.7,z+v!*1.7)<.05)
    const laid=yield* squareSteps(d,near,flat,-.162,box)
    for(const item of laid)this.dressing.thing(item)
    const wide=yield* wideWalkSteps(d,near,flat,[...laid,...this.obstacles])
    for(const item of wide.things)this.dressing.thing(item)
    for(const m of wide.marks)this.wear.mark(m,()=>.008)
  }
  /** Railings where the ground runs out. Without them the lake is an invisible wall. */
  private *shore():Generator<void,void>{
    const {district:d,altitude:alt,coverage:b,x:cx,z:cz}=this.view
    const near=b?(x:number,z:number)=>x>b.west-40&&x<b.east+40&&z>b.north-40&&z<b.south+40:
      (x:number,z:number)=>Math.hypot(x-cx,z-cz)<150
    const lakes=d.water.filter(w=>{
      const xs=w.points.map(p=>p[0]),zs=w.points.map(p=>p[1])
      return Math.min(Math.max(...xs)-Math.min(...xs),Math.max(...zs)-Math.min(...zs))>40
    })
    const rings=[...d.land,...lakes].map(f=>f.points)
    // Most steps are plainly on land: ask the full ground query only about the rest.
    const area=(f:{points:Point[]})=>{
      const xs=f.points.map(p=>p[0]),zs=f.points.map(p=>p[1])
      return {x0:Math.min(...xs),x1:Math.max(...xs),z0:Math.min(...zs),z1:Math.max(...zs)}
    }
    const ground=[...d.parks,...d.land].map(landTest),water=d.water.map(landTest)
    const inside=(l:typeof ground,x:number,z:number)=>l.some(test=>test(x,z))
    const streets=d.roads.map(road=>({road,...area(road)})),none:never[]=[]
    const sea=(x:number,z:number)=>{
      if(inside(ground,x,z)&&!inside(water,x,z))return false
      const roads=streets.filter(({road,...a})=>x>a.x0-road.width&&x<a.x1+road.width&&z>a.z0-road.width&&z<a.z1+road.width).map(s=>s.road)
      return surface({roads,land:none,parks:none,water:none},alt,x,z,0).kind==='sea'
    }
    const ways=d.paths.filter(p=>p.points.some(q=>near(q[0],q[1]))).map(p=>p.points)
    yield
    const quays=yield* shoreSteps(rings,sea,near,ways)
    quays.forEach((q,i)=>this.dressing.thing({...q,kind:'quay',seed:i}))
  }
  private localProps(){
    if(Math.hypot(this.view.x,this.view.z)>320)return
    const p=this.props
    this.dressing.rail(practiceRail)
    for(let x=23;x<=68;x+=6){
      for(const side of [-1,1])p.box(x,.008,2.13+side*.85,5.7,.018,.055,0xedeadd)
      p.box(x-2.86,.008,2.13,.05,.018,1.7,0xedeadd)
    }
    for(let x=18;x<=121;x+=11.75){
      p.box(x,.014,-3,.69,.022,.31,0x262b2f)
      for(let j=0;j<6;j++)p.box(x-.28+j*.11,.031,-3,.041,.012,.3,0x686964)
    }
  }
  weather(wet:number,night:number,camera?:Vector3){
    this.squareLights?.(night,wet)
    this.dressing.update(camera??this.view,night,wet)
    if(camera){this.blades?.look(camera.x,camera.z);this.clutter?.update(camera.x,camera.z)}
    this.presidente?.update(camera??this.view,night,wet)
    this.reclaimed?.update(camera??this.view,wet)
    this.asphalt.roughness=1-.62*wet
    this.asphalt.metalness=.01+wet*.08
    if(this.pavement)this.asphalt.color.setRGB(...bleached).multiplyScalar(1-.5*wet)
    else this.asphalt.color.setRGB(.53,.65,.78).multiplyScalar(1-.39*wet)
    this.pavement?.weather(wet)
    this.wear.material.roughness=.95-.55*wet
    this.sidewalk.roughness=this.walk.roughness=.98-.6*wet
    this.sidewalk.color.setRGB(.96,.985,1.02).multiplyScalar((this.granite?.88:1)*(1-.3*wet))
    this.walk.color.setRGB(.83,.87,.91).multiplyScalar(1-.3*wet)
    this.granite?.color.setRGB(.43,.405,.37).multiplyScalar(1-.3*wet)
    this.sea.update(performance.now()*.001,night,wet)
  }
  /** A bollard or a bin is sent flying: it is no longer in anybody's way. */
  knock(box:Obstacle,thing:Thing,yaw:number,speed:number){
    this.dressing.knock(thing,yaw,speed)
    const i=this.obstacles.indexOf(box);if(i>=0)this.obstacles.splice(i,1)
  }
  fell(box:Obstacle,light:Light,yaw:number){
    const gone=this.dressing.fell(light,yaw)
    for(const [list,item] of [[this.lamps,gone],[this.obstacles,box]] as const){
      const i=(list as unknown[]).indexOf(item);if(i>=0)list.splice(i,1)
    }
  }
  private clutter?:KerbFittings
  /** Cartons, boards, stools and bargain tables in front of the shops of this district. */
  *goods(shops:readonly ShopAnchor[]):Generator<void,void>{
    if(!this.dressed||this.clutter)return
    const list=goodsOut(shops,this.obstacles)
    if(!list.length)return
    yield
    const clutter=yield* KerbFittings.making(list)
    this.add(this.clutter=clutter);this.clutter.name='Shop goods outside';this.clutter.update(this.view.x,this.view.z)
    for(const t of list)this.obstacles.push({x:t.x,z:t.z,yaw:t.yaw,width:things[t.kind].u,depth:things[t.kind].v,height:things[t.kind].h})
  }
  dispose(){this.clutter?.dispose();this.pavement?.dispose();if(!this.wear.material.map)this.wear.material.dispose();this.dressing.dispose();freeGroup(this)}
}
