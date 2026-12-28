import type {Obstacle,Vec3} from '../sim/physics.ts'
import type {Road} from '../world/types.ts'
import type {Elevations} from '../world/street.ts'

type Span={x:number;z:number;dx:number;dz:number;length:number;half:number;y:number;slope:number}
type Deck={spans:Span[];x0:number;x1:number;z0:number;z1:number}
const overhead=new WeakMap<Obstacle,Deck>()

// Geometry is also reused by the distant skyline. Only the local model
// contributes piers, so that retired scenery cannot retain a stale ceiling.
export function trackDeck(pier:Obstacle|undefined,roads:readonly Road[],alt:Elevations){
  if(!pier)return
  const deck:Deck={spans:[],x0:Infinity,x1:-Infinity,z0:Infinity,z1:-Infinity}
  for(const r of roads){
    const half=r.width/2+.24
    for(let i=1;i<r.nodes.length;i++){
      const [x,z]=r.points[i-1],[a,b]=r.points[i],length=Math.hypot(a-x,b-z)
      const y=alt.get(r.nodes[i-1])!,top=alt.get(r.nodes[i])!
      if(length<.01||!Number.isFinite(y+top))continue
      deck.spans.push({x,z,dx:(a-x)/length,dz:(b-z)/length,length,half,y,slope:(top-y)/length})
      deck.x0=Math.min(deck.x0,x-half,a-half);deck.z0=Math.min(deck.z0,z-half,b-half)
      deck.x1=Math.max(deck.x1,x+half,a+half);deck.z1=Math.max(deck.z1,z+half,b+half)
    }
  }
  overhead.set(pier,deck)
}
export function cameraDeck(items:readonly Obstacle[]){
  for(const p of items){
    const deck=overhead.get(p)
    if(deck)return deck
  }
}

// Include the eye and the space between the rear bumper and the eye. A
// point test at the axle releases the camera while the boom is still under
// the slab. Samples are <= 1 m apart with >= 1.65 m of lateral allowance.
export function shelter(deck:Deck|undefined,v:Vec3,yaw:number,reach:number){
  if(!deck)return 0
  const side=1.65,blend=5,range=reach+side+blend
  if(v.x<deck.x0-range||v.x>deck.x1+range||v.z<deck.z0-range||v.z>deck.z1+range)return 0
  const n=Math.ceil(reach),dx=Math.sin(yaw)*reach/n,dz=Math.cos(yaw)*reach/n
  let gap=blend
  for(const r of deck.spans){
    const x=v.x-r.x,z=v.z-r.z
    const across=x*r.dz-z*r.dx,along=x*r.dx+z*r.dz
    if(Math.abs(across)>r.half+range||along< -range||along>r.length+range)continue
    const step=dx*r.dz-dz*r.dx,forward=dx*r.dx+dz*r.dz
    // Stay above the viaduct when travelling on its own graded road.
    if(Math.abs(across)<=r.half&&along>=-.25&&along<=r.length+.25&&
      Math.abs(v.y-r.y-r.slope*along)<.32)return 0
    for(let i=0;i<=n;i++){
      const a=along-i*forward,t=Math.max(0,Math.min(r.length,a))
      if(r.y+t*r.slope-v.y<1.6)continue
      const near=Math.hypot(Math.max(0,Math.abs(across-i*step)-r.half),a-t)
      gap=Math.min(gap,Math.max(0,near-side))
    }
  }
  const u=1-gap/blend
  return u*u*(3-2*u)
}
