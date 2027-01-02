import {runDown} from './life/knock-over.ts'
import {pavementLift} from './render/pavement-edge.ts'
import {shiftKey,stage} from './actors/figure-stage.ts'
import {stand} from './actors/stand.ts'
import {CarLeap,driverHurt,floatTime,type LeapWorld} from './sim/car-leap.ts'
import {Swimmer,draught} from './sim/swim.ts'
import {WallClimb,highest,lowest} from './sim/wall-climb.ts'
import {WaterMarks} from './render/water-marks.ts'
import {Marina} from './life/marina.ts'
import {berths} from './world/berths.ts'
import './ui/style.css'
import './ui/portrait.css'
import './ui/creator.css'
import './ui/street-play.css'
import './ui/service.css'
import './ui/opening.css'
import './ui/journey.css'
import {presentSteps} from './sim/presentation.ts'
import {enduring} from './sim/wear.ts'
import type {NpcImpactOptions} from './actors/npc-impact.ts'
import type {Heard} from './sound/city-sound.ts'
import {strikeProbe} from './actors/strike-probe.ts'
import {chooseJourney,freshProgress,optionsDialog,readOptions,rememberRoma,settingsMessage,storeOptions,type Options} from './ui/journey.ts'
import {trackOpening,retryAfterInstall} from './ui/opening.ts'
import {StreetSave} from './persistence/street-save.ts'
import {StreetSession} from './life/street-session.ts'
import {arrivalFixtures,resolveArrival} from './life/arrival.ts'
import {createServiceMarker} from './ui/service-marker.ts'
import {updateService} from './ui/service.ts'
import {updateContact} from './ui/contact-mark.ts'
import {driveReadout,streetHUD} from './ui/street-play.ts'
import {StreetPlay} from './life/street-play.ts'
import {DoorExit} from './actors/door-exit.ts'
import {DoorBoard,doorLook,doorFrame} from './actors/door-board.ts'
import {SaddleBoard} from './actors/saddle-board.ts'
import {StreetFleet} from './life/player-fleet.ts'
import {proportions} from './actors/appearance.ts'
import {isLocomotionMode} from './actors/player-capture.ts'
import {streetProfile,streetSteering} from './gameplay-profile.ts'
import {loadLead,type Lead} from './actors/lead.ts'
import {loadStreetLead} from './actors/street-lead.ts'
import {drawFigures,figureLibrary} from './actors/figures.ts'
import {portrait} from './render/portrait.ts'
import {ContactPools,underfoot} from './render/ground-light.ts'
import {enableOffline} from './ui/offline.ts'
import {keepLatestAddress,titleAddress} from './ui/latest-bookmark.ts'
import {launchAssets,watchStartup} from './ui/startup.ts'
import {DepotFleet} from './life/depot-fleet.ts'
import {Vector3} from 'three'
import {createPerson,createVehicle} from './actors/index.ts'
import {keepIdleVehicles} from './actors/vehicle.ts'
import {StreetLife} from './life/street-life.ts'
import {display,type Display} from './render/engine.ts'
import {prepareArrivalView} from './render/arrival-view.ts'
import {loadSurfaces,type Surfaces} from './render/materials.ts'
import {Sky,nightFactor} from './render/sky.ts'
import {Iris} from './render/iris.ts'
import {makeGuide} from './ui/guide.ts'
import {placeAt} from './roma/south-layout.ts'
import {entryPoint,findWalk,walkAt,walks,walkFloor as streetGround,type Walk} from './world/walks.ts'
import {receive} from './render/finish.ts'
import {loadFrontages,type FrontagePack} from './roma/frontages.ts'
import {hillHeight,loadHills} from './world/hills.ts'
import {Hills} from './render/hills.ts'
import {loadStar,type StarModel} from './roma/star-model.ts'
import {loadBuses,type TerminusBuses} from './roma/terminus-buses.ts'
import {Waterfront,Zone,standingInSquares,stageOutside} from './render/zone.ts'
import {coversView} from './world/district.ts'
import {StreetDrive,driveFloor} from './sim/street-drive.ts'
import {VehicleSupport} from './sim/vehicle-support.ts'
import {MotorCamera} from './render/motor-camera.ts'
import {DriveLens} from './render/drive-lens.ts'
import {TougeDrive} from './sim/touge-drive.ts'
import {EncounterFraming} from './render/encounter-framing.ts'
import {vehicleFootprint} from './life/traffic.ts'
import {StandingCars} from './render/standing-cars.ts'
import {ChaseCamera} from './render/chase.ts'
import {ViewHandover} from './render/view-handover.ts'
import {WalkLevel} from './render/walk-level.ts'
import {TalkCamera} from './render/talk-camera.ts'
import {prepareTreeSight} from './render/tree-sight.ts'
import {Physics,type Obstacle} from './sim/physics.ts'
import {Story} from './life/story.ts'
import {FootClearance} from './actors/foot-clearance.ts'
import {Walker} from './sim/walk.ts'
import {StridePace} from './sim/stride-pace.ts'
import {BrakeRoom} from './sim/brake-room.ts'
import {Motor,type VehicleKind} from './sim/motor.ts'
import {Controls,clearTakeover,el,takesOver} from './ui/input.ts'
import {radar} from './ui/radar.ts'
import {Guide} from './ui/way.ts'
import {Meter} from './ui/meter.ts'
import {StreetRadar} from './ui/street-radar.ts'
import {Pedals,sidewaysThumb} from './ui/pedals.ts'
import {DriveAssist} from './sim/drive-assist.ts'
import type {DriverInput} from './sim/motor.ts'
import {stations} from './world/stations.ts'
import {along} from './world/circuit.ts'
import {quickenGeometry} from './render/quick-geometry.ts'
import {serviceBay} from './life/garage.ts'
import {Wedged} from './sim/wedged.ts'
import {KerbPool} from './life/kerb-pool.ts'
import {phoneList,valetFee,type Entry} from './life/phone-list.ts'
import {stopwatch} from './life/lap.ts'
import {gates} from './world/circuit.ts'
import {makePhone} from './ui/phone.ts'
import {Stream,type MapData,type View} from './world/stream.ts'
import {makeKernel,roadAt,surface,type RoadKernel} from './world/street.ts'
import {type Point} from './world/types.ts'
import {DrivePilot,WalkPilot,type Step,type Wheel} from './sim/autopilot.ts'
import {makeErrandBar,makeTownMap,metres} from './ui/town-map.ts'
import {BlackWatch,comeBack,lighten,relief,reliefReason,returning} from './render/rescue.ts'

const params=new URLSearchParams(location.search)
const profile=streetProfile(params,import.meta.env.GTAMO_RECOVERY===true,import.meta.env.GTAMO_PAGES===true)
const capturedPace=profile.pace==='recorded'
// Keep the established gait. The new stop layer owns only an admitted
// sprint release; a turn, obstacle, combat or grade stays on the base gait.
const strideBrake=profile.motion==='W'||profile.motion==='X'||profile.motion==='N'&&params.get('stop')!=='short'
const steering=streetSteering(params,import.meta.env.GTAMO_PAGES===true)
const vaultMode=profile.vault
const footVault=vaultMode==='step'||vaultMode==='stride'
const vaultMotion=footVault||vaultMode==='leap'
const lab=params.get('mode')==='lab'
// Replays and older comparisons run on a street without the job.
const plain=params.get('story')==='off'
document.body.dataset.focus=lab?'lab':'street'
const repairPoint:Point=[serviceBay.x,serviceBay.z]
const dt=1/60,spawn:Point=lab?[24,-5.65]:[24,-10.56]
const shared=lab?undefined:entryPoint(params.get('start'))
let start=shared
const save=lab?undefined:new StreetSave()
let preferences=readOptions()
let afterRender:(()=>void)|undefined
const opening=trackOpening(percent=>{
  if(!el('retry').hidden)return
  el('launchTrack').setAttribute('aria-valuenow',String(percent))
  el('launchBar').style.transform='scaleX('+percent/100+')'
  el('launchPercent').textContent=percent+'%'
})
function showDestination(stop=walks[0]){
  el('launchPlace').textContent=stop.zh
  el('launchPortuguese').textContent=stop.pt
}
showDestination(start)
quickenGeometry()
/** The line of the Guia Circuit. */
const grid=along(0)
const spawnY=lab?0:streetGround(...spawn)??0
const initialFleet:[VehicleKind,number,number,number,number][]=[
  ['car',29,2.02,Math.PI/2,0x2e747e],['bike',34,-2.44,1.12,0xf3ad49],
  ['car',47,2.02,Math.PI/2,0xa23c33],['car',59,2.02,Math.PI/2,0xd7dadf],
  ['bike',36.4,-2.44,1.12,0x5f7295],['bike',38.25,-2.44,1.12,0x885740],
  ['bus',-147.2,-29,.004,0x277771]
]
function notice(message:string){
  const t=el('toast')
  t.textContent=message;t.hidden=false
  clearTimeout(noticeTimer);noticeTimer=window.setTimeout(()=>{t.hidden=true},3200)
}
let noticeTimer=0
function fail(e:unknown){
  console.error(e)
  el('loading').hidden=false;el('play').inert=true
  el('loading').classList.remove('atTitle','selecting')
  el('loading').classList.add('failed')
  el('titleMenu').hidden=el('journeySelect').hidden=true
  el('launchInfo').hidden=false
  el('progress').textContent='未能啟動遊戲。'+(e instanceof Error?e.message:String(e))
  el('retry').hidden=false
}
// The picture went away. Without this the street stays black behind the buttons.
const release=import.meta.env.VITE_UPDATE_ISO as string
const reopened=lab||params.has('view')?undefined:returning()
let journey:{start?:string;fresh:boolean}|undefined,seen=-Infinity,leaving=false
document.addEventListener('visibilitychange',()=>{seen=performance.now()})
window.addEventListener('pagehide',()=>{leaving=true})
window.addEventListener('pageshow',e=>{if(e.persisted)leaving=false})
function pictureLost(why:string){
  if(leaving)return
  leaving=true
  const away=document.hidden||performance.now()-seen<4000
  if(!lighten(release,why,away)){
    fail(new Error('部機嘅圖像資源唔夠，畫唔到條街。請關閉其他分頁再試。（'+why.slice(0,80)+'）'))
    return
  }
  if(journey)comeBack(journey)
  const again=()=>{
    const go=()=>location.reload()
    // Money and the place reached first, but never wait long for them.
    void Promise.race([Promise.resolve(save?.flush()).catch(()=>{}),new Promise(ok=>setTimeout(ok,500))]).then(go)
  }
  if(document.hidden)document.addEventListener('visibilitychange',again,{once:true})
  else again()
}
// Say so where the version is shown: the reason is what a report needs.
if(!lab&&relief(release)){
  el('titleVersion').dataset.light='輕量畫面 '+relief(release)
  el('pauseVersion').dataset.light='輕量畫面 '+relief(release)+' · '+(reliefReason(release)??'')
}
const retry=el<HTMLButtonElement>('retry')
retry.onclick=()=>{
  retry.disabled=true;retry.textContent='重新載入中…'
  void retryAfterInstall(offline,()=>location.reload())
}
/** Metres somebody drops unhurt, and the drop nobody survives. */
const safeDrop=3.2,deadlyDrop=11.5
class Game {
  view:Display
  session?:StreetSession
  private way=new Guide()
  private meter=new URLSearchParams(location.search).get('fps')==='1'?new Meter(()=>{const r=this.view.renderer,i=r.info.render;return '畫質 '+r.getPixelRatio().toFixed(1)+' · '+('drawCalls'in i?i.drawCalls:i.calls)+' 批 · '+this.view.backend}):undefined
  private mini=lab?undefined:new StreetRadar(el<HTMLCanvasElement>('radar'),true)
  private helm=new DriveAssist()
  private pedals=new Pedals(steering==='lane')
  private braking=false
  serviceMarker=lab?undefined:createServiceMarker(el('routeService'))
  input=new Controls(()=>{this.session?.cancel();if(!this.drive)this.player.stopOnSurfaceChange()})
  physics=Object.assign(new Physics(),{everywhere:!lab})
  private footRoom=new FootClearance(this.physics)
  private brakeRoom=(profile.motion==='V'||strideBrake)&&!lab?new BrakeRoom(this.physics):undefined
  // The walk map ends at the kerb. A carriageway has the road's own height.
  // The same under a shoe, with the height of the paving that is drawn.
  private shoeGround=(x:number,z:number)=>{
    const zone=this.zone!
    const p=this.player.ground
    return (Math.abs(p)<.6?zone.street.footGround(x,z):undefined)??surface(zone.data.district,zone.data.altitude,x,z,this.player.ground).y
  }
  private brakeGround=(x:number,z:number)=>streetGround(x,z)??
    surface(this.zone!.data.district,this.zone!.data.altitude,x,z,this.player.ground).y
  private clearBrake=(x:number,y:number,z:number)=>!!this.brakeRoom&&this.play?.encounters.directedYaw===undefined&&
    this.brakeRoom.clear(x,y,z,this.player.yaw,this.hero.motion,this.zone!.street.footGround,
      this.cars,this.life?.traffic?.cars,this.play?.fleet?.curb?.motor)
  hero:Lead
  inspection?:()=>void
  pools:ContactPools
  friend=lab?createPerson({variant:2}):undefined
  player=new Walker(this.physics,...spawn)
  cars=(lab?initialFleet:[]).map(([kind,x,z,yaw,color])=>({motor:new Motor(this.physics,kind,x,z,yaw),model:createVehicle(kind,color)}))
  drive?:Motor
  private boarding?:DoorBoard|SaddleBoard
  private exiting?:DoorExit
  private readonly trees:Awaited<ReturnType<typeof prepareTreeSight>>
  life?:StreetLife
  play?:StreetPlay
  story?:Story
  private hudHands?:StreetPlay['handMode']
  lastPose=0
  sky:Sky
  stream:Stream
  data:MapData
  materials:Surfaces
  kernel:RoadKernel
  zone?:Zone
  star?:StarModel
  buses?:TerminusBuses
  private gone=false
  waterfront?:Waterfront
  private parking?:ReadonlySet<Obstacle>
  focus=new Vector3()
  chase=new ChaseCamera(!lab)
  private readonly handover=new ViewHandover()
  private level=new WalkLevel()
  private talkCamera=new TalkCamera()
  framing=new EncounterFraming()
  private standing=new StandingCars()
  carCamera=new MotorCamera()
  private lens=new DriveLens()
  private lying=0
  private fovLift=0
  support=new VehicleSupport()
  private dynamics=profile.vehicle
  roadDriver=this.dynamics==='touring'?new StreetDrive(this.support,'touring',steering==='precision'?'precision':undefined):
    this.dynamics==='inertia'?new StreetDrive(this.support,'inertia'):
    this.dynamics==='rack'?new StreetDrive(this.support,'rack'):
    this.dynamics==='cage'?new StreetDrive(this.support,'cage'):
    this.dynamics==='manifold'?new StreetDrive(this.support,'manifold'):
    this.dynamics==='exchange'?new StreetDrive(this.support,'exchange'):
    this.dynamics==='articulated'?new StreetDrive(this.support,'articulated'):
    this.dynamics==='compliant'?new StreetDrive(this.support,'compliant'):
    this.dynamics==='crush'?new StreetDrive(this.support,'crush'):
    this.dynamics==='sprung'?new StreetDrive(this.support,'sprung'):
    this.dynamics==='hybrid'?new StreetDrive(this.support):undefined
  private bodyTilt?:{pitch:number;roll:number;y:number}
  target:Point=[52,-7.35]
  route:Point[]=[]
  hour=lab?19.2:15.9
  private readonly stride=new StridePace()
  private latched=false
  wet=0
  age=0
  frames=0
  guide?:ReturnType<typeof makeGuide>
  pendingWalk?:Walk
  paused=false
  firstFrame=true
  private prepared=false
  private warming?:'busy'|'done'
  last=0
  private lastInterval=0
  accumulator=0
  request=0
  debug=new URLSearchParams(location.search).get('diagnostics')==='1'
  private floorStatus='pending'
  private readonly samples:Record<string,{frame:number;count:number}>={}
  private readonly traceContact=this.debug&&new URLSearchParams(location.search).get('contacts')==='1'
  constructor(view:Display,kernel:RoadKernel,stream:Stream,data:MapData,materials:Surfaces,hero:Lead,
      trees:Awaited<ReturnType<typeof prepareTreeSight>>,session?:StreetSession,frontages?:FrontagePack){
    this.input.floating=!lab
    this.trees=trees
    this.session=session
    this.hero=hero
    this.player.strideVault=vaultMode==='stride'
    if(!lab){this.player.lift=4.6;this.player.crouch=.1}
    const motion=profile.motion
    if(isLocomotionMode(motion))hero.setLocomotion(motion)
    this.fitPerson()
    this.pools=new ContactPools(view.scene,!lab)
    // Read-only handle for the replay and render census tools.
    if(this.debug)Object.assign(globalThis,{gtamoView:view,gtamoGame:this,gtamoMotor:Motor})
    this.materials=materials;this.view=view;this.kernel=kernel;this.stream=stream;this.data=data
    this.sky=new Sky(view.scene,view.finish)
    if(!lab)this.sky.glow=.42
    // The street opens with the plain hotel; the finished one takes its place.
    if(!lab)void loadStar().then(m=>{if(this.gone)m.dispose();else this.star=m},e=>console.warn('StarWorld model',e))
    if(!lab)void loadBuses().then(m=>{if(this.gone){m.dispose();return}this.buses=m;this.view.scene.add(m);this.view.finish?.refresh()},e=>console.warn('Bus model',e))
    // Compare the same street and skeleton using an explicit source. Fault
    // injection is restricted to a diagnostic session and reports invalid.
    const strike=profile.strike
    let exchange:NpcImpactOptions={floorTake:true,floorBrace:true,strikeSource:strike==='cmu'?'cmu':'prior'}
    if(this.debug){
      const mode=params.get('combat')
      const floor=params.get('fall')??mode
      const sample=(name:string,frame:number)=>{
        const s=this.samples[name]??={frame,count:0}
        s.frame=frame;s.count++
      }
      exchange={
        floorTake:floor==='legacy'||floor==='disabled'?floor:true,
        floorData:floor==='invalid'?null:undefined,
        floorSupport:floor!=='unconstrained',
        floorBrace:floor!=='prior',
        floorRise:params.get('rise')==='extended'?'extended':undefined,
        onFloorStatus:status=>{if(this.floorStatus!=='invalid')this.floorStatus=status},
        mode:mode==='legacy'||mode==='disabled'?mode:'enabled',
        sequence:params.get('sequence')==='prior'?'prior':'recorded',
        sequenceData:params.get('sequence')==='invalid'?{}:undefined,
        data:mode==='invalid'?{jab:new Int16Array(),knockback:new Int16Array()}:undefined,
        strikeSource:strike==='cmu'||strike==='invalid'?'cmu':strike==='disabled'?'disabled':'prior',
        strikeData:strike==='invalid'?{}:undefined,
        onSample:sample,onSequenceSample:sample,onStrikeSample:sample,onResponseSample:sample}
    }
    const response=profile.response
    exchange.response=response==='brace'||response==='load'||response==='disabled'?response:'prior'
    exchange.floorObstacles=()=>this.zone?.obstacles??[]
    this.life=new StreetLife(view.scene,data.circuit,this.cars.map(c=>c.motor),exchange)
    this.life.localCars=!lab
    if(!lab)keepIdleVehicles(16)
    if(!lab){
      this.life.support=this.support
      this.play=new StreetPlay(this.physics,this.player,this.life,hero,view.scene,(x,z,y)=>{
        const v=this.zone?.data
        return !!v&&surface(v.district,v.altitude,x,z,y).kind==='sea'
      },notice,params.get('blood')!=='bone'&&params.get('blood')!=='off',params.get('blood')==='wick'?'wick':'print')
      this.play.blood.enabled=params.get('blood')!=='off'
      if(data.scenery){
        this.waterfront=new Waterfront(data.scenery,kernel,materials,new Set(this.play.props.items.map(p=>p.id)),frontages)
        this.trees.attach(this.waterfront.roma.furnish)
        this.session?.restoreOwner(this.waterfront.roma.parked)
        this.parking=new Set([...this.waterfront.roma.parked.colliders,...this.waterfront.yards.buses.map(b=>b.solid)])
        if(this.roadDriver?.exchange){
          this.physics.parkingClear=this.life.parkingClear
          this.physics.onParkingShift=(seed,box)=>{
            this.life!.shiftCurb(seed,box)
            if(this.zone)this.zone.obstacles=this.zone.obstacles.slice()
          }
        }
        const refresh=()=>{
          const zone=this.zone!
          // The camera caches a spatial index by array identity.
          zone.obstacles=zone.obstacles.slice()
          this.physics.refreshParking()
        }
        this.play.fleet=new StreetFleet(this.physics,this.player,hero.root,view.scene,this.cars,this.waterfront.roma.parked,refresh)
        this.play.fleet.animateBays=true
        this.kerbs=new KerbPool(this.waterfront.roma.parked)
        this.kerbs.onReturn=seed=>this.life!.parkCurb(seed)
        this.kerbs.clear=b=>this.life!.bayFree(b)
        const standing=this.waterfront.roma.parked.colliders
        this.life.besideParked=(x,z)=>standing.some(c=>c.height!==0&&Math.abs(c.x-x)<9&&Math.abs(c.z-z)<9)
        this.play.fleet.narrowDoor=.4
        this.play.fleet.depot=new DepotFleet(this.waterfront.yards.buses,this.physics,refresh,this.support)
        this.play.fleet.onParking=(seed,motor)=>this.life!.parkCurb(seed,motor)
        this.play.fleet.exitFloor=(motor,point,sweep,reclaim)=>{
          const y=this.support.exitHeight(motor,this.zone!.data,point)
          if(y!==undefined&&this.life!.doorFree(point.x,y,point.z,motor,sweep,reclaim))return y
        }
        this.play.fleet.beforePark=(motor,model)=>{
          model.sync(motor)
          this.support.apply(motor,model.root)
          model.root.updateMatrix()
        }
      }
    }
    if(this.play&&!plain){
      const game=this
      this.story=new Story({player:this.player,physics:this.physics,life:this.life,play:this.play,scene:view.scene,
        get drive(){return game.drive},travel:w=>this.travel(w),earn:n=>this.session?.earn(n),
        get cash(){return game.session?.cash??0},get carts(){return game.zone?.street.carts??[]},
        get doors(){return game.zone?.block.shops??[]},wear:dye=>{(game.hero as {wear?(d?:typeof dye):void}).wear?.(dye)},
        dry:(x,z)=>{const s=game.zone?.data;return !s||surface(s.district,s.altitude,x,z,0).kind!=='sea'},
        paved:(x,z)=>{const s=game.zone?.data;return !!s&&surface(s.district,s.altitude,x,z,0).kind==='land'},note:notice,
        get cabin(){return game.cars.find(c=>c.motor===game.drive)?.model},
        hold:value=>{
          this.input.reset();this.input.active=!value
          this.paused=value;this.accumulator=0;this.last=performance.now();this.play?.silence(value||this.muted)
        }})
    }
    view.scene.add(this.hero.root)
    if(this.friend){
      el<HTMLButtonElement>('guidePin').disabled=true
      this.friend.root.userData.person=true
      view.scene.add(this.friend.root)
      this.friend.root.position.set(this.target[0],0,this.target[1])
      this.friend.root.rotation.y=-1.13
    }else{
      this.player.place(...spawn,spawnY)
      this.input.yaw=Math.PI/2;this.input.pitch=.087
      this.applyOptions(preferences)
      el('manual').innerHTML='推盡搖桿係慢跑，輕推係行路。輕按跑步鍵就一直衝刺，放開搖桿或再按先停。拖動畫面轉鏡。駕駛時鏡頭跟車，停定後繼續按住煞車就會倒車。<br>WASD 移動或駕駛 · Shift 跑步 · 空白 跳躍或煞車<br>E 互動 · H 截車或放低 · J 拉司機 · R 維修 · M 地圖（放標記，自動行或者揸過去）<br>F 出拳或反擊 · G 踢腿 · Q 格擋 · C 閃避 · Esc 暫停'
    }
    if(!lab&&data.scenery&&data.resident){
      const atlas=el('atlas')
      atlas.firstChild!.textContent='街區導覽 '
      const pin=el('guidePin')
      this.guide=makeGuide(data,()=>{
        this.input.active=true
        this.pause(!el('pause').hidden||document.hidden)
      },s=>this.travel(s))
      const map=el<HTMLButtonElement>('mapButton')
      map.setAttribute('aria-label','小地圖，打開大地圖')
      this.town=makeTownMap(data,{
        go:to=>this.sendTo(to),mark:to=>{this.marker=to;this.way.route=this.route=[]},stop:()=>this.endErrand(),
        guide:()=>this.openGuide(),
        close:()=>{this.input.active=true;this.pause(!el('pause').hidden||document.hidden)}
      })
      this.phone=makePhone(e=>this.dial(e),()=>{this.input.active=true;this.pause(!el('pause').hidden||document.hidden)})
      el('openPhone').onclick=()=>this.openPhone()
      this.errandBar=makeErrandBar(()=>this.endErrand('停咗，標記仲喺地圖度。'),()=>{if(this.errand)this.errand.hurry=!this.errand.hurry})
      map.setAttribute('aria-haspopup','dialog');map.setAttribute('aria-controls','townMap')
      pin.onclick=atlas.onclick=()=>this.openGuide();map.onclick=()=>this.openTown()
    }
    el('openCreator').onclick=el('showCreator').onclick=()=>this.inspect(true)
    el('heroView').onclick=el('showPortrait').onclick=()=>this.inspect()
    for(const car of this.cars)view.scene.add(car.model.root)
    this.stream.onError=fail
    this.stream.onView=v=>{
      if(this.zone&&!this.pendingWalk&&this.waterfront&&this.data.resident&&!coversView(this.data.resident,v)){
        this.stream.stage(stageOutside(v,this.kernel,this.materials,this.waterfront,next=>this.enterDistrict(v,next),solids=>this.physics.prepare(solids,this.parking)))
      }else try{this.enterDistrict(v)}catch(e){fail(e)}
    }
    if(!lab&&this.waterfront&&params.get('town')!=='0'){const town=this.waterfront.spread((i,j)=>this.stream.tile(i,j));this.stream.onTile=t=>town.receive(t)}
    this.stream.onPath=p=>{this.route=p??[];this.way.route=this.route}
    el('engine').textContent=view.backend
    el('menu').onclick=()=>this.pause(true)
    el('resume').onclick=()=>this.pause(false)
    const reportOptions=(stored:boolean)=>{
      const warning=el('optionsWarning')
      warning.textContent=settingsMessage(true,stored)
      warning.hidden=stored
      if(!stored)warning.scrollIntoView({block:'nearest'})
    }
    el('pauseOptions').onclick=()=>{
      this.input.reset();this.input.active=false
      optionsDialog({...preferences,time:this.hour>=18||this.hour<6?19.2:this.hour>=14?15.9:11,rain:this.wet,look:this.input.lookSpeed},
        (value,stored)=>{
          preferences=value;this.applyOptions(value)
          reportOptions(stored)
        },()=>{this.input.reset();this.input.active=true})
    }
    el('returnTitle').onclick=async()=>{
      this.input.active=false
      await save?.flush()
      const url=titleAddress()
      for(const key of ['start','mode','view'])url.searchParams.delete(key)
      location.replace(url)
    }
    const quickSetting=(change:Partial<Options>)=>{
      preferences={...preferences,...change}
      if(!lab)reportOptions(storeOptions(preferences))
    }
    el('time').onclick=()=>{
      this.hour=this.hour>=6&&this.hour<18?19.2:11
      quickSetting({time:this.hour})
      el('time').querySelector('span')!.textContent=this.hour>18?'入夜':'日間'
    }
    el('weather').onclick=()=>{
      this.wet=1-this.wet
      quickSetting({rain:this.wet})
      el('weather').querySelector('span')!.textContent=this.wet?'下雨':'晴天'
    }
    el('homeStreet').onclick=()=>this.home()
    document.addEventListener('visibilitychange',this.visibility)
    const saved=!start&&session?.stop!=='roma'?findWalk(session?.stop??null):undefined
    const first=start??saved
    showDestination(first)
    opening.done('scene')
    if(first)this.travel(first)
    else this.stream.focus(...spawn)
  }
  private muted=false
  applyOptions(options:Options){
    this.muted=!!options.mute;this.play?.silence(this.paused||this.muted)
    this.view.setAutomatic(!lab&&!options.fullResolution)
    this.hour=options.time;this.wet=options.rain;this.input.lookSpeed=options.look
    el('time').querySelector('span')!.textContent=this.hour>18?'入夜':'日間'
    el('weather').querySelector('span')!.textContent=this.wet?'下雨':'晴天'
  }
  fitPerson(){
    const {height,radius}=proportions(this.hero.look)
    this.physics.sizePerson(height,radius)
  }
  inspect(edit=false){
    if(this.inspection)return
    if(this.drive){notice('停定落車後就可以睇人物。');return}
    this.pause(true);this.input.active=false
    this.view.setAutomatic(false)
    this.inspection=portrait(this.view,this.hero,()=>{
      this.view.setAutomatic(!lab&&!preferences.fullResolution)
      this.fitPerson()
      this.inspection=undefined;this.input.active=true;this.pause(false)
    },edit)
  }
  private town?:ReturnType<typeof makeTownMap>
  /** Clothes shops that are open, in the streets now built. */
  private get clothes(){const from=this.zone?.block.shops;if(from!==this.wearFrom){this.wearFrom=from;this.wearAt=(from??[]).filter(s=>s.front?.trade==='clothes'&&!s.front.shut).map(({x,z})=>({x,z}))}return this.wearAt}
  private wearFrom?:Zone['block']['shops']
  private wearAt:{x:number;z:number}[]=[]
  private errandBar?:ReturnType<typeof makeErrandBar>
  private marker?:Point
  /** The hero on their own way to the marker. */
  private errand?:{to:Point;drive:boolean;route:Point[];pilot?:WalkPilot|DrivePilot;hurry:boolean;age:number;again:number;waiting:boolean}
  private auto?:Exclude<Step|Wheel,string>
  /** Awnings and sign beams that only the lens has to keep out of. They stand on more streets than Rua de Roma. */
  private get lensBounds(){return (this.waterfront?.roma??this.zone!.roma)?.cameraBounds}
  private phone?:ReturnType<typeof makePhone>
  /** Jobs, rides and shops at hand, in one place. The street waits meanwhile. */
  openPhone(){
    const {story}=this
    if(this.paused||this.inspection||this.pendingWalk||!this.phone||this.phone.active||!story||story.view.deciding||this.boarding||this.exiting||!this.waterfront)return
    this.play?.cancelActions();this.framing.reset();this.session?.cancel()
    this.input.reset();this.input.active=false
    this.paused=true;this.accumulator=0
    const at=this.current,bikes=this.waterfront.roma.parked.colliders.filter(c=>c.width<1&&c.height!==0&&(c.base??0)>-9),chapter=story.chapter
    const best=story.lap.best,drive=this.drive
    this.phone.open({clock:el('clock').textContent??'',cash:story.cash,task:story.busy,list:phoneList({
      me:{x:at.x,z:at.z},...(drive?{driving:this.life?.taxis.has(drive)?'taxi' as const:drive.kind==='bike'?'bike' as const:'car' as const}:{}),
      stars:story.police.stars,cash:story.cash,task:chapter?.open&&story.busy===chapter.title?'':story.busy,...(chapter?{story:chapter}:{}),
      bikes,race:{x:gates.at(-1)!.x,z:gates.at(-1)!.z},...(best?{best:stopwatch(best.time)}:{}),
      food:this.zone?.street.carts??[],clothes:this.clothes,spray:stations})})
  }
  private dial(e:Entry){
    const {story}=this
    if(!story)return
    if(e.id==='map'){this.openTown();return}
    if(e.id==='car'){
      const at=story.bring()
      if(!at){notice('附近冇位停車，行開少少再叫。');return}
      story.pay(valetFee);this.marker=[at.x,at.z];this.way.route=this.route=[]
      notice('架車泊咗喺 '+Math.round(Math.hypot(at.x-this.player.x,at.z-this.player.z))+' 米外，地圖有標記。');return
    }
    if(e.id==='food'||e.id==='taxi'||e.id==='story'&&!e.to)story.ask(e.id)
    if(e.to)this.sendTo([e.to.x,e.to.z])
  }
  openTown(){
    if(this.paused&&el('pause').hidden||this.inspection||this.pendingWalk||!this.town||this.town.active||this.guide?.active)return
    this.play?.cancelActions();this.framing.reset();this.session?.cancel()
    this.input.reset();this.input.active=false
    this.paused=true;this.accumulator=0
    const {x,z,yaw}=this.current
    this.town.open({places:[...stations.map(s=>({x:s.x,z:s.z,kind:'spray' as const})),...(this.zone?.street.carts??[]).map(c=>({x:c.x,z:c.z,kind:'food' as const})),...this.clothes.map(c=>({...c,kind:'wear' as const})),{x:grid.x,z:grid.z,kind:'race' as const}],
      player:{x,z,yaw},driving:!!this.drive,going:!!this.errand,route:this.errand?.route??[],
      ...(this.marker?{marker:this.marker}:{}),...(this.story?.chart?{task:this.story.chart}:{})})
  }
  private sendTo(to:Point){
    this.marker=to
    clearTakeover(this.input.pressed)
    this.errand={to,drive:!!this.drive,route:[],hurry:false,age:0,again:0,waiting:false}
    this.plan()
  }
  private plan(){
    const e=this.errand,a=this.current
    if(!e||e.waiting)return
    e.drive=!!this.drive;e.waiting=true;e.age=0
    this.stream.way([a.x,a.z],a.yaw,e.to,e.drive,path=>{
      if(this.errand!==e)return
      e.waiting=false
      if(!path||path.length<2){this.endErrand(e.drive?'搵唔到車路去嗰度。':'搵唔到路行去嗰度。');return}
      e.route=path
      e.pilot=e.drive?new DrivePilot(path):new WalkPilot(path)
    })
  }
  private endErrand(words?:string,arrived=false){
    if(!this.errand)return
    this.errand=undefined;this.auto=undefined
    if(arrived)this.marker=undefined
    this.errandBar?.show(undefined)
    if(words)notice(words)
  }
  /** One tick at the hero's own controls. Any control of the player's wins. */
  private pilot():Exclude<Step|Wheel,string>|undefined{
    const e=this.errand,ctrl=this.input,p=this.player,m=this.drive
    if(!e)return
    const taken=Math.hypot(ctrl.forward,ctrl.right)>.25||takesOver(ctrl.pressed)||
      !!m&&ctrl.down('KeyW','ArrowUp','KeyS','ArrowDown','BrakeReverse','Reverse','Space','ShiftLeft','ShiftRight')
    if(taken){this.endErrand('你接手喇。標記仲喺地圖度。');return}
    if(!m&&(this.play?.cameraOpponent||this.play?.combatFootwork)){this.endErrand('有人埋身，停低先。');return}
    // Getting in or out, or in the middle of a word: carry on afterwards.
    if(this.boarding?.locked||this.exiting||this.play?.locked||this.play?.approach!==undefined||this.life?.pulling||this.story?.talk)return
    e.age+=dt
    if(e.drive!==!!m){e.pilot=undefined;this.plan();return m?{brake:true}:undefined}
    if(!e.pilot)return m?{brake:true}:undefined
    const traffic=this.life?.traffic
    let next:Step|Wheel
    if(m&&e.pilot instanceof DrivePilot){
      const others=this.cars.filter(c=>c.motor!==m).map(c=>c.motor)
      next=e.pilot.step(m,{cars:[...traffic?.cars??[],...others],people:traffic?.people??[],signals:traffic?.signals??[]},dt)
      if(e.pilot.astray>13&&e.age>3){e.pilot=undefined;this.plan();return {brake:true}}
    }else if(!m&&e.pilot instanceof WalkPilot){
      next=e.pilot.step(p,{free:(x,z)=>this.physics.isClear(x,p.y+.14,z),open:(x,z)=>this.life?.doorFree(x,p.y,z)??true,cars:traffic?.cars??[]},dt)
    }else return
    if(next==='there'){
      const [x,z]=e.to,a=this.current,far=Math.hypot(x-a.x,z-a.z)
      this.endErrand(far<9?'到咗。':e.drive?'車去到最近嘅路邊喇，仲有 '+metres(far)+'。':'行到最近嘅位喇，仲有 '+metres(far)+'。',true)
      return m?{brake:true}:undefined
    }
    if(next==='stuck'){
      if(e.again++<2){e.pilot=undefined;this.plan();return m?{brake:true}:undefined}
      this.endErrand('前面過唔到，你帶一帶路。')
      return
    }
    return next
  }
  openGuide(){
    if(this.paused&&el('pause').hidden||this.inspection||this.pendingWalk||!this.guide||this.guide.active)return
    this.play?.cancelActions();this.framing.reset();this.session?.cancel()
    this.input.reset();this.input.active=false
    this.paused=true;this.accumulator=0
    this.guide.open(this.current,!!this.drive)
  }
  travel(stop:Walk){
    if(this.pendingWalk)return
    this.endErrand();this.marker=undefined
    this.play?.fleet?.finishBayExit()
    this.boarding=undefined;this.exiting=undefined
    this.play?.leave(this.drive);this.drive=undefined;this.input.driving=false;this.session?.cancel()
    this.input.reset();this.input.active=false
    this.pendingWalk=stop
    this.paused=true
    this.stream.focus(...stop.point,true)
  }
  private kerbs?:KerbPool
  private readonly kerbAt={x:Infinity,z:Infinity}
  /** Where the player was last set down, until the streets there are built. */
  private readonly landed={x:Infinity,z:Infinity}
  enterDistrict(v:View,prepared?:Zone){
    if(this.zone?.retain(v))this.physics.unready()
    else{
      const next=prepared??new Zone(v,this.kernel,this.materials,!lab,this.data.resident,this.waterfront)
      // Parked vehicles take their places before the walls of the district are set.
      if(this.kerbs){
        const at=this.pendingWalk?{x:this.pendingWalk.point[0],z:this.pendingWalk.point[1]}:this.drive??this.player
        this.kerbs.district(next.street.bays,next.obstacles)
        this.kerbs.update(at,!!this.pendingWalk||this.firstFrame||Math.hypot(at.x-this.landed.x,at.z-this.landed.z)<60)
        this.landed.x=Infinity
      }
      this.physics.replace(next.obstacles,this.parking)
      this.zone?.dispose()
      if(!lab)this.trees.attach(next)
      this.zone=next;this.view.scene.add(next);if(this.view.finish){receive(next);if(this.waterfront)receive(this.waterfront);this.view.finish.refresh()};this.sky.use(next.street)
    }
    const {street,roma}=this.zone
    if(this.life){
      const other=roma?.colliders??this.waterfront?.roma.parked.colliders??[]
      const fixed=[...street.obstacles,...standingInSquares(this.zone.block?.colliders??[]),...other,...(this.waterfront?.yards.colliders??[]),...(this.waterfront?.gates.colliders??[])]
      const nearby=fixed.filter(o=>Math.abs(o.x-v.x)<235&&Math.abs(o.z-v.z)<235&&o.height!==0)
      this.life.updateDistrict(v,arrivalFixtures(this.pendingWalk,nearby))
    }
    const destination=this.pendingWalk
    if(destination){
      const city=this.waterfront
      const parked=city&&[...city.roma.parked.colliders,...city.yards.buses.map(b=>b.solid)]
      const at=resolveArrival(destination,v,this.physics,(x,y,z)=>this.life?.doorFree(x,y,z)??true,parked)
      if(!at){
        this.guide?.finish()
        throw Error('起步位置受阻，請重試。')
      }
      this.player.place(at.x,at.z,at.y)
      // Only guide travel updates an existing checkpoint. A shared initial view is a visit.
      if(!this.firstFrame||!save?.revision)this.session?.arrive(destination.id)
      this.input.yaw=this.player.yaw=destination.yaw;this.input.pitch=destination.pitch
      this.level.open(lab?1:destination.pitch)
      this.hero.reset();this.chase.reset();this.framing.reset()
      this.pendingWalk=undefined;this.guide?.finish()
      this.input.active=true;this.pause(document.hidden)
      this.hud()
    }
    if(this.firstFrame){
      opening.done('district')
      this.firstFrame=false
      this.loop(performance.now())
    }
  }
  home(){
    if(!lab){this.play?.encounters.reset();this.travel(walks[0]);return}
    if(this.drive){this.drive.seated=false;this.drive.speed=0;this.drive=undefined}
    this.view.scene.add(this.hero.root)
    this.player.place(...spawn,spawnY);this.hero.reset();this.chase.reset();this.framing.reset()
    this.input.yaw=this.player.yaw=Math.PI/2-(lab?.115:0);this.input.pitch=lab?.15:.087
    this.stream.focus(...spawn,true);this.pause(false)
  }
  private visibility=()=>{
    this.view.resetTiming()
    if(document.hidden)this.pause(true)
    else this.view.backdrop.invalidate()
  }
  pause(value:boolean){
    if(this.inspection||this.pendingWalk||this.guide?.active||this.town?.active||this.phone?.active||this.story?.view.deciding)return
    if(value)this.view.backdrop.invalidate()
    if(value&&!this.paused){
      this.play?.cancelActions();this.framing.reset();this.session?.cancel()
      if(this.session)this.serviceHUD()
    }
    this.paused=value;this.play?.silence(value||this.muted)
    this.view.resetTiming()
    this.pedals.reset()
    if(!value&&this.zone&&this.play?.handMode!==this.hudHands)this.hud()
    el('pause').hidden=!value
    this.input.reset()
    this.last=performance.now();this.accumulator=0;this.lastInterval=0
  }
  get curbSeed(){return this.play?.fleet?.curb?.model.target.seed}
  private serviceHUD(){
    const s=this.session
    if(!s)return
    const state=s.state(this.drive,this.curbSeed)
    updateService(state,this.drive,this.input.yaw,!!this.zone?.roma,this.story?.pitOffer()??(this.adrift?{ready:true,price:0,tip:'架車郁唔到？',act:'返落路'}:undefined))
    this.serviceMarker?.update(state.confirming,state)
  }
  private readonly wedged=new Wedged()
  /** Wedged, with nobody chasing who would make it a way out. */
  private get adrift(){return this.wedged.stuck&&!!this.drive&&!!this.story&&!this.story.police.stars}
  private requestService(v:Motor){
    const s=this.session
    if(this.story?.pitStart(v))return
    if(this.adrift){
      if(!this.story!.rescue(v)){notice('附近冇路放得低架車，落車行開先。');return}
      this.wedged.reset();this.support.reset(v);this.carCamera.reset();this.lens.reset()
      this.input.reset();this.input.yaw=v.yaw;this.input.pitch=.18;this.stream.focus(v.x,v.z);this.serviceHUD();return
    }
    if(!s||!this.zone?.roma)return
    const result=s.press(v,this.curbSeed,(x,y,z,r,motor)=>
      !!this.zone?.roma&&this.physics.isClear(x,y,z,r)&&!!this.life?.doorFree(x,y,z,motor))
    if(result.step==='quote'){
      clearTimeout(noticeTimer)
      el('toast').hidden=true
    }else if(result.step==='towed'){
      this.support.reset(v);this.carCamera.reset();this.lens.reset()
      this.input.reset();this.input.yaw=v.yaw;this.input.pitch=.18
      this.stream.focus(v.x,v.z)
      notice(result.paid?'已拖到維修點 · MOP '+result.paid:'拖車費已付，請確認維修。')
    }else if(result.step==='paid')notice('已修好，收費 MOP '+result.paid+'。')
    else if(result.step==='blocked')notice('維修點有車或者行人，暫時未能拖車。')
    else if(result.step==='decline')notice('去羅馬街維修點，對正斜口停車。')
    // The car's condition and the wallet must change on the same frame.
    if(result.step==='paid')this.hud()
    else this.serviceHUD()
  }
  get current(){return this.drive??this.player}
  private *vehicles(){
    for(const {motor} of this.cars)yield {at:motor,size:{half:motor.length/2,side:motor.width/2}}
    for(const car of this.life?.traffic?.cars??[])yield {at:car,size:vehicleFootprint(car)}
  }
  nearestCar(){
    return this.cars.filter(c=>c.motor.canEnter(this.player))
      .sort((a,b)=>Math.hypot(a.motor.x-this.player.x,a.motor.z-this.player.z)-Math.hypot(b.motor.x-this.player.x,b.motor.z-this.player.z))[0]
  }
  interact(){
    if(this.drive){
      if(!this.drive.exit(this.player)){notice('停定架車，留返少少位落車');return}
      this.drive=undefined;this.view.scene.add(this.hero.root)
      return
    }
    const near=this.nearestCar()
    if(near?.motor.enter(this.player)){
      this.drive=near.motor
      near.model.seat.add(this.hero.root)
      this.hero.root.position.set(0,0,0);this.hero.root.rotation.set(0,0,0)
      this.input.yaw=this.drive.yaw
    }else if(Math.hypot(this.player.x-this.target[0],this.player.z-this.target[1])<2.7){
      notice('阿澄　你嚟得啱，有件嘢想托你送。')
    }else notice('行近街坊或車門再試')
  }
  step(){
    const scene=this.zone!.data,ctrl=this.input,grab=this.life?.pulling
    const auto=this.auto=this.pilot(),afoot=auto&&'push'in auto?auto:undefined,wheel=auto&&!('push'in auto)?auto:undefined
    if(lab&&ctrl.take('KeyE'))this.interact()
    if(!lab)this.ashoreOrAboard()
    if(this.play){
      const prior=this.drive,service=ctrl.take('KeyR')
      // Before the street takes the same key for hailing a car.
      if(!lab&&prior&&!this.boarding?.locked&&ctrl.take('KeyH'))this.play.honk(prior,this.view.camera.position,ctrl.visibleYaw??ctrl.yaw)
      if(this.boarding?.locked)ctrl.take('KeyE')
      const swipe=!prior&&ctrl.pressed.has('KeyE')&&performance.now()-ctrl.lastLook<550?
        {yaw:ctrl.yaw,pitch:ctrl.pitch,dragOrigin:ctrl.dragOrigin,visibleYaw:ctrl.visibleYaw,items:this.zone!.obstacles}:undefined
      const fleet=this.play.fleet,seat=this.hero.root.parent
      const door=seat?.userData.hingedSaloon&&seat.parent
      this.drive=this.play.input(ctrl,prior,!!this.exiting)
      if(service&&prior&&prior===this.drive&&!this.boarding?.locked)this.requestService(prior)
      if(prior!==this.drive){
        if(prior&&!this.drive){
          const bay=fleet?.exitArea&&fleet.curb?.motor===prior?fleet.curb.model.root:undefined
          if(door||bay)this.exiting=DoorExit.begin(prior,this.player,this.hero,this.view.camera,this.focus,door||bay)
          if(!this.exiting)fleet?.finishBayExit()
          // No room for the door on the usual side: out by another way, with nothing to cover the change of view.
          if(!lab&&!this.exiting)this.handover.begin(this.view.camera)
        }
        if(this.drive&&fleet?.entryArea&&fleet.curb?.motor===this.drive)this.boarding=new DoorBoard(this.drive,true)
        else if(this.drive?.kind==='bike'&&'fight'in this.hero&&!!this.hero.fight&&!this.boarding)this.boarding=new SaddleBoard(this.drive)
        if(!this.drive||!this.boarding?.begin(this.drive,this.hero,this.player,this.view.camera,this.focus))this.boarding=undefined
        if(this.boarding&&swipe&&this.boarding.continueSwipe(this.chase,this.view.camera,this.focus,this.player,
          swipe,this.hero.root.scale.y,swipe.items))this.chase=new ChaseCamera(!lab)
        if(this.boarding){clearTimeout(noticeTimer);el('toast').hidden=true}
        if(this.drive)this.session?.board(this.drive,this.curbSeed)
        else this.session?.cancel()
        this.pedals.reset();this.braking=false
        this.chase.reset();this.framing.reset();this.carCamera.reset();this.lens.reset()
        this.hero.reset()
        this.hud()
      }
    }
    ctrl.driving=!!this.drive
    const a=this.current
    const x=a.x,z=a.z
    if(!this.drive){
      const jump=ctrl.take('Space'),locked=this.play?.locked||!!this.exiting
      const dash=(this.play?.rushing||Math.hypot(ctrl.forward,ctrl.right)<.09)&&!locked?this.play?.approach:undefined
      const tapped=ctrl.take('ShiftLeft')||ctrl.take('ShiftRight')
      // Fights keep their own footwork, and a closing dash its own speed.
      const pace=lab||locked||dash!==undefined||this.play?.combatFootwork?undefined:
        this.stride.update(afoot?afoot.push*(this.errand?.hurry?1:.62):Math.min(1,Math.hypot(ctrl.forward,ctrl.right)),tapped,ctrl.down('ShiftLeft','ShiftRight'),dt)
      if(pace===undefined)this.stride.reset()
      if(this.latched!==this.stride.sprinting)document.querySelector('#touch .run')?.classList.toggle('latched',this.latched=this.stride.sprinting)
      if(this.marina.helm)this.sail()
      else if(this.swim.wet){this.scaling.reset();this.paddle()}
      else if(!lab&&(this.scaling.rise!==undefined||jump&&!locked&&!this.play?.props.held&&this.grasp(ctrl))){
        const p=this.player,at={x:p.x,y:p.y,z:p.z,yaw:p.yaw,speed:0}
        if(this.scaling.step(at,dt))p.mount(at.x,at.y,at.z)
        else{p.x=at.x;p.y=at.y;p.z=at.z;p.speed=0;p.action='idle'}
      }
      else this.player.step({pace,yaw:dash??afoot?.yaw??ctrl.motionYaw,forward:locked?0:dash===undefined?afoot?.push??ctrl.forward:1,right:locked?0:ctrl.right,
        run:dash!==undefined||ctrl.down('ShiftLeft','ShiftRight'),jump:jump&&!locked&&!this.play?.props.held,
        pivot:profile.motion==='P',anchor:profile.motion==='T',
        bodyTravel:!!this.brakeRoom&&profile.motion==='V',strideBrake:!!this.brakeRoom&&strideBrake,
        recordedStop:profile.motion==='N'&&params.get('stop')!=='catch',
        bodyGround:this.brakeRoom?this.brakeGround:undefined,bodyRoom:this.clearBrake,
        groundResponse:locked||this.play?.combatFootwork?'combat':capturedPace?'capture':'direct'},dt)
    }
    let cmd:DriverInput=this.boarding?.locked?{brake:true}:this.drive&&wheel?wheel:this.drive&&this.play?this.pedals.command(lab?ctrl:sidewaysThumb(ctrl),this.drive.speed,dt,
      this.dynamics==='touring'&&this.drive.kind==='car'):
      {forward:ctrl.forward,right:ctrl.right,brake:ctrl.down('Space')}
    if(!lab&&!wheel&&this.drive&&this.play&&!this.boarding?.locked&&params.get('assist')!=='0'){
      const d=this.drive,thumb=ctrl.thumb
      cmd={...cmd,...this.helm.steer(d,ctrl.right,cmd.forward??0,scene.district.roads,2.7,dt,thumb,!!cmd.brake||this.pedals.steers)}
    }else this.helm.reset()
    this.braking=!!cmd.brake
    if(!lab){
      this.wedged.step(this.boarding?.locked?undefined:this.drive,cmd.brake?0:cmd.forward??0,dt)
    }
    if(this.life?.traffic)this.life.traffic.nudge=this.drive&&!cmd.brake?Math.sign(cmd.forward??0):0
    if(this.roadDriver){this.roadDriver.wet=this.wet;if(!lab)this.roadDriver.touge??=new TougeDrive()}
    const flying=!lab&&!!this.drive&&this.leapStep(this.drive,dt)
    for(const {motor} of this.cars){
      if(flying&&motor===this.drive)continue
      if(!lab){motor.wear=enduring;if(motor===this.drive)this.topple(motor,dt)}
      motor.step(cmd,dt,scene,this.life?.clearTurn,this.roadDriver)
    }
    if(this.play?.fleet?.curb){
      const {motor}=this.play.fleet.curb
      motor.wear=enduring;if(!lab&&motor===this.drive)this.topple(motor,dt)
    }
    if(!flying||this.play?.fleet?.curb?.motor!==this.drive)this.play?.fleet?.curb?.motor.step(cmd,dt,scene,this.life?.clearTurn,this.roadDriver)
    if(this.boarding&&!this.boarding.tick(dt,this.player))this.boarding=undefined
    const fleet=this.play?.fleet
    if(fleet?.entryArea&&!this.boarding?.locked)fleet.entryArea=undefined
    if(this.exiting&&!this.exiting.tick(dt)){
      this.exiting=undefined;fleet?.finishBayExit();this.hud()
    }
    const aloft=!lab&&!this.drive&&this.player.y>this.player.ground+.5
    const ground=surface(scene.district,scene.altitude,a.x,a.z,this.drive?a.y:aloft?this.player.y:this.player.ground)
    // Nobody is held on a bridge: whoever climbs its rail goes over the edge.
    const h=aloft||flying||!lab&&!this.drive&&this.swim.wet?ground:this.waterfront?.motion.settle(a,x,z,ground,!lab&&!this.drive)??ground
    if(flying){
      if(this.leap.state==='ground'&&this.drive)this.drive.y=h.kind==='sea'?this.drive.y:driveFloor(a.x,a.z,h.y)
    }else if(!lab&&this.drive&&(h.kind==='sea'?a.y<1.3:h.y<a.y-.9)&&this.leap.over(this.drive,this.leapWorld)){
      // Nothing under any wheel: from the next tick on it falls.
    }else if(!lab&&this.drive&&(h.kind==='sea'?a.y<1.3:h.y<a.y-.9)){
      // Its nose hangs over the edge; the wheels behind still stand.
    }else if(!lab&&!this.drive&&this.overWater(h,x,z)){
      // In the air over the water, or in it.
    }else if(h.kind==='sea'){
      a.x=x;a.z=z
      if(this.drive)this.drive.speed=0
    }else if(this.drive){
      this.drive.y=lab?h.y:this.roadDriver&&this.drive.kind==='car'?driveFloor(a.x,a.z,h.y):streetGround(a.x,a.z)??h.y
    }
    else if(!lab){
      this.player.followGround((Math.abs(h.y)<.3?streetGround(a.x,a.z):undefined)??h.y)
      this.drop()
    }
    else this.player.ground=h.y
    if(!this.drive){
      const g=this.life?.pulling
      // Let the existing collision-aware boom swing round with the player.
      // Look input remains untouched for boarding, cancellation or a manual drag.
      const assisted=performance.now()-ctrl.lastLook>720
      if(!lab&&!g&&!this.marina.helm&&!this.boarding&&!this.play?.locked&&!this.play?.cameraOpponent&&!this.play?.props.held)
        this.chase.carry(afoot?this.trail(afoot.yaw):ctrl.follow(dt,Math.hypot(this.player.x-x,this.player.z-z)/dt,performance.now()-ctrl.lastLook))
      if(!lab&&!this.marina.helm){
        const rise=this.level.step(dt,Math.hypot(this.player.x-x,this.player.z-z)/dt,ctrl.pitch,performance.now()-ctrl.lastLook<550)
        if(rise){ctrl.pitch+=rise;this.chase.carry(0,rise)}
      }
      const look=assisted&&g?doorLook(this.player,g.car,g.phase==='pull'?g.progress:-1,g.elapsed,ctrl):
        assisted&&this.boarding?this.boarding.look:
        (this.framing.steady=!lab,this.framing.update(dt,this.player,ctrl,this.play?.cameraOpponent,this.view.camera.aspect))
      if(!lab)this.chase.standing=this.boarding||g?[]:this.standing.update(this.player,this.vehicles(),this.view.camera.position)
      this.handover.before(this.view.camera)
      this.chase.update(this.view.camera,this.focus,this.player,look,this.hero.root.scale.y,this.zone!.obstacles,dt,performance.now()-ctrl.lastLook<550)
    }
    this.story?.step(dt,this.input.yaw)
    if(this.story){
      const ask=this.way.step(dt,this.errand?undefined:this.drive,this.marker??this.story.destination)
      if(ask)this.stream.direct(...ask)
    }
    this.life?.step(dt,this.player,this.drive,{x,z},this.exiting?fleet?.exitArea:fleet?.entryArea)
    if(this.play&&this.drive){
      const model=this.play.fleet?.curb?.model??this.cars.find(c=>c.motor===this.drive)?.model
      this.bodyTilt=this.leap.state!=='ground'&&this.support.float(this.drive,this.leap.pitch,this.leap.roll)||this.support.update(this.drive,scene,dt,model?.root)
    }
    this.sink(dt)
    this.play?.wreck(dt,this.drive,this.drive&&this.cars.find(c=>c.motor===this.drive)?.model)
    this.play?.advance(dt,this.drive)
    if(grab?.progress===1){
      const ride=this.cars.at(-1)
      if(ride?.model.root.userData.unoccupied&&ride.model.root.userData.id===grab.car.id)
        this.boarding=new DoorBoard(ride.motor)
    }
    this.session?.tick(dt,this.drive,this.curbSeed)
    if(this.drive){
      ctrl.yaw=this.drive.yaw
      if(this.boarding?.locked)ctrl.orbit.reset()
      else ctrl.orbit.step(this.drive.yaw,dt)
    }
    // At speed the streets ahead matter more than those behind.
    if(!lab&&!this.marina.helm)this.marina.step(dt,a.x,a.z)
    const pace=this.drive?.speed??this.marina.helm?.boat.u??0,ahead=lab?0:Math.sign(pace)*Math.min(125,Math.abs(pace)*Math.max(2.6,this.stream.lag)),dx=Math.sin(a.yaw),dz=Math.cos(a.yaw)
    this.stream.focus(a.x+dx*ahead,a.z+dz*ahead)
    if(this.kerbs){
      const jump=Math.hypot(a.x-this.kerbAt.x,a.z-this.kerbAt.z)>40
      if(jump){this.landed.x=a.x;this.landed.z=a.z}
      this.kerbAt.x=a.x;this.kerbAt.z=a.z
      if(this.kerbs.update(a,jump)&&this.zone){this.zone.obstacles=this.zone.obstacles.slice();this.physics.refreshParking()}
    }
    this.waterfront?.town?.update(a.x,a.z,dx*pace,dz*pace)
    this.age+=dt;this.hour=(this.hour+dt/110)%24
  }
  /** Bring the view round behind a hero who is finding their own way. */
  /** The interact button by the water: into a launch, or out of it. */
  private ashoreOrAboard(){
    const ctrl=this.input,p=this.player,m=this.marina
    if(!this.play||this.drive||this.boarding||this.exiting)return
    this.play.afloat??=()=>this.marina.helm?Math.abs(this.marina.helm.boat.u)<2.5?'離船':'':this.marina.beside(this.player)?'揸船':this.swim.wet?'':undefined
    const wet=this.swim.wet||!!m.helm
    if(wet)for(const k of ['KeyF','KeyG','KeyC','KeyQ','KeyR','KeyH','KeyJ'])ctrl.take(k)
    if(m.helm){
      if(!ctrl.take('KeyE'))return
      if(Math.abs(m.helm.boat.u)>=2.5){notice('慢落嚟先離船');return}
      const yaw=m.helm.boat.yaw,out=m.leave()
      p.place(out.x,out.z,out.y);p.yaw=yaw
      if(out.wet){this.swim.enter(p,this.sea.floor(out.x,out.z).y,1.5);this.swim.level=this.sea.floor(out.x,out.z).y;this.marks.splash(out.x,this.swim.level,out.z,2)}
      this.chase.reset();this.framing.reset();this.handover.begin(this.view.camera)
      return
    }
    const ride=!this.play.locked&&this.swim.state!=='climb'&&ctrl.pressed.has('KeyE')?m.beside(p):undefined
    if(ride){
      ctrl.take('KeyE');this.swim.reset();m.board(ride);this.stride.reset()
      ctrl.yaw=ride.boat.yaw;ctrl.pitch=.12
      if(!this.sailed){this.sailed=true;notice('搖桿向前開船、左右轉，向後收慢同倒船')}
    }
  }
  private sailed=false
  private sail(){
    const ctrl=this.input,p=this.player,m=this.marina,b=m.helm!.boat,before=b.yaw
    ctrl.take('Space');ctrl.take('ShiftLeft');ctrl.take('ShiftRight')
    m.step(dt,p.x,p.z,ctrl.forward,-ctrl.right)
    ctrl.yaw+=Math.atan2(Math.sin(b.yaw-before),Math.cos(b.yaw-before))
    if(performance.now()-ctrl.lastLook>1400)ctrl.yaw=Marina.settle(ctrl.yaw,b.yaw,dt)
    const at=b.on(0,m.helm!.model.helm.z)
    p.x=at.x;p.z=at.z;p.y=p.ground=b.y+m.helm!.model.helm.y;p.yaw=b.yaw;p.speed=Math.abs(b.u);p.action='idle'
  }
  private edge=0
  /** Off the quay: whoever jumps, or keeps walking at it, goes in. */
  private top=-Infinity
  /** Counts how far somebody has come down, and what it costs at the bottom. */
  private readonly leap=new CarLeap()
  /** A car that went down with nobody in it any more. */
  private sinking?:{motor:Motor;leap:CarLeap}
  private readonly leapWorld:LeapWorld={
    ground:(x,z,y)=>{const v=this.zone!.data,g=surface(v.district,v.altitude,x,z,y),on=g.kind!=='sea'&&Math.abs(g.y)<.3?streetGround(x,z):undefined;return on===undefined||on>y+.3?g:{kind:g.kind,y:on}},
    solids:(c,h,f)=>this.physics.visitSolids(c,h,f),
    move:(m,x,z)=>this.physics.move(m,{x,y:0,z},undefined,{width:m.width,length:m.length,yaw:m.yaw,fromYaw:m.yaw,grade:0})
  }
  /** True while the driven car is off its wheels. */
  private leapStep(m:Motor,dt:number){
    const l=this.leap
    if(this.boarding||this.exiting||!this.zone){l.reset();return false}
    if(l.state==='ground'&&!l.ahead(m,this.leapWorld))return false
    const going=l.step(m,this.leapWorld,dt)
    if(l.blow){
      if(l.state==='afloat'){this.marks.splash(m.x,l.level,m.z,Math.min(9,l.blow+3));notice('架車跌咗落水，游返出嚟')}
      else this.stride.reset()
      const ill=driverHurt(l.blow,l.state==='afloat')
      if(this.play&&!this.play.encounters.jarred(ill)){
        // Nobody walks away from this one.
        if(l.state==='afloat')this.bailOut(m)
        else{const at={x:m.x+Math.cos(m.yaw)*(m.width/2+.7),z:m.z-Math.sin(m.yaw)*(m.width/2+.7)};this.leave(m);this.player.place(at.x,at.z,this.leapWorld.ground(at.x,at.z,m.y).y);this.chase.reset()}
        this.play.encounters.landed(this.player,100);return true
      }
    }
    if(l.state==='afloat'&&(this.age-(this.soaked||=this.age)>floatTime||this.input.take('KeyE')))this.bailOut(m)
    if(l.state!=='afloat')this.soaked=0
    return going
  }
  private soaked=0
  /** Out of a window and up: the car goes on down without its driver. */
  private bailOut(m:Motor){
    const p=this.player,level=this.leap.level,s=Math.sin(m.yaw),c=Math.cos(m.yaw),side=m.width/2+.75
    const spot=[1,-1].map(k=>({x:m.x+c*side*k,z:m.z-s*side*k})).find(q=>this.leapWorld.ground(q.x,q.z,level).kind==='sea')??{x:m.x,z:m.z}
    const gone=new CarLeap();Object.assign(gone,this.leap);this.sinking={motor:m,leap:gone};this.leave(m)
    p.place(spot.x,spot.z,level-draught);p.yaw=m.yaw;p.speed=0;this.swim.enter(p,level,1.2)
    this.handover.begin(this.view.camera);this.hero.reset();this.chase.reset();this.framing.reset();this.carCamera.reset();this.lens.reset();this.input.yaw=m.yaw;this.hud()
  }
  private leave(m:Motor){
    this.play?.leave(m);m.seated=false;m.speed=0;m.damage=1;m.limping=true;this.leap.reset();this.soaked=0
    this.drive=undefined;this.input.driving=false;this.session?.cancel();this.pedals.reset();this.braking=false
    this.view.scene.add(this.hero.root)
  }
  private sink(dt:number){
    const q=this.sinking;if(!q)return
    if(q.motor.seated||q.motor.y<q.leap.level-7){if(!q.motor.seated){const curb=this.play?.fleet?.curb,c=this.cars.find(c=>c.motor===q.motor)??(curb?.motor===q.motor?curb:undefined);if(c)c.model.root.visible=false;this.story?.lose(q.motor)}this.sinking=undefined;return}
    q.leap.step(q.motor,this.leapWorld,dt);this.support.float(q.motor,q.leap.pitch,q.leap.roll)
  }
  private drop(){
    const p=this.player
    if(p.y>p.ground+.02){this.top=Math.max(this.top,p.y);return}
    const fell=this.top-p.y;this.top=-Infinity
    if(fell<safeDrop)return
    this.play?.encounters.landed(p,(fell-safeDrop)/(deadlyDrop-safeDrop)*100)
  }
  private overWater(h:{kind:string;y:number},x:number,z:number){
    const p=this.player,s=this.swim
    if(s.wet||this.marina.helm)return true
    if(h.kind!=='sea'){
      this.edge=0
      if(s.state==='fall'&&p.y<h.y-.35){p.x=x;p.z=z;return true}
      if(s.state==='fall'){s.reset();p.ground=h.y;if(p.y<h.y)p.y=h.y}
      return false
    }
    if(this.exiting||this.play?.locked)return false
    const up=p.action==='jump'||p.action==='vault'
    this.edge=up?1:this.input.forward||this.input.right?this.edge+dt:0
    if(s.state!=='fall'&&this.edge<.35)return false
    if(s.state!=='fall'){s.fall(h.y);this.stride.reset()}
    p.ground=s.level-draught-.6
    if(p.y<s.level-draught*.62){
      const down=Math.max(0,(this.fellFrom-p.y)*3.4)
      s.enter(p,s.level,down);this.marks.splash(p.x,s.level,p.z,down);this.stroked=0;this.fellFrom=-Infinity
      if(!this.swam){this.swam=true;notice('推住岸邊或者撳跳，就可以爬返上岸')}
      const {x:px,y:py,z:pz}=p;p.place(px,pz,py)
    }else this.fellFrom=Math.max(this.fellFrom,p.y)
    return true
  }
  private fellFrom=-Infinity
  private swam=false
  private trail(yaw:number){
    const ctrl=this.input
    if(performance.now()-ctrl.lastLook<2500)return 0
    const off=Math.atan2(Math.sin(yaw-ctrl.yaw),Math.cos(yaw-ctrl.yaw)),turn=Math.sign(off)*Math.min(Math.abs(off)*1.5,1.3)*dt
    ctrl.yaw+=turn
    return turn
  }
  private topple(m:Motor,dt:number){
    const hit=runDown(m,this.physics,dt)
    if(!hit)return
    const {box,light,thing,yaw}=hit,zone=this.zone!
    if(light)zone.street.fell(box,light,yaw)
    else if(thing)zone.street.knock(box,thing,yaw,Math.abs(m.speed))
    zone.obstacles=zone.obstacles.filter(o=>o!==box)
    this.life?.crashes.push({x:box.x,y:m.y+.7,z:box.z,nx:-Math.sin(yaw),nz:-Math.cos(yaw),closing:Math.abs(m.speed),kind:'bike',carId:-1,vx:0,vz:0})
  }
  private kerbRise=0
  readonly swim=new Swimmer()
  /** Hands on the edge of a wall, if there is one in front to climb. */
  readonly scaling=new WallClimb()
  private grasp(ctrl:{forward:number;right:number;motionYaw:number}){
    const p=this.player,s=Math.hypot(ctrl.forward,ctrl.right)
    if(p.y>p.ground+.05)return false
    const yaw=s>.09?ctrl.motionYaw-Math.atan2(ctrl.right,ctrl.forward):p.yaw
    if(this.physics.railAhead(p,yaw,p.speed))return false
    const top=this.physics.ledgeAhead(p,yaw,lowest,highest)
    if(!top)return false
    this.stride.reset();this.scaling.start(p,yaw,top);return true
  }
  private readonly marks=new WaterMarks()
  private hills?:Hills;private trod?:View
  private stroked=0
  private readonly sea={
    floor:(x:number,z:number)=>{const s=this.zone!.data,g=surface(s.district,s.altitude,x,z,0);return g.kind==='sea'?g:{kind:g.kind,y:streetGround(x,z)??g.y}},
    clear:(x:number,y:number,z:number)=>this.physics.isClear(x,y,z),
    slide:(at:{x:number;y:number;z:number},x:number,z:number)=>this.physics.move(at,{x,y:0,z})
  }
  readonly marina=new Marina(berths,{...this.sea,hull:(at,x,z,yaw)=>this.physics.move(at,{x,y:0,z},undefined,{width:2,length:6,roof:1.4,yaw})},this.marks)
  /** One tick in the water instead of on the street. */
  private paddle(){
    const ctrl=this.input,p=this.player,s=this.swim,jump=ctrl.take('Space')
    const fast=ctrl.take('ShiftLeft')||ctrl.take('ShiftRight')
    const pace=this.stride.update(Math.min(1,Math.hypot(ctrl.forward,ctrl.right)),fast,ctrl.down('ShiftLeft','ShiftRight'),dt)
    for(const k of ['KeyF','KeyG','KeyC','KeyQ','KeyE','KeyR'])ctrl.take(k)
    const at={x:p.x,y:p.y,z:p.z,yaw:p.yaw,speed:p.speed}
    s.step(at,{yaw:ctrl.motionYaw,forward:ctrl.forward,right:ctrl.right,fast:this.stride.sprinting||pace>4,up:jump},this.sea,dt)
    if(s.state==='dry')p.place(at.x,at.z,at.y)
    p.x=at.x;p.y=at.y;p.z=at.z;p.yaw=at.yaw;p.speed=at.speed;p.ground=at.y;p.action='idle'
    // Foam where the hands pull, a wider ring where the legs close.
    if(s.state==='swim'&&s.stroke-this.stroked>(s.effort>1?.25:.5)){
      this.stroked=s.stroke
      const race=s.effort>1,f=.55*Math.min(1,s.effort)
      this.marks.ring(p.x+Math.sin(p.yaw)*f,s.level,p.z+Math.cos(p.yaw)*f,.25,race?1.1:.9+.3*s.effort,1.5,race?.75:.34)
      if(race)this.marks.throw(p.x-Math.sin(p.yaw)*.9,s.level,p.z-Math.cos(p.yaw)*.9,5,1.5,.028)
    }
  }
  private readonly watch=new BlackWatch()
  private poseWalker=()=>{
    if(this.drive)return
    const p=this.player,root=this.hero.root
    this.kerbRise+=((lab||p.y>.5?0:pavementLift(p.x,p.z))-this.kerbRise)*.22
    root.position.set(p.x,p.y+this.kerbRise,p.z);stand(root,this.exiting?p.yaw:this.play?.groundYaw??p.yaw)
    root.userData[shiftKey]=p.shift.now
    if(!lab)stage.ground=this.shoeGround
    const s=this.swim
    if(s.wet)root.position.y=p.y
    const up=this.scaling
    const sailing=this.marina.helm
    if(sailing){
      const b=sailing.boat
      root.position.set(p.x,p.y,p.z);root.rotation.set(b.pitch,b.yaw,b.roll,'YXZ')
      this.hero.pose({time:this.age,speed:0,action:'drive',vehicle:'car',steer:-b.r*.4})
      return
    }
    this.hero.pose({time:this.age,speed:s.wet?0:p.speed,action:p.action,swim:s.wet?{stroke:s.stroke,effort:s.effort,rise:s.state==='climb'?s.rise:undefined,ledge:s.ledge,depth:s.level-p.y}:up.rise!==undefined?{stroke:.8,effort:0,rise:up.rise,ledge:up.ledge,depth:1.67*root.scale.y}:undefined,groundTravel:p.travel,
      vaultSeconds:vaultMotion?p.vaultLanding?.seconds:undefined,
      vaultSupport:footVault?p.vaultSupport:undefined,
      reacting:this.play?.encounters.directedYaw!==undefined,ready:this.play?.combatFootwork,ground:p.supportPlane??(lab?undefined:this.zone!.street.footGround),
      clearance:p.action==='walk'||p.action==='run'||p.action==='idle'||p.action==='jump'?
        this.footRoom.at(p,this.cars,this.life?.traffic?.cars,this.play?.fleet?.curb?.motor):undefined,
      phase:p.action==='jump'||p.action==='vault'?p.phase:undefined})
  }
  /** Cut to whoever is speaking. Any step, drag or button gives the view back. */
  private converse(camera:Parameters<TalkCamera['frame']>[0],dt:number):void{
    const talk=this.story?.talk,ctrl=this.input,p=this.player,shot=this.talkCamera
    if(talk&&(ctrl.forward||ctrl.right||performance.now()-ctrl.lastLook<200||this.play?.cameraOpponent)){this.story!.leaveTalk();return this.converse(camera,dt)}
    const {who}=talk??{}
    if(talk&&who){
      const face=Math.atan2(who.x-p.x,who.z-p.z)-p.yaw
      p.yaw+=Math.atan2(Math.sin(face),Math.cos(face))*(1-Math.exp(-Math.min(.1,dt)*9))
      shot.frame(camera,p,who,talk.hero,talk.turn,dt,(a,b)=>this.physics.sight(a,b))
    }else if(shot.active)shot.end()
    this.hero.root.userData.stance=talk?.hero&&p.speed<.05?'talk_a':undefined
    if(document.body.classList.contains('talk')!==shot.active)document.body.classList.toggle('talk',shot.active)
  }
  private doorHeard=''
  /** Hand the frame to the street's sound: feet, engine, tyres and doors. */
  private listen(dt:number){
    if(!this.play)return
    const drive=this.drive,p=this.player
    const door=this.life?.pulling?.phase==='pull'?'open':this.exiting?'leave':this.boarding?.locked?'board':drive?'in':'out'
    const before=this.doorHeard;this.doorHeard=door
    const b=this.marina.helm?.boat
    this.play.hear(dt,{ear:drive??p,yaw:this.input.yaw,drive:drive??(b&&{x:b.x,y:b.level,z:b.z,kind:'bike',speed:b.u*.75+b.throttle*1.5,impact:b.bump>1.5?.44:0,damage:0}),gait:(this.hero as {gait?:Heard['gait']}).gait,
      afoot:!drive&&(p.action==='walk'||p.action==='run'),
      door:!before||before===door||drive?.kind==='bike'?undefined:
        door==='open'||door==='leave'?'open':door==='in'&&before!=='open'||door==='out'&&before==='leave'?'shut':undefined})
  }
  private readonly iris=new Iris()
  private readonly irisAt=new Vector3()
  private readonly irisLook=new Vector3()
  draw(){
    // The street is still being compiled. Leave the whole frame to that.
    if(this.warming==='busy')return
    const {camera,renderer,scene}=this.view,a=this.current,p=this.player,ctrl=this.input
    const driving=this.drive
    const night=nightFactor(this.hour)
    const root=this.hero.root
    if(driving){
      this.hero.pose({time:this.age,speed:driving.speed,vehicle:driving.kind,action:'drive',steer:driving.steer})
      this.boarding?.pose()
    }else{
      this.poseWalker()
      if(this.exiting)this.exiting.pose()
      else this.play?.pose(this.age-this.lastPose,root)
    }
    const elapsed=this.age-this.lastPose
    this.lastPose=this.age
    const curb=this.play?.fleet?.curb
    if(curb){
      curb.model.sync(curb.motor,this.braking)
      curb.model.doorAngle?.(this.exiting?.door??(this.boarding?.door??0)*this.play!.fleet!.doorReach)
      this.support.apply(curb.motor,curb.model.root)
    }
    this.friend?.pose({time:this.age+.7,speed:0,action:'idle'})
    this.listen(elapsed)
    for(const {motor:v,model:m} of this.cars){
      m.root.position.set(v.x,v.y,v.z);m.root.rotation.y=v.yaw
      m.pose({ride:v.ride,distance:v.distance,steer:v.steer,door:v.door,damage:v.damage,lights:night>.32})
      if(this.play)this.support.apply(v,m.root)
      if(v===this.drive&&this.lens.buck>0){
        // Over the front wheels, which stay on the road.
        const tilt=Math.min(.12,this.lens.buck/2.65)
        m.root.rotateX(tilt);m.root.position.y+=1.32*Math.sin(tilt)
      }
      if(v.toppled){m.root.rotation.z+=v.toppled*1.3;m.root.position.y+=.28}
    }
    const yaw=ctrl.yaw
    // The resize path owns the base lens. Do not accumulate additions or
    // change the angle on a parking manoeuvre or in reverse.
    const loose=!lab&&driving?.kind==='car'&&!this.boarding?.locked?driving:undefined
    this.lens.step(loose,elapsed,this.roadDriver?.touge)
    const extra=loose?this.lens.widen(loose.speed):driving?Math.max(0,Math.min(4.5,(driving.speed-6)*.29)):0
    const lens=extra+(this.fovLift-extra)*Math.exp(-Math.min(.1,elapsed)*4)
    this.fovLift=lens<.002?0:lens
    const fov=(camera.aspect<.78?69:camera.aspect>1.85?56:59)+this.fovLift
    if(Math.abs(camera.fov-fov)>.0001){camera.fov=fov;camera.updateProjectionMatrix()}
    if(driving){
      this.chase.reset();this.framing.reset()
      this.carCamera.closes=this.carCamera.level=!lab
      this.carCamera.chased=!!this.story?.police.stars
      this.carCamera.follow(camera,this.focus,driving,this.zone!.obstacles,this.lensBounds,elapsed,this.life?.traffic?.cars,
        ctrl.down('KeyB')?{yaw:Math.PI,pitch:0}:this.lens.lag?{yaw:ctrl.orbit.yaw+this.lens.lag,pitch:ctrl.orbit.pitch}:ctrl.orbit,
        !!this.play&&!this.boarding?.locked&&ctrl.down('BrakeReverse')&&
        !ctrl.down('Space','Reverse','KeyW','ArrowUp','ShiftLeft','ShiftRight','KeyS','ArrowDown'))
      if(loose&&this.carCamera.safe)this.lens.apply(camera)
      if(this.carCamera.safe)this.boarding?.camera(camera,this.focus,this.zone!.obstacles,this.lensBounds)
    }else if(!this.chase.safe){
      this.handover.before(camera)
      this.chase.update(camera,this.focus,p,ctrl,root.scale.y,this.zone!.obstacles,0)
    }
    // Look down at a hero lying in the road, not over them.
    const lying=!lab&&!driving&&!this.play?.airborne&&this.play?.encounters.playerPose?.action==='down'?1:0
    this.lying+=(lying-this.lying)*(1-Math.exp(-Math.min(.1,elapsed)*4.5))
    if(!driving&&this.lying>.01){camera.lookAt(this.focus.x,this.focus.y-.95*this.lying,this.focus.z);camera.updateMatrixWorld()}
    const jolt=this.play?.jolt??0
    if(jolt>.02&&loose){this.lens.trauma=Math.max(this.lens.trauma,jolt);this.play!.jolt=0}
    else if(jolt>.02){
      // A blow is felt for a third of a second, then the view is still again.
      const k=jolt*jolt*.16,t=this.age*61
      this.chase.nudge(camera,Math.sin(t)*k,Math.sin(t*1.37+1)*k);camera.rotateZ(Math.sin(t*.83)*k*.12)
      camera.updateMatrixWorld()
      this.play!.jolt=jolt*Math.exp(-Math.min(.1,elapsed)*7)
    }
    if(this.chase.safe)this.exiting?.camera(camera,this.focus,this.zone!.obstacles,this.lensBounds)
    if(!driving)this.handover.after(camera,elapsed)
    this.converse(camera,elapsed)
    this.pools.own=lab?undefined:this.drive;this.pools.begin(night,this.wet)
    figureLibrary()?.dusk(night)
    if(!driving&&!this.swim.wet&&!this.marina.helm)this.pools.person(p,underfoot(this.hero.root.position.y,p.ground,lab),this.hero.feet)
    for(const c of this.cars)this.pools.atBody(c.motor,night>.32)
    if(curb)this.pools.atBody(curb.motor,night>.32)
    this.life?.draw(camera,this.age,night,this.pools)
    drawFigures(camera,this.age)
    const projectile=this.play?.props.presentImpact()
    this.trees.driving(!!driving||!!this.exiting,elapsed)
    this.play?.blood.draw(elapsed,projectile)
    if(!lab&&this.life?.traffic)this.life.traffic.doors=this.zone!.block.shops
    this.pools.street(this.zone!.street,this.zone!.block.shops,this.zone!.block.colliders,this.focus)
    this.pools.end()
    this.buses?.update(camera.position,nightFactor(this.hour),this.wet)
    if(this.star){if(!this.star.parent)this.view.finish?.refresh();this.waterfront?.west.adopt(this.star)}
    this.zone!.update(camera.position,night,this.wet)
    if(!lab){
      if(!this.marks.parent){scene.add(this.marks,this.marina);if(this.view.finish)receive(this.marina)}
      this.marina.show(a.x,a.z)
      if(this.marina.helm)this.marina.camera(camera,this.focus,ctrl,Math.min(.1,elapsed))
      this.marks.update(Math.min(.1,elapsed),night)
      if(!lab){if(!this.hills){this.hills=new Hills();scene.add(this.hills);if(this.view.finish)receive(this.hills)}if(this.zone&&this.trod!==this.zone.data){this.trod=this.zone.data;this.hills.trails(this.trod.district.paths)}this.hills.update(camera.position.x,camera.position.z,night)}
      // The view stays above the surface.
      // Going downhill the slope behind would swallow the camera: it rises over the grass.
      const bank=hillHeight(camera.position.x,camera.position.z);if(bank>0&&camera.position.y<bank+.95){camera.position.y=bank+.95;camera.lookAt(this.focus);camera.updateMatrixWorld()}
      if(this.swim.wet&&camera.position.y<this.swim.level+.45){camera.position.y=this.swim.level+.45;camera.lookAt(this.focus.x,Math.max(this.focus.y,this.swim.level+.25),this.focus.z);camera.updateMatrixWorld()}
    }
    this.sky.update(camera.position,this.focus,this.hour,this.wet,dt)
    if(!lab&&this.view.finish?.post&&params.get('iris')!=='0'){
      const c=camera.position
      if(Math.hypot(c.x-this.irisAt.x,c.z-this.irisAt.z)>25)this.iris.reset()
      this.irisAt.copy(c);camera.getWorldDirection(this.irisLook)
      this.view.renderer.toneMappingExposure=1.08*this.iris.step(Math.min(.1,elapsed),c,Math.atan2(this.irisLook.x,this.irisLook.z),(a,b)=>this.physics.sight(a,b),this.sky.sun,night,this.wet)
    }
    if(!lab&&this.view.ranges)this.view.ranges.solids=this.zone!.obstacles
    const finish=this.view.finish
    if(!this.prepared&&!lab&&finish&&this.warming!=='done'){
      if(!this.warming){
        this.warming='busy'
        void finish.warm(this.focus).then(()=>{this.warming='done';this.view.backdrop.invalidate()})
      }
      return
    }
    if(!this.prepared&&!lab){
      this.life?.prepareRear(this.view)
      const prepare=()=>prepareArrivalView(this.view,this.focus,nearCars=>{
        this.life?.draw(camera,this.age,night)
        this.zone?.roma?.parked.update(camera.position,night,this.wet,nearCars)
      },this.waterfront?.roma.parked.driveSample(true))
      this.pools.prepareDusk(()=>this.play?this.play.blood.prepare(prepare):prepare())
      this.prepared=true
      // Shadow maps and render statistics are scoped to a display frame.
      // Only a second, full draw may release the loading overlay.
      this.view.backdrop.invalidate()
      return
    }
    this.view.paint()
    if(!lab&&this.watch.step(this.view.renderer.domElement))pictureLost(this.view.backend+' · black picture')
    if(!driving&&!this.talkCamera.active)ctrl.visibleYaw=Math.atan2(this.focus.x-camera.position.x,this.focus.z-camera.position.z)
    this.frames++
    if(this.frames===1){
      // Initial graphics compilation is not game time.
      this.last=performance.now()
      opening.done('frame')
      afterRender?.();afterRender=undefined
      document.body.dataset.ready='yes';el('loading').hidden=true;el('play').inert=false
      if(!document.hidden&&!this.paused)el('world').focus({preventScroll:true})
    }
    if(this.mini){
      const bearing=Math.atan2(this.focus.x-camera.position.x,this.focus.z-camera.position.z)
      this.mini.draw(this.zone!.data.district,a,a.yaw,bearing,!!driving,performance.now(),
        this.marker??this.story?.chart??(driving?.kind==='car'&&this.session?repairPoint:undefined),this.story?.chase,this.errand?.route.length?this.errand.route:this.story?.lap.line??this.way.route,this.zone!.street.carts,lab?undefined:stations,lab||this.story?.lap.active?undefined:grid,lab?undefined:this.clothes)
      const e=this.errand
      if(e&&this.frames%12===0)this.errandBar?.show((e.drive?'自動揸車':'自動行路')+(e.pilot?' · 仲有 '+metres(e.pilot.left):' · 搵緊路…'),e.drive?undefined:e.hurry)
    }
    if(this.play)updateContact(this.play,camera)
    this.story?.draw(elapsed,camera,this.age)
    // Refresh the touch targets on the first frame of a handover.
    if(this.frames%4===1||this.play?.handMode!==this.hudHands)this.hud()
    else if(driving&&this.play)driveReadout(driving.speed)
    const ndc=new Vector3(this.target[0],2.43,this.target[1]).project(camera)
    const mark=el('waypoint')
    mark.hidden=!lab||ndc.z>1||Math.abs(ndc.x)>.96||Math.abs(ndc.y)>.9
    mark.style.left=(ndc.x+1)*50+'%';mark.style.top=(1-ndc.y)*50+'%'
    if(this.debug){
      const stat=renderer.info.render
      const output=el('diagnostics')
      const {mode,clip,progress,influence,contact:plant}=this.hero.capture
      output.dataset.frame=String(this.frames)
      let people=0
      scene.traverseVisible(o=>{if(o.userData.person)people++})
      const id=this.traceContact?this.play?.encounters.hud.targetId:undefined
      const resident=id===undefined?undefined:this.life?.residentModel(id)
      const contact=resident&&id!==undefined?strikeProbe(this.hero,resident,this.play?.encounters.playerPose,
        this.play?.encounters.npcPose(id)):undefined
      output.textContent=JSON.stringify({mode:'street',contact,locomotion:{mode,clip,progress,influence,plant,vault:this.hero.vaultTake(),pace:capturedPace?'recorded':'direct',rootTake:p.travel.clip,rootTime:p.travel.phase,bodyBraking:p.travel.bodyBraking||undefined,
        stop:p.travel.strideStop&&{frame:p.travel.strideStop.frame,speed:p.travel.strideStop.speed,distance:p.travel.strideStop.distance},
        support:p.travel.anchor?.event&&{kind:p.travel.anchor.event.kind,age:p.travel.anchor.event.age,
          side:p.travel.anchor.event.entry,load:p.travel.anchor.event.load,travel:p.travel.anchor.event.distance,
          requested:[p.travel.anchor.event.requestX,p.travel.anchor.event.requestZ],
          achieved:[p.travel.anchor.event.achievedX,p.travel.anchor.event.achievedZ]}},blood:{...this.play?.blood.stats,cloth:this.play?.blood.cloth?.stats},exchange:{floor:this.floorStatus,response:this.life?.exchange?.response,status:this.play?.captures,sequence:this.play?.sequenceStatus,strike:this.play?.strikeStatus,samples:this.samples},figure:this.hero.finish,look:this.hero.look,visibleCuts:this.hero.visibleCuts,people,parts:this.hero.partCount,joints:this.hero.jointCount,
        speed:a.speed,action:driving?'drive':p.action,phase:this.hero.motion.phase,x:a.x,y:a.y,z:a.z,yaw,heading:a.yaw,modelYaw:root.rotation.y,frame:this.frames,zoneId:this.zone!.data.id,retained:!!this.zone!.resident,roma:!!this.zone!.roma,ground:p.ground,
        boarding:driving?this.boarding?.progress:undefined,disembark:this.exiting?.progress,
        doorFrame:doorFrame(this.hero,this.life?.root,this.life?.pulling,this.exiting??this.boarding),
        fieldOfView:camera.fov,orbit:driving?{yaw:ctrl.orbit.yaw,pitch:ctrl.orbit.pitch,active:ctrl.orbit.active}:undefined,
        camera:camera.position.toArray(),safeCamera:driving?this.carCamera.safe:this.chase.safe,target:this.focus.toArray(),backend:this.view.backend,
        service:this.session?.state(driving,this.curbSeed),life:this.life?.stats??null,streetPlay:this.play?.diagnostics(driving,this.doorMotion)??null,age:this.age,drive:driving?.kind??null,
        dynamics:driving?.ride?{model:this.dynamics,steering:this.dynamics==='touring'?steering:undefined,body:this.bodyTilt,parkedImpact:this.roadDriver?.exchange?.last,contact:driving.ride.contact?{...driving.ride.contact.diagnostics}:undefined,u:driving.ride.u,v:driving.ride.v,yawRate:driving.ride.r,steer:driving.ride.steer,heights:[...driving.ride.heights]}:undefined,
        draws:'drawCalls' in stat?stat.drawCalls:stat.calls,triangles:stat.triangles,
        geo:renderer.info.memory.geometries,textures:renderer.info.memory.textures,clock:this.hour,wet:this.wet})
    }
  }
  private get doorMotion(){return this.exiting?'exiting':this.boarding?.locked?'boarding':undefined}
  hud(){
    const d=this.zone!.data.district,p=this.current
    const stop=!lab&&!this.drive&&walkAt(p.x,p.z)
    const road=stop||placeAt(p.x,p.z,roadAt(d,p.x,p.z))
    // WebKit can cancel a click when its text target is replaced between
    // pointerdown and pointerup. Preserve the original nodes while held.
    const street=el('street'),zh=street.querySelector('strong')!,pt=street.querySelector('small')!
    const local=road?.zh||'澳門',portuguese=road?.pt||'MACAU'
    if(zh.textContent!==local)zh.textContent=local
    if(pt.textContent!==portuguese)pt.textContent=portuguese
    const time=String(Math.floor(this.hour)).padStart(2,'0')+':'+String(Math.floor(this.hour*60)%60).padStart(2,'0')
    if(el('clock').textContent!==time)el('clock').textContent=time
    if(this.play){
      const state=this.play.state(this.drive,this.doorMotion)
      this.hudHands=this.play.handMode
      streetHUD(state,this.drive);this.serviceHUD();return
    }
    const metres=Math.round(Math.hypot(this.target[0]-p.x,this.target[1]-p.z))
    el('distance').textContent=metres+' m'
    radar(d,p,this.input.yaw,this.target,this.route,this.cars.map(c=>c.motor))
    el('driving').hidden=!this.drive
    el('play').classList.toggle('in-car',!!this.drive)
    el('speed').textContent=String(Math.round(Math.abs(p.speed)*3.6))
    el('bodywork').textContent=this.drive?'車況 '+Math.round(100*(1-this.drive.damage))+'%':''
    const prompt=this.drive?Math.abs(p.speed)<1?'落車':'':this.nearestCar()?'上車':metres<3?'同阿澄傾偈':''
    el('context').hidden=!prompt
    el('context').textContent=(matchMedia('(pointer:coarse)').matches?'按互動鍵　':'E　')+prompt
  }
  /** Ticks for which the picture stands still on a landed blow. */
  private held=0
  private advanceFrame=()=>{
    if(this.held>0){this.held--;return false}
    this.step()
    if(!this.drive)this.held=this.play?.stop()??0
    return !this.drive&&(this.play?.encounters.impactFrame===true||this.life?.holdLatch(dt)===true)
  }
  loop=(now:number)=>{
    const elapsed=this.frames?Math.min(.15,Math.max(0,(now-this.last)/1000)):0
    this.last=now
    if(this.input.take('KeyT'))this.openPhone()
    if(this.input.take('KeyM'))if(this.town)this.openTown();else this.openGuide()
    if(this.input.take('Escape') || this.paused && this.input.take('Enter'))this.pause(!this.paused)
    if(!this.paused){
      if(this.frames&&!document.hidden){this.view.trackFrame(now);this.meter?.tick(now)}
      this.accumulator=presentSteps(this.accumulator+elapsed,dt,this.advanceFrame,this.poseWalker,elapsed,this.lastInterval)
      this.lastInterval=elapsed
      // Repaint the finished transfer on high-refresh displays. Reapplying
      // an overlay to the already mixed camera would blend it twice.
      if((this.exiting||this.boarding?.locked)&&this.age===this.lastPose)
        this.view.paint()
      else this.draw()
    }else if(this.view.backdrop.take(!document.hidden&&!this.inspection&&!this.pendingWalk&&!!this.zone)){
      // A first arrival can finish loading while Safari is in the background.
      // Once ready, repaint only the frozen scene. Never step the simulation.
      if(!this.frames)this.draw()
      else this.view.paint()
    }
    try{this.stream.advance()}catch(e){fail(e);return}
    this.request=requestAnimationFrame(this.loop)
  }
  dispose(){
    this.gone=true;this.star?.dispose();this.buses?.dispose()
    document.removeEventListener('visibilitychange',this.visibility)
    this.mini?.dispose();this.serviceMarker?.dispose()
    cancelAnimationFrame(this.request);this.stream.dispose();this.input.dispose()
    this.story?.dispose();this.guide?.dispose();this.town?.dispose();this.errandBar?.dispose();this.inspection?.();this.play?.dispose();this.life?.dispose();this.pools.dispose();this.hero.dispose();this.friend?.dispose()
    for(const c of this.cars)c.model.dispose()
    this.zone?.dispose();this.trees.dispose();this.hills?.dispose();this.marks.dispose();this.marina.dispose();this.waterfront?.dispose();this.materials.dispose();this.sky.dispose();this.physics.dispose();this.view.dispose()
  }
}

async function boot(){
  const assets=launchAssets()
  window.addEventListener('pagehide',e=>{if(!e.persisted)assets.dispose()},{signal:assets.signal})
  if(import.meta.hot)import.meta.hot.dispose(()=>assets.dispose())
  const entry=params.get('view')
  const portraitFirst=entry==='lead'||entry==='create'
  let fresh=false
  if(!portraitFirst&&save){
    const choice=await chooseJourney(await save.load(),shared,reopened)
    journey={fresh:choice.fresh,...(choice.start?{start:choice.start.id}:{})}
    preferences=choice.options;fresh=choice.fresh;start=choice.start
    showDestination(start)
  }else{
    el('loading').classList.remove('atTitle')
    el('titleMenu').hidden=true
    el('launchInfo').hidden=false
    if(portraitFirst)el('progress').textContent='正在準備角色…'
  }
  function loadView(){
    return opening.wait('renderer',display(el<HTMLCanvasElement>('world'),lab?0:relief(release),lab?undefined:pictureLost)).then(assets.keep)
  }
  // The character editor still works on the earlier dressed model.
  const former=portraitFirst||params.has('figure')
  document.body.classList.toggle('streetFigures',!former)
  function loadModel(rendering:Promise<Display>){
    return opening.wait('model',former?loadLead(undefined,profile.figure):
      rendering.then(v=>loadStreetLead(v.renderer as Parameters<typeof loadStreetLead>[0]))).then(assets.keep)
  }
  async function street(portraitView?:{view:Display;hero:Lead}){
    delete document.body.dataset.ready
    el('loading').hidden=false;el('play').inert=true
    el('progress').textContent='正在載入街道…'
    const stream=assets.keep(new Stream(!lab))
    stream.onError=assets.dispose
    // The worker and WASM need neither the character nor the graphics device.
    // Only KTX2 format negotiation must wait for an initialized renderer.
    const rendering=portraitView?Promise.resolve(portraitView.view):loadView()
    const [view,hero,data,kernel,materials,receipt,trees,,frontages]=await Promise.all([
      rendering,portraitView?.hero??loadModel(rendering),
      opening.wait('city',stream.open()),
      opening.wait('roads',fetch('./ribbon.wasm',{signal:assets.signal}).then(r=>r.arrayBuffer()).then(makeKernel)),
      opening.wait('surface',rendering.then(v=>{
        assets.signal.throwIfAborted()
        return loadSurfaces(v,assets.signal,false)
      })).then(assets.keep),
      opening.wait('save',Promise.resolve(save?.load())),
      rendering.then(v=>prepareTreeSight(v.renderer,!lab)),
      opening.wait('physics',Physics.init()),
      // Without this file the same plots keep their plain buildings.
      lab?undefined:loadFrontages(assets.signal).catch(e=>{console.warn('Street frontages',e);return undefined}),
      // Without this one the hills are lawns.
      lab?undefined:loadHills(assets.signal).catch(e=>{console.warn('Hills',e)})
    ])
    assets.signal.throwIfAborted()
    const first=fresh&&start?freshProgress(start):undefined
    const session=save&&receipt?new StreetSession(save,first??receipt.progress):undefined
    assets.transfer(new Game(view,kernel,stream,data,materials,hero,trees,session,frontages))
    // A cancelled menu or a rejected model load must never replace the prior slot.
    // From the first picture on, the saved place is the way back.
    const entered=()=>{if(journey&&session)journey={fresh:false}}
    afterRender=entered
    if(save&&save.enabled&&first)afterRender=()=>{
      entered()
      if(first.stop==='roma'&&save.status==='new')rememberRoma()
      else void save.save(first)
    }
  }
  if(!portraitFirst)return assets.run(street)
  await assets.run(async()=>{
    const rendering=loadView()
    const [view,hero]=await Promise.all([rendering,loadModel(rendering)])
    assets.signal.throwIfAborted()
    const close=portrait(view,hero,()=>{
      if(!assets.signal.aborted)watchStartup(assets.run(()=>street({view,hero})),fail)
    },entry==='create')
    assets.keep({dispose:close})
  })
}
watchStartup(boot(),fail)
const offline=enableOffline()
keepLatestAddress()
