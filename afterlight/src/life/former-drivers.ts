import type {Group} from 'three'
import type {Vec3} from '../sim/physics.ts'
import type {EncounterPose} from './encounters.ts'
import type {DriverEscape} from './driver-escape.ts'

type ViewState={age:number;onCamera:boolean;unseen:number;last:number;high:boolean;action:string}
const distance=(a:Vec3,b:Vec3)=>Math.hypot(a.x-b.x,a.z-b.z)

/** A seat handoff transfers an existing skeleton exactly once. World presence
 * is independent of the last camera. Retire only after a sustained absence
 * from the frame, never by swapping a visible character for a new arrival. */
export class FormerDrivers{
  readonly limit=10
  private readonly list:DriverEscape[]=[]
  private readonly view=new Map<DriverEscape,ViewState>()
  private readonly root:Group
  private readonly protectedActor:(id:number)=>boolean
  constructor(root:Group,protectedActor:(id:number)=>boolean){
    this.root=root
    this.protectedActor=protectedActor
  }
  get people():readonly DriverEscape[]{return this.list}
  blocks(x:number,y:number,z:number,from?:Vec3){
    // Distance to the swept segment, including stalls that span a whole
    // approach leg. The two stationary door probes use the same radius.
    const dx=from?x-from.x:0,dz=from?z-from.z:0,d2=dx*dx+dz*dz
    for(const e of this.list){
      if(Math.abs(y-e.y)>=1.6)continue
      const u=x-e.x,v=z-e.z
      const t=d2?Math.max(0,Math.min(1,(u*dx+v*dz)/d2)):0
      if((u-dx*t)**2+(v-dz*t)**2<.69**2)return true
    }
    return false
  }
  private candidate(p:Vec3){
    // The list is ordered by handoff, not camera iteration order.
    return this.list.find(e=>{
      const s=this.view.get(e)!
      return !s.onCamera&&s.age>=4&&s.unseen>=1.25&&e.speed===0&&distance(p,e)>7&&!this.protectedActor(e.id)
    })
  }
  canReserve(p:Vec3){return this.list.length<this.limit||!!this.candidate(p)}
  /** Under the wheels somebody has to be thrown now: whoever has been down
   * longest makes room, even in view, unless close by. */
  private spent(p:Vec3){
    return this.list.find(e=>this.view.get(e)!.age>=6&&distance(p,e)>16&&!this.protectedActor(e.id))
  }
  reserve(p:Vec3,urgent=false){
    if(this.list.length<this.limit)return true
    const e=this.candidate(p)??(urgent?this.spent(p):undefined)
    if(!e)return false
    this.remove(e)
    return true
  }
  add(e:DriverEscape){
    if(this.list.length>=this.limit||this.view.has(e))throw new Error('driver handoff without a free slot')
    this.list.push(e)
    this.view.set(e,{age:0,onCamera:true,unseen:0,last:-Infinity,high:true,action:''})
    Object.assign(e.person.root.userData,{role:'former-driver',actorId:e.id})
    this.root.add(e.person.root)
  }
  step(dt:number,p:Vec3){
    for(let i=this.list.length-1;i>=0;i--){
      const e=this.list[i],s=this.view.get(e)!
      s.age+=dt
      s.unseen=s.onCamera?0:s.unseen+dt
      if(s.unseen>=1.25&&distance(e,p)>110&&!this.protectedActor(e.id))this.remove(e)
    }
  }
  draw(e:DriverEscape,onCamera:boolean,d2:number,time:number,response?:EncounterPose){
    const s=this.view.get(e)!,root=e.person.root
    e.onCamera=s.onCamera=onCamera
    if(!onCamera){
      if(root.parent)root.removeFromParent()
      // An impact can coincide with a turn away. Sample its outgoing
      // guard on the detached rig once, before the fall replaces it.
      if(response?.action==='down'&&response.phase===0&&
        (s.action==='guard'||s.action==='strike'||s.action==='hit')){
        e.draw(time,response)
        s.action=response.action
      }
      s.last=-Infinity
      return false
    }
    s.unseen=0
    const high=!!response||!!e.thrown||d2<(s.high?17*17:13*13)
    if(s.high!==high){
      e.person.setLod(high?'high':'low')
      s.high=high;s.last=-Infinity
    }
    if(!root.parent)this.root.add(root)
    root.children[0].castShadow=d2<19*19
    const interval=high?0:d2<35*35?1/24:1/12
    const action=response?.action??(e.thrown?'down':e.action)
    if(time<s.last||time-s.last>=interval-.0001||action!==s.action||root.position.y!==e.y){
      e.draw(time,response)
      s.last=time;s.action=action
    }else e.follow()
    return high?'near':'far'
  }
  private remove(e:DriverEscape){
    this.view.delete(e)
    this.list.splice(this.list.indexOf(e),1)
    e.dispose()
  }
  dispose(){
    for(const e of this.list)e.dispose()
    this.list.length=0
    this.view.clear()
  }
}
