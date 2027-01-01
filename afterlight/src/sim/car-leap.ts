import {clamp} from '../world/types.ts'
import {applyImpact,type Motor} from './motor.ts'
import type {Obstacle} from './physics.ts'

export type Under={kind:string;y:number}
export type LeapWorld={
  /** The ground a wheel at height y would come down on. */
  ground(x:number,z:number,y:number):Under
  solids(centre:{x:number;y:number;z:number},half:{x:number;y:number;z:number},visit:(box:Obstacle)=>void):void
  /** How much of a step is free of walls. */
  move(m:Motor,dx:number,dz:number):{x:number;z:number}
}
/** Slower than this a railing holds the car. 9.5 m/s is 34 km/h into the rail. */
export const overRail=9.5
const gravity=9.81,drop=.9
export const floatTime=2.3
/** What the driver feels of it, out of 100: a storey nothing, ten metres a third, twenty-five the end. */
export const driverHurt=(blow:number,water:boolean)=>Math.max(0,water?(blow-15)*4:(blow-10)*8)
/** The driven car once its wheels have left the ground: over a railing, off a
 * quay or a kerb without a street behind it, down to whatever lies below. */
export class CarLeap{
  state:'ground'|'air'|'afloat'='ground'
  vx=0;vy=0;vz=0
  pitch=0;roll=0
  /** Level of the water it lies in. */
  level=0
  /** Speed of the landing or the splash, for one tick. */
  blow=0
  private age=0
  private nod=0
  private lean=0
  reset(){this.state='ground';this.vx=this.vy=this.vz=this.pitch=this.roll=this.age=this.blow=0}
  private off(m:Motor,up:number,keep:number){
    const s=Math.sin(m.yaw),c=Math.cos(m.yaw),u=m.speed*keep,v=(m.ride?.v??0)*keep
    this.state='air';this.age=0;this.vx=u*s+v*c;this.vz=u*c-v*s;this.vy=up;this.pitch=up>0?-.07:0;this.roll=0
    this.nod=up>0?-.12:.25*Math.sign(m.speed||1);this.lean=clamp((m.ride?.r??0)*.3,-.4,.4)
  }
  /** Before the car's own step: a low railing with room or a drop behind it, taken at speed. */
  ahead(m:Motor,w:LeapWorld){
    const v=Math.abs(m.speed);if(this.state!=='ground'||v<overRail)return false
    const k=Math.sign(m.speed),s=Math.sin(m.yaw)*k,c=Math.cos(m.yaw)*k,front=m.length/2;let hit=false
    w.solids({x:m.x+s*front,y:m.y+.6,z:m.z+c*front},{x:m.width/2+.5,y:.5,z:m.width/2+.5},b=>{
      if(hit||Math.min(b.width,b.depth)>.5||Math.max(b.width,b.depth)<1)return
      const top=(b.base??0)+(b.height??0)-m.y;if(top>1.65||top<.25)return
      // The thin side of the rail is its face; how squarely does the car meet it?
      const thin=b.width<b.depth,nx=thin?Math.cos(b.yaw):Math.sin(b.yaw),nz=thin?-Math.sin(b.yaw):Math.cos(b.yaw),into=Math.abs(nx*s+nz*c)
      if(into*v<overRail)return
      const side=Math.sign(nx*s+nz*c),gap=((b.x-m.x)*nx+(b.z-m.z)*nz)*side;if(gap<0||gap>front+m.width/2+v/30)return
      for(const d of [2.4,4.5]){const x=m.x+nx*side*(gap+d),z=m.z+nz*side*(gap+d),q=w.ground(x,z,m.y);if(q.kind==='sea'||q.y<m.y-1.4)continue
        // Level ground behind it will do as well, but not the other carriageway, nor a wall.
        let wall=q.kind==='road'||q.y>m.y+.4;if(!wall)w.solids({x,y:m.y+.9,z},{x:.7,y:.4,z:.7},o=>{wall||=Math.min(o.width,o.depth)>.5||(o.base??0)+(o.height??99)-m.y>1.65});if(wall)return}
      hit=true
    })
    if(!hit)return false
    m.impact=0;applyImpact(m,Math.min(8,2.6+v*.16));this.off(m,2.9+v*.05,.8);return true
  }
  /** After it: no ground left under any corner. */
  over(m:Motor,w:LeapWorld){
    if(this.state!=='ground')return false
    const s=Math.sin(m.yaw),c=Math.cos(m.yaw),l=m.length*.36,b=m.width*.4
    for(const [u,v] of [[0,0],[b,l],[-b,l],[b,-l],[-b,-l]] as const){const q=w.ground(m.x+c*u+s*v,m.z-s*u+c*v,m.y);if(q.kind!=='sea'&&q.y>m.y-drop)return false}
    this.off(m,0,1);return true
  }
  /** One tick off the ground. True as long as the car's own wheels do nothing. */
  step(m:Motor,w:LeapWorld,dt:number){
    this.blow=0;if(this.state==='ground')return false
    this.age+=dt
    if(this.state==='afloat'){
      // It lies on the water for a moment, then the heavy nose takes it down.
      const t=this.age,still=Math.exp(-1.6*dt);this.vx*=still;this.vz*=still
      const q=w.move(m,this.vx*dt,this.vz*dt);if(w.ground(m.x+q.x,m.z+q.z,m.y).kind==='sea'){m.x+=q.x;m.z+=q.z}else this.vx=this.vz=0
      const want=this.level-.72-Math.max(0,t-floatTime*.55)**1.5*.85+Math.sin(t*2.6)*.05*Math.exp(-t*.5)
      this.vy+=((want-m.y)*16-this.vy*6.5)*dt;m.y+=this.vy*dt
      this.pitch+=(clamp(.06+t*.085,0,.5)-this.pitch)*Math.min(1,dt*1.6);this.roll*=Math.exp(-dt);m.speed=0;return true
    }
    this.vy-=gravity*dt;this.pitch=clamp(this.pitch+this.nod*dt+Math.max(0,-this.vy)*.012*dt,-.5,.75);this.roll=clamp(this.roll+this.lean*dt,-.6,.6)
    // The rail itself is behind it before walls count again.
    const q=this.age<.45?{x:this.vx*dt,z:this.vz*dt}:w.move(m,this.vx*dt,this.vz*dt),lost=Math.hypot(this.vx-q.x/dt,this.vz-q.z/dt)
    if(lost>1.5){applyImpact(m,Math.min(10,lost*.6));this.vx=q.x/dt*.6;this.vz=q.z/dt*.6}
    m.x+=q.x;m.z+=q.z;m.y+=this.vy*dt;m.speed=this.vx*Math.sin(m.yaw)+this.vz*Math.cos(m.yaw)
    const g=w.ground(m.x,m.z,m.y+.2)
    if(g.kind==='sea'){
      if(m.y>g.y-.35)return true
      this.blow=-this.vy;this.level=g.y;this.state='afloat';this.age=0;this.vx*=.45;this.vz*=.45;this.vy*=.3
      m.impact=0;applyImpact(m,Math.min(5,this.blow*.35));return true
    }
    if(m.y>g.y||this.vy>0)return true
    this.blow=-this.vy;m.y=g.y;m.impact=0;if(this.blow>3.2)applyImpact(m,this.blow*.85)
    m.speed*=clamp(1-this.blow*.045,.25,1);this.state='ground';this.pitch=this.roll=0;return true
  }
}
