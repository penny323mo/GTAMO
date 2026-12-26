import type {PersonAction} from '../actors/person.ts'
import type {Physics} from './physics.ts'
import {clamp} from '../world/types.ts'

export type WalkInput={yaw?:number; forward?:number; right?:number; run?:boolean; jump?:boolean}
export const approach=(value:number,goal:number,max:number)=>value+clamp(goal-value,-max,max)
export const wrap=(angle:number)=>Math.atan2(Math.sin(angle),Math.cos(angle))

export class Walker {
  x:number;z:number;y=0;yaw=Math.PI/2; speed=0; ground=0
  action:PersonAction='idle';phase=0
  private vx=0;private vz=0;private vy=0
  private movingInput=false
  private scene:Physics
  private vault?:{handle:number;dist:number;age:number;angle:number}
  constructor(physics:Physics,x:number,z:number){this.scene=physics;this.x=x;this.z=z}
  place(x:number,z:number,y=0){
    this.x=x;this.z=z;this.ground=this.y=y;this.movingInput=false
    this.vx=this.vy=this.vz=this.speed=this.phase=0;this.vault=undefined;this.action='idle'
  }
  /** Adopt a kerb or ramp after physics has resolved this frame's XZ, prior
   * to posing the feet. Only a planted person follows a short step down. */
  followGround(y:number){
    const planted=this.y<=this.ground+.002&&this.vy<=0&&!this.vault
    if(planted&&Math.abs(y-this.ground)<=.14)this.y=y
    this.ground=y
  }
  // A fold can detach a pressed joystick without a pointercancel. A grounded
  // character stops at the last resolved position. Preserve jumps and vaults.
  stopOnSurfaceChange(){
    if(this.vault||this.y>this.ground+.002||this.vy>0)return
    this.vx=this.vz=this.speed=0
    this.movingInput=false
    this.action='idle'
  }
  step(input:WalkInput,dt:number){
    const f=input.forward??0,r=input.right??0,a=input.yaw??0
    // Share one radial dead zone across translation, facing and vaults.
    // Releasing closer to centre avoids toggling on normal thumb tremor.
    const strength=Math.hypot(f,r)
    this.movingInput=strength>=(this.movingInput?.06:.09)
    const scale=this.movingInput?1/Math.max(1,strength):0
    const vx=(f*Math.sin(a)-r*Math.cos(a))*scale,vz=(f*Math.cos(a)+r*Math.sin(a))*scale
    const heading=this.movingInput?Math.atan2(vx,vz):this.yaw
    const target=input.run?5.4:2.2
    const floor=this.ground
    const grounded=this.y<=floor+.002 && this.vy<=0
    if(input.jump && grounded && !this.vault){
      const rail=this.scene.railAhead(this,heading)
      if(rail)this.vault={...rail,age:0,angle:heading}
      else this.vy=5.7
    }
    if(this.vault){
      const v=this.vault
      this.phase=Math.min(1,(v.age+=dt)/.64)
      this.yaw=v.angle
      const d=Math.min(1,this.phase)-Math.max(0,(v.age-dt)/.64)
      const move=this.scene.move(this,{x:Math.sin(v.angle)*v.dist*d,z:Math.cos(v.angle)*v.dist*d,
        y:floor+Math.sin(Math.PI*this.phase)*1.17-this.y},v.handle)
      this.x+=move.x; this.z+=move.z; this.y+=move.y
      this.action='vault';this.speed=v.dist/.64
      if(this.phase>=1){this.vault=undefined;this.y=floor;this.vy=0}
      return
    }
    const accel=(grounded?26:8)*dt
    this.vx=approach(this.vx,vx*target,accel)
    this.vz=approach(this.vz,vz*target,accel)
    if(this.movingInput)this.yaw+=wrap(heading-this.yaw)*(1-Math.exp(-18*dt))
    this.vy-=15.8*dt
    const move=this.scene.move(this,{x:this.vx*dt,y:Math.max(floor-this.y,this.vy*dt),z:this.vz*dt})
    this.x+=move.x; this.z+=move.z; this.y+=move.y
    if(this.y<floor+.002 && this.vy<=0){this.y=floor;this.vy=0}
    else if(this.vy>0 && move.y<this.vy*dt-.001)this.vy=0
    this.speed=Math.hypot(move.x,move.z)/dt
    // Classify actual movement after collision, with a small gap on deceleration.
    const runThreshold=this.action==='run'?2.85:3
    this.action=this.y>floor+.01?'jump':this.speed>runThreshold?'run':this.speed>.1?'walk':'idle'
    this.phase=this.action==='jump'?clamp((5.7-this.vy)/11.4,0,1):0
  }
}
