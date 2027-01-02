import {witness} from './onlookers.ts'
import {rubbing} from './skid-marks.ts'
import {insideVehicle} from './bodywork.ts'
import {enduring} from '../sim/wear.ts'
import type {Object3D} from 'three'
import {StreetSound} from '../sound/street-sound.ts'
import {CitySound,type Heard} from '../sound/city-sound.ts'
import type {ActionInput} from '../actors/figure-action.ts'
import {ClothContact} from '../render/cloth-contact.ts'
import {BloodSpray} from '../render/blood-spray.ts'
import {createDoorPull} from '../actors/door-pull.ts'
import {createEncounterPose} from '../actors/encounter-pose.ts'
import {assistedThrow,withTrafficSight} from './throwable-aim.ts'
import {createThrowableAction} from './throwable-action.ts'
import type {createVehicle} from '../actors/index.ts'
import type {Motor} from '../sim/motor.ts'
import {approach,wrap,type Walker} from '../sim/walk.ts'
import type {Physics} from '../sim/physics.ts'
import {stickHeading,type Controls} from '../ui/input.ts'
import {RunIn} from './run-in.ts'
import {walkFloor} from '../world/walks.ts'
import {createEncounters,type DamageImpact,type EncounterInput} from './encounters.ts'
import {handsBehind,raiseHands} from '../actors/surrender.ts'
import type {StreetFleet} from './player-fleet.ts'
import type {StreetLife} from './street-life.ts'
import type {Resident,TrafficCar} from './traffic.ts'
import type {DriverEscape} from './driver-escape.ts'
import {createThrowables,type ThrowOptions} from './throwable-street.ts'

type Use='buy'|'sail'|'exit'|'talk'|'throw'|'pick'|'board'|'take'|'hail'|'jack'|'none'
type Door=NonNullable<ReturnType<StreetFleet['nearest']>>
type Focus={action:Use;prompt:string;near?:string;door?:Door;car?:TrafficCar}
/** A takeover in progress. `direct` skips the driver's door when it is blocked. */
type Jacking={car:TrafficCar;pulled:boolean;direct:boolean;tries?:number}
// Fixed ticks spent looking for a way to the driver's door.
const doorPatience=150
type Keys=Pick<Controls,'yaw'|'pitch'|'forward'|'right'|'attackYaw'|'releasedAttackYaw'|'down'|'take'|'reset'>
type Actor=Parameters<typeof createEncounterPose>[0]&{fight?:(dt:number,input:ActionInput)=>boolean}

/** One physical object per action. Re-evaluate distance and line of sight
 * when the key arrives, even if the last HUD sample is a few frames old. */
// A phone has perhaps a third of a desktop's script budget.
const onPhone=()=>typeof matchMedia==='function'&&matchMedia('(pointer: coarse)').matches

export class StreetPlay{
  readonly blood:BloodSpray
  readonly props:ReturnType<typeof createThrowables>
  readonly encounters:ReturnType<typeof createEncounters>
  fleet?:StreetFleet
  private readonly hero:Actor
  private readonly physics:Physics
  private readonly sight:Physics
  private selected?:ReturnType<typeof assistedThrow>
  private readonly player:Walker
  private readonly life:StreetLife
  private readonly message:(text:string)=>void
  private readonly pull:ReturnType<typeof createDoorPull>
  private readonly overlay:ReturnType<typeof createEncounterPose>
  private people:readonly (Resident|DriverEscape)[]=[]
  private readonly pedestrians:(Resident|DriverEscape)[]=[]
  private readonly action:ReturnType<typeof createThrowableAction>
  private command:EncounterInput={}
  private thrown=0
  private jacking?:Jacking
  private chaseCar=false
  private readonly runIn=new RunIn<{id:number;x:number;y:number;z:number;visible:boolean}>()
  /** Running in to strike, whether or not the stick is held. */
  get rushing(){return !!this.runIn.who}
  /** Heading of the run towards a stopped car. The player's own stick wins. */
  get approach(){
    const rush=this.runIn.heading(this.player)
    if(rush!==undefined)return rush
    const c=this.jacking?.car,p=this.player
    if(!this.chaseCar||!c||this.life.pulling)return
    if(c.kind==='bike')return Math.atan2(c.x-p.x,c.z-p.z)
    // Run round the nearer end to the driver's side, never into the doors.
    const s=Math.sin(c.yaw),k=Math.cos(c.yaw),dx=p.x-c.x,dz=p.z-c.z
    const side=dx*k-dz*s,along=dx*s+dz*k,end=along<0?-3:3
    const [x,z]=side<-1.1?[-1.6,-.2]:Math.abs(along)>2.7?[-1.7,end]:[Math.max(1.6,side),end*1.05]
    return Math.atan2(c.x+x*k+z*s-p.x,c.z-x*s+z*k-p.z)
  }
  private passed?:Resident|DriverEscape
  private threat?:{who:Resident|DriverEscape;view:number}
  private view=0
  constructor(physics:Physics,player:Walker,life:StreetLife,hero:Actor,scene:Object3D,
      isWater:ThrowOptions['isWater'],message:(text:string)=>void,surfaceMarks=true,finish:'print'|'wick'='print'){
    this.hero=hero;this.physics=physics;this.player=player;this.life=life;this.message=message
    // An occupied traffic car leaves Traffic as soon as its driver
    // surrenders it. Keep its live footprint until it leaves StreetFleet.
    // Leave door and boarding queries on the original Physics instance.
    const street=withTrafficSight(physics,()=>life.traffic?.cars)
    this.sight=withTrafficSight(street,()=>this.fleet?.roadVehicles)
    const actor=(id:number)=>life.residentModel(id)
    this.blood=new BloodSpray(scene,hero,actor,this.sight,walkFloor,surfaceMarks?new ClothContact(scene,actor,finish):undefined,surfaceMarks?'surface':'bone')
    const take=life.exchange
    const extendedRise=take?.floorRise==='extended'&&take.floorTake===true&&take.floorSupport!==false&&take.floorData===undefined
    const recorded=!!hero.fight
    if(recorded){this.sound=new StreetSound();this.city=new CitySound(this.sound);life.driversFlee=true;life.momentum=physics;life.crowd=onPhone()?{cars:26,people:84,crossing:6,standing:true}:{cars:32,people:150,crossing:8,standing:true}}
    // At arm's length two people can hit each other across the corner of a
    // bonnet or a low roof. Only something taller than that parts them.
    const over:Pick<Physics,'sight'>={sight:(a,b)=>{
      const r=this.sight.sight(a,b),d=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)
      if(r>=d-.004||d>1.45||!recorded)return r
      const y=this.player.y+1.55
      return this.sight.sight({...a,y},{...b,y})>=Math.hypot(b.x-a.x,b.z-a.z)-.004?d:r
    }}
    this.encounters=createEncounters({physics:over,kickScale:()=>hero.root.scale.y,onDamage:hit=>{this.blood.emit(hit);this.scatter(hit)},extendedRise:extendedRise&&!recorded,
      ...recorded?{stepIn:.95,downTicks:300,layTicks:3600,heroDownTicks:216,allRound:true,replyDamage:9,spacing:76,styles:true,stayDown:true,warning:onPhone()?8:0}:{}})
    this.encounters.paceOf=id=>this.paces.get(id)
    life.encounters=this.encounters
    this.props=createThrowables({physics:this.sight,city:true,ground:walkFloor,onHit:this.encounters.onHit,isWater,
      impactSkin:id=>{
        const hit=this.encounters.hud.impact
        if(!this.encounters.impactFrame||hit?.kind!=='throw'||hit.id!==id||!hit.damage)return
        const person=life.residentModel(id)
        if(person?.root.parent&&person.root.visible)return person.joints.pelvis?.parent
      }})
    scene.add(this.props)
    this.pull=createDoorPull(hero)
    this.overlay=createEncounterPose(hero,life.exchange)
    this.action=createThrowableAction(this.props,this.overlay)
  }
  /** Whoever was hit leaves once free to go. Someone going down clears the
   * pavement around them; an ordinary blow only moves the nearest onlookers. */
  private scatter(hit:DamageImpact){
    this.onBlow?.(hit)
    const heavy=hit.kind==='kick'||hit.kind==='counter',at=hit.point??hit
    this.sound?.play(hit.kind==='throw'?'thud':heavy?'heavy':'punch',heavy||hit.down?1:.8,this.player,this.view,at)
    // The body meets the pavement most of a second after the blow.
    if(hit.down)this.sound?.play('fall',.9,this.player,this.view,at,.72)
    if(this.hero.fight&&hit.kind!=='throw'){
      this.halt=hit.down?6:heavy?5:3
      this.jolt=Math.max(this.jolt,hit.down||heavy?.5:hit.toHero?.42:.28)
    }
    // A thrown can or bottle startles; people carry on along their route.
    if(hit.kind==='throw'&&!hit.down)return
    if(!hit.toHero&&hit.kind!=='throw'){
      const n=this.people.find(n=>n.id===hit.id)
      if(n)this.pushed.set(n,{x:hit.dx,z:hit.dz,left:this.hero.fight?hit.down?.5:hit.kind==='kick'?'shove'in n?1.65:1.15:hit.kind==='counter'?1.1:hit.bodyHook?.7:hit.offhand?.85:.5:hit.down?.3:hit.kind==='kick'?.75:hit.kind==='counter'?.5:hit.bodyHook?.22:hit.offhand?.3:.16})
    }
    // The hero gives ground as well: half a step for a fist, a stumble for a boot.
    if(hit.toHero&&this.hero.fight&&!hit.down)this.knocked={x:hit.dx,z:hit.dz,left:hit.amount>12?1.35:.42}
    if(this.hero.fight){witness(this.life.traffic?.people??[],this.player,!!hit.down,hit.toHero?undefined:hit.id);return}
    const range=hit.down?11:5
    for(const n of this.life.traffic?.people??[]){
      if(!hit.toHero&&n.id===hit.id)n.alarm(this.player,9)
      else if(Math.hypot(n.x-this.player.x,n.z-this.player.z)<range&&Math.abs(n.y-this.player.y)<1.7)
        n.alarm(this.player,hit.down?6:3.5)
      // Further off, half of them stop to see what is going on.
      else if(this.onBlow&&n.id%2&&Math.hypot(n.x-this.player.x,n.z-this.player.z)<24)n.watch(this.player,4+n.id%5)
    }
  }
  private halt=0
  /** Ticks to stand still for the blow just landed. Asked once. */
  stop(){const n=this.halt;this.halt=0;return n}
  /** Told of every blow, and asked first about whoever is spoken to. */
  onBlow?:(hit:DamageImpact)=>void
  speak?:(id:number)=>boolean
  private readonly sound?:StreetSound
  private readonly city?:CitySound
  hear(dt:number,heard:Omit<Heard,'cars'>){this.city?.update(dt,{...heard,cars:this.life.traffic?.cars??[]})}
  /** Strength of the latest blow to the player's vehicle, for the camera. */
  jolt=0
  private hitBefore=0
  private worn=0
  /** Mark the player's own vehicle where it was struck, and let it steam. */
  wreck(dt:number,drive:Motor|undefined,model?:Partial<Pick<ReturnType<typeof createVehicle>,'crush'>>){
    const life=this.life,rose=!!drive&&drive.impact>this.hitBefore+.1,lost=drive?drive.damage-this.worn:0
    let struck=false
    for(const c of life.crashes){
      this.jolt=Math.max(this.jolt,Math.min(1,c.closing/16)*(c.carId<0?.35:1))
      if(c.carId<0){this.sound?.play('heavy',1,drive??this.player,this.view,c);continue}
      struck=true
      if(drive&&c.closing>2.3)life.bruise(model,drive,c,1)
    }
    life.crashes.length=0
    if(drive&&rose&&!struck&&lost>0){
      const v=2.3+(drive.wear===enduring?(lost/.0045)**(2/3):Math.sqrt(lost/.004)),p=drive.ride?.sprung?.pulse
      const along=p?.along??-Math.sign(drive.speed||1),side=p?.side??0,half=drive.length/2
      this.jolt=Math.max(this.jolt,Math.min(1,v/16))
      model?.crush?.(-side*drive.width*.47,.62,-along*half*.97,side,along,Math.min(.42,.035+(v-2)*.028))
      const s=Math.sin(drive.yaw),c=Math.cos(drive.yaw)
      life.wreckage?.burst({x:drive.x-along*half*s,y:drive.y+.55,z:drive.z-along*half*c,nx:along*s,nz:along*c,closing:v,kind:'car',carId:-2,vx:0,vz:0},drive.y)
    }
    const rub=drive?rubbing(drive):0
    life.marks?.lay(drive,rub)
    if(drive?.ride&&rub>.25){
      const s=Math.sin(drive.yaw),c=Math.cos(drive.yaw),b=drive.ride,vx=b.u*s+b.v*c,vz=b.u*c-b.v*s
      for(const x of [-b.halfTrack,b.halfTrack])
        life.wreckage?.burn(dt,drive.x+c*x+s*b.rear,drive.y,drive.z-s*x+c*b.rear,(rub-.2)*.5,vx,vz)
    }
    if(drive&&drive.damage>.6&&drive.kind==='car')
      life.wreckage?.smoke(dt,drive.x+Math.sin(drive.yaw)*1.75,drive.y+.92,drive.z+Math.cos(drive.yaw)*1.75,(drive.damage-.5)*1.6)
    this.hitBefore=drive?.impact??0;this.worn=drive?.damage??0
  }
  silence(value:boolean){this.sound?.silence(value)}
  /** The officers' radio, heard by whoever they are after. */
  private honked=-9
  /** The player's own horn. Held down, it sounds again and again. */
  honk(drive:Motor,ear:{x:number;y:number;z:number},yaw:number){
    const now=performance.now()/1000
    if(now-this.honked<.45)return
    this.honked=now
    this.city?.cue('horn',.55,{ear,yaw},undefined,drive.kind==='bus'?.72:drive.kind==='bike'?1.28:1)
    this.life.honk(drive)
  }
  radio(word:'call'|'clear'){this.city?.radio(word)}
  private guardUp=0
  private knocked?:{x:number;z:number;left:number}
  /** Pace of the hero along the way they face while being driven back. */
  private heroPace=0
  private readonly pushed=new Map<Resident|DriverEscape,{x:number;z:number;left:number}>()
  private swung=''
  private readonly paces=new Map<number,number>()
  private readonly skid={x:0,z:0}
  /** The moment between the saddle and the ground. */
  private tumble?:{time:number;over:boolean;turn:number}
  get airborne(){return !!this.tumble}
  private throwOff(dt:number,root:Object3D){
    const f=this.tumble
    if(!f)return
    f.time+=dt
    const long=f.over?.62:.34,t=f.time/long
    if(t>=1||!this.encounters.playerPose){this.tumble=undefined;root.rotation.x=0;return}
    if(!f.over){root.position.y+=.5*(1-t*t);return}
    // Turn about the waist, which itself flies in an arc and comes down.
    const a=Math.PI*2*t*t*(3-2*t),h=.95-.75*t,yaw=root.rotation.y,back=-h*Math.sin(a)
    root.rotation.order='YXZ';root.rotation.x=a
    root.position.x+=Math.sin(yaw)*back;root.position.z+=Math.cos(yaw)*back
    root.position.y+=h*(1-Math.cos(a))+.35*(1-t)+1.1*t*(1-t)
  }
  /** A hard blow throws a rider off. A car's body and belt hold its driver. */
  private unseat(drive:Motor){
    const blow=drive.shock
    drive.shock=0
    if(!this.hero.fight||drive.kind!=='bike'||blow<6.5||!this.fleet)return false
    const p=this.player,s=Math.sin(drive.yaw),k=Math.cos(drive.yaw),speed=drive.speed
    drive.speed=0;drive.toppled=drive.steer>0?1:-1
    if(!this.fleet.exit(drive)){drive.speed=speed;drive.toppled=0;return false}
    // Over the handlebars where there is room, else straight down off the seat.
    const from={x:p.x,y:p.y+1,z:p.z},ahead={x:p.x+s*3.2,y:p.y+1,z:p.z+k*3.2}
    this.tumble={time:0,over:this.sight.sight(from,ahead)>=3.19,turn:Math.atan2(Math.sin(drive.yaw-p.yaw),Math.cos(drive.yaw-p.yaw))}
    this.skid.x=s*Math.min(7,blow*.55);this.skid.z=k*Math.min(7,blow*.55)
    this.encounters.spill(p,Math.min(60,(blow-4)*4),this.tumble.over?30:24)
    this.jolt=1
    return true
  }
  /** Both sides of a fight move their feet: the attacker steps into range, a
   * struck body gives ground and a rival closes in again. */
  private footwork(dt:number){
    const p=this.player,e=this.encounters,aim=e.closing
    const pose=e.playerPose,thrown=pose&&(pose.action==='strike'||pose.action==='kick'||pose.action==='counter')?pose.stage:''
    if(thrown==='windup'&&this.swung!=='windup')this.sound?.swing(pose!.action==='kick',p,this.view)
    this.swung=thrown
    this.guardUp=e.hud.hostiles?2:Math.max(0,this.guardUp-dt)
    this.paces.clear()
    if(aim){
      const n=aim.who,dx=n.x-p.x,dz=n.z-p.z,gap=Math.hypot(dx,dz),want=aim.kick?1.2:aim.low?.88:1
      const left=gap-want
      if(left>.01&&gap>.1){
        const step=Math.min(left,(aim.kick?4.2:6.6)*dt)
        p.lunge(dx/gap*step,dz/gap*step)
      }
    }
    this.heroPace=0
    // A blow that was read: the arms are beaten aside and the feet go back with them.
    if(e.stopped){
      const s=e.stopped,d=Math.hypot(s.x,s.z)||1;e.stopped=undefined
      this.knocked={x:s.x/d,z:s.z/d,left:.32};this.jolt=Math.max(this.jolt,.34);this.halt=3
    }
    const blow=this.knocked
    if(blow){
      const step=blow.left*(1-Math.exp(-dt*6.5))
      blow.left-=step
      p.lunge(blow.x*step,blow.z*step)
      this.heroPace=(blow.x*Math.sin(p.yaw)+blow.z*Math.cos(p.yaw))*step/dt
      if(blow.left<.02||pose?.action==='down')this.knocked=undefined
    }
    for(const [n,push] of this.pushed){
      const step=push.left*(1-Math.exp(-dt*(this.hero.fight?7:11)))
      push.left-=step
      if(this.give(n,push.x*step,push.z*step)&&this.hero.fight)this.paces.set(n.id,-step/dt)
      if(push.left<.004||!n.visible)this.pushed.delete(n)
    }
    // Whoever has ended up in the bodywork all the same comes out of it again.
    if(this.hero.fight)for(const n of new Set([...e.foes(),...this.life.traffic?.actors??[]])){
      if(Math.hypot(n.x-p.x,n.z-p.z)>25)continue
      const out=insideVehicle(n,this.life.vehicles(),.05)
      if(!out)continue
      const step=Math.min(out.depth+.02,2.6*dt),q=n as {x:number;z:number}
      q.x+=out.x*step;q.z+=out.z*step
    }
    let place=0
    for(const who of e.rivals()){
      const n=this.people.find(o=>o===who)
      if(!n||this.pushed.has(n)||!('shove'in n))continue
      const dx=p.x-n.x,dz=p.z-n.z,gap=Math.hypot(dx,dz)
      // One at a time gets close; the others wait a stride further out.
      this.aside(n,-dx,-dz,gap,dt)
      if(this.hero.fight&&place)this.beside(n,-dx,-dz,gap,dt)
      if(this.hero.fight)this.fanOut(n,-dx,-dz,gap,dt)
      const want=(this.hero.fight?[1.12,1.34]:[1.12])[place++]??1.9,error=gap-want
      if(Math.abs(error)<.09||gap<.1)continue
      const pace=Math.sign(error)*Math.min(error>0?1.5:1,Math.abs(error)*4),step=pace*dt
      if(this.give(n,dx/gap*step,dz/gap*step))this.paces.set(n.id,pace)
      else if(this.hero.fight&&error>0)this.skirt(n,dx/gap,dz/gap,dt)
    }
  }
  /** Which way round each rival is going past something in the way. */
  private readonly rounding=new Map<number,number>()
  /** A car's corner stands between the two: step along it instead of waiting. */
  private skirt(n:Resident,dx:number,dz:number,dt:number){
    const step=1.5*dt,first=this.rounding.get(n.id)??(n.id%2?1:-1)
    for(const side of [first,-first])for(const lean of [.5,0,-.4]){
      const x=dz*side+dx*lean,z=-dx*side+dz*lean,size=Math.hypot(x,z)
      if(!this.give(n,x/size*step,z/size*step))continue
      this.rounding.set(n.id,side);this.paces.set(n.id,1.2)
      return
    }
  }
  /** Rivals come from different sides instead of standing in one another. */
  private fanOut(n:Resident,dx:number,dz:number,gap:number,dt:number){
    if(gap<.3||gap>3.4)return
    const p=this.player,at=Math.atan2(dx,dz)
    let near=1.35,turn=0
    for(const q of this.encounters.opponents()){
      const d=Math.hypot(q.x-n.x,q.z-n.z)
      if(q===n||d>=near)continue
      near=d
      const off=wrap(at-Math.atan2(q.x-p.x,q.z-p.z))
      turn=Math.abs(off)<.03?(n.id<q.id?-1:1):Math.sign(off)
    }
    if(!turn)return
    const by=turn*1.5*dt/gap
    if(this.give(n,(Math.sin(at+by)-Math.sin(at))*gap,(Math.cos(at+by)-Math.cos(at))*gap))this.paces.set(n.id,.9)
  }
  /** Someone between the lens and the hero hides the whole fight: step round to the side. */
  private aside(n:Resident,dx:number,dz:number,gap:number,dt:number){
    if(gap<.3||gap>3.4)return
    const at=Math.atan2(dx,dz),off=wrap(at-this.view-Math.PI),open=.92
    if(Math.abs(off)>=open)return
    const first=Math.abs(off)<.12?(n.id%2?1:-1):Math.sign(off)
    for(const side of [first,-first]){
      const turn=side*Math.min(open-Math.abs(off),2.1*dt/gap)
      if(!this.give(n,(Math.sin(at+turn)-Math.sin(at))*gap,(Math.cos(at+turn)-Math.cos(at))*gap))continue
      this.paces.set(n.id,.9)
      return
    }
  }
  /** Whoever waits their turn straight beyond the hero is hidden by the hero's back. */
  private beside(n:Resident,dx:number,dz:number,gap:number,dt:number){
    const at=Math.atan2(dx,dz),off=wrap(at-this.view),open=.45
    if(gap<.3||gap>3.4||Math.abs(off)>=open)return
    const turn=(Math.abs(off)<.05?(n.id%2?1:-1):Math.sign(off))*Math.min(open-Math.abs(off),1.6*dt/gap)
    if(this.give(n,(Math.sin(at+turn)-Math.sin(at))*gap,(Math.cos(at+turn)-Math.cos(at))*gap))this.paces.set(n.id,.9)
  }
  private strolling=false
  private facingFoe?:Pick<Resident,'id'|'x'|'z'>
  /** Stay squared up to the opponent between blows and while being hit. The
   * walking heading itself turns, so nothing swings back to it afterwards. */
  private square(dt:number){
    const e=this.encounters,p=this.player,pose=e.playerPose,foes=[...e.foes()]
    const range=(n:{x:number;z:number})=>Math.hypot(n.x-p.x,n.z-p.z)
    const struck=pose?.contact&&foes.find(n=>n.id===e.hud.targetId)
    let foe=struck||foes.find(n=>n===this.facingFoe)
    const near=foes.sort((a,b)=>range(a)-range(b))[0]
    // Change over only for someone clearly closer, never back and forth.
    if(!foe||!struck&&near&&range(near)<range(foe)-.45)foe=near
    this.facingFoe=foe
    if(!foe||range(foe)>3.2||range(foe)<.08||this.strolling||pose?.action==='down'||pose?.action==='talk')return
    p.yaw=wrap(p.yaw+approach(0,wrap(Math.atan2(foe.x-p.x,foe.z-p.z)-p.yaw),10*dt))
  }
  private give(n:Resident|DriverEscape,dx:number,dz:number){
    const far=Math.hypot(dx,dz)
    if(far<1e-6)return false
    const x=n.x+dx,z=n.z+dz
    if(this.hero.fight){
      const now=insideVehicle(n,this.life.vehicles()),then=insideVehicle({x,y:n.y,z},this.life.vehicles())
      if(then&&then.depth>(now?.depth??0))return false
    }
    if(!this.physics.isClear(x+dx/far*.12,n.y,z+dz/far*.12,.26)||
       this.people.some(o=>o!==n&&o.visible&&Math.hypot(o.x-x,o.z-z)<.5&&Math.hypot(o.x-n.x,o.z-n.z)>Math.hypot(o.x-x,o.z-z)))return false
    if('shove'in n)n.shove(dx,dz)
    else{n.x=x;n.z=z}
    return true
  }
  /** The vehicle the story is waiting for the player to take. */
  errand?:Motor
  /** Catch one's breath away from a fight, also behind the wheel. */
  mend(dt:number){
    const h=this.encounters.hud
    if(h.hostiles||h.hp<=0||h.hp>=h.maxHp){this.rested=0;return}
    this.rested+=dt*6
    const whole=Math.floor(this.rested)
    this.rested-=whole;h.hp=Math.min(h.maxHp,h.hp+whole)
  }
  private rested=0
  /** What can be done by the water: a prompt, nothing (''), or not by the water at all. */
  afloat?:()=>string|undefined
  /** Something for sale within reach. */
  trade?:()=>{prompt:string;run():unknown}|undefined
  private focus(drive?:Motor):Focus{
    const p=this.player,life=this.life,h=this.encounters.hud
    if(drive)return drive.stoppedForExit?{action:'exit',prompt:'落車'}:{action:'none',prompt:''}
    if(this.life.pulling||this.action.throwing||h.locked||p.action==='jump'||p.action==='vault')return {action:'none',prompt:''}
    const afloat=this.afloat?.()
    if(afloat!==undefined)return {action:afloat?'sail':'none',prompt:afloat}
    const held=this.props.held
    if(held)return {action:'throw',prompt:'掟出',near:held.id}
    const door=this.fleet?.nearest()
    // Told to take this very car: neither small talk nor litter comes first.
    if(door?.kind==='car'&&door.ride.motor===this.errand&&!h.hostiles)return {action:'board',prompt:'上車',near:'parked',door}
    const sale=h.hostiles?undefined:this.trade?.()
    if(sale)return {action:'buy',prompt:sale.prompt}
    if(h.dialogue)return {action:'talk',prompt:'繼續',near:'resident-'+h.targetId}
    if(life.canTake(p,this.physics))return {action:'take',prompt:'上車',near:'ride-'+life.hailing!.id}
    const item=this.action.nearest(p),person=this.encounters.nearest(p,this.people)
    if(door?.kind==='car'&&door.ride.model.root.userData.unoccupied&&door.distance<1.1)
      return {action:'board',prompt:'搶車',near:'vacant-'+door.ride.model.root.userData.id,door}
    const gap=item?Math.hypot(item.position.x-p.x,item.position.z-p.z):Infinity
    const reach=door?.distance??Infinity
    const jack=life.jackable(p,this.physics)
    // A driver within a stride or two matters more than small talk.
    const chat=person&&jack&&jack.gap>3?Math.hypot(person.x-p.x,person.z-p.z):Infinity
    // Between a driven car and a parked one, take the one the camera faces.
    const aside=(q:{x:number;z:number})=>1.6*(1-Math.cos(Math.atan2(q.x-p.x,q.z-p.z)-this.view))
    const spot=door?.kind==='car'?door.ride.motor:door?.kind==='curb'?door.target:undefined
    if(jack&&jack.gap+(spot?aside(jack.car):0)<Math.min(reach+(spot?aside(spot):0),gap,chat))
      return {action:'jack',prompt:'搶車',near:'driver-'+jack.car.id,car:jack.car}
    if(person&&Math.hypot(person.x-p.x,person.z-p.z)<Math.min(gap,reach))
      return {action:'talk',prompt:'傾偈',near:'resident-'+person.id}
    if(door&&reach<gap){
      if(door.kind==='depot')return {action:'board',prompt:'揸巴士',near:'depot-'+door.seed,door}
      const target=door.kind==='curb'?door.target:undefined
      const bike=target?.motorKind==='bike'||(door.kind==='car'&&door.ride.motor.kind==='bike')
      return {action:'board',prompt:bike?'騎車':'上車',near:target?'bay-'+target.seed:'parked',door}
    }
    if(item)return {action:'pick',prompt:'執起',near:item.id}
    if(life.canHail(p,this.physics))return {action:'hail',prompt:'截車'}
    return {action:'none',prompt:''}
  }
  private hail(){
    if(this.life.hailing){this.life.cancelHail();return}
    if(!this.life.hail(this.player,this.physics))this.message('行近路邊，等有車駛過嚟。')
  }
  get opponent(){
    const h=this.encounters.hud
    if(this.props.held||this.action.throwing||h.dialogue||h.targetId===undefined)return
    return this.people.find(n=>n.id===h.targetId)
  }
  get cameraOpponent(){
    const n=this.opponent
    return n===this.passed?undefined:n
  }
  get aim(){return this.selected}
  get target(){
    const id=this.selected?.id
    return id===undefined?this.opponent:this.people.find(n=>n.id===id)
  }
  // A passer can step just across the side plane while a jab lands.
  // Only keep facing that same live opponent after the action finishes.
  // A move or deliberate camera turn releases the stance. Never use it
  // to redirect a buffered input, a miss or an attack at an unrelated NPC.
  private coverYaw?:number
  private frame=1/60
  /** Hold the guard towards whoever is about to strike, wherever the camera looks.
   * The arms take time to come round, so blows from two sides can still get through. */
  private cover(){
    const {command,encounters:e,player:p}=this
    const foe=e.allRound&&e.hud.hostiles&&command.guard&&!command.punch&&!command.kick&&!command.dodge?e.threatTo(p):undefined
    if(!foe)return this.coverYaw=undefined
    const from=this.coverYaw??p.yaw,want=Math.atan2(foe.x-p.x,foe.z-p.z)
    return this.coverYaw=wrap(from+approach(0,wrap(want-from),7.5*this.frame))
  }
  private guardLine(keys:Keys,command:EncounterInput){
    const lock=this.threat
    if(!lock)return
    const {who:n,view}=lock,p=this.player,h=this.encounters.hud
    if(!h.hostiles||!n.visible||this.opponent!==n||!h.targetHp||
       Math.abs(wrap(keys.yaw-view))>.22||Math.hypot(keys.forward,keys.right)>=.09||
       command.attackYaw!==undefined){this.threat=undefined;return}
    const dx=n.x-p.x,dz=n.z-p.z,gap=Math.hypot(dx,dz)
    if(gap<.08||gap>1.79||Math.abs(p.y-n.y)>.76||
       this.sight.sight({x:p.x,y:p.y+1.17,z:p.z},{x:n.x,y:n.y+1.17,z:n.z})<Math.hypot(gap,n.y-p.y)-.004){
      this.threat=undefined;return
    }
    const pose=this.encounters.playerPose
    if(pose&&pose.action!=='guard'){
      // On the last recovery tick Encounters advances before reading the
      // buffered punch. Keep the exact previous contact for that tick;
      // never select a new pedestrian along this rearward bearing.
      const yaw=this.encounters.recoveryBearing(n)
      if(yaw!==undefined)command.follow={who:n,yaw}
      return
    }
    command.stance=n
    return Math.atan2(dx,dz)
  }
  private facing(yaw:number,command:EncounterInput){
    const {hud,playerPose}=this.encounters
    if(playerPose?.action==='talk')return playerPose.yaw
    // A guard on a quiet pavement belongs to the walker. Re-evaluating
    // it against the free view would turn around twice on press/release.
    if(command.guard&&!command.punch&&!command.kick&&!command.dodge&&!hud.hostiles)return this.player.yaw
    // The nearest conversation partner may be behind us. A fresh neutral
    // attack prefers a reachable person inside the existing front arc.
    const opening=!playerPose&&!hud.hostiles&&!command.dodge&&(command.punch||command.kick)
    if(opening){
      const n=this.encounters.nearest(this.player,this.people,{yaw,kick:!!command.kick})
      if(n){
        command.opening={who:n,yaw:Math.atan2(n.x-this.player.x,n.z-this.player.z)}
        return command.opening.yaw
      }
    }
    // A conversation can end with the other person making one last step.
    // Keep guarding that visible opponent without rotating the free camera.
    const n=hud.hostiles?this.people.find(o=>o.id===hud.targetId):this.encounters.nearest(this.player,this.people)
    if(!n){
      // Keep neutral swings in the direction of travel only on an empty
      // line. Never promote an expired stick aim to a new target.
      if(opening)return this.player.yaw
      return yaw
    }
    const p=this.player,dx=n.x-p.x,dz=n.z-p.z,d=Math.hypot(dx,dz)
    const front=dx*Math.sin(yaw)+dz*Math.cos(yaw)
    const around=this.encounters.allRound&&!!(command.punch||command.kick)
    if(d>(around?2.33:2.22)||d<.08||front<=0&&!around)return yaw
    // The first hit can stop a passing resident just outside the opening
    // assist cone. Keep the landed punch's direction through recovery only.
    // The encounter still checks the actual range, angle and obstruction.
    const bearing=around||front>.12*d?Math.atan2(dx,dz):this.encounters.recoveryBearing(n)
    if(bearing===undefined)return yaw
    const eye={x:p.x,y:p.y+1.17,z:p.z},target={x:n.x,y:n.y+1.17,z:n.z}
    if(this.sight.sight(eye,target)<Math.hypot(d,n.y-p.y)-.004)return yaw
    if(around||front>.12*d)return bearing
    command.follow={who:n,yaw:bearing}
    return yaw
  }
  input(keys:Keys,drive?:Motor,disembarking=false):Motor|undefined{
    const p=this.player,use=keys.take('KeyE'),other=keys.take('KeyH')
    const pull=keys.take('KeyJ'),attackYaw=keys.attackYaw,lift=keys.releasedAttackYaw
    const punch=keys.take('KeyF'),kick=keys.take('KeyG'),dodge=keys.take('KeyC')
    this.command={}
    this.view=keys.yaw
    if(drive||use||this.surrendered!==undefined||this.life.pulling||p.action==='jump'||p.action==='vault')this.runIn.drop()
    this.strolling=Math.hypot(keys.forward,keys.right)>=.09
    this.selected=undefined;this.life.aimedAt=undefined
    if(disembarking)return drive
    if(this.surrendered!==undefined){
      keys.reset()
      if(!drive)return
      // Out of the car with the hands up, or stay put where no door opens.
      drive.speed=0;if(drive.ride){drive.ride.u=drive.ride.v=drive.ride.r=0}
      return this.fleet?.exit(drive)?undefined:drive
    }
    if(drive){
      if(this.unseat(drive)){keys.reset();return}
      if(!use)return drive
      if(!this.fleet?.exit(drive)){
        this.message('停定架車，留返少少位落車。')
        return drive
      }
      keys.reset();keys.yaw=p.yaw
      return
    }
    if(this.jacking){
      const motor=this.jackStep(other)
      if(motor){this.leave();keys.reset();keys.yaw=motor.yaw;keys.pitch=.18;return motor}
      if(this.jacking)return
    }
    if(this.life.pulling){
      if(other){this.life.cancelHail();this.pull.reset();p.stopOnSurfaceChange()}
      return
    }
    if(p.action==='jump'||p.action==='vault'||this.action.throwing)return
    if(pull&&this.fleet&&!this.props.held&&!this.encounters.hud.locked&&!this.encounters.hud.hostiles){
      if(this.life.beginPull(p,this.physics)){
        this.encounters.cancel()
        this.overlay.reset()
      }else this.message('等私家車停低，車門兩邊要有位。')
      return
    }
    if(this.props.held){
      const targets=this.people.filter(n=>this.encounters.npcPose(n.id)?.action!=='down')
      this.selected=assistedThrow(p,this.props.held,targets,this.sight,keys.yaw,-keys.pitch)
      this.life.aimedAt=this.selected?.id
    }
    if(other&&!this.encounters.hud.locked){
      if(this.props.held)this.action.cancel()
      else this.hail()
      return
    }
    if(use){
      const choice=this.focus()
      switch(choice.action){
        case 'throw':
          this.action.throw(p,this.selected?.yaw??keys.yaw,this.selected?.pitch??-keys.pitch)
          break
        case 'pick':
          if(this.action.pickup(p))this.life.cancelHail()
          break
        case 'board':
        case 'take':{
          if(!this.fleet)break
          let motor:Motor|undefined
          if(choice.door)motor=this.fleet.board(choice.door)
          else if(this.hero.fight&&!this.encounters.hud.hostiles&&this.life.hailed){
            // Somebody is at the wheel: they come out first, by the same steps as any car.
            const car=this.life.hailed
            this.jacking={car,pulled:false,direct:car.kind==='bike'}
            break
          }
          else{
            const ride=this.life.takeHail(p,this.physics)
            if(ride)motor=this.fleet.accept(ride)
          }
          if(!motor){this.message('行近車門再試。');break}
          this.leave()
          keys.reset();keys.yaw=motor.yaw;keys.pitch=.18
          return motor
        }
        case 'buy':this.trade?.()?.run();break
        case 'talk':{
          const who=this.encounters.nearest(p,this.people)
          if(!who||!this.speak?.(who.id))this.command.talk=true
          break
        }
        case 'jack':
          if(choice.car&&this.life.jack(choice.car,p,this.physics))
            this.jacking={car:choice.car,pulled:false,direct:choice.car.kind==='bike'}
          break
        case 'hail':this.hail();break
        default:
          if(!this.encounters.hud.locked)this.message(this.life.hailing?'行近停低咗嘅車門。':'行近車門、街坊或可執起嘅物件。')
      }
    }else if(!this.props.held){
      const rush=this.rush(keys,punch,kick,dodge)
      if(rush==='run')return
      this.command={punch:punch||rush==='strike'&&!this.runIn.kick,kick:kick||rush==='strike'&&this.runIn.kick,dodge,guard:keys.down('KeyQ')}
      if(rush==='strike'){this.command.attackYaw=this.command.yaw=this.struckYaw;p.braceStrike(this.struckYaw);return}
      if(!dodge&&(punch||kick))this.command.attackYaw=attackYaw??stickHeading(keys)??
        this.encounters.approachYaw(this.player,this.people,lift,kick)
      if(this.command.attackYaw!==undefined&&!this.encounters.hud.locked)
        p.braceStrike(this.command.attackYaw)
      const bearing=this.guardLine(keys,this.command)
      this.command.yaw=this.command.attackYaw??this.cover()??bearing??this.facing(keys.yaw,this.command)
    }
  }
  private struckYaw=0
  /** A press thrown a few steps short of an opponent runs in on him first. */
  private rush(keys:Keys,punch:boolean,kick:boolean,dodge:boolean){
    const e=this.encounters,r=this.runIn,p=this.player,stick=stickHeading(keys)
    if(!this.hero.fight)return
    const stop=dodge||keys.down('KeyQ')||e.hud.locked
    if(!r.who){
      if(!(punch||kick)||stop||!e.hud.hostiles||
        !r.begin(p,e.opponents(),kick&&!punch,keys.attackYaw??stick,n=>e.clear(p,n)))return
      return 'run'
    }
    this.struckYaw=r.heading(p)??p.yaw
    if(punch||kick)r.kick=kick&&!punch
    return r.step(p,this.frame,stick,stop)
  }
  /** One press carries on until the player sits at the wheel: the car brakes,
   * the driver is pulled out, then the free seat is taken. */
  private jackStep(cancel:boolean):Motor|undefined{
    const j=this.jacking!,p=this.player,life=this.life
    this.chaseCar=false
    if(j.pulled){
      const door=this.fleet?.nearest()
      this.jacking=undefined
      if(door?.kind==='car'&&door.ride.model.root.userData.unoccupied)return this.fleet!.board(door)
      this.message('行近車門再試。')
      return
    }
    if(life.pulling)return
    if(cancel||!this.fleet||this.props.held){this.jacking=undefined;life.cancelHail();return}
    if(!life.hailing){
      // The driver's side was blocked. Climb in from where the player stands.
      j.tries=(j.tries??0)+20
      if(j.tries>=doorPatience)j.direct=true
      if(!life.jack(j.car,p,this.physics)){this.jacking=undefined;return}
    }
    // A car leaves room beside its driver's door. A rider is taken face to face.
    const near=Math.hypot(p.x-j.car.x,p.z-j.car.z)<(j.car.kind==='bike'?1.7:3)
    if(!life.canTake(p,this.physics)){this.chaseCar=!near;return}
    if(!j.direct&&!this.encounters.hud.hostiles){
      if(life.beginPull(p,this.physics)){this.encounters.cancel();this.overlay.reset();return}
      // Stepping straight into the seat is the last resort, not the default.
      j.tries=(j.tries??0)+1
      if(j.tries<doorPatience){this.chaseCar=true;return}
      j.direct=near
    }
    if(!near){this.chaseCar=true;return}
    const ride=life.takeHail(p,this.physics)
    this.jacking=undefined
    if(ride)life.onOffence?.('theft')
    return ride&&this.fleet.accept(ride)
  }
  // Input runs before Walker.step. Don't turn the walker and then pivot
  // a second time on the same tick as a directed attack.
  get captures(){return this.overlay.takes}
  get strikeStatus(){return this.overlay.strikeStatus}
  get sequenceStatus(){return this.overlay.sequenceStatus}
  // The prop leaves the hand before the throw animation frees the controls.
  get handMode(){
    if(this.action.throwing)return this.props.held?'throw':'recovery'
    if(this.life.pulling)return 'pull'
    return this.props.held?'carry':'free'
  }
  // Solve planted shoes in the frame the duel will actually draw. An
  // explicit stick attack already feeds its own bounded turn into Walker.
  get groundYaw(){
    if(this.life.pulling||this.action.yaw!==undefined||this.encounters.directedYaw!==undefined)return
    return this.encounters.turns.hero
  }
  get combatFootwork(){
    const {punch,kick,guard,dodge}=this.command
    return !!(punch||kick||guard||dodge||this.locked||this.props.held)
  }
  /** Seconds since the player gave up, or undefined while free. */
  surrendered?:number
  /** Seconds since an officer took hold of the wrists. */
  cuffed=0
  get locked(){return this.surrendered!==undefined||!!this.life.pulling||this.action.busy||this.command.attackYaw!==undefined||this.encounters.hud.locked}
  /** Drivers pull up short of a fight in the road, and go on once it is over. */
  private clearRoad(drive?:Motor){
    const traffic=this.sound&&this.life.traffic
    if(!traffic)return
    let x=this.player.x,z=this.player.z,n=1
    if(!drive)for(const q of this.encounters.opponents())if(Math.hypot(q.x-this.player.x,q.z-this.player.z)<12){x+=q.x;z+=q.z;n++}
    traffic.cordon=n>1?{x:x/n,z:z/n,r:8+Math.min(4,n)}:undefined
  }
  advance(dt:number,drive?:Motor,people:readonly Resident[]=this.life.traffic?.people??[]){
    this.frame=Math.min(.05,dt)
    if(this.surrendered!==undefined&&!drive)this.surrendered+=dt
    if(!drive&&this.life.pulling){
      const car=this.life.stepPull(dt,this.player,this.physics)
      if(car){
        this.fleet!.parkTransferred(car)
        this.pull.reset()
        // The driver is left standing in the road, with a telephone.
        this.life.onOffence?.('jack')
        if(this.jacking)this.jacking.pulled=true
        else this.message('司機已離開，行近車門可以搶車。')
      }else if(!this.life.pulling){
        this.pull.reset()
        if(this.jacking)this.jacking.direct=true
        else this.message('車門附近冇位，試吓另一架車。')
      }
    }
    // Merge after the transfer so the vacated seat has a physical target
    // on this very tick. Keep object identity stable for combos and aim.
    this.pedestrians.length=0
    const drivers=this.life.formerDrivers
    if(drivers.length)this.pedestrians.push(...people,...drivers)
    this.people=drivers.length?this.pedestrians:people
    this.clearRoad(drive)
    if(!drive){
      this.encounters.step(dt,this.player,this.people,this.command)
      if(this.hero.fight){this.footwork(dt);this.square(dt)}
      const v=this.skid,slide=Math.hypot(v.x,v.z)
      if(slide>.15){
        this.player.lunge(v.x*dt,v.z*dt)
        const keep=Math.max(0,1-7.5*dt/slide);v.x*=keep;v.z*=keep
      }else v.x=v.z=0
      // DuelTurns already rotates the drawn fighter. Hand the turn back to
      // the walking root over at most 20 ticks for a half-turn. Feeding the
      // faster punch pivot into stride as well would make the pelvis resist
      // the second rotation and pull the fist backwards at contact.
      const bearing=this.encounters.directedYaw
      if(bearing!==undefined)this.player.yaw+=approach(0,wrap(bearing-this.player.yaw),3*Math.PI*dt)
      // Keep the fall and damage attached to the actual victim. Once the
      // player walks away the camera should not trail that person behind
      // their back, even if they pause while the hit marker is still up.
      const h=this.encounters.hud
      if(!h.hostiles)this.threat=undefined
      else if(this.encounters.impactFrame&&h.impact&&h.impact.kind!=='throw'&&!h.impact.down&&this.encounters.playerPose?.stage==='active'){
        const who=this.opponent
        if(who&&h.impact.id===who.id&&this.encounters.playerPose.action===h.impact.kind)this.threat={who,view:this.view}
      }
      if(h.targetHp!==0||this.passed!==this.opponent)this.passed=undefined
      if(h.targetHp===0&&!h.locked&&this.player.speed>.1)this.passed=this.opponent
      if(this.encounters.playerPose?.action==='down')this.action.cancel()
    }
    if(this.action.advance(dt,drive??this.player,this.people))this.thrown++
  }
  pose(dt:number,root:Object3D){
    const g=this.life.pulling
    if(g?.phase==='pull'){
      root.rotation.y=this.player.yaw
      const driver=this.life.posePull()
      this.pull.apply(g.progress,driver,g.car.door)
      return
    }
    this.pull.reset()
    if(this.surrendered!==undefined){
      root.rotation.y=this.player.yaw
      const w=Math.min(1,Math.max(0,this.surrendered-.1)/.55)
      const c=Math.min(1,this.cuffed/.6),down=c*c*(3-2*c)
      raiseHands(root,w*w*(3-2*w)*(1-down),this.surrendered)
      handsBehind(root,down)
      const hold=this.life.reach
      if(hold){
        hold.weight=Math.min(1,this.cuffed/.35)
        root.getObjectByName('LeftHand')?.getWorldPosition(hold.left);root.getObjectByName('RightHand')?.getWorldPosition(hold.right)
      }
      return
    }
    const pose=this.encounters.playerPose
    root.rotation.y=this.action.yaw??this.encounters.turns.hero??pose?.yaw??this.player.yaw
    this.throwOff(dt,root)
    // Carry the fists between blows only on the same live engagement.
    // No guard input or playerPose is manufactured for the damage sweep.
    const who=this.threat?.who
    const alert=!!who&&!pose&&this.player.action==='idle'&&this.encounters.hud.hostiles>0&&
      (this.command.stance===who||this.command.follow?.who===who)&&this.opponent===who
    // The recording draws the fight. Until it has loaded, or with something
    // in the hands, the solved pose stands in.
    if(this.hero.fight&&!this.action.carry&&!this.action.throwing&&pose?.action!=='talk'){
      const input={pose,pace:this.heroPace,alert:alert||!pose&&this.guardUp>0&&this.player.speed<.4,downSeconds:this.encounters.heroDownTicks/60,
        leap:this.player.action==='jump'?{phase:this.player.phase,speed:this.player.speed}:this.player.coil>0?{phase:this.player.coil-1,speed:0}:undefined,moving:this.player.speed>.4}
      if(this.hero.fight(dt,input)){this.overlay.apply(dt,undefined,undefined,false);this.hero.fight(0,input);return}
    }
    this.overlay.apply(dt,pose,this.action.carry,alert)
  }
  leave(drive?:Motor){
    this.blood.reset()
    if(drive)this.fleet?.detach(drive)
    this.cancelActions()
  }
  /** A modal clears unfinished commands but keeps the player's vehicle and health. */
  cancelActions(){
    this.jacking=undefined;this.knocked=undefined;this.heroPace=0;this.passed=undefined;this.threat=undefined;this.command={};this.selected=undefined;this.life.aimedAt=undefined;this.life.cancelHail();this.encounters.cancel()
    this.action.cancel();this.overlay.reset();this.pull.reset()
  }
  state(drive?:Motor,doorMotion?:'boarding'|'exiting'){
    const f=this.focus(drive),h=this.encounters.hud,p=this.player,request=this.life.hailing
    const canHail=!drive&&!this.action.throwing&&!this.props.held&&this.life.canHail(p,this.physics)
    const g=this.life.pulling
    const takeover=g?{phase:g.phase,progress:g.progress,id:g.car.id}:null
    const canPull=!!this.fleet&&!g&&f.action==='take'&&!h.hostiles&&request?.kind==='car'&&!!this.life.pullRoute(p,this.physics)
    const fight=!g&&!drive&&!this.action.throwing&&!this.props.held&&
      (!!h.hostiles||!!h.dialogue||!!this.encounters.playerPose||!!this.encounters.nearest(p,this.people))
    const item=f.action==='pick'?this.action.nearest(p):this.props.held
    const motion=doorMotion==='exiting'?'落車中':doorMotion==='boarding'?'入座中':''
    return {doorMotion,custody:this.surrendered!==undefined,canPull:!motion&&canPull,takeover,action:motion?'none':f.action,prompt:motion||f.prompt,
      near:motion?null:f.near??null,object:item?.label??'',held:this.props.held?.id??null,
      items:this.props.items.length,thrown:this.thrown,pose:this.action.throwing?'throw':this.encounters.playerPose?.action??null,
      aiming:this.selected?.id??null,fight:!motion&&fight,canHail:!motion&&canHail,hail:request??null,depot:this.fleet?.depot?.seed??null,curb:this.fleet?.curb?.model.target.seed??null,...h}
  }
  diagnostics(drive?:Motor,doorMotion?:'boarding'|'exiting'){
    const state=this.state(drive,doorMotion),p=this.player
    const id=state.aiming??state.targetId??this.encounters.nearest(p,this.people)?.id
    const n=id===undefined?undefined:this.people.find(w=>w.id===id)
    const otherPose=n?this.encounters.npcPose(n.id):undefined
    const other=n?{id:n.id,x:n.x,y:n.y,z:n.z,gap:Math.hypot(p.x-n.x,p.z-n.z),
      pose:otherPose?.action??null,stage:otherPose?.stage??null,stagePhase:otherPose?.stagePhase??null,
      visible:!!this.life.residentModel(n.id)?.root.parent}:null
    const nearest=this.props.items.filter(i=>i.mesh.visible&&Math.hypot(p.x-i.position.x,p.z-i.position.z)<11)
    const escaped=this.life.formerDrivers.map(e=>({id:e.person.root.userData.id,x:e.x,y:e.y,z:e.z,
      distance:e.distance,visible:e.person.root.visible&&!!e.person.root.parent}))
    return {...state,other,escaped,impactFrame:this.encounters.impactFrame,offhand:this.encounters.playerPose?.offhand??false,stage:this.encounters.playerPose?.stage??null,
      props:nearest.map(i=>({id:i.id,state:i.state,p:i.position.toArray()}))}
  }
  dispose(){
    this.pedestrians.length=0;this.people=[];this.life.aimedAt=undefined
    this.life.encounters=undefined;this.life.cancelHail()
    this.sound?.dispose();this.blood.dispose();this.encounters.reset();this.overlay.reset();this.props.dispose()
  }
}
