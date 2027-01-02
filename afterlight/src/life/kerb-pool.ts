import type {Parked,ParkedPlacement} from '../roma/parked.ts'
import {separation} from '../sim/parking-impact.ts'
import type {Obstacle} from '../sim/physics.ts'
import type {Bay} from '../world/street-bays.ts'

/** Parked vehicles for the whole city out of one small fixed set: whatever stands
 * out of sight behind the player is stood in the bays of the streets ahead. */
const first=960000,count={scooter:96,car:26,van:10} as const
export const spareParking=():ParkedPlacement[]=>(['scooter','car','van'] as const).flatMap((kind,k)=>
  Array.from({length:count[kind]},(_,i)=>({kind,seed:first+k*1000+i,x:0,y:-400,z:0,yaw:0,reversed:false})))
type At={x:number;z:number}
type Spare={seed:number;kind:Bay['kind'];bay?:Bay;solid:Parked['colliders'][number]}
/** Further off than this no parked vehicle of its kind is drawn. */
export const seen={scooter:63,car:90,van:90} as const
const reach=150
export class KerbPool{
  private readonly spares:Spare[]
  private readonly parked:Parked
  private bays:readonly Bay[]=[]
  private x=Infinity;private z=Infinity
  /** Forget what the game knew about a vehicle that its driver left elsewhere. */
  onReturn?:(seed:number)=>void
  /** Whether a bay is free of walls, people and traffic. */
  clear?:(bay:Bay)=>boolean
  constructor(parked:Parked){
    this.parked=parked
    const from=parked.colliders.findIndex(c=>c.base===-400)
    this.spares=spareParking().map((p,i)=>({seed:p.seed,kind:p.kind,solid:parked.colliders[from+i]!}))
    for(const s of this.spares)parked.rehome(s.seed)
  }
  get standing(){return this.spares.filter(s=>s.bay).length}
  /** The bays of the streets now built, less those with something solid in them. */
  district(bays:readonly Bay[],solids:readonly Obstacle[]=[]){
    const own=new Set<unknown>(this.parked.colliders),cells=new Map<string,Obstacle[]>()
    for(const o of solids){
      if(own.has(o)||(o.base??0)>1.8||(o.height??32)<.2||!o.height&&o.height!==undefined)continue
      const r=Math.hypot(o.width,o.depth)/2
      for(let i=Math.floor((o.x-r)/16);i<=Math.floor((o.x+r)/16);i++)for(let j=Math.floor((o.z-r)/16);j<=Math.floor((o.z+r)/16);j++){const k=i+','+j,l=cells.get(k);if(l)l.push(o);else cells.set(k,[o])}
    }
    this.bays=bays.filter(b=>{
      if(!b.taken)return false
      const body={x:b.x,z:b.z,yaw:b.yaw,width:b.kind==='scooter'?.7:1.9,depth:b.kind==='scooter'?2:4.85},near=new Set<Obstacle>()
      for(const [u,v] of [[-3,-3],[3,-3],[-3,3],[3,3]] as const)for(const o of cells.get(Math.floor((b.x+u)/16)+','+Math.floor((b.z+v)/16))??[])near.add(o)
      return ![...near].some(o=>separation(body,o)<.06)
    })
    this.x=Infinity
  }
  /** Returns whether anything moved. `fresh`: nobody has seen this place yet. */
  update(eye:At,fresh=false){
    if(!fresh&&Math.hypot(eye.x-this.x,eye.z-this.z)<12)return false
    this.x=eye.x;this.z=eye.z
    const far=(p:At)=>Math.hypot(p.x-eye.x,p.z-eye.z),driven=this.parked.active?.target.seed,held=new Set<string>()
    let moved=false
    const idle:Record<Bay['kind'],Spare[]>={scooter:[],car:[],van:[]}
    for(const s of this.spares){
      if(s.seed===driven)continue
      if(s.bay){
        const d=far(s.solid)
        // Left somewhere by a driver, or still close by: it stays as it is.
        if(d<reach){held.add(s.bay.key);continue}
      }
      idle[s.kind].push(s)
    }
    const wanted=this.bays.filter(b=>!held.has(b.key)&&far(b)<reach-15&&(fresh||far(b)>seen[b.kind])).sort((a,b)=>far(a)-far(b))
    for(const b of wanted){
      const list=idle[b.kind];if(!list.length||this.clear&&!this.clear(b))continue
      // Those already put away first, then the one that is furthest off.
      list.sort((p,q)=>(p.bay?1:0)-(q.bay?1:0)||far(q.solid)-far(p.solid))
      const s=list.shift()!
      if(s.bay)this.onReturn?.(s.seed)
      if(this.parked.rehome(s.seed,b)){s.bay=b;moved=true}
    }
    return moved
  }
}
