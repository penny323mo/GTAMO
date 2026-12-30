import {clamp,type Position} from '../world/types.ts'
import {wrap} from '../sim/walk.ts'
import {Resident,type ParkedVehicle,type RoadUser,type TrafficCar,type WalkPlan} from './traffic.ts'

type Room=(x:number,y:number,z:number)=>boolean
/** What the person is about. A brawler hunts the player; a beaten one leaves. */
export type Errand='wait'|'hunt'|'leave'|'go'
const plan=(id:number,x:number,z:number,yaw:number):WalkPlan=>
  ({id,kind:'walk',x,z,ux:Math.sin(yaw),uz:Math.cos(yaw),length:1,min:0,max:0,score:0})

/** A resident with a part to play: walks freely instead of along a footway,
 * round whatever stands in the way. */
export class Actor extends Resident{
  errand:Errand='wait'
  beaten=false
  /** Reads attacks sooner, answers faster and takes more to bring down. */
  tough=false
  readonly post:Position&{yaw:number}
  goal?:Position
  /** How close a hunter comes before the fight itself takes over. */
  near=1.3
  /** Bearing from the player at which to stand. */
  flank?:number
  haste=4.1
  private readonly room:Room
  private side=1
  private held=0
  /** Seconds left of going round on the side chosen. */
  private detour=0
  constructor(id:number,variant:number,at:Position&{yaw:number;y?:number},room:Room){
    super(plan(id,at.x,at.z,at.yaw),id,0)
    this.variant=variant;this.room=room;this.post={x:at.x,z:at.z,yaw:at.yaw}
    this.x=at.x;this.z=at.z;this.y=at.y??0;this.yaw=at.yaw
  }
  override alarm(){}
  override shove(dx:number,dz:number){
    if(!this.room(this.x+dx,this.y,this.z+dz))return
    this.x+=dx;this.z+=dz
  }
  override advance(dt:number,_time:number,player:RoadUser,cars:TrafficCar[],others:Resident[],parked:readonly ParkedVehicle[]){
    const toPlayer=Math.hypot(player.x-this.x,player.z-this.z)
    let goal:Position|undefined,stop=.4,pace=1.35
    if(this.errand==='hunt'){
      goal=player;stop=player.driving?2.2:this.near
      // Come round to one's own side of the player, not through a friend.
      if(this.flank!==undefined&&!player.driving&&toPlayer<7){
        goal={x:player.x+Math.sin(this.flank)*this.near,z:player.z+Math.cos(this.flank)*this.near};stop=.12
      }
      pace=toPlayer>3?this.haste:2}
    else if(this.errand==='go'&&this.goal){goal=this.goal;stop=.5;pace=this.haste}
    else if(this.errand==='leave'){
      const d=toPlayer||1
      goal={x:this.x+(this.x-player.x)/d*9,z:this.z+(this.z-player.z)/d*9};pace=toPlayer<14?3.2:1.7
    }else if(Math.hypot(this.post.x-this.x,this.post.z-this.z)>.8)goal=this.post
    this.detour-=dt
    const x=this.x,z=this.z
    let face=this.errand==='wait'&&!goal?(toPlayer<9?Math.atan2(player.x-x,player.z-z):this.post.yaw):this.yaw
    if(goal){
      const dx=goal.x-x,dz=goal.z-z,far=Math.hypot(dx,dz)
      face=Math.atan2(dx,dz)
      if(this.errand==='hunt'&&far<1.2)face=Math.atan2(player.x-x,player.z-z)
      if(far>stop){
        const step=Math.min(far-stop,pace*dt),way=this.way(face,cars,others,parked)
        if(way!==undefined){this.x+=Math.sin(way)*step;this.z+=Math.cos(way)*step;face=way;this.held=0}
        else if((this.held+=dt)>.8){this.side=-this.side;this.held=0}
      }
    }
    this.speed=Math.hypot(this.x-x,this.z-z)/dt
    this.action=this.speed<.06?'idle':this.speed>2.4?'run':'walk'
    this.yaw=wrap(this.yaw+clamp(wrap(face-this.yaw),-7*dt,7*dt))
  }
  /** The clear heading nearest to the wanted one, trying one side first. */
  private way(yaw:number,cars:TrafficCar[],others:Resident[],parked:readonly ParkedVehicle[]){
    // Keep to the side once chosen. Otherwise the way round a long obstacle
    // keeps turning back to its middle.
    const turns=this.detour>0?[0,.45,.9,1.35,1.75,2.1,-.45,-.9,-1.35,-1.9]:[0,.45,-.45,.9,-.9,1.35,-1.35,1.9,-1.9]
    for(const turn of turns){
      const a=yaw+turn*this.side,s=Math.sin(a),c=Math.cos(a)
      const free=(d:number)=>{
        const x=this.x+s*d,z=this.z+c*d
        if(!this.room(x,this.y,z))return false
        const inside=(v:ParkedVehicle|TrafficCar)=>{
          const dx=x-v.x,dz=z-v.z
          if(Math.abs(dx)>6||Math.abs(dz)>6)return false
          const u=Math.sin(v.yaw),w=Math.cos(v.yaw),half=v.kind==='bus'?5:v.kind==='bike'?1.2:2.5,side=v.kind==='bus'?1.5:v.kind==='bike'?.6:1.2
          return Math.abs(dx*u+dz*w)<half&&Math.abs(dx*w-dz*u)<side
        }
        return !cars.some(inside)&&!parked.some(inside)
      }
      if(!free(.03)||!free(.07)||!free(.14)||!free(.35)||!free(.8))continue
      if(others.some(o=>o!==this&&o.visible&&Math.hypot(o.x-this.x-s*.5,o.z-this.z-c*.5)<.62))continue
      if(turn){this.side=Math.sign(turn)*this.side;this.detour=1.6}
      return a
    }
  }
}
