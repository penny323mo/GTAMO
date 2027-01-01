import {vaultPlan,vaultAt} from './vault-arc.ts'
import {StrideStop,strideBrakeExtent} from './stride-stop.ts'
import {StrideShift} from './stride-shift.ts'
import {brakeExtent,GroundTravel} from './ground-travel.ts'
import type {PersonAction} from '../actors/person.ts'
import type {Physics} from './physics.ts'
import {clamp} from '../world/types.ts'

export type WalkInput={
  yaw?:number;forward?:number;right?:number;run?:boolean;jump?:boolean
  /** Metres a second to settle at. The body then moves with weight, in place of the two fixed speeds. */
  pace?:number
  /** On an approach to a strike or dodge, preserve its committed braking
   * distance. Existing replays recorded without a mode use that response. */
  groundResponse?:'direct'|'combat'|'capture'
  /** Pair the captured near-standstill half turn with its push-off. */
  pivot?:boolean
  /** Share the last posed stance with the next recorded sweep. */
  anchor?:boolean
  /** Opt in to the measured sprint release on a clear, level strip. */
  bodyTravel?:boolean
  strideBrake?:boolean
  /** Let the recorded stop also own the braking distance. */
  recordedStop?:boolean
  bodyGround?:(x:number,z:number)=>number|null|undefined
  bodyRoom?:(x:number,y:number,z:number)=>boolean
}
export const approach=(value:number,goal:number,max:number)=>value+clamp(goal-value,-max,max)
export const wrap=(angle:number)=>Math.atan2(Math.sin(angle),Math.cos(angle))

export class Walker {
  x:number;z:number;y=0;yaw=Math.PI/2; speed=0; ground=0
  action:PersonAction='idle';phase=0
  private vx=0;private vz=0;private vy=0
  /** Upward speed of a jump, and seconds spent bending the knees before one from a stand. */
  lift=5.7;crouch=0
  private bend=0
  /** How far down into the crouch, 0 to 1. */
  get coil(){return this.crouch&&this.bend>0?1-this.bend/this.crouch:0}
  readonly travel=new GroundTravel()
  /** Setting off, pulling up or turning back, for the figure that shows it. */
  readonly shift=new StrideShift()
  private movingInput=false
  private grace=0;private buffered=0
  private pushX=0;private pushZ=0
  private jumping=false
  private scene:Physics
  // A streamed wall can block the second half of a crossing. Recheck
  // the actual support under the centre instead of holding the predicted
  // landing or treating the street below the planter as the only floor.
  private lowerGround?:number
  private contactHeight=0
  private readonly plane=()=>this.contactHeight
  get supportPlane(){return this.lowerGround===undefined?undefined:this.plane}
  private resolveTop(){
    const top=this.scene.walkableTop(this)
    if(top!==undefined){
      this.contactHeight=top
      this.lowerGround??=this.ground
      this.ground=this.y
      this.vy=0
    }else if(this.lowerGround!==undefined){
      this.ground=this.lowerGround
      this.lowerGround=undefined
    }
  }
  private vault?:{handle:number;dist:number;age:number;angle:number;plan?:ReturnType<typeof vaultPlan>;landing?:{x:number;y:number;z:number;seconds:number}}
  // The preflight sweep and the committed arc must agree for this tap.
  strideVault=false
  get vaultLanding(){return this.vault?.landing}
  get vaultSupport(){
    const v=this.vault,a=v?.plan
    if(v&&a){
      const span='stride'in a?a.stride:a
      const support={top:this.ground+span.top,rise:span.rise,descend:span.descend,distance:vaultAt(a,v.age).distance}
      return 'stride'in a?{...support,strideVault:true}:support
    }
  }
  constructor(physics:Physics,x:number,z:number){this.scene=physics;this.x=x;this.z=z}
  place(x:number,z:number,y=0){
    this.shift.reset()
    this.travel.reset()
    this.lowerGround=undefined
    this.x=x;this.z=z;this.ground=this.y=y;this.bend=0;this.movingInput=this.jumping=false
    this.grace=this.buffered=0
    this.vx=this.vy=this.vz=this.speed=this.phase=0;this.vault=undefined;this.action='idle'
  }
  /** On top of something climbed: the street below stays the floor to fall back to. */
  mount(x:number,y:number,z:number){
    const floor=this.lowerGround??this.ground,{yaw}=this
    this.place(x,z,floor);this.y=y+.02;this.yaw=yaw
  }
  /** Adopt a kerb or ramp after physics has resolved this frame's XZ, prior
   * to posing the feet. Only a planted person follows a short step down. */
  followGround(y:number){
    if(this.lowerGround!==undefined){this.lowerGround=y;return}
    const planted=this.y<=this.ground+.002&&this.vy<=0&&!this.vault
    if(planted&&Math.abs(y-this.ground)<=.14)this.y=y
    this.ground=y
  }
  // A fold can detach a pressed joystick without a pointercancel. A grounded
  // character stops at the last resolved position. Preserve jumps and vaults.
  stopOnSurfaceChange(){
    this.travel.reset();this.shift.reset()
    this.grace=this.buffered=0
    if(this.vault||this.y>this.ground+.002||this.vy>0)return
    this.vx=this.vz=this.speed=0
    this.movingInput=false
    this.action='idle'
  }
  // A committed reverse strike plants the trailing shoe before the
  // wind-up. Absorb only the component moving away from the strike, up
  // to walking speed. A sprint still has to brake, and the ordinary
  // movement sweep resolves the remaining velocity on both axes.
  braceStrike(yaw:number){
    if(this.vault||this.y>this.ground+.002||this.vy>0||!Number.isFinite(yaw))return
    const x=Math.sin(yaw),z=Math.cos(yaw)
    const away=clamp(-this.vx*x-this.vz*z,0,2.2)
    this.vx+=x*away;this.vz+=z*away
  }
  /** One committed step in a fight. The capsule still owns every wall. */
  lunge(dx:number,dz:number){
    if(this.vault||this.y>this.ground+.002||this.vy>0)return
    const move=this.scene.move(this,{x:dx,y:0,z:dz})
    this.x+=move.x;this.z+=move.z
  }
  private steer(x:number,z:number,amount:number){
    const dx=x-this.vx,dz=z-this.vz
    const fraction=Math.min(1,amount/Math.max(.00001,Math.hypot(dx,dz)))
    this.vx+=dx*fraction;this.vz+=dz*fraction
  }
  private brakeClear({bodyGround:ground,bodyRoom,recordedStop}:WalkInput){
    if(!this.travel.canBodyBrake||this.speed<3.7||this.lowerGround!==undefined||
       Math.abs(wrap(Math.atan2(this.vx,this.vz)-this.yaw))>.05)return false
    // Admission only, never advance or reposition the collider here.
    // A newly streamed wall is still caught by the regular sweep below.
    for(let i=0;i<=4;i++){
      const k=(recordedStop?strideBrakeExtent:brakeExtent)*i/(4*5.4),x=this.x+this.vx*k,z=this.z+this.vz*k
      if(this.scene.isClear?.(x,this.y,z)===false||bodyRoom?.(x,this.y,z)===false)return false
      if(ground&&![ground(x,z),ground(x-.5,z),ground(x+.5,z),ground(x,z-.5),ground(x,z+.5)]
          .every(h=>h!=null&&Math.abs(h-this.y)<.003))return false
    }
    return true
  }
  step(input:WalkInput,dt:number){
    const f=input.forward??0,r=input.right??0,a=input.yaw??0
    // Share one radial dead zone across translation, facing and vaults.
    // Releasing closer to centre avoids toggling on normal thumb tremor.
    const strength=Math.hypot(f,r)
    this.movingInput=strength>=(this.movingInput?.06:.09)
    const scale=this.movingInput?1/Math.max(1,strength):0
    const capture=input.groundResponse==='capture'
    const direct=capture||input.groundResponse==='direct'
    let vx=(f*Math.sin(a)-r*Math.cos(a))*scale,vz=(f*Math.cos(a)+r*Math.sin(a))*scale
    const target=input.run?5.4:2.2
    const floor=this.ground
    const grounded=this.y<=floor+.002 && this.vy<=0
    // Store the world direction at the instant of the tap. Camera motion and
    // releasing the thumb during the last part of a descent cannot redirect it.
    if(!direct||this.vault)this.grace=this.buffered=0
    else{
      this.grace=grounded?.105:Math.max(0,this.grace-dt)
      this.buffered=Math.max(0,this.buffered-dt)
      if(input.jump&&!this.jumping){
        this.buffered=.12;this.pushX=vx;this.pushZ=vz
      }
    }
    if(!capture||!grounded||this.vault)this.travel.reset()
    this.jumping=!!input.jump
    const launch=!this.vault&&(direct?this.buffered>0&&(grounded||this.grace>0):grounded&&input.jump)
    if(launch&&direct&&!this.movingInput){vx=this.pushX;vz=this.pushZ}
    const heading=vx||vz?Math.atan2(vx,vz):this.yaw
    const paced=input.pace!==undefined&&capture
    if(!paced||!grounded||launch||this.vault)this.shift.reset()
    const canStop=!paced&&input.strideBrake&&!input.bodyTravel&&!input.anchor&&capture&&grounded&&
      !this.movingInput&&!launch&&!this.vault
    const stopping=canStop?(this.travel.strideStop??(this.brakeClear(input)?new StrideStop(this.speed,this.yaw,input.recordedStop):undefined)):undefined
    this.travel.strideStop=undefined
    if(launch){
      this.travel.reset()
      const rail=grounded&&this.scene.railAhead(this,heading,this.speed,this.strideVault)
      if(rail){
        const plan=vaultPlan(rail,this.speed,this.strideVault)
        const landing=plan?{x:this.x+Math.sin(heading)*rail.dist,y:floor,z:this.z+Math.cos(heading)*rail.dist,seconds:plan.duration}:undefined
        this.vault={...rail,age:0,angle:heading,plan,landing}
      }
      else if(this.crouch&&grounded&&this.speed<1.2)this.bend||=this.crouch
      else this.vy=this.lift
      this.grace=this.buffered=0
    }
    else if(this.bend>0){
      if(this.vault||!grounded)this.bend=0
      else if((this.bend-=dt)<=0){this.bend=0;this.vy=this.lift}
    }
    if(this.vault){
      const v=this.vault
      const plan=v.plan,duration=plan?.duration??.64
      const slice=Math.min(dt,duration-v.age)
      const prior=plan?vaultAt(plan,v.age).distance:v.dist*v.age/duration
      this.phase=Math.min(1,(v.age+=dt)/duration)
      if(v.landing)v.landing.seconds=duration-v.age
      this.yaw=v.angle
      const pose=plan?vaultAt(plan,v.age):undefined
      const d=(pose?.distance??v.dist*this.phase)-prior
      const move=this.scene.move(this,{x:Math.sin(v.angle)*d,z:Math.cos(v.angle)*d,
        y:floor+(pose?.lift??Math.sin(Math.PI*this.phase)*1.17)-this.y},plan?undefined:v.handle)
      this.x+=move.x; this.z+=move.z; this.y+=move.y
      this.action='vault';this.speed=plan?Math.hypot(move.x,move.z)/Math.max(slice,.00001):v.dist/.64
      if(this.phase>=1){
        this.vault=undefined;this.vy=0
        // A moving obstruction can stop the sweep on top of a planter.
        // Keep the resolved height only if there is still support.
        if(this.y<=floor+.002)this.y=floor
        if(this.lowerGround!==undefined||plan&&this.y>floor+.002)this.resolveTop()
        if(plan){
          // Only a fraction of this simulation step belonged to the
          // vault. Preserve the swept direction, not pre-jump velocity.
          const inverse=1/Math.max(slice,.00001)
          this.vx=move.x*inverse;this.vz=move.z*inverse
        }
      }
      return
    }
    if(direct){
      const speed=Math.hypot(this.vx,this.vz)
      const dot=this.vx*vx+this.vz*vz
      if(launch){
        // Carry a real run-up. A short aligned push should travel at least
        // as far as a standing jump with the same stick displacement.
        if(dot>=0&&speed<2.2*Math.hypot(vx,vz)){this.vx=vx*2.2;this.vz=vz*2.2}
      }else if(grounded&&paced&&!this.vault){
        this.travel.reset()
        const s=this.shift.step(this.vx,this.vz,this.yaw,vx,vz,this.movingInput?input.pace!:0,dt)
        this.vx=s.vx;this.vz=s.vz;this.yaw=s.yaw
      }else if(grounded&&capture){
        if(stopping?.recorded){
          const now=stopping.request(dt)/Math.max(.001,speed)
          this.travel.reset()
          this.travel.x=this.vx*now;this.travel.z=this.vz*now
        }else if(input.bodyTravel&&!input.anchor&&!this.movingInput&&(this.travel.bodyBraking||this.brakeClear(input))){
          // Traffic may move into the strip after the release. Retire
          // the measured request before it can add another step.
          if(this.travel.bodyBraking&&input.bodyRoom?.(this.x,this.y,this.z)===false)this.travel.reset()
          else this.travel.brakeBody(this.vx,this.vz,dt)
        }else this.travel.solve(this.vx,this.vz,vx*target,vz*target,dt,input.pivot&&!input.run?this.yaw:undefined,input.anchor?this:undefined)
        this.vx=this.travel.x;this.vz=this.travel.z
      }else if(grounded){
        // Solve the two axes together. Idle is immediate in physics while
        // the free shoe can still finish its last gathering step.
        if(!this.movingInput)this.vx=this.vz=0
        else this.steer(vx*target,vz*target,(dot<0?50:26)*dt)
      }else if(this.movingInput){
        // Releasing the stick in flight preserves momentum. Only a strong
        // countersteer is a brake. Small corrections bend the arc.
        const brake=clamp((-dot/Math.max(.1,speed)-.35)/.55,0,1)
        this.steer(vx*target,vz*target,(3.5+8*brake)*dt)
      }
      const turn=this.travel.pivotYaw
      if(turn!==undefined)this.yaw=turn
      else if((this.movingInput||launch)&&!(paced&&grounded&&!launch)){
        const delta=wrap(heading-this.yaw)*(1-Math.exp(-32*dt))
        this.yaw+=clamp(delta,-16.3*dt,16.3*dt)
      }
    }else{
      const accel=(grounded?26:8)*dt
      this.vx=approach(this.vx,vx*target,accel)
      this.vz=approach(this.vz,vz*target,accel)
      if(this.movingInput)this.yaw+=wrap(heading-this.yaw)*(1-Math.exp(-18*dt))
    }
    this.vy-=15.8*dt
    const move=this.scene.move(this,{x:this.vx*dt,y:Math.max(floor-this.y,this.vy*dt),z:this.vz*dt})
    this.x+=move.x; this.z+=move.z; this.y+=move.y
    const landedAboveRoad=this.vy<0&&move.y>this.vy*dt+.001&&this.y>floor+.002
    if(this.y<floor+.002 && this.vy<=0){this.y=floor;this.vy=0}
    // A sloped planter redirects the fall. Resetting gravity on every
    // glancing contact would suspend the capsule above the pavement.
    else if(move.sliding)this.vy=Math.max(this.vy,-5.7)
    else if(this.vy>0&&move.y<this.vy*dt-.001||this.vy<0&&move.y>this.vy*dt+.001)this.vy=0
    if(this.lowerGround!==undefined||landedAboveRoad)this.resolveTop()
    this.speed=Math.hypot(move.x,move.z)/dt
    const clipped=(stopping||this.travel.bodyBraking)&&Math.hypot(move.x-this.vx*dt,move.z-this.vz*dt)>.01*dt
    const blocked=this.travel.anchor?.resolve(move,dt)||this.travel.bodyBraking&&clipped
    const intent=Math.hypot(this.vx,this.vz)
    if(paced&&grounded&&!launch&&this.movingInput){
      // Brushing along a car keeps the stride. Only a square stop takes the
      // speed out, and leaves enough to push off again the moment it clears.
      if(this.speed<intent*.25&&intent>1.2){this.vx*=1.2/intent;this.vz*=1.2/intent}
    }else if(capture&&grounded&&!launch&&(blocked||this.speed+.01<intent)){
      // Collision consumes the blocked part of the request. Never store it
      // across frames, including a release while leaning against a wall.
      this.travel.reset()
      if(blocked&&!this.movingInput)this.vx=this.vz=0
      else{this.vx=move.x/dt;this.vz=move.z/dt}
    }
    if(this.travel.bodyBraking&&this.travel.phase===1)this.vx=this.vz=0
    // Keep only a continuous, unobstructed release. A rapid restart,
    // surface change or loss of clearance owns its first tick in full.
    if(stopping&&!blocked&&!clipped&&this.lowerGround===undefined&&
       input.bodyRoom?.(this.x,this.y,this.z)!==false&&stopping.step(dt,this.speed))
      this.travel.strideStop=stopping
    // The recorded body has arrived. Its last centimetres of sway are not a walk.
    if(stopping?.recorded&&!this.travel.strideStop&&!blocked&&!clipped)this.vx=this.vz=0
    // Classify actual movement after collision, with a small gap on deceleration.
    const runThreshold=this.action==='run'?2.85:3
    const reversing=this.travel.anchor?.event?.kind==='reverse'||direct&&this.movingInput&&this.speed>.001&&Math.hypot(this.vx,this.vz)<.1
    this.action=this.y>this.ground+.01?'jump':this.speed>runThreshold?'run':this.speed>.1||reversing?'walk':'idle'
    this.phase=this.action==='jump'?clamp((this.lift-this.vy)/(2*this.lift),0,1):0
  }
}
