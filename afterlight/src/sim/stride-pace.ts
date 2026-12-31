const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v))
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
/** Metres a second at which the recorded walk, jog and sprint look natural.
 * Between them the legs would mix two gaits, so the pace steps across. */
export const paces={walk:1.55,jog:3.4,sprint:6}

/** Turns the stick and one button into a pace. A full push jogs. A tap on
 * the button sprints until the stick is let go, a second tap ends it, and
 * holding it sprints for as long as it is held. */
export class StridePace{
  sprinting=false
  private jogging=false
  private held=0
  private slack=0
  reset(){this.sprinting=this.jogging=false;this.held=this.slack=0}
  update(push:number,tapped:boolean,down:boolean,dt:number){
    if(tapped){this.sprinting=!this.sprinting;this.held=0}
    if(down)this.held+=dt
    else{if(this.held>.3)this.sprinting=false;this.held=0}
    this.slack=push<.3?this.slack+dt:0
    if(this.slack>.18&&!down)this.sprinting=false
    if(push<.09){this.jogging=false;return 0}
    this.jogging=push>(this.jogging?.6:.72)
    if(this.sprinting)return paces.sprint
    return this.jogging?paces.jog*clamp(.86+.14*(push-.6)/.35,.86,1):paces.walk*clamp(.55+.45*push/.6,.55,1)
  }
}

/** One tick of a body with weight: it leans into speed, needs room to turn at
 * a sprint and plants a foot before going back the way it came. */
export function paceStep(vx:number,vz:number,yaw:number,ux:number,uz:number,goal:number,dt:number){
  let v=Math.hypot(vx,vz),way=v>.15?Math.atan2(vx,vz):yaw
  if(goal<=0){
    // The last step lands: firm at first, then easing out.
    v=Math.max(0,v-(v>1.2?11:7)*dt)
    return {vx:Math.sin(way)*v,vz:Math.cos(way)*v,yaw}
  }
  const want=Math.atan2(ux,uz),off=wrap(want-way),wide=Math.abs(off)
  if(v<.9)way=want
  else if(wide>2){
    v=Math.max(.6,v-17*dt)
    return {vx:Math.sin(way)*v,vz:Math.cos(way)*v,yaw:yaw+clamp(wrap(want-yaw),-7*dt,7*dt)}
  }else way+=clamp(off,-1,1)*Math.min(1,(v>4.6?7.5:v>2.4?11:14)*dt/Math.max(.05,Math.min(1,wide)))*Math.min(1,wide)
  const reach=goal*(1-.4*clamp((wide-.35)/1.5,0,1))
  v=v<reach?Math.min(reach,v+(v>3.3?5.2:10.5)*dt):Math.max(reach,v-9*dt)
  // The shoulders follow the feet a moment later.
  const turn=wrap(way-yaw)*(1-Math.exp(-17*dt)),most=(v>4.6?9:12.5)*dt
  return {vx:Math.sin(way)*v,vz:Math.cos(way)*v,yaw:yaw+clamp(turn,-most,most)}
}
