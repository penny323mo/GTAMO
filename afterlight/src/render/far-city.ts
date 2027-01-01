import {BufferAttribute,BufferGeometry,Group,Mesh,type Material,type MeshStandardMaterial} from 'three'
import type {District} from '../world/types.ts'
import {farLayers,farSize,type FarMesh,type FarTile} from '../world/far-tile.ts'
import {KindSheets} from '../city/facade-kinds.ts'
import {servicePaints} from '../city/service-walls.ts'

type Part={mesh:Mesh<BufferGeometry,Material>;spans:FarMesh['spans'];source:Uint32Array}
type Tile={i:number;j:number;parts:Part[];cut:boolean}
/** How far the town can be seen through the haze, and where a square is given back. */
const reach=1000,drop=1450
const square=(x:number,z:number,i:number,j:number)=>Math.hypot(Math.max(0,i*farSize-x,x-(i+1)*farSize),Math.max(0,j*farSize-z,z-(j+1)*farSize))
/** Which squares are missing, the ones the car is heading for first. */
export function missing(x:number,z:number,vx:number,vz:number,has:(key:string)=>boolean,within=reach){
  const ax=x+vx*7,az=z+vz*7,out:{i:number;j:number;rank:number}[]=[],n=Math.ceil(within/farSize)+1,ci=Math.floor(x/farSize),cj=Math.floor(z/farSize)
  for(let i=ci-n;i<=ci+n;i++)for(let j=cj-n;j<=cj+n;j++){
    if(Math.min(square(x,z,i,j),square(ax,az,i,j))>within||has(i+','+j))continue
    out.push({i,j,rank:square(ax,az,i,j)+.4*square(x,z,i,j)})
  }
  return out.sort((a,b)=>a.rank-b.rank)
}
/** The rest of the town beyond the streets that are built in full. */
export class FarCity extends Group{
  private tiles=new Map<string,Tile|null>()
  private near=new Set<number>()
  private waiting=0
  private readonly ask:(i:number,j:number)=>void
  private readonly finish:Record<typeof farLayers[number],Material>
  constructor(ask:(i:number,j:number)=>void,sheets:Material,shell:Material){
    super();this.name='Town beyond the streets';this.ask=ask
    const one=(k:KindSheets)=>{k.panel({x:0,z:0,c:1,s:0,width:1,top:1,seed:0},0,1,1,0,0);const m=k.mesh();m?.geometry.dispose();return m?.material as Material|undefined}
    this.finish={sheets,shell,painted:one(new KindSheets())??sheets,plain:one(new KindSheets(servicePaints,'Side and back walls'))??sheets}
  }
  /** Every picture: asks for one square at a time and gives back what lies far behind. */
  update(x:number,z:number,vx=0,vz=0){
    if(this.waiting>1)return
    const next=missing(x,z,vx,vz,k=>this.tiles.has(k))[0]
    if(!next)return
    this.tiles.set(next.i+','+next.j,null);this.waiting++;this.ask(next.i,next.j)
    for(const [k,t] of this.tiles)if(t&&square(x,z,t.i,t.j)>drop){this.release(t);this.tiles.delete(k)}
  }
  receive(d:FarTile){
    this.waiting=Math.max(0,this.waiting-1)
    if(!this.tiles.has(d.key))return
    const [i,j]=d.key.split(',').map(Number) as [number,number],t:Tile={i,j,parts:[],cut:false}
    for(const m of d.meshes){
      const material=this.finish[m.layer]
      const g=new BufferGeometry()
      g.setAttribute('position',new BufferAttribute(m.position,3));g.setAttribute('normal',new BufferAttribute(m.normal,3))
      g.setAttribute('color',new BufferAttribute(m.color,3));if(m.uv.length)g.setAttribute('uv',new BufferAttribute(m.uv,2))
      g.setIndex(new BufferAttribute(m.index.slice(),1));g.computeBoundingSphere()
      const mesh=new Mesh(g,material);mesh.name='far '+m.layer;mesh.matrixAutoUpdate=false
      t.parts.push({mesh,spans:m.spans,source:m.index});this.add(mesh)
    }
    this.tiles.set(d.key,t);this.trim(t)
  }
  /** Streets now built in full: take their plain copies away. */
  replace(d:District){
    this.near=new Set([...d.buildings.map(b=>b.id),...d.roads.map(r=>-r.id)])
    for(const t of this.tiles.values())if(t)this.trim(t)
  }
  private trim(t:Tile){
    const cut=t.parts.some(p=>p.spans.some(s=>this.near.has(s[0])))
    if(!cut&&!t.cut)return
    t.cut=cut
    for(const {mesh,spans,source} of t.parts){
      const index=mesh.geometry.index!;let n=0
      for(const [id,a,b] of spans)if(!this.near.has(id)){(index.array as Uint32Array).set(source.subarray(a,b),n);n+=b-a}
      mesh.geometry.setDrawRange(0,n);index.clearUpdateRanges();if(n)index.addUpdateRange(0,n);index.needsUpdate=true;mesh.visible=n>0
    }
  }
  private release(t:Tile){for(const {mesh} of t.parts){mesh.removeFromParent();mesh.geometry.dispose()}}
  /** Squares drawn now, and how many are still on their way. */
  get state(){return {tiles:[...this.tiles.values()].filter(Boolean).length,waiting:this.waiting}}
  weather(night:number){for(const k of ['painted','plain'] as const)(this.finish[k] as MeshStandardMaterial).emissiveIntensity=.02+1.05*night}
  dispose(){this.finish.painted.dispose();this.finish.plain.dispose();for(const t of this.tiles.values())if(t)this.release(t);this.tiles.clear();this.removeFromParent()}
}
