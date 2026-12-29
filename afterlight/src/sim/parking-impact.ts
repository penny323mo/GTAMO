import {roadEdge,groundHeight,westReturn,eastReturn} from '../roma/road-profile.ts'
import {saloon,type AxleBody} from './axle-dynamics.ts'
import type {Obstacle,Physics,Strike} from './physics.ts'
import type {Motor,TurnCheck} from './motor.ts'
import {vehicleFootprint,type TrafficCar} from '../life/traffic.ts'
import {clamp} from '../world/types.ts'

// Only a curb vehicle with a live mesh/ownership binding can leave its bay.
// Geometry, dimensions and the mere presence of a parking slot are not IDs.
export type ParkedImpact={seed:number;mass:number;sync:(damage:number)=>void}
export const impactBodies=new WeakMap<Obstacle,ParkedImpact>()

type Pose={x:number;z:number;yaw:number;width:number;depth:number}
export function separation(a:Pose,b:Pose){
  const x=a.x-b.x,z=a.z-b.z,c=Math.abs(Math.cos(a.yaw-b.yaw)),s=Math.abs(Math.sin(a.yaw-b.yaw))
  const ax=Math.sin(a.yaw),az=Math.cos(a.yaw),bx=Math.sin(b.yaw),bz=Math.cos(b.yaw)
  return Math.max(Math.abs(x*az-z*ax)-(a.width+c*b.width+s*b.depth)/2,
    Math.abs(x*ax+z*az)-(a.depth+s*b.width+c*b.depth)/2,
    Math.abs(x*bz-z*bx)-(b.width+c*a.width+s*a.depth)/2,
    Math.abs(x*bx+z*bz)-(b.depth+s*a.width+c*a.depth)/2)
}

/** Separate the 18 mm navigation skin from load-bearing contact. A
 * parallel pass may clip the safety skin without a physical strike. Require
 * one unbroken separating axis over the entire sweep, with a conservative
 * bound on corner travel from rotation. The movement cast is never changed. */
export function skinOnly(m:Motor,box:Obstacle,dx:number,dz:number,turn:number){
  const sn=Math.sin(m.yaw),cs=Math.cos(m.yaw),u=Math.sin(box.yaw),v=Math.cos(box.yaw)
  const rotate=.5*Math.hypot(m.width,m.length)*Math.abs(turn)
  function clear(nx:number,nz:number){
    const start=(m.x-box.x)*nx+(m.z-box.z)*nz
    const end=start+dx*nx+dz*nz
    if(start*end<=0||Math.abs(start)-Math.abs(end)>.0005)return false
    const r=.5*(Math.abs(nx*sn+nz*cs)*m.length+Math.abs(nx*cs-nz*sn)*m.width+
      Math.abs(nx*u+nz*v)*box.depth+Math.abs(nx*v-nz*u)*box.width)
    return Math.min(Math.abs(start),Math.abs(end))-r>rotate+.0005
  }
  return clear(sn,cs)||clear(cs,-sn)||clear(u,v)||clear(v,-u)
}

type Slide={box:Obstacle;binding:ParkedImpact;inertia:number;vx:number;vz:number;spin:number;damage:number}
const {mass,inertia}=saloon

/** One tyre-side corner may catch the Roma kerb while the other three
 * still slide. The support normal follows the local surveyed edge tangent.
 * Never infer a free sliding direction at a wall, another car or a person. */
function catchKerb(s:Slide,h:number){
  const {box:b,vx,vz,spin}=s,kg=s.binding.mass
  const cs=Math.cos(b.yaw),sn=Math.sin(b.yaw)
  for(const u of [-b.width/2,b.width/2])for(const v of [-b.depth/2,b.depth/2]){
    const rx=u*cs+v*sn,rz=v*cs-u*sn
    const x=b.x+rx,z=b.z+rz
    if(x<westReturn||x>eastReturn)continue
    const side=z<0?'north':'south',d=side==='north'?1:-1
    const edge=roadEdge(x,side)
    if(Math.abs(z-edge)>.042||Math.abs((groundHeight(x,edge-.03*d)??0)-(b.base??0))<.075)continue
    const slope=(roadEdge(x+.05,side)-roadEdge(x-.05,side))/.1
    const nz=d/Math.hypot(1,slope),nx=-slope*nz
    const an=rz*nx-rx*nz,at=rz*nz+rx*nx
    const closing=-(vx*nx+vz*nz+an*spin)
    if(closing<=0||closing*h+.022<(z-edge)*d)continue
    const slip=vx*nz-vz*nx+at*spin
    const nn=1/kg+an*an/s.inertia,tt=1/kg+at*at/s.inertia,nt=an*at/s.inertia
    let normal=(closing*tt+slip*nt)/(nn*tt-nt*nt)
    let shear=(-slip-normal*nt)/tt
    if(Math.abs(shear)>normal*.31){
      const f=.31*Math.sign(shear)
      normal=closing/(nn+f*nt);shear=f*normal
    }
    s.vx+=(nx*normal+nz*shear)/kg;s.vz+=(nz*normal-nx*shear)/kg
    s.spin+=(an*normal+at*shear)/s.inertia
    return true
  }
  return false
}

/** Planar two-body impact. The driven saloon still uses its production
 * suspension and wheel solver. A struck, unpowered car skids on four locked
 * tyres until they stick or a second full-size obstacle arrests the skid. */
export class ParkingImpact {
  private readonly moving=new Map<Obstacle,Slide>()
  private recovery?:{target:Obstacle|TrafficCar;travel:number;gap:number}
  get recovering(){return !!this.recovery}
  endRecovery(){this.recovery=undefined}
  private beginRecovery(target:Obstacle|TrafficCar){this.recovery={target,travel:0,gap:Infinity}}
  // Count powered travel along a flank but wait for an actual separation.
  // The solver can have a free tick in the middle of a scrape. A closing
  // gap or the 18 mm navigation skin must not cancel the post-impact stop.
  powerClear(m:Motor,travel:number,wheelbase:number,clear:boolean){
    const state=this.recovery
    if(!state)return
    const other=state.target
    let box:Pose
    if('depth' in other)box=other
    else{
      const size=vehicleFootprint(other)
      box={x:other.x,z:other.z,yaw:other.yaw,width:size.side*2,depth:size.half*2}
    }
    const previous=state.gap
    state.gap=separation({x:m.x,z:m.z,yaw:m.yaw,width:m.width,depth:m.length},box)
    state.travel+=travel
    if(clear&&travel>0&&state.travel>=wheelbase*.5&&state.gap>.019&&
        (state.gap>=previous-.0001||state.gap>m.width*.5))this.endRecovery()
  }
  readonly last={seed:0,closing:0,normal:0,friction:0,lever:0,otherLever:0,
    energyIn:0,energyOut:0,absorbedJ:0,otherSpeed:0,otherSpin:0,blocked:false}
  private trafficPose?:{x:number;z:number;speed:number;yaw:number}
  private flank?:{car:TrafficCar;x:number;z:number;yaw:number;nx:number;nz:number;plane:number}
  reset(){this.moving.clear();this.endRecovery();this.trafficPose=undefined;this.flank=undefined}

  // The traffic sweep clips the whole translation at first contact. At
  // a parallel stop the tyres can reintroduce a tiny velocity into the
  // same flank on every tick, rejecting even metres of tangential travel.
  // Carry that real contact plane into the next reverse sweep. Only remove
  // closing normal velocity, never add travel or skip either collision pass.
  guideReverse(b:AxleBody,m:Motor,sn:number,cs:number,clearTurn?:TurnCheck){
    const f=this.flank
    if(!f)return
    const {car,nx,nz}=f
    const along=sn*nx+cs*nz,side=cs*nx-sn*nz
    const into=b.u*along+b.v*side
    const dx=m.x-f.x,dz=m.z-f.z
    const box=vehicleFootprint(m)
    const span=vehicleFootprint(car).half+box.half*Math.abs(side)+box.side*Math.abs(along)
    // Turning away can open a gap even with the centre still stationary.
    // Compare the nearest corner with the actual accepted witness plane.
    const face=dx*nx+dz*nz-box.half*Math.abs(along)-box.side*Math.abs(side)
    // Ask the live contact set for 12 mm of rear corner travel (the
    // sweep stops 8 mm short). An unloaded district leaves no guide.
    const check=m.yaw+Math.sign(side)*Math.atan2(.012,m.length/2)
    if(b.u>=0||into>=0||into<.2*b.u||Math.abs(along)>.12||!car.stoppedFor||car.speed||
      car.x!==f.x||car.z!==f.z||car.yaw!==f.yaw||Math.abs(dx*nz-dz*nx)>span||
      face>f.plane+.001||!clearTurn||clearTurn(m,check,undefined,car)){
      this.flank=undefined
      return
    }
    b.u-=into*along;b.v-=into*side
  }

  // Traffic runs after the motor. Retain its accepted tangential velocity
  // and recoil only if nobody else rejected or changed that exact pose.
  accepted(m:Motor){
    const p=this.trafficPose
    this.trafficPose=undefined
    return !!p&&p.x===m.x&&p.z===m.z&&p.speed===m.speed&&p.yaw===m.yaw
  }

  traffic(b:AxleBody,a:{x:number;z:number;yaw:number;width?:number;length?:number},car:TrafficCar,t:number,nx:number,nz:number){
    const {x,z,yaw}=a,sn=Math.sin(yaw),cs=Math.cos(yaw)
    const along=sn*nx+cs*nz,side=cs*nx-sn*nz
    const lane=Math.sin(car.yaw)*nx+Math.cos(car.yaw)*nz
    const approach=b.u*along+b.v*side
    const closing=car.speed*lane-approach
    this.flank=undefined
    if(car.stoppedFor&&!car.speed&&b.u<0&&closing>0&&Math.abs(along)<.12&&Math.abs(lane)<1e-6){
      const box=vehicleFootprint(a)
      const plane=(x-car.x)*nx+(z-car.z)*nz-box.half*Math.abs(along)-box.side*Math.abs(side)
      this.flank={car,x:car.x,z:car.z,yaw:car.yaw,nx,nz,plane}
    }
    b.sprung!.traffic(b,t,0,yaw,nx,nz,car.kind)
    // A bus holding a signal or boarding cannot be launched across it.
    // Its brake and tyre reaction close the impulse path to the street.
    if(!car.speed&&car.stoppedFor&&approach< -2.3){
      const slip=along*b.v-side*b.u
      b.contact!.hit(b,yaw,along,side,0,-approach,slip,1,1/60,x,z)
      if(b.cage?.loading)b.contact!.step(b,x,z,yaw,(1-t)/60)
    }else if(closing>0){
      const kg=car.kind==='bus'?11000:car.kind==='bike'?215:1350
      // A route car has only one permitted degree of freedom. Transfer the
      // projected impulse, including the lane reaction at a crossing hit.
      const held=!car.speed&&!!car.stoppedFor
      const restitution=closing>2.3?.085:0
      let j=closing*(1+restitution)/(1/mass+lane*lane/kg)
      const speed=held?0:Math.max(0,car.speed-j*lane/kg)
      j=mass*(speed*lane-approach+restitution*closing)
      const slip=along*b.v-side*b.u
      const shear=clamp(slip*mass,-.18*j,.18*j)
      b.u+=(j*along+shear*side)/mass;b.v+=(j*side-shear*along)/mass
      car.speed=speed
      b.normalImpulse=j
      b.sprung!.strike(j,along,side,closing)
      b.contact!.cancel()
    }
    if(closing>2.3)this.beginRecovery(car)
    if(b.cage?.frameImpulse)b.normalImpulse=b.cage.frameImpulse
    this.trafficPose={x,z,speed:b.driverSpeed,yaw}
    return b.driverSpeed
  }
  advance(physics:Physics,m:Motor,h:number,wet:number){
    let changed=false
    for(const [box,s] of this.moving){
      if(!box.height||!physics.hasParkingBody(box)){this.moving.delete(box);continue}
      let remaining=h
      for(let i=0;i<3&&remaining>0;i++){
        const move=physics.shiftParking(box,s.vx*remaining,s.vz*remaining,s.spin*remaining,m,s.binding.seed)
        remaining*=1-move
        if(!remaining||!catchKerb(s,remaining))break
      }
      if(remaining<h){
        changed=true
        s.binding.sync(s.damage)
        s.damage=0
        physics.onParkingShift?.(s.binding.seed,box)
      }
      if(remaining>0){
        // A backed-up bay is a fixed support, never a pass-through.
        this.last.blocked=true
        this.moving.delete(box)
        continue
      }
      const {vx,vz,spin}=s,kg=s.binding.mass
      const sn=Math.sin(box.yaw),cs=Math.cos(box.yaw)
      const drag=kg*(.79-.37*wet)*9.81*h/4
      for(const u of [-.42,.42])for(const v of [-.30,.30]){
        const x=u*box.width*cs+v*box.depth*sn,z=-u*box.width*sn+v*box.depth*cs
        const ux=vx+z*spin,uz=vz-x*spin,slip=Math.hypot(ux,uz)
        // Coulomb friction cannot flip a patch through zero slip.
        const f=Math.min(drag/(slip||1),.25/(1/kg+(x*x+z*z)/s.inertia))
        s.vx-=f*ux/kg;s.vz-=f*uz/kg;s.spin-=f*(z*ux-x*uz)/s.inertia
      }
      if(Math.hypot(s.vx,s.vz,s.spin*box.depth/2)<.012)this.moving.delete(box)
    }
    if(changed)physics.publishParking()
  }

  hit(b:AxleBody,hit:Strike,angle:number,x:number,z:number,fraction:number){
    const {box}=hit,binding=impactBodies.get(box)
    let {nx,nz}=hit
    if(!binding||!box.height)return
    const sn=Math.sin(angle),cs=Math.cos(angle),kg=binding.mass
    const s=this.moving.get(box)??{box,binding,inertia:kg*(box.width**2+box.depth**2)/12,vx:0,vz:0,spin:0,damage:0}
    // Rapier returns one arbitrary witness on a flat manifold. For aligned
    // face contact use the centre of the overlap instead of a random corner.
    let px=hit.x,pz=hit.z
    let along=sn*nx+cs*nz,side=cs*nx-sn*nz
    const vanAlong=Math.abs(nx*Math.sin(box.yaw)+nz*Math.cos(box.yaw))
    if(Math.abs(side)<.001&&(vanAlong<.001||vanAlong>.999999)){
      // Use the analytical face normal for collinear box normals. The
      // f32 witness can be off axis even for a perfectly square impact.
      if(Math.abs(Math.sin(2*(angle-box.yaw)))<1e-8){
        along=Math.sign(along);side=0;nx=along*sn;nz=along*cs
      }
      const half=hit.width/2,other=(vanAlong>.5?box.width:box.depth)/2
      const t=(box.x-x)*nz-(box.z-z)*nx
      const mid=(Math.max(-half,t-other)+Math.min(half,t+other))*.5
      const delta=mid-((px-x)*nz-(pz-z)*nx)
      px+=delta*nz;pz-=delta*nx
    }
    // +yaw turns local +Z towards +X. The tangential unit vector is (nz,-nx).
    const an=(pz-z)*nx-(px-x)*nz,at=(pz-z)*nz+(px-x)*nx
    const bn=(pz-box.z)*nx-(px-box.x)*nz,bt=(pz-box.z)*nz+(px-box.x)*nx
    const closing=-(along*b.u+side*b.v-s.vx*nx-s.vz*nz+an*b.r-bn*s.spin)
    // A nudge below the existing panel-yield threshold stays on the
    // static tyre branch. This preserves gentle parking and corner scrapes.
    if(closing<=2.3&&!this.moving.has(box))return
    if(closing<=0){b.normalImpulse=0;return 0}
    const slip=-side*b.u+along*b.v-s.vx*nz+s.vz*nx+at*b.r-bt*s.spin
    const inv=1/mass+1/kg
    const nn=inv+an*an/inertia+bn*bn/s.inertia,tt=inv+at*at/inertia+bt*bt/s.inertia
    const nt=an*at/inertia+bn*bt/s.inertia
    // A high-speed plastic collision returns less elastic work. Solve the
    // coupled normal and tangential impulses, then project onto the slip cone.
    const target=closing*(1+.14/(1+.04*closing)),mu=.38
    let jn=(target*tt+slip*nt)/(nn*tt-nt*nt),jt=(-slip-nt*jn)/tt
    if(Math.abs(jt)>mu*jn){
      const f=mu*Math.sign(jt)
      jn=target/(nn+f*nt);jt=f*jn
    }
    const energy=()=>.5*(mass*(b.u*b.u+b.v*b.v)+inertia*b.r*b.r+
      kg*(s.vx*s.vx+s.vz*s.vz)+s.inertia*s.spin*s.spin)
    const energyIn=energy()
    b.u+=(along*jn-side*jt)/mass;b.v+=(side*jn+along*jt)/mass;b.r+=(an*jn+at*jt)/inertia
    s.vx-=(nx*jn+nz*jt)/kg;s.vz-=(nz*jn-nx*jt)/kg;s.spin-=(bn*jn+bt*jt)/s.inertia
    const energyOut=energy(),absorbedJ=energyIn-energyOut
    s.damage=clamp(s.damage+absorbedJ/230000,0,1)
    this.moving.set(box,s)
    b.contact?.cancel()
    b.normalImpulse=jn
    b.sprung!.accept(fraction)
    b.sprung!.strike(jn,along,side,closing,absorbedJ)
    if(closing>2.3)this.beginRecovery(box)
    Object.assign(this.last,{seed:binding.seed,closing,normal:jn,friction:jt,lever:an,otherLever:bn,
      energyIn,energyOut,absorbedJ,otherSpeed:Math.hypot(s.vx,s.vz),otherSpin:s.spin,blocked:false})
    return closing
  }
}
