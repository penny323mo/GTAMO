import type {PerspectiveCamera} from 'three'
import type {Vec3} from '../sim/physics.ts'

type Head=Readonly<{x:number;y:number;z:number}>
type Sight=(from:Vec3,to:Vec3)=>number
const eye=1.56,behind=1.02,beside=.52,rise=1.66
export type Shot={at:Vec3;look:Vec3}

/** Over the listener's shoulder on to the speaker. `side` is +1 or -1 and names
 * one side of the line between the two, whoever speaks: the camera never
 * crosses it, so each of them keeps looking the same way across the screen. */
export function overShoulder(speaker:Head,listener:Head,side:number,flip:boolean,near=0):Shot{
  const dx=speaker.x-listener.x,dz=speaker.z-listener.z,l=Math.hypot(dx,dz)||1,ux=dx/l,uz=dz/l
  // The left of listener → speaker is the right of speaker → listener.
  const s=side*(flip?-1:1),back=behind-near
  return {at:{x:listener.x-ux*back+uz*beside*s,y:listener.y+rise,z:listener.z-uz*back-ux*beside*s},
    look:{x:speaker.x+uz*.1*s,y:speaker.y+eye-.06,z:speaker.z-ux*.1*s}}
}
/** The film-like close view of two people talking. It lasts while the lines do. */
export class TalkCamera{
  active=false
  private side=0
  private turn=-1
  private drift=0
  /** False when there is no room for the shot: the ordinary view stays. */
  frame(camera:PerspectiveCamera,hero:Head,other:Head,heroSpeaks:boolean,turn:number,dt:number,sight:Sight){
    const far=Math.hypot(hero.x-other.x,hero.z-other.z)
    if(far<.7||far>4.5||Math.abs(hero.y-other.y)>.8)return this.end()
    const [speaker,listener]=heroSpeaks?[hero,other]:[other,hero]
    if(!this.side){
      // Both directions have to be open on the chosen side before the first cut.
      const open=(s:number)=>[[other,hero,false],[hero,other,true]].every(([a,b,f])=>{
        const shot=overShoulder(a as Head,b as Head,s,f as boolean),head={x:(b as Head).x,y:(b as Head).y+rise,z:(b as Head).z}
        const reach=(p:Vec3,q:Vec3)=>sight(p,q)>=Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)-.12
        return reach(head,shot.at)&&reach(shot.at,shot.look)
      })
      this.side=open(1)?1:open(-1)?-1:0
      if(!this.side)return this.end()
    }
    this.drift=turn===this.turn?this.drift+dt:0;this.turn=turn;this.active=true
    const {at,look}=overShoulder(speaker,listener,this.side,heroSpeaks,Math.min(.16,this.drift*.028))
    camera.position.set(at.x,at.y,at.z);camera.up.set(0,1,0);camera.lookAt(look.x,look.y,look.z)
    // Narrow, as a portrait lens; wider on a phone held upright.
    const fov=camera.aspect<.78?56:37
    if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
    camera.updateMatrixWorld()
    return true
  }
  end(){this.active=false;this.side=0;this.turn=-1;return false}
}
