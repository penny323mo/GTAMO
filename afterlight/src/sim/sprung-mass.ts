import {Euler,Quaternion,Vector3,type Object3D} from 'three'
import {saloon,type AxleBody} from './axle-dynamics.ts'
import type {VehicleKind} from '../actors/chassis.ts'
import type {Motor} from './motor.ts'
import type {Physics} from './physics.ts'
import {clamp} from '../world/types.ts'

const {mass,com,pitchInertia,rollInertia,spring,damper}=saloon
// 1 / √2 damping ratio in rebound for four parallel struts.
const reboundDamper=Math.sqrt(spring*mass/2)
const up=new Vector3(0,1,0)
const trafficMass={bus:11000,car:1350,bike:215}
type Pose={pitch:number;roll:number;y:number}

export type CrushPulse={along:number;side:number;work:number;duration:number;elapsed:number;progress:number;
  pitch:number;roll:number;parkedWork?:number}

type Mount={physics:Physics;m:Motor}

/** Four spring seats supporting one rigid shell over the accepted tyre path.
 * This stage does not feed forces back into the tyre solver a second time.
 * +Z is the nose. Positive pitch compresses the front, positive roll loads -X.
 * Positive surge is motion of the shell ahead of its four wheel centres. */
class CornerSuspension {
  readonly loads=new Float64Array(4)
  private readonly mount:Mount
  private contact?:{x:number;z:number;nx:number;nz:number}
  private heaveRate=0;private pitchRate=0;private rollRate=0
  private surge=0;private surgeRate=0
  heave=0;pitch=0;roll=0;offset=0
  constructor(mount:Mount){this.mount=mount}

  traffic(nx:number,nz:number){
    const {x,z}=this.mount.m
    this.contact={x,z,nx,nz}
  }

  impulse(hit:CrushPulse,part:number){
    const b=this.mount.m.ride
    if(hit.parkedWork&&b?.cage&&hit.along<=-.93)b.cage.fold(b,hit.parkedWork*part)
    this.pitchRate+=part*hit.pitch
    this.rollRate+=part*hit.roll
    // The bushings share the 1.5% shell budget with the angular modes.
    const speed=Math.min(.83,Math.sqrt(.006*hit.work/mass))
    this.surgeRate-=part*hit.along*speed
  }

  advance(b:AxleBody,h:number,accepted:number){
    const {front,rear,base,halfTrack,heights}=b
    const inertiaX=pitchInertia*(base/2.654)**2,inertiaZ=rollInertia*(halfTrack/.768)**2
    // Road tilt and the overall height arrive through the fitted axle plane.
    // Only its diagonal residual goes to the individual spring seats.
    const twist=(heights[0]-heights[1]-heights[2]+heights[3])*.25
    const ax=b.ax*accepted,ay=b.ay*accepted
    const step=h/4
    for(let sub=0;sub<4;sub++){
      let lift=0,mx=-mass*com*ax,mz=mass*com*ay
      for(let i=0;i<4;i++){
        const leading=i<2,z=leading?front:rear,x=i%2?halfTrack:-halfTrack
        const rest=mass*9.81*(leading?-rear:front)/(2*base)
        const compression=this.pitch*z-this.roll*x-this.heave+(i===0||i===3?twist:-twist)
        const velocity=this.pitchRate*z-this.rollRate*x-this.heaveRate
        // Elastomer stops take up load progressively. A rebounding damper
        // cannot pull its tyre below the road or create a tensile wheel load.
        const stop=Math.max(0,compression-.032)
        // A low-speed bleed damps the last oscillation without locking a
        // rapidly moving strut at collision speed.
        const damping=1600+1400/(1+(velocity/.045)**2)
        const reaction=23800*compression+damping*velocity+stop*(94000+5600000*stop)
        const force=this.loads[i]=clamp(rest+reaction,0,22500)
        const load=force-rest
        lift+=load;mx-=load*z;mz+=load*x
      }
      this.heaveRate+=lift/mass*step
      this.pitchRate+=mx/inertiaX*step
      this.rollRate+=(mz-65000*this.roll-2680*this.rollRate)/inertiaZ*step
      this.heave+=this.heaveRate*step
      this.pitch+=this.pitchRate*step;this.roll+=this.rollRate*step
      // Fore/aft compliance is measured at hub height. The body oscillates
      // about the wheel line; its contact patches never move with the shell.
      this.surgeRate+=(-ax-23*23*this.surge-19*this.surgeRate)*step
      this.surge=clamp(this.surge+this.surgeRate*step,-.026,.026)
      if(Math.abs(this.surge)===.026&&this.surgeRate*this.surge>0)this.surgeRate=0

      // A hard stop at one wheel couples all three body modes. Project all
      // four simultaneously so an end-on contact cannot create spurious roll.
      const bump=Math.sqrt(.044**2-(Math.abs(this.surge)+.004)**2)
      for(let pass=0;pass<3;pass++){
        let y=0,p=0,r=0,dy=0,dp=0,dr=0
        for(let i=0;i<4;i++){
          const z=i<2?front:rear,x=i%2?halfTrack:-halfTrack
          const stroke=this.pitch*z-this.roll*x-this.heave+(i===0||i===3?twist:-twist)
          const over=stroke-clamp(stroke,-.120,bump)
          if(!over)continue
          const weight=.72/(1/mass+z*z/inertiaX+x*x/inertiaZ)
          const deflection=weight*over
          y+=deflection/mass;p-=deflection*z/inertiaX;r+=deflection*x/inertiaZ
          const outward=z*this.pitchRate-x*this.rollRate-this.heaveRate
          if(outward*over>0){
            const impulse=weight*outward
            dy+=impulse/mass;dp-=impulse*z/inertiaX;dr+=impulse*x/inertiaZ
          }
        }
        if(!y&&!p&&!r)break
        this.heave+=y;this.pitch+=p;this.roll+=r
        this.heaveRate+=dy;this.pitchRate+=dp;this.rollRate+=dr
      }
    }
  }

  /** Sweep the original footprint along its forward axis against nearby
   * static boxes. Only the shell offset is clipped. The accepted motor pose
   * and its collider are never rewritten. Resolve projecting trim as well. */
  position(radius:number,pitch:number,roll:number,roadPitch:number){
    const {m,physics}=this.mount
    const sn=Math.sin(m.yaw),cs=Math.cos(m.yaw),half=m.length*.5,side=m.width*.5
    let head=Infinity,tail=Infinity
    // Traffic is swept after static movement and is absent from the Rapier
    // world. Keep its 24 mm skin as a one-sided stop until separation.
    if(this.contact){
      const {x,z,nx,nz}=this.contact,dx=m.x-x,dz=m.z-z
      const axis=nx*sn+nz*cs
      const gap=.024+Math.max(0,2.25-half)*Math.abs(axis)+dx*nx+dz*nz
      if(gap>.14||gap<0||dx*dx+dz*dz>1)this.contact=undefined
      else if(axis<-.5)head=-gap/axis
      else if(axis>.5)tail=gap/axis
    }
    const reach=half+side+.14
    physics.visitSolids({x:m.x,y:m.y+.76,z:m.z},{x:reach,y:.62,z:reach},box=>{
      const dx=box.x-m.x,dz=box.z-m.z,u=Math.sin(box.yaw),v=Math.cos(box.yaw)
      let start=-Infinity,end=Infinity
      const slab=(x:number,z:number)=>{
        const speed=x*sn+z*cs,range=x*dx+z*dz
        const r=half*Math.abs(speed)+side*Math.abs(x*cs-z*sn)
          +.5*(box.depth*Math.abs(x*u+z*v)+box.width*Math.abs(x*v-z*u))
        if(Math.abs(speed)<1e-7)return Math.abs(range)<r
        const mid=range/speed,arm=r/Math.abs(speed)
        start=Math.max(start,mid-arm);end=Math.min(end,mid+arm)
        return start<end
      }
      if(!slab(sn,cs)||!slab(cs,-sn)||!slab(u,v)||!slab(v,-u))return
      if(start>=-1e-4)head=Math.min(head,start)
      if(end<=1e-4)tail=Math.min(tail,-end)
    })
    // Outermost front and rear fascia, including the raised number plate
    // mount. Its top enters the wall before its centre during a nose dive.
    const stock=m.length<4.6,van=m.length>4.8
    const fore=stock?.046:van?.023:.028,aft=stock?-.043:van?-.006:-.001
    const sine=Math.sin(pitch),shorter=half*(1-Math.cos(pitch))
    const tilt=Math.abs(sine*Math.sin(roll))*side
    const upper=head-fore-Math.max((stock?.46:.56)*sine,.31*sine)+shorter-tilt
    const lower=-tail+aft-Math.min(.30*sine,.72*sine)-shorter+tilt
    const pivot=radius*Math.sin(pitch-roadPitch)
    this.offset=clamp(this.surge-pivot,lower,upper)
  }
}

/** E adds compliant body modes over D's four road/tyre loads. D still
 * owns the tyre forces and the accepted planar sweep. The sprung body is
 * advanced once per fixed simulation step, independently of draw count. */
export class SprungMass {
  private readonly yielding:boolean
  private settling=0
  private lift=0;private liftRate=0
  pulse?:CrushPulse
  readonly suspension?:CornerSuspension
  private readonly pending?:CrushPulse[]
  constructor(yielding=false,mount?:Mount,overlap=false){
    this.yielding=yielding
    if(mount)this.suspension=new CornerSuspension(mount)
    if(mount&&overlap)this.pending=[]
  }
  private pitch=0;private roll=0
  private roadPitch=0;private roadRoll=0;private ready=false
  private pitchRate=0;private rollRate=0
  private readonly previous=new Float64Array(4)
  private readonly tilt=new Euler(0,0,0,'YXZ')
  private readonly inverse=new Quaternion()
  private readonly axle=new Quaternion()
  private readonly steer=new Quaternion()
  private readonly normal=new Vector3()
  private accepted=1
  lever=0
  handbrake(on:boolean,h:number){
    this.lever=clamp(this.lever+(on?8:-6)*h,0,1)
    return this.lever
  }
  accept(fraction:number){this.accepted*=clamp(fraction,0,1)}
  beforeRoll(travel:Float64Array){this.previous.set(travel)}

  /** The traffic sweep runs after Motor.step. Accept only the travelled
   * portion of each wheel arc. A moving obstacle contributes closing speed,
   * not its full velocity. A pedestrian or parking touch cannot kick a car. */
  traffic(b:AxleBody,t:number,lost:number,yaw:number,nx:number,nz:number,other?:VehicleKind){
    this.accept(t)
    for(let i=0;i<4;i++)b.travel[i]=this.previous[i]+(b.travel[i]-this.previous[i])*t
    if(other)this.suspension?.traffic(nx,nz)
    if(!other||lost<=2.3)return
    const sn=Math.sin(yaw),cs=Math.cos(yaw)
    b.normalImpulse=lost/(1/mass+1/trafficMass[other])
    this.strike(b.normalImpulse,nx*sn+nz*cs,nx*cs-nz*sn,lost)
  }

  /** Part of the collision couple reaches the springs as angular momentum.
   * The limits model bumper crush and the finite velocity of a bound strut. */
  strike(impulse:number,along:number,side:number,closing=impulse/mass,parkedWork=0){
    if(impulse<900)return
    const moment=impulse*com
    if(this.yielding&&closing>2.3){
      // A deforming end transmits a finite pulse. Half the normal impulse
      // times closing speed approximates plastic work in the contact frame.
      // The angular kick receives at most 1.5% of that budget. Never feed
      // this energy back into the already accepted planar motion.
      const work=.5*impulse*closing
      const pitch=clamp(-along*.28*moment/pitchInertia,-1.45,1.45)
      const roll=clamp(side*.135*moment/rollInertia,-1.85,1.85)
      const gain=Math.min(1,Math.sqrt((this.suspension?.024:.03)*work/(pitch*pitch*pitchInertia+roll*roll*rollInertia)))
      // Both rails load the full shell even when the obstacle can slide.
      const supported=this.pending?mass:impulse/closing
      const duration=clamp(Math.PI*Math.sqrt(supported/1600000),.065,.104)
      // A recontact must not finish the old panel fold or discard the
      // angular impulse still travelling through the front rails.
      if(this.pulse&&this.pulse.progress<1){
        if(this.pending)this.pending.push(this.pulse)
        else{this.pulse.elapsed=this.pulse.duration;this.pulse.progress=1}
      }
      this.settling=.60
      this.pulse={along,side,work,duration,elapsed:0,progress:0,pitch:pitch*gain,roll:roll*gain}
      if(this.pending&&parkedWork>0)this.pulse.parkedWork=parkedWork
      this.transmit((1-this.accepted)/60)
      return
    }
    this.pitchRate=clamp(this.pitchRate-along*.28*moment/pitchInertia,-1.45,1.45)
    this.rollRate=clamp(this.rollRate+side*.135*moment/rollInertia,-1.85,1.85)
  }

  // Smooth half-sine contact force integrated in the fixed clock. A draw
  // may be skipped or repeated without advancing the shell or suspension.
  private transmit(h:number,hit=this.pulse){
    if(!hit||hit.progress===1)return
    hit.elapsed=Math.min(hit.duration,hit.elapsed+h)
    const next=.5-.5*Math.cos(Math.PI*hit.elapsed/hit.duration),part=next-hit.progress
    if(this.suspension){
      this.suspension.impulse(hit,part)
      hit.progress=next
      return
    }
    this.pitch+=.5*h*part*hit.pitch;this.roll+=.5*h*part*hit.roll
    this.pitchRate+=part*hit.pitch;this.rollRate+=part*hit.roll
    hit.progress=next
  }

  advance(b:AxleBody,h:number){
    if(this.suspension){
      if(this.pending)for(let i=this.pending.length-1;i>=0;i--){
        const old=this.pending[i]
        this.transmit(h,old)
        if(old.progress===1)this.pending.splice(i,1)
      }
      this.transmit(h)
      this.suspension.advance(b,h,this.accepted)
      this.accepted=1
      return
    }
    // Pitch inertia scales with wheelbase squared. A taller van has a
    // longer pitch period and a smaller track relative to its height.
    const length=b.base/2.654,track=b.halfTrack/.768
    const p=8.6/length,r=12.7*track
    this.pitchRate+=(-this.accepted*mass*com*b.ax/(pitchInertia*length*length)
      -p*p*this.pitch-1.24*p*this.pitchRate)*h
    // A compressed outside strut and an unloaded inside strut twist the
    // anti-roll coupling. The actual left/right load split drives its rate.
    const unequal=b.contact&&this.settling>0?Math.abs(2*(b.loadLeft??.5)-1):0
    const bar=4*spring*b.halfTrack*b.halfTrack*unequal/rollInertia
    this.rollRate+=(this.accepted*mass*com*b.ay/(rollInertia*track*track)
      -(r*r+bar)*this.roll-1.31*r*this.rollRate)*h
    this.accepted=1
    this.pitch+=this.pitchRate*h;this.roll+=this.rollRate*h
    if(this.settling>0){this.transmit(h);this.settling=Math.max(0,this.settling-h)}
    // Coupled bump stops. A combined brake and turn must share one strut's
    // travel. No single axis gets the full allowance at the same time.
    const span=Math.max(b.front,-b.rear)*Math.abs(this.pitch)+b.halfTrack*Math.abs(this.roll)
    if(this.settling>0&&span>.061){
      // Progressive elastomer stops engage before the metal travel limit.
      // Blend the shared compression and absorb outward velocity only.
      const beyond=span-.084
      const limit=(Math.min(span,.084)-Math.max(0,.023-Math.abs(beyond))**2/.092)/span
      const loss=1-.65*clamp((span-.061)/.037,0,1)
      this.pitch*=limit;this.roll*=limit
      if(this.pitchRate*this.pitch>0)this.pitchRate*=loss
      if(this.rollRate*this.roll>0)this.rollRate*=loss
    }else if(span>.084){
      const limit=.084/span
      this.pitch*=limit;this.roll*=limit
      if(this.pitchRate*this.pitch>0)this.pitchRate*=.35
      if(this.rollRate*this.roll>0)this.rollRate*=.35
    }
    if(this.settling>0){
      // The body retains upward velocity when a compressed corner leaves
      // its stop. Return under four corner springs and their dampers.
      const bound=Math.max(b.front,-b.rear)*Math.abs(this.pitch)+b.halfTrack*Math.abs(this.roll)-.043
      const cushion=.041*Math.min(1,this.settling*5,2*this.pulse!.progress)
      const target=Math.max(0,bound)+(cushion?Math.max(0,cushion-Math.abs(bound))**2/(4*cushion):0)
      const damping=this.liftRate>0?reboundDamper:damper
      const a=-4*(spring*this.lift+damping*this.liftRate)/mass
      const next=Math.max(target,this.lift+(this.liftRate+a*h)*h)
      this.liftRate=(next-this.lift)/h;this.lift=next
    }else this.lift=this.liftRate=0
  }

  /** Use the same four road samples and D's damped heave. At the bump
   * stop the chassis rises off the loaded axle to clear the tyre arch. */
  pose(b:AxleBody,out:Pose,y:number,pitch:number,roll:number,dt:number,
      wheels:readonly {x:number;z:number;height:number;rest:number}[]){
    // A kerb can raise just one wheel by 105 mm. Limit the rate at which
    // the road tilt reaches the body, while retaining the sampled wheel Y.
    const limit=this.ready&&dt>0?dt*1.16:Infinity
    this.roadPitch+=clamp(pitch-this.roadPitch,-limit,limit)
    this.roadRoll+=clamp(roll-this.roadRoll,-limit,limit)
    this.ready=true
    const shell=this.suspension
    out.pitch=this.roadPitch+(shell?.pitch??this.pitch)
    out.roll=this.roadRoll+(shell?.roll??this.roll)
    if(shell){
      const span=Math.max(b.front,-b.rear)*Math.abs(shell.pitch)+b.halfTrack*Math.abs(shell.roll)
      const scale=span>.080?.080/span:1
      out.pitch=this.roadPitch+shell.pitch*scale;out.roll=this.roadRoll+shell.roll*scale
      shell.position(b.radius,out.pitch,out.roll,this.roadPitch)
    }
    this.axle.setFromEuler(this.tilt.set(this.roadPitch,0,this.roadRoll,'YXZ'))
    this.normal.copy(up).applyQuaternion(this.axle)
    // Project all four hub centres onto body up. The shared interval in
    // world Y protects the wheel arches and limits droop on a twisted deck.
    for(let pass=0;pass<3;pass++){
      const c=Math.cos(out.roll),nx=-Math.sin(out.roll)
      const ny=c*Math.cos(out.pitch),nz=c*Math.sin(out.pitch)
      const dot=this.normal.x*nx+this.normal.y*ny+this.normal.z*nz
      let lower=-Infinity,upper=Infinity
      for(const w of wheels){
        const z=w.z-(shell?.offset??0)
        const floor=w.height+(w.x*nx+z*nz+w.rest*(dot-1))/ny
        const shear=shell?Math.abs(shell.offset+w.rest*Math.sin(out.pitch-this.roadPitch))+.004:0
        const bump=shell?Math.sqrt(Math.max(0,.044**2-shear**2)):.043
        lower=Math.max(lower,floor-bump/ny)
        upper=Math.min(upper,floor+.126/ny)
      }
      if(lower<=upper||pass===2){
        out.y=clamp(y+clamp(b.y-y,-.045,.045)+(shell?.heave??this.lift),lower,Math.max(lower,upper))
        break
      }
      // A severe step takes precedence over additional brake/roll travel.
      const k=pass===0?.5:1
      out.pitch+=(pitch-out.pitch)*k;out.roll+=(roll-out.roll)*k
    }
    this.inverse.setFromEuler(this.tilt.set(out.pitch,0,out.roll,'YXZ')).invert()
    this.axle.premultiply(this.inverse)
  }

  /** Unload the body rotation from each knuckle. Its contact patch stays
   * on the street and the tyre spins about its own steered axle. */
  hub(node:Object3D,x:number,z:number,radius:number,height:number,angle:number){
    const n=this.normal
    node.position.set(x+n.x*radius,height+n.y*radius,z+n.z*radius-(this.suspension?.offset??0)).applyQuaternion(this.inverse)
    node.quaternion.copy(this.axle).multiply(this.steer.setFromAxisAngle(up,angle))
  }
}
