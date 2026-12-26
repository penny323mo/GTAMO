import type {Object3D,Vector3} from 'three'
import {createEncounterPose,THROW_DURATION,THROW_RELEASE,type EncounterCarry} from '../actors/encounter-pose.ts'
import type {Motor} from '../sim/motor.ts'
import type {Walker} from '../sim/walk.ts'
import type {Physics} from '../sim/physics.ts'
import type {Controls} from '../ui/input.ts'
import {walkFloor} from '../world/walks.ts'
import {createEncounters,type EncounterInput} from './encounters.ts'
import type {StreetFleet} from './player-fleet.ts'
import type {StreetLife} from './street-life.ts'
import type {Resident} from './traffic.ts'
import {createThrowables,type ThrowOptions} from './throwable-street.ts'

type Use='exit'|'talk'|'throw'|'pick'|'board'|'take'|'hail'|'none'
type Door=NonNullable<ReturnType<StreetFleet['nearest']>>
type Focus={action:Use;prompt:string;near?:string;door?:Door}
type Keys=Pick<Controls,'yaw'|'pitch'|'down'|'take'|'reset'>
type Actor=Parameters<typeof createEncounterPose>[0]

/** One physical object per action. Re-evaluate distance and line of sight
 * when the key arrives, even if the last HUD sample is a few frames old. */
export class StreetPlay{
  readonly props:ReturnType<typeof createThrowables>
  readonly encounters:ReturnType<typeof createEncounters>
  fleet?:StreetFleet
  private readonly physics:Physics
  private readonly player:Walker
  private readonly life:StreetLife
  private readonly message:(text:string)=>void
  private readonly overlay:ReturnType<typeof createEncounterPose>
  private people:readonly Resident[]=[]
  private hand?:Vector3
  private motion?:{kind:EncounterCarry['kind'];age:number;yaw:number;pitch:number}
  private command:EncounterInput={}
  private thrown=0
  constructor(physics:Physics,player:Walker,life:StreetLife,hero:Actor,scene:Object3D,
      isWater:ThrowOptions['isWater'],message:(text:string)=>void){
    this.physics=physics;this.player=player;this.life=life;this.message=message
    this.encounters=createEncounters({physics})
    life.encounters=this.encounters
    this.props=createThrowables({physics,city:true,ground:walkFloor,onHit:this.encounters.onHit,isWater})
    scene.add(this.props)
    this.overlay=createEncounterPose(hero)
  }
  private focus(drive?:Motor):Focus{
    const p=this.player,life=this.life,h=this.encounters.hud
    if(drive)return drive.stoppedForExit?{action:'exit',prompt:'落車'}:{action:'none',prompt:''}
    if(this.motion||h.locked||p.action==='jump'||p.action==='vault')return {action:'none',prompt:''}
    const held=this.props.held
    if(held)return {action:'throw',prompt:'掟出',near:held.id}
    if(h.dialogue)return {action:'talk',prompt:'繼續',near:'resident-'+h.targetId}
    if(life.canTake(p,this.physics))return {action:'take',prompt:'上車',near:'ride-'+life.hailing!.id}
    const door=this.fleet?.nearest(),item=this.props.nearest(p),person=this.encounters.nearest(p,this.people)
    const gap=item?Math.hypot(item.position.x-p.x,item.position.z-p.z):Infinity
    const reach=door?.distance??Infinity
    if(person&&Math.hypot(person.x-p.x,person.z-p.z)<Math.min(gap,reach))
      return {action:'talk',prompt:'傾偈',near:'resident-'+person.id}
    if(door&&reach<gap){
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
  private facing(yaw:number){
    const {hud,playerPose}=this.encounters
    if(playerPose?.action==='talk')return playerPose.yaw
    // A conversation can end with the other person making one last step.
    // Keep guarding that visible opponent without rotating the free camera.
    if(!hud.hostiles||hud.targetId===undefined)return yaw
    const n=this.people.find(o=>o.id===hud.targetId)
    if(!n)return yaw
    const p=this.player,dx=n.x-p.x,dz=n.z-p.z,d=Math.hypot(dx,dz)
    if(d>2.22||d<.08||dx*Math.sin(yaw)+dz*Math.cos(yaw)<=.12*d)return yaw
    const eye={x:p.x,y:p.y+1.17,z:p.z},target={x:n.x,y:n.y+1.17,z:n.z}
    if(this.physics.sight(eye,target)<Math.hypot(d,n.y-p.y)-.004)return yaw
    return Math.atan2(dx,dz)
  }
  input(keys:Keys,drive?:Motor):Motor|undefined{
    const p=this.player,use=keys.take('KeyE'),other=keys.take('KeyH')
    const punch=keys.take('KeyF'),kick=keys.take('KeyG'),dodge=keys.take('KeyC')
    this.command={}
    if(drive){
      if(!use)return drive
      if(!this.fleet?.exit(drive)){
        this.message('停定架車，留返少少位落車。')
        return drive
      }
      keys.reset();keys.yaw=p.yaw
      return
    }
    if(p.action==='jump'||p.action==='vault'||this.motion)return
    if(other&&!this.encounters.hud.locked){
      if(this.props.held){this.props.drop();this.hand=undefined}
      else this.hail()
      return
    }
    if(use){
      const choice=this.focus()
      switch(choice.action){
        case 'throw':
          this.motion={kind:this.props.held!.kind,age:0,yaw:keys.yaw,pitch:-keys.pitch}
          p.yaw=keys.yaw
          break
        case 'pick':
          if(this.props.pickup(p))this.life.cancelHail()
          break
        case 'board':
        case 'take':{
          if(!this.fleet)break
          let motor:Motor|undefined
          if(choice.door)motor=this.fleet.board(choice.door)
          else{
            const ride=this.life.takeHail(p,this.physics)
            if(ride)motor=this.fleet.accept(ride)
          }
          if(!motor){this.message('行近車門再試。');break}
          this.leave()
          keys.reset();keys.yaw=motor.yaw;keys.pitch=.18
          return motor
        }
        case 'talk':this.command.talk=true;break
        case 'hail':this.hail();break
        default:
          if(!this.encounters.hud.locked)this.message(this.life.hailing?'行近停低咗嘅車門。':'行近車門、街坊或可執起嘅物件。')
      }
    }else if(!this.props.held){
      const yaw=this.facing(keys.yaw)
      this.command={punch,kick,dodge,guard:keys.down('KeyQ'),yaw}
    }
  }
  get locked(){return !!this.motion||this.encounters.hud.locked}
  advance(dt:number,drive?:Motor,people:readonly Resident[]=this.life.traffic?.people??[]){
    this.people=people
    if(!drive){
      this.encounters.step(dt,this.player,people,this.command)
      const m=this.motion
      if(m){
        m.age+=dt
        if(m.age+1e-9>=THROW_DURATION*THROW_RELEASE&&this.props.held){
          if(this.props.throw(m.yaw,m.pitch))this.thrown++
          this.hand=undefined
        }
        if(m.age+1e-9>=THROW_DURATION)this.motion=undefined
      }
      if(this.encounters.playerPose?.action==='down'){this.props.drop();this.motion=undefined;this.hand=undefined}
    }
    this.props.step(dt,drive??this.player,people,this.hand)
  }
  pose(dt:number,root:Object3D){
    const pose=this.encounters.playerPose,m=this.motion,h=this.props.held
    root.rotation.y=m?.yaw??pose?.yaw??this.player.yaw
    this.hand=this.overlay.apply(dt,pose,m?{kind:m.kind,phase:m.age/THROW_DURATION}:h?{kind:h.kind}:undefined)
  }
  leave(drive?:Motor){
    if(drive)this.fleet?.detach(drive)
    this.command={};this.life.cancelHail();this.encounters.cancel()
    this.overlay.reset();this.hand=undefined;this.props.drop();this.motion=undefined
  }
  state(drive?:Motor){
    const f=this.focus(drive),h=this.encounters.hud,p=this.player,request=this.life.hailing
    const canHail=!drive&&!this.motion&&!this.props.held&&this.life.canHail(p,this.physics)
    const fight=!drive&&!this.motion&&!this.props.held&&
      (!!h.hostiles||!!h.dialogue||!!this.encounters.playerPose||!!this.encounters.nearest(p,this.people))
    const item=f.action==='pick'?this.props.nearest(p):this.props.held
    return {action:f.action,prompt:f.prompt,near:f.near??null,object:item?.label??'',held:this.props.held?.id??null,
      items:this.props.items.length,thrown:this.thrown,pose:this.motion?'throw':this.encounters.playerPose?.action??null,
      fight,canHail,hail:request??null,curb:this.fleet?.curb?.model.target.seed??null,...h}
  }
  diagnostics(drive?:Motor){
    const state=this.state(drive),p=this.player
    const id=state.targetId??this.encounters.nearest(p,this.people)?.id
    const n=id===undefined?undefined:this.people.find(w=>w.id===id)
    const other=n?{id:n.id,x:n.x,y:n.y,z:n.z,gap:Math.hypot(p.x-n.x,p.z-n.z),
      pose:this.encounters.npcPose(n.id)?.action??null,visible:!!this.life.residentModel(n.id)?.root.parent}:null
    const nearest=this.props.items.filter(i=>i.mesh.visible&&Math.hypot(p.x-i.position.x,p.z-i.position.z)<11)
    return {...state,other,props:nearest.map(i=>({id:i.id,state:i.state,p:i.position.toArray()}))}
  }
  dispose(){
    this.life.encounters=undefined;this.life.cancelHail()
    this.encounters.reset();this.overlay.reset();this.props.dispose()
  }
}
