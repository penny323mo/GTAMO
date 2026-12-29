import type {BufferGeometry,Mesh} from 'three'
import type {CrushPulse} from '../sim/sprung-mass.ts'
import {clamp} from '../world/types.ts'

const ramp=(v:number)=>{const u=clamp(v,0,1);return u*u*(3-2*u)}

// In local metres. Anchor the screen, arch, sill and number-plate mount.
// Fold the lid at the first crossmember, with a smaller ridge behind it.
// Paint, shut lines and lamps use the same displacement at a given point.
function fold(source:BufferGeometry,copy:BufferGeometry,ends:Float64Array,stroke:number){
  const p=source.attributes.position,q=copy.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),d=Math.abs(z)
    if(d<1.65)continue
    if(y<.27||y>1.07){
      if(stroke&&z>0)q.setZ(i,z-stroke*clamp((z-1.665)/.62,0,1))
      continue
    }
    const face=z>0?0:2,side=ramp(.5+x*.86)
    const weight=(ends[face]*(1-side)+ends[face+1]*side)*ramp((d-1.65)/.23)
    const wing=ramp((Math.abs(x)-.26)/.32),bonnet=ramp((y-.695)/.114)
    const shield=ramp((1.07-y)/.075)*ramp((y-.27)/.16)
    const area=weight*shield*(wing+(1-wing)*bonnet)
    const crease=Math.exp(-(((d-1.955)/.139)**2))
    const ridge=Math.exp(-(((d-1.785)/.079)**2))
    const crumpled=z-Math.sign(z)*area*.089*ramp((d-1.74)/.41)
    // In material coordinates the sill and both A-pillars remain rigid.
    // The entire front fascia and plate support share the rail displacement.
    q.setXYZ(i,x,y+area*bonnet*(.052*ridge-.113*crease),
      crumpled-stroke*clamp((crumpled-1.665)/.62,0,1))
  }
  q.needsUpdate=true
  copy.computeVertexNormals()
}

type Skin={mesh:Mesh;source:BufferGeometry;copy:BufferGeometry}

/** Active-saloon metalwork. No parked template, prepared door or shared
 * arrival buffer is writable. The durable game state stays scalar. */
export class ImpactPanels {
  private readonly panels:Mesh[]
  private readonly shells:Skin[]=[]
  private readonly start=new Float64Array(4)
  private readonly target=new Float64Array(4)
  private readonly end=new Float64Array(4)
  private hit?:CrushPulse
  private last=-1
  private stroke=0
  readonly prior:number
  constructor(panels:Mesh[],prior:number){
    this.panels=panels.filter(m=>m.name.endsWith('.coat')||m.name.endsWith('.trim'))
    this.prior=prior
  }
  strike(hit:CrushPulse,increment:number){
    if(hit===this.hit||increment<=0)return
    this.start.set(this.target)
    this.hit=hit;this.last=-1
    const face=hit.along<0?0:2,bias=clamp(-hit.side*3.4,-1,1)
    // Opposite ends and previous folds stay where they were. Localise
    // a corner impact without redirecting an arbitrary parking scrape.
    for(let i=0;i<2;i++){
      const share=1-.91*Math.max(0,i?-bias:bias)
      this.target[face+i]=Math.min(1,this.start[face+i]+increment*share)
    }
  }
  update(stroke=this.stroke){
    const hit=this.hit
    if(!hit&&!stroke)return
    if(!this.shells.length){
      for(const mesh of this.panels){
        const source=mesh.geometry,copy=source.clone()
        mesh.geometry=copy
        this.shells.push({mesh,source,copy})
      }
      this.last=-1
    }
    if(this.last===(hit?.progress??0)&&this.stroke===stroke)return
    this.stroke=stroke;this.last=hit?.progress??0
    for(let i=0;i<4;i++)this.end[i]=this.start[i]+(this.target[i]-this.start[i])*this.last
    for(const {source,copy} of this.shells)fold(source,copy,this.end,stroke)
  }
  // A hinge supplies its own clipped shell. Restore the lender before
  // changing door state, then re-apply the current stroke to the new cut.
  detach(){
    for(const {mesh,source,copy} of this.shells){mesh.geometry=source;copy.dispose()}
    this.shells.length=0
  }
}
