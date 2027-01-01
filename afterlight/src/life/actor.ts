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
  /** How near an errand's goal is near enough. */
  arrive=.5
  /** Someone this person is arm in arm with, who is not in the way. */
  partner?:Resident
  private readonly room:Room
  private side=1
  private held=0
  /** Nearest approach to the goal so far, and seconds without bettering it. */
  private best=Infinity
  private idle=0
  private route:Position[]=[]
  private routed:Position={x:0,z:0}
  /** Seconds left of going round on the side chosen. */
  private detour=0
  constructor(id:number,variant:number,at:Position&{yaw:number;y?:number},room:Room){
    super(plan(id,at.x,at.z,at.yaw),id,0)
    this.variant=variant;this.room=room;this.post={x:at.x,z:at.z,yaw:at.yaw}
    this.x=at.x;this.z=at.z;this.y=at.y??0;this.yaw=at.yaw
  }
  /** Has the word in a conversation. */
  talking=false
  /** How they stand while nobody disturbs them. */
  manner?:'hips_a'|'wait_a'|'talk_b'
  override get stance(){return this.speed<.06&&this.manner||(this.talking&&this.speed<.06?'talk_b' as const:super.stance)}
  override alarm(){}
  override shove(dx:number,dz:number){
    if(!this.room(this.x+dx,this.y,this.z+dz))return
    this.x+=dx;this.z+=dz
  }
  override advance(dt:number,_time:number,player:RoadUser,cars:TrafficCar[],others:Resident[],parked:readonly ParkedVehicle[]){
    const toPlayer=Math.hypot(player.x-this.x,player.z-this.z)
    // The player's own car is as solid as any other.
    if(player.driving)parked=[...parked,{x:player.x,y:player.y,z:player.z,yaw:player.yaw,width:player.width,length:player.length,kind:player.kind??'car'}]
    let goal:Position|undefined,stop=.4,pace=1.35
    if(this.errand==='hunt'){
      goal=player;stop=this.near
      if(player.driving)goal=this.beside(player),stop=.25
      // Come round to one's own side of the player, not through a friend.
      if(this.flank!==undefined&&!player.driving&&toPlayer<7){
        goal={x:player.x+Math.sin(this.flank)*this.near,z:player.z+Math.cos(this.flank)*this.near};stop=.12
      }
      pace=toPlayer>3?this.haste:2}
    else if(this.errand==='go'&&this.goal){goal=this.goal;stop=this.arrive;pace=this.haste}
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
      if(Math.hypot(goal.x-this.routed.x,goal.z-this.routed.z)>2){this.routed={x:goal.x,z:goal.z};this.best=Infinity;this.idle=0;this.route.length=0}
      if(far<this.best-.25){this.best=far;this.idle=0}else if(far>stop)this.idle+=dt
      if(this.idle>1.1&&far>stop){this.route=this.search(goal,stop,cars,parked);this.idle=this.route.length?-3:-1;this.best=far}
      if(this.route.length&&far>stop){
        let left=pace*dt
        while(left>0&&this.route.length){
          const p=this.route[0],ex=p.x-x,ez=p.z-z,d=Math.hypot(p.x-this.x,p.z-this.z)
          if(d<=left){this.x=p.x;this.z=p.z;left-=d;this.route.shift()}
          else{this.x+=(p.x-this.x)/d*left;this.z+=(p.z-this.z)/d*left;left=0}
          face=Math.atan2(ex,ez)
        }
      }else if(far>stop){
        const step=Math.min(far-stop,pace*dt),way=this.way(face,cars,this.partner?others.filter(o=>o!==this.partner):others,parked)
        if(way!==undefined){this.x+=Math.sin(way)*step;this.z+=Math.cos(way)*step;face=way;this.held=0}
        else if((this.held+=dt)>.8){this.side=-this.side;this.held=0}
      }
    }
    this.speed=Math.hypot(this.x-x,this.z-z)/dt
    this.action=this.speed<.06?'idle':this.speed>2.4?'run':'walk'
    this.yaw=wrap(this.yaw+clamp(wrap(face-this.yaw),-7*dt,7*dt))
  }
  /** Next to the rear door on the nearer side, clear of the one that opens. */
  private beside(v:RoadUser):Position{
    const s=Math.sin(v.yaw),c=Math.cos(v.yaw),out=v.kind==='bus'?1.95:v.kind==='bike'?.95:1.6
    const spots=[-1,1].map(g=>({x:v.x+c*g*out-s*.9,z:v.z-s*g*out-c*.9}))
    const open=spots.filter(p=>this.room(p.x,this.y,p.z)),far=(p:Position)=>Math.hypot(p.x-this.x,p.z-this.z)
    return (open.length?open:spots).sort((a,b)=>far(a)-far(b))[0]
  }
  /** A way round standing vehicles and walls when feeling along them has
   * failed: the shortest path over a half-metre grid, or to the nearest
   * point that can be reached. */
  private search(goal:Position,stop:number,cars:readonly TrafficCar[],parked:readonly ParkedVehicle[]){
    const cell=.45,reach=31,wide=2*reach+1,ox=this.x,oz=this.z
    const boxes=[...cars,...parked].filter(v=>Math.hypot(v.x-ox,v.z-oz)<20).map(v=>{
      const half=v.kind==='bus'?4.9:v.kind==='bike'?1.1:2.36,side=v.kind==='bus'?1.4:v.kind==='bike'?.5:1.1
      return {v,s:Math.sin(v.yaw),c:Math.cos(v.yaw),half,side}
    })
    const within=(b:typeof boxes[0],x:number,z:number,ease=0)=>{
      const dx=x-b.v.x,dz=z-b.v.z
      return Math.abs(dx*b.s+dz*b.c)<b.half-ease&&Math.abs(dx*b.c-dz*b.s)<b.side-ease
    }
    // Someone already brushing a car may leave it, though not walk through.
    const touching=boxes.filter(b=>within(b,ox,oz))
    const solid=(x:number,z:number)=>!this.room(x,this.y,z)||boxes.some(b=>within(b,x,z,touching.includes(b)?.22:0))
    const start=reach*wide+reach,cost=new Map<number,number>([[start,0]]),from=new Map<number,number>(),shut=new Set<number>()
    const at=(k:number)=>({x:ox+(k%wide-reach)*cell,z:oz+(Math.floor(k/wide)-reach)*cell})
    const guess=(k:number)=>{const p=at(k);return Math.hypot(p.x-goal.x,p.z-goal.z)}
    const open=new Map<number,number>([[start,guess(start)]])
    let end=start,near=guess(start)
    for(let n=0;n<1500&&open.size;n++){
      let k=-1,low=Infinity
      for(const [id,f] of open)if(f<low){low=f;k=id}
      open.delete(k);shut.add(k)
      const d=guess(k)
      if(d<near-.01){near=d;end=k}
      if(d<Math.max(stop*.9,cell))break
      const cx=k%wide,cz=Math.floor(k/wide)
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
        if(!i&&!j||cx+i<0||cx+i>=wide||cz+j<0||cz+j>=wide)continue
        const m=k+i+j*wide
        if(shut.has(m))continue
        const c=cost.get(k)!+Math.hypot(i,j)*cell
        if(c>=(cost.get(m)??Infinity))continue
        const p=at(m),q=at(k)
        if(solid(p.x,p.z)||i&&j&&(solid(p.x,q.z)||solid(q.x,p.z))){if(!cost.has(m))shut.add(m);continue}
        cost.set(m,c);from.set(m,k);open.set(m,c+guess(m))
      }
    }
    const path:Position[]=[]
    for(let k:number|undefined=end;k!==undefined&&k!==start;k=from.get(k))path.unshift(at(k))
    return path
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
