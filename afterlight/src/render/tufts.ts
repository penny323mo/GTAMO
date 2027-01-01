/** Blades of grass near the viewer. Further off the lawn's own picture is enough. */
import {BufferGeometry,Color,Float32BufferAttribute,InstancedMesh,MeshStandardMaterial} from 'three'

export const tufts={reach:11,cell:.235,most:6800}
type Free=(x:number,z:number)=>boolean
/** A fixed scatter: the same place always grows the same tuft. */
const hash=(i:number,j:number,k:number)=>{let h=Math.imul(i,374761393)^Math.imul(j,668265263)^Math.imul(k,1442695041);h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296}
function tuft(){
  const at:number[]=[],ink:number[]=[]
  for(let b=0;b<5;b++){
    const a=b*2.4+.3,h=.034+.011*((b*7)%4),x=Math.cos(a)*.05*(b%3),z=Math.sin(a)*.05*(b%3),u=-Math.sin(a+b)*.011,v=Math.cos(a+b)*.011
    const p=[x-u,-.012,z-v],q=[x+u,-.012,z+v],e=[x+Math.cos(a)*h*.55,h,z+Math.sin(a)*h*.55],root=[.1,.135,.04],tip=[.225,.275,.085]
    // Both faces are drawn as fronts: a flipped back face would be lit from below, black.
    at.push(...p,...q,...e,...q,...p,...e);ink.push(...root,...root,...tip,...root,...root,...tip)
  }
  const g=new BufferGeometry(),n=at.length/3
  g.setAttribute('position',new Float32BufferAttribute(at,3));g.setAttribute('color',new Float32BufferAttribute(ink,3))
  g.setAttribute('normal',new Float32BufferAttribute(Array.from({length:n},()=>[0,1,0]).flat(),3))
  return g
}
export class Tufts extends InstancedMesh<BufferGeometry,MeshStandardMaterial>{
  private readonly known=new Map<number,boolean>()
  private readonly grows:Free
  private lastX=Infinity
  private lastZ=Infinity
  private seenX=Infinity
  private seenZ=Infinity
  private readonly lie?:(x:number,z:number)=>number
  constructor(grows:Free,lie?:(x:number,z:number)=>number){
    super(tuft(),new MeshStandardMaterial({vertexColors:true,roughness:1}),tufts.most)
    this.grows=grows;this.lie=lie;this.name='lawn blades';this.receiveShadow=true;this.frustumCulled=false;this.count=0;this.visible=false
    this.setColorAt(0,ink)
  }
  look(x:number,z:number){
    // From a fast car no blade can be told from the next: lay the ring less often.
    const pace=Math.hypot(x-this.seenX,z-this.seenZ);this.seenX=x;this.seenZ=z
    if(Math.hypot(x-this.lastX,z-this.lastZ)<Math.max(.8,Math.min(2.2,pace*5)))return
    this.lastX=x;this.lastZ=z
    const {reach,cell,most}=tufts,ci=Math.round(x/cell),cj=Math.round(z/cell),n=Math.ceil(reach/cell)
    if(this.known.size>40000)this.known.clear()
    let count=0;const m=this.instanceMatrix.array,tint=this.instanceColor!.array
    for(let j=-n;j<=n&&count<most;j++)for(let i=-n;i<=n&&count<most;i++){
      const a=ci+i,b=cj+j,px=(a+hash(a,b,1)-.5)*cell,pz=(b+hash(a,b,2)-.5)*cell,d=Math.hypot(px-x,pz-z)/reach
      if(d>=1)continue
      const key=(a+32768)*65536+b+32768;let good=this.known.get(key)
      if(good===undefined)this.known.set(key,good=hash(a,b,3)<.86&&this.grows(px,pz))
      if(!good)continue
      const s=(.7+hash(a,b,4)*.75),h=s*Math.min(1,(1-d)*2.6),turn=hash(a,b,5)*6.283,c=Math.cos(turn)*s,q=Math.sin(turn)*s,k=.78+hash(a,b,6)*.42
      const o=count*16,e=count++*3
      m[o]=c;m[o+1]=0;m[o+2]=-q;m[o+3]=0;m[o+4]=0;m[o+5]=h;m[o+6]=0;m[o+7]=0;m[o+8]=q;m[o+9]=0;m[o+10]=c;m[o+11]=0;m[o+12]=px;m[o+13]=this.lie?.(px,pz)??0;m[o+14]=pz;m[o+15]=1
      tint[e]=k*(.92+hash(a,b,7)*.3);tint[e+1]=k;tint[e+2]=k*.9
    }
    this.count=count;this.visible=count>0
    for(const t of [this.instanceMatrix,this.instanceColor!]){t.clearUpdateRanges();t.addUpdateRange(0,count*t.itemSize);t.needsUpdate=true}
  }
}
const ink=new Color(1,1,1)
