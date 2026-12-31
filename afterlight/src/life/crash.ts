import {clamp,type Position} from '../world/types.ts'
import type {AxleBody} from '../sim/axle-dynamics.ts'
import {applyImpact,type Bodywork} from '../sim/motor.ts'
import {wrap} from '../sim/walk.ts'

type Kind='car'|'bike'|'bus'
type Body=Position&{y:number;yaw:number;speed:number;kind:Kind}
/** A traffic vehicle thrown off its line: where it is relative to its lane,
 * how it still moves, and how long its driver needs before setting off. */
export type Knock={x:number;z:number;yaw:number;vx:number;vz:number;spin:number;
  hold:number;hard:boolean;age:number;fallen:number;side:number
  /** The body rocking on its springs after a blow: nose dive, lean, time since. */
  rock?:{pitch:number;roll:number;age:number}}
/** One blow, for the sound, the broken parts and whoever sat inside. */
export type Crash={x:number;y:number;z:number;nx:number;nz:number;closing:number;kind:Kind;carId:number;vx:number;vz:number}

const spec={car:{kg:1350,side:.91,half:2.24},bike:{kg:235,side:.37,half:1},bus:{kg:9800,side:1.21,half:4.62}}
const inertia=(k:Kind)=>spec[k].kg*((spec[k].side*2)**2+(spec[k].half*2)**2)/12

export function knocked():Knock{return {x:0,z:0,yaw:0,vx:0,vz:0,spin:0,hold:0,hard:false,age:0,fallen:0,side:1}}

/** Exchange momentum where two vehicles met. The normal points at the
 * player. Both leave with the speed and the spin that the blow gives them. */
export function collide(a:Body&Bodywork&{ride?:AxleBody},b:Body&{knock?:Knock},nx:number,nz:number):Crash{
  const A=spec[a.kind],B=spec[b.kind],Ia=inertia(a.kind),Ib=inertia(b.kind)
  const sa=Math.sin(a.yaw),ca=Math.cos(a.yaw),sb=Math.sin(b.yaw),cb=Math.cos(b.yaw)
  const r=a.ride,u=r?r.u:a.speed,v=r?r.v:0
  let ax=sa*u+ca*v,az=ca*u-sa*v,aw=r?r.r:0
  const k=b.knock
  let bx=sb*b.speed+(k?.vx??0),bz=cb*b.speed+(k?.vz??0),bw=k?.spin??0
  // Where the two outlines meet: midway between each body's nearest point.
  const on=(p:Body,s:number,c:number,S:{side:number;half:number},q:Position)=>{
    const dx=q.x-p.x,dz=q.z-p.z,side=clamp(dx*c-dz*s,-S.side,S.side),along=clamp(dx*s+dz*c,-S.half,S.half)
    return {x:p.x+side*c+along*s,z:p.z-side*s+along*c}
  }
  const p=on(b,sb,cb,B,a),q=on(a,sa,ca,A,b),x=(p.x+q.x)/2,z=(p.z+q.z)/2
  const rax=x-a.x,raz=z-a.z,rbx=x-b.x,rbz=z-b.z
  // Yaw grows from +z towards +x, so a spin w moves a point by (w*rz,-w*rx).
  const vx=ax+aw*raz-bx-bw*rbz,vz=az-aw*rax-bz+bw*rbx
  const closing=Math.max(0,-(vx*nx+vz*nz))
  const ta=raz*nx-rax*nz,tb=rbz*nx-rbx*nz
  const j=closing*(closing>2.3?B.kg>2000?1.16:1.34:1.02)/(1/A.kg+1/B.kg+ta*ta/Ia+tb*tb/Ib)
  // Panels drag along each other too.
  const tx=-nz,tz=nx,slip=vx*tx+vz*tz,f=-Math.sign(slip)*Math.min(.32*j,Math.abs(slip)/(1/A.kg+1/B.kg)*.6)
  const jx=nx*j+tx*f,jz=nz*j+tz*f
  ax+=jx/A.kg;az+=jz/A.kg;aw+=(raz*jx-rax*jz)/Ia*.8
  bx-=jx/B.kg;bz-=jz/B.kg;bw-=(rbz*jx-rbx*jz)/Ib
  const speed=ax*sa+az*ca
  a.speed=speed
  if(r){r.u=speed;r.v=clamp(ax*ca-az*sa,-6,6);r.r=clamp(aw,-2.4,2.4);r.struck=Math.max(r.struck,closing)}
  const heavy=b.kind==='bus'&&Math.hypot(jx,jz)/B.kg<.35
  if(!heavy&&closing>.25){
    const n=b.knock??=knocked()
    // Bumpers are not flat and drivers brake crooked: a hard shove never
    // leaves a car running straight ahead of the one that hit it.
    const twist=b.kind==='car'&&closing>4?Math.sign(bw||1)*Math.min(1.5,(closing-4)*.16):0
    n.vx=bx;n.vz=bz;n.spin=clamp(bw+twist,-4.5,4.5);n.age=0
    if(closing>1.4){
      const hard=Math.min(1,closing/14)
      n.rock={pitch:-(nx*sb+nz*cb)*.13*hard,roll:(nx*cb-nz*sb)*.17*hard,age:0}
    }
    n.hard||=closing>(b.kind==='bike'?3.4:6.5)
    n.hold=Math.max(n.hold,n.hard?14:closing>2.3?2.6:1.1)
    if(b.kind==='bike'&&closing>2.6&&!n.fallen){n.fallen=.001;n.side=(nx*cb-nz*sb)>0?-1:1}
    b.speed=0
  }else if(closing>1)b.speed=Math.max(0,b.speed-j/B.kg)
  return {x,y:a.y+.55,z,nx,nz,closing,kind:b.kind,carId:0,vx:bx,vz:bz}
}
/** Damage to the player's own bodywork, less for a light opponent. */
export function hurt(a:Bodywork,crash:Crash){
  return applyImpact(a,crash.closing*(crash.kind==='bike'?.65:crash.kind==='car'?.82:1))
}

/** Slide to rest. Tyres roll more easily than they skid sideways. True while
 * the vehicle is still moving or its driver has not recovered. */
export function slide(car:Body&{knock?:Knock},dt:number,free?:(x:number,z:number,yaw:number)=>boolean){
  const n=car.knock!
  n.age+=dt
  if(n.rock&&(n.rock.age+=dt)>1.8)n.rock=undefined
  if(n.fallen)n.fallen=Math.min(1,n.fallen+dt*3.1)
  const s=Math.sin(car.yaw),c=Math.cos(car.yaw)
  let along=n.vx*s+n.vz*c,side=n.vx*c-n.vz*s
  const ease=(v:number,d:number)=>Math.abs(v)<d?0:v-Math.sign(v)*d
  along=ease(along,(n.fallen?6.5:n.hard?5.6:3.6)*dt);side=ease(side,(n.fallen?6.5:7.2)*dt);n.spin=ease(n.spin,(n.hard?2.4:4.4)*dt)
  n.vx=along*s+side*c;n.vz=along*c-side*s
  const dx=n.vx*dt,dz=n.vz*dt,turn=n.spin*dt
  if(free&&(dx||dz||turn)&&!free(car.x+dx,car.z+dz,wrap(car.yaw+turn))){
    n.vx*=-.12;n.vz*=-.12;n.spin*=-.2
  }else{n.x+=dx;n.z+=dz;n.yaw=wrap(n.yaw+turn);car.x+=dx;car.z+=dz;car.yaw=wrap(car.yaw+turn)}
  const moving=!!(n.vx||n.vz||n.spin)
  if(!moving)n.hold=Math.max(0,n.hold-dt)
  return moving||n.hold>0
}
/** How far the struck body leans at this moment, and how high it hops. */
export function rocking(n:Knock){
  const r=n.rock
  if(!r)return
  const wave=Math.exp(-2.7*r.age)*Math.sin(Math.min(r.age*11,Math.PI*8))
  return {pitch:r.pitch*wave,roll:r.roll*wave,lift:Math.abs(wave)*(Math.abs(r.pitch)+Math.abs(r.roll))*.55}
}
/** Whether the driver can simply steer back into the lane. */
export function recoverable(n:Knock){return !n.fallen&&Math.abs(n.yaw)<1.25&&Math.hypot(n.x,n.z)<4.6}
/** Fold the remaining offset away over the road that is covered. */
export function rejoin(car:Body&{knock?:Knock},moved:number){
  const n=car.knock!,keep=Math.exp(-moved/7)
  n.x*=keep;n.z*=keep;n.yaw*=Math.exp(-moved/3.2)
  if(Math.hypot(n.x,n.z)<.02&&Math.abs(n.yaw)<.01)car.knock=undefined
}
/** Lane position plus what is left of the blow, nosed towards the lane. */
export function displace(car:Body&{knock?:Knock}){
  const n=car.knock
  if(!n)return
  const side=n.x*Math.cos(car.yaw)-n.z*Math.sin(car.yaw)
  car.x+=n.x;car.z+=n.z
  if(car.speed>.05)n.yaw+=clamp(wrap(-Math.atan(side/7)-n.yaw),-.02,.02)
  car.yaw=wrap(car.yaw+n.yaw)
}
