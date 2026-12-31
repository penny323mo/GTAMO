import {BufferAttribute,BufferGeometry,DynamicDrawUsage,Mesh,MeshBasicMaterial} from 'three'
import type {Motor} from '../sim/motor.ts'
import {clamp} from '../world/types.ts'

const MOST=420,STEP=.5,HALF=.1
type Mark={x:number;y:number;z:number;open:boolean}

/** How hard the tyres are being dragged across the road, 0 to 1. A slide
 * leaves rubber from its angle, a hard stop from its deceleration. */
export function rubbing(m:Pick<Motor,'speed'|'ride'|'kind'>){
  const b=m.ride
  if(!b||m.kind!=='car'||m.speed<4)return 0
  const slip=Math.abs(Math.atan2(b.v,b.u)),angle=clamp((slip-.1)/.24,0,1),stop=clamp((-b.ax-8.4)/2,0,1)*clamp((m.speed-5)/5,0,1)
  return Math.max(angle,stop*.6)
}

/** Rubber left on the road by the player's own tyres, one ring of quads in
 * a single draw. New marks replace the oldest. */
export class SkidMarks{
  readonly mesh:Mesh
  private readonly place=new Float32Array(MOST*12)
  private readonly tint=new Float32Array(MOST*16)
  private readonly wheels:Mark[]=Array.from({length:4},()=>({x:0,y:0,z:0,open:false}))
  private next=0
  private used=0
  constructor(){
    const g=new BufferGeometry(),index=new Uint16Array(MOST*6)
    for(let i=0;i<MOST;i++)index.set([0,1,2,0,2,3].map(k=>k+i*4),i*6)
    g.setAttribute('position',new BufferAttribute(this.place,3).setUsage(DynamicDrawUsage))
    g.setAttribute('color',new BufferAttribute(this.tint,4).setUsage(DynamicDrawUsage))
    g.setIndex(new BufferAttribute(index,1));g.setDrawRange(0,0)
    this.mesh=new Mesh(g,new MeshBasicMaterial({color:0xffffff,vertexColors:true,transparent:true,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,side:2}))
    this.mesh.name='tyre marks';this.mesh.frustumCulled=false;this.mesh.visible=false;this.mesh.renderOrder=2
  }
  get count(){return this.used}
  lay(m:Motor|undefined,strength:number){
    const b=m?.ride
    if(!m||!b||strength<=.04){for(const w of this.wheels)w.open=false;return}
    const s=Math.sin(m.yaw),c=Math.cos(m.yaw),front=strength>.5&&b.ax<-8.4
    for(let i=0;i<4;i++){
      const w=this.wheels[i],z=i<2?b.front:b.rear,x=i%2?b.halfTrack:-b.halfTrack
      if(i<2&&!front){w.open=false;continue}
      const px=m.x+c*x+s*z,pz=m.z-s*x+c*z,py=m.y+.022,far=Math.hypot(px-w.x,pz-w.z)
      if(!w.open||far>4){w.x=px;w.y=py;w.z=pz;w.open=true;continue}
      if(far<STEP)continue
      const nx=(pz-w.z)/far*HALF,nz=-(px-w.x)/far*HALF,at=this.next
      this.place.set([w.x-nx,w.y,w.z-nz, w.x+nx,w.y,w.z+nz, px+nx,py,pz+nz, px-nx,py,pz-nz],at*12)
      for(let k=0;k<4;k++)this.tint.set([.025,.025,.028,.18+.42*strength],at*16+k*4)
      const {position,color}=this.mesh.geometry.attributes as Record<string,BufferAttribute>
      position.addUpdateRange(at*12,12);color.addUpdateRange(at*16,16);position.needsUpdate=color.needsUpdate=true
      this.next=(at+1)%MOST;this.used=Math.min(MOST,this.used+1)
      this.mesh.geometry.setDrawRange(0,this.used*6);this.mesh.visible=true
      w.x=px;w.y=py;w.z=pz
    }
  }
  clear(){this.next=this.used=0;this.mesh.visible=false;this.mesh.geometry.setDrawRange(0,0);for(const w of this.wheels)w.open=false}
  dispose(){this.mesh.removeFromParent();this.mesh.geometry.dispose();(this.mesh.material as MeshBasicMaterial).dispose()}
}
