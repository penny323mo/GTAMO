import {rearScreen,followingWeight,type RearScreen} from './rear-screen.ts'
import {cameraDeck,shelter} from './camera-deck.ts'
import {vehicleFootprint} from '../life/traffic.ts'
import {Vector3,type PerspectiveCamera} from 'three'
import type {Motor} from '../sim/motor.ts'
import type {Obstacle} from '../sim/physics.ts'
import {clamp} from '../world/types.ts'
import {wrap} from '../sim/walk.ts'
import {leafBounds} from './tree-lens.ts'
import {nearSolids,indexSolids,intersects,type Solid} from './chase.ts'

type Car=Pick<Motor,'x'|'y'|'z'|'yaw'|'speed'|'kind'|'length'|'width'>
type Look={yaw:number;pitch:number;chassis?:boolean;reverseHeld?:boolean}
const empty:Obstacle[]=[]
const nearby=[0,.02,-.02,.045,-.045,.08,-.08,.13,-.13,.2,-.2,.3,-.3,.42,.56,.72,.9]
const angles=[0,.09,-.09,.21,-.21,.38,-.38,.58,-.58,.84,-.84,1.17,-1.17,1.55,-1.55,2.1,-2.1,2.7,-2.7,Math.PI]

type Passing=Pick<Car,'x'|'y'|'z'|'kind'|'yaw'|'speed'>

// Trace the horizontal boom through each nearby traffic footprint. Extend
// only the leading edge, so the lift starts before the vehicle reaches us
// and can relax as soon as its rear clears. No meshes or per-frame index.
function trafficPitch(cars:readonly Passing[],v:Car,yaw:number,reach:number,aim:number,tilt:number,screen:boolean,level=false){
  const nominal=tilt,sx=Math.sin(yaw),sz=Math.cos(yaw),limit=(reach+11)**2,endStop=reach*Math.cos(tilt)
  const tail=(Math.abs(Math.cos(yaw-v.yaw))*v.length+Math.abs(Math.sin(yaw-v.yaw))*v.width)/2
  // The camera moves on an arc of fixed radius. Extend the ray from
  // the near bumper (.5 m above the road) over the roof to that arc.
  let most=.89
  function clearRoof(enter:number,top:number,weight=1){
    const rise=top-.5
    if(rise<=0)return
    const span=Math.max(.01,enter-tail)
    const angle=Math.atan2(rise,span)-Math.asin(clamp((tail*rise+(aim-.5)*span)/(reach*Math.hypot(span,rise)),0,1))
    tilt=Math.max(tilt,nominal+weight*(Math.min(most,angle)-nominal))
  }
  for(const c of cars){
    const dx=v.x-c.x,dz=v.z-c.z
    if(dx*dx+dz*dz>limit||Math.abs(c.y-v.y)>2.1)continue
    const s=Math.sin(c.yaw),k=Math.cos(c.yaw)
    const side=dx*k-dz*s,along=dx*s+dz*k,du=sz*s-sx*k,dw=-sx*s-sz*k
    const {side:w,half:h}=vehicleFootprint(c)
    const closing=c.speed-v.speed*Math.cos(v.yaw-c.yaw)
    const front=h+clamp(.56*closing,0,5.2)
    let enter=0,end=endStop
    if(Math.abs(du)<1e-6){if(Math.abs(side)>w+.33)continue}
    else{
      const u=(-side-w-.33)/du,r=(-side+w+.33)/du
      enter=Math.max(enter,Math.min(u,r));end=Math.min(end,Math.max(u,r))
    }
    if(Math.abs(dw)<1e-6){if(along< -h-.33||along>front+.33)continue}
    else{
      const u=(-along-h-.33)/dw,r=(-along+front+.33)/dw
      enter=Math.max(enter,Math.min(u,r));end=Math.min(end,Math.max(u,r))
    }
    if(end<=enter||end<=tail)continue
    if(level)most=Math.max(nominal,Math.min(.89,nominal+(c.kind==='bus'?.34:.13)))
    // A rider sits well behind the front tyre. Above 1.37 m the rider
    // spans a radius of .33 m, versus 1.02 m for the bike below it.
    // Keep the swept footprint for cross traffic. Only project the two
    // heights ahead when the gap along the boom is actually closing.
    if(c.kind==='bike'){
      // Scale only this rider's contribution. A nearby bus or second
      // scooter still needs its own full unobstructed sightline.
      const sweep=screen?1-followingWeight(v,c):1
      if(!sweep)continue
      const alongView=dx*sx+dz*sz
      const closingView=c.speed*(s*sx+k*sz)-v.speed*Math.cos(yaw-v.yaw)
      const centre=alongView-clamp(.56*(closingView-.9),0,5.2)
      // An aligned scooter's front wheel, bar, rider and helmet reach
      // different distances towards our tail. Keep the swept cross-traffic
      // envelope as the angle grows, or if the two vehicles close fast.
      const parallel=s*sx+k*sz,across=Math.abs(k*sx-s*sz)
      const aligned=clamp((parallel-.88)/.10,0,1)*clamp((2.4-closingView)/1.5,0,1)
      const top=c.y-v.y
      clearRoof(Math.max(enter,centre-1.16),top+1.37-.26*aligned,sweep)
      clearRoof(Math.max(enter,centre-.74-.37*across),top+1.37,sweep)
      clearRoof(Math.max(enter,centre-.44-.23*across),top+1.65,sweep)
      clearRoof(Math.max(enter,centre-.44+aligned*(.22-.15*across)),top+1.96-.08*aligned,sweep)
    }else if(c.kind==='car'&&s*sx+k*sz>.8){
      // The saloon's cabin ends behind the front wheels. A single
      // roof-height box above the bumper turns tiny changes in closing
      // speed into a crane shot. Bound the actual bonnet, screen and
      // roof separately. Cross traffic retains its full swept envelope.
      const parallel=s*sx+k*sz
      const across=Math.abs(k*sx-s*sz)
      const closingView=c.speed*parallel-v.speed*Math.cos(yaw-v.yaw)
      const projected=dx*sx+dz*sz-across*1.09
      const centre=projected-clamp(.56*(closingView-.9),0,5.2)
      // The outer tail lamps span a cone, not the central boom ray.
      // Restore the full swept hull near a bumper or a diagonal corner.
      const gap=projected-parallel*h-tail
      const blend=clamp((parallel-.8)/.17,0,1)*clamp((gap-.18)/.50,0,1)
      const top=c.y-v.y
      clearRoof(Math.max(enter,centre-2.28*parallel),top+.86)
      clearRoof(Math.max(enter,centre-1.8*parallel),top+1.08)
      clearRoof(enter+blend*Math.max(0,centre-.69*parallel-enter),top+1.61)
    }else clearRoof(enter,c.y-v.y+(c.kind==='bus'?3.18:1.61))
  }
  return tilt
}

// The tree collider is at the trunk. The canopy can project several
// metres across the lane. Find the last point under each oriented crown
// on the horizontal boom and keep the sightline below its lowest leaves.
// Start before reversing lengthens the arm. No additional physics shapes.
function canopyPitch(boxes:readonly Solid[],v:Car,yaw:number,reach:number,aim:number){
  const dx=-Math.sin(yaw),dz=-Math.cos(yaw)
  let pitch=1.035
  for(const b of boxes){
    const below=b.low-v.y-aim
    if(below<.43||below>reach+.65)continue
    const x=v.x-b.x,z=v.z-b.z
    let start=0,end=reach+.65
    const u=x*b.c-z*b.s,w=z*b.c+x*b.s
    const du=dx*b.c-dz*b.s,dw=dz*b.c+dx*b.s
    const side=b.w+.55,depth=b.d+.55
    if(Math.abs(du)<1e-6){if(Math.abs(u)>side)continue}
    else{
      const a=(-side-u)/du,c=(side-u)/du
      start=Math.max(start,Math.min(a,c));end=Math.min(end,Math.max(a,c))
    }
    if(Math.abs(dw)<1e-6){if(Math.abs(w)>depth)continue}
    else{
      const a=(-depth-w)/dw,c=(depth-w)/dw
      start=Math.max(start,Math.min(a,c));end=Math.min(end,Math.max(a,c))
    }
    if(start>=end)continue
    pitch=Math.min(pitch,Math.atan2(below-.32,end))
  }
  return Math.max(.105,pitch)
}

// A low shopfront can trap the rear boom outside a bay. Measure its
// clearance in the slab's own frame. The close view is independent of a
// manual orbit, so crossing a canopy edge cannot produce a vertical cut.
function arcade(boxes:readonly Solid[],v:Car){
  let pressure=0
  const sn=Math.sin(v.yaw),cs=Math.cos(v.yaw)
  for(const b of boxes){
    const y=b.low-v.y
    if(y<2.15||y>3.82||Math.max(b.w,b.d)<4)continue
    const x=v.x-b.x,z=v.z-b.z
    const u=x*b.c-z*b.s,w=x*b.s+z*b.c
    const side=u-clamp(u,-b.w,b.w),end=w-clamp(w,-b.d,b.d)
    const distance=Math.hypot(side,end)
    if(distance>=10||distance<.001)continue
    const toward=(side*(sn*b.c-cs*b.s)+end*(sn*b.s+cs*b.c))/distance
    const t=clamp((10-distance)/4.45,0,1)*clamp((toward-.44)/.41,0,1)
    pressure=Math.max(pressure,t*t*(3-2*t))
  }
  return pressure
}

// Only a low bay with a tall side obstruction needs extra room on exit.
// Use the existing local solids and leave the wall sweep authoritative.
function bayShoulder(boxes:readonly Solid[],v:Car){
  const sn=Math.sin(v.yaw),cs=Math.cos(v.yaw)
  let room=0
  for(const b of boxes){
    if(b.low>v.y+.35||b.high<v.y+1.35||b.high>v.y+2.45)continue
    const x=b.x-v.x,z=b.z-v.z
    const side=Math.abs(x*cs-z*sn),along=Math.abs(x*sn+z*cs)
    if(side<v.width*.5||along>v.length*.5)continue
    room=Math.max(room,clamp((v.width*.5+2.6-side)/.78,0,1)*clamp((v.length*.5-along)/.75,0,1))
  }
  const t=clamp(v.speed/2.55,0,1)
  return room*t*t*(3-2*t)
}

// A low reverse sightline can run into another parked roof before the
// camera reaches it. Reserve height on approach, blending across both
// edges of the footprint. Walls and ceilings still use the solid sweep.
function parkingRoof(boxes:readonly Solid[],v:Car,yaw:number){
  let pressure=0
  const s=Math.sin(yaw),c=Math.cos(yaw)
  for(const b of boxes){
    if(b.low>v.y+.35||b.high<v.y+1.2||b.high>v.y+2.45)continue
    const x=v.x-b.x,z=v.z-b.z,along=x*s+z*c
    if(along<0||along>12)continue
    const side=Math.abs(x*c-z*s)
    const width=b.w*Math.abs(c*b.c+s*b.s)+b.d*Math.abs(c*b.s-s*b.c)
    const t=clamp((12-along)/3,0,1)*clamp((width+.9-side)/1.1,0,1)
    pressure=Math.max(pressure,t*t*(3-2*t))
  }
  return pressure
}

/** Keep the player vehicle in frame. Frame the chassis first, then select
 * a clear boom length. The manual orbit remains independent from steering. */
export class MotorCamera{
  private items?:readonly Obstacle[]
  private extra?:readonly Obstacle[]
  private deck?:ReturnType<typeof cameraDeck>
  private near:Solid[]=[]
  private crowns:Solid[]=[]
  private leaves:Solid[]=[]
  private x=Infinity
  private z=Infinity
  private eye=new Vector3()
  private corners=new Float64Array(16)
  private yaw=0
  private pitch=0
  private arm=0
  private lift=0
  private reversePitch=0
  private reverseLead=0
  private rollback=0
  private adjusted?:PerspectiveCamera
  private baseZoom=1
  // The pedestrian lens shares this camera. Restore its original optics
  // on exit, camera replacement, reset and the first unconstrained frame.
  private restoreZoom(){
    if(!this.adjusted)return
    this.adjusted.zoom=this.baseZoom
    this.adjusted.updateProjectionMatrix()
    this.adjusted=undefined
  }
  private rear?:RearScreen
  safe=false
  /** Cars are on the bumper for good: once raised, stay up rather than nod with every gap. */
  chased=false
  /** The road ahead matters more than the last inch of our own bumper. A car
   * close behind raises the eye a little, and never to a view from above. */
  level=false
  private calm=0
  /** Room left between the boom and the shortest one that still frames the car. */
  private slack=Infinity
  private climb=0
  reset(){this.tight=0;this.settled=false;this.carry.set(0,0,0);this.slack=Infinity;this.climb=0;this.rear?.clear();this.rear=undefined;this.restoreZoom();this.reversePitch=0;this.reverseLead=0;this.rollback=0;this.lift=0;this.arm=0;this.safe=false;this.items=undefined;this.x=Infinity}
  private select(items:readonly Obstacle[],extra:readonly Obstacle[],v:Car){
    if(this.items!==items||this.extra!==extra){
      if(this.items!==items)this.crowns=indexSolids(leafBounds(items))
      this.deck=cameraDeck(items)
      this.items=items;this.extra=extra;this.x=Infinity
    }
    if(Math.abs(this.x-v.x)<2&&Math.abs(this.z-v.z)<2)return
    this.x=v.x;this.z=v.z
    this.near=nearSolids(items,extra,v,19)
    this.leaves=this.crowns.filter(b=>Math.abs(v.x-b.x)<b.reachX+22&&Math.abs(v.z-b.z)<b.reachZ+22)
  }
  // The neutral pose is rigidly aligned with the chassis. Manual offsets
  // are computed independently from the driver's steering and pedals.
  follow(camera:PerspectiveCamera,focus:Vector3,v:Car,items:readonly Obstacle[],extra:readonly Obstacle[]=empty,elapsed=0,traffic?:readonly Passing[],offset?:{yaw:number;pitch:number},reverseHeld=false){
    this.update(camera,focus,v,{yaw:v.yaw+(offset?.yaw??0),pitch:(v.kind==='bus'?.105:.078)+(offset?.pitch??0),chassis:true,reverseHeld},items,extra,elapsed,traffic)
  }
  update(camera:PerspectiveCamera,focus:Vector3,v:Car,look:Look,items:readonly Obstacle[],extra:readonly Obstacle[]=empty,elapsed=0,traffic?:readonly Passing[]){
    this.solve(camera,focus,v,look,items,extra,elapsed,traffic)
    if(this.closes)this.close(camera,focus,v,look,clamp(elapsed,0,.15))
  }
  /** Backed against a wall, slide the eye in over the boot and keep looking
   * along the car. The alternative is a view from straight above in which the
   * top of the wall hides half the car. */
  closes=false
  private tight=0
  private gap=0
  private close(camera:PerspectiveCamera,focus:Vector3,v:Car,look:Look,dt:number){
    const straight=!!look.chassis&&Math.cos(look.yaw-v.yaw)>.9&&v.kind!=='bike'&&v.speed<1.5
    const tail={x:v.x-Math.sin(v.yaw)*v.length*.4,y:v.y+1,z:v.z-Math.cos(v.yaw)*v.length*.4},eye=camera.position
    const steep=this.pitch>(this.tight?.5:.62)||v.speed<.3&&this.near.some(b=>intersects(b,eye,tail,v.y+1,v.y+1.05,.05))
    const sn=Math.sin(v.yaw),cs=Math.cos(v.yaw),half=v.length/2
    // Over our own boot the eye must rise and look down, or all it has of the
    // car is a strip of roof along the bottom of the picture.
    const over=(gap:number)=>{const t=clamp((1.4-gap)/2,0,1);return t*t*(3-2*t)},high=(gap:number)=>v.y+(v.kind==='bus'?4.6:3+.75*over(gap))
    const free=(gap:number)=>{
      const y=high(gap),p={x:v.x-sn*(half+gap),y,z:v.z-cs*(half+gap)}
      return !this.near.some(b=>intersects(b,p,v,y-.15,y+.16,.3)||intersects(b,p,p,y,y,.42))
    }
    let room=-9
    if(straight&&steep)for(let g=3.4;g>-1.3;g-=.25)if(free(g)){room=g;break}
    const on=room>-9
    if(on)this.gap=this.tight?this.gap+clamp(room-this.gap,-6*dt,2.2*dt):room
    if(!dt)return
    this.tight=clamp(this.tight+(on?1.3:-1)*dt,0,1)
    // The solver may hop over the wall in one frame. Spread that out.
    const jump=this.slide.copy(eye).sub(this.solved),moved=Math.abs(v.speed)*dt+.12
    if(straight&&this.settled&&jump.length()>moved)this.carry.addScaledVector(jump,moved/jump.length()-1)
    this.settled=straight;this.solved.copy(eye);this.carry.multiplyScalar(Math.exp(-5*dt))
    if(this.carry.length()<.01)this.carry.set(0,0,0)
    if(!this.tight&&!this.carry.x&&!this.carry.y&&!this.carry.z)return
    camera.position.add(this.carry)
    const w=this.tight*this.tight*(3-2*this.tight),back=half+this.gap,y=high(this.gap),near=v.kind==='bus'?half+2.6:half+2.6+(4.75-back-half-2.6)*over(this.gap)
    this.slide.set(v.x-sn*back,y,v.z-cs*back);this.ahead.set(v.x+sn*near,v.y+.5,v.z+cs*near)
    camera.position.lerp(this.slide,w);focus.lerp(this.ahead,w)
    this.rear?.clear();this.rear=undefined
    if(w>.5)this.restoreZoom()
    camera.lookAt(focus);camera.updateMatrixWorld()
  }
  private readonly slide=new Vector3()
  private readonly solved=new Vector3()
  private readonly carry=new Vector3()
  private settled=false
  private readonly ahead=new Vector3()
  private solve(camera:PerspectiveCamera,focus:Vector3,v:Car,look:Look,items:readonly Obstacle[],extra:readonly Obstacle[]=empty,elapsed=0,traffic?:readonly Passing[]){
    this.rear?.clear()
    this.select(items,extra,v)
    const bike=v.kind==='bike',bus=v.kind==='bus',dt=clamp(elapsed,0,.15)
    const height=bus?3.36:bike?1.92:v.length>=4.8?1.96:1.57
    // A stopped hold identifies the combined pedal only. Keyboard and
    // stick reverse also work from motion alone. Ignore contact rebound
    // until either speed or actual backward travel establishes intent.
    const saloon=look.chassis&&!bus&&!bike
    this.rollback=saloon&&v.speed<0?Math.min(.11,this.rollback-v.speed*dt):0
    const deliberate=look.reverseHeld&&this.reverseLead>=.08
    const reversing=saloon&&v.speed<0&&(deliberate||v.speed<-.34||this.rollback>=.11)
    // A scooter squeezing in from behind can reach the bumper before
    // a swept lift has time to settle. Keep the normal chassis view and
    // clear the tail locally. Reverse and side views need the full hazard.
    const screen=!!saloon&&!reversing&&Math.cos(look.yaw-v.yaw)>.98
    const speed=clamp(Math.abs(v.speed)/26,0,1),backing=clamp(-v.speed/2.1,0,1)
    if(this.adjusted&&this.adjusted!==camera)this.restoreZoom()
    if(!this.adjusted)this.baseZoom=camera.zoom
    const vertical=Math.tan(camera.fov*Math.PI/360)/this.baseZoom*.925
    const horizontal=vertical*camera.aspect
    const radius=Math.hypot(v.width,v.length)/2
    // A side-on vehicle is wider than it is tall. Preserve the user's full
    // orbit on narrow screens rather than clamping the bearing.
    const orbit=saloon?Math.abs(Math.sin(look.yaw-v.yaw)):1
    const sideView=radius*Math.hypot(1,1/horizontal)+.31*height
    const base=Math.max(v.length*.72+(bike?4.08:4.7),sideView*orbit,
      Math.hypot(radius,.77*height)*Math.hypot(1,1/vertical)+.04)
    const eye=this.eye,old=camera.position
    const warm=this.arm>0&&Math.hypot(old.x-v.x,old.z-v.z)<Math.max(base,this.arm)+4
    const yaw=warm&&!look.chassis?this.yaw+clamp(wrap(look.yaw-this.yaw),-5.6*dt,5.6*dt):look.yaw
    // The combined pedal has a stopped hold before reverse. Let only a
    // small part of the framing lead that crossing, never a moving brake.
    // Slew the demand, then ease the *same* phase for aim, arc and arm so
    // dropping out of reverse mid-transition cannot flip the boom velocity.
    const reverseArc=saloon?.012:.235
    if(saloon){
      const preview=look.reverseHeld&&v.speed===0&&!orbit
      const goal=reversing?1:preview?.10:0
      this.reverseLead=warm?this.reverseLead+clamp(goal-this.reverseLead,-1.27*dt,(reversing?1.49:.42)*dt):goal
      const wanted=reverseArc*this.reverseLead
      this.reversePitch=warm?this.reversePitch+(wanted-this.reversePitch)*(1-Math.exp(-dt*10)):wanted
    }else{
      const rear=reverseArc*backing
      this.reversePitch=warm?this.reversePitch+clamp(rear-this.reversePitch,-.68*dt,.68*dt):rear
    }
    const parking=saloon?clamp(this.reversePitch/reverseArc,0,1):0
    // On the open road anchor the chase on the windscreen, easing back
    // towards the axle for parking. Trace the boom to the chassis centre
    // as before, with the same side-orbit and narrow-screen fit limits.
    const lead=saloon?1.03*(1-.82*parking)*(1-orbit):0
    const rest=base-lead
    // The game widens the lens on acceleration. Keep the tail lamp's
    // projected width constant through that change instead of pulling away.
    const lens=camera.aspect<.78?69:camera.aspect>1.85?56:59
    const ratio=saloon?clamp(Math.tan(lens*Math.PI/360)/Math.tan(camera.fov*Math.PI/360),.9,1):1
    const tailDepth=rest-v.length*.5*Math.cos(.233)+(height*.77-.5)*Math.sin(.233)
    const far=saloon?rest+.45*parking+tailDepth*(ratio-1)*(1-parking):
      base+speed*1.4+backing*(1.26+.19*v.length)
    const roof=parking>.0001?parkingRoof(this.near,v,yaw)*parking:0
    // Rise early while a wall closes in behind. Waiting until the boom has
    // no room left forces a cut of a couple of metres.
    if(saloon&&warm&&v.speed<-.3)this.climb=clamp(this.climb+clamp((1.5-this.slack)*1.6,-.35,1.2)*dt,0,this.closes?.5:.85)
    else this.climb=warm?v.speed>.3?Math.max(0,this.climb-(this.closes?1.6:.5)*dt):this.climb:0
    const wantTilt=clamp(look.pitch+.155+this.reversePitch+.07*roof+this.climb,.105,1.035)
    const nominal=this.pitch-this.lift
    const requested=warm?nominal+clamp(wantTilt-nominal,-2.35*dt,2.35*dt):wantTilt
    const covered=look.chassis?shelter(this.deck,v,yaw,far):0
    const shade=saloon?arcade(this.near,v)*(1-covered):0
    // On a low approach shorten the arm before the back of the boom
    // reaches a shoulder sign. Keep enough space to fit a narrow screen.
    const underArm=v.length/2+Math.max(4.47,.42+v.width*.50/horizontal,.69+height*.55/vertical)
    // Leave extra space for the tail corners in portrait.
    const shoulder=shade&&v.speed>0?bayShoulder(this.near,v):0
    const short=v.length/2+3.08+.53*shoulder+clamp((.55-horizontal)*1.28,0,.22)
    const span=far+(Math.min(far,underArm)-far)*covered+(Math.min(far,short)-far)*shade
    const reach=warm?clamp(span,this.arm-dt*3.2,this.arm+dt*3.1):span
    const zoomLimit=saloon?clamp(horizontal*1.5,.5,.97):1
    const pad=Math.max(.18,camera.near*Math.hypot(1,vertical/zoomLimit,horizontal/zoomLimit)+.055)
    const normalAim=height*(bike?.644:.77)+(look.chassis&&!saloon?(bus?.24:.32):0)
    // In reverse, aim closer to the tyres. The road behind the tail now
    // enters the frame even where foliage forbids lifting the actual eye.
    const drop=(parking*(normalAim-.05)-.16*roof)*(1-shade-covered)
    const aim=normalAim+(height*.54-normalAim)*covered+(height*.71-normalAim)*shade-drop
    const low=Math.asin(clamp((2.46-height*.54)/reach,0,1))
    // Crown boxes extend beyond their lowest clusters. They are a
    // ceiling for *extra* elevation (parking, passing or orbit), not a
    // reason to push the neutral road view down at each roadside tree.
    // Leave part of the parking drop in the eye height under low leaves.
    // The original solid sweep is still mandatory at every pitch.
    const neutral=(bus?.105:.078)+.155
    const cap=look.chassis?Math.max(neutral+Math.atan2(.74*drop,reach),canopyPitch(this.leaves,v,yaw,reach,aim)):1.035
    const limit=wantTilt-Math.max(0,wantTilt-.19)*shade-Math.max(0,wantTilt-low)*covered
    const roadTilt=covered||shade?Math.min(requested,limit):requested
    const tilt=cap<roadTilt&&warm?Math.max(nominal-1.05*dt,cap):Math.min(roadTilt,cap)
    const attempt=(a:number,elevation:number,max:number,soft=false,full=false)=>{
      const sn=Math.sin(a),cs=Math.cos(a),rise=Math.sin(elevation),range=Math.cos(elevation)
      const relative=a-v.yaw
      const c=Math.cos(relative),s=Math.sin(relative)
      // On a tall display a side view may need a wider lens to fit at
      // all. Keep the near plane ahead of the wall and the exact heading.
      const bounds=this.corners
      let min=v.length/2+1.05,normalMin=min,count=0
      for(const x of [-v.width/2,v.width/2])for(const z of [-v.length/2,v.length/2]){
        const lateral=Math.abs(c*x-s*z),forward=s*x+c*z
        for(const h of [-aim,height-aim]){
          const margin=h*rise-forward*range
          const projection=Math.max(lateral/horizontal,Math.abs(h*range+forward*rise)/vertical)
          bounds[count++]=margin;bounds[count++]=projection
          min=Math.max(min,margin+projection*zoomLimit)
          normalMin=Math.max(normalMin,margin+projection)
        }
      }
      const min0=min
      if(soft)min=Math.max(min,this.arm-dt*3.2)
      // Preserve the projected body bounds when the low arc needs a longer arm.
      if(covered&&max<far)max=Math.min(far,Math.max(max,min+.035))
      if(min>max)return false
      const free=(arm:number)=>{
        eye.set(v.x-arm*sn*range,v.y+aim+arm*rise,v.z-arm*cs*range)
        for(const b of this.near){
          if(intersects(b,eye,v,v.y+aim-.15,v.y+aim+.16,pad)||
             intersects(b,eye,eye,eye.y,eye.y,pad+.22))return false
        }
        return true
      }
      let arm=max
      if(!free(max)){
        if(full||!free(min))return false
        // The interval shrinks between the first fit and the spring update.
        // Keep the position tolerance sub-millimetre for a normal car boom.
        for(let n=0;n<12;n++){
          const mid=(min+max)/2
          if(free(mid))min=mid
          else max=mid
        }
        arm=min
        eye.set(v.x-arm*sn*range,v.y+aim+arm*rise,v.z-arm*cs*range)
      }
      // Anticipate the wide side of the car in a narrow bay. This avoids
      // a sudden zoom on the first few degrees of a deliberate swipe.
      const fit=Math.min(1,horizontal*Math.sqrt(Math.max(0,arm*arm-radius*radius))/radius)
      let zoom=1-shade*(1-fit)*clamp(orbit/.36,0,1)
      if(arm<normalMin)for(let i=0;i<count;i+=2){
        zoom=Math.min(zoom,(arm-bounds[i])/bounds[i+1])
      }
      zoom=Math.max(zoomLimit,zoom)
      if(zoom<1){
        this.adjusted=camera
        if(camera.zoom!==this.baseZoom*zoom){
          camera.zoom=this.baseZoom*zoom
          camera.updateProjectionMatrix()
        }
      }else this.restoreZoom()
      this.slack=arm<max-1e-6?arm-min0:Infinity
      this.arm=arm;this.yaw=a;this.pitch=elevation
      const ahead=lead*(1-shade-covered)
      focus.set(v.x+ahead*sn*range,v.y+aim-ahead*rise,v.z+ahead*cs*range);old.copy(eye)
      camera.lookAt(focus);camera.updateMatrixWorld()
      if(screen&&Math.cos(a-v.yaw)>.98){
        this.rear=rearScreen(camera)
        this.rear.show(camera,v)
      }
      return true
    }
    // The traffic assist may only raise a full-length boom. Keep both
    // steering and the original static-solid camera authoritative. If a
    // canopy caps the arc, hold the last clear angle instead of snapping.
    if(traffic?.length||this.lift){
      const target=Math.max(0,Math.min(cap,trafficPitch(traffic??[],v,yaw,reach,aim,tilt,screen,this.level))-tilt)*(1-covered)
      const smooth=(target-this.lift)*(1-Math.exp(-dt*11))
      this.calm=target<this.lift-.02?this.calm+dt:0
      const ease=!this.chased?.74:this.calm<3.2?0:.14
      const lift=warm?Math.min((1-covered)*(1.035-tilt),this.lift+clamp(smooth,-ease*dt,1.27*dt)):target
      if(lift>.0001&&attempt(yaw,tilt+lift,reach,warm,true)){
        this.lift=lift;this.safe=true;return
      }
      const held=warm?Math.min(this.lift,this.pitch-tilt):0
      if(!covered&&held>.0001&&held<lift&&attempt(yaw,tilt+held,reach,true,true)){
        this.lift=held;this.safe=true;return
      }
      this.lift=0
    }
    // Prefer the requested bearing. Staying below branches can be better
    // than jumping to the other side of the street.
    this.safe=attempt(yaw,tilt,reach,warm)||
      // A lower pitch may fit only on a much shorter arm. Returning to it
      // every tick eventually loses the bumper, then the fallback kicks the
      // eye back up. Keep the previous clear arc while the low route is
      // blocked. Recheck it against the current heading and all solids.
      warm&&look.chassis&&!covered&&tilt!==this.pitch&&attempt(yaw,this.pitch,this.arm,true,true)||
      warm&&!look.chassis&&attempt(this.yaw,this.pitch,Math.max(reach,this.arm),true)||
      warm&&attempt(yaw,tilt,reach)
    if(this.safe)return
    // For an offset fallback, solve from the requested angle. Feeding the
    // last emergency pitch into the scan can create the same loop to one side.
    const fallback=look.chassis&&!covered?wantTilt:tilt
    // Boxed in against a wall the low view fails every frame. Take the clear
    // elevation nearest to the last one, or the lens hops between fixed steps.
    if(warm&&look.chassis){
      const from=this.pitch
      for(const step of nearby)if(from+step>=.105&&from+step<=1.29&&attempt(yaw,from+step,Math.max(reach,far))){this.safe=true;return}
    }
    for(const offset of angles)for(const e of [fallback,.22,.5,.73,.96,1.29]){
      if(attempt(yaw+offset,e,Math.max(reach,far))){this.safe=true;return}
    }
    // Confined to a covered bay. Avoid an old eye from another district.
    this.reset()
    focus.set(v.x,v.y+aim,v.z)
    old.set(v.x-.23*Math.sin(yaw),v.y+height+v.length,v.z-.23*Math.cos(yaw))
    camera.lookAt(focus);camera.updateMatrixWorld()
  }
}
