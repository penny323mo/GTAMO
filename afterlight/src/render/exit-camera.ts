import {Vector3,type PerspectiveCamera} from 'three'
import type {Obstacle} from '../sim/physics.ts'
import {indexSolids,nearSolids,intersects,type Solid} from './chase.ts'
import {cameraTrees} from './tree-lens.ts'
import {travel} from '../actors/curb-view.ts'

type Car=Readonly<{x:number;z:number;yaw:number}>
const none:Obstacle[]=[]
const smooth=(n:number)=>{
  const v=Math.min(1,Math.max(0,n))
  return v*v*(3-2*v)
}

// Reserve space through the sweep. Match the walking camera's actual
// clearance as we near its focus beside a parked car.
const planningMargin=(t:number)=>.04*smooth((.91-t)/.44)

function bound(p:Vector3,old:Vector3,d:number){
  const length=p.distanceTo(old)
  if(length>d)p.lerpVectors(old,p,d/length)
}

// The walker keeps solving its own collision and orbit. Only the rendered
// eye and aim blend from the actual last driving frame for the door motion.
export class ExitCamera{
  private readonly car:Car
  private readonly axes:Vector3[]
  private readonly eye:Vector3
  private readonly aim:Vector3
  private readonly last:Vector3
  private readonly target:Vector3
  private readonly point=new Vector3()
  private readonly watch=new Vector3()
  private readonly previous=new Vector3()
  private readonly arc=new Vector3()
  private inside=false
  private readonly side?:Vector3
  private readonly handle?:Vector3
  private profile=false
  private redirect=Infinity
  private items?:readonly Obstacle[]
  private extra?:readonly Obstacle[]
  private boxes:Solid[]=[]
  private trees:Solid[]=[]
  private progress=-1
  private radius=.13
  constructor(camera:PerspectiveCamera,focus:Vector3,car:Car&{y?:number},curb=false){
    this.car={x:car.x,z:car.z,yaw:car.yaw}
    const c=Math.cos(car.yaw),s=Math.sin(car.yaw)
    this.axes=[new Vector3(0,1,0),new Vector3(s,0,c),new Vector3(c,0,-s),
      new Vector3(-c,0,s),new Vector3(-s,0,-c),new Vector3(0,-1,0)]
    this.eye=camera.position.clone();this.aim=focus.clone()
    if(curb&&Math.abs((focus.x-this.eye.x)*c-(focus.z-this.eye.z)*s)<.15&&
       (focus.x-this.eye.x)*s+(focus.z-this.eye.z)*c>3){
      const local=(x:number,y:number,z:number)=>new Vector3(car.x+c*x+s*z,(car.y??0)+y,car.z-s*x+c*z)
      this.side=local(-3.21,1.56,-1.78);this.handle=local(-.93,1,.14)
    }
    this.last=this.eye.clone();this.target=this.aim.clone()
  }
  private sample(t:number,to:Vector3,look:Vector3){
    if(this.profile){
      const a=travel(t/.44),b=Math.max(travel((t-.49)/.51),smooth((t-this.redirect)/.46))
      this.point.lerpVectors(this.eye,this.side!,a).lerp(to,b)
      this.watch.lerpVectors(this.aim,this.handle!,a).lerp(look,b)
      return
    }
    // Close in above the boot before crossing to the driver's side if
    // a tall post separates the two views and a shallow arc cannot pass.
    if(this.inside){
      const c=Math.cos(this.car.yaw),s=Math.sin(this.car.yaw)
      const reach=2.03
      const side=((to.x-this.car.x)*c-(to.z-this.car.z)*s)*smooth((t-.32)/.33)
      this.point.set(this.car.x-s*reach+c*side,this.eye.y,this.car.z-c*reach-s*side)
      this.point.lerp(this.eye,1-smooth(t/.43)).lerp(to,smooth((t-.59)/.36))
      this.watch.lerpVectors(this.aim,look,smooth((t-.29)/.43))
      return
    }
    const w=smooth((t-.008)/.972)
    this.point.lerpVectors(this.eye,to,w).addScaledVector(this.arc,4*w*(1-w))
    this.watch.lerpVectors(this.aim,look,smooth((t-.024)/.886))
  }
  private clear(from:Vector3,point:Vector3,watch:Vector3,radius:number){
    for(const b of this.boxes){
      if(intersects(b,point,point,point.y,point.y,.18)||
        intersects(b,point,from,from.y,from.y,radius)||
        intersects(b,point,watch,watch.y-.1,watch.y+.1,radius))return false
    }
    for(const b of this.trees)if(intersects(b,point,from,from.y,from.y,radius))return false
    return true
  }
  private plan(to:Vector3,look:Vector3){
    const c=Math.cos(this.car.yaw),s=Math.sin(this.car.yaw)
    this.inside=false
    // Sweep the proposed path once. Still recheck the actual step every
    // frame, as player input can move the destination during the exit.
    const tryBow=(side:number,lift:number,reach:number)=>{
      this.arc.set(c*side+s*reach,lift,-s*side+c*reach)
      this.previous.copy(this.eye)
      for(let k=1;k<=94;k++){
        const t=Math.min(1,k/93.6)
        this.sample(t,to,look)
        if(!this.clear(this.previous,this.point,this.watch,this.radius+planningMargin(t)))return false
        this.previous.copy(this.point)
      }
      return true
    }
    this.profile=!!this.side&&Math.abs((look.x-to.x)*c-(look.z-to.z)*s)<.15&&
      (look.x-to.x)*s+(look.z-to.z)*c>1.9
    if(this.profile&&tryBow(0,0,0))return
    this.profile=false
    if(tryBow(0,0,0))return
    for(let rise=.25;rise<=2.5;rise+=.25)if(tryBow(0,rise,0))return
    // An outward detour wider than the seat-to-door distance can swing
    // behind a tall post when the player turns. Route over the boot then.
    for(let a=.25;a<=1.5;a+=.25){
      if(tryBow(0,0,a)||tryBow(a,0,0)||tryBow(-a,0,0)||
          tryBow(0,.7*a,.7*a)||tryBow(a*.7,0,a*.7)||tryBow(0,-.55*a,.8*a))return
    }
    this.arc.set(0,0,0);this.inside=true
  }
  private adjust(to:Vector3,cap:number,margin:number){
    const candidate=this.previous
    const correction=this.point.distanceTo(to)
    // A quick orbit can get ahead of the arc. Clear a crossing from above
    // first, but avoid a large crane when the on-foot camera is within reach.
    for(const slack of [margin,0])for(const axis of this.axes){
      for(const d of [.06,.12,.18,.28,.52,1.2]){
        if(axis.y===1&&correction<.17&&d>.18)break
        candidate.copy(this.point).addScaledVector(axis,d)
        bound(candidate,this.last,cap)
        if(this.clear(this.last,candidate,this.watch,this.radius+slack)){
          this.point.copy(candidate)
          return
        }
      }
    }
    // No clear step found. Hold the last measured pose and retry next tick.
    this.point.copy(this.last);this.watch.copy(this.target)
  }
  update(progress:number,camera:PerspectiveCamera,focus:Vector3,items:readonly Obstacle[],extra:readonly Obstacle[]=none){
    if(this.progress!==progress){
      const to=camera.position,look=focus
      const tangent=Math.tan(camera.fov*Math.PI/360)/camera.zoom
      this.radius=Math.max(.13,camera.near*Math.hypot(1,tangent,camera.aspect*tangent)+.012)
      if(this.items!==items||this.extra!==extra){
        this.items=items;this.extra=extra
        const m=this.car
        const close=(b:Solid)=>Math.abs(b.x-m.x)<b.reachX+14&&Math.abs(b.z-m.z)<b.reachZ+14
        this.boxes=nearSolids(items,extra,m,14)
        this.trees=indexSolids(cameraTrees(items)).filter(close)
        this.plan(to,look)
      }
      // The walker keeps accepting a deliberate drag. Release the profile
      // early, without snapping to a new bearing or losing the eye sweep.
      if(this.profile&&this.redirect===Infinity){
        const side=this.axes[2],tip=this.axes[1],dx=look.x-to.x,dz=look.z-to.z
        if(Math.abs(dx*side.x+dz*side.z)>.34||dx*tip.x+dz*tip.z<0)this.redirect=progress
      }
      this.sample(progress,to,look)
      // DoorExit.progress is normalised over 1.56 s. Advance only once
      // per simulation tick even if the scene renders more than once.
      const dt=Math.max(0,progress-Math.max(0,this.progress))*1.56
      const cap=Math.min(dt*20.22,this.progress<0?.22:Infinity)
      const minimum=1.91+.41*smooth((.975-progress)/.14)
      if(this.point.distanceToSquared(this.watch)<minimum**2){
        this.point.y=this.watch.y+Math.sqrt(minimum**2-(this.point.x-this.watch.x)**2-(this.point.z-this.watch.z)**2)
      }
      bound(this.watch,this.target,dt*8.1)
      bound(this.point,this.last,cap)
      // Let go of the planning margin near handoff. The physical lens,
      // the 18 cm eye guard and the eye-to-focus ray remain protected.
      const margin=planningMargin(progress)
      if(!this.clear(this.last,this.point,this.watch,this.radius+margin)){
        this.adjust(to,cap,margin)
      }
      this.last.copy(this.point);this.target.copy(this.watch);this.progress=progress
    }
    camera.position.copy(this.last);focus.copy(this.target)
    camera.lookAt(focus);camera.updateMatrixWorld()
  }
}
