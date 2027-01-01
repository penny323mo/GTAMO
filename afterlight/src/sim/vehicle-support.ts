import type {AxleBody} from './axle-dynamics.ts'
import type {Object3D} from 'three'
import {designs,type VehicleKind} from '../actors/chassis.ts'
import {mounts} from '../actors/mounts.ts'
import {marinePart} from '../world/marine-roads.ts'
import type {View} from '../world/stream.ts'
import {surface} from '../world/street.ts'
import {clamp} from '../world/types.ts'
import {walkFloor} from '../world/walks.ts'

type Vehicle={x:number;y:number;z:number;yaw:number;kind:VehicleKind;steer?:number;ride?:AxleBody;seated?:boolean}
type Scene=Pick<View,'district'|'altitude'>
type Section={x:number;z:number;y:number;dx:number;dz:number;dy:number;
  inv:number;half:number;gov:boolean;marine:boolean;road:number;paving:number}
type Wheel={x:number;z:number;front:boolean;hub?:Object3D;spin?:Object3D;rest:number;height:number;travel:number}
type Rig={wheels:Wheel[];front:number;rear:number;track:number;pivot:number}

/** The pose is separate from the world-space collision body. Y is the
 * supported visual origin and angles are in radians, in Three's YXZ order. */
export type SupportPose=Readonly<{y:number;pitch:number;roll:number;grounded:boolean}>

function fit(kind:VehicleKind,root?:Object3D):Rig {
  const d=designs[kind],wheels:Wheel[]=[]
  let pivot=mounts.bike.pivot[2]
  root?.traverse(hub=>{
    const curb=hub.name==='front-knuckle'||hub.name==='rear-knuckle'
    if(!curb&&!/^steer\.(front|rear)(\.[LR])?$/.test(hub.name))return
    const front=hub.name.includes('front')
    const {x,y,z}=hub.position
    if(kind==='bike'&&front&&curb)pivot=hub.parent!.position.z
    wheels.push({x:kind==='bike'?0:x,z:kind==='bike'&&front?(curb?z+pivot:d.front):z,
      front,hub,spin:hub.children.find(c=>c.name==='wheel-roll'||c.name.startsWith('wheel.')),rest:y,height:0,travel:0})
  })
  if(wheels.length!==(kind==='bike'?2:4)){
    wheels.length=0
    for(const z of [d.front,d.rear])for(const x of d.halfTrack?[-d.halfTrack,d.halfTrack]:[0]){
      wheels.push({x,z,front:z>0,rest:d.radius,height:0,travel:0})
    }
  }
  return {wheels,front:wheels.find(w=>w.front)!.z,rear:wheels.find(w=>!w.front)!.z,
    track:Math.abs(wheels[0].x)*2,pivot}
}

/** Keep complete OSM sections near this vehicle. Refresh at most once every
 * eight metres or on a streamed view swap. Each wheel queries only this list. */
class Patch {
  sections:Section[]=[]
  private x=Infinity
  private z=0
  near(v:Vehicle,view:Scene){
    if(Math.abs(this.x-v.x)<8&&Math.abs(this.z-v.z)<8)return
    this.x=v.x;this.z=v.z
    this.sections.length=0
    for(const r of view.district.roads){
      const half=r.width/2,reach=half+15,marine=!!marinePart(r)
      for(let i=1;i<r.points.length;i++){
        const [x,z]=r.points[i-1],[u,w]=r.points[i]
        if(Math.min(x,u)>v.x+reach||Math.max(x,u)<v.x-reach||
          Math.min(z,w)>v.z+reach||Math.max(z,w)<v.z-reach)continue
        const dx=u-x,dz=w-z,len=dx*dx+dz*dz
        if(len<.000004)continue
        const y=view.altitude.get(r.nodes[i-1])??0,dy=(view.altitude.get(r.nodes[i])??0)-y
        this.sections.push({x,z,y,dx,dz,dy,inv:1/len,half,road:r.id,
          gov:r.id===22988070&&r.bridge,marine,
          paving:marine?-.008+clamp(r.layer*.0007,-.001,.001):0})
      }
    }
  }
  /** MarineMotion can retain a shoulder outside all mapped carriageways.
   * Borrow only a nearby, same-level tangent, never its absolute height.
   * This visual fallback cannot authorise a movement or a door location. */
  tangent(v:Vehicle){
    if(v.y<.56)return
    let best=Infinity,chosen:Section|undefined
    for(const s of this.sections){
      if(!s.marine||s.gov)continue
      const dx=v.x-s.x,dz=v.z-s.z
      const t=(dx*s.dx+dz*s.dz)*s.inv
      if(t<-.04||t>1.04)continue
      const delta=Math.abs(v.y-s.y-s.dy*t)
      if(delta>.39)continue
      const gap=Math.hypot(dx-s.dx*t,dz-s.dz*t)-s.half
      const score=gap+delta*5
      if(gap<=6.5&&score<best){chosen=s;best=score}
    }
    return chosen
  }
  road?:Section
  level(x:number,z:number,ref:number,anchor?:Section,visual=true){
    let best=Infinity,h:number|undefined
    this.road=undefined
    for(const s of this.sections){
      const ax=x-s.x,az=z-s.z
      const t=clamp((ax*s.dx+az*s.dz)*s.inv,0,1)
      const d=Math.hypot(ax-t*s.dx,az-t*s.dz)
      if(d>(s.gov?4.6:s.half))continue
      const y=s.y+t*s.dy+(s.gov?.14*clamp((d-3.38)/.21,0,1):0)
      const rise=Math.abs(y-ref)
      if(rise>.56)continue
      const score=d+(anchor?(anchor.road===s.road?0:.24):0)+rise*2
      if(score<best){
        // Avenue draws the bridge strip several millimetres below the
        // nominal physical surface, while the raised kerb is separate.
        best=score;h=y+(visual&&d<=s.half?s.paving:0);this.road=s
      }
    }
    if(Math.abs(ref)<.4&&!this.road?.marine){
      const local=walkFloor(x,z)
      if(local!==undefined&&Math.abs(local-ref)<.36)return local
    }
    return h
  }
}

class Contact {
  root?:Object3D
  rig?:Rig
  pose={pitch:0,roll:0,y:0,grounded:false}
  x=0;z=0;level=0;ready=false
  gx=0;gz=0;articulated=false
  restore(){
    if(this.rig)for(const w of this.rig.wheels)if(w.hub){
      if(this.articulated){
        w.hub.position.set(w.x,w.rest,w.z)
        w.hub.rotation.set(0,0,0)
      }else w.hub.position.y=w.rest
    }
    this.articulated=false
  }
}

/** Call update after the existing ground, water and traffic responses.
 * apply belongs after the model's own steering / door / wheel animation. */
export class VehicleSupport {
  private readonly states=new WeakMap<Vehicle,Contact>()
  private readonly owners=new WeakMap<Object3D,Vehicle>()
  // A stationary car must not retain a departed district or its polygons.
  private readonly windows=new WeakMap<Scene,WeakMap<Vehicle,Patch>>()
  private nearby(v:Vehicle,view:Scene){
    let vehicles=this.windows.get(view)
    if(!vehicles){vehicles=new WeakMap();this.windows.set(view,vehicles)}
    let patch=vehicles.get(v)
    if(!patch){patch=new Patch();vehicles.set(v,patch)}
    patch.near(v,view)
    return patch
  }
  /** Four physical wheel samples using the same cached road patch as the rig.
   * Missing samples retain the local tangent, with measured coverage separate.
   * Only the existing marine and street guards may approve a position. */
  tyreHeights(v:Vehicle,view:Scene,b:AxleBody){
    const rig=this.states.get(v)?.rig
    if(rig?.track){
      b.halfTrack=rig.track/2;b.front=rig.front;b.rear=rig.rear
      b.radius=rig.wheels[0].rest
    }
    const patch=this.nearby(v,view),sn=Math.sin(v.yaw),cs=Math.cos(v.yaw)
    const base=patch.level(v.x,v.z,v.y,undefined,false)??v.y,road=patch.road??patch.tangent(v)
    b.sampleCount=0
    for(let i=0;i<4;i++){
      const x=i%2?b.halfTrack:-b.halfTrack,z=(i<2?b.front:b.rear)+(b.cage?.offset??0)
      const dx=cs*x+sn*z,dz=cs*z-sn*x
      const expected=road?base+(road.dx*dx+road.dz*dz)*road.dy*road.inv:base
      const y=patch.level(v.x+dx,v.z+dz,expected,road,false)
      if(y!==undefined)b.sampleCount++
      b.heights[i]=y??expected
    }
  }
  /** Optional preflight for Motor.exit candidate points. Never substitute
   * the other deck, an elevated projection over open water or a sea point. */
  exitHeight(v:Vehicle,view:Scene,p:{x:number;z:number}){
    const dx=p.x-v.x,dz=p.z-v.z
    if(!Number.isFinite(dx+dz+v.y)||dx*dx+dz*dz>36)return
    const patch=this.nearby(v,view)
    patch.level(v.x,v.z,v.y,undefined,false)
    const road=patch.road
    const ref=road?v.y+(road.dx*dx+road.dz*dz)*road.dy*road.inv:v.y
    const local=patch.level(p.x,p.z,ref,road,false)
    if(local!==undefined&&Math.abs(local-v.y)<.65)return local
    const h=surface(view.district,view.altitude,p.x,p.z,v.y)
    if(h.kind==='land'&&Math.abs(h.y-v.y)<.36)return h.y
  }
  update(v:Vehicle,view:Scene,dt:number,root?:Object3D):SupportPose {
    let s=this.states.get(v)
    if(!s){s=new Contact();this.states.set(v,s)}
    if(!s.rig||root&&s.root!==root){
      // A hailed driver and the player can successively own the same rig.
      // Restore its unloaded strut lengths before measuring the next owner.
      s.restore()
      if(s.root)this.owners.delete(s.root)
      if(root){
        const old=this.owners.get(root)
        if(old&&old!==v)this.reset(old)
        this.owners.set(root,v)
      }
      s.rig=fit(v.kind,root);s.root=root
    }
    const {wheels,track,front,rear,pivot}=s.rig
    const sin=Math.sin(v.yaw),cos=Math.cos(v.yaw)
    const angle=clamp(v.steer??0,-.67,.67)
    const leading=track?front:pivot+Math.cos(angle)*(front-pivot)
    const patch=this.nearby(v,view),pose=s.pose
    const base=patch.level(v.x,v.z,v.y)??v.y,road=patch.road??patch.tangent(v)
    let fore=0,aft=0,side=0,hits=0
    const travel=v.seated?v.ride?.cage?.offset??0:0
    for(const w of wheels){
      const x=track||!w.front?w.x:Math.sin(angle)*(front-pivot)
      const z=(w.front?leading:rear)+travel
      const dx=cos*x+sin*z,dz=cos*z-sin*x
      const expected=road?base+(road.dx*dx+road.dz*dz)*road.dy*road.inv:base
      const height=patch.level(v.x+dx,v.z+dz,expected,road)
      if(height!==undefined)hits++
      w.height=height??expected
      if(w.front)fore+=w.height
      else aft+=w.height
      side+=w.height*Math.sign(x)
    }
    if(track){fore*=.5;aft*=.5}
    const dx=v.x-s.x,dz=v.z-s.z
    const follow=s.ready&&Number.isFinite(dt)&&dt>0&&dt<=.25&&
      Math.abs(s.level-v.y)<.72&&dx*dx+dz*dz<16
    pose.grounded=!!hits
    // If MarineMotion rejected an off-deck move, the same contact stays put
    // even when the new view has not supplied its road strips yet.
    const ride=v.seated?v.ride:undefined
    if(!ride?.sprung&&s.articulated)s.restore()
    if(!ride?.sprung&&!road&&!hits&&follow&&dx*dx+dz*dz<1e-8&&Math.abs(v.y-s.level)<.002)return pose
    const forward=clamp((fore-aft)/(leading-rear),-.22,.22)
    const across=track?clamp(side/(2*track),-.19,.19):0
    const pitch=-Math.atan(forward)
    const roll=Math.atan(across*Math.cos(pitch))
    const centre=aft-forward*rear
    const origin=Math.abs(centre-v.y)<1e-10?v.y:centre
    if(follow){
      const gain=1-Math.exp(-dt/.043)
      const predicted=pose.y+s.gx*dx+s.gz*dz
      pose.pitch+=clamp((pitch-pose.pitch)*gain,-dt*.56,dt*.56)
      pose.roll+=clamp((roll-pose.roll)*gain,-dt*.59,dt*.59)
      pose.y=predicted+clamp((origin-predicted)*gain,-dt*.8,dt*.8)
    }else{
      pose.pitch=pitch;pose.roll=roll;pose.y=origin
    }
    // An active dynamic car brings its own spring-supported pose. Keep
    // the displayed hubs on the sampled surface as the sprung mass tilts.
    if(ride?.sprung){
      ride.sprung.pose(ride,pose,origin,pitch,roll,dt,wheels)
    }else if(ride){
      pose.pitch=pitch+clamp(ride.pitch-pitch,-.055,.055)
      pose.roll=roll+clamp(ride.roll-roll,-.105,.105)
      pose.y=origin+clamp(ride.y-origin,-.055,.055)
    }
    // Rigid chassis over a non-planar kerb. The strut may travel up to
    // 45 mm without changing the wheel spin, steering or shared geometry.
    const cp=Math.cos(pose.pitch),up=cp*Math.cos(pose.roll)
    const dzTilt=Math.sin(pose.pitch)-Math.sin(pitch)
    const dxTilt=Math.sin(roll)*Math.cos(pitch)-Math.sin(pose.roll)*cp
    for(const w of wheels){
      const z=w.front?leading:rear
      if(ride?.sprung){w.travel=0;continue}
      if(ride){
        w.travel=clamp((w.height-pose.y-Math.sin(pose.roll)*cp*w.x+Math.sin(pose.pitch)*w.z)/up,-.119,.119)
        continue
      }
      const residual=w.height-(origin+forward*z+across*w.x)
      const target=clamp((residual+origin-pose.y+dzTilt*z+dxTilt*w.x)/up,-.045,.045)
      w.travel=follow?w.travel+clamp(target-w.travel,-1.8*dt,1.8*dt):target
    }
    s.gx=sin*forward+cos*across;s.gz=cos*forward-sin*across
    s.x=v.x;s.z=v.z;s.level=v.y;s.ready=true
    return pose
  }
  /** Off the ground: the body as it flies, its wheels hanging. */
  float(v:Vehicle,pitch:number,roll:number):SupportPose|undefined{
    const s=this.states.get(v);if(!s)return
    s.pose.y=v.y;s.pose.pitch=pitch;s.pose.roll=roll;s.pose.grounded=false;s.ready=false
    for(const w of s.rig?.wheels??[]){w.travel=-.07;w.height=v.y-.07}
    return s.pose
  }
  apply(v:Vehicle,root:Object3D){
    const s=this.states.get(v)
    const offset=s?.root===root&&v.seated?(v.ride?.sprung?.suspension?.offset??0)+(v.ride?.cage?.offset??0):undefined
    if(offset)root.position.set(v.x+offset*Math.sin(v.yaw),s?.pose.y??v.y,v.z+offset*Math.cos(v.yaw))
    else root.position.set(v.x,s?.pose.y??v.y,v.z)
    root.rotation.set(s?.pose.pitch??0,v.yaw,s?.pose.roll??0,'YXZ')
    if(s?.root===root&&s.rig)for(const w of s.rig.wheels)if(w.hub){
      w.hub.position.y=w.rest+w.travel
      if(v.seated&&v.ride){
        const i=(w.front?0:2)+(w.x>0?1:0)
        if(v.ride.sprung){
          s.articulated=true
          v.ride.sprung.hub(w.hub,w.x,w.z,w.rest,w.height-s.pose.y,v.ride.angles[i])
        }else w.hub.rotation.y=v.ride.angles[i]
        if(w.spin)w.spin.rotation.x=(v.ride.travel[i]/w.rest)%(Math.PI*2)
      }
    }
  }
  reset(v:Vehicle){
    const s=this.states.get(v)
    if(s?.root)this.owners.delete(s.root)
    s?.restore()
    this.states.delete(v)
  }
}
