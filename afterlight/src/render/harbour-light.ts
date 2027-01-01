/** Original coastal daylight study. World +X follows Rua de Roma to the ENE.
 * Art direction for the simulation, not a reconstruction of any observed day.
 */
import {Color,DataTexture,LinearFilter,LinearMipmapLinearFilter,RepeatWrapping,SphereGeometry,Float32BufferAttribute,Vector3,type DirectionalLight} from 'three'
import {clamp} from '../world/types.ts'

const smooth=(x:number)=>x*x*(3-2*x)
const tau=2*Math.PI
const ink=(x:number,y:number)=>{
  let s=Math.imul(x,0x1f1f1f1f)^Math.imul(y,0x9e3779b9)
  s=Math.imul(s^(s>>>16),0x7feb352d)
  return ((s^(s>>>15))>>>0)/4294967296
}
function vapour(x:number,y:number){
  const i=Math.floor(x),j=Math.floor(y),u=smooth(x-i),v=smooth(y-j)
  return (ink(i,j)*(1-u)+ink(i+1,j)*u)*(1-v)+(ink(i,j+1)*(1-u)+ink(i+1,j+1)*u)*v
}
/** World-space wind shear, projected onto two cloud decks with a shared horizon.
 * Both sides of the longitude seam sample the same coordinates. */
function banks(x:number,h:number,z:number){
  if(h<=.016)return 0
  const f=1/(h+.14),u=(x-.26*z)*f,v=(z+.26*x)*f
  let density=0,a=.55
  for(let i=0,w=1.17;i<5;i++,a*=.497,w*=2.09){
    density+=a*vapour(22.1+u*w*.72,13.3+v*w*1.16)
  }
  return smooth(clamp((density-.469)*4.87,0,1))*smooth(clamp((h-.016)*10,0,1))
}

/** Equirectangular alpha with a duplicated meridian. Store cloud edges in a
 * filtered texture, not the triangles of the sky sphere. Elevation starts at zero. */
function highCloud(){
  const w=1024,h=256,data=new Uint8Array(w*h*4)
  for(let j=0;j<h;j++){
    const theta=Math.PI/2*j/(h-1),rise=Math.sin(theta),r=Math.cos(theta)
    for(let i=0;i<w;i++){
      const phi=(i===w-1?0:i)*tau/(w-1)
      const x=-r*Math.cos(phi),z=r*Math.sin(phi)
      const f=1/(rise+.089),a=x*f,b=z*f
      const drift=.76*vapour(2.41*a,2.67*b)+.14*vapour(10.37*a,11.2*b)
      const base=banks(x+.23*(drift-.5),rise,z+.135*(drift-.6))
      const weave=.57*vapour(15.8*a+3*drift,20.7*b)+.29*vapour(41.3*a,37.7*b)+.14*vapour(89.4*a,92.7*b)
      const density=smooth(clamp(base*(.84+.46*weave)+.61*(weave-.54)*Math.sqrt(base),0,1))
      const k=(j*w+i)*4,light=clamp(1-.34*density+.18*weave+.074*drift,0,1)
      data[k]=Math.round(253*light)
      data[k+1]=Math.round(255*light)
      data[k+2]=Math.round(255*clamp(light+.075*density,0,1))
      data[k+3]=Math.round(245*density)
    }
  }
  const map=new DataTexture(data,w,h)
  map.name='珠江口 · 積雲'
  map.wrapS=RepeatWrapping
  map.minFilter=LinearMipmapLinearFilter;map.magFilter=LinearFilter
  map.generateMipmaps=true;map.needsUpdate=true
  return map
}

const topDay=new Color(0x286aa9),lowDay=new Color(0xd2e5ef)
const topHaze=new Color(0x7fa6c6),lowHaze=new Color(0xe9e8e0)
const topDusk=new Color(0x354c82),lowDusk=new Color(0xffb68d)
const topNight=new Color(0x07132e),lowNight=new Color(0x404965)
const topRain=new Color(0x526b82),lowRain=new Color(0xb6c5cf)
const silver=new Color(0xfffbf5),lilac=new Color(0x404764),rose=new Color(0xffd5b6)
const glint=new Color(0xffdeb8),tint=new Color(0xffeccd),moon=new Color(0xa1bfff)
const gold=new Color(0xffbf85),damp=new Color(0xd3e2f5)
const up=new Vector3(0,1,0),right=new Vector3(),vertical=new Vector3()

export class HarbourLight {
  readonly geometry=new SphereGeometry(470,176,70)
  readonly direction=new Vector3()
  readonly horizon=new Color()
  readonly zenith=new Color()
  readonly sun=new Color()
  readonly layer=new Color()
  readonly clouds=highCloud()
  private readonly sky=new Color()
  private stamp=-1
  /** 1 for the milky sky of a humid afternoon over the estuary. */
  haze=0
  constructor(){
    this.geometry.setAttribute('color',new Float32BufferAttribute(new Float32Array(this.geometry.attributes.position.count*3),3))
  }
  paint(hour:number,night:number,rain:number){
    // Stepped at a fraction of the sun's angular diameter. Never upload a dome per frame.
    const time=Math.round(hour*240),stamp=time*256+Math.round(rain*255)
    if(stamp===this.stamp)return
    this.stamp=stamp
    const arc=(time/240-6)*tau/24,alt=Math.sin(arc)
    const dusk=smooth(clamp(1-Math.abs(alt)/.39,0,1))
    const {direction:d,horizon:low,zenith:high,layer,sky}=this
    d.set(Math.cos(arc),Math.max(.131,.06+.998*alt),.114+.082*alt).normalize()
    low.copy(lowDay).lerp(lowHaze,this.haze).lerp(lowDusk,dusk).lerp(lowNight,night).lerp(lowRain,rain*(1-night)).multiplyScalar(1-.21*rain)
    high.copy(topDay).lerp(topHaze,this.haze).lerp(topDusk,dusk).lerp(topNight,night).lerp(topRain,rain*(1-night)).multiplyScalar(1-.28*rain)
    this.sun.copy(tint).lerp(gold,clamp((.76-alt)*1.35,0,1)).lerp(damp,rain).lerp(moon,night)
    layer.copy(silver).lerp(rose,dusk).lerp(lilac,night).multiplyScalar(1-.45*rain)
    const {position:p,color:c}=this.geometry.attributes
    for(let i=0;i<p.count;i++){
      const y=p.getY(i)/470,h=clamp(y,0,1)
      const facing=Math.max(0,p.getX(i)/470*d.x+y*d.y+p.getZ(i)/470*d.z)
      sky.copy(low).lerp(high,1-(1-h)**3.5)
      const glare=(.19*facing**5+.46*facing**38+1.65*facing**1050)*(1-.96*rain)*(1-night)
      c.setXYZ(i,sky.r+glint.r*glare,sky.g+glint.g*glare,sky.b+glint.b*glare)
    }
    c.needsUpdate=true
  }
  /** Snap in the two light-space axes, not the moving camera axes. */
  aim(key:DirectionalLight,at:Vector3,stride=0){
    const d=this.direction,c=key.shadow.camera,texel=(c.right-c.left)/key.shadow.mapSize.x
    // A longer stride, always whole texels, keeps the map still while the player walks.
    const cell=texel*Math.max(1,Math.round(stride/texel))
    right.crossVectors(up,d).normalize()
    vertical.crossVectors(d,right)
    const snap=(axis:Vector3)=>Math.round(at.dot(axis)/cell)*cell
    key.target.position.copy(right).multiplyScalar(snap(right)).addScaledVector(vertical,snap(vertical)).addScaledVector(d,snap(d))
    key.position.copy(key.target.position).addScaledVector(d,106)
    key.shadow.normalBias=standOff(d.y,texel*key.shadow.radius,-key.shadow.bias*((c as {far?:number}).far??236))
  }
}

/** How far off a surface to ask for its shadow. The blur reaches over a patch
 * of ground that, under a low sun, is a long way deeper at one edge than at the
 * other: too small a step and the pavement shades itself in stripes. */
export const standOff=(height:number,blur:number,given:number)=>{
  const h=clamp(height,.08,1)
  return clamp(blur*Math.sqrt(1-h*h)-given*h+.008,.026,.085)
}

/** Original city reflection panorama. Rough plaster sees a broad cool fill.
 * On curved clearcoat the dark bays break into thin sunlit strips. */
export function reflections(ctx:CanvasRenderingContext2D,n:number){
  const sky=ctx.createLinearGradient(0,0,0,n)
  for(const [at,col] of [[0,'#5882bc'],[.31,'#91c7ec'],[.465,'#f2faff'],[.51,'#c4cad4'],[.55,'#666d7d'],[.75,'#393c47'],[1,'#191d26']] as const)sky.addColorStop(at,col)
  ctx.fillStyle=sky;ctx.fillRect(0,0,n,n)
  let next=0
  for(let i=0;next<n;i++){
    const w=9+Math.floor(ink(8,i)*39),h=13+Math.floor(ink(34,i)*86),y=Math.round(n*.535)-h
    ctx.fillStyle=i%3?'#243046':'#455269'
    ctx.fillRect(next,y,w,h)
    ctx.fillStyle=i%3===1?'#f7eee2':'#cfeaff'
    ctx.fillRect(next,y,1+Math.floor(w*.12),h)
    ctx.fillRect(next,y,w,2)
    ctx.fillStyle=i%4?'#768ea5':'#bea995'
    for(let k=4;k<h-2;k+=7)ctx.fillRect(next+4,y+k,w-5,2)
    next+=w+1+Math.floor(ink(7,i)*14)
  }
}
