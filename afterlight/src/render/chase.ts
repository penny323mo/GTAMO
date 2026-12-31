import {type PerspectiveCamera,Vector3} from 'three'
import type {Obstacle,Vec3} from '../sim/physics.ts'
import {contactFrontHeight} from '../sim/contact-profile.ts'
import {clamp} from '../world/types.ts'
import {cameraTrees} from './tree-lens.ts'
import type {FramedLook} from './encounter-framing.ts'

type Target=Readonly<Vec3 & {ground:number;yaw?:number;speed?:number;vaultLanding?:Vec3&{seconds:number}}>
export type Solid={x:number;z:number;w:number;d:number;c:number;s:number;low:number;high:number;fall:number;reachX:number;reachZ:number}
const angle=(n:number)=>Math.atan2(Math.sin(n),Math.cos(n))
const turnRate=Math.PI*1.85,manualRate=9.2

// Transform the segment into each box's horizontal frame. The end may be
// a vertical interval, so the same slab test covers the entire body axis.
export function intersects(box:Solid,a:Vec3,end:Vec3,low:number,high:number,pad:number){
  if(Math.min(a.y,low)>box.high+pad||Math.max(a.y,high)<box.low-pad)return false
  const x=a.x-box.x,z=a.z-box.z,dx=end.x-a.x,dz=end.z-a.z
  const u=x*box.c-z*box.s,v=z*box.c+x*box.s
  const du=dx*box.c-dz*box.s,dv=dz*box.c+dx*box.s
  const w=box.w+pad,d=box.d+pad
  let start=0,stop=1
  if(Math.abs(du)<1e-9){if(Math.abs(u)>w)return false}
  else{
    const left=(-w-u)/du,right=(w-u)/du
    start=Math.max(start,Math.min(left,right));stop=Math.min(stop,Math.max(left,right))
    if(start>stop)return false
  }
  if(Math.abs(dv)<1e-9){if(Math.abs(v)>d)return false}
  else{
    const front=(-d-v)/dv,back=(d-v)/dv
    start=Math.max(start,Math.min(front,back));stop=Math.min(stop,Math.max(front,back))
    if(start>stop)return false
  }
  const bottom=a.y+(low-a.y)*(low>a.y?start:stop)
  const top=a.y+(high-a.y)*(high>a.y?stop:start)
  if(bottom>box.high+pad||top<box.low-pad)return false
  // A planter falls toward local +Z. The foot ray can clear its sloping
  // face while still inside the bounding box. Project the same padding
  // along both Y and local Z onto the plane y + fall * (v + d) = high.
  if(box.fall){
    const change=low-a.y+box.fall*dv
    const gap=a.y-box.high+box.fall*(v+box.d)+change*(change>0?start:stop)
    if(gap>pad*(1+Math.abs(box.fall)))return false
  }
  return true
}

export function indexSolids(items:readonly Obstacle[]){
  const boxes:Solid[]=[]
  for(const b of items){
    const w=b.width*.5,d=b.depth*.5,c=Math.cos(b.yaw),s=Math.sin(b.yaw)
    const low=b.base??0,high=low+(b.height??32),front=contactFrontHeight(b)
    if(w>0&&d>0&&high>low)boxes.push({x:b.x,z:b.z,w,d,c,s,low,high,
      fall:front===undefined?0:(high-low-front)/b.depth,
      reachX:Math.abs(c)*w+Math.abs(s)*d,reachZ:Math.abs(c)*d+Math.abs(s)*w})
  }
  return boxes
}

// A parking operation changes only a few boxes but replaces the array.
// Reject distant shapes before taking trigonometric functions or allocating
// the oriented index. Half the sum is an upper bound for either axis of
// the rotated rectangle, including long diagonal walls.
export function nearSolids(items:readonly Obstacle[],extra:readonly Obstacle[],p:Pick<Vec3,'x'|'z'>,reach:number){
  const candidates:Obstacle[]=[]
  for(const list of [items,extra])for(const b of list){
    const broad=reach+.5*(b.width+b.depth)
    if(Math.abs(b.x-p.x)<=broad&&Math.abs(b.z-p.z)<=broad)candidates.push(b)
  }
  return indexSolids(candidates).filter(b=>Math.abs(b.x-p.x)<b.reachX+reach&&Math.abs(b.z-p.z)<b.reachZ+reach)
}

/** Camera state is independent of the heading used by the walker and input.
 * Supply the same immutable obstacle array as Physics.replace on each load. */
export class ChaseCamera {
  yaw=0
  safe=false
  private pitch=0
  private arm=0
  private source?:readonly Obstacle[]
  private boxes:Solid[]=[]
  private nearby:Solid[]=[]
  private trees:Solid[]=[]
  private branches:Solid[]=[]
  private homeX=Infinity
  private homeZ=Infinity
  private still=0
  private lastX=0
  private lastZ=0
  private lastYaw=0
  /** The view was turned for the player, not by them: this is no drag. */
  carry(turn:number,rise=0){this.lastYaw+=turn;this.lastPitch+=rise}
  private lastPitch=0
  private eye={x:0,y:0,z:0}
  private shoulder={x:0,y:0,z:0}
  private guideArm=0
  private lastReach=0
  private angularSpeed=0
  private descentSpeed=0
  private clearTime=0
  private drag=0
  private dragOrigin?:number
  private dragBasis=0
  private guided=false
  private closeOrbit=false
  private duelSide=0
  private landingLift=false
  private readonly guideEye={x:0,y:0,z:0}
  private readonly ahead={x:0,y:0,z:0}

  reset(){
    this.dragOrigin=undefined
    this.arm=this.drag=this.clearTime=this.angularSpeed=this.descentSpeed=0
    this.guided=this.closeOrbit=this.safe=this.landingLift=this.snug=false
    this.duelSide=0
  }

  // Transfer the part of a touch sweep that has not reached the screen.
  // An exact revolution can mean either zero left or a full turn pending.
  pendingTurn(look:{yaw:number;dragOrigin?:number;visibleYaw?:number},shown:number){
    if(!look.dragOrigin||look.visibleYaw===undefined)return angle(look.yaw-shown)
    if(this.dragOrigin!==look.dragOrigin)return look.yaw-look.visibleYaw
    return look.yaw+this.dragBasis-this.yaw-angle(shown-this.yaw)
  }

  /** Vehicles standing near the player. They come and go, so they are kept
   * apart from the immutable street, and moving traffic is never listed. */
  standing:readonly Obstacle[]=[]
  private fixed:Solid[]=[]
  private select(items:readonly Obstacle[],p:Target){
    this.street(items,p)
    this.nearby=this.standing.length?[...this.fixed,...indexSolids(this.standing)]:this.fixed
  }
  private street(items:readonly Obstacle[],p:Target){
    if(items!==this.source){
      this.source=items
      // Open railings stop a walker, not the view between their bars.
      this.boxes=indexSolids(items.some(b=>b.rail)?items.filter(b=>!b.rail):items)
      this.trees=indexSolids(cameraTrees(items))
      this.homeX=Infinity
    }
    if(Math.abs(this.homeX-p.x)<=2&&Math.abs(this.homeZ-p.z)<=2)return
    this.homeX=p.x;this.homeZ=p.z
    const close=(b:Solid)=>Math.abs(b.x-p.x)<b.reachX+9&&Math.abs(b.z-p.z)<b.reachZ+9
    this.fixed=this.boxes.filter(close)
    this.branches=this.trees.filter(close)
  }

  // Find an open strip of pavement before the boom reaches a kerb, car
  // corner or post. The walker may move sideways or backwards while the
  // player keeps looking forward, so predict from resolved displacement.
  private guide(p:Target,yaw:number,dt:number,far:number,near:number,normal:number,elevation:number,low:number,high:number,radius:number){
    const vx=p.x-this.lastX,vz=p.z-this.lastZ,motion=Math.hypot(vx,vz)
    const lead=this.ahead,eye=this.guideEye
    let horizon=motion>.0001?Math.min(.22/dt,1.08/motion):0
    for(;;){
      lead.x=p.x+vx*horizon;lead.y=p.y;lead.z=p.z+vz*horizon
      if(!horizon||!this.nearby.some(b=>intersects(b,p,lead,low,high,.247)))break
      horizon=horizon>1?horizon*.5:0
    }
    const reserve=Math.max(near,.84*far)
    let range=far*Math.cos(elevation),y=normal+Math.sin(elevation)*far,shoulder=.39
    const clear=(a:number)=>{
      const sin=Math.sin(a),cos=Math.cos(a)
      const x=-shoulder*cos-range*sin,z=shoulder*sin-range*cos
      for(let i=0;i<=(horizon>0?1:0);i++){
        const body=i?lead:p
        eye.x=body.x+x;eye.y=y;eye.z=body.z+z
        for(const box of this.branches)if(intersects(box,eye,eye,y,y,radius))return false
        for(const box of this.nearby){
          // Preserve the spread between the feet when a thin obstruction
          // could otherwise pass through one side of the silhouette.
          const pad=box.w<.28&&box.d<.28?.165:.145
          if(intersects(box,eye,body,low,high,pad)||
            radius>.145&&intersects(box,eye,eye,y,y,radius))return false
        }
      }
      return true
    }
    // Do not pump the zoom at every isolated gap between parking bays.
    if(clear(yaw)){
      this.clearTime+=dt
      if(this.clearTime>.16||this.arm>=far-.01){this.guideArm=far;return yaw}
    }else this.clearTime=0
    this.guideArm=reserve
    const weight=(reserve-near)/(far-near)
    shoulder=.39*weight
    range=reserve*Math.cos(elevation)
    y=normal*weight+((p.y+high)*.5)*(1-weight)+Math.sin(elevation)*reserve
    if(clear(yaw))return yaw
    const prior=angle(this.yaw-yaw)
    const side=prior<0?-1:1
    for(let i=1;i<=92;i++){
      const a=i*.018*side
      if(clear(yaw+a))return yaw+a
      if(clear(yaw-a))return yaw-a
    }
    return this.yaw
  }

  // A safe player silhouette can still leave the other fighter hidden
  // behind a shop column. Prefer a nearby bearing on the same shoulder
  // with both sightlines clear. This is only an orbit request; the regular
  // swept lens, near plane and player framing checks still own the result.
  /** Lowest part of somebody standing at `y` that this solid may not hide.
   * Insisting on the feet beside a parked car sends the lens overhead. */
  private overCars=false
  private sees(box:Solid,eye:Vec3,at:Vec3,y:number,low:number,high:number,pad:number){
    if(this.overCars&&box.high-box.low>1&&box.high<=y+1.75)return !intersects(box,eye,at,y+1.25,high,.03)
    return !intersects(box,eye,at,low,high,pad)
  }
  private duel(p:Target,other:Readonly<Vec3>,yaw:number,elevation:number,arm:number,
    normal:number,low:number,high:number,radius:number,profile:number,horizontal:number){
    if(!this.nearby.length)return yaw
    const dx=other.x-p.x,dz=other.z-p.z
    const bearing=Math.atan2(dx,dz),delta=angle(profile-bearing)
    const sign=delta<0?-1:1
    const range=arm*Math.cos(elevation),y=normal+arm*Math.sin(elevation)
    const eye=this.guideEye
    const clear=(a:number)=>{
      const s=Math.sin(a),c=Math.cos(a)
      const depth=arm+Math.cos(elevation)*(dx*s+dz*c)-(other.y+1.86-normal)*Math.sin(elevation)
      if(Math.abs(dx*c-dz*s+.39)+.24>horizontal*.94*depth)return false
      eye.x=p.x-.39*c-range*s;eye.y=y;eye.z=p.z+.39*s-range*c
      for(const box of this.nearby){
        if(!this.sees(box,eye,p,p.y,low,high,.15)||
          !this.sees(box,eye,other,other.y,other.y+.04,other.y+1.83,.18)||
          intersects(box,eye,eye,y,y,Math.max(radius,.18)))return false
      }
      for(const box of this.branches)if(intersects(box,eye,eye,y,y,radius))return false
      return true
    }
    if(!this.duelSide&&clear(profile))return yaw
    for(const side of this.duelSide?[this.duelSide]:[sign,-sign]){
      for(let d=Math.abs(delta);d>.46;d-=.04){
        const a=bearing+side*d
        if(clear(a)){
          if(side!==sign)this.duelSide=side
          // Refine the first opening so that a slow step along a column
          // doesn't make the camera turn in discrete angular steps.
          if(d===Math.abs(delta))return a
          let lo=d,hi=Math.min(Math.abs(delta),d+.04)
          for(let i=0;i<5;i++){
            const mid=(lo+hi)*.5
            if(clear(bearing+side*mid))lo=mid
            else hi=mid
          }
          return bearing+side*lo
        }
      }
    }
    return yaw
  }

  // The boom may need to pass above a roof. The optical axis can still
  // point ahead. Keep the walker's feet in shot, and prevent recentering
  // the shoulder from adding a second turn against a manual drag.
  private compose(focus:Vector3,p:Target,prior:number|undefined,requested:number,dt:number,
    low:number,high:number,arm:number,elevation:number,tangent:number,camera:PerspectiveCamera,radius:number){
    const eye=this.eye,goal=this.shoulder,dx=focus.x-eye.x,dz=focus.z-eye.z
    const bearing=Math.atan2(dx,dz),depth=Math.hypot(dx,dz)
    let yaw=bearing
    if(prior!==undefined){
      const step=angle(bearing-prior),delta=angle(requested-prior)
      const advance=this.closeOrbit?clamp(step,Math.min(0,delta),Math.max(0,delta)):step
      const correction=clamp(advance,-manualRate*dt,manualRate*dt)
      if(Math.abs(step-correction)>.00001&&Math.abs(step-correction)<.15)yaw=prior+correction
    }
    const over=this.closeOrbit&&elevation>.72
    if(!over&&yaw===bearing)return
    const u=Math.sin(yaw),v=Math.cos(yaw)
    const axis=(p.x-eye.x)*u+(p.z-eye.z)*v,side=Math.abs((p.x-eye.x)*v-(p.z-eye.z)*u)
    const tilt=over?Math.max(Math.atan2(eye.y-low,axis)-Math.atan(.8*tangent),.72+(elevation-.72)*.46):
      Math.atan2(eye.y-focus.y,depth)
    const co=Math.cos(tilt),si=Math.sin(tilt)
    const fits=(h:number)=>{
      const along=axis*co+(eye.y-h)*si
      return along>camera.near&&side<.92*tangent*camera.aspect*along&&
        Math.abs(axis*si+(h-eye.y)*co)<.92*tangent*along
    }
    if(!fits(low)||!fits(high))return
    // Only shorten the aim ray. The physical eye and its near plane have
    // already passed the same swept tests as any other camera placement.
    for(let i=0;i<4;i++){
      const length=arm*(1-i*.08)
      if(length<1.61)break
      goal.x=eye.x+u*co*length;goal.y=eye.y-si*length;goal.z=eye.z+v*co*length
      if(!this.nearby.some(b=>intersects(b,eye,goal,goal.y-.1,goal.y+.1,radius))){
        focus.set(goal.x,goal.y,goal.z)
        return
      }
    }
  }

  // During a wide vault the next elevated root is a poor predictor of
  // the landing line. Test the *far* foot and head before the hedge blocks
  // the shot. Pitch toward a clear sightline without changing input yaw.
  private landingPitch(p:Target,yaw:number,pitch:number,far:number,height:number,manual:boolean){
    if(manual)this.landingLift=false
    const landing=p.vaultLanding
    if(manual||!landing&&!this.landingLift||landing&&landing.seconds>.66)return pitch
    const foot=landing??p,eye=this.guideEye,s=Math.sin(yaw),c=Math.cos(yaw)
    const bottom=foot.y+.01*height,top=foot.y+1.03*height
    for(let i=0;i<=19;i++){
      const tilt=pitch+.05*i,angle=Math.atan2(Math.sin(tilt)+.08,Math.cos(tilt))
      if(tilt>1.08)break
      eye.x=foot.x-.39*c-s*far*Math.cos(angle)
      eye.y=foot.y+height*(1.26/1.785669)+far*Math.sin(angle)
      eye.z=foot.z+.39*s-c*far*Math.cos(angle)
      if(!this.nearby.some(b=>intersects(b,eye,foot,bottom,top,.16))){
        this.landingLift=i>0
        return tilt
      }
    }
    this.landingLift=false
    return pitch
  }

  private readonly rest=new Vector3()
  private readonly nudged=new Vector3(NaN)
  /** Shake the picture, not the boom. A blow beside a wall used to leave the
   * eye inside the wall's margin, and no sweep from there was ever clear. */
  nudge(camera:PerspectiveCamera,x:number,y:number){
    this.rest.copy(camera.position)
    camera.position.x+=x;camera.position.y+=y
    this.nudged.copy(camera.position)
  }
  private stuck=0
  /** With their back to a wall the hero is framed from the chest up, close by.
   * The full figure would need the lens three metres overhead. */
  private readonly tight:boolean
  private snug=false
  constructor(tight=false){this.tight=tight}

  update(camera:PerspectiveCamera,focus:Vector3,p:Target,look:FramedLook,scale:number,items:readonly Obstacle[],elapsed:number,manual=false){
    if(camera.position.equals(this.nudged))camera.position.copy(this.rest)
    this.nudged.x=NaN
    const changed=items!==this.source
    this.select(items,p)
    const dt=clamp(elapsed,0,.1)
    const height=1.785669*scale,low=p.y+.01*height,high=p.y+1.03*height
    // Allow the inner portrait toolbar to move without a 42 cm camera jump.
    const portrait=clamp((.95-camera.aspect)/.17,0,1)
    const far=(3.88+.42*portrait)*(.35+.65*scale),near=height*1.24
    const tangent=Math.tan(camera.fov*Math.PI/360)/camera.zoom
    // Entire near plane fits in this sphere, even on wide screens.
    const radius=Math.max(.13,camera.near*Math.hypot(1,tangent,camera.aspect*tangent)+.012)
    const eye=this.eye,last=camera.position
    // Never sweep from an unrelated part of the world after a teleport or
    // through newly loaded solids that already enclose the previous eye.
    if(changed&&(this.nearby.some(b=>intersects(b,last,last,last.y,last.y,radius))||
      this.branches.some(b=>intersects(b,last,last,last.y,last.y,radius)))||
       Math.hypot(last.x-p.x,last.z-p.z)>6)this.reset()
    // Held too long by something the sweep cannot leave: choose a new place.
    this.stuck=this.arm>0&&!this.safe?this.stuck+dt:0
    if(this.stuck>.3){this.reset();this.stuck=0}
    const warm=this.arm>0
    const normal=p.ground+1.26*scale+(p.y-p.ground)*.42
    const movement=Math.hypot(p.x-this.lastX,p.z-this.lastZ)
    // Only an active, explicitly controlled drag gets the quicker orbit.
    // Hold the selected side when the character stops against a bumper.
    const drag=look.yaw!==this.lastYaw||look.pitch!==this.lastPitch
    if(look.returnTo)this.drag=0
    else if(warm&&drag)this.drag=.66
    else this.drag=Math.max(0,this.drag-dt)
    if(!warm||this.drag){this.guided=false;this.clearTime=0}
    // Held up over a parked car after getting out: look for the gap beside it.
    else if(movement>dt*.04||this.tight&&this.still>.12&&this.pitch>look.pitch+.15)this.guided=true
    const resting=warm&&!changed&&!drag&&movement<.0001&&far===this.lastReach
    this.lastReach=far
    this.still=resting?this.still+dt:0
    const opponent=manual?undefined:look.opponent
    if(!opponent)this.duelSide=0
    this.overCars=!!opponent&&!!look.overCars
    const automatic=this.guided&&dt>0&&!opponent
    const settled=automatic&&this.still>.5&&Math.abs(this.arm-this.guideArm)<.001&&
      Math.abs(this.angularSpeed)<.02&&this.arm<=far+.001&&this.arm>=near
    const orbitPitch=this.landingPitch(p,look.yaw,look.pitch,far,height,manual||!!opponent)
    const elevation=Math.atan2(Math.sin(orbitPitch)+.08,Math.cos(orbitPitch))
    const requested=opponent?this.duel(p,opponent,look.yaw,elevation,far,normal,low,high,radius,look.profile??look.yaw,tangent*camera.aspect):
      settled?this.yaw:automatic?
      this.guide(p,look.yaw,dt,far,near,normal,elevation,low,high,radius):look.yaw
    const input=look.returnTo??look
    this.lastX=p.x;this.lastZ=p.z;this.lastYaw=input.yaw;this.lastPitch=input.pitch
    if((!manual||this.arm>=far-.001)&&this.pitch<=look.pitch+.005)this.closeOrbit=false
    // Limit the arc speed at the current horizontal radius. A short boom
    // can catch up with the finger without whipping a long boom sideways.
    const sweep=this.closeOrbit?Math.min(5.6,8.5/(this.arm*Math.cos(this.pitch)+.05)):0
    const turn=(this.closeOrbit?sweep:manual&&!look.returnTo?manualRate:opponent&&requested!==look.yaw?3.7:turnRate)*dt
    // Bind this gesture to the displayed heading once. A coalesced swipe
    // can outrun the boom by more than half a turn. Taking the shortest
    // arc would make the same touch go backwards on a faster display.
    let offset=angle(requested-this.yaw)
    if(warm&&!automatic&&!opponent&&!look.returnTo&&look.dragOrigin&&look.visibleYaw!==undefined){
      if(manual&&this.dragOrigin!==look.dragOrigin){
        this.dragOrigin=look.dragOrigin
        this.dragBasis=Math.round((this.yaw-look.visibleYaw)/(2*Math.PI))*2*Math.PI
      }
      // A roof can leave more than half a turn pending when manual speed
      // expires. Finish the signed arc at the normal collision-safe rate.
      if(this.dragOrigin===look.dragOrigin)offset=requested+this.dragBasis-this.yaw
      if(!manual&&Math.abs(offset)<=Math.PI)this.dragOrigin=undefined
    }else this.dragOrigin=undefined
    // Velocity and acceleration limits are in radians per second and per
    // second squared. The tested sweep below still has the final say.
    const limit=Math.min(2.42,1.13+2.9*Math.abs(angle(this.yaw-look.yaw)))
    const demand=clamp(offset*14,-limit,limit)
    const velocity=automatic&&!settled?this.angularSpeed+clamp(demand-this.angularSpeed,-dt*22,dt*22):0
    const wanted=warm?this.yaw+(automatic?velocity*dt:clamp(offset,-turn,turn)):requested
    const climb=this.landingLift?1.9:3
    // After a close orbit over a car or tree the crest can be held for
    // several seconds. Start the descent from the last accepted velocity,
    // not the velocity of an orbit blocked by the obstruction. A fresh
    // drag, walking or a vault always retains its existing response.
    const settle=warm&&this.closeOrbit&&!manual&&!opponent&&!this.landingLift&&
      movement<.0001&&this.pitch>orbitPitch&&dt>0
    const lower=settle?Math.min(1.13,this.descentSpeed+4.8*dt,
      Math.sqrt(2*4.8*(this.pitch-orbitPitch))):climb
    const tilt=warm?this.pitch+clamp(orbitPitch-this.pitch,-lower*dt,climb*dt):orbitPitch
    // Keep the boom pulled in until it clears the roof. Extending it
    // while tilted creates a crane shot and a second drop on the far side.
    const end=warm?Math.max(this.arm-dt*7,near):near
    const start=this.closeOrbit&&this.pitch>look.pitch+.005?end:
      automatic?this.arm+clamp(this.guideArm-this.arm,-1.8*dt,1.8*dt):warm?Math.min(this.arm+dt*3.2,far):far
    // Prefer the open side of a post on the first moving frame. This is
    // only a tie-breaker. An obstructed prediction cannot veto a real pose.
    const advance=p.yaw??look.yaw
    let next:Vec3|undefined
    if(!warm&&(p.speed??0)>.05){
      next={x:p.x+Math.sin(advance)*.75,y:p.y,z:p.z+Math.cos(advance)*.75}
      for(const box of this.nearby)if(intersects(box,p,next,low,high,radius)){next=undefined;break}
    }
    // Settle with the same 18 cm eye guard as the door camera. During
    // a manual turn keep the full swept lens test from the last position.
    const settling=!warm||(!this.drag&&movement<.0001)
    // Use the actual eye displacement. An orbit which looks slow in
    // radians can move quickly when the player strafes and the arm grows.
    let pacing=automatic&&!!look.returnTo&&this.arm>=near*1.45
    let clearance=.135,cut=false
    const attempt=(yaw:number,pitch:number,arm:number)=>{
      const q=cut?1:clamp((arm-near)/(far-near),0,1),from=cut?p.y+.62*height:low
      const shoulder=.39*q
      const y=normal*q+(p.y+.515*height)*(1-q)
      const elevation=Math.atan2(Math.sin(pitch)+.08,Math.cos(pitch))
      const dy=Math.max(Math.sin(elevation)*arm,p.ground+.4-y)
      const range=Math.sqrt(Math.max(0,arm*arm-dy*dy))
      const sin=Math.sin(yaw),cos=Math.cos(yaw)
      const x=p.x-shoulder*cos,z=p.z+shoulder*sin
      eye.x=x-sin*range;eye.y=y+dy;eye.z=z-cos*range
      if(pacing&&(eye.x-last.x)**2+(eye.y-last.y)**2+(eye.z-last.z)**2>(6.57*dt)**2)return false
      // Endpoints bound the perspective projection of the entire vertical
      // segment, including the extra 3% above nominal standing height.
      const bottom=arm-(from-y)*dy/arm,top=arm-(high-y)*dy/arm
      if(Math.min(bottom,top)<=camera.near||
         shoulder>.92*tangent*camera.aspect*Math.min(bottom,top)||
         Math.max(Math.abs(from-y)/bottom,Math.abs(high-y)/top)*range/arm>.92*tangent)return false
      for(const box of this.nearby){
        if(!this.sees(box,eye,p,p.y,from,high,clearance)||
          settling&&intersects(box,eye,eye,eye.y,eye.y,Math.max(.18,radius))||
          next&&intersects(box,eye,next,from,high,radius)||
          warm&&intersects(box,eye,last,last.y,last.y,radius))return false
      }
      // Sweep the lens, not the player. A tall head below a low branch
      // must not invalidate every camera angle at once.
      for(const box of this.branches){
        if(warm?intersects(box,eye,last,last.y,last.y,radius):intersects(box,eye,eye,eye.y,eye.y,radius))return false
      }
      this.angularSpeed=automatic?clamp(angle(yaw-this.yaw)/dt,-2.42,2.42):0
      this.descentSpeed=settle?clamp((this.pitch-pitch)/dt,0,lower):0
      this.yaw=yaw;this.pitch=pitch;this.arm=arm;this.safe=true
      // A clear body silhouette does not imply that the parallel,
      // off-centre focal ray clears a diagonal parked car. Keep the
      // same safe eye and move the aim back towards the body as needed.
      const goal=this.shoulder
      goal.x=x;goal.y=y;goal.z=z
      for(let n=0;n<6&&shoulder>0;n++){
        if(!this.nearby.some(b=>intersects(b,eye,goal,y-.1,y+.1,radius)))break
        const bias=n===5?0:.5**(n+1)
        goal.x=p.x-shoulder*cos*bias;goal.z=p.z+shoulder*sin*bias
      }
      const controlled=warm&&manual&&!look.returnTo
      const prior=controlled?Math.atan2(focus.x-last.x,focus.z-last.z):0
      last.set(eye.x,eye.y,eye.z)
      focus.set(goal.x,y,goal.z)
      if(goal.x!==x||goal.z!==z)focus.sub(last).setLength(arm).add(last)
      if(controlled||this.closeOrbit)this.compose(focus,p,controlled?prior:undefined,Math.abs(offset)>Math.PI?wanted:requested,dt,
        low,high,arm,elevation,tangent,camera,radius)
      if(opponent&&requested!==look.yaw)look.resolved?.(Math.atan2(focus.x-last.x,focus.z-last.z))
      camera.lookAt(focus);camera.updateMatrixWorld()
      return true
    }
    const tryArc=(yaw:number,pitch:number,max:number,min:number)=>{
      for(let arm=max;arm>min+.00001;arm-=.055){
        if(arm<this.arm&&arm+.055>=this.arm&&attempt(yaw,pitch,this.arm))return true
        if(attempt(yaw,pitch,arm))return true
      }
      return attempt(yaw,pitch,min)
    }
    const close=(max:number)=>{
      cut=true
      // Straight behind if there is any room, else slide along the wall to the
      // side it is already on. Never swing faster than an ordinary turn.
      const held=angle(this.yaw-wanted),first=held<0?-1:1
      for(let i=0;i<=26;i++)for(const side of i?[first,-first]:[1]){
        const off=i*.06*side
        if(warm&&Math.abs(off)>.001&&Math.abs(off-held)>Math.max(turn,.061))continue
        for(let arm=max;arm>(i?1.2:.95);arm-=.055)
          if(attempt(wanted+off,tilt,arm)){this.snug=i>0||arm<far-.01;return true}
      }
      cut=false
      return false
    }
    // Walk the lens back out from a wall rather than leaping to full length.
    if(this.snug){
      pacing=false
      if(close(Math.min(this.arm+dt*3.2,far)))return
      this.snug=false
    }
    // Give a sideways correction priority over a rapid zoom or crane.
    if(automatic){
      if(attempt(wanted,tilt,start))return
      if(pacing){
        for(let i=7;i>=0;i--){
          const f=i/8
          if(attempt(this.yaw+(wanted-this.yaw)*f,this.pitch+(tilt-this.pitch)*f,start))return
        }
        // An obstruction takes priority over comfort. Never substitute
        // interpolation through a wall for an independently tested orbit.
        pacing=false
        if(attempt(wanted,tilt,start))return
      }
      const direction=wanted<this.yaw?-1:1
      for(let i=0;i<=5;i++){
        const correction=i*dt*.48*direction
        if(attempt(this.yaw+correction,tilt,start)||i&&attempt(this.yaw-correction,tilt,start))return
      }
    }
    if(tryArc(wanted,tilt,start,end))return
    // A drag continually resets the idle timer. When the player is close
    // to a low solid, solve its upper arc during the gesture, never after
    // a waiting period. A tall facade must not trigger a climb.
    if(warm&&manual&&!look.returnTo&&!this.closeOrbit&&
       this.nearby.some(b=>b.high<=p.y+height*1.3&&intersects(b,eye,p,low,high,.135)))this.closeOrbit=true
    if(this.tight&&!this.closeOrbit&&this.nearby.some(b=>b.high>p.y+2.3&&intersects(b,eye,p,low,high,.135))&&
      close(Math.min(this.arm||far,far)))return
    // Keep the larger sight corridor where possible. In a narrow space,
    // retain a positive clearance around the body line and the full camera
    // sphere on both passes. Never relax the framing or near-plane checks.
    if(warm)for(const margin of [.135,.018]){
      clearance=margin
      // Continue around a corner by raising the eye and narrowing the
      // shoulder. Prefer a partial turn to steering the opposite way.
      // Avoid lifting into the trees while moving. After both input and
      // actor stop, permit a steeper recovery around a blocked corner.
      const lift=Math.max(tilt,Math.min(this.closeOrbit?1.4:this.still>.28?1.26:.66,this.pitch+dt*3.5))
      if(clearance<.135&&tryArc(wanted,tilt,start,end))return
      if(tilt!==this.pitch&&tryArc(wanted,this.pitch,start,end))return
      if(tryArc(wanted,lift,this.closeOrbit?end:start,end))return
      // Don't lower the eye between neighbouring samples of a held swipe.
      // Try safe partial turns at the rising pitch before the default arc.
      if(this.closeOrbit&&manual&&Math.abs(offset)>.05){
        for(let i=5;i>=0;i--){
          const yaw=this.yaw+(wanted-this.yaw)*i/6
          if(attempt(yaw,lift,end))return
        }
        if(this.arm!==end&&attempt(this.yaw,lift,this.arm))return
      }
      for(let i=5;i>=0;i--){
        const yaw=this.yaw+(wanted-this.yaw)*i/6
        if(attempt(yaw,lift,end)||attempt(yaw,this.pitch,end)||attempt(yaw,tilt,end))return
      }
      for(let i=1;i<=6;i++){
        const offset=turn*i/6
        for(const yaw of [this.yaw+offset,this.yaw-offset]){
          if(attempt(yaw,lift,end)||attempt(yaw,this.pitch,end)||attempt(yaw,tilt,end))return
        }
      }
    }
    // A fresh view can search in both directions without a preceding orbit.
    for(;;){
      for(let i=0;i<=36;i++){
        const offset=i*Math.PI/36
        if(tryArc(wanted+offset,tilt,far,near)||i&&tryArc(wanted-offset,tilt,far,near))return
      }
      if(!next)break
      next=undefined
    }
    // In an enclosed passage try an overhead angle before declaring no
    // valid view. Never substitute an untested eye inside the player.
    for(let i=0;i<16;i++)if(attempt(wanted+i*Math.PI/8,1.32,near))return
    this.safe=false
  }
}
