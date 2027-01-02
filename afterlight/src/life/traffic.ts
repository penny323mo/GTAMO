import {isCanopy} from '../world/open-roofs.ts'
import {stroll} from '../sim/stride-shift.ts'
import {arcadeFloor} from '../world/arcade-floor.ts'
import {routesOf,stopKerb,waiting,type StopKerb} from '../world/bus-stops.ts'
import {drain} from '../world/steps.ts'
import {unlike} from '../actors/cast.ts'
import {separation} from '../sim/parking-impact.ts'
import {partCompany} from './shoulders.ts'
import {frontage,leaning,posts,queue,queueDoor,type Door,openWalks,promenades,type Post,linger,waitForBus} from './standing.ts'
import {displace,recoverable,rejoin,slide,type Knock} from './crash.ts'
import type {ExitSpace} from './exit-space.ts'
import {cidadeApproach,cidadeDriver,cidadeGap,cidadeLeg,cidadeLimits,cidadeNext,cidadeNode,cidadePickup,
  cidadeRange,cidadeRoute,cidadeWalk,type CidadeLimits} from './cidade-flow.ts'
import {westRuns,westWays} from './sun-west.ts'
import {croppedSunApproach,retainSunPath,sunApproach,sunWestbound} from '../roma/sun-traffic.ts'
import { onSunJunction, sunBox, sunJunction } from '../roma/sun-yat-sen.ts'
import { mappedWest,westEdge } from '../roma/roma-west-profile.ts'
import { furnishingPlan } from '../roma/furnish-layout.ts'
import { cuts,facadeZ,groundHeight,roadEdge } from '../roma/road-profile.ts'
import { contains } from '../world/index.ts'
import {bayRoom} from '../world/street-bays.ts'
import {laneOffset} from '../world/lane-position.ts'
import { drivable, leftLane, StreetNetwork } from '../world/network.ts'
import { continueRoute, routeAhead, throughRoad } from './traffic-route.ts'
import type { Elevations } from '../world/street.ts'
import { clamp, mix, projectToSegment, type District, type Edge, type Marker, type Position, type Road } from '../world/types.ts'

type Kind = 'car' | 'bike' | 'bus'
export interface Pose { x:number; y:number; z:number; yaw:number; speed:number }
export type VehicleFit={width?:number;length?:number}
export type ParkedVehicle=Omit<Pose,'speed'> & VehicleFit & {kind:Kind;seated?:boolean;
  /** Somebody on foot who will not move. Drivers creep round them. */
  onFoot?:boolean}
export interface RoadUser extends Pose,VehicleFit { driving:boolean; kind?:Kind; exitArea?:ExitSpace }
const wrap = (a:number) => Math.atan2(Math.sin(a),Math.cos(a))
const dimensions = {
  car: { half:2.25, side:.935, axle:2.654, cruise:9.8 },
  bike:{ half:1.04, side:.43, axle:1.402, cruise:8.9 },
  bus: { half:4.65, side:1.202, axle:5.132, cruise:7.8 },
}

// Curb vans and saloons both use the car motor but have longer bumpers.
// Keep the traffic envelope as a minimum for unmeasured or narrower rigs.
export function vehicleFootprint(car:VehicleFit & {kind?:Kind},body:{side:number;half:number}=dimensions[car.kind??'car']){
  const side=(car.width??0)/2,half=(car.length??0)/2
  if(!(side>body.side||half>body.half))return body
  return {side:side>body.side?side:body.side,half:half>body.half?half:body.half}
}

interface Sample {
  x:number; y:number; z:number; s:number; yaw:number; bend:number
  limit:number; edge:Edge
}

/** Arc length refers to the tyre path. Original OSM centreline length stays separate. */
export class Lane {
  readonly samples:Sample[]=[]
  readonly controls:Control[]=[]
  box?:{bar:number;first:number;exit:number}
  cidade?:CidadeLimits
  cidadeTail=false
  endBuffer=5.1
  readonly crosswalks=new Map<number,number>()
  readonly stops:ShuttleStop[]=[]
  readonly metres:number
  readonly centre:number
  readonly loop:boolean
  readonly edges:readonly Edge[]
  /** Part of a journey across several mapped ways. */
  journey=false
  constructor(edges:Edge[],alt:Elevations,loop:boolean) {
    this.edges=edges
    this.loop=loop
    this.centre=edges.reduce((n,e)=>n+e.length,0)
    const count=Math.max(2,Math.ceil(this.centre/.67)), delta=this.centre/count
    const raw:{x:number;y:number;z:number;edge:Edge}[]=[]
    let j=0, start=0
    for(let i=0;i<=count;i++) {
      const d=i*delta
      while(j<edges.length-1 && d>start+edges[j].length)start+=edges[j++].length
      const edge=edges[j], t=clamp((d-start)/edge.length,0,1)
      const [x,z]=leftLane(edge,t)
      raw.push({x,z,y:mix(alt.get(edge.from)??0,alt.get(edge.to)??0,t),edge})
    }
    // Filter the lateral jump at a change of heading. This also handles a string of
    // sub-metre nodes before a corner without treating them as separate turns.
    const radius=Math.min(Math.floor(count/5),Math.ceil(9/delta))
    const weights=Array.from({length:radius+1},(_,i)=>Math.exp(-.5*(i*delta/3.32)**2))
    const ix=(i:number)=>loop?(i+count)%count:clamp(i,0,count)
    let s=0
    for(let i=0;i<=count;i++) {
      let x=0,z=0,w=0
      for(let k=-radius;k<=radius;k++) {
        const p=raw[ix(i+k)], gain=weights[Math.abs(k)]
        x+=p.x*gain;z+=p.z*gain;w+=gain
      }
      x/=w;z/=w
      const p=raw[ix(i)], prev=this.samples[i-1]
      if(prev)s+=Math.hypot(x-prev.x,z-prev.z)
      const limit=(p.edge.road.maxspeed??(p.edge.road.kind==='living_street'?15:35))/3.6
      this.samples.push({x,y:p.y,z,s,yaw:0,bend:0,limit,edge:p.edge})
    }
    this.metres=s
    for(let i=0;i<=count;i++) {
      const a=this.samples[ix(i-2)], b=this.samples[ix(i+2)]
      this.samples[i].yaw=Math.atan2(b.x-a.x,b.z-a.z)
    }
    for(let i=0;i<=count;i++) {
      const a=this.samples[ix(i-1)], b=this.samples[ix(i+1)], p=this.samples[i]
      p.bend=wrap(b.yaw-a.yaw)/Math.max(.03,Math.hypot(b.x-a.x,b.z-a.z))
      if(Math.abs(p.bend)>.018)p.limit=Math.min(p.limit,Math.sqrt(2.86/Math.abs(p.bend)),1.15/Math.abs(p.bend))
    }
    // Back-propagate each bend's entry speed at a comfortable braking rate.
    for(let pass=0;pass<(loop?2:1);pass++) {
      if(loop)this.samples[count].limit=this.samples[0].limit
      for(let i=count-1;i>=0;i--) {
        const a=this.samples[i], b=this.samples[i+1]
        a.limit=Math.min(a.limit,Math.sqrt(b.limit*b.limit+5.8*(b.s-a.s)))
      }
    }
  }
  /** Preserve a local vehicle's identity, pose, odometer and velocity
   * when its single-way route becomes part of a longer valid path. */
  adopt(car:TrafficCar,seams=false){
    const anchor=car.pathAnchor()
    let error=.45,offset=-1
    for(let i=1;i<this.samples.length;i++){
      const a=this.samples[i-1],b=this.samples[i]
      if(!seams&&a.edge.road.id!==car.roadId||Math.abs(a.y-car.y)>.1||Math.abs(wrap(a.yaw-anchor.yaw))>.12)continue
      const p=projectToSegment(anchor.x,anchor.z,[a.x,a.z],[b.x,b.z])
      if(p.distance<error){error=p.distance;offset=mix(a.s,b.s,p.t)}
    }
    if(offset<0)return false
    car.lane=this
    car.offset=offset
    return true
  }
  /** A new local slot may be ranked for the first time less than a block
   * away. Keep arrivals on this directed path but outside the near field. */
  admit(car:TrafficCar,focus:Position,fleet:TrafficCar[]){
    if(Math.hypot(car.x-focus.x,car.z-focus.z)>=115)return true
    const first=this.index(car.offset)
    const ahead=(car.x-focus.x)*Math.sin(car.yaw)+(car.z-focus.z)*Math.cos(car.yaw)>0
    for(const step of ahead?[6,-6]:[-6,6]){
      for(let i=first;i>=0&&i<this.samples.length;i+=step){
        const p=this.samples[i]
        if(p.s<8||p.s>this.metres-35||Math.hypot(p.x-focus.x,p.z-focus.z)<115||
           fleet.some(v=>Math.hypot(v.x-p.x,v.z-p.z)<16))continue
        car.offset=p.s
        this.place(car)
        return true
      }
    }
    return false
  }
  index(s:number) {
    let lo=0,hi=this.samples.length-1
    while(hi-lo>1) {
      const mid=(lo+hi)>>1
      if(this.samples[mid].s<=s)lo=mid
      else hi=mid
    }
    return lo
  }
  place(car:TrafficCar) {
    if(car.free)return
    const i=this.index(car.offset), a=this.samples[i], b=this.samples[i+1]
    const t=clamp((car.offset-a.s)/Math.max(b.s-a.s,.00001),0,1)
    car.x=mix(a.x,b.x,t);car.z=mix(a.z,b.z,t);car.y=mix(a.y,b.y,t)
    car.yaw=wrap(a.yaw+wrap(b.yaw-a.yaw)*t)
    car.roadId=a.edge.road.id
    car.from=a.edge.from;car.to=a.edge.to
    car.steer=clamp(Math.atan(dimensions[car.kind].axle*mix(a.bend,b.bend,t)),-.63,.63)
    car.limit=Math.min(a.limit,b.limit,dimensions[car.kind].cruise)
    if(car.knock)displace(car)
  }
}

export type Halt = 'stop'|'signal'|'player'|'pedestrian'|'vehicle'|'junction'|'end'|'hail'
export interface TrafficSignal {
  phase?:number; crossingId?:number
  id:number; markerId:number; source:'osm'|'scenario'; roadId:number
  x:number; y:number; z:number; yaw:number; state:'green'|'amber'|'red'; walk:boolean
}
export interface ShuttleStop {
  id:number; source:'scenario'|'osm'; x:number; y:number; z:number; yaw:number; at:number
}
type Control={at:number; signal:TrafficSignal; margin?:number}
const modulo=(value:number,size:number)=>((value%size)+size)%size
const hash=(a:number,b:number)=>{
  let h=(a^Math.imul(b,0x9e3779b1))>>>0
  h=Math.imul(h^(h>>>16),0x7feb352d)
  h=Math.imul(h^(h>>>15),0x846ca68b)
  return (h^(h>>>16))>>>0
}

// Drivers and pedestrians use the same simulated 36 s cycle.
function signalClock(signal:TrafficSignal,time:number){
  const alongX=Math.abs(Math.sin(signal.yaw))>.7071
  return (time+(signal.phase??0)+(alongX?0:18))%36
}

function setPhase(signal:TrafficSignal,time:number) {
  const t=signalClock(signal,time)
  signal.state=t<14?'green':t<17?'amber':'red'
  signal.walk=t>=18 && t<27.5
}

function signalAt(lane:Lane,marker:Marker,source:'osm'|'scenario') {
  let sq=Infinity,nearest:Sample|undefined
  for(const p of lane.samples) {
    const d=(p.x-marker.p[0])**2+(p.z-marker.p[1])**2
    if(d<sq){nearest=p;sq=d}
  }
  if(!nearest || sq>25 || nearest.edge.road.bridge || nearest.edge.road.tunnel)return
  const p=nearest,road=p.edge.road, margin=road.width/2+.38
  const signal:TrafficSignal={
    id:hash(marker.id,hash(road.id,Math.round(p.yaw*10))), markerId:marker.id,source,roadId:road.id,yaw:p.yaw,
    x:marker.p[0]+Math.cos(p.yaw)*margin, y:p.y, z:marker.p[1]-Math.sin(p.yaw)*margin,
    state:'red',walk:false
  }
  lane.controls.push({at:p.s,signal})
}

function configureLane(lane:Lane,d:District,service:boolean,assigned?:TrafficSignal) {
  lane.controls.length=0
  lane.crosswalks.clear()
  const markers=new Map(d.crossings.map(c=>[c.id,c.p]))
  const closest=new Map<number,number>()
  function record(node:number,p:Sample) {
    const point=markers.get(node)
    if(!point || p.edge.road.bridge || p.edge.road.tunnel)return
    const d2=(point[0]-p.x)**2+(point[1]-p.z)**2
    if(d2<(closest.get(node)??25)){
      lane.crosswalks.set(node,p.s)
      closest.set(node,d2)
    }
  }
  for(const p of lane.samples){record(p.edge.from,p);record(p.edge.to,p)}
  for(const marker of d.lights)if(marker.id!==assigned?.markerId)signalAt(lane,marker,'osm')
  if(!service)return
  lane.stops.length=0
  // Use the two longest straight road runs, without representing game stops as mapped stops.
  const runs:{start:number;end:number;roadId:number}[]=[]
  for(const p of lane.samples.slice(0,-1)){
    const run=runs.at(-1)
    if(!run || run.roadId!==p.edge.road.id)runs.push({start:p.s,end:p.s,roadId:p.edge.road.id})
    else run.end=p.s
  }
  runs.sort((a,b)=>(b.end-b.start)-(a.end-a.start))
  for(const run of runs.filter(r=>r.end-r.start>37).slice(0,2)) {
    const sample=lane.samples[lane.index(mix(run.start,run.end,.385))]
    const margin=sample.edge.road.width/2+1.21
    const p=projectToSegment(sample.x,sample.z,sample.edge.a,sample.edge.b)
    lane.stops.push({
      id:hash(run.roadId,73),source:'scenario',x:p.x+Math.cos(sample.yaw)*margin,
      y:sample.y,z:p.z-Math.sin(sample.yaw)*margin,yaw:sample.yaw,at:sample.s-3.74
    })
    if(lane.controls.some(c=>c.at>=run.start && c.at<=run.end))continue
    const found=d.crossings.filter(c=>sample.edge.road.nodes.includes(c.id))
    let last:Marker|undefined,lastS=-Infinity
    for(const c of found) {
      for(const p of lane.samples) {
        if(p.s<run.start || p.s>run.end || p.s<lastS)continue
        if((p.x-c.p[0])**2+(p.z-c.p[1])**2<16) {last=c;lastS=p.s}
      }
    }
    if(last)signalAt(lane,last,'scenario')
  }
  lane.stops.sort((a,b)=>a.at-b.at)
}

/** Somebody in the carriageway just here, as opposed to on the pavement beside it. */
function inWay(car:TrafficCar,p:Position){
  const a=car.pathAnchor(),dx=p.x-a.x,dz=p.z-a.z,s=Math.sin(a.yaw),c=Math.cos(a.yaw),gap=dx*s+dz*c
  return gap>-16&&gap<40&&Math.abs(dx*c-dz*s)<1.75
}
export class TrafficCar implements Pose {
  id:number
  slot:number
  kind:Kind
  lane:Lane
  offset:number
  x=0;y=0;z=0;yaw=0;speed=0;steer=0;door=0;distance=0;lap=0
  limit=0;roadId=0;from=0;to=0;boardings=0
  pickup?:{at:number;rate:number}
  stoppedFor:Halt|null=null
  /** Steers for itself, off the lanes: a patrol car in pursuit. */
  free=false
  /** Set while a collision has this vehicle off its line. */
  knock?:Knock
  stopId:number|null=null
  /** Metres still to back away for somebody shut in, then seconds to wait. */
  retreat=0
  hold=0
  pressed=0
  /** People standing or lying in the road for reasons of their own. */
  bodies:readonly Resident[]=[]
  /** A fight in the road, and how much room to leave it. */
  cordon?:Cordon
  private patience=0
  private past=0
  private next=0
  private dwell=0
  private stay=4.6
  /** The real stop just served, so as not to call there twice. */
  private served=0
  /** The line a town bus is on. */
  lineNo?:string
  /** How many have got on at this stop. */
  riders=0
  private clear=Infinity
  private reason:Halt|null=null
  private amber=new Map<number,boolean>()
  constructor(id:number,kind:Kind,lane:Lane,offset:number) {
    this.slot=this.id=id;this.kind=kind;this.lane=lane;this.offset=offset
    const next=lane.stops.findIndex(t=>t.at>=offset)
    this.next=next<0?0:next
    lane.place(this)
  }
  junctionGap=Infinity
  private arrivals=0
  private retry=0
  private parkedGap=Infinity
  /** The driver this one is standing behind or giving way to. */
  blocker?:TrafficCar
  private turn?:TrafficCar
  private shift=0
  /** How far the nose points off the lane while creeping round somebody. */
  private nose=0
  /** Nothing is coming the other way: the far lane may be borrowed. */
  borrow=false
  /** Vehicles stand along the right kerb where this car wants to pass. */
  tight=false
  private pathYaw=0
  /** Match the unshifted tyre path when a district re-samples its route.
   * The body keeps its actual heading and clearance throughout the handoff. */
  pathAnchor(){
    if(!this.shift)return this
    const yaw=this.pathYaw
    return {x:this.x-Math.cos(yaw)*this.shift,z:this.z+Math.sin(yaw)*this.shift,yaw}
  }
  /** Offset within this carriageway around parked vehicles. A clear passage
   * must fit the full body. Traffic on a two-way road may not cross the median. */
  parkClearance(parked:readonly ParkedVehicle[],dt:number) {
    this.parkedGap=Infinity
    if(!parked.length && this.shift===0 && !this.nose)return
    const {edge}=this.lane.samples[this.lane.index(this.offset)]
    const width=edge.road.width, body=dimensions[this.kind]
    const normal=laneOffset(edge.road)
    const person=parked.find(o=>o.onFoot&&(o.x-this.x)**2+(o.z-this.z)**2<22*22)
    const far=-width/2-normal+body.side+.08
    const right=edge.road.oneway?Math.min(0,far+(this.tight?bayRoom(edge.road):0)):-normal+body.side+.08-(person&&this.borrow?Math.max(0,Math.min(2.6,-normal+body.side+.08-far)):0)
    const left=width/2-normal-body.side-.08
    const ux=Math.sin(this.yaw),uz=Math.cos(this.yaw)
    let target=0, slope=0, boundLeft=left+.08, boundRight=right-.08
    for(const object of parked){
      if(object.seated || Math.abs(object.y-this.y)>1.67)continue
      const dx=object.x-this.x,dz=object.z-this.z
      if(dx*dx+dz*dz>1600)continue
      const gap=dx*ux+dz*uz,lateral=dx*uz-dz*ux
      const relative=object.yaw-this.yaw,cos=Math.abs(Math.cos(relative)),sin=Math.abs(Math.sin(relative))
      const other=vehicleFootprint(object)
      const along=Math.abs(gap)-body.half-other.half*cos-other.side*sin
      if(along>29 || along<0 && gap<0 && Math.abs(lateral)>width)continue
      const side=body.side+other.side*cos+other.half*sin+.115
      if(along<1.35&&!object.onFoot) {
        if(lateral>0)boundLeft=Math.min(boundLeft,lateral-side+.115)
        else boundRight=Math.max(boundRight,lateral+side-.115)
      }
      if(Math.abs(lateral)>=side)continue
      const shiftRight=lateral-side, shiftLeft=lateral+side
      const goRight=shiftRight>=right, goLeft=shiftLeft<=left
      if(!goRight && !goLeft) {
        if(gap>0)this.parkedGap=Math.min(this.parkedGap,Math.max(0,along-1.02))
        continue
      }
      const need=goRight && (!goLeft || lateral>=0)?shiftRight:shiftLeft
      const t=clamp((along-3.45)/13.5,0,1)
      const gain=1-t*t*(3-2*t)
      if(Math.abs(need*gain)>Math.abs(target)){
        target=need*gain
        slope=need*Math.sign(gap)*6*t*(1-t)/13.5
      }
    }
    // On a bend the room needed changes from step to step. What was given stays given until the tail is past.
    if(person&&(person.x-this.x)*ux+(person.z-this.z)*uz>-body.half-.5&&this.shift*target>=0&&Math.abs(this.shift)>Math.abs(target))target=this.shift
    // Wheels roll forward: at a crawl a car cannot slide sideways past somebody.
    const rate=person?Math.min(1.86,Math.max(0,this.speed)*.62):1.86,before=this.shift
    this.shift+=clamp(target-this.shift,-rate*dt,rate*dt)
    const heading=person?rate>.05&&dt>0?Math.atan((this.shift-before)/(Math.max(this.speed,.1)*dt)):this.nose:0
    this.nose+=clamp(heading-this.nose,-1.5*dt,1.5*dt)
    if(person)slope=0
    // Beside a parked car the nose comes round no faster, only less far.
    this.pathYaw=this.yaw
    this.x+=uz*this.shift;this.z-=ux*this.shift
    const spare=Math.max(0,Math.min(boundLeft-this.shift,this.shift-boundRight)-.072)/body.half
    if(this.nose)this.nose=clamp(this.nose,-Math.max(spare,Math.abs(this.nose)-2*dt),Math.max(spare,Math.abs(this.nose)-2*dt))
    this.yaw=wrap(this.yaw+clamp(Math.atan(slope),-spare,spare)+(this.nose||0))
  }
  /** Whether this driver could back away just now. */
  get canBack(){const k=this.knock;return !this.free&&(!k||!k.hard&&!k.fallen&&!k.vx&&!k.vz&&!k.spin&&Math.hypot(k.x,k.z)<1.5&&Math.abs(k.yaw)<.25)&&!this.pickup&&!this.dwell&&this.kind!=='bus'&&this.speed<.1&&this.offset>dimensions[this.kind].half+7}
  /** Back along the lane. False where that would touch somebody. */
  back(dt:number,parked:readonly ParkedVehicle[],free:(pose:TrafficCar)=>boolean){
    const by=Math.min(this.retreat,1.8*dt),pose:TrafficCar=Object.assign(Object.create(TrafficCar.prototype),this)
    if(this.knock)pose.knock={...this.knock}
    pose.offset-=by;if(pose.knock)rejoin(pose,by)
    this.lane.place(pose);pose.parkClearance(parked,dt)
    this.stoppedFor='player'
    if(!free(pose)){this.speed=0;return false}
    this.offset-=by;this.distance-=by;this.retreat=Math.max(0,this.retreat-by)
    if(this.knock)rejoin(this,by)
    this.lane.place(this);this.parkClearance(parked,dt)
    this.speed=this.retreat?-1.8:0
    if(!this.retreat)this.hold=3.5
    return true
  }
  private replaceOffscreen(dt:number,player:RoadUser,fleet:TrafficCar[]) {
    if(this.lane.loop || this.stoppedFor!=='end' || this.speed>0)return
    this.retry-=dt
    if(this.retry>0)return
    this.retry=2
    if(Math.hypot(this.x-player.x,this.z-player.z)<115)return
    let score=Infinity,nearest=0
    for(const p of this.lane.samples) {
      const d=(p.x-player.x)**2+(p.z-player.z)**2
      if(d<score){nearest=p.s;score=d}
    }
    const at=Math.max(6,nearest-168)
    const p=this.lane.samples[this.lane.index(at)]
    if(this.lane.cidade&&!cidadePickup(this.lane.cidade,at,dimensions[this.kind]))return
    if(this.offset-at<118 || Math.hypot(p.x-player.x,p.z-player.z)<115 ||
      fleet.some(c=>Math.hypot(c.x-p.x,c.z-p.z)<13))return
    // This is a new vehicle identity. Neither end of the handoff is in the near field.
    this.id=20_000_000_000+hash(this.slot,++this.arrivals)
    this.offset=at;this.distance=0;this.shift=0;this.stoppedFor=null
    this.lane.place(this)
  }
  /** Special junction paths keep their own limits until the body is clear. */
  get canContinue(){
    const lane=this.lane,{half}=dimensions[this.kind]
    return !lane.loop&&!this.pickup&&this.kind!=='bus'&&
      (!lane.box||this.offset-half>lane.box.exit)&&
      (!lane.cidade||cidadeGap(lane.cidade,this.offset,dimensions[this.kind])===Infinity)
  }
  private ahead(at:number) {
    const gap=at-this.offset
    return this.lane.loop?modulo(gap,this.lane.metres):gap
  }
  private stop(gap:number,reason:Halt) {
    if(gap<this.clear){this.clear=Math.max(0,gap);this.reason=reason}
  }
  /** Wait for a brawl or somebody lying in the lane. Nobody waits for ever:
   * after a while, sooner out of the player's sight, the driver goes round. */
  private minded(dt:number,player:RoadUser){
    if(this.past>0){this.past-=dt;return}
    const before=this.clear
    if(this.cordon)this.holdOff(this.cordon)
    for(const p of this.bodies)if((p.x-this.x)**2+(p.z-this.z)**2<26*26)this.obstacle(p,.3,.3,'pedestrian')
    if(this.clear<before&&this.speed<.05)this.patience+=dt
    else this.patience=Math.max(0,this.patience-dt)
    const far=(player.x-this.x)**2+(player.z-this.z)**2>40*40
    if(this.patience>(this.cordon?120:far?10:45)){this.patience=0;this.past=6;this.clear=before}
  }
  /** Pull up short of a brawl. Whoever is inside already drives on out of it. */
  private holdOff({x,z,r}:Cordon){
    const near=Math.hypot(this.x-x,this.z-z)
    if(near<=r||near>r+34)return
    const lane=this.lane,half=dimensions[this.kind].half
    for(let i=lane.index(this.offset)+1;i<lane.samples.length;i++){
      const q=lane.samples[i]!,gap=q.s-this.offset
      if(gap>40)return
      if(Math.hypot(q.x-x,q.z-z)<r){this.stop(gap-half-.4,'pedestrian');return}
    }
  }
  private obstacle(p:Pose,side:number,half:number,why:Halt,room=.84) {
    if(Math.abs(p.y-this.y)>1.67)return
    const dx=p.x-this.x,dz=p.z-this.z
    if(dx*dx+dz*dz>1600)return
    const ux=Math.sin(this.yaw), uz=Math.cos(this.yaw)
    const forward=dx*ux+dz*uz
    if(forward<0)return
    const own=dimensions[this.kind], turn=p.yaw-this.yaw
    const c=Math.abs(Math.cos(turn)), s=Math.abs(Math.sin(turn))
    const width=side*c+half*s, length=half*c+side*s
    if(Math.abs(dx*uz-dz*ux)>own.side+width+.23)return
    this.stop(forward-own.half-length-room,why)
  }
  // The lane graph cannot describe two approaches that converge several
  // metres before their shared end node. Check the oriented footprint along
  // the actual curved route against each neighbouring vehicle.
  private yieldAlongPath(other:TrafficCar) {
    const dx=other.x-this.x,dz=other.z-this.z
    if(dx*dx+dz*dz>900 || Math.abs(other.y-this.y)>3.2)return
    const a=dimensions[this.kind],b=dimensions[other.kind]
    const bx=Math.sin(other.yaw),bz=Math.cos(other.yaw)
    // Two courteous drivers can stop for each other at a merge. The one whose
    // path really clears the other body goes, inside the usual comfort margin.
    // It keeps that turn until it is through, or it would stop again at once.
    if(this.turn===other&&(other.speed>.5||dx*dx+dz*dz>400))this.turn=undefined
    if(this.speed<.05&&other.speed<.05&&other.blocker===this&&other.turn!==this)this.turn=other
    const settled=this.turn===other
    if(settled&&dx*Math.sin(this.yaw)+dz*Math.cos(this.yaw)<0)return
    const margin=settled?.05:.22,buffer=settled?.12:1.08
    const end=Math.min(this.offset+4+this.speed*this.speed/6.15,this.offset+this.clear+1.2)
    const samples=this.lane.samples
    const first=this.lane.index(this.offset)+1
    for(let i=first;i<first+38;i++) {
      const wrap=i>=samples.length
      if(wrap && !this.lane.loop)break
      const p=samples[wrap?i-samples.length+1:i]
      const at=p.s+(wrap?this.lane.metres:0)
      if(at>end)break
      const x=p.x-other.x,z=p.z-other.z
      const sum=a.half+b.half+1.7
      if(x*x+z*z>sum*sum || Math.abs(other.y-p.y)>1.67)continue
      const ax=Math.sin(p.yaw),az=Math.cos(p.yaw)
      const cos=Math.abs(ax*bx+az*bz),sin=Math.abs(ax*bz-az*bx)
      if(Math.abs(x*ax+z*az)>a.half+cos*b.half+sin*b.side+margin ||
         Math.abs(x*az-z*ax)>a.side+cos*b.side+sin*b.half+margin ||
         Math.abs(x*bx+z*bz)>b.half+cos*a.half+sin*a.side+margin ||
         Math.abs(x*bz-z*bx)>b.side+cos*a.side+sin*a.half+margin)continue
      const gap=at-this.offset-buffer
      if(gap<this.clear)this.blocker=other
      this.stop(gap,'vehicle')
      return
    }
  }
  /** A green signal does not reserve space in a blocked exit. Sample the
   * actual tyre path through the box up to a full vehicle length beyond it.
   * Once committed, ordinary obstacle and pedestrian braking still wins. */
  private holdForExit(player:RoadUser,fleet:TrafficCar[],parked:readonly ParkedVehicle[]){
    const box=this.lane.box
    if(!box)return
    const body=dimensions[this.kind],gap=box.bar-this.offset-body.half
    if(gap<-.06||gap>30)return
    const samples=this.lane.samples
    const last=this.lane.index(box.exit+2*body.half+1.4)
    const p=samples[box.first]
    const occupied=(v:Omit<Pose,'speed'>,size:{half:number;side:number})=>{
      const dx=v.x-p.x,dz=v.z-p.z
      if(dx*dx+dz*dz>55*55||Math.abs(v.y-p.y)>1.67)return false
      for(let i=box.first;i<=last;i++){
        const q=samples[i],x=v.x-q.x,z=v.z-q.z
        if(x*x+z*z>49)continue
        const ux=Math.sin(q.yaw),uz=Math.cos(q.yaw),angle=v.yaw-q.yaw
        const u=Math.abs(Math.cos(angle)),w=Math.abs(Math.sin(angle))
        if(Math.abs(x*ux+z*uz)<=u*size.half+w*size.side+.35&&
           Math.abs(x*uz-z*ux)<=u*size.side+w*size.half+body.side+.22)return true
      }
      return false
    }
    if((player.driving&&Math.abs(player.speed)<1.25&&occupied(player,vehicleFootprint(player)))||
       fleet.some(c=>c!==this&&c.speed<1.25&&occupied(c,dimensions[c.kind]))||
       parked.some(c=>!c.seated&&occupied(c,vehicleFootprint(c))))this.stop(gap,'junction')
  }

  /** Queue before a crossing, not across it, when there is no room beyond. */
  private keepZebraClear(half:number){
    if(this.clear===Infinity||!this.lane.crosswalks.size)return
    const rest=this.clear
    for(const s of this.lane.crosswalks.values()){
      const gap=this.ahead(s),before=gap-half-1.72
      if(before>=-.06&&Math.abs(gap-rest)<half+1.6)this.stop(before,this.reason!)
    }
  }

  /** Whether the next step would bring the bodywork over somebody standing
   * clear of it now. One already under it is left room to come free. */
  private sweeps(p:Position&{y?:number},moved:number,parked:readonly ParkedVehicle[],dt:number){
    if(p.y!==undefined&&Math.abs(p.y-this.y)>1.6)return false
    const body=vehicleFootprint(this)
    const depth=(q:Position&{yaw:number})=>{
      const dx=p.x-q.x,dz=p.z-q.z,s=Math.sin(q.yaw),c=Math.cos(q.yaw)
      return Math.min(body.side+.36-Math.abs(dx*c-dz*s),body.half+.36-Math.abs(dx*s+dz*c))
    }
    const now=depth(this)
    const pose:TrafficCar=Object.assign(Object.create(TrafficCar.prototype),this)
    pose.offset+=moved
    if(this.lane.loop&&pose.offset>=this.lane.metres)pose.offset-=this.lane.metres
    this.lane.place(pose);pose.parkClearance(parked,dt)
    const next=depth(pose)
    return next>0&&next>now+1e-6
  }
  advance(dt:number,player:RoadUser,people:Resident[],fleet:TrafficCar[],parked:readonly ParkedVehicle[]) {
    // A parked pickup still blocks all other road users. Its own steering and
    // reason to stop must stay latched as the player walks around the bonnet.
    if(this.pickup&&this.stoppedFor==='hail'&&this.speed===0)return
    if(this.dwell>0) {
      this.dwell=Math.max(0,this.dwell-dt)
      this.door=Math.min(1,this.dwell/.78,(this.stay-this.dwell)/.78)
      if(!this.dwell){this.stopId=null;this.stoppedFor=null}
      return
    }
    this.clear=Infinity;this.reason=null;this.blocker=undefined
    const body=dimensions[this.kind]
    const arrival=this.kind!=='bus'?undefined:this.lane.loop?this.lane.stops[this.next]:this.lane.stops.find(t=>t.id!==this.served&&t.at>this.offset-.05)
    if(arrival)this.stop(this.ahead(arrival.at),'stop')
    if(this.parkedGap<Infinity)this.stop(this.parkedGap,'vehicle')
    if(this.junctionGap<Infinity)this.stop(this.junctionGap,'junction')
    if(!this.lane.loop)this.stop(this.lane.metres-this.offset-body.half-this.lane.endBuffer,'end')
    for(const control of this.lane.controls) {
      const gap=this.ahead(control.at)-body.half-(control.margin??2.12)
      const {state:light,id}=control.signal
      if(light!=='amber'||gap<-.06)this.amber.delete(id)
      if(gap<-.06 || light==='green')continue
      if(light==='amber'){
        // Decide once at the onset. Recomputing as the driver approaches
        // can turn a comfortable stop into a dash through a late amber.
        if(!this.amber.has(id))this.amber.set(id,gap<this.speed*this.speed/7.6+.16*this.speed)
        if(this.amber.get(id)&&this.speed>.1)continue
      }
      this.stop(gap,'signal')
    }
    this.holdForExit(player,fleet,parked)
    for(const leader of fleet) {
      if(leader===this||lies(leader))continue
      if(leader.lane!==this.lane){this.yieldAlongPath(leader);continue}
      const ahead=this.ahead(leader.offset)
      if(ahead<0 || ahead>46)continue
      // Reserve the swept length of both vehicles, including oblique junction turns.
      this.stop(ahead-1.29*(body.half+dimensions[leader.kind].half)-2.15,'vehicle')
    }
    const other=vehicleFootprint(player)
    const round=!player.driving&&parked.some(o=>o.onFoot),standing=!player.driving&&!this.pickup&&!this.lane.loop&&Math.abs(player.speed)<.3
    // Room to steer out again is left before somebody who stands in the road.
    this.obstacle(player,player.driving?other.side:.29,player.driving?other.half:.29,'player',round?.3:standing?this.kind==='bus'?4.4:3.4:.84)
    const doorGap=player.exitArea?.approach(this)
    if(doorGap!==undefined)this.stop(doorGap,'player')
    for(const person of people){
      if(person.activity!=='cross')continue
      const crossing=this.lane.crosswalks.get(person.crossingId!)
      if(this.lane.cidade&&person.plan.cidade){
        const gap=cidadeGap(this.lane.cidade,this.offset,body)
        if(gap>=-.06)this.stop(gap,'pedestrian')
        else this.obstacle(person,.34,.34,'pedestrian')
      }else if(crossing===undefined)this.obstacle(person,.34,.34,'pedestrian')
      else {
        // Reserve the entire zebra, including when a turning driver's present
        // heading does not yet intersect the pedestrian.
        const gap=this.ahead(crossing)-body.half-1.72
        if(gap>=-.06)this.stop(gap,'pedestrian')
      }
    }
    if(this.bodies.length||this.cordon)this.minded(dt,player)
    this.keepZebraClear(body.half)
    const pickup=this.kind==='bus'?undefined:this.pickup
    const remaining=pickup?Math.max(0,pickup.at-this.distance):Infinity
    const open=this.clear,panic=!!pickup&&pickup.rate>6.7
    if(pickup)this.stop(remaining,'hail')
    const creep=round&&(player.x-this.x)**2+(player.z-this.z)**2<13*13&&(player.x-this.x)*Math.sin(this.yaw)+(player.z-this.z)*Math.cos(this.yaw)>-3?2.6:Infinity
    const target=Math.min(this.limit,creep,Math.sqrt(6.7*open),pickup?Math.sqrt(pickup.rate*remaining):Infinity)
    this.speed=clamp(target,this.speed-(panic?9:4.2)*dt,this.speed+2.1*dt)
    this.stoppedFor=target<this.limit?this.reason:null
    let moved=Math.min(this.speed*dt,this.clear)
    // Sub-millimetre tolerance at the moving door prevents a jump to
    // zero speed one tick before the ordinary braking curve finishes.
    const reached=this.clear-moved<(doorGap===this.clear ? .0004 : .004)
    if(reached)moved=this.clear
    // The approach gap assumes the current heading. A parked-car
    // avoidance shift or a bend can still steer sideways into the door.
    // Evaluate that one step on an isolated pose before advancing the
    // odometer, boarding state or the route cursor.
    if(player.exitArea&&(this.x-player.x)**2+(this.z-player.z)**2<9*9){
      const pose:TrafficCar=Object.assign(Object.create(TrafficCar.prototype),this)
      pose.offset+=moved
      if(this.lane.loop&&pose.offset>=this.lane.metres)pose.offset-=this.lane.metres
      this.lane.place(pose)
      pose.parkClearance(parked,dt)
      if(player.exitArea.vehicle(pose)){
        this.speed=0;this.stoppedFor='player'
        return
      }
    }
    // A turning car sweeps its flank over places its path never crosses.
    if(moved>0&&!player.driving&&Math.abs(player.x-this.x)<8&&Math.abs(player.z-this.z)<8&&this.sweeps(player,moved,parked,dt)){
      this.speed=0;this.stoppedFor='player'
      return
    }
    if(reached){
      this.speed=0
      this.stoppedFor=this.reason
      if(this.reason==='stop' && arrival) {
        this.dwell=this.stay=this.lane.loop?4.6:9.5
        this.stopId=arrival.id;this.riders=0
        if(this.lane.loop)this.next=(this.next+1)%this.lane.stops.length
        else this.served=arrival.id
      }
    }
    this.offset+=moved;this.distance+=moved
    if(this.offset>=this.lane.metres && this.lane.loop) {
      this.offset-=this.lane.metres
      this.lap++
    }
    if(this.knock)rejoin(this,moved)
    this.lane.place(this)
    this.replaceOffscreen(dt,player,fleet)
    this.parkClearance(parked,dt)
  }
}

const roma=170528195
// The live street is a moving neighbourhood around the player.
const capacity=9,arriving=118,leaving=118,reach=205
type Activity='stand'|'walk'|'browse'|'avoid'|'wait'|'cross'|'queue'|'board'
export type WalkPlan={
  id:number; kind:'walk'|'cross'|'platform'; x:number; z:number
  ux:number; uz:number; length:number; min:number; max:number; score:number
  crossingId?:number; stopId?:number; signal?:TrafficSignal; roma?:boolean
  cidade?:boolean; blockedExits?:[boolean,boolean]
  /** Beside open water. */
  shore?:boolean
  /** Too short and cut off to walk up and down: people only stand about there. */
  still?:boolean
  /** People waiting for the bus: how many, and the side of the line the pavement is on. */
  halt?:{stop:number;count:number;inward:number}
  /** A few steps between two footways, with where each end of them leads. */
  bridge?:{back:Footing;on:Footing}
}
type Way={plan:WalkPlan;direction:number;room?:number}
/** A place on a footway and the way somebody faces there. */
export type Footing={plan:WalkPlan;progress:number;direction:number;home:number;side?:number}
export interface StreetObstacle {
  /** A railing somebody may lean on. */
  rail?: boolean
  x:number;z:number;width:number;depth:number;yaw:number;base?:number;height?:number
}

// Narrow rows keep the coastline's polygon test independent of island size.
function shoreline(d:District,focus:Position) {
  const land=d.land.map(polygon=>{
    const rows=new Map<number,{x:number;z:number;dx:number;dz:number}[]>()
    const points=polygon.points
    for(let i=0,j=points.length-1;i<points.length;j=i++){
      const [ax,az]=points[j], [bx,bz]=points[i]
      if(az===bz)continue
      const lo=Math.floor(Math.max(focus.z-240,Math.min(az,bz))/12)
      const hi=Math.floor(Math.min(focus.z+240,Math.max(az,bz))/12)
      const line={x:ax,z:az,dx:bx-ax,dz:bz-az}
      for(let k=lo;k<=hi;k++){
        let row=rows.get(k)
        if(!row)rows.set(k,row=[])
        row.push(line)
      }
    }
    return rows
  })
  return (x:number,z:number)=>{
    if(!land.length)return true
    const k=Math.floor(z/12)
    for(const rows of land){
      const row=rows.get(k)
      if(!row)continue
      let inside=false
      for(const p of row) {
        if((p.z>z)!==(p.z+p.dz>z) && x<p.x+p.dx*(z-p.z)/p.dz)inside=!inside
      }
      if(inside)return true
    }
    return false
  }
}

function walkable(d:District,fixtures:readonly StreetObstacle[],focus:Position,alt:Elevations) {
  // Index only the active area. Some OSM ways extend kilometres beyond the camera tile.
  type Block=(x:number,z:number,exception?:number,flatStart?:number)=>boolean
  const grid=new Map<number,Block[]>(), onLand=shoreline(d,focus)
  const pavedJunction=sunJunction(d.roads,alt)
  const cell=(n:number)=>Math.floor(n/12)
  function add(x0:number,z0:number,x1:number,z1:number,blocked:Block) {
    const loX=cell(Math.max(x0,focus.x-240)), hiX=cell(Math.min(x1,focus.x+240))
    const loZ=cell(Math.max(z0,focus.z-240)), hiZ=cell(Math.min(z1,focus.z+240))
    for(let x=loX;x<=hiX;x++)for(let z=loZ;z<=hiZ;z++) {
      const key=x*65536+z
      let list=grid.get(key)
      if(!list)grid.set(key,list=[])
      list.push(blocked)
    }
  }
  for(const b of [...d.buildings.filter(b=>b.base<2.1&&!isCanopy(b)),...d.water]) {
    let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity
    for(const [x,z] of b.points){x0=Math.min(x,x0);x1=Math.max(x,x1);z0=Math.min(z,z0);z1=Math.max(z,z1)}
    add(x0-.39,z0-.39,x1+.39,z1+.39,(x,z)=>{
      if(x<x0-.39 || x>x1+.39 || z<z0-.39 || z>z1+.39)return false
      // Under a house on pillars; its own pillars and shops are among the fixtures.
      if(arcadeFloor(x,z,true)!==undefined)return false
      if(contains(x,z,b.points))return true
      for(let i=0,j=b.points.length-1;i<b.points.length;j=i++)
        if(projectToSegment(x,z,b.points[j],b.points[i]).distance<.39)return true
      return false
    })
  }
  for(const r of d.roads) {
    const radius=r.width/2+.39
    for(let i=1;i<r.points.length;i++) {
      const a=r.points[i-1],b=r.points[i]
      const ya=alt.get(r.nodes[i-1])??0,yb=alt.get(r.nodes[i])??0
      if(Math.min(ya,yb)>2.2 || Math.max(ya,yb)<-2.2)continue
      const x0=Math.min(a[0],b[0])-radius,x1=Math.max(a[0],b[0])+radius
      const z0=Math.min(a[1],b[1])-radius,z1=Math.max(a[1],b[1])+radius
      add(x0,z0,x1,z1,(x,z,exception,flatStart)=>{
        if(r.id===exception || x<x0 || x>x1 || z<z0 || z>z1)return false
        const p=projectToSegment(x,z,a,b)
        // Only a validated continuation may use its actual flat road end.
        // The general capsule cap otherwise covers the preceding crosswalk.
        if(i===1&&r.id===flatStart&&p.t===0)return false
        return p.distance<radius && Math.abs(mix(ya,yb,p.t))<2.2
      })
    }
  }
  for(const f of fixtures) {
    if((f.base??0)>2.2||(f.height??1)<=0)continue
    const cos=Math.cos(f.yaw),sin=Math.sin(f.yaw)
    const side=f.width/2+.38, half=f.depth/2+.38, radius=Math.hypot(side,half)
    add(f.x-radius,f.z-radius,f.x+radius,f.z+radius,(x,z)=>{
      const dx=x-f.x,dz=z-f.z
      return Math.abs(dx*cos-dz*sin)<side && Math.abs(dx*sin+dz*cos)<half
    })
  }
  return (x:number,z:number,exception?:number,flatStart?:number)=>{
    if(Math.abs(x-focus.x)>240 || Math.abs(z-focus.z)>240 || !onLand(x,z))return false
    // The four one-way ribbons enclose asphalt, not a walkable median.
    // A mapped crossing still gets its normal single-road exemption.
    if(pavedJunction&&exception===undefined&&onSunJunction(x,z))return false
    const list=grid.get(cell(x)*65536+cell(z))
    if(list)for(const blocked of list)if(blocked(x,z,exception,flatStart))return false
    return true
  }
}

/** The houses rarely stand square to the road, so a narrow pavement widens and
 * narrows along the way. Find the straight line, at a slight angle to the kerb,
 * that stays open longest. (x,z) is on the kerb and the offsets lead away from it. */
const bands=Array.from({length:14},(_,i)=>.45+i*.17)
function slanted(x:number,z:number,ux:number,uz:number,side:number,steps:number,clear:(x:number,z:number)=>boolean){
  const nx=uz*side,nz=-ux*side,rows=Math.floor(steps/2)+1
  const open=Array.from({length:rows},(_,k)=>bands.map(o=>clear(x+ux*k+nx*o,z+uz*k+nz*o)))
  let best=6,pair:[number,number]|undefined
  for(let a=0;a<bands.length;a++)for(let b=0;b<bands.length;b++){
    let start=0
    for(let k=0;k<rows;k++){
      if(!open[k][Math.round(a+(b-a)*k/Math.max(1,rows-1))])start=k+1
      else if(k-start>best){best=k-start;pair=[a,b]}
    }
  }
  if(!pair)return
  const length=Math.max(1,rows-1),drift=(bands[pair[1]]-bands[pair[0]])/length,scale=Math.hypot(1,drift)
  const line={x:x+nx*bands[pair[0]],z:z+nz*bands[pair[0]],ux:(ux+nx*drift)/scale,uz:(uz+nz*drift)/scale,lo:0,hi:0}
  // Between two samples a post can still stand in the way.
  let start=0
  for(let k=0;k<=steps;k++){
    if(!clear(line.x+line.ux*k*.5,line.z+line.uz*k*.5))start=k+1
    else if(k-start>line.hi-line.lo){line.lo=start;line.hi=k}
  }
  return line
}
/** The odd few metres of room on a pavement too narrow or too broken to walk along:
 * by a door, between two planters. Lengths are in half metres from the start. */
export function nooks(x:number,z:number,ux:number,uz:number,side:number,steps:number,clear:(x:number,z:number)=>boolean){
  const nx=uz*side,nz=-ux*side
  let found:{o:number;lo:number;hi:number}[]=[],most=0
  for(const o of bands){
    const runs:{o:number;lo:number;hi:number}[]=[];let start=0,sum=0
    for(let k=0;k<=steps+1;k++){
      if(k<=steps&&clear(x+ux*k*.5+nx*o,z+uz*k*.5+nz*o))continue
      if(k-1-start>=6){runs.push({o,lo:start,hi:k-1});sum+=k-1-start}
      start=k+1
    }
    if(sum>most){most=sum;found=runs}
  }
  return found.map(({o,lo,hi})=>({x:x+ux*lo*.5+nx*o,z:z+uz*lo*.5+nz*o,ux,uz,length:(hi-lo)*.5}))
}
/** On a pavement too deep for one line of walkers, most people keep to the shop
 * fronts. x,z is the kerb; the way runs beside the wall, the furniture between. */
export function frontWalk(x:number,z:number,ux:number,uz:number,side:number,length:number,clear:(x:number,z:number)=>boolean,housed:(x:number,z:number)=>boolean){
  const nx=uz*side,nz=-ux*side
  for(const at of [.5,.3,.7]){
    let wall=0
    for(let o=2;o<17&&!wall;o+=.5)if(housed(x+ux*length*at+nx*o,z+uz*length*at+nz*o))wall=o
    if(wall<7.4)continue
    for(const back of [1.9,2.5,3.1]){
      const o=wall-back,px=x+nx*o,pz=z+nz*o,steps=Math.floor(length*2)
      let start=0,lo=0,hi=0
      for(let k=0;k<=steps;k++){
        if(!clear(px+ux*k*.5,pz+uz*k*.5))start=k+1
        else if(k-start>hi-lo){lo=start;hi=k}
      }
      if(hi-lo<24)continue
      const room=(way:number)=>[1.04,.75,.5].find(w=>{for(let k=lo;k<=hi;k+=2)if(!clear(px+ux*k*.5+uz*way*w,pz+uz*k*.5-ux*way*w))return false;return true})??0
      return {x:px+ux*lo*.5,z:pz+uz*lo*.5,ux,uz,length:(hi-lo)*.5,min:-room(-1),max:room(1)}
    }
  }
}
function* plans(d:District,signals:TrafficSignal[],stops:ShuttleStop[],focus:Position,fixtures:readonly StreetObstacle[],alt:Elevations,cidade:boolean,prior?:Resident,keep?:(clear:(x:number,z:number)=>boolean)=>void,peopled=false) {
  const local=d.roads.some(r=>r.id===roma)
  // Older views supply only generic avenue obstacles. Recover the small
  // furniture footprints from the same placement plan, without a renderer.
  if(local){
    const sites=furnishingPlan(d.buildings)
    if(sites.length&&!fixtures.some(b=>b.x===sites[0].x&&b.z===sites[0].z)){
      const furniture=sites.map(p=>{
        const w=(p.kind==='post'||p.kind==='meter'||p.kind==='arm'?.22:p.kind==='sapling'||p.kind==='cabinet'?.94:.5)*p.size
        return {x:p.x,z:p.z,width:w,depth:w,yaw:p.yaw}
      })
      fixtures=[...fixtures,...furniture]
    }
  }
  const clear=walkable(d,fixtures,focus,alt), routes:WalkPlan[]=[]
  keep?.(clear)
  const crossingIds=new Map(d.crossings.map(c=>[c.id,c]))
  const homes=peopled?d.buildings.filter(b=>!isCanopy(b)&&b.points.some(p=>Math.hypot(p[0]-focus.x,p[1]-focus.z)<190)).map(b=>{const xs=b.points.map(p=>p[0]),zs=b.points.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs)
    return (x:number,z:number)=>x>x0&&x<x1&&z>z0&&z<z1&&contains(x,z,b.points)}):[]
  const housed=(x:number,z:number)=>homes.some(t=>t(x,z))
  const found=new Set<number>()
  const ranking=(x:number,z:number)=>Math.hypot(x-focus.x,z-focus.z)
  if(cidade){
    const {x,z,ux,uz,length}=cidadeWalk
    // A newly streamed fixture cannot make someone disappear from a live
    // crossing. Mark which shore is still reachable from their current pose.
    const inFlight=prior?.plan.cidade&&prior.activity==='cross'
    const at=prior?(prior.x-x)*ux+(prior.z-z)*uz:0
    let west=!clear(x,z),east=!clear(x+ux*length,z+uz*length)
    for(let i=0;i<=180;i++){
      const s=length*i/180
      if(clear(x+ux*s,z+uz*s,cidadeApproach,cidadeNext))continue
      if(s<=at+.05)west=true
      if(s>=at-.05)east=true
    }
    if(inFlight||!west&&!east){
      found.add(cidadeNode)
      routes.push({...cidadeWalk,cidade:true,id:hash(cidadeNode,47),kind:'cross',crossingId:cidadeNode,
        blockedExits:west||east?[west,east]:undefined,min:0,max:0,score:ranking(x,z)-300})
    }
  }
  for(const stop of stops) {
    // The default queue would be inside bay B7. Wait just beyond the row
    // on the lowered kerb and board the same bus at its unmodified stop.
    const bay=local&&stop.id===hash(roma,73)?cuts.north.find(c=>c.garage):undefined
    const x=bay?.low??stop.x,z=bay?roadEdge(x,'north')-.5:stop.z
    if(!clear(x,z) || ranking(x,z)>202)continue
    routes.push({id:hash(stop.id,98),kind:'platform',stopId:stop.id,x,z,
      ux:-Math.cos(stop.yaw),uz:Math.sin(stop.yaw),length:1.56,min:0,max:0,score:-500})
  }
  function westShopWalks(r:Road,side:number){
    // Four clear runs retain the shoulder beside each door. Use the same
    // aisle as a player on foot, not the traffic centreline plus an offset.
    const line=side>0?-14.39:7.04
    for(const [a,b] of [[-131,-109],[-106,-94],[-89,-67],[-63,-47],[-46,-29]]){
      const gap=ranking((a+b)/2,line)
      if(gap>178)continue
      let first=a,lo=a,hi=a
      for(let x=a;x<=b;x+=.125){
        if(!clear(x,line))first=x+.125
        else if(x-first>hi-lo){lo=first;hi=x}
      }
      if(hi-lo<6.5)continue
      const drift=(offset:number)=>{
        for(let at=lo;at<=hi;at+=.25)if(!clear(at,line-offset))return 0
        return offset
      }
      routes.push({id:hash(r.id,hash(-a,side+2)),kind:'walk',x:lo,z:line,ux:1,uz:0,length:hi-lo,
        min:drift(-.39),max:drift(.39),score:gap<15?gap-30:gap+3,roma:true})
    }
  }
  /** Houses close behind, and no mapped footpath already doing the same. */
  const beside=(x:number,z:number,nx:number,nz:number)=>{
    let wall=false
    for(let o=.5;o<15&&!wall;o+=.5)wall=housed(x+nx*o,z+nz*o)
    return wall&&!tracks.some(([a,b])=>projectToSegment(x,z,a,b).distance<2.5)
  }
  const tracks=peopled?d.paths.flatMap(p=>p.points.slice(1).map((b,i)=>[p.points[i]!,b] as const)).filter(([a,b])=>projectToSegment(focus.x,focus.z,a,b).distance<190):[]
  function segments(r:Road,side:number) {
    // The map's "no walking" is about the carriageway. Where houses line such a
    // street its pavements are walked like any other.
    const lined=peopled&&side!==0&&['no','use_sidepath'].includes(r.foot)&&['residential','unclassified','tertiary','secondary','primary'].includes(r.kind)
    if(r.bridge || r.tunnel || r.layer!==0 || !lined&&['no','private','use_sidepath'].includes(r.foot) ||
      ['no','private','permit','agricultural'].includes(r.access) ||
      ['construction','proposed','trunk','motorway','steps','cycleway','busway'].includes(r.kind))return
    const west=side!==0&&mappedWest(r)
    if(west)westShopWalks(r,side)
    for(let i=1;i<r.points.length;i++) {
      const a=r.points[i-1],b=r.points[i],len=Math.hypot(b[0]-a[0],b[1]-a[1])
      if(len<.01 || projectToSegment(focus.x,focus.z,a,b).distance>180)continue
      const ux=(b[0]-a[0])/len,uz=(b[1]-a[1])/len
      const marker=side>0&&!lined?crossingIds.get(r.nodes[i-1]):undefined
      if(marker && !found.has(marker.id) && r.width<=11.5) {
        const h=west?Math.max(3.89,westEdge(a[0],'south')+1.56):r.width/2+1.53
        const length=west?h+westEdge(a[0],'north')+1.67:h*2
        const x=marker.p[0]-uz*h,z=marker.p[1]+ux*h
        const signal=signals.find(s=>(s.crossingId??s.markerId)===marker.id)
        if(clear(x,z) && clear(x+uz*length,z-ux*length) && clear(...marker.p,r.id)){
          found.add(marker.id)
          routes.push({id:hash(marker.id,47),kind:'cross',x,z,ux:uz,uz:-ux,length,min:0,max:0,signal,
            crossingId:marker.id,score:ranking(x,z)-(signal?350:200)})
        }
      }
      if(west||len<10)continue
      const span=len/Math.ceil(len/36), offset=side*(r.width/2+1.91)
      for(let j=0;j<len-.01;j+=span) {
        const id=hash(r.id,hash(i,Math.round(j)*3+side+1))
        const x0=a[0]+ux*(j+1.16)+uz*offset,z0=a[1]+uz*(j+1.16)-ux*offset
        const mid=ranking(x0+ux*span*.5,z0+uz*span*.5)
        if(mid>178)continue
        if(r.id===roma&&side){
          // The OSM centreline omits the indented parking rows. Follow the
          // built pavement between the shop fronts and the actual kerb.
          const north=side>0,edge=north?'north':'south',centre=x0+span*.5
          const west=north&&centre<38
          // The flower shop and third lobby frame the street-facing walk.
          const start=west?26.54:x0,end=west?36.79:x0+span-2.32
          const line=north?(west?-9.69:centre<65?-11.5:-9.6):facadeZ(centre,edge)-.54
          let first=start,lo=start,hi=start
          for(let u=start;u<=end;u+=.125){
            if((roadEdge(u,edge)-line)*side<.45||(line-facadeZ(u,edge))*side<.45||
                !clear(u,line))first=u+.125
            else if(u-first>hi-lo){lo=first;hi=u}
          }
          // Reopened nearby paths compete equally with retained neighbours.
          const gap=ranking((lo+hi)*.5,line)
          if(hi-lo>=7)routes.push({id,kind:'walk',x:west?hi:lo,z:line,ux:west?-1:1,uz:0,
            length:hi-lo,min:0,max:0,score:gap<12?gap-55:gap,roma:true})
          continue
        }
        // Trim a blocked section. Never draw a walking segment through a shop corner.
        const steps=Math.floor((span-2.32)*2)
        let from={x:x0,z:z0,ux,uz},start=0,lo=0,hi=0
        for(let k=0;k<=steps;k++){
          if(!clear(x0+ux*k*.5,z0+uz*k*.5))start=k+1
          else if(k-start>hi-lo){lo=start;hi=k}
        }
        if(peopled&&side&&hi-lo<steps*.8&&mid<120){
          const line=slanted(x0-uz*side*1.91,z0+ux*side*1.91,ux,uz,side,steps,clear)
          if(line&&line.hi-line.lo>Math.max(13,hi-lo+8)){from=line;lo=line.lo;hi=line.hi}
        }
        if(peopled&&side&&mid<100){
          const front=frontWalk(x0-ux*1.16-uz*side*1.91,z0-uz*1.16+ux*side*1.91,ux,uz,side,span,clear,housed)
          if(front)routes.push({id:hash(id,71),kind:'walk',...front,score:mid+2+(id%89)/10})
        }
        if(hi-lo<14){
          if(peopled&&side&&mid<100)for(const [n,nook] of nooks(x0-uz*side*1.91,z0+ux*side*1.91,ux,uz,side,steps,clear).entries())
            routes.push({id:hash(id,113+n),kind:'walk',...nook,still:true,min:-.2,max:.2,score:mid+6+(id%163)/10})
          continue
        }
        const {x,z}=from,vx=from.ux,vz=from.uz
        if(lined&&!beside(x+vx*(lo+hi)*.25,z+vz*(lo+hi)*.25,uz*side,-ux*side))continue
        const safe=(bias:number)=>{
          for(let k=lo;k<=hi;k+=2)if(!clear(x+vx*k*.5+vz*bias,z+vz*k*.5-vx*bias))return false
          return true
        }
        // A narrow pavement still leaves room to step aside for somebody.
        const room=(side:number)=>(peopled?[1.04,.75,.5]:[1.04]).find(w=>safe(side*w))??0
        routes.push({id,kind:'walk',x:x+vx*lo*.5,z:z+vz*lo*.5,ux:vx,uz:vz,length:(hi-lo)*.5,
          min:-room(-1),max:room(1),score:mid+(side?4:0)+(id%163)/10})
      }
    }
  }
  for(const r of d.paths){segments(r,0);yield}
  for(const r of d.roads){segments(r,1);yield;segments(r,-1);yield}
  if(local)for(const p of routes){
    if(groundHeight(p.x,p.z)!==undefined||groundHeight(p.x+p.ux*p.length,p.z+p.uz*p.length)!==undefined)p.roma=true
  }
  routes.sort((a,b)=>a.score-b.score || a.id-b.id)
  return routes
}

// A handover can change the parked fleet between district rebuilds. Check the
// remaining segment against each oriented footprint, padded for a pedestrian.
// The separating axes are the two vehicle axes and the segment's normal.
function vehicleAcross(parked:readonly ParkedVehicle[],player:RoadUser,x:number,y:number,z:number,dx=0,dz=0){
  const hx=dx*.5,hz=dz*.5
  // Check the driver separately from the parked proxies. The proxy with
  // seated=true is inactive, but the moving player's vehicle still has a body.
  for(let i=player.driving?-1:0;i<parked.length;i++){
    const car=i<0?player:parked[i]
    if((i>=0&&parked[i].seated)||Math.abs(car.y-y)>1.67)continue
    const a=x+hx-car.x,b=z+hz-car.z
    if(Math.abs(a)>Math.abs(hx)+5.5||Math.abs(b)>Math.abs(hz)+5.5)continue
    const c=Math.cos(car.yaw),s=Math.sin(car.yaw),body=vehicleFootprint(car)
    const w=body.side+.38,h=body.half+.38
    const u=a*c-b*s,v=a*s+b*c,p=hx*c-hz*s,q=hx*s+hz*c
    if(Math.abs(u)>w+Math.abs(p)||Math.abs(v)>h+Math.abs(q))continue
    // A newly parked car can touch the safety margin without touching the
    // pedestrian. Permit movement away from that face, including a retreat.
    if((Math.abs(u-p)>body.side+.315&&(u-p)*p>1e-9)||(Math.abs(v-q)>body.half+.315&&(v-q)*q>1e-9))continue
    if(Math.abs(u*q-v*p)<=w*Math.abs(q)+h*Math.abs(p))return true
  }
  return false
}

/** Down on its side and no longer sliding. */
const lies=(c:TrafficCar)=>!!c.knock?.fallen&&!c.knock.vx&&!c.knock.vz&&!c.knock.spin
const nearest=(r:WalkPlan,p:Position)=>{
  const t=clamp((p.x-r.x)*r.ux+(p.z-r.z)*r.uz,0,r.length)
  return Math.hypot(r.x+r.ux*t-p.x,r.z+r.uz*t-p.z)
}
export class Resident implements Pose {
  /** A figure outside the ordinary street cast, such as an officer. */
  figure?:string
  id:number;variant:number;plan:WalkPlan;crossingId?:number
  x=0;y=0;z=0;yaw=0;speed=0
  action:'walk'|'idle'|'run'='idle'
  activity:Activity='walk'
  visible=true
  private progress=0
  private direction=1
  private drift=0
  private pause=0
  private pace:number
  /** Metres a second right now: nobody is at full stride from one moment to the next. */
  private going=99
  /** Metres lost over a soft start, made up within the next few steps, so that routes keep their times. */
  private late=0
  /** The part of the pavement this person keeps to, across its width. */
  private home=0
  /** Sets how long this person lingers at the end of the way. */
  private habit:number
  private friend?:Resident
  /** Whether there is pavement at a spot. Known in the finished town only; there
   * people step off their line for a moment to let each other by. */
  open?:(x:number,z:number)=>boolean
  private get paired(){return !!this.friend}
  /** Covers a bridge in the same time as a friend on the inside of the bend. */
  private stride=1
  /** Where this footway carries on. Set where the town is peopled in earnest;
   * without it everybody turns back at the end of their own stretch. */
  onward?:(plan:WalkPlan,direction:number,paired:boolean,habit:number)=>Way|undefined
  /** The footway that runs past this person. */
  pathHere?:(at:Position)=>WalkPlan|undefined
  /** Take the next stretch of pavement. False at a dead end. */
  private follow(){
    const r=this.plan,end=this.direction>0
    if(r.bridge){this.stand(end?r.bridge.on:r.bridge.back);return true}
    const next=this.onward?.(r,this.direction,this.paired,this.habit)
    if(!next)return false
    const to=next.plan,progress=next.direction>0?0:to.length
    // Keep to the same hand, whichever way the new line happens to be drawn.
    const home=clamp(this.home*this.direction*next.direction,to.min,to.max)
    const x=to.x+to.ux*progress+home*to.uz,z=to.z+to.uz*progress-home*to.ux
    const fx=this.x-this.leapt.x,fz=this.z-this.leapt.z
    const dx=x-fx,dz=z-fz,length=Math.hypot(dx,dz),on={plan:to,progress,direction:next.direction,home}
    if(length<.05){this.stand(on);return true}
    const at=end?r.length:0
    const middle=Math.hypot(to.x+to.ux*progress-r.x-r.ux*at,to.z+to.uz*progress-r.z-r.uz*at)
    const back={plan:r,progress:at,direction:-this.direction,home:this.home,side:this.drift+this.give}
    this.stand({plan:{id:to.id,kind:'walk',x:fx,z:fz,ux:dx/length,uz:dz/length,length,min:-(next.room??0),max:next.room??0,score:0,
      roma:r.roma||to.roma,bridge:{back,on}},progress:0,direction:1,home:0})
    this.stride=middle>.5?clamp(length/middle,.6,1.5):1
    return true
  }
  private stand(at:Footing){
    const {x,z}=this
    this.plan=at.plan;this.progress=at.progress;this.direction=at.direction
    this.home=at.home;this.drift=at.side??at.home;this.give=0;this.stride=1
    if(!at.plan.roma)this.y=0
    this.place()
    // Whoever stepped aside at the corner walks back to the line from there.
    this.leapt.x+=x-this.x;this.leapt.z+=z-this.z;this.x=x;this.z=z
  }
  /** The footway this person is on, or is just stepping over to. */
  get footway(){return this.plan.bridge?.on.plan??this.plan}
  /** Carry on along the same stretch after the map around it was renewed. */
  renew(plan:WalkPlan){
    if(this.plan.bridge)this.plan.bridge.on.plan=plan
    else this.plan=plan
  }
  /** Set out towards a place, as far as this stretch leads there. */
  headFor(at:Position){
    const along=(at.x-this.x)*this.plan.ux+(at.z-this.z)*this.plan.uz
    if(Math.abs(along)<1)return
    this.direction=along>0?1:-1;this.yaw=Math.atan2(this.plan.ux*this.direction,this.plan.uz*this.direction)
  }
  /** Walk abreast of a friend. False where the pavement is too narrow. */
  join(friend:Resident){
    const r=this.plan,gap=.95,at=friend.home+gap<=r.max?friend.home+gap:friend.home-gap
    if(friend.plan!==r||at<r.min||at>r.max)return false
    this.home=this.drift=at;this.direction=friend.direction;this.pace=friend.pace;this.progress=friend.progress;this.habit=friend.habit
    this.friend=friend;friend.friend=this
    this.place();this.yaw=friend.yaw
    return true
  }
  private wait=0
  private fear=0
  /** Where this person has stopped for good, unless something happens. */
  private perch?:Post
  settle(post:Post){
    this.perch=post;this.activity='stand'
    this.progress=post.along;this.drift=post.side;this.home=clamp(post.side,this.plan.min,this.plan.max)
    this.place();this.yaw=post.yaw
  }
  /** What a person standing about is seen doing. */
  get stance(){return this.perch&&this.speed<.06&&!this.watching?this.perch.stance:undefined}
  /** Leave the scene on the ordinary footway route, quickly. The clock only
   * runs while the person is free to move, not on the ground or in a fight. */
  alarm(from:Position,seconds:number){
    if(this.plan.kind==='platform'){this.dread={x:from.x,z:from.z};this.fear=Math.max(this.fear,seconds);this.shy=18;return}
    if(this.plan.kind!=='walk')return
    // Somebody at a bus stop leaves from where they are, not from the pole.
    if(this.plan.halt){
      const r=this.plan
      const beside=this.pathHere?.(this)
      this.plan=beside??{...r,halt:undefined,x:this.x-r.ux*4,z:this.z-r.uz*4,length:8}
      const q=this.plan,dx=this.x-q.x,dz=this.z-q.z
      this.progress=dx*q.ux+dz*q.uz;this.drift=dx*q.uz-dz*q.ux;this.home=clamp(this.drift,q.min,q.max);this.ride=undefined;this.visible=true
    }
    const away=(this.x-from.x)*this.plan.ux+(this.z-from.z)*this.plan.uz
    if(Math.abs(away)>.05)this.direction=away>0?1:-1
    this.fear=Math.max(this.fear,seconds);this.perch=undefined
  }
  private ride?:{phase:'on'|'aboard'|'off';left:number}
  /** From the kerb into the bus at its door. Whoever gets off next walks back to
   * the same place, so that the crowd does not wear away. False while only waiting. */
  private catchBus(dt:number,cars:readonly TrafficCar[],player:RoadUser,parked:readonly ParkedVehicle[]){
    const halt=this.plan.halt
    if(!halt||!this.perch)return false
    const bus=cars.find(c=>c.kind==='bus'&&c.stopId===halt.stop&&c.door>.75)
    const door=bus&&{x:bus.x+Math.sin(bus.yaw)*3.74+Math.cos(bus.yaw)*1.3,z:bus.z+Math.cos(bus.yaw)*3.74-Math.sin(bus.yaw)*1.3}
    if(!this.ride){
      if(!bus||!door||bus.riders>4||Math.abs(this.perch.side)>1.7||Math.hypot(door.x-this.x,door.z-this.z)>4.6)return false
      bus.riders++;this.ride={phase:'on',left:0}
    }
    const r=this.ride
    if(r.phase==='aboard'){
      r.left-=dt
      if(r.left>0||!door)return true
      this.variant=(this.variant+3)%8
      this.x=door.x;this.z=door.z;this.visible=true;r.phase='off'
      return true
    }
    if(r.phase==='on'&&!door)r.phase='off'
    const p=this.plan,to=r.phase==='on'?door!:{x:p.x+p.ux*this.perch.along+this.perch.side*p.uz,z:p.z+p.uz*this.perch.along-this.perch.side*p.ux}
    const dx=to.x-this.x,dz=to.z-this.z,left=Math.hypot(dx,dz),step=Math.min(1,1.35*dt/Math.max(left,.001))
    this.activity=r.phase==='on'?'board':'walk'
    if(vehicleAcross(parked,player,this.x,this.y,this.z,dx*step,dz*step))return true
    this.x+=dx*step;this.z+=dz*step
    if(step<1)return true
    if(r.phase==='on'){bus!.boardings++;this.visible=false;r.phase='aboard';r.left=1.1}
    else this.ride=undefined
    return true
  }
  /** What somebody at a bus stop is running from, and which way. */
  private dread?:Position
  private flight?:{ux:number;uz:number}
  /** Seconds before they dare to go back to the stop. */
  private shy=0
  /** People at a stop have no footway to leave by: straight off across open
   * ground, and back once it has been quiet. True while away. */
  private bolt(dt:number,open:(x:number,y:number,z:number)=>boolean){
    if(!this.dread||!this.visible)return false
    if(this.fear<=0&&(this.shy-=dt)<=0){this.dread=this.flight=undefined;return false}
    this.speed=0;this.action='idle';this.activity='queue'
    const from=this.dread,gone=Math.hypot(this.x-this.plan.x,this.z-this.plan.z)
    if(this.fear>0){
      this.fear=Math.max(0,this.fear-dt)
      const clear=(ux:number,uz:number)=>[.4,.9,1.6].every(d=>open(this.x+ux*d,this.y,this.z+uz*d))
      if(!this.flight){
        const away=Math.atan2(this.x-from.x,this.z-from.z)
        for(const turn of [0,.4,-.4,.8,-.8,1.2,-1.2,1.6,-1.6]){
          const ux=Math.sin(away+turn),uz=Math.cos(away+turn)
          if(clear(ux,uz)){this.flight={ux,uz};break}
        }
      }
      const f=this.flight
      if(f&&gone<17&&clear(f.ux,f.uz)){
        const pace=2.75+(this.id%7)*.13
        this.x+=f.ux*pace*dt;this.z+=f.uz*pace*dt
        if(this.plan.roma)this.y=groundHeight(this.x,this.z)??0
        this.speed=pace;this.action='run'
        this.yaw=wrap(this.yaw+clamp(wrap(Math.atan2(f.ux,f.uz)-this.yaw),-8*dt,8*dt))
        return true
      }
    }
    this.yaw=wrap(this.yaw+clamp(wrap(Math.atan2(from.x-this.x,from.z-this.z)-this.yaw),-4*dt,4*dt))
    return true
  }
  private give=0
  /** Give ground in a fight. Ahead and behind on the footway itself, and a
   * little beyond its walking line where the caller found the way clear. */
  shove(dx:number,dz:number){
    const r=this.plan
    if(r.kind!=='walk')return
    this.progress=clamp(this.progress+dx*r.ux+dz*r.uz,0,r.length)
    const side=dx*r.uz-dz*r.ux,drift=clamp(this.drift+side,Math.min(r.min,this.drift),Math.max(r.max,this.drift))
    this.give=clamp(this.give+side-(drift-this.drift),-1.3,1.3);this.drift=drift
    this.place()
  }
  /** A side step to let somebody have their own place, feet moving. */
  yieldGround(dx:number,dz:number,dt:number){
    if(this.plan.kind!=='walk'||this.perch||this.fear>0||!this.open)return false
    const d=Math.hypot(dx,dz)||1
    if(!this.open(this.x+dx+dx/d*.22,this.z+dz+dz/d*.22))return false
    const x=this.x,z=this.z
    this.shove(dx,dz)
    const went=Math.hypot(this.x-x,this.z-z)
    if(went<d*.3)return false
    if(this.speed<.06&&went/dt>.25){this.speed=went/dt;this.action='walk'}
    return true
  }
  private gaze?:Position
  private gazing=0
  /** Stop and look at what is happening over there. */
  watch(at:Position,seconds:number){
    if(this.plan.kind==='cross'||this.fear>0)return
    this.gaze={x:at.x,z:at.z};this.gazing=Math.max(this.gazing,seconds)
  }
  get watching(){return this.gazing>0&&this.fear<=0}
  get alarmed(){return this.fear>0}
  get browseRemaining(){return this.activity==='browse'?Math.max(0,this.pause):0}
  /** A companion on the same footway has an identity and a place of its own. */
  constructor(plan:WalkPlan,id=plan.id,at?:number) {
    this.plan=plan;this.id=id;this.variant=hash(id,29)%8
    this.crossingId=plan.crossingId;this.habit=id
    this.pace=plan.kind==='cross'?1.74:1.08+(hash(id,8)%67)/100
    if(plan.kind==='walk'){
      this.direction=hash(id,5)%2?1:-1
      this.progress=plan.length*(at??.30+(hash(id,7)%41)/100)
      if(at!==undefined)this.home=this.drift=mix(plan.min,plan.max,(hash(id,11)%100)/100)
    }else if(plan.kind==='platform')this.activity='queue'
    else this.activity='wait'
    this.place()
    this.yaw=Math.atan2(plan.ux*this.direction,plan.uz*this.direction)
  }
  private place() {
    const r=this.plan
    const side=this.drift+this.give
    this.x=r.x+this.progress*r.ux+side*r.uz+this.leapt.x
    this.z=r.z+this.progress*r.uz-side*r.ux+this.leapt.z
    if(r.roma)this.y=groundHeight(this.x,this.z)??0
  }
  /** Ground covered in jumping clear of a car, given back at a walk afterwards. */
  private readonly leapt={x:0,z:0}
  private noticed=0
  /** Still getting out of the way of a slow car. */
  private stepping=0
  private hop:-1|0|1=0
  /** Jump out of the path of a car about to run this person down. The line is
   * judged from the car's own heading, and it takes a moment to react, so
   * someone at close quarters can still be caught. True while jumping. */
  dodge(dt:number,cars:readonly (Pose&VehicleFit&{kind?:Kind})[],open:(x:number,y:number,z:number)=>boolean){
    if(this.plan.kind==='platform'&&this.activity!=='board'&&this.bolt(dt,open))return true
    if(this.plan.kind==='platform'||!this.visible||this.activity==='board')return false
    for(const c of cars){
      const v=c.speed,going=Math.sign(v)
      // Somebody standing about makes way for a car that is only nosing along.
      const slow=Math.abs(v)<4
      if(slow&&!(this.perch&&Math.abs(v)>.3)&&!(this.stepping>0)||Math.abs(c.y-this.y)>1.67)continue
      const s=Math.sin(c.yaw)*going,k=Math.cos(c.yaw)*going,dx=this.x-c.x,dz=this.z-c.z
      const body=vehicleFootprint(c),ahead=dx*s+dz*k-body.half,side=dx*k-dz*s
      if(ahead<-.6||ahead>Math.abs(v)*1.35+1||Math.abs(side)>body.side+.95)continue
      this.noticed+=dt
      if(this.noticed<.1+this.id%5*.06)return false
      if(this.perch||slow)this.stepping=1.2
      const pace=slow?2.1:4.3,step=pace*dt,free=(w:number)=>[.35,.8].every(d=>open(this.x+k*w*d,this.y,this.z-s*w*d))
      if(!this.hop)this.hop=side>=0?1:-1
      if(!free(this.hop)){
        if(Math.abs(side)>.45||!free(-this.hop))return false
        this.hop=this.hop>0?-1:1
      }
      const mx=k*this.hop*step,mz=-s*this.hop*step
      this.x+=mx;this.z+=mz;this.leapt.x+=mx;this.leapt.z+=mz
      if(this.plan.roma)this.y=groundHeight(this.x,this.z)??0
      this.speed=pace;this.action=slow?'walk':'run'
      this.yaw=wrap(this.yaw+clamp(wrap(Math.atan2(mx,mz)-this.yaw),-11*dt,11*dt))
      if(slow)this.squeezed=3
      else this.fear=Math.max(this.fear,2.5)
      this.pause=0;this.perch=undefined
      return true
    }
    this.noticed=0;this.hop=0;this.stepping-=dt
    this.stepBack(dt);this.returned=true
    return false
  }
  /** Ground given up to a car or at a corner is walked back, whether or not any car is about. */
  private stepBack(dt:number){
    const far=Math.hypot(this.leapt.x,this.leapt.z)
    // Not straight back under the bumper.
    if(this.squeezed>0)this.squeezed-=dt
    else if(far){const keep=Math.max(0,1-1.1*dt/far);this.leapt.x*=keep;this.leapt.z*=keep}
  }
  private returned=false
  private squeezed=0
  /** A car is creeping against this person: one step clear of its side, or on
   * ahead of it where there is a wall. False with nowhere to go. */
  makeRoom(c:Pose,step:number,open:(x:number,y:number,z:number)=>boolean){
    const s=Math.sin(c.yaw),k=Math.cos(c.yaw),dx=this.x-c.x,dz=this.z-c.z
    const w=dx*k-dz*s>=0?1:-1,f=dx*s+dz*k>=0?1:-1
    for(const [side,on] of [[w,0],[w*.7,f*.7],[0,f]] as const){
      const mx=k*side+s*on,mz=-s*side+k*on
      if(!open(this.x+mx*.4,this.y,this.z+mz*.4))continue
      this.x+=mx*step;this.z+=mz*step;this.leapt.x+=mx*step;this.leapt.z+=mz*step
      this.speed=1.8;this.action='walk';this.squeezed=3
      return true
    }
    return false
  }
  private canCross(cars:TrafficCar[],player:RoadUser,time:number){
    const r=this.plan
    if(r.signal) {
      const clock=signalClock(r.signal,time)
      if(!r.signal.walk || 36-clock<r.length/this.pace+.65)return false
    }
    const x=r.x+r.ux*r.length*.5,z=r.z+r.uz*r.length*.5
    const conflict=(car:Pose,half:number)=>{
      if(Math.abs(car.y)>1.67)return false
      const dx=x-car.x,dz=z-car.z
      const ux=Math.sin(car.yaw),uz=Math.cos(car.yaw)
      if(Math.abs(dx*uz-dz*ux)>r.length/2+.4)return false
      const at=dx*ux+dz*uz
      if(at< -half-1.5)return false
      return at<half+1.25+Math.abs(car.speed)*(r.length/this.pace+.4)
    }
    for(const car of cars) {
      if(r.cidade&&car.lane.cidade){
        // Never command a late stop. Let a committed vehicle's tail clear
        // the far line before taking the whole opening for this resident.
        const gap=cidadeGap(car.lane.cidade,car.offset,dimensions[car.kind])
        if(gap<(car.speed>0?car.speed**2/6.7+.16*car.speed+.12:-.01))return false
        continue
      }
      const s=car.lane.crosswalks.get(r.crossingId!)
      const half=dimensions[car.kind].half
      if(s===undefined){
        if(conflict(car,half))return false
        continue
      }
      const d=car.lane.loop?modulo(s-car.offset,car.lane.metres):s-car.offset
      if(car.lane.loop && car.lane.metres-d<half+1.22)return false
      if(d>=-half-1.22 && d<half+1.48+car.speed*.28+car.speed**2/7.3)return false
    }
    if(player.driving&&r.cidade)
      return !cidadeDriver(player,vehicleFootprint(player),r.length/this.pace+.4)
    return !player.driving || !conflict(player,vehicleFootprint(player).half)
  }
  private platform(dt:number,cars:TrafficCar[],player:RoadUser,parked:readonly ParkedVehicle[]) {
    const bus=cars.find(c=>c.kind==='bus' && c.stopId===this.plan.stopId)
    if(this.pause>0){
      if(this.pause<=dt&&(vehicleAcross(parked,player,this.plan.x,this.y,this.plan.z)||
        player.exitArea?.person({x:this.plan.x,y:this.y,z:this.plan.z})))return
      this.pause=Math.max(0,this.pause-dt)
      if(this.pause===0) {
        this.variant=(this.variant+3)%8;this.progress=0;this.place();this.visible=true
        this.activity='queue'
      }
      return
    }
    // If the door closes or a vehicle arrives mid-step, walk back along
    // the clear part of the platform. Queue in place only while both ways
    // are blocked. Re-check each step, including after the bus has gone.
    let dx=this.plan.x-this.x,dz=this.plan.z-this.z
    this.activity='queue'
    if(bus&&bus.door>=.78){
      const ux=Math.sin(bus.yaw),uz=Math.cos(bus.yaw)
      const toX=bus.x+3.74*ux+1.4*uz-this.x,toZ=bus.z+3.74*uz-1.4*ux-this.z
      if(!vehicleAcross(parked,player,this.x,this.y,this.z,toX,toZ)){
        this.activity='board';dx=toX;dz=toZ
      }
    }
    if(this.activity==='queue'&&((!dx&&!dz)||vehicleAcross(parked,player,this.x,this.y,this.z,dx,dz)))return
    const remaining=Math.hypot(dx,dz),step=Math.min(1,(this.plan.roma?1.9:1.42)*dt/Math.max(.001,remaining))
    this.x+=dx*step;this.z+=dz*step
    if(this.plan.roma)this.y=groundHeight(this.x,this.z)??0
    if(step>=1&&this.activity==='board'&&bus){
      this.visible=false
      this.pause=24
      bus.boardings++
    }
  }
  private cross(dt:number,cars:TrafficCar[],player:RoadUser,time:number,parked:readonly ParkedVehicle[]) {
    if(this.pause>0){this.pause-=dt;return}
    const blocked=this.plan.blockedExits
    if(blocked){
      if(this.activity==='wait'||blocked[0]&&blocked[1])return
      if(blocked[this.direction>0?1:0])this.direction*=-1
    }
    if(this.activity==='wait' && !this.canCross(cars,player,time))return
    if(parked.length||player.driving){
      const r=this.plan
      const ahead=(this.direction>0?r.length:0)-this.progress
      if(vehicleAcross(parked,player,this.x,this.y,this.z,r.ux*ahead,r.uz*ahead)){
        if(this.activity==='wait'||blocked?.[this.direction>0?0:1])return
        // Retain the zebra's reservation until back on a clear kerb.
        const back=ahead-this.direction*r.length
        if(vehicleAcross(parked,player,this.x,this.y,this.z,r.ux*back,r.uz*back))return
        this.direction*=-1
      }
    }
    this.activity='cross'
    this.progress=clamp(this.progress+this.direction*this.pace*dt,0,this.plan.length)
    this.place()
    if(this.progress===0 || this.progress===this.plan.length){
      this.direction*=-1
      this.pause=5+this.variant
      this.activity='wait'
    }
  }
  private walk(dt:number,player:RoadUser,neighbours:Resident[],parked:readonly ParkedVehicle[]) {
    if(this.fear>0){this.fear=Math.max(0,this.fear-dt);this.pause=0}
    if(this.pause>0){this.pause-=dt;this.going=0;return}
    if(this.give)this.give-=clamp(this.give,-.7*dt,.7*dt)
    if(!this.returned)this.stepBack(dt)
    this.returned=false
    const pace=(this.fear>0?2.75+(this.id%7)*.13:this.pace)*this.stride
    const r=this.plan, dir=this.direction
    let aim=this.home, free=Infinity,low=r.min,high=r.max,probed=!this.open||!!r.bridge
    // A footway can be a line with no width at all. Two people meeting on one
    // stood face to face until both turned back.
    const probe=()=>{
      probed=true
      const clear=(side:number)=>[0,.6,1.2].every(on=>{
        const p=clamp(this.progress+dir*on,0,r.length)
        return this.open!(r.x+r.ux*p+side*r.uz+this.leapt.x,r.z+r.uz*p-side*r.ux+this.leapt.z)
      })
      // Shoulders may brush a wall or the kerb; a full step needs clear ground.
      low-=.28;high+=.28
      if(clear(r.max+.55))high=r.max+.55
      if(clear(r.min-.55))low=r.min-.55
    }
    const avoid=(other:Position & {y:number},width:number,bodyHalf=0,meeting=false)=>{
      if(Math.abs(this.y-other.y)>1.67)return
      const dx=other.x-this.x,dz=other.z-this.z
      const ahead=(dx*r.ux+dz*r.uz)*dir
      if(ahead<-.71-bodyHalf || ahead>width+2.82+bodyHalf)return
      const side=dx*r.uz-dz*r.ux+this.drift
      if(Math.abs(side)>width+.2)return
      if(!probed)probe()
      const sign=Math.abs(side)<.09?dir:side>0?-1:1
      const first=clamp(side+sign*(width+.19),low,high)
      const second=clamp(side-sign*(width+.19),low,high)
      // Meeting somebody, each keeps to their own hand; both picking the free
      // side would only put them face to face again.
      aim=meeting||Math.abs(first-side)>=width?first:second
      const delta=Math.abs(side-this.drift)
      // Somebody already level or behind is in nobody's way.
      if(delta<width&&!(this.open&&!bodyHalf&&ahead<.08)) {
        const front=bodyHalf || Math.sqrt(width*width-delta*delta)
        free=Math.min(free,Math.max(0,ahead-front))
      }
    }
    const avoidCar=(car:ParkedVehicle|RoadUser)=>{
      if(Math.abs(car.x-this.x)>12 || Math.abs(car.z-this.z)>12)return
      const body=vehicleFootprint(car),x=Math.sin(car.yaw),z=Math.cos(car.yaw)
      const cos=Math.abs(x*r.ux+z*r.uz),sin=Math.abs(x*r.uz-z*r.ux)
      avoid(car,cos*body.side+sin*body.half+.4,cos*body.half+sin*body.side+.4)
    }
    if(player.driving)avoidCar(player)
    else avoid(player,.775)
    // For the player nobody slows down early: a passer-by is met at full stride, as ever.
    const met=free;free=Infinity
    for(const car of parked)if(!car.seated)avoidCar(car)
    for(const other of neighbours)if(other!==this && other.visible && !(other===this.friend&&(this.open||r.bridge||other.plan.bridge))){
      if(this.open)avoid(other,this.wait>.3?.36:.5,0,other.plan.kind==='walk'&&!other.perch&&!(other.pause>0)&&
        (other.plan.ux*r.ux+other.plan.uz*r.uz)*other.direction*dir<-.3)
      else avoid(other,this.onward&&this.wait>.35?.4:.72)
    }
    const room=free;free=Math.min(free,met)
    this.drift+=clamp(aim-this.drift,-1.46*dt,1.46*dt)
    this.activity=aim!==this.home || free<.1?'avoid':'walk'
    const soft=Math.max(.3,this.going+(this.fear>0?12:3.4)*dt),ease=Math.sqrt(2*stroll.stop*room)
    this.going=Math.min(pace,soft,ease)
    let hurry=0
    if(soft<pace&&soft<=ease)this.late=Math.min(.6,this.late+(pace-this.going)*dt)
    else if(this.late>0&&ease>pace*1.15){hurry=Math.min(this.late,pace*.15*dt);this.late-=hurry}
    this.progress=clamp(this.progress+dir*Math.min(free,this.going*dt+hurry),0,r.length)
    this.place()
    this.wait=free<.03?this.wait+dt:0
    if(this.wait<=1.36&&this.progress===(dir>0?r.length:0)&&this.follow()){this.wait=0;return}
    if(this.progress===0 || this.progress===r.length || this.wait>1.36) {
      this.direction*=-1;this.wait=this.fear=0
      this.pause=.97+(this.habit%32)/10
      this.activity='browse'
    }
  }
  advance(dt:number,time:number,player:RoadUser,cars:TrafficCar[],neighbours:Resident[],parked:readonly ParkedVehicle[]) {
    // Include one step of forward pace plus lateral avoidance. Waiting
    // preserves the path cursor and crossing signal until the door closes.
    if(this.visible&&player.exitArea?.person(this,2.28*dt)){
      this.speed=0;this.action='idle'
      if(this.plan.kind==='walk')this.activity='avoid'
      return
    }
    const x=this.x,z=this.z,wasVisible=this.visible
    if(this.plan.kind==='platform'){this.gazing-=dt;this.platform(dt,cars,player,parked)}
    else if(this.plan.kind==='cross')this.cross(dt,cars,player,time,parked)
    else if(this.gazing>0&&this.fear<=0){this.gazing-=dt;this.going=0}
    else if(this.catchBus(dt,cars,player,parked))this.gazing=0
    else if(this.perch){this.gazing=this.going=0;this.activity='stand';this.place()}
    else{this.gazing=0;this.walk(dt,player,neighbours,parked)}
    const dx=this.x-x,dz=this.z-z
    this.speed=wasVisible?Math.hypot(dx,dz)/dt:0
    this.action=this.speed<.06?'idle':this.speed>2.2?'run':'walk'
    const target=this.speed>.06?Math.atan2(dx,dz):this.watching&&this.gaze?Math.atan2(this.gaze.x-this.x,this.gaze.z-this.z):this.perch?this.perch.yaw:Math.atan2(this.plan.ux*this.direction,this.plan.uz*this.direction)
    this.yaw=wrap(this.yaw+clamp(wrap(target-this.yaw),-5.4*dt,5.4*dt))
  }
}

/** Rank the usual local car slots by directed OSM way. Unknown roads
 * remain single-way routes, with no turns inferred from geometry. */
function localWays(d:District,focus:Position,excluded:Set<number>) {
  const choices:{id:number;road:Road;back:boolean;distance:number;score:number;near:number}[]=[]
  for(const r of d.roads) {
    if(!drivable(r) || excluded.has(r.id) || r.width<2.7 || r.nodes.length!==r.points.length)continue
    let length=0,gap=Infinity,near=0
    for(let i=1;i<r.points.length;i++){
      const a=r.points[i-1], b=r.points[i], line=projectToSegment(focus.x,focus.z,a,b)
      const span=Math.hypot(b[0]-a[0],b[1]-a[1])
      if(line.distance<gap){gap=line.distance;near=length+span*line.t}
      length+=span
    }
    if(length<52 || gap>185)continue
    for(const back of r.oneway?[false]:[false,true]) {
      const id=10_000_000_000+hash(r.id,back?13:7)
      const at=back?length-near:near
      const score=gap+(r.kind==='service'?55:0)+(length-at<28?49:0)+(id%17)*.44
      choices.push({id,road:r,back,distance:length,score,near:at})
    }
  }
  choices.sort((a,b)=>a.score-b.score || a.id-b.id)
  return choices
}

function directed(r:Road,back:boolean) {
  const edges:Edge[]=[]
  for(let j=1;j<r.points.length;j++) {
    const i=back?r.points.length-j:j-1, k=back?i-1:i+1
    const a=r.points[i],b=r.points[k],length=Math.hypot(b[0]-a[0],b[1]-a[1])
    if(length>.001)edges.push({from:r.nodes[i],to:r.nodes[k],road:r,a,b,length})
  }
  return edges
}

function localLane(r:Road,back:boolean,alt:Elevations) {
  const edges=directed(r,back)
  return new Lane(edges,alt,edges[0].from===edges.at(-1)!.to)
}

function centre(d:District,preferred?:Position) {
  const xs:number[]=[],zs:number[]=[]
  for(const r of d.roads.length?d.roads:d.paths) {
    for(let j=1;j<r.points.length;j++){
      const a=r.points[j-1],b=r.points[j]
      if(preferred && projectToSegment(preferred.x,preferred.z,a,b).distance<95)return preferred
      xs.push((a[0]+b[0])*.5);zs.push((a[1]+b[1])*.5)
    }
  }
  const m=xs.length>>1
  return {x:xs.sort((a,b)=>a-b)[m]??0,z:zs.sort((a,b)=>a-b)[m]??0}
}

type Approach={car:TrafficCar;at:number;crosses:Set<Lane>}
type Junction={approaches:Approach[];passing?:Approach}

/** Whether bodies following two lanes would meet around a shared node. Way
 * numbers cannot tell: a turn and a straight run may leave on one street. */
function meet(a:Lane,s:number,b:Lane,t:number){
  const near=(lane:Lane,at:number)=>{
    const list:Sample[]=[]
    for(let d=-9;d<=9;d+=1.5){
      const s=lane.loop?modulo(at+d,lane.metres):at+d
      if(s>=0&&s<=lane.metres)list.push(lane.samples[lane.index(s)])
    }
    return list
  }
  const p=near(a,s),q=near(b,t)
  // Drivers arriving on the same line simply follow one another.
  if(Math.hypot(p[0].x-q[0].x,p[0].z-q[0].z)<1.6&&Math.cos(p[0].yaw-q[0].yaw)>.9)return false
  // Oncoming drivers on one narrow street pass each other along its length.
  const apart=(i:Sample,j:Sample)=>Math.hypot(i.x-j.x,i.z-j.z)
  if(apart(p[0],q.at(-1)!)<4.5&&apart(p.at(-1)!,q[0])<4.5)return false
  return p.some(i=>q.some(j=>(i.x-j.x)**2+(i.z-j.z)**2<2.3**2))
}

function intersections(cars:TrafficCar[]) {
  const shared=new Map<number,Approach[]>()
  const lanes=new Map<Lane,TrafficCar[]>()
  for(const car of cars) {
    const list=lanes.get(car.lane)??[]
    list.push(car);lanes.set(car.lane,list)
  }
  for(const [lane,fleet] of lanes) {
    const candidates=new Map<number,{at:number;d:number}>()
    for(const sample of lane.samples) {
      if(!lane.loop && (sample.s<6 || lane.metres-sample.s<6))continue
      for(const first of [true,false]) {
        const e=sample.edge, n=first?e.from:e.to
        const [x,z]=first?e.a:e.b,d=(x-sample.x)**2+(z-sample.z)**2
        if(d>22 || d>=(candidates.get(n)?.d??Infinity))continue
        candidates.set(n,{at:sample.s,d})
      }
    }
    for(const [node,p] of candidates) {
      if(lane.controls.some(c=>c.signal.markerId===node))continue
      const list=shared.get(node)??[]
      const crosses=new Set<Lane>()
      for(const car of fleet)list.push({car,at:p.at,crosses})
      shared.set(node,list)
    }
  }
  const junctions:Junction[]=[]
  for(const approaches of shared.values()){
    let conflict=false
    for(const a of approaches)for(const b of approaches){
      if(a.car.lane===b.car.lane||a.crosses.has(b.car.lane)||!meet(a.car.lane,a.at,b.car.lane,b.at))continue
      a.crosses.add(b.car.lane);b.crosses.add(a.car.lane);conflict=true
    }
    if(conflict)junctions.push({approaches})
  }
  return junctions
}

function approachGap(a:Approach){
  const car=a.car, length=car.lane.metres, gap=a.at-car.offset
  return car.lane.loop?modulo(gap+length/2,length)-length/2:gap
}

/** Already told to wait at another node in this step. Holding a second node
 * meanwhile would let neighbouring junctions wait for each other forever. */
const held=(car:TrafficCar)=>car.junctionGap<.3&&car.speed<.1

/** Drivers already inside a junction decide first. */
function arbitrate(junctions:Junction[]){
  const entered=(j:Junction)=>j.passing!==undefined&&approachGap(j.passing)<=dimensions[j.passing.car.kind].half
  const waiting:Junction[]=[]
  for(const j of junctions)if(entered(j))grant(j);else waiting.push(j)
  for(const j of waiting)grant(j)
}

/** Reserve shared OSM nodes. A visual crossing at a different layer has no shared node. */
function grant(j:Junction) {
  if(j.passing) {
    const gap=approachGap(j.passing),p=j.passing.car
    if(gap< -dimensions[p.kind].half-4.1 || (gap>dimensions[p.kind].half+4.3 && p.speed<.1 && p.stoppedFor)||
       (gap>dimensions[p.kind].half&&held(p)))j.passing=undefined
  }
  // The waiting driver's own bumper is in the way: let that one clear first.
  if(j.passing&&j.passing.car.speed<.05){
    const {car}=j.passing,other=j.approaches.find(a=>a.car===car.blocker)
    if(other&&other.car.speed<.05&&other.car.stoppedFor==='junction'&&other.crosses.has(car.lane))j.passing=other
  }
  if(!j.passing) {
    let quickest=Infinity
    for(const a of j.approaches){
      const car=a.car, half=dimensions[car.kind].half, gap=approachGap(a)
      if(gap< -half-4 || gap>half+21 || (gap>half+4.3 && car.speed<.1 && car.stoppedFor && car.stoppedFor!=='junction')||held(car))continue
      const eta=(gap-half-4.1)/Math.max(1,car.speed)
      if(eta<quickest){quickest=eta;j.passing=a}
    }
  }
  if(!j.passing)return
  for(const a of j.approaches){
    if(!j.passing.crosses.has(a.car.lane))continue
    const gap=approachGap(a)-dimensions[a.car.kind].half-4.16
    if(gap>=-.05)a.car.junctionGap=Math.min(a.car.junctionGap,Math.max(0,gap))
  }
}

export type Cordon={x:number;z:number;r:number}
export type Crowd={cars:number;people:number;crossing:number
  /** Some people only stand about, alone or in company. */
  standing?:boolean}
export interface Encounters {holds(id:number):boolean}

export class Traffic {
  encounters?:Encounters
  /** How many the streets hold at once. The first figures are the old ones. */
  readonly room:Crowd
  readonly cars:TrafficCar[]=[]
  readonly circuitLength:number
  readonly signals:TrafficSignal[]=[]
  readonly stops:ShuttleStop[]=[]
  readonly people:Resident[]=[]
  private parting?:(id:number)=>boolean
  /** Set while there is a fight in the road. */
  cordon?:Cordon
  private residents:Resident[]=[]
  private time=0
  private parked:readonly ParkedVehicle[]=[]
  private junctions:Junction[]=[]
  private service:TrafficCar[]=[]
  private routeWays=new Set<number>()
  private transferred=new Set<number>()
  private onRoute=false
  private focus:Position={x:0,z:0}
  private district?:District
  private altitude:Elevations=new Map()
  private graph?:StreetNetwork
  private sources:ReturnType<typeof localWays>=[]
  /** The same streets, wide ones as many times over as they carry traffic. */
  private flows:ReturnType<typeof localWays>=[]
  private arrivals=0
  private review=0
  private sun?:ReturnType<typeof sunApproach>
  private sunLight?:TrafficSignal
  /** Changes when drivers bring new signals into the live street. */
  revision=0

  constructor(district:District,circuit:Edge[],altitude:Elevations,fixtures:readonly StreetObstacle[]=[],focus?:Position,room:Crowd={cars:capacity,people:20,crossing:3}) {
    this.room=room
    const edges=circuit.filter(e=>e.length>.001 && drivable(e.road) &&
      e.road.nodes.some((node,i)=>node===e.from && (e.road.nodes[i+1]===e.to ||
        (!e.road.oneway && e.road.nodes[i-1]===e.to))))
    const closed=edges.length>0 && edges.length===circuit.length &&
      edges.every((e,i)=>e.to===edges[(i+1)%edges.length].from)
    this.circuitLength=closed?edges.reduce((n,e)=>n+e.length,0):0
    if(this.circuitLength>=50) {
      const lane=new Lane(edges,altitude,true)
      for(const edge of edges)this.routeWays.add(edge.road.id)
      configureLane(lane,district,true)
      this.service.push(new TrafficCar(1,'bus',lane,Math.min(20,lane.metres*.06)))
      const slots=[.166,.333,.594,.847]
      for(let i=0;i<Math.min(slots.length,Math.floor(lane.metres/66));i++){
        this.service.push(new TrafficCar(2+i,i%2?'car':'bike',lane,lane.metres*slots[i]))
      }
    }
    const origin=edges[0]?.a
    this.focus=focus?{x:focus.x,z:focus.z}:(origin?{x:origin[0],z:origin[1]}:centre(district))
    this.updateDistrict(district,altitude,fixtures,focus)
  }

  updateDistrict(district:District,altitude:Elevations,fixtures:readonly StreetObstacle[]=[],focus?:Position) {
    const streaming=this.cars.length>0&&!!focus&&Math.hypot(focus.x-this.focus.x,focus.z-this.focus.z)<132
    const was=this.focus
    this.focus=focus?{x:focus.x,z:focus.z}:centre(district,this.focus)
    if(Math.hypot(was.x-this.focus.x,was.z-this.focus.z)>40)this.settled=false
    this.district=district;this.altitude=altitude
    this.graph=new StreetNetwork({roads:district.roads,restrictions:district.restrictions??[]})
    const known=new Map(this.cars.filter(c=>!c.free).map(c=>[c.slot,c]))
    this.cars.length=0;this.signals.length=0;this.stops.length=0
    const serviceLane=this.service[0]?.lane
    this.onRoute=!!serviceLane && district.roads.some(r=>this.routeWays.has(r.id)) &&
      serviceLane.samples.some(p=>Math.hypot(p.x-this.focus.x,p.z-this.focus.z)<222)
    if(this.onRoute) {
      if(!serviceLane.crosswalks.size && district.crossings.length)configureLane(serviceLane,district,true)
      this.cars.push(...this.service)
      this.signals.push(...serviceLane.controls.map(c=>c.signal))
      this.stops.push(...serviceLane.stops)
    }
    // Drivers already under way belong to where they are now, not to the way
    // on which they first appeared.
    this.sun=sunApproach(district,altitude)
    if(this.sun){
      const {markerId,x,z,yaw}=this.sun
      this.sunLight={id:hash(markerId,708078919),markerId,x,z,y:0,yaw,
        roadId:708078919,source:'osm',state:'red',walk:false,crossingId:8676744419,phase:26}
    }
    const under=new Set(district.roads.map(r=>r.id))
    const travelling:TrafficCar[]=[]
    for(const car of known.values()){
      if(!car.lane.journey)continue
      known.delete(car.slot)
      if(under.has(car.roadId)&&Math.hypot(car.x-this.focus.x,car.z-this.focus.z)<reach)travelling.push(car)
    }
    travelling.sort((a,b)=>Math.hypot(a.x-this.focus.x,a.z-this.focus.z)-Math.hypot(b.x-this.focus.x,b.z-this.focus.z))
    for(const car of travelling.slice(0,this.room.cars-this.cars.length)){
      this.prepare(car.lane)
      this.cars.push(car)
    }
    const excluded=new Set(this.onRoute?this.routeWays:[])
    this.westbound(district,altitude,known,excluded,streaming)
    const cidade=this.cidadeTraffic(district,altitude,known,excluded,streaming)
    // A short OSM split is not a parking place. The streamed group owns
    // one tyre path and one set of lights, but the usual per-way car slots.
    const west=new Map<number,Lane>(),active=new Set<Lane>()
    for(const edges of westRuns(district,altitude,excluded)){
      const lane=new Lane(edges,altitude,false)
      for(const edge of edges)west.set(edge.road.id,lane)
    }
    const attach=(car:TrafficCar)=>{
      if(!active.has(car.lane)){
        active.add(car.lane)
        configureLane(car.lane,district,false)
        this.signals.push(...car.lane.controls.map(control=>control.signal))
      }
      this.join(car)
    }
    // Once a driver crosses a boundary, the originating way can fall out
    // of the candidate set. Keep nearby drivers by current position first.
    for(const car of known.values()){
      if(!westWays.has(car.roadId)||car.lane.box||car.lane.loop)continue
      const lane=west.get(car.roadId)
      if(!lane||!lane.adopt(car)){
        if(car.lane.samples[0].edge.road!==car.lane.samples.at(-1)!.edge.road)known.delete(car.slot)
        continue
      }
      if(this.cars.length<this.room.cars&&Math.hypot(car.x-this.focus.x,car.z-this.focus.z)<132)attach(car)
    }
    // A mapped cul-de-sac cannot carry through traffic. It is used only when
    // the area has no other street.
    const ways=localWays(district,this.focus,excluded),through=ways.filter(c=>this.leadsOn(c))
    const candidates=through.length>3?ways.filter(c=>known.has(c.id)||through.includes(c)):ways
    // Arrivals may use every street, including those with their own convoy.
    const all=localWays(district,this.focus,new Set()).filter(c=>this.leadsOn(c))
    this.sources=all.length?all:ways
    this.flows=this.sources.flatMap(c=>Array(c.road.kind==='service'?1:Math.max(2,Math.round(c.road.width/(c.road.oneway?1.7:3.4)))).fill(c))
    for(const c of candidates) {
      if(this.cars.length>=this.room.cars)break
      if(this.transferred.has(c.id))continue
      let car=known.get(c.id)
      if(car&&this.cars.includes(car))continue
      if(car?.lane.box)car=undefined
      if(!car){
        const lane=localLane(c.road,c.back,altitude)
        const offset=clamp(c.near/c.distance*lane.metres+(c.near<43?23:-34),8,lane.metres-10)
        const kind=c.road.width<4.5 || c.id%3===0?'bike':'car'
        car=new TrafficCar(c.id,kind,lane,offset)
        const through=west.get(c.road.id)
        if(through?.adopt(car)&&streaming&&!through.admit(car,this.focus,this.cars))continue
        if(streaming&&!lane.admit(car,this.focus,this.cars))continue
        if(this.cars.some(other=>Math.hypot(other.x-car!.x,other.z-car!.z)<7))continue
      }
      attach(car)
    }
    if(!streaming&&this.room.cars>capacity)this.fill()
    // Replace drivers left behind by a stream with traffic from outside view.
    if(streaming)while(this.cars.length<this.room.cars&&this.arrive());
    this.cars.push(...this.guests)
    this.reconcile()
    const people=this.populate(district,fixtures,altitude,cidade)
    // Those already about walk on while the ways of the new district are worked out.
    if(this.spread&&streaming&&this.residents.length)this.later=people
    else{this.later=undefined;drain(people)}
  }

  private westbound(d:District,alt:Elevations,known:Map<number,TrafficCar>,excluded:Set<number>,streaming:boolean){
    const approach=this.sun
    const slots=[7,17].map(seed=>10_000_000_000+hash(708078919,seed))
    const prior=[...known.values()].filter(c=>c.lane.box)
    const previous=prior[0]?.lane
    const nearby=prior.some(c=>Math.hypot(c.x-this.focus.x,c.z-this.focus.z)<132)
    const current=approach&&Math.hypot(approach.x-this.focus.x,approach.z-this.focus.z)<=185?
      sunWestbound(d,alt):undefined
    if(!current&&nearby&&previous){
      const edges=[...new Set(previous.samples.map(s=>s.edge))]
      if((approach||croppedSunApproach(this.focus))&&!edges.some(e=>excluded.has(e.road.id))&&retainSunPath(d,alt,this.focus,edges)){
        for(const e of edges)excluded.add(e.road.id)
        this.cars.push(...prior)
        this.signals.push(...previous.controls.map(c=>c.signal))
        return
      }
    }
    if(!approach)return
    const signal=this.sunLight!
    this.signals.push(signal)
    if(!current||current.some(e=>excluded.has(e.road.id)))return
    for(const e of current)excluded.add(e.road.id)
    const lane=previous??new Lane(current,alt,false)
    configureLane(lane,d,false,signal)
    const line=this.holdAtSun(lane)
    if(line===undefined)return
    this.signals.push(...lane.controls.map(c=>c.signal).filter(s=>s!==signal))
    for(const car of prior)this.cars.push(car)
    let count=prior.length
    for(const car of known.values()){
      if(count>=2||this.cars.length>=this.room.cars)break
      if(car.lane.box||car.lane.loop||!current.some(e=>e.road.id===car.roadId)||
         Math.hypot(car.x-this.focus.x,car.z-this.focus.z)>132)continue
      if(lane.adopt(car)){this.cars.push(car);count++}
    }
    for(const [j,id] of slots.entries()){
      if(count>=2||this.cars.length>=this.room.cars)break
      if(this.transferred.has(id)||known.has(id))continue
      const car=new TrafficCar(id,j?'bike':'car',lane,line-(j?124:30))
      if(streaming&&Math.hypot(car.x-this.focus.x,car.z-this.focus.z)<115)continue
      if(this.cars.some(c=>Math.hypot(c.x-car.x,c.z-car.z)<7))continue
      this.join(car)
      count++
    }
  }

  /** Preserve the existing Sintra and 24 de Junho slots, including after
   * a pickup. A previously joined path is used only after fresh validation. */
  private cidadeTraffic(d:District,alt:Elevations,known:Map<number,TrafficCar>,excluded:Set<number>,streaming:boolean){
    const slots=[208241185,753347554].map(way=>10_000_000_000+hash(way,7))
    const previous=slots.map(id=>known.get(id)).find(c=>c?.lane.cidade)?.lane
    const close=cidadeRange(this.focus)<=(previous?190:170)
    const edges=close?cidadeRoute(d,alt,excluded):undefined
    if(!edges){
      // The slot belongs to its original street, not necessarily the one
      // under the tyres. Keep both drivers on a shared, verified last way.
      const tails=new Map<number,Lane>()
      for(const id of slots){
        const car=known.get(id)
        if(!car||!car.lane.cidade&&!car.lane.cidadeTail)continue
        known.delete(id)
        if(this.cars.length>=this.room.cars||Math.hypot(car.x-this.focus.x,car.z-this.focus.z)>=132)continue
        let lane=tails.get(car.roadId)
        if(!lane){
          const end=cidadeLeg(d,alt,car.roadId,excluded)
          if(!end)continue
          lane=new Lane(end,alt,false)
          lane.cidadeTail=true
          if(end.at(-1)?.road.id===208241185)lane.endBuffer=13
        }
        if(!lane.adopt(car))continue
        if(!tails.has(car.roadId)){
          configureLane(lane,d,false)
          this.signals.push(...lane.controls.map(c=>c.signal))
          for(const s of lane.samples){
            tails.set(s.edge.road.id,lane);excluded.add(s.edge.road.id)
          }
        }
        this.cars.push(car)
        known.set(id,car)
      }
      return false
    }
    const same=previous&&previous.samples.at(-1)?.edge.road.id===edges.at(-1)?.road.id
    const lane=same?previous:new Lane(edges,alt,false)
    // If the exit is closed or cropped, wait before the downstream zebra.
    if(edges.at(-1)?.road.id===208241185)lane.endBuffer=13
    lane.cidade=cidadeLimits(lane.samples)
    if(!lane.cidade)return false
    configureLane(lane,d,false)
    for(const e of edges)excluded.add(e.road.id)
    for(const [i,id] of slots.entries()){
      if(this.cars.length>=this.room.cars||this.transferred.has(id))continue
      let car=known.get(id)
      if(car&&car.lane!==lane&&!lane.adopt(car))car=undefined
      if(!car){
        car=new TrafficCar(id,i?'bike':'car',lane,lane.cidade.before-(i?104:27))
        if(streaming&&!lane.admit(car,this.focus,this.cars))continue
        if(!cidadePickup(lane.cidade,car.offset,dimensions[car.kind])||
           this.cars.some(other=>Math.hypot(other.x-car!.x,other.z-car!.z)<7))continue
      }
      this.join(car)
    }
    this.signals.push(...lane.controls.map(c=>c.signal))
    return true
  }

  /** Work out the footways of a new district over several pictures. */
  spread=false
  private later?:Generator<void,void>
  private settlePeople(){
    const work=this.later;if(!work)return
    for(const until=performance.now()+2.5;;){
      if(work.next().done){if(this.later===work){this.later=undefined;this.revision++}return}
      if(performance.now()>=until)return
    }
  }
  private *populate(d:District,fixtures:readonly StreetObstacle[],alt:Elevations,cidade:boolean):Generator<void,void> {
    this.rails=fixtures.filter(f=>f.rail)
    const crossingNow=this.residents.find(p=>p.id===hash(cidadeNode,47))
    const choices=yield* plans(d,this.signals,this.stops,this.focus,fixtures,alt,cidade,crossingNow,clear=>{this.passable=clear},this.room.people>20)
    const previous=new Map(this.residents.map(p=>[p.id,p]))
    if(this.room.standing&&this.rails.length)for(const line of promenades(this.rails,this.passable!)){
      const gap=Math.hypot(line.x+line.ux*line.length/2-this.focus.x,line.z+line.uz*line.length/2-this.focus.z)
      if(gap<178)choices.push({...line,kind:'walk',shore:true,score:gap,id:hash(Math.round(line.x*4),Math.round(line.z*4))})
    }
    if(this.room.people>20)for(const line of openWalks(this.focus,(x,z)=>this.passable!(x,z)&&!d.parks.some(l=>contains(x,z,l.points)))){
      const gap=Math.hypot(line.x+line.ux*line.length/2-this.focus.x,line.z+line.uz*line.length/2-this.focus.z)
      if(gap<178)choices.push({...line,kind:'walk',score:gap,id:hash(Math.round(line.x*4),Math.round(line.z*4)+1)})
    }
    this.halts=[]
    if(this.room.standing)for(const q of d.stops??[]){
      const gap=Math.hypot(q.p[0]-this.focus.x,q.p[1]-this.focus.z),k=gap<215?stopKerb(q,d.roads):undefined
      if(k)this.halts.push(k)
      if(k&&gap<178)choices.push({kind:'walk',still:true,halt:{stop:q.id,count:waiting(q.id),inward:Math.sign(k.nx*k.uz-k.nz*k.ux)||1},x:k.x,z:k.z,ux:k.ux,uz:k.uz,length:3,min:-.2,max:.2,score:gap,id:hash(q.id,61)})
    }
    // Prefer an existing nearby trajectory when a camera tile is refreshed.
    for(const candidate of choices) {
      const old=previous.get(candidate.id)
      if(old&&candidate.cidade&&old.activity==='cross')candidate.score-=500
      if(old && Math.hypot(old.x-this.focus.x,old.z-this.focus.z)<86)candidate.score-=55
    }
    choices.sort((a,b)=>a.score-b.score || a.id-b.id)
    this.residents.length=0;this.people.length=0
    let crossing=0
    // Reserve a held resident's slot before ranking fresh district plans.
    for(const p of previous.values())if(p.visible&&this.encounters?.holds(p.id)){
      // Keep the held actor stationary, but refresh its retreat constraints
      // for the tick on which an encounter releases it.
      if(p.plan.cidade)p.plan=choices.find(c=>c.id===p.id)??p.plan
      this.residents.push(p);this.people.push(p)
      if(p.plan.kind==='cross')crossing++
    }
    this.footways=choices.filter(c=>c.kind==='walk')
    // Nobody is put on a few metres of pavement that lead nowhere, to pace them.
    const stubs=new Set(this.room.people>20?this.footways.filter(c=>c.still||c.length<25&&!this.onward(c,1,false,0)&&!this.onward(c,-1,false,0)):[])
    // Companions stay where they are when the map tile around them changes.
    const byId=new Map(this.footways.map(c=>[c.id,c]))
    for(const p of previous.values())if((p.id!==p.plan.id||p.plan.bridge)&&!this.residents.includes(p)){
      const plan=byId.get(p.plan.id),old=p.footway
      if(!plan||plan.x!==old.x||plan.z!==old.z||plan.length!==old.length)continue
      p.renew(plan);this.residents.push(p)
      if(p.visible)this.people.push(p)
    }
    for(const plan of choices) {
      if(stubs.has(plan))continue
      if(this.residents.length>=(this.room.people>20?this.room.people>>(this.room.standing?2:1):this.room.people))break
      if(plan.kind==='cross' && crossing>=this.room.crossing)continue
      const prior=previous.get(plan.id)
      if(prior?.visible&&this.encounters?.holds(prior.id))continue
      // Somebody who has walked on elsewhere is not also still here.
      if(prior&&this.residents.includes(prior))continue
      const retained=prior && prior.plan.x===plan.x && prior.plan.z===plan.z && prior.plan.length===plan.length
      const walker=retained?prior:new Resident(plan)
      if(!retained && this.residents.some(p=>Math.hypot(p.x-walker.x,p.z-walker.z)<2.2))continue
      if(plan.kind==='cross')crossing++
      walker.plan=plan
      this.residents.push(walker)
      if(walker.visible)this.people.push(walker)
    }
    if(stubs.size){
      if(this.room.standing)for(const c of stubs){c.still=true;c.min=-.2;c.max=.2}
      else this.footways=this.footways.filter(c=>!stubs.has(c))
    }
    // Having just arrived, the first pavements to load were those of the last place.
    if(this.settled&&this.time-this.arrived<4)this.settled=false
    if(this.room.people>20)this.gather(previous.size===0)
    this.people.push(...this.actors.filter(p=>p.visible))
    if(this.room.people>20)for(const p of this.residents){p.onward=this.onward;p.pathHere=this.pathHere;p.open=this.pavement}
  }
  /** Whether a body of this shape can stand here, asked of the buildings. */
  openAt?:(x:number,y:number,z:number)=>boolean
  /** A struck vehicle slides, waits for its driver, then drives on. One that
   * cannot is taken away once the player has gone, so no street stays shut. */
  private reel(car:TrafficCar,dt:number){
    const body=vehicleFootprint(car)
    const free=(x:number,z:number,yaw:number)=>{
      const s=Math.sin(yaw),c=Math.cos(yaw)
      if(this.openAt)for(const f of [-1,1])for(const g of [-1,1])
        if(!this.openAt(x+c*g*body.side+s*f*body.half,car.y,z-s*g*body.side+c*f*body.half))return false
      for(const o of this.cars){
        if(o===car)continue
        const d=Math.hypot(o.x-x,o.z-z)
        if(d>4||d>=Math.hypot(o.x-car.x,o.z-car.z))continue
        const size=vehicleFootprint(o),dx=o.x-x,dz=o.z-z
        if(Math.abs(dx*c-dz*s)<body.side+size.side&&Math.abs(dx*s+dz*c)<body.half+size.half)return false
      }
      return true
    }
    const n=car.knock!,rolling=!!(n.vx||n.vz||n.spin)
    const waiting=slide(car,dt,free)
    // At rest it belongs to the nearest stretch of its lane again.
    if(rolling&&!(n.vx||n.vz||n.spin))this.anchor(car)
    // Hold still only until the driver is fit to go, or the car would never
    // gain more than a single tick of speed.
    if(!waiting&&recoverable(n))return false
    car.speed=0;car.stoppedFor='vehicle'
    if(waiting)return true
    const far=Math.hypot(car.x-this.focus.x,car.z-this.focus.z)
    if(far>70&&n.age>(this.crowded&&n.hard?60:8)||far>38&&n.age>(this.crowded&&n.hard?75:45)){
      this.cars.splice(this.cars.indexOf(car),1)
      this.reconcile()
      return true
    }
    // Still in sight after a while: a car straightens up and gets going.
    if(!n.fallen&&n.age>22){n.yaw=clamp(n.yaw,-1.2,1.2);const d=Math.hypot(n.x,n.z);if(d>4.5){n.x*=4.5/d;n.z*=4.5/d}}
    return true
  }
  /** Vehicles and people with a part of their own to play. They are drawn,
   * heard, struck and spoken to like any other, but choose their own way. */
  readonly guests:TrafficCar[]=[]
  readonly actors:Resident[]=[]
  private readonly bodies:Resident[]=[]
  enter(car:TrafficCar){if(!this.guests.includes(car)){this.guests.push(car);this.cars.push(car)}}
  leave(car:TrafficCar){
    for(const list of [this.guests,this.cars]){const i=list.indexOf(car);if(i>=0)list.splice(i,1)}
  }
  private openRoads?:{of:District;graph:StreetNetwork}
  /** A route over any street in either direction, for a driver whose siren
   * excuses the signs. Undefined where the loaded streets do not connect. */
  plan(from:Position&{yaw?:number},to:Position){
    const d=this.district
    if(!d)return
    if(this.openRoads?.of!==d){
      const roads=d.roads.filter(throughRoad).map(r=>r.oneway?{...r,oneway:false}:r)
      this.openRoads={of:d,graph:new StreetNetwork({roads,restrictions:[]})}
    }
    const {graph}=this.openRoads,ahead=from.yaw===undefined?0:7
    const a=graph.nearestNode([from.x+ahead*Math.sin(from.yaw??0),from.z+ahead*Math.cos(from.yaw??0)]),b=graph.nearestNode([to.x,to.z])
    if(a===undefined||b===undefined||a===b)return
    const length=(e:Edge[])=>e.reduce((n,e)=>n+e.length,0)
    let edges=graph.route(a,b)
    // With the flow of traffic where that costs little.
    const legal=edges&&this.graph?.route(a,b)
    if(edges&&legal?.length&&length(legal)<length(edges)*1.6+50)edges=legal
    return edges?.length?new Lane(edges,this.altitude,false):undefined
  }
  /** Places in a traffic lane near a point, facing the way it runs, nearest first. */
  curbside(at:Position&{y:number},far:number){
    const out:(Position&{y:number;yaw:number;away:number})[]=[]
    for(const r of this.district?.roads??[])if(throughRoad(r)&&!r.tunnel&&r.width>=5)for(let i=1;i<r.points.length;i++){
      const [ax,az]=r.points[i-1],[bx,bz]=r.points[i],l=Math.hypot(bx-ax,bz-az)
      if(l<4||Math.abs((this.altitude.get(r.nodes[i])??0)-at.y)>2.5)continue
      const sx=(bx-ax)/l,sz=(bz-az)/l,mid=(at.x-ax)*sx+(at.z-az)*sz
      for(const slip of [0,-8,8])for(const way of r.oneway?[1]:[1,-1]){
        const t=Math.max(0,Math.min(l,mid+slip)),side=r.oneway?0:r.width/4*way
        // Traffic keeps to the left of its own direction.
        const x=ax+sx*t+sz*side,z=az+sz*t-sx*side,away=Math.hypot(x-at.x,z-at.z)
        if(away<far)out.push({x,y:at.y,z,yaw:Math.atan2(sx*way,sz*way),away})
      }
    }
    return out.sort((a,b)=>a.away-b.away)
  }
  /** Mapped street points in a ring around a place, on about the same level. */
  *corners(at:Position&{y:number},near:number,far:number):Generator<Position>{
    for(const r of this.district?.roads??[])if(throughRoad(r)&&!r.tunnel&&r.width>=5)for(let i=0;i<r.points.length;i++){
      const [x,z]=r.points[i],d=Math.hypot(x-at.x,z-at.z)
      if(d>near&&d<far&&Math.abs((this.altitude.get(r.nodes[i])??0)-at.y)<2.5)yield {x,z}
    }
  }
  /** The pavement's edge every so many metres along streets in a ring around a place, with
   * the heading of the lane beside it. Traffic keeps to the left. */
  *kerbs(at:Position&{y:number},near:number,far:number,every=30):Generator<Position&{yaw:number}>{
    for(const r of this.district?.roads??[])if(throughRoad(r)&&!r.tunnel&&!r.bridge&&r.width>=5)for(let i=1;i<r.points.length;i++){
      const [ax,az]=r.points[i-1],[bx,bz]=r.points[i],l=Math.hypot(bx-ax,bz-az)
      if(l<16||Math.abs((this.altitude.get(r.nodes[i])??0)-at.y)>2.5)continue
      const sx=(bx-ax)/l,sz=(bz-az)/l,out=r.width/2+.8
      const count=Math.max(1,Math.round(l/every))
      for(let n=0;n<count;n++)for(const way of r.oneway?[1]:[1,-1]){
        const t=(n+.5)/count*l,x=ax+sx*t+sz*out*way,z=az+sz*t-sx*out*way,d=Math.hypot(x-at.x,z-at.z)
        if(d>near&&d<far)yield {x,z,yaw:Math.atan2(sx*way,sz*way)}
      }
    }
  }
  /** Hand a resident over to whatever has just knocked them down. */
  take(person:Resident){
    for(const list of [this.residents,this.people,this.actors]){const i=list.indexOf(person);if(i>=0)list.splice(i,1)}
  }
  private anchor(car:TrafficCar){
    const n=car.knock!,{x,z,yaw}=car,lane=car.lane
    let best=car.offset,gap=Infinity
    for(const s of lane.samples){
      const d=(s.x-x)**2+(s.z-z)**2
      if(Math.abs(s.s-car.offset)<45&&d<gap&&s.s<lane.metres-4){gap=d;best=s.s}
    }
    if(!Number.isFinite(gap))return
    car.offset=best;n.x=n.z=n.yaw=0
    car.knock=undefined;lane.place(car);car.knock=n
    n.x=x-car.x;n.z=z-car.z;n.yaw=wrap(yaw-car.yaw)
    car.x=x;car.z=z;car.yaw=yaw
  }
  private footways:WalkPlan[]=[]
  private passable?:(x:number,z:number)=>boolean
  /** The next stretch of pavement from one end of another: straight on, round
   * the corner, or nothing where the way is not clear. */
  private pathHere=({x,z}:Position)=>{
    let best:WalkPlan|undefined,gap=3.4
    for(const p of this.footways){
      if(p.still||p.length<12)continue
      const along=(x-p.x)*p.ux+(z-p.z)*p.uz,off=Math.abs((x-p.x)*p.uz-(z-p.z)*p.ux)
      if(along>0&&along<p.length&&off<gap){gap=off;best=p}
    }
    return best
  }
  private onward=(r:WalkPlan,direction:number,paired:boolean,habit:number)=>{
    const at=direction>0?r.length:0,x=r.x+r.ux*at,z=r.z+r.uz*at,ways:Way[]=[]
    for(const plan of this.footways){
      if(plan.id===r.id||plan.still||paired&&(plan.min>-1||plan.max<1))continue
      for(const way of [1,-1]){
        const q=way>0?0:plan.length,dx=plan.x+plan.ux*q-x,dz=plan.z+plan.uz*q-z,far=Math.hypot(dx,dz)
        if(far>9||(plan.ux*r.ux+plan.uz*r.uz)*way*direction<-.35||(dx*r.ux+dz*r.uz)*direction<-2.5)continue
        let open=true
        for(let d=.5;d<far&&open;d+=.5)open=!!this.passable?.(x+dx*d/far,z+dz*d/far)
        if(!open)continue
        const aside=(w:number)=>{for(let d=0;d<=far;d+=.5)if(!this.passable!(x+(dx*d+dz*w)/(far||1),z+(dz*d-dx*w)/(far||1)))return false;return true}
        ways.push({plan,direction:way,room:far>.5&&aside(.5)&&aside(-.5)?.5:0})
      }
    }
    return ways.length?ways[hash(habit,r.id)%ways.length]:undefined
  }
  private gathered=0
  /** Whether the player could see somebody at this spot. Known only where the
   * buildings are: without it, new arrivals simply keep their distance. */
  inSight?:(x:number,z:number)=>boolean
  /** Shop doors nearby. People queue for something to eat or collect, not along a closed shutter. */
  doors?:readonly Door[]
  /** Railings along the water, for people to lean on. */
  rails:readonly {x:number;z:number;yaw:number}[]=[]
  /** Keep the pavements around the player peopled. Those left far behind come
   * back round a corner; nobody appears close by or straight ahead. */
  private gather(fresh=false,ahead=0){
    const far=(p:Position)=>Math.hypot(p.x-this.focus.x,p.z-this.focus.z)
    const count=new Map<number,number>()
    for(const p of this.residents)count.set(p.plan.id,(count.get(p.plan.id)??0)+1)
    // Too many round the corner, where they are no company to anybody.
    const away=this.room.standing&&this.inSight?this.residents.filter(p=>far(p)>34&&!this.inSight!(p.x,p.z)):[]
    let idle=away.length-this.room.people*.25
    const spare=()=>{
      if(this.residents.length<this.room.people)return true
      while(idle>0&&away.length){
        const p=away.reduce((a,b)=>far(b)>far(a)?b:a);away.splice(away.indexOf(p),1)
        if(p.plan.kind!=='walk'||p.alarmed||this.encounters?.holds(p.id)||!this.residents.includes(p))continue
        this.residents.splice(this.residents.indexOf(p),1);idle--
        if(this.people.includes(p))this.people.splice(this.people.indexOf(p),1)
        return true
      }
      let worst=-1,gap=this.inSight?64:88
      for(const [i,p] of this.residents.entries()){
        if(p.plan.kind!=='walk'||p.alarmed||this.encounters?.holds(p.id))continue
        const d=far(p);if(d>gap&&(d>88||!this.inSight!(p.x,p.z))){gap=d;worst=i}
      }
      if(worst<0)return false
      const [gone]=this.residents.splice(worst,1)
      if(this.people.includes(gone))this.people.splice(this.people.indexOf(gone),1)
      return true
    }
    let left=fresh?this.room.people:3
    // Squares and waterfronts without shops take whoever the shops have no room for.
    const quiet=this.residents.length<this.room.people*.92?4:9
    const reach=this.inSight?56:72
    const near=this.footways.filter(p=>!p.halt).map(plan=>({plan,d:this.inSight?nearest(plan,this.focus):Math.hypot(plan.x+plan.ux*plan.length/2-this.focus.x,plan.z+plan.uz*plan.length/2-this.focus.z)}))
      .filter(n=>n.d<reach).map(n=>({...n,lined:this.lined(n.plan),late:this.unseen(n.plan)||(this.room.standing&&this.inSight&&n.d<26?-3:0)}))
      .sort((a,b)=>(count.get(a.plan.id)??0)*30+a.d-a.lined*50-(count.get(b.plan.id)??0)*30-b.d+b.lined*50)
    /** One arrival, with whoever comes along. False without a free place, undefined when nobody can be spared. */
    const put=(plan:WalkPlan,tries:number,within:number):boolean|undefined=>{
      const id=hash(plan.id,700+ ++this.gathered)
      // Of a few places along the way, the one nearest the player: a street is
      // as busy as the stretch somebody is actually looking at.
      let at=-1,best=within===46?Infinity:within
      for(let k=0;k<tries;k++){
        const t=.04+.92*(hash(id,3+k*100)%100)/100
        const x=plan.x+plan.ux*plan.length*t,z=plan.z+plan.uz*plan.length*t,d=far({x,z})
        const front=(x-this.focus.x)*Math.sin(ahead)+(z-this.focus.z)*Math.cos(ahead)
        const hidden=!fresh&&d>18&&d<46&&!!this.inSight&&!this.inSight(x,z)
        // On arrival most of them belong where the player is looking.
        const off=fresh?d-.45*front:d
        if(off>=best||fresh&&within<46&&d>=within||d<(fresh?3:front<-.35*d||hidden?18+(this.inSight?0:2):46)||this.residents.some(p=>p.id===id||Math.hypot(p.x-x,p.z-z)<1.7))continue
        at=t;best=off
      }
      if(at<0)return false
      if(!spare())return undefined
      if(this.room.standing&&(plan.still||hash(id,41)%10<4)&&this.assemble(plan,at,id,spare)){
        count.set(plan.id,(count.get(plan.id)??0)+1);left--
        return true
      }
      if(plan.still)return false
      const walker=new Resident(plan,id,at)
      // Three in four come towards the player: they pass close by, where a face can be seen.
      if(this.room.standing&&hash(id,29)%4)walker.headFor(this.focus)
      walker.onward=this.onward;walker.open=this.pavement;this.distinct(walker)
      this.residents.push(walker);this.people.push(walker)
      count.set(plan.id,(count.get(plan.id)??0)+1);left--
      if(this.inSight&&hash(id,19)%10<4&&spare()){
        const friend=new Resident(plan,hash(plan.id,700+ ++this.gathered),at)
        friend.onward=this.onward;friend.open=this.pavement;this.distinct(friend)
        if(friend.join(walker)&&!this.residents.some(p=>p.id===friend.id||p!==walker&&Math.hypot(p.x-friend.x,p.z-friend.z)<1.2)){
          this.residents.push(friend);this.people.push(friend);count.set(plan.id,count.get(plan.id)!+1);left--
        }
      }
      return true
    }
    // Those at the bus stops first: nobody else has to stand just there.
    for(const plan of this.footways){
      if(!plan.halt||far(plan)>62)continue
      const have=this.residents.filter(p=>p.plan.id===plan.id)
      if(have.length>=plan.halt.count)continue
      for(const post of waitForBus(plan,plan.halt.inward,plan.halt.count,plan.id,this.passable!)){
        const x=plan.x+plan.ux*post.along+post.side*plan.uz,z=plan.z+plan.uz*post.along-post.side*plan.ux,d=far({x,z})
        if(d<(fresh?1.4:this.inSight&&!this.inSight(x,z)?18:46)||this.residents.some(p=>Math.hypot(p.x-x,p.z-z)<.5))continue
        if(!spare())return
        const who=new Resident(plan,hash(plan.id,700+ ++this.gathered),0)
        who.onward=this.onward;who.pathHere=this.pathHere;who.open=this.pavement;who.settle(post);this.distinct(who)
        this.residents.push(who);this.people.push(who);count.set(plan.id,(count.get(plan.id)??0)+1);left--
      }
    }
    // The stretches in sight come first, nearest first and closer together:
    // the street round the player is what a stranger judges the town by.
    const close=this.room.standing&&this.inSight?near.filter(n=>n.d<30&&n.late<0).sort((a,b)=>a.d-b.d):[]
    const here=(plan:WalkPlan)=>this.residents.reduce((n,p)=>n+(p.plan.id===plan.id&&far(p)<30?1:0),0)
    for(let turn=0,share=left*.6;turn<(fresh?12:2)&&close.length;turn++)for(const {plan,lined} of close){
      if(left<=(fresh?share*2/3:1))break
      if(here(plan)<Math.min(plan.length,50)/(lined>.5?1.45:3)&&put(plan,8,30)===undefined)return
    }
    for(let turn=0;turn<(this.room.standing?21:6)&&left>0;turn++)for(const {plan,lined,late} of near){
      if(left<=0)return
      const ring=turn-late
      if(ring<0)continue
      if((count.get(plan.id)??0)>(this.room.standing&&lined<.5?Math.floor(ring/3):ring)||ring>=clamp(Math.round(plan.length/(lined>.5?2:this.room.standing?quiet:this.inSight?4:6)),1,lined>.5?18:quiet<9?12:6))continue
      if(put(plan,this.room.standing?4:1,46)===undefined)return
    }
  }

  private settled=false
  private arrived=-Infinity
  /** Where the people of this street are gathered: the player. */
  get centre():Readonly<Position>{return this.focus}
  private resettle(yaw:number){
    this.views.clear()
    const stay=(p:Resident)=>p.plan.kind!=='walk'||p.alarmed||!!this.encounters?.holds(p.id)
    const gone=new Set(this.residents.filter(p=>!stay(p)))
    for(const list of [this.residents,this.people])for(let i=list.length;i--;)if(gone.has(list[i]!))list.splice(i,1)
    this.gather(true,yaw)
    if(this.crowded){this.fillView();this.reconcile()}
  }
  private readonly views=new Map<number,number>()
  private viewed:Position&{at:number}={x:Infinity,z:Infinity,at:0}
  /** How long a footway waits its turn: those the player can look along are
   * peopled first, and those behind the houses after them. */
  private unseen(plan:WalkPlan){
    if(!this.room.standing||!this.inSight)return 0
    // The lens turns and catches up while the player stands: look again now and then.
    if(Math.hypot(this.viewed.x-this.focus.x,this.viewed.z-this.focus.z)>5||Math.abs(this.time-this.viewed.at)>2){this.views.clear();this.viewed={x:this.focus.x,z:this.focus.z,at:this.time}}
    let late=this.views.get(plan.id)
    if(late===undefined){
      const seen=[.1,.5,.9].filter(t=>{
        const x=plan.x+plan.ux*plan.length*t,z=plan.z+plan.uz*plan.length*t
        return Math.hypot(x-this.focus.x,z-this.focus.z)<52&&this.inSight!(x,z)
      }).length
      this.views.set(plan.id,late=seen?0:3)
    }
    return late
  }
  private readonly fronts=new Map<number,number>()
  /** Share of a footway that has shops along it. The town does not move. */
  private lined(plan:WalkPlan){
    if(!this.room.standing)return 0
    if(plan.shore)return .5
    let f=this.fronts.get(plan.id)
    if(f===undefined)this.fronts.set(plan.id,f=frontage(plan,this.district?.buildings??[]))
    return f
  }
  private readonly pavement=(x:number,z:number)=>!!this.passable?.(x,z)
  /** Nobody arrives next to somebody with the same body and clothes. */
  private distinct(who:Resident){
    if(this.room.standing)who.variant=unlike(who.id,who.variant,who.x,who.z,this.residents)
  }
  /** Put one group on the pavement beside a footway. */
  private assemble(plan:WalkPlan,at:number,id:number,spare:()=>boolean){
    const lean=this.rails.length?leaning(plan,plan.length*at,id,this.rails,this.passable!):[]
    const door=!lean.length&&this.lined(plan)>.5&&hash(id,77)%100<24?this.doors?queueDoor(plan,plan.length*at,this.doors):plan.length*at:undefined
    const line=door===undefined?[]:queue(plan,door,id,this.passable!)
    let group=lean.length?lean:line.length?line:posts(plan,plan.length*at,id,this.passable!)
    if(!group.length&&plan.still)group=linger(plan,plan.length*at,id,this.passable!)
    const spot=(p:Post)=>({x:plan.x+plan.ux*p.along+p.side*plan.uz,z:plan.z+plan.uz*p.along-p.side*plan.ux})
    if(!group.length||group.some(p=>{const q=spot(p);return Math.hypot(q.x-this.focus.x,q.z-this.focus.z)<3||this.residents.some(o=>Math.hypot(o.x-q.x,o.z-q.z)<1.7)}))return false
    for(const [i,post] of group.entries()){
      if(!spare())return i>0
      const who=new Resident(plan,i?hash(plan.id,700+ ++this.gathered):id,at)
      who.onward=this.onward;who.open=this.pavement;who.settle(post);this.distinct(who)
      this.residents.push(who);this.people.push(who)
    }
    return true
  }
  /** Lanes come and go with their drivers. Keep one lamp per approach. */
  private reconcile(){
    const lamps=new Map(this.signals.map(s=>[s.id,s]))
    // Every driver on an approach must read the same physical lamp.
    const bound=this.cars.filter(c=>!c.free)
    for(const lane of new Set(bound.map(c=>c.lane)))for(const control of lane.controls){
      const shared=lamps.get(control.signal.id)
      if(shared)control.signal=shared
      else lamps.set(control.signal.id,control.signal)
    }
    this.signals.length=0
    this.signals.push(...lamps.values())
    for(const s of this.signals)setPhase(s,this.time)
    const passing=new Set(this.junctions.map(j=>j.passing?.car))
    this.junctions=intersections(bound)
    for(const j of this.junctions){
      const held=j.approaches.filter(a=>passing.has(a.car)&&Math.abs(approachGap(a))<dimensions[a.car.kind].half+4.3)
      if(held.length===1)j.passing=held[0]
    }
    this.revision++
  }
  /** A driver keeps its identity after leaving the way where it started.
   * Whoever starts there next is somebody else. */
  private join(car:TrafficCar){
    while(this.cars.some(c=>c!==car&&c.id===car.id))car.id=20_000_000_000+hash(car.slot,++this.arrivals)
    this.cars.push(car)
  }
  private outside=(p:readonly [number,number])=>Math.hypot(p[0]-this.focus.x,p[1]-this.focus.z)>170
  private leadsOn(c:{road:Road;back:boolean}){
    const edges=directed(c.road,c.back),last=edges.at(-1)
    if(!last||edges[0].from===last.to)return true
    // Beyond the streamed window the onward streets are simply not loaded yet.
    if(Math.hypot(last.b[0]-this.focus.x,last.b[1]-this.focus.z)>reach)return true
    return continueRoute(this.graph!,edges,1,60,this.district!.restrictions,this.outside).added>=30
  }
  /** Intersect the smoothed tyre path with the rendered bar. Reserve
   * space ahead of the leading bumper on the upstream side. */
  private holdAtSun(lane:Lane){
    const signal=this.sunLight,stop=this.sun?.stop
    if(!signal||!stop)return
    const along=(p:Sample)=>(p.x-stop.x)*stop.ux+(p.z-stop.z)*stop.uz
    const i=lane.samples.findIndex(p=>p.edge.road.id===signal.roadId&&along(p)>=0)
    if(i<1||lane.samples[i-1].edge.road.id!==signal.roadId)return
    const a=lane.samples[i-1],b=lane.samples[i]
    const line=mix(a.s,b.s,-along(a)/(along(b)-along(a)))
    const margin=stop.depth/2+.56
    lane.controls.push({at:line,signal,margin})
    const last=lane.samples.findLastIndex(p=>contains(p.x,p.z,sunBox))
    if(last>=0&&last+1<lane.samples.length)lane.box={bar:line-margin,first:lane.index(line)+1,exit:lane.samples[last+1].s}
    return line
  }
  /** Junction rules follow the street, so any driver on it obeys them. */
  /** The real bus stops of this neighbourhood. */
  private halts:StopKerb[]=[]
  /** Where a bus on this lane pulls up, its door a step short of the pole. */
  private calls(lane:Lane){
    const out:ShuttleStop[]=[]
    for(const k of this.halts){
      let at=-1,best=Infinity
      for(const p of lane.samples){
        if(Math.sin(p.yaw)*k.ux+Math.cos(p.yaw)*k.uz<.9)continue
        const dx=k.x-p.x,dz=k.z-p.z,d=Math.hypot(dx,dz)
        // The pavement has to be on the left, where the doors are.
        if(d<Math.min(best,p.edge.road.width/2+1)&&dx*k.nx+dz*k.nz>0&&Math.cos(p.yaw)*k.nx-Math.sin(p.yaw)*k.nz>0){best=d;at=p.s}
      }
      if(at>10)out.push({id:k.id,source:'osm',x:k.x,y:0,z:k.z,yaw:Math.atan2(k.ux,k.uz),at:at-5})
    }
    return out.sort((a,b)=>a.at-b.at)
  }
  /** Buses run where people are waiting for them: a driver whose way passes a stop is at the wheel of one. */
  private enlist(car:TrafficCar){
    const most=Math.min(3,this.halts.length)
    if(!this.room.standing||car.lane.box||car.lane.cidade||this.cars.filter(c=>c.kind==='bus'&&!c.lane.loop).length>=most)return
    const stops=this.calls(car.lane),first=stops.find(s=>s.at>car.offset+14)
    if(!first||car.lane.samples.some(p=>p.s>car.offset-8&&p.s<first.at+30&&(p.edge.road.width<5.5||p.edge.road.kind==='service')))return
    const all=routesOf(first.id).filter(r=>!r.startsWith('N')),fresh=all.filter(r=>!this.cars.some(c=>c.lineNo===r)),lines=fresh.length?fresh:all
    car.lineNo=lines[car.id%Math.max(1,lines.length)]??'3'
    car.kind='bus';car.lane.stops.push(...stops)
  }
  private prepare(lane:Lane){
    configureLane(lane,this.district!,false,this.sun&&this.sunLight)
    lane.box=undefined
    this.holdAtSun(lane)
    lane.cidade=lane.edges.some(e=>e.road.id===cidadeApproach)?cidadeLimits(lane.samples):undefined
  }
  /** Give a driver the next streets before braking for the end of this one. */
  private extend(car:TrafficCar,fresh=false){
    const lane=car.lane
    if(!this.graph||!this.district||!fresh&&(!car.canContinue||lane.metres-car.offset>routeAhead*.5))return false
    const at=lane.samples[lane.index(car.offset)].edge
    let first=lane.edges.indexOf(at),behind=0
    while(first>0&&behind<32)behind+=lane.edges[--first].length
    const next=continueRoute(this.graph,lane.edges.slice(first),car.id,routeAhead,this.district.restrictions,this.outside)
    if(next.added<12)return false
    const path=new Lane(next.edges,this.altitude,false)
    path.journey=true
    this.prepare(path)
    // The nearest segment may straddle the node where the street changes.
    if(!path.adopt(car,true))return false
    if(car.kind==='bus')path.stops.push(...this.calls(path))
    if(!lane.journey)car.slot=20_000_000_000+hash(car.id,++this.arrivals)
    return true
  }
  /** Retire drivers only after they leave the neighbourhood, and let others
   * drive in from outside the near field. Nobody vanishes or appears in view. */
  private circulate(){
    let changed=false
    for(const car of [...this.cars]){
      if(car.free)continue
      if(!car.lane.loop&&car.lane.metres-car.offset<routeAhead*.4)changed=this.extend(car)||changed
      if(car.kind==='bus'&&(!car.lane.journey||car.door)||car.lane.loop||car.pickup||Math.hypot(car.x-this.focus.x,car.z-this.focus.z)<(this.crowded&&this.inSight?86:leaving))continue
      const stuck=car.speed<.1&&car.stoppedFor==='end'
      const away=(car.x-this.focus.x)*Math.sin(car.yaw)+(car.z-this.focus.z)*Math.cos(car.yaw)>0
      // Past the next corner and driving off, it is of no more use to a busy street.
      const gone=this.crowded&&this.inSight?!this.inSight(car.x,car.z):Math.hypot(car.x-this.focus.x,car.z-this.focus.z)>reach
      if(!stuck&&!(away&&gone))continue
      this.cars.splice(this.cars.indexOf(car),1)
      changed=true
    }
    if(this.cars.length<this.room.cars)changed=this.arrive()||changed
    if(changed)this.reconcile()
  }
  /** Up to half the drivers start on the stretches the player can look along.
   * Spread evenly, all but one or two of them drove behind the houses. */
  private fillView(){
    const most=Math.round(this.room.cars*.5),spots:{c:ReturnType<typeof localWays>[number];s:number;d:number}[]=[]
    for(const c of this.sources){
      if(this.transferred.has(c.id)||c.road.kind==='service')continue
      const lane=localLane(c.road,c.back,this.altitude)
      if(lane.loop||lane.metres<30)continue
      for(let s=8+hash(c.id,5)%9;s<lane.metres-10;s+=15+hash(c.id,Math.round(s))%14){
        const p=lane.samples[lane.index(s)]!,d=Math.hypot(p.x-this.focus.x,p.z-this.focus.z)
        if(d>15&&d<105&&this.inSight!(p.x,p.z))spots.push({c,s,d})
      }
    }
    spots.sort((a,b)=>a.d-b.d)
    const seen=(c:TrafficCar)=>Math.hypot(c.x-this.focus.x,c.z-this.focus.z)<105&&this.inSight!(c.x,c.z)
    let count=this.cars.filter(seen).length
    // Drivers nobody can see make way for those who will be seen.
    for(let i=this.cars.length;i--&&this.room.cars-this.cars.length<Math.min(most-count,spots.length);){
      const v=this.cars[i]!
      if(v.kind!=='bus'&&!v.lane.loop&&!v.lane.box&&!v.lane.cidade&&!v.pickup&&!this.guests.includes(v)&&!seen(v))this.cars.splice(i,1)
    }
    for(const [k,{c,s}] of spots.entries()){
      if(count>=most||this.cars.length>=this.room.cars)return
      // Each driver has a lane object of its own: journeys are extended one by one.
      const lane=localLane(c.road,c.back,this.altitude),p=lane.samples[lane.index(s)]!
      if(this.cars.some(v=>Math.hypot(v.x-p.x,v.z-p.z)<13))continue
      const id=20_000_000_000+hash(c.id,2000+k)
      if(this.cars.some(v=>v.id===id||v.slot===id))continue
      const car=new TrafficCar(id,c.road.width<4.5||id%4===0?'bike':'car',lane,s)
      lane.journey=true;this.prepare(lane);this.extend(car,true)
      if(!car.canContinue)continue
      this.enlist(car)
      this.cars.push(car);count++
    }
  }
  /** Spread further drivers over the nearby streets of a fresh district. */
  private fill(){
    if(this.crowded&&this.inSight)this.fillView()
    for(const wanted of [0,1,2])for(const c of this.sources){
      if(this.cars.length>=this.room.cars)return
      if(this.transferred.has(c.id))continue
      const lane=localLane(c.road,c.back,this.altitude)
      if(lane.loop||lane.metres<30)continue
      for(let k=0;k<4;k++){
        const s=8+hash(c.id,wanted*11+k)%Math.floor(lane.metres-18),p=lane.samples[lane.index(s)]
        if(Math.hypot(p.x-this.focus.x,p.z-this.focus.z)>arriving||
           Math.hypot(p.x-this.focus.x,p.z-this.focus.z)<9||
           this.cars.some(v=>Math.hypot(v.x-p.x,v.z-p.z)<13))continue
        const id=20_000_000_000+hash(c.id,1000+wanted)
        if(this.cars.some(v=>v.id===id||v.slot===id))break
        const car=new TrafficCar(id,c.road.width<4.5||id%5<2?'bike':'car',lane,s)
        lane.journey=true
        this.prepare(lane)
        this.extend(car,true)
        if(!car.canContinue&&car.lane.box&&car.offset>car.lane.box.bar-20)break
        this.cars.push(car)
        break
      }
    }
  }
  private get crowded(){return this.room.people>20}
  private arrive(){
    const list=this.crowded?this.flows:this.sources
    if(!list.length||!this.district||!this.graph)return false
    let spare:TrafficCar|undefined,best=Infinity
    for(let k=0;k<14;k++){
      const seed=hash(++this.arrivals,97),c=list[seed%list.length]
      if(this.transferred.has(c.id)||k<10&&this.cars.filter(v=>v.roadId===c.road.id).length>=(this.crowded?Math.max(1,c.road.lanes,Math.floor(c.distance/40)):1))continue
      const lane=localLane(c.road,c.back,this.altitude)
      if(lane.loop)continue
      for(let s=8;s<lane.metres-10;s+=7){
        const p=lane.samples[lane.index(s)],dx=p.x-this.focus.x,dz=p.z-this.focus.z,d=Math.hypot(dx,dz)
        // Inbound traffic only: the new driver is heading for this street.
        // Round a corner is as good as far away.
        const hidden=this.crowded&&!!this.inSight&&d>58&&!this.inSight(p.x,p.z)
        if(d<arriving&&!hidden||d>reach-6||dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw)>-.35*d)continue
        if(this.cars.some(v=>Math.hypot(v.x-p.x,v.z-p.z)<18))break
        const id=20_000_000_000+hash(c.id,this.arrivals)
        if(this.cars.some(v=>v.id===id||v.slot===id))break
        const car=new TrafficCar(id,c.road.width<4.5||seed%3===0?'bike':'car',lane,s)
        lane.journey=true
        this.prepare(lane)
        this.extend(car,true)
        if(!car.canContinue&&car.lane.box&&car.offset>car.lane.box.bar-20)break
        // Prefer drivers whose journey passes where the player can see it.
        let near=Infinity
        for(const q of car.lane.samples)near=Math.min(near,Math.hypot(q.x-this.focus.x,q.z-this.focus.z))
        if(near<best){best=near;spare=car}
        break
      }
      if(best<(this.crowded?16:50))break
    }
    if(!spare)return false
    this.enlist(spare)
    spare.speed=spare.limit*.8
    this.cars.push(spare)
    return true
  }

  /** A handed-over car no longer participates in either live or offscreen
   * service. Retire its original lane slot, including recycled arrival IDs. */
  release(car:TrafficCar){
    const i=this.cars.indexOf(car)
    if(i<0||car.kind==='bus'||car.speed!==0||car.stoppedFor!=='hail'||!car.pickup)return false
    if(car.lane.cidade&&!cidadePickup(car.lane.cidade,car.offset,vehicleFootprint(car)))return false
    this.cars.splice(i,1)
    const service=this.service.indexOf(car)
    if(service>=0)this.service.splice(service,1)
    this.transferred.add(car.slot)
    // Retain grants already held by other drivers at adjacent junctions.
    for(const j of this.junctions){
      if(j.passing?.car===car)j.passing=undefined
      j.approaches=j.approaches.filter(a=>a.car!==car)
    }
    return true
  }

  /** Everything standing in the road that a driver goes round, including a
   * motorcycle left lying after a crash. */
  private around():readonly ParkedVehicle[]{
    const down=this.cars.filter(lies)
    return down.length?[...this.parked,...down]:this.parked
  }
  setParked(vehicles:readonly ParkedVehicle[]) {
    this.parked=vehicles
    const around=this.around()
    for(const car of this.cars){
      if(car.free)continue
      car.lane.place(car)
      car.parkClearance(lies(car)?vehicles:around,car.distance===0?1:.02)
    }
  }

  /** Which way the player is pressing: ahead 1, astern -1. */
  nudge=0
  /** A driver standing against the player's car gives it room when the player
   * leans on the pedal, and asks whoever is behind to do likewise. */
  private giveWay(car:TrafficCar,dt:number,player:RoadUser,parked:readonly ParkedVehicle[]){
    if(car.hold>0){car.hold-=dt;car.speed=0;return true}
    if(!car.retreat){
      const s=Math.sin(player.yaw)*this.nudge,c=Math.cos(player.yaw)*this.nudge,dx=car.x-player.x,dz=car.z-player.z
      const mine=vehicleFootprint(player),its=vehicleFootprint(car),along=dx*s+dz*c,turn=car.yaw-player.yaw
      const cos=Math.abs(Math.cos(turn)),sin=Math.abs(Math.sin(turn))
      const shut=this.nudge!==0&&player.driving&&Math.abs(player.speed)<.9&&car.canBack&&Math.abs(car.y-player.y)<1.67&&along>0&&
        along<mine.half+its.half*cos+its.side*sin+1.7&&Math.abs(dx*c-dz*s)<mine.side+its.side*cos+its.half*sin+.1&&
        Math.sin(car.yaw)*dx+Math.cos(car.yaw)*dz<-1
      car.pressed=shut?car.pressed+dt:0
      if(car.pressed<.7)return false
      car.pressed=0;car.retreat=5
    }
    const touches=(pose:TrafficCar,o:TrafficCar|ParkedVehicle,room:number)=>{
      if(Math.abs(o.y-pose.y)>1.67||Math.hypot(o.x-pose.x,o.z-pose.z)>=Math.hypot(o.x-car.x,o.z-car.z))return false
      const a=vehicleFootprint(pose),b=vehicleFootprint(o)
      return separation({x:pose.x,z:pose.z,yaw:pose.yaw,width:a.side*2,depth:a.half*2},{x:o.x,z:o.z,yaw:o.yaw,width:b.side*2,depth:b.half*2})<room
    }
    const free=(pose:TrafficCar)=>{
      for(const o of this.cars)if(o!==car&&touches(pose,o,.45)){
        if(o.canBack&&!o.retreat&&!o.hold)o.retreat=car.retreat+.3
        return false
      }
      if(parked.some(o=>!o.seated&&touches(pose,o,.2)))return false
      const body=vehicleFootprint(pose),s=Math.sin(pose.yaw),c=Math.cos(pose.yaw)
      return !this.people.some(p=>{
        const dx=p.x-pose.x,dz=p.z-pose.z,v=dx*s+dz*c
        return Math.abs(p.y-pose.y)<1.67&&v<0&&v>-body.half-1&&Math.abs(dx*c-dz*s)<body.side+.35
      })
    }
    // Shut in at both ends: give up after a while and carry on as usual.
    if(!car.back(dt,parked,free)&&(car.pressed+=dt)>4){car.pressed=car.retreat=0}
    return true
  }

  /** Whether anybody drives towards this car within the length of a pass. */
  private oncoming(car:TrafficCar){
    const ux=Math.sin(car.yaw),uz=Math.cos(car.yaw)
    return this.cars.some(o=>{const dx=o.x-car.x,dz=o.z-car.z,d=dx*ux+dz*uz;return o!==car&&d>0&&d<46&&Math.abs(dx*uz-dz*ux)<9&&Math.cos(o.yaw-car.yaw)<-.5&&Math.abs(o.y-car.y)<2})
  }
  /** Whether anything is parked beside a spot. */
  besideParked?:(x:number,z:number)=>boolean
  private readonly stand={x:Infinity,z:Infinity,since:0}
  /** The player, once they have stood in one spot for a while, as something to drive round. */
  private planted(player:RoadUser):ParkedVehicle|undefined{
    const q=this.stand
    if(player.driving||player.exitArea||Math.abs(player.speed)>.6||Math.hypot(player.x-q.x,player.z-q.z)>.6){q.x=player.x;q.z=player.z;q.since=this.time;return}
    if(this.time-q.since<4)return
    return {id:-1,x:player.x,y:player.y,z:player.z,yaw:player.yaw,steer:0,kind:'bike',width:1.2,onFoot:true} as ParkedVehicle
  }
  step(dt:number,player:RoadUser) {
    if(!Number.isFinite(dt) || dt<=0)return
    if(this.later)this.settlePeople()
    const far=Math.hypot(player.x-this.focus.x,player.z-this.focus.z)>40
    this.focus.x=player.x;this.focus.z=player.z
    // Arriving somewhere new: nobody has been seen yet, so everybody can take
    // up a place where the player will find them.
    if(this.room.standing&&this.inSight&&(far||!this.settled)){this.settled=true;if(far)this.arrived=this.time;this.resettle(player.yaw)}
    this.review-=dt
    if(this.review<=0){this.review=.5;this.circulate();if(this.room.people>20)this.gather(false,player.yaw)}
    const n=Math.ceil(dt*30)
    for(let i=0;i<n;i++) {
      this.time+=dt/n
      for(const signal of this.signals)setPhase(signal,this.time)
      if(!this.onRoute && this.service.length){
        for(const c of this.service[0].lane.controls)setPhase(c.signal,this.time)
        for(const car of this.service) {
          car.junctionGap=Infinity
          car.advance(dt/n,player,[],this.service,this.parked)
        }
      }
      this.people.length=0
      const threats=this.openAt?player.driving?[player,...this.guests]:this.guests:[]
      for(const person of this.residents){
        if(person.visible&&this.encounters?.holds(person.id)){
          person.speed=0;person.action='idle'
        }else if(this.openAt&&person.dodge(dt/n,threats,this.openAt)){
        }else person.advance(dt/n,this.time,player,this.cars,this.residents,this.parked)
        if(person.visible)this.people.push(person)
      }
      for(const person of this.actors){
        if(person.visible&&this.encounters?.holds(person.id)){person.speed=0;person.action='idle'}
        else if(this.openAt&&person.dodge(dt/n,threats,this.openAt)){}
        else person.advance(dt/n,this.time,player,this.cars,this.actors,this.parked)
        if(person.visible)this.people.push(person)
      }
      if(this.room.standing)partCompany(this.residents,dt/n,this.parting??=id=>!!this.encounters?.holds(id))
      if(this.openAt){
        this.bodies.length=0
        for(const p of this.people)if(this.actors.includes(p)||this.encounters?.holds(p.id))this.bodies.push(p)
        for(const car of this.cars){car.bodies=this.bodies;car.cordon=this.cordon}
      }
      for(const car of this.cars)car.junctionGap=Infinity
      arbitrate(this.junctions)
      const all=this.around(),planted=this.planted(player)
      for(const car of [...this.cars]){
        const around=planted&&!car.lane.loop&&!car.free&&!car.pickup&&inWay(car,planted)?[...all,{...planted,yaw:car.yaw}]:all
        if(around!==all){car.borrow=!this.oncoming(car);car.tight=!!this.besideParked?.(player.x,player.z)}
        if(this.openAt&&(!car.knock||car.canBack||car.retreat>0||car.hold>0)&&this.giveWay(car,dt/n,player,around))continue
        if(car.knock&&!car.free&&this.reel(car,dt/n))continue
        car.advance(dt/n,player,this.people,this.cars,around)
      }
    }
  }
}
