/** Notices a vehicle that the driver is trying to move and that stays where it is. */
export class Wedged{
  private time=0
  private x=0
  private z=0
  /** Seconds of trying without getting half a metre away. */
  get seconds(){return this.time}
  get stuck(){return this.time>2.6}
  reset(){this.time=0}
  step(at:{x:number;z:number}|undefined,push:number,dt:number){
    if(!at){this.time=0;return}
    if(Math.hypot(at.x-this.x,at.z-this.z)>.5){this.x=at.x;this.z=at.z;this.time=0;return}
    // Waiting behind a car is no fault: only time with a foot down counts. It lapses slowly,
    // so that rocking to and fro still adds up, and the button stays long enough to be pressed.
    this.time=Math.abs(push)>.3?Math.min(6,this.time+dt):Math.max(0,this.time-dt*.5)
  }
}
