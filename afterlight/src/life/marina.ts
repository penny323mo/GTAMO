import {Group,type PerspectiveCamera,Vector3} from 'three'
import {createLaunch} from '../actors/launch.ts'
import {Boat,hull} from '../sim/boat.ts'
import {wrap} from '../sim/walk.ts'
import {clamp} from '../world/types.ts'
import type {Floor} from '../sim/swim.ts'
import type {WaterMarks} from '../render/water-marks.ts'

type Sea={floor(x:number,z:number):Floor;clear(x:number,y:number,z:number):boolean
  hull(at:{x:number;y:number;z:number},dx:number,dz:number,yaw:number):{x:number;z:number}}
type Berth=readonly [x:number,z:number,yaw:number,level:number]
type Ride={boat:Boat;model:ReturnType<typeof createLaunch>}
const near=260,seen=520,reach=3.5

/** Launches tied up along the real shore, free to take. */
export class Marina extends Group{
  readonly rides:Ride[]
  /** The one somebody is steering. */
  helm?:Ride
  private sea:Sea
  private marks:WaterMarks
  private foam=0
  private back=0
  private readonly eye=new Vector3()
  private readonly aim=new Vector3()
  constructor(berths:readonly Berth[],sea:Sea,marks:WaterMarks){
    super();this.name='Launches';this.sea=sea;this.marks=marks
    this.rides=berths.map(([x,z,yaw,level],i)=>{const boat=new Boat(x,z,yaw,level),model=createLaunch(i);this.add(model.root);return {boat,model}})
    this.show(0,0)
  }
  /** The launch within a stride or an arm's reach. */
  beside(p:{x:number;y:number;z:number}){
    let best:Ride|undefined,gap=reach
    for(const r of this.rides){
      const b=r.boat,dx=p.x-b.x,dz=p.z-b.z,s=Math.sin(b.yaw),c=Math.cos(b.yaw)
      const d=Math.hypot(Math.max(0,Math.abs(dx*c-dz*s)-hull.beam/2),Math.max(0,Math.abs(dx*s+dz*c)-hull.length/2))
      if(d<gap&&Math.abs(p.y-b.level)<3){gap=d;best=r}
    }
    return best
  }
  board(r:Ride){this.helm=r;r.boat.manned=true;this.back=0;this.eye.set(NaN,0,0)}
  /** Ashore if there is ground beside the boat, over the side if not. */
  leave():{x:number;y:number;z:number;wet:boolean}{
    const r=this.helm!,b=r.boat
    b.manned=false;b.throttle=0;this.helm=undefined
    for(const off of [1.3,1.8,2.4,3.1])for(const on of [-.1,1.2,-1.5,2.6])for(const side of [1,-1]){
      const p=b.on(side*(hull.beam/2+off),on),g=this.sea.floor(p.x,p.z)
      if(g.kind!=='sea'&&g.y-b.level<2.4&&this.sea.clear(p.x,g.y+.03,p.z))return {...p,y:g.y,wet:false}
    }
    for(const side of [1,-1]){const p=b.on(side*(hull.beam/2+.7),-.4);if(this.sea.floor(p.x,p.z).kind==='sea')return {...p,y:b.level-.6,wet:true}}
    return {...b.on(0,-hull.length/2-.9),y:b.level-.6,wet:true}
  }
  step(dt:number,x:number,z:number,throttle=0,turn=0){
    for(const r of this.rides){
      const b=r.boat
      const here=this.sea.floor(b.x,b.z);if(here.kind==='sea')b.level+=(here.y-b.level)*(r===this.helm?1-Math.exp(-4*dt):1)
      if(r!==this.helm&&Math.abs(b.x-x)+Math.abs(b.z-z)>near)continue
      b.step(r===this.helm?{throttle,turn}:{throttle:0,turn:0},{wet:(x,z)=>this.sea.floor(x,z).kind==='sea',slide:(at,dx,dz,yaw)=>this.apart(r,at,dx,dz)?this.sea.hull(at,dx,dz,yaw):{x:0,z:0}},dt)
      const v=Math.abs(b.u)
      if(v>1.2&&(this.foam-=dt*(.6+v*.16))<0){
        this.foam=.16
        const s=b.on(0,-hull.length/2-.2),k=Math.min(1,v/11)
        this.marks.ring(s.x,b.level,s.z,.5+.5*k,1.4+2.3*k,1.5+1.1*k,.34+.5*k,b.yaw,1.5)
        if(v>6)for(const side of [1,-1]){const p=b.on(side*.8,1.1);this.marks.throw(p.x,b.level,p.z,v>10?3:1,1.1+.1*v,.022,Math.cos(b.yaw)*side*1.9,-Math.sin(b.yaw)*side*1.9)}
      }
      if(b.bump>1.5){const p=b.on(0,hull.length/2);this.marks.splash(p.x,b.level,p.z,Math.min(9,b.bump))}
    }
  }
  /** Two hulls never share the same water. */
  private apart(r:Ride,at:{x:number;z:number},dx:number,dz:number){
    return !this.rides.some(o=>{
      if(o===r)return false
      const now=Math.hypot(o.boat.x-at.x,o.boat.z-at.z),then=Math.hypot(o.boat.x-at.x-dx,o.boat.z-at.z-dz)
      return then<3.1&&then<now
    })
  }
  show(x:number,z:number){
    for(const {boat:b,model} of this.rides){
      const on=Math.hypot(b.x-x,b.z-z)<seen
      model.root.visible=on
      if(!on)continue
      model.root.position.set(b.x,b.y,b.z);model.root.rotation.set(b.pitch,b.yaw,b.roll,'YXZ')
    }
  }
  /** Behind and above the boat, looking over its bow; further off at speed. */
  camera(camera:PerspectiveCamera,focus:Vector3,look:{yaw:number;pitch:number},dt:number){
    const b=this.helm!.boat,fast=clamp(Math.abs(b.u)/16,0,1)
    this.back+=(6.6+2.2*fast-this.back)*(Number.isFinite(this.eye.x)?1-Math.exp(-3*dt):1)
    const tilt=clamp(look.pitch+.16,.06,1.1),s=Math.sin(look.yaw),c=Math.cos(look.yaw),far=this.back*Math.cos(tilt)
    focus.set(b.x+s*1.2,b.level+1.35+b.heave*.5,b.z+c*1.2)
    this.aim.set(focus.x-s*(far+1.2),Math.max(b.level+.7,focus.y+this.back*Math.sin(tilt)),focus.z-c*(far+1.2))
    if(!Number.isFinite(this.eye.x))this.eye.copy(this.aim)
    // The place follows at once, the height a little later, so the deck heaves and the horizon does not.
    this.eye.x=this.aim.x;this.eye.z=this.aim.z;this.eye.y+=(this.aim.y-this.eye.y)*(1-Math.exp(-6*dt))
    camera.position.copy(this.eye);camera.lookAt(focus);camera.updateMatrixWorld()
  }
  /** The view swings round behind the bow unless somebody is looking about. */
  static settle(yaw:number,to:number,dt:number){const d=wrap(to-yaw);return yaw+d*(1-Math.exp(-1.9*dt))}
  dispose(){for(const r of this.rides)r.model.dispose();this.removeFromParent()}
}
