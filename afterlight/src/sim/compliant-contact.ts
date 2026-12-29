import {saloon,type AxleBody} from './axle-dynamics.ts'
import {clamp} from '../world/types.ts'

const {mass,inertia,com,pitchInertia,rollInertia}=saloon
const energy=(b:AxleBody)=>.5*(mass*(b.u*b.u+b.v*b.v)+inertia*b.r*b.r)

/** A rigid sweep constrains inward motion. The compliant element stores
 * only recoverable contact work. Its unloading impulses are applied to the
 * next tyre steps BEFORE movement and must each pass a full-length cast. */
export class CompliantContact {
  private nx=0;private nz=0
  private recoil=0;private yawKick=0
  private shear=0;private elapsed=0
  private startX=0;private startZ=0
  readonly diagnostics={
    phase:'free',age:0,duration:0,originX:0,originZ:0,normalIn:0,tangentIn:0,tangentOut:0,normalX:0,normalZ:0,
    impulse:0,absorbedJ:0,reserveJ:0,returnedJ:0,cageJ:0,workJ:0,forceN:0,travel:0,turn:0
  }
  cancel(){
    const d=this.diagnostics
    d.absorbedJ+=d.reserveJ;d.reserveJ=d.forceN=0
    d.phase='free'
  }
  hit(b:AxleBody,yaw:number,along:number,side:number,lever:number,into:number,slip:number,
      fraction:number,h:number,x:number,z:number){
    const d=this.diagnostics
    const sn=Math.sin(yaw),cs=Math.cos(yaw)
    this.nx=along*sn+side*cs;this.nz=along*cs-side*sn
    this.startX=x;this.startZ=z
    const effective=1/(1/mass+lever*lever/inertia)
    const impulse=effective*into
    const severity=clamp((into-2.3)/10,0,1)
    const before=energy(b)
    // The crushed end carries shear until it unloads. A glancing scrape
    // slides immediately. A nearly end-on blow transfers the tangential
    // component to the main body over the loading stroke.
    const slipLoss=.145*severity*impulse/mass
    const tangent=slip-clamp(slip,-slipLoss,slipLoss)
    const bind=severity*along*along*Math.max(0,1-(slip/into)**2)**2
    this.shear=tangent*bind
    const free=tangent-this.shear
    b.u=-side*free;b.v=along*free
    b.r*=1-.38*severity
    this.recoil=Math.min(2.45,.115*severity*into)
    // Only the recoverable normal impulse acts as a late corner couple.
    // The plastically absorbed impulse cannot do a second job spinning the car.
    this.yawKick=lever*effective*this.recoil/inertia
    const lost=Math.max(0,before-energy(b))
    const reserve=Math.min(.035*lost,.5*(mass*(this.recoil**2+tangent**2-free**2)+inertia*this.yawKick**2))
    b.cage?.engage(into,along)
    const cageJ=b.cage?.loading?b.cage.energy:0
    b.normalImpulse=impulse
    b.sprung!.accept(fraction)
    b.sprung!.strike(impulse,along,side,into)
    const pulse=.056*severity*com*impulse
    b.pitchRate-=along*pulse/pitchInertia
    b.rollRate+=side*pulse/rollInertia
    this.elapsed=0
    Object.assign(d,{phase:'loading',age:0,duration:clamp(Math.PI*Math.sqrt(effective/1600000),.065,.104),
      originX:x,originZ:z,normalIn:into,tangentIn:slip,tangentOut:tangent,normalX:this.nx,normalZ:this.nz,
      impulse,absorbedJ:lost-reserve-cageJ,cageJ,reserveJ:reserve,returnedJ:0,workJ:lost,forceN:0,travel:0,turn:0})
    this.step(b,x,z,yaw,(1-fraction)*h)
  }
  step(b:AxleBody,x:number,z:number,yaw:number,h:number){
    const d=this.diagnostics
    if(b.cage?.loading){
      h=b.cage.advance(h,b)
      const remaining=b.cage.energy-b.cage.work
      d.absorbedJ+=d.cageJ-remaining;d.cageJ=remaining
    }
    if(d.phase==='free'||h<=0)return
    d.travel=(x-this.startX)*this.nx+(z-this.startZ)*this.nz
    if(d.travel>.20||d.travel<-.04){this.cancel();return}
    const prior=this.elapsed/d.duration
    this.elapsed=Math.min(d.duration,this.elapsed+h)
    const t=this.elapsed/d.duration
    // A half-sine unloading pulse, in world contact coordinates.
    const part=.5*(Math.cos(Math.PI*prior)-Math.cos(Math.PI*t))
    d.age=this.elapsed;d.phase=t<.5?'loading':'return'
    const sn=Math.sin(yaw),cs=Math.cos(yaw)
    const along=this.nx*sn+this.nz*cs,side=this.nx*cs-this.nz*sn
    const du=part*(this.recoil*along-this.shear*side)
    const dv=part*(this.recoil*side+this.shear*along),dr=part*this.yawKick
    // Bound work even if steering, a down-slope or another contact changes
    // the velocity during rebound. Unused energy dissipates at separation.
    const q=.5*(mass*(du*du+dv*dv)+inertia*dr*dr)
    const p=mass*(b.u*du+b.v*dv)+inertia*b.r*dr
    const scale=q+p<=d.reserveJ?1:clamp((Math.sqrt(p*p+4*q*d.reserveJ)-p)/(2*q),0,1)
    const spend=Math.max(0,scale*(p+q*scale))
    d.reserveJ=Math.max(0,d.reserveJ-spend);d.returnedJ+=spend
    d.forceN=mass*part*this.recoil*scale/h
    b.u+=du*scale;b.v+=dv*scale;b.r+=dr*scale
    d.turn+=dr*scale
    if(t===1)this.cancel()
  }
}
