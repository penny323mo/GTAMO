import {clamp,type Position} from '../world/types.ts'
import {wrap} from '../sim/walk.ts'
import {slide} from './crash.ts'
import {TrafficCar,vehicleFootprint,type Lane,type ParkedVehicle,type Resident,type RoadUser} from './traffic.ts'

/** What the control room tells every car. */
export type Orders={
  /** Last known place and movement of the suspect. */
  at:Position&{y:number;yaw:number;speed:number;driving:boolean};seen:boolean;stars:number
  /** How far the control room is holding back, 0 to 2. */
  readonly mercy?:number
  plan(from:Position&{yaw?:number},to:Position):Lane|undefined
  open(x:number,y:number,z:number):boolean
  clear(from:Position&{y:number},to:Position&{y:number}):boolean
  ram(car:Patrol,nx:number,nz:number):void
  damage(car:Patrol):number
}
const axle=2.654,half=2.25,side=.94
export class Patrol extends TrafficCar{
  siren=true
  livery:'police'|'plain'='police'
  /** Nobody at the wheel: the officer is out on foot. */
  parkedUp=false
  wrecked=false
  /** Told to get in front of a slow suspect and stop. */
  heads=false
  private pass=0
  private cut=false
  route?:Lane
  why=''
  /** How long since the car last got anywhere. */
  stalled=0
  private readonly orders:Orders
  private replan=0
  private backing=0
  private swing=1
  private calm=0
  private stuck=0
  private shy=0
  /** Seconds spent far behind somebody driving off. */
  behind=0
  private glance=0
  private sees=false
  private lean=0
  constructor(id:number,lane:Lane,orders:Orders){
    super(id,'car',lane,Math.min(3,lane.metres*.1))
    this.orders=orders;this.route=lane;this.free=true;this.speed=9
  }
  get gone(){return this.wrecked||this.parkedUp}
  override advance(dt:number,player:RoadUser,_people:Resident[],fleet:TrafficCar[],parked:readonly ParkedVehicle[]){
    const o=this.orders
    this.stoppedFor=null;this.calm=Math.max(0,this.calm-dt)
    if(this.knock){
      const n=this.knock
      n.hold=Math.min(n.hold,n.hard?.7:0)
      if(!n.hard){this.speed=n.vx*Math.sin(this.yaw)+n.vz*Math.cos(this.yaw);this.knock=undefined}
      else if(slide(this,dt,(x,z,yaw)=>this.fits(x,z,yaw,player,fleet,parked)))return
      else{this.knock=undefined;this.route=undefined;this.replan=0}
      if(o.damage(this)>=1)this.wrecked=true
    }
    if(this.gone){this.go(dt,0,0,player,fleet,parked);return}
    const t=o.at,dx=t.x-this.x,dz=t.z-this.z,far=Math.hypot(dx,dz)
    if((this.glance-=dt)<=0){this.glance=.25;this.sees=far<46&&o.seen&&o.clear(this,t)&&this.lineTo(t,far)}
    const direct=this.sees
    this.replan-=dt
    if(!direct&&this.replan<=0){this.route=o.plan(this,t)??this.route;this.replan=far<90?1.4:2.6}
    let aim:Position=t,bend=0
    const v=Math.abs(this.speed),look=4.5+.5*v
    const lane=this.route
    if(!direct&&lane){
      let best=0,gap=Infinity
      for(let i=0;i<lane.samples.length;i++){
        const p=lane.samples[i],d=(p.x-this.x)**2+(p.z-this.z)**2
        if(d<gap){gap=d;best=i}
      }
      let i=best
      while(i<lane.samples.length-1&&lane.samples[i].s<lane.samples[best].s+look)i++
      const p=lane.samples[i]
      // The last metres from the street to the suspect are off the route.
      aim=i===lane.samples.length-1&&far<30?t:p
      if(aim===p){
        this.lean+=((this.room(p)+this.room(lane.samples[(best+i)>>1]))/2-this.lean)*Math.min(1,dt*9)
        aim={x:p.x+Math.cos(p.yaw)*this.lean,z:p.z-Math.sin(p.yaw)*this.lean}
      }
      if(Math.abs(p.y-this.y)<2)this.y+=(lane.samples[best].y-this.y)*Math.min(1,dt*6)
      for(let k=best;k<lane.samples.length&&lane.samples[k].s<lane.samples[best].s+6+v*1.3;k+=3)bend=Math.max(bend,Math.abs(lane.samples[k].bend))
    }else if(t.driving&&t.speed>3)aim={x:t.x+Math.sin(t.yaw)*t.speed*.35,z:t.z+Math.cos(t.yaw)*t.speed*.35}
    // Fast enough to stay in the mirror, never faster than a car driven well.
    const top=(13.4+o.stars*1.6+(this.livery==='police'&&t.driving&&t.speed>14?2.6:0))*(1-.07*(o.mercy??0))
    this.shy=Math.max(0,this.shy-dt)
    let want=Math.min(top,Math.sqrt(6.2/Math.max(.004,bend)))
    if(direct)want=t.driving&&t.speed>2.5?Math.min(top,t.speed+(o.stars>1?4:2)+Math.max(-4,(far-7)*.5)):Math.min(want,Math.sqrt(9*Math.max(0,far-(t.driving?5.4:7.5))))
    // After a knock it drops back, which is the moment to get away.
    if(this.shy&&t.driving&&far<16)want=Math.min(want,Math.max(0,t.speed-3))
    // Block an oncoming car. Do not meet it head-on at full speed.
    if(direct&&t.driving&&far<34&&Math.cos(t.yaw-this.yaw)<-.3)want=Math.min(want,Math.max(3,far*.32))
    const u=Math.sin(t.yaw),w=Math.cos(t.yaw),along=(this.x-t.x)*u+(this.z-t.z)*w,across=(this.x-t.x)*w-(this.z-t.z)*u
    // Only from the same carriageway: a median in between is no place to pass.
    if(this.heads&&direct&&t.driving&&t.speed>2.5&&far<42&&Math.abs(across)<5&&Math.cos(t.yaw-this.yaw)>.2){
      const free=(k:number)=>[-3,2,7].every(d=>o.open(t.x+u*d+w*k*2.9,this.y,t.z+w*d-u*k*2.9))
      this.cut=along>(this.cut?3.6:8.5)
      if(this.cut){
        // In front: across the lane, slower and slower, until both stand.
        aim={x:t.x+u*(along+7),z:t.z+w*(along+7)};want=Math.min(top,Math.max(0,t.speed-(Math.abs(across)<1.3||along>10?3.5:1))+Math.max(0,along-13)*.6);this.pass=0
      }else{
        if(!this.pass||!free(this.pass)){const k=across<0?-1:1;this.pass=free(k)?k:free(-k)?-k:0}
        if(this.pass){const to=Math.max(-3,along)+8;aim={x:t.x+u*to+w*this.pass*2.9,z:t.z+w*to-u*this.pass*2.9};want=Math.min(top,Math.max(6,t.speed+6))}
      }
    }else{this.pass=0;this.cut=false}
    if(!direct&&far<14&&!o.seen)want=Math.min(want,far<7?0:5)
    const s=Math.sin(this.yaw),c=Math.cos(this.yaw)
    // Round slower traffic on whichever side has room, or slow down behind it.
    let shift=0,first=Infinity
    for(const list of [fleet,parked])for(const other of list){
      if(other===this||'seated'in other&&other.seated)continue
      const ox=other.x-this.x,oz=other.z-this.z,along=ox*s+oz*c,across=ox*c-oz*s,body=vehicleFootprint(other)
      if(along<.5||along>12+v*1.1||along>first||Math.abs(across)>side+body.side+.5||Math.abs(other.y-this.y)>2)continue
      first=along
      let to=across>0?-1:1
      const roomy=(k:number)=>[-1,0,1.2].every(e=>o.open(this.x+s*(along+e)+c*k*2.5,this.y,this.z+c*(along+e)-s*k*2.5))
      if(!roomy(to)&&roomy(-to))to=-to
      shift=across+to*(side+body.side+.55)
      if(along<half+body.half+1.5+v*.38)want=Math.min(want,Math.max(3.2,('speed'in other?(other as TrafficCar).speed:0)+2.5))
    }
    const ax=aim.x-this.x+c*shift,az=aim.z-this.z-s*shift
    const off=wrap(Math.atan2(ax,az)-this.yaw),reach=Math.max(4,Math.hypot(ax,az))
    if(this.backing<=0&&(this.stuck>.5||Math.abs(off)>1.85&&v<4&&far>6)){
      this.backing=this.stuck>.5?1.3:1.7;this.stuck=0
      this.swing=Math.abs(off)>.25?-Math.sign(off):-this.swing
    }
    if(this.backing>0){this.backing-=dt;this.go(dt,-4.2,this.swing*.56,player,fleet,parked);return}
    const steer=clamp(Math.atan(2*axle*Math.sin(clamp(off,-1.5,1.5))/Math.min(reach,look)),-.6,.6)
    this.go(dt,Math.min(want,Math.sqrt(6.6*axle/Math.max(.02,Math.abs(Math.tan(steer))))),steer,player,fleet,parked)
    if(want>2&&Math.abs(this.speed)<.8){this.stuck+=dt;this.stalled+=dt}
    else{this.stuck=Math.max(0,this.stuck-dt);if(this.speed>4)this.stalled=0}
  }
  /** Lateral step that brings a point of the route clear of kerbs, medians
   * and posts by half a car's width. */
  private room(p:Lane['samples'][number]){
    const s=Math.sin(p.yaw),c=Math.cos(p.yaw),free=(k:number)=>this.orders.open(p.x+c*k,p.y,p.z-s*k)
    for(const wide of [1.7,1.2])for(const k of [0,.7,-.7,1.4,-1.4,2.1,-2.1,2.8,-2.8,3.5,-3.5])
      if(free(k)&&free(k-wide)&&free(k+wide))return k
    return 0
  }
  /** Whether the car itself could drive straight there, not only see over. */
  private lineTo(t:Position,far:number){
    const ux=(t.x-this.x)/far,uz=(t.z-this.z)/far
    for(let d=2.6;d<far-2.5;d+=1.3)for(const k of [-.8,.8])
      if(!this.orders.open(this.x+ux*d+uz*k,this.y,this.z+uz*d-ux*k))return false
    return true
  }
  private go(dt:number,want:number,steer:number,player:RoadUser,fleet:TrafficCar[],parked:readonly ParkedVehicle[]){
    this.speed+=clamp(want-this.speed,-(this.speed>0?10:5)*dt,(this.speed<0?9:5.4)*dt)
    this.steer+=clamp(steer-this.steer,-2.6*dt,2.6*dt)
    const turn=this.speed*Math.tan(this.steer)/axle*dt,yaw=wrap(this.yaw+turn),mid=this.yaw+turn/2
    const x=this.x+Math.sin(mid)*this.speed*dt,z=this.z+Math.cos(mid)*this.speed*dt
    if(!this.speed)return
    if(player.driving&&this.touches(x,z,yaw,player)&&Math.hypot(x-player.x,z-player.z)<Math.hypot(this.x-player.x,this.z-player.z)){
      const u=Math.sin(player.yaw),w=Math.cos(player.yaw),dx=this.x-player.x,dz=this.z-player.z,body=vehicleFootprint(player)
      const along=dx*u+dz*w,across=dx*w-dz*u,end=Math.abs(along)/body.half>Math.abs(across)/body.side
      const k=-Math.sign(end?along:across)||1
      if(this.calm<=0){this.calm=.45;if(this.shy<=0)this.shy=3.2-.6*this.orders.stars;this.orders.ram(this,(end?u:w)*k,(end?w:-u)*k)}
      else this.speed=Math.min(this.speed,Math.max(0,player.speed))
      return
    }
    // Scrape along whatever is touched at a shallow angle.
    const sx=Math.cos(yaw)*.09,sz=-Math.sin(yaw)*.09,k=[0,1,-1,2,-2].find(k=>this.fits(x+sx*k,z+sz*k,yaw,player,fleet,parked))
    if(k!==undefined){
      this.x=x+sx*k;this.z=z+sz*k;this.yaw=yaw;this.distance+=this.speed*dt
      if(k)this.speed*=1-Math.min(.5,.3*dt)
    }else{
      if(Math.abs(this.speed)>5)this.backing=0
      this.speed*=-.12;this.stuck+=.22;this.stalled+=.1
      if(this.backing>0){this.backing=0;this.swing=-this.swing}
    }
  }
  private touches(x:number,z:number,yaw:number,o:Pose){
    const body=vehicleFootprint(o),dx=o.x-x,dz=o.z-z
    if(Math.abs(o.y-this.y)>1.6||Math.hypot(dx,dz)>half+body.half+2)return false
    const s=Math.sin(yaw),c=Math.cos(yaw),u=Math.sin(o.yaw),w=Math.cos(o.yaw)
    const p=Math.abs(s*u+c*w),q=Math.abs(s*w-c*u)
    return Math.abs(dx*s+dz*c)<half+body.half*p+body.side*q&&Math.abs(dx*c-dz*s)<side+body.half*q+body.side*p&&
      Math.abs(dx*u+dz*w)<body.half+half*p+side*q&&Math.abs(dx*w-dz*u)<body.side+half*q+side*p
  }
  private fits(x:number,z:number,yaw:number,player:RoadUser,fleet:TrafficCar[],parked:readonly ParkedVehicle[]){
    const s=Math.sin(yaw),c=Math.cos(yaw),o=this.orders
    for(const f of [-1,0,1])for(const g of [-1,1])
      if(!o.open(x+c*g*side*.92+s*f*half*.95,this.y,z-s*g*side*.92+c*f*half*.95)){this.why='wall '+f+','+g;return false}
    if(!o.open(x+s*half*Math.sign(this.speed||1),this.y,z+c*half*Math.sign(this.speed||1))){this.why='nose';return false}
    // Leaving an overlap is always allowed; going deeper into one is not.
    const nearer=(b:Position)=>Math.hypot(b.x-x,b.z-z)<Math.hypot(b.x-this.x,b.z-this.z)
    if(!player.driving){
      const dx=player.x-x,dz=player.z-z
      if(Math.abs(player.y-this.y)<1.6&&Math.abs(dx*s+dz*c)<half+.45&&Math.abs(dx*c-dz*s)<side+.4&&nearer(player))return false
    }
    for(const list of [fleet,parked])for(const b of list)
      if(b!==this&&!('seated'in b&&b.seated)&&nearer(b)&&this.touches(x,z,yaw,b as Pose)){this.why='body '+(b as TrafficCar).id+' '+(b as TrafficCar).stoppedFor;return false}
    return true
  }
}
type Pose=Position&{y:number;yaw:number;width?:number;length?:number;kind?:TrafficCar['kind']}
