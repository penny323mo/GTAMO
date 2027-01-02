import type {Chase} from '../ui/street-radar.ts'
import {berth,calmest,onward,standing} from './berth.ts'
import {insideVehicle} from './bodywork.ts'
import {AdditiveBlending,BoxGeometry,CylinderGeometry,DoubleSide,Group,Mesh,MeshBasicMaterial,MeshStandardMaterial,Vector3,type Camera,type Object3D} from 'three'
import type {Motor} from '../sim/motor.ts'
import type {Physics} from '../sim/physics.ts'
import {wrap,type Walker} from '../sim/walk.ts'
import {walkFloor,type Walk} from '../world/walks.ts'
import {clamp,type Point,type Position} from '../world/types.ts'
import {MissionView} from '../ui/mission.ts'
import {Snatch} from './snatch.ts'
import {Actor} from './actor.ts'
import {Getaway} from './getaway.ts'
import {Fares} from './fares.ts'
import {Lift} from './lift.ts'
import {Bullies} from './bullies.ts'
import {Outfitter,type Fitting} from './outfitter.ts'
import {Theft} from './theft.ts'
import {Robbery} from './robbery.ts'
import {Delivery,MealBox} from './delivery.ts'
import {BackSeat} from './back-seat.ts'
import type {DamageImpact} from './encounters.ts'
import {Mission,failures,plots,type Line} from './mission.ts'
import {Snacks} from './snacks.ts'
import {Respray} from './respray.ts'
import {Lap,chequers,stopwatch} from './lap.ts'
import type {Cart} from '../city/cart-goods.ts'
import {Police,type Offence,type Suspect,type World} from './police.ts'
import type {Ride} from './player-fleet.ts'
import type {Traffic} from './traffic.ts'
import type {StreetLife} from './street-life.ts'
import type {StreetPlay} from './street-play.ts'

/** What the story may ask of the game around it. */
export type Stagehand={
  player:Walker;physics:Physics;life:StreetLife;play:StreetPlay;scene:Object3D
  readonly drive:Motor|undefined
  /** The model of the car being driven. */
  readonly cabin:Ride['model']|undefined
  note(text:string):void
  /** Pavement, not carriageway. */
  paved(x:number,z:number):boolean
  travel(to:Walk):void
  /** Freeze the street behind the result, or let it run again. */
  hold(value:boolean):void
  earn(amount:number):void
  readonly cash:number
  /** Food carts on the squares round here. */
  readonly carts:readonly Cart[]
  /** Shop doors of the streets round here. */
  readonly doors:ReturnType<Fitting['doors']>
  /** Colours for the player's clothes. */
  wear:Fitting['wear']
  /** Whether there is ground here, not sea. */
  dry(x:number,z:number):boolean
}
/** A job's people are put out only once the player is about to see them. */
const sight=170
const memory='gtamo-story'
/** How many jobs are behind the player. */
const recall=()=>{try{return Math.max(0,Math.min(plots.length,Number(localStorage.getItem(memory))||0))}catch{return 0}}
const remember=(n:number)=>{try{localStorage.setItem(memory,String(n))}catch{/* Private browsing: this evening only. */}}

/** Puts the mission and the police on the street, and the player's deeds on
 * record. Nothing here moves the player except a retry they asked for. */
export class Story{
  readonly mission=new Mission()
  readonly police:Police
  readonly runner:Getaway
  readonly view=new MissionView()
  readonly fares:Fares
  readonly lift:Lift
  readonly robbery:Robbery
  readonly bullies:Bullies
  readonly theft:Theft
  readonly delivery:Delivery
  private readonly box=new MealBox()
  readonly snacks:Snacks
  readonly respray:Respray
  readonly outfitter:Outfitter
  readonly lap:Lap
  private switched=0
  private readonly seat=new BackSeat()
  private readonly game:Stagehand
  private friend?:Actor
  private taker?:Actor
  private readonly gang:Actor[]=[]
  private readonly props=new Group()
  private readonly beam:Mesh
  private readonly bag=new Group()
  private readonly stripe:Mesh
  private bagAt?:Position&{y:number}
  private car?:Ride
  private met=false
  private behind=0
  /** Seconds of peace before the telephone goes. */
  private ring=50
  private fell=false
  private wear=0
  private worn=0
  private staged=-1
  private settled=0
  constructor(game:Stagehand){
    this.game=game
    // Jobs already done are not offered again; the next one comes by telephone.
    this.behind=recall();if(this.behind&&this.behind<plots.length){this.rest=true;this.ring=25}
    const {physics,life}=game
    const street:World={
      get traffic(){return life.traffic},
      floor:(x,z)=>walkFloor(x,z)??0,
      open:(x,y,z)=>physics.isClear(x,y,z,.22),
      clear:(a,b)=>{
        const p={x:a.x,y:a.y+1.35,z:a.z},q={x:b.x,y:b.y+1.35,z:b.z}
        return physics.sight(p,q)>=Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z)-.6
      },
      damage:car=>life.damageTo(car.id),
      ram:(car,nx,nz)=>{const d=game.drive;if(d)life.strike(d,car,nx,nz)}
    }
    this.police=new Police(street);this.runner=new Getaway(street,true)
    const folk={room:this.room,paved:(x:number,z:number)=>game.paved(x,z),floor:street.floor,clear:street.clear,
      say:(l:readonly Line[])=>this.view.say(l),earn:(n:number)=>game.earn(n),note:(t:string)=>game.note(t),report:()=>this.police.want(1,this.me,6)}
    this.fares=new Fares(folk);this.lift=new Lift(folk);this.delivery=new Delivery(folk);this.robbery=new Robbery(folk);this.bullies=new Bullies(folk);this.theft=new Theft(folk,new Getaway(street,true,33_500_000_001))
    const fight=game.play.encounters
    this.snacks=new Snacks({room:this.room,floor:street.floor,cash:()=>game.cash,pay:n=>game.earn(-n),health:()=>fight.hud,feed:m=>fight.feed(m),
      away:id=>fight.npcPose(id)?.action==='down',note:t=>game.note(t)})
    const {police}=this
    this.respray=new Respray({cash:()=>game.cash,pay:n=>game.earn(-n),body:()=>game.cabin,police,note:t=>game.note(t),
      altered:m=>{game.life.taxis.delete(m)},curtain:shut=>{if(typeof document!=='undefined')document.documentElement.dataset.spray=shut?'yes':'no'}})
    this.lap=new Lap({earn:n=>game.earn(n),note:t=>game.note(t)})
    this.outfitter=new Outfitter({cash:()=>game.cash,pay:n=>game.earn(-n),doors:()=>game.doors,wear:d=>game.wear(d),police,note:t=>game.note(t),
      curtain:shut=>{if(typeof document!=='undefined')document.documentElement.dataset.fitting=shut?'yes':'no'}})
    game.play.trade=()=>this.police.seen?undefined:this.snacks.offer(this.me)??this.outfitter.offer(this.me)
    this.beam=new Mesh(new CylinderGeometry(1.6,1.6,9,28,1,true),
      new MeshBasicMaterial({color:0xffb24a,transparent:true,opacity:.2,blending:AdditiveBlending,depthWrite:false,side:DoubleSide}))
    this.beam.position.y=4.5
    const case_=new Mesh(new BoxGeometry(.4,.29,.09),new MeshStandardMaterial({color:0x6b4327,roughness:.55}))
    const handle=new Mesh(new BoxGeometry(.13,.05,.03),new MeshStandardMaterial({color:0x2b2018,roughness:.6}))
    case_.rotation.x=Math.PI/2;case_.position.y=.05;handle.position.set(0,.05,-.17);case_.castShadow=true
    this.bag.add(case_,handle);this.bag.visible=false
    this.props.add(this.beam,this.bag,this.stripe=chequers());game.scene.add(this.props)
    game.play.onBlow=hit=>this.blow(hit)
    game.play.speak=id=>{
      if(id!==this.friend?.id||this.mission.stage.goal!=='meet')return false
      this.met=true;return true
    }
    life.onOffence=kind=>this.offend(kind)
  }
  private get me():Suspect{
    const a=this.game.drive??this.game.player
    return {x:a.x,y:a.y,z:a.z,yaw:a.yaw,speed:a.speed,driving:!!this.game.drive,ride:this.game.drive,limping:!!this.game.drive?.limping}
  }
  private offend(kind:Offence){
    // Scraped paint is part of a race; people knocked down are not.
    if(kind==='crash'&&this.lap.active)return
    this.police.report(kind,this.me)
    if(this.mission.status==='running')this.mission.crimes++
  }
  private blow(hit:DamageImpact){
    if(hit.toHero){
      if(this.mission.status==='running')this.mission.blows++
      if(hit.down)this.fell=true
      return
    }
    // Stopping a thief is nobody's reason to ring the police.
    if(this.robbery.struck(hit.id)||this.bullies.struck(hit.id,!!hit.down)||this.theft.struck(hit.id))return
    const foe=this.gang.find(g=>g.id===hit.id),officer=this.police.officers.find(o=>o.who.id===hit.id)
    if(foe){
      if(foe===this.snatch.who){this.snatch.release();this.view.say([['阿澄','多謝！小心呀！']])}
      for(const g of this.gang)if(!g.beaten&&g!==this.snatch.who)g.errand='hunt'
      if(hit.down){foe.beaten=true;foe.errand='leave';if(this.mission.stage.id==='boss')this.drop(foe)}
    }else if(officer){
      if(hit.down)officer.who.beaten=true
      this.police.shaken()
      this.offend('officer')
    }else{
      // The first blow at each stranger is somebody's phone call.
      if(!this.struck.has(hit.id)){this.struck.add(hit.id);if(this.struck.size>200)this.struck.clear();this.police.report('blow',this.me)}
      if(hit.down)this.offend('assault')
    }
  }
  private hands=0
  /** Both his hands on her arm, for as long as he has hold of her. */
  private grab(dt:number){
    const {who,friend,held}=this.snatch,{life}=this.game
    if(!held||!who||!friend){if(this.hands){this.hands=0;life.reach=undefined}return}
    this.hands=Math.min(1,this.hands+dt*3)
    const d=Math.hypot(who.x-friend.x,who.z-friend.z)||1,x=(who.x-friend.x)/d,z=(who.z-friend.z)/d,s=Math.sin(friend.yaw)*.05,c=Math.cos(friend.yaw)*.05
    const at=life.reach?.id===who.id?life.reach:life.reach={id:who.id,weight:0,left:new Vector3(),right:new Vector3()}
    at.weight=this.hands;at.left.set(friend.x+x*.2+s,friend.y+1.2,friend.z+z*.2+c);at.right.set(friend.x+x*.2-s,friend.y+1.02,friend.z+z*.2-c)
  }
  private readonly struck=new Set<number>()
  /** One of the last three takes 阿澄 away while the others hold the player up. */
  private readonly snatch=new Snatch()
  /** The parcel flies out of the last man's hands, away from the blow. */
  private drop(foe:Actor){
    const p=this.game.player,yaw=Math.atan2(foe.x-p.x,foe.z-p.z)
    for(const [turn,far] of [[0,2.6],[.8,2.6],[-.8,2.6],[1.6,2.4],[-1.6,2.4],[0,.9]]){
      const x=foe.x+Math.sin(yaw+turn)*far,z=foe.z+Math.cos(yaw+turn)*far
      if(this.room(x,foe.y,z)&&this.room((x+foe.x)/2,foe.y,(z+foe.z)/2)){this.bagAt={x,y:foe.y,z};return}
    }
    this.bagAt={x:foe.x,y:foe.y,z:foe.z}
  }
  /** Place people and things for the current stage, once each. */
  private set(){
    const {mission,game}=this,sim=game.life.traffic
    if(!sim||this.staged===mission.index)return
    const goal=mission.stage.goal,{plot}=mission,{host,spare}=plot,{me}=this
    this.runner.course=plot.course
    if(plot.hosted.includes(mission.stage.id)){
      if(mission.status==='offered'&&Math.hypot(host.x-me.x,host.z-me.z)>sight)return
      if(!this.friend){
        this.friend=new Actor(32_000_000_001,3,host,this.room)
        sim.actors.push(this.friend)
      }
      // Whoever drove here has a car already.
      if(mission.index<2&&!(this.behind&&(me.driving||this.car&&Math.hypot(this.car.motor.x-me.x,this.car.motor.z-me.z)<60)))this.provide(spare.meet)
      if(mission.stage.id==='ticket')this.met=false
    }
    if(mission.stage.id==='back'||mission.stage.id==='guard'){
      if(!this.gang.some(g=>g.id>=32_000_000_030)){
        for(const g of this.gang)sim.take(g)
        this.gang.length=0
        for(const [i,r] of (plot.mates??[]).entries()){
          const who=new Actor(32_000_000_030+i,r.variant,r,this.room)
          who.figure=r.figure;this.gang.push(who);sim.actors.push(who)
        }
      }
    }else if((goal==='reach'||mission.stage.id==='brawl')&&!this.gang.length){
      if(goal==='reach'&&Math.hypot(plot.rivals[0]!.x-me.x,plot.rivals[0]!.z-me.z)>sight)return
      for(const [i,r] of plot.rivals.entries()){
        const who=new Actor(32_000_000_010+i,r.variant,r,this.room)
        who.figure=r.figure
        this.gang.push(who);sim.actors.push(who)
      }
      if(plot.prize)this.stow(plot.prize)
    }
    if(goal==='deliver'||goal==='bring'){
      const {taker}=plot
      if(Math.hypot(taker.x-me.x,taker.z-me.z)>sight)return
      if(!this.taker){
        this.taker=new Actor(32_000_000_002,taker.variant,{...taker,y:walkFloor(taker.x,taker.z)??0},this.room)
        this.taker.figure=taker.figure;this.taker.manner='wait_a';sim.actors.push(this.taker)
      }
    }
    if(goal==='swap'&&!this.standby(sim))return
    // Nowhere to pull out from yet: try again on the next frame.
    // The ringleader pulls out as the player gets in, or loses patience.
    if(goal==='stop'&&(!this.game.drive&&this.waited<14||!this.runner.start(this.me)))return
    this.staged=mission.index
  }
  /** The car the job is about, standing where its keepers left it. */
  private stow(at:Position&{yaw:number}){
    const {life,physics,play}=this.game,y=walkFloor(at.x,at.z)??0
    if(!this.loot){
      const like=life.traffic?.cars.filter(c=>c.kind==='car'&&!life.forHire(c)).sort((a,b)=>Math.hypot(a.x-at.x,a.z-at.z)-Math.hypot(b.x-at.x,b.z-at.z))[0]
      this.loot=life.provide('car',{...at,y},physics,like);play.fleet?.parkTransferred(this.loot)
    }
    if(!this.loot.motor.seated)this.park(this.loot.motor,{...at,y})
  }
  /** Another car waits a street corner away, wherever the escape has ended. */
  private other?:Ride
  private standby(sim:Traffic){
    const me=this.me
    let ride=[this.car,this.loot].find(r=>r&&r.motor!==this.hot&&!r.motor.seated)
    if(ride&&Math.hypot(ride.motor.x-me.x,ride.motor.z-me.z)<110&&ride.motor.damage<.6){this.other=ride;return true}
    const list=[...sim.corners(me,28,140)].map(p=>{const d=Math.hypot(p.x-me.x,p.z-me.z);return {p,score:Math.abs(d-55)+(this.police.inSight(p,me)?60:0)}}).sort((a,b)=>a.score-b.score)
    const at=list[0]?.p
    if(!at)return false
    const spot=this.onStreet({...at,yaw:0,y:walkFloor(at.x,at.z)??me.y},ride?.motor)
    // The ringleader's car may be gone by now: then it is somebody else's.
    if(!ride){ride=this.game.life.provide('car',spot,this.game.physics);this.game.play.fleet?.parkTransferred(ride);if(this.loot)this.car=ride;else this.loot=ride}
    this.park(ride.motor,spot);this.other=ride
    return true
  }
  /** Whoever a car has run over is no longer among the actors. For the gang
   * that settles it; a friend is needed again, back at the kerb. */
  private missing(){
    const sim=this.game.life.traffic
    if(!sim)return
    for(const g of this.gang)if(!g.beaten&&!sim.actors.includes(g)){
      g.beaten=true
      if(this.mission.stage.id==='boss')this.drop(g)
    }
    for(const o of this.police.officers)if(!sim.actors.includes(o.who))o.who.beaten=true
    if(this.taker&&!sim.actors.includes(this.taker)){this.taker=undefined;if(this.mission.stage.goal===this.mission.stages.at(-1)?.goal)this.staged=-1}
    if(this.friend&&!sim.actors.includes(this.friend)){this.friend=undefined;if(this.mission.plot.hosted.includes(this.mission.stage.id))this.staged=-1}
  }
  private readonly room=(x:number,y:number,z:number)=>this.game.physics.isClear(x,y,z,.24)
  /** The ringleader's own car, left standing with the keys in it. By then the
   * courier's is often a wreck, and there are police to outrun. */
  private loot?:Ride
  private leave(at:Position&{yaw:number;y:number}){
    const {life,play,physics}=this.game
    if(this.loot?.motor.seated)return
    if(!this.loot){
      const like=this.runner.car
      if(!like)return
      this.runner.clear();this.loot=life.provide('car',at,physics,like);play.fleet?.parkTransferred(this.loot)
    }else this.runner.clear()
    this.park(this.loot.motor,this.berth(at,this.loot.motor));this.loot.motor.damage=.2
  }
  private readonly land=(x:number,y:number,z:number)=>this.room(x,y,z)&&this.game.dry(x,z)
  private berth(at:Position&{yaw:number;y:number},own?:Ride['motor']){
    return berth(at,this.land,[...this.game.life.vehicles()].filter(v=>v!==own&&v!==this.runner.car&&Math.hypot(v.x-at.x,v.z-at.z)<26))
  }
  /** On a retry the car waits in the nearest lane, not where it slid to a stop
   * among the posts on a pavement. */
  private onStreet(a:Position&{yaw:number;y:number},own?:Ride['motor']){
    const cars=[...this.game.life.vehicles()].filter(v=>v!==own&&Math.hypot(v.x-a.x,v.z-a.z)<50)
    return onward(this.game.life.traffic?.curbside(a,30)??[],this.land,cars)??this.berth(a,own)
  }
  /** The borrowed car. A retry brings the same one back, repaired. */
  private provide(at:Position&{yaw:number}){
    if(!this.car){this.car=this.game.life.provide('car',at,this.game.physics);this.game.play.fleet?.parkTransferred(this.car);return}
    if(!this.car.motor.seated)this.park(this.car.motor,at)
  }
  /** The job's car is at the bottom of the harbour: the next one waits in a street nearby. */
  private sunk?:Ride
  lose(m:Ride['motor']){this.sunk=[this.loot,this.car].find(r=>r?.motor===m)}
  private salvage(){
    const r=this.sunk,me=this.me;if(!r)return
    if(r.motor.seated||r.model.root.visible){this.sunk=undefined;return}
    if(me.y<-.5)return
    const near=[...this.game.life.traffic?.corners(me,20,160)??[]].sort((a,b)=>Math.hypot(a.x-me.x,a.z-me.z)-Math.hypot(b.x-me.x,b.z-me.z))[0]
    if(!near)return
    this.park(r.motor,this.onStreet({...near,yaw:0,y:walkFloor(near.x,near.z)??0},r.motor));this.sunk=undefined
  }
  private park(m:Ride['motor'],at:Position&{yaw:number;y?:number}){
    const r=[this.car,this.loot].find(r=>r?.motor===m)
    if(r&&!r.model.root.visible){r.model.root.visible=true;m.y=at.y??walkFloor(at.x,at.z)??0}
    Object.assign(m,{x:at.x,z:at.z,yaw:at.yaw,speed:0,steer:0,damage:0,limping:false,impact:0,door:0});m.ride=undefined
  }
  step(dt:number,view:number){
    const {game,mission,police}=this,me=this.me
    this.missing();this.salvage()
    this.waited=this.mission.stage.goal==='stop'&&!this.runner.car?this.waited+dt:0
    this.set()
    this.settled+=dt
    const goal=mission.stage.goal
    this.lull=Math.max(0,this.lull-dt)
    // Nobody steps out in front of a car that is still moving.
    if(this.waiting&&(!me.driving||Math.abs(me.speed)<1.5))this.boss()
    if(goal==='fight'&&!this.lull){
      if(mission.stage.id==='guard'&&this.friend&&this.gang.some(g=>!g.beaten&&Math.hypot(g.x-me.x,g.z-me.z)<(me.driving?14:22))&&
        this.snatch.begin(this.gang,this.friend,me,this.room))this.view.say([['阿澄','阿朗！佢拉住我呀！']])
      for(const g of this.gang)if(!g.beaten&&g!==this.snatch.who&&Math.hypot(g.x-me.x,g.z-me.z)<(me.driving?9:22))g.errand='hunt'
      this.pressOn(this.gang)
    }
    if(goal==='stop')this.runner.step(dt,me)
    if(game.drive)game.play.mend(dt)
    const ride=goal==='meet'||goal==='fight'||goal==='pickup'||this.rest?undefined:this.loot??this.car
    game.play.errand=mission.status==='running'?ride?.motor:undefined
    // The police stay out of a fight and of running a robber down: one pursuit at a time.
    police.ceiling=this.theft.active||!this.rest&&mission.stage.id==='guard'?0:!this.rest&&goal==='lose'?2:this.rest||mission.status==='offered'||mission.index>=mission.stages.findIndex(s=>s.goal==='lose')?3:goal==='fight'||goal==='stop'?0:1
    police.step(dt,me,view)
    if(police.busted&&!this.ended&&this.taken(dt,me))return
    if(game.play.encounters.fatal&&!this.ended){if((this.broken+=dt)>1.7)this.killed();return}
    // Officers grab first. They only trade blows with someone who hit them.
    if(game.drive){
      const d=game.drive.damage
      if(d>this.worn&&mission.status==='running')this.wear+=d-this.worn
      this.worn=d;mission.damage=Math.min(1,this.wear)
    }else this.worn=0
    const bagNear=!!this.bagAt&&!me.driving&&Math.hypot(this.bagAt.x-me.x,this.bagAt.z-me.z)<(insideVehicle(this.bagAt,this.game.life.vehicles(),.3)?2.9:2.2)
    if(mission.stage.id==='meet')this.snatch.lost=0
    const taken=mission.status==='running'&&this.snatch.step()
    this.grab(dt)
    const done=mission.step(dt,{...me,taken,met:this.met,rivals:this.gang.filter(g=>!g.beaten).length+(this.waiting?1:0),bag:bagNear,
      stars:police.stars,busted:police.busted,beaten:this.fell,
      stopped:this.runner.stopped,lost:this.runner.lost,swapped:!!game.drive&&game.drive!==this.hot,
      prize:!!game.drive&&game.drive===this.loot?.motor,wrecked:!!mission.plot.prize&&!!this.loot&&(this.loot.motor.damage>.7||!this.loot.model.root.visible)})
    if(done){
      // Words meant for the stage just finished would come too late.
      this.view.hush()
      if(done.lines)this.view.say(done.lines)
      if(done.goal==='stop')this.halted()
      if(done.goal==='lose')this.hot=game.drive
      if((done.goal==='deliver'||done.goal==='bring')&&this.taker)this.taker.post.yaw=Math.atan2(me.x-this.taker.x,me.z-this.taker.z)
      if(done.id==='boss'&&this.arena&&this.runner.car){const c=this.runner.car;this.leave({x:c.x,y:c.y,z:c.z,yaw:c.yaw})}
      if(done.goal==='pickup'){this.bagAt=undefined;police.ceiling=3;/* Time to reach the car and pull away. */police.want(2,me,6)}
      if(done.goal==='take')police.want(2,me,6)
      if(done.goal==='meet'&&this.friend){this.friend.post.yaw=-.4;this.chatting=true}
    }
    if(mission.status==='passed'&&!this.view.speaking||mission.status==='failed')this.finish()
    else if(police.busted)this.caught()
    this.fell=false
    const idle=this.free&&!police.stars&&!this.lap.active&&this.fares.phase==='idle'&&this.delivery.phase==='idle'&&this.lift.phase==='idle'
    this.calm=Math.max(0,this.calm-dt);const open=idle&&!this.calm
    this.robbery.step(dt,game.life.traffic,me,open&&!this.bullies.active&&!this.theft.active)
    this.bullies.step(dt,game.life.traffic,me,open&&!this.robbery.active&&!this.theft.active)
    this.theft.step(dt,game.life.traffic,me,open&&!this.robbery.active&&!this.bullies.active)
    if(this.bullies.phase==='fight')this.pressOn(this.bullies.men)
    this.lap.step(dt,game.drive,police.busted)
    const cab=game.drive&&!this.lap.active&&!this.robbery.active&&!this.bullies.active&&!this.theft.active&&this.free&&game.life.taxis.has(game.drive)?game.drive:undefined
    if(this.free||this.fares.phase!=='idle')this.fares.step(dt,game.life.traffic,cab,me,police.stars)
    const lent=game.drive&&game.drive.kind!=='bike'&&!game.life.taxis.has(game.drive)&&(idle||this.lift.phase!=='idle')&&!this.robbery.active&&!this.bullies.active&&!this.theft.active?game.drive:undefined
    if(this.free||this.lift.phase!=='idle')this.lift.step(dt,game.life.traffic,lent,me,police.stars)
    this.respray.step(dt,game.drive);this.outfitter.step(dt)
    if(police.switched!==this.switched){this.switched=police.switched;game.note('換咗車，警察暫時認唔出。')}
    const bike=game.drive?.kind==='bike'&&!this.lap.active&&!this.robbery.active&&!this.bullies.active&&!this.theft.active&&this.free?game.drive:undefined
    if(this.free||this.delivery.phase!=='idle')this.delivery.step(dt,game.life.traffic,bike,me,police.stars)
    this.phone(dt,idle&&!this.robbery.active&&!this.bullies.active&&!this.theft.active)
    this.beckon()
    this.snacks.step(dt,game.life.traffic,game.carts,me)
    this.tidy(me)
  }
  /** Seconds without robberies and the like, for somebody on the way to the work they picked. */
  private calm=0
  /** What the player has picked on the telephone. */
  ask(what:'story'|'food'|'taxi'){this.calm=150;if(what==='story')this.ring=0;else if(what==='food')this.delivery.soon();else this.fares.soon()}
  /** The job of the story that comes next, or the one under way. */
  get cash(){return this.game.cash}
  pay(amount:number){this.game.earn(-amount)}
  get chapter(){
    if(!this.rest&&this.mission.status!=='passed')return {title:this.mission.plot.title,open:true,...(this.chart?{to:{x:this.chart[0],z:this.chart[1]}}:{})}
    const next=plots[this.behind];return next&&{title:next.title,open:false}
  }
  /** What the player is busy with besides the story. */
  get busy(){
    return this.lap.active?this.lap.task:this.fares.task||this.lift.task||this.delivery.task||this.robbery.task||this.bullies.task||this.theft.task||
      (!this.free?this.mission.plot.title:'')
  }
  /** Back on the nearest lane with room to drive off, for somebody wedged between walls. */
  rescue(motor:Motor){
    const {life}=this.game,cars=[...life.vehicles()].filter(v=>v!==motor&&Math.hypot(v.x-motor.x,v.z-motor.z)<100)
    const at=onward((life.traffic?.curbside(motor,70)??[]).filter(p=>p.away>1).sort((a,b)=>a.away-b.away),this.land,cars)
    if(!at)return false
    const {damage,limping}=motor
    this.park(motor,at);motor.damage=damage;motor.limping=limping;return true
  }
  private valet?:Ride
  /** A car brought round on request: at a kerb close by, where nobody sees it arrive. */
  bring():Position|undefined{
    const {life,physics,play}=this.game,me=this.me,sim=life.traffic
    if(!sim||me.driving||this.valet?.motor.seated)return
    const cars=[...life.vehicles()].filter(v=>v!==this.valet?.motor&&Math.hypot(v.x-me.x,v.z-me.z)<100)
    const list=sim.curbside(me,90).filter(p=>p.away>9).sort((a,b)=>a.away+(sim.inSight?.(a.x,a.z)?45:0)-b.away-(sim.inSight?.(b.x,b.z)?45:0))
    const at=onward(list,this.land,cars)
    if(!at)return
    if(!this.valet){this.valet=life.provide('car',at,physics);play.fleet?.parkTransferred(this.valet)}
    this.park(this.valet.motor,at);this.valet.motor.damage=0
    return at
  }
  /** The next job. It waits until the street is quiet, and for as long as the player likes. */
  private phone(dt:number,quiet:boolean){
    const next=plots[this.behind]
    if(!this.rest||!next||!quiet||this.ended||this.view.speaking||(this.ring-=dt)>0)return
    if(this.friend){this.game.life.traffic?.take(this.friend);this.friend=undefined}
    this.mission.take(next);this.rest=false;this.staged=-1;this.met=false;this.arena=undefined;this.wear=0
    if(next.call)this.view.say(next.call)
    this.game.note('新任務：'+next.title)
  }
  private raised=0
  /** An arm up at the kerb, so that the driver sees who it is. */
  private beckon(){
    const {life}=this.game,who=this.fares.phase==='waiting'?this.fares.caller:this.lift.phase==='waiting'?this.lift.caller:this.delivery.who
    if(life.reach?.id===this.raised&&life.reach?.id!==who?.id)life.reach=undefined
    if(!who||life.reach&&life.reach.id!==who.id)return
    this.raised=who.id
    const at=life.reach??={id:who.id,weight:0,left:new Vector3(),right:new Vector3()}
    const s=Math.sin(who.yaw),c=Math.cos(who.yaw),sway=Math.sin(this.settled*5)*.11
    at.weight=Math.min(1,at.weight+.05)
    at.right.set(who.x-c*(.27+sway)+s*.16,who.y+1.86,who.z+s*(.27+sway)+c*.16)
    at.left.set(who.x+c*.24+s*.06,who.y+.82,who.z-s*.24+c*.06)
  }
  /** Where the getaway car came to rest. A retry of what follows starts here. */
  private arena?:Position&{yaw:number;y:number}
  private chatting=false
  /** Two people face to face, for as long as they have something to say and
   * the player stays to listen. */
  get talk(){
    const {friend}=this,{player,drive}=this.game
    if(this.chatting&&(!this.view.speaking||!friend||drive||this.mission.status!=='running'||Math.hypot(friend.x-player.x,friend.z-player.z)>4.5))this.chatting=false
    if(friend)friend.talking=this.chatting&&this.view.speaker!=='阿朗'
    return this.chatting&&friend?{who:friend,hero:this.view.speaker==='阿朗',turn:this.view.turn}:undefined
  }
  leaveTalk(){this.chatting=false}
  private waiting=false
  private lull=0
  private halted(){
    const c=this.runner.car
    if(c)this.arena={x:c.x,z:c.z,yaw:c.yaw,y:walkFloor(c.x,c.z)??c.y}
    this.waiting=!!c
  }
  /** The ringleader climbs out of the stopped car and stands his ground, clear
   * of the bodywork and on the side away from the player's car. */
  private boss(){
    const c=this.arena,sim=this.game.life.traffic
    if(!c||!sim)return
    this.waiting=false
    const s=Math.sin(c.yaw),k=Math.cos(c.yaw),y=c.y,drive=this.game.drive
    const spots=[[2.5,.4],[-2.5,.4],[2.5,-2],[-2.5,-2],[0,4],[0,-4],[1.6,.2],[-1.6,.2]].map(([g,f])=>({x:c.x+k*g+s*f,z:c.z-s*g+k*f}))
    if(drive)spots.splice(0,2,...spots.slice(0,2).sort((a,b)=>Math.hypot(b.x-drive.x,b.z-drive.z)-Math.hypot(a.x-drive.x,a.z-drive.z)))
    const at=spots.find(p=>this.room(p.x,y,p.z))??spots[0]
    for(const g of this.gang)sim.take(g)
    this.gang.length=0
    const who=new Actor(32_000_000_020,0,{...at,yaw:c.yaw,y},this.room)
    who.errand='hunt';who.tough=true;who.figure='suit';this.gang.push(who);sim.actors.push(who)
  }
  private pressOn(list:readonly Actor[]){
    const {player,play}=this.game
    if(this.game.drive)return
    const reach=(g:Actor)=>{const a={x:player.x,y:player.y+1.55,z:player.z},b={x:g.x,y:g.y+1.55,z:g.z};return this.game.physics.sight(a,b)>=Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)-.01}
    const range=(g:Actor)=>Math.hypot(g.x-player.x,g.z-player.z)
    const near=list.filter(g=>!g.beaten&&g.errand==='hunt').sort((a,b)=>range(a)-range(b)),first=near[0]
    if(!first)return
    const base=Math.atan2(first.x-player.x,first.z-player.z)
    // Two at a time trade blows. The third circles until there is room.
    for(const [i,g] of near.entries()){
      const side=Math.sign(Math.sin(Math.atan2(g.x-player.x,g.z-player.z)-base))||(i%2?1:-1)
      g.near=i?1.75+.6*(i-1):1.25;g.flank=i?base+side*(1.05+.5*(i-1)):undefined
      // Something tall between them: come round it instead of standing there.
      if(range(g)<2.6&&!reach(g)){g.flank=Math.atan2(g.x-player.x,g.z-player.z)+(i%2?-1.2:1.2);continue}
      if(i<2&&range(g)<2.6)play.encounters.provoke(player,g)
    }
  }
  private tidy(me:Suspect){
    const sim=this.game.life.traffic
    if(!sim)return
    for(const g of [...this.gang])if(g.beaten&&Math.hypot(g.x-me.x,g.z-me.z)>60){sim.take(g);this.gang.splice(this.gang.indexOf(g),1)}
    if(this.taker&&this.mission.status!=='running'&&Math.hypot(this.taker.x-me.x,this.taker.z-me.z)>60){sim.take(this.taker);this.taker=undefined}
    const old=this.runner.car
    if(old&&this.mission.stage.goal!=='stop'&&Math.hypot(old.x-me.x,old.z-me.z)>75)this.runner.clear()
    if(this.friend&&!this.mission.plot.hosted.includes(this.mission.stage.id)&&this.mission.index>2&&Math.hypot(this.friend.x-me.x,this.friend.z-me.z)>80){sim.take(this.friend);this.friend=undefined}
  }
  private ended=false
  private finish(){
    if(this.ended)return
    this.ended=true
    const o=this.mission.outcome
    this.game.hold(true);this.view.hush()
    if(o.passed){
      this.game.earn(o.pay)
      this.behind=Math.max(this.behind,plots.indexOf(this.mission.plot)+1);remember(this.behind);this.ring=50
      this.view.end({title:'任務完成',text:this.mission.plot.won,outcome:o,choices:[{label:'繼續遊玩',run:()=>{this.rest=true;this.game.hold(false)}},{label:'重玩任務',run:()=>this.restart()}]})
      return
    }
    const [title,why]=this.mission.plot.ends?.[o.failure!]??failures[o.failure!]
    this.view.end({title,text:why,outcome:o,choices:[{label:'由檢查點再試',run:()=>this.retry()},{label:'由頭再嚟',run:()=>this.restart()}]})
  }
  /** The car they got away in, which every patrol now knows. */
  private hot?:Motor
  private arrested=0
  /** Given up: out of the car, hands in the air, officers around. Then the result. */
  private taken(dt:number,me:Suspect){
    const {play}=this.game
    if(play.surrendered===undefined){play.cancelActions();play.surrendered=0;this.police.custody=true;this.arrested=0;this.view.hush()}
    this.arrested+=dt
    const {life,player,drive}=this.game
    // The nearest officer steps up behind and puts the handcuffs on.
    let who=this.police.officers.find(o=>o.who.id===life.reach?.id)?.who
    if(!who&&!drive&&play.surrendered>.9){
      const gap=(o:Position)=>Math.hypot(o.x-me.x,o.z-me.z)
      who=this.police.officers.filter(o=>!o.who.beaten&&gap(o.who)<4).sort((a,b)=>gap(a.who)-gap(b.who))[0]?.who
      if(who){life.reach={id:who.id,weight:0,left:new Vector3(),right:new Vector3()};who.near=.56;who.flank=Math.atan2(who.x-me.x,who.z-me.z)}
    }
    if(!who)return this.arrested<5
    const off=wrap(who.flank!+Math.PI-player.yaw)
    player.yaw+=clamp(off,-3.4*dt,3.4*dt)
    if(Math.hypot(who.x-me.x,who.z-me.z)<.8&&Math.abs(off)<.2)play.cuffed+=dt
    return play.cuffed<2.2&&this.arrested<8
  }
  private broken=0
  /** A fall nobody gets up from. */
  private killed(){
    this.broken=0;this.ended=true;this.game.play.encounters.fatal=false
    this.game.hold(true);this.view.hush()
    this.view.end({title:'跌死咗',text:'由太高跌落嚟。醫藥費 MOP 200。',choices:[{label:'再嚟過',run:()=>{this.game.earn(-200);this.retry()}}]})
  }
  /** Arrested on one's own account, outside the job. */
  private caught(){
    if(this.ended)return
    this.ended=true;this.game.hold(true);this.view.hush()
    this.view.end({title:'被捕',text:'罰款 MOP 100，即時放人。',choices:[{label:'繼續',run:()=>{this.game.earn(-100);this.retry()}}]})
  }
  private rest=false
  private waited=0
  private sweep(){
    const sim=this.game.life.traffic
    this.police.clear()
    this.runner.clear()
    this.lap.stop();this.fares.clear(sim);this.lift.clear(sim);this.delivery.clear(sim);this.robbery.clear(sim);this.bullies.clear(sim);this.theft.clear(sim)
    this.snatch.reset()
    if(sim)for(const g of this.gang)sim.take(g)
    if(sim&&this.taker){sim.take(this.taker);this.taker=undefined}
    this.gang.length=0;this.bagAt=undefined;this.met=this.fell=false;this.waiting=false;this.staged=-1;this.ended=false;this.worn=0;this.hot=this.other=undefined
    this.game.play.surrendered=this.game.life.reach=undefined;this.game.play.cuffed=0
    this.game.play.encounters.reset()
  }
  retry(){
    const {mercy}=this.police
    // The parcel lay beside the last man down: that fight is part of the stage.
    // So does the car the last man was driving, which has to be caught again.
    // A failed escape begins again where the parcel was picked up.
    const chased=!this.rest&&this.mission.stage.goal==='lose'&&this.loot?this.arena:undefined
    const arena=!this.rest&&(this.mission.stage.id==='boss'||this.mission.stage.id==='bag')?this.arena:undefined
    if(this.mission.stage.goal==='pickup')this.mission.index--
    if(this.mission.stage.id==='boss'&&!arena)this.mission.index--
    this.sweep()
    // The pursuit starts again with the parcel already in hand.
    const m=this.mission,wanted=m.stage.goal==='lose'
    if(!this.rest)m.retry()
    const {from}=m.stage,{getaway,spare,late,again}=m.plot
    this.game.hold(false)
    // Beside the driver's door, with time to get in and pull away.
    this.lull=m.stage.goal==='fight'?2.5:0
    if(arena){this.face(arena);return}
    if(chased){
      this.face(this.quiet(chased));this.waiting=false
      this.police.mercy=Math.min(2,mercy+1);this.police.ceiling=3
      this.police.want(2,{...chased,speed:0,driving:false},9)
      return
    }
    this.go(wanted||m.stage.goal==='stop'?getaway:from)
    this.police.mercy=wanted?Math.min(2,this.police.mercy+1):0
    this.police.ceiling=3
    if(wanted)this.police.want(2,{...getaway,y:0,speed:0,driving:false},9)
    if(m.plot.prize&&!this.rest&&m.index>=m.stages.findIndex(s=>s.id==='brawl'))this.stow(m.plot.prize)
    if(!this.rest&&m.index>1)this.provide(late.includes(m.stage.id)?spare.late:again.includes(m.stage.id)?spare.meet:spare.fight)
  }
  /** An escape cannot begin in the queue that ended the last one: from a
   * street close by with less on it, if this one is full. */
  private quiet(a:Position&{yaw:number;y:number}){
    const all=[...this.game.life.vehicles()].filter(v=>v!==this.loot?.motor&&v!==this.car?.motor)
    const list=calmest(a,this.game.life.traffic?.corners(a,45,190)??[],all)
    return list?{...list,yaw:a.yaw,y:walkFloor(list.x,list.z)??a.y}:a
  }
  /** Straight back to the ringleader, a few steps from him, car at hand. */
  private face(a:Position&{yaw:number;y:number}){
    const s=Math.sin(a.yaw),k=Math.cos(a.yaw)
    this.police.mercy=0;this.waiting=true
    const near=[...this.game.life.vehicles()].filter(v=>Math.hypot(v.x-a.x,v.z-a.z)<20)
    const at=[[-6,0],[6,0],[0,-9],[0,9],[-4,-5],[4,-5]].map(([g,f])=>({x:a.x+k*g+s*f,z:a.z-s*g+k*f})).find(p=>standing(p.x,a.y,p.z,this.land,near))??{x:a.x-s*9,z:a.z-k*9}
    this.go({...at,yaw:Math.atan2(a.x-at.x,a.z-at.z)})
    // Only once the player is out of it can the car be put back.
    if(this.loot&&!this.loot.motor.seated)this.park(this.loot.motor,this.onStreet(a,this.loot.motor));else this.provide(this.onStreet(a))
    // The other car, wedged where the last try ended, would be the nearer one.
    const spare=this.loot&&this.car?.motor
    if(spare&&!spare.seated&&Math.hypot(spare.x-a.x,spare.z-a.z)<45)this.park(spare,this.onStreet(a,spare))
  }
  restart(){
    this.arena=undefined
    this.police.mercy=0;this.rest=false;this.mission.restart();this.wear=0
    if(this.friend){this.game.life.traffic?.take(this.friend);this.friend=undefined}
    this.sweep();this.game.hold(false);this.go(this.mission.stage.from)
  }
  private go(at:Position&{yaw:number}){
    this.game.travel({id:'checkpoint',region:'酒店區',zh:'檢查點',pt:'Ponto de retorno',point:[at.x,at.z],yaw:at.yaw,pitch:-.05})
  }
  /** What can be had for the car where it stands: new paint, or a lap against the clock. */
  pitOffer(){const {drive}=this.game,o=this.respray.offer(drive);if(o)return o;const l=this.free?this.lap.offer(drive,this.police.stars):undefined;return l&&{...l,act:'開賽'}}
  pitStart(v:Motor){return this.respray.start(v)||this.free&&this.lap.start(v,this.police.stars)}
  /** No job in hand: the town is one's own. */
  private get free(){return this.rest||this.mission.status==='offered'||this.mission.status==='passed'}
  /** Where the current task leads, for the marker and the small map. */
  get target():(Position&{y:number})|undefined{
    const gate=this.lap.target
    if(gate)return {x:gate.x,y:(walkFloor(gate.x,gate.z)??0)+4.2,z:gate.z}
    const fare=this.fares.target??this.lift.target??this.delivery.target??this.robbery.target??this.bullies.target??this.theft.target
    if(fare)return {x:fare.x,y:(walkFloor(fare.x,fare.z)??0)+2.3,z:fare.z}
    if(this.rest||this.mission.status==='passed')return
    const s=this.mission.stage
    if(s.goal==='ride')return this.car&&{x:this.car.motor.x,y:this.car.motor.y+1.9,z:this.car.motor.z}
    if((s.goal==='take'||s.goal==='bring')&&this.loot&&this.game.drive!==this.loot.motor){const m=this.loot.motor;return {x:m.x,y:m.y+1.9,z:m.z}}
    if(s.goal==='swap')return this.other&&{x:this.other.motor.x,y:this.other.motor.y+1.9,z:this.other.motor.z}
    if(s.goal==='stop'){
      const c=this.runner.car??(this.game.drive?undefined:this.car?.motor)
      return c&&{x:c.x,y:c.y+2.3,z:c.z}
    }
    if(s.goal==='pickup')return this.bagAt&&{...this.bagAt,y:this.bagAt.y+.7}
    if(s.goal==='meet'&&this.friend)return {x:this.friend.x,y:this.friend.y+2.15,z:this.friend.z}
    if(s.goal==='fight'){
      const foe=this.snatch.who??this.gang.find(g=>!g.beaten)
      return foe&&{x:foe.x,y:foe.y+2.1,z:foe.z}
    }
    return s.at&&{x:s.at.x,y:(walkFloor(s.at.x,s.at.z)??0)+2.6,z:s.at.z}
  }
  get chart():Point|undefined{const t=this.target;return t&&[t.x,t.z]}
  /** A fixed place to drive to, for the guidance on the map. */
  get destination(){if(this.lap.active)return undefined;if(this.fares.phase==='riding'||this.lift.phase==='riding'||this.delivery.phase==='carry')return this.chart;const g=this.mission.stage.goal;return !this.rest&&this.mission.status==='running'&&(g==='reach'||g==='deliver'||g==='bring')?this.chart:undefined}
  get pursuers(){return this.police.cars.filter(c=>!c.wrecked)}
  private heard=0
  private freed=0
  /** What the map shows of a pursuit: cars, officers on foot and the area being searched. */
  get chase():Chase|undefined{
    const p=this.police
    if(!p.stars)return
    return {units:[...this.pursuers,...p.officers.filter(o=>!o.who.beaten).map(o=>({x:o.who.x,z:o.who.z,yaw:o.who.yaw,foot:true}))],search:p.search}
  }
  draw(dt:number,camera:Camera,age:number){
    this.view.tick(dt)
    const {mission,police}=this;
    if(police.stars>this.heard&&!police.busted)this.game.play.radio('call')
    else if(police.evaded>this.freed)this.game.play.radio('clear')
    this.heard=police.stars;this.freed=police.evaded
    const t=this.target,me=this.me,metres=t?Math.hypot(t.x-me.x,t.z-me.z):undefined
    const fare=this.lap.active?this.lap.task:police.stars?'':this.fares.task||this.lift.task||this.delivery.task||this.robbery.task||this.bullies.task||this.theft.task
    const task=fare?fare:this.rest||mission.status==='passed'?'':police.stars&&(mission.stage.goal==='deliver'||mission.stage.goal==='bring')?'先甩開警察，再去交收':police.stars&&mission.stage.id==='back'?'先甩開警察，再去搵阿澄':this.snatch.held?'阿澄俾人拉走緊，快啲打到佢放手':mission.stage.task
    this.view.show(this.view.relieved(police.evaded)||task||police.stars?{task,metres:mission.stage.goal==='lose'?undefined:metres,stars:police.stars,lost:!police.seen,found:police.found,held:police.busted,grip:police.grip,cooling:police.cooling,
      ran:this.lap.active?stopwatch(this.lap.time):undefined,left:(this.fares.aboard??this.lift.aboard??this.delivery.carried)&&!police.stars?(this.fares.aboard??this.lift.aboard??this.delivery.carried)!.left||undefined:mission.status==='running'&&(mission.stage.goal==='deliver'||mission.stage.goal==='bring')?mission.left:undefined}:undefined)
    this.view.point(t,camera,metres,this.robbery.phase==='flight'||this.bullies.phase==='fight'||this.theft.active||!this.robbery.active&&!this.bullies.active&&mission.stage.goal==='fight')
    this.seat.show(this.fares.aboard??this.lift.aboard,this.game.cabin,age)
    this.box.show(!!this.delivery.carried&&this.game.drive?.kind==='bike',this.game.cabin)
    const place=t&&(this.lap.active||this.fares.phase==='riding'||this.lift.phase==='riding'||this.delivery.phase==='carry'&&!this.delivery.who||this.lift.phase==='idle'&&this.fares.phase==='idle'&&this.delivery.phase==='idle'&&!this.robbery.active&&!this.bullies.active&&!this.theft.active&&mission.stage.at&&(mission.stage.goal==='reach'||mission.stage.goal==='deliver'))
    this.beam.visible=!!place
    if(place){
      const wide=this.lap.active?4.5:1;this.beam.scale.set(wide,this.lap.active?.55:1,wide)
      this.beam.position.set(t.x,(walkFloor(t.x,t.z)??0)+(this.lap.active?2.48:4.5),t.z)
      ;(this.beam.material as MeshBasicMaterial).opacity=.15+.06*Math.sin(age*2.4)
    }
    this.stripe.visible=Math.hypot(me.x-this.stripe.position.x,me.z-this.stripe.position.z)<260
    const lies=this.robbery.bagAt??this.bagAt
    this.bag.visible=!!lies&&(lies!==this.bagAt||this.gang.every(g=>g.beaten))
    if(lies)this.bag.position.set(lies.x,(walkFloor(lies.x,lies.z)??0)+.02,lies.z)
  }
  dispose(){
    this.fares.clear(this.game.life.traffic);this.lift.clear(this.game.life.traffic);this.robbery.clear(this.game.life.traffic);this.bullies.clear(this.game.life.traffic);this.theft.clear(this.game.life.traffic);this.snacks.clear(this.game.life.traffic);this.seat.dispose();this.delivery.clear(this.game.life.traffic);this.box.dispose();this.police.clear();this.runner.clear();this.view.dispose();this.props.removeFromParent()
    this.props.traverse(o=>{if(o instanceof Mesh){o.geometry.dispose();(o.material as MeshBasicMaterial).dispose()}})
  }
}
