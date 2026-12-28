import {DataTexture,Float32BufferAttribute,LinearFilter,LinearMipmapLinearFilter} from 'three'
import {Form,reach,tau,type V} from './furnish-form.ts'

const {abs,cos,sin,PI}=Math
// Two species share a cutout surface. The left half is a pinnate frond,
// the right half a broad blade torn along the veins. The last columns
// stay opaque for stems, flower stalks and bark in the same draw.
export function gardenMask(){
  const n=256,pixels=new Uint8Array(n*n*4)
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    const t=(j+.5)/n,u=(i+.5)/n,fan=u>.48
    const s=(u-(fan?.705:.232))/.207,w=abs(s)
    const edge=Math.sin(t*PI)**.42
    const shaft=w<.027+.057*(1-t)
    const phase=(t-(fan?.093:.128)*w**1.18)*(fan?16:37)+.15*sin(43*t+3*s)+.25*Math.sign(s)
    const k=Math.floor(phase),r=phase-k
    const slit=fan?w>.14+.46*sin(k*5.2)**2&&r<.24*w+.051:
      r>.89-.29*w&&w>.038
    const outline=fan?.18+.81*edge:.09+.875*edge
    const cut=w>outline-.067*sin(k*12.1)**2||slit||t<(fan?.26:.068)
    const a=(j*n+i)*4
    const value=shaft?238:Math.round((fan?186:174)+23*sin(8.3*k)+22*sin(r*PI)+14*(1-w))
    const solid=u>.94
    pixels[a]=solid?255:value
    pixels[a+1]=solid?255:Math.min(255,value+6)
    pixels[a+2]=solid?255:Math.max(0,value-7)
    pixels[a+3]=solid||shaft||!cut?255:0
  }
  const m=new DataTexture(pixels,n,n)
  m.magFilter=LinearFilter;m.minFilter=LinearMipmapLinearFilter
  m.generateMipmaps=true;m.anisotropy=4;m.needsUpdate=true
  return m
}

export class Planting extends Form{
  private folded:[number,number,number][]=[]
  blade(point:(t:number,side:number)=>V,fan:boolean,hex:number,shade:number){
    const centre=fan?.705:.232
    for(const side of [-1,1]){
      const pointAt=(t:number,s:number)=>{
        const id=this.vertex(point(t,s),hex,shade*(side===1?.94:1.08)*(.67+.43*t))
        this.folded.push([id,centre+.207*s,.006+.988*t])
        return id
      }
      let a=pointAt(0,0),b=pointAt(0,side)
      for(const t of [.54,1]){
        const c=pointAt(t,0),d=pointAt(t,side)
        this.tri(a,c,d);this.tri(a,d,b)
        a=c;b=d
      }
    }
  }
  geometry(){
    const g=super.geometry(),uv=new Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2)
    for(let i=0;i<uv.count;i++)uv.setXY(i,.97,.48)
    for(const [i,u,v] of this.folded)uv.setXY(i,u,v)
    g.setAttribute('uv',uv)
    return g
  }
}

// Separate stalks open in a fan across the path or arch radially.
export function crown(g:Planting,fine:Planting,foot:V,head:V,a:number,fan:boolean,rng:()=>number){
  const top=reach(head,0,a,fan?-.93:-.33)
  const base=reach(foot,0,a,.26),mid=reach(top,0,a,-.48)
  // Continue through the planter into the lawn, also seen without the planter at distance.
  g.pipe([base[0],.033,base[2]],base,fan?.204:.285,fan?.174:.255,0x473626,6,false)
  g.pipe(base,mid,fan?.174:.255,fan?.106:.156,0x574332,9,false,.14)
  g.pipe(mid,top,fan?.109:.164,fan?.083:.197,fan?0x625131:0x483722,8,false,.16)
  fine.pipe(top,reach(top,0,0,fan?.46:.31),fan?.087:.197,.012,fan?0x756d35:0x564c26,7,false)
  const tangent=a+PI/2
  const branches=[-1,0,1].map(s=>reach(top,fan?s*.42:0,tangent,fan?-.5*abs(s):0))
  if(fan)for(const i of [0,2])g.pipe(reach(base,0,a,.43),branches[i],.085,.064,0x655340,6,false)
  for(let j=0;j<19;j++){
    // Preserve four draws per blade so no neighbouring tree shifts.
    const rise=rng(),bend=rng(),span=rng(),shade=.82+.31*rng()
    const leaf=[0x456237,0x5c7c38,0x315536,0x3b713f,0x527d42,0x738c36][j%6]
    const angle=a+j*2.39996
    const rank=((j*7)%19-9)/9,origin=branches[fan?(rank<-.38?0:rank>.38?2:1):1]
    const high=fan?2.64+.76*rise-.89*rank**2:.54+1.23*rise
    const length=fan?1.72*rank+.25*(span-.5):1.73+span*1.18
    const centre=(t:number)=>{
      if(fan){
        const arc=reach(origin,t*length,tangent,t*high+.39*t*(1-t))
        return reach(arc,(bend-.5)*t*1.32,a,-.43*t*t*abs(rank))
      }
      return reach(origin,length*t,angle,high*t*1.86-(.97+bend*1.53)*t*t)
    }
    const point=(t:number,s:number)=>{
      const w=s*(fan?.456:.69)*(.18+.82*sin(PI*t)**.55)
      const dir=fan?tangent+(bend-.5)*1.65:angle+PI/2
      return reach(centre(t),w,dir,-abs(w)*.52-(fan?w*rank*.72:0))
    }
    g.blade(point,fan,leaf,shade)
    fine.pipe(origin,centre(.53),fan?.034:.026,.014,fan?0xabb271:0x9b9f56,3,false)
  }
  const height=mid[1]-base[1]
  for(let j=1;j<8;j++){
    const p=j/8,ring:V=[base[0]+p*(mid[0]-base[0]),base[1]+p*height,base[2]+p*(mid[2]-base[2])]
    const r=fan?.189-.068*p:.268-.099*p
    fine.pipe(ring,reach(ring,0,0,.041),r+.007,r,0x846748,7,false)
  }
}

// Low understory at the pool edge, with an arched midrib on each blade.
export function rosette(f:Planting,foot:V,h:number,tint:number,seed:number){
  const top=reach(foot,0,0,h*.38)
  f.pipe(foot,top,.095,.073,0x433a26,5,false)
  for(let k=0;k<7;k++){
    const a=seed+tau*k/7,r=h*(1.22+.44*sin(seed+k)**2)+.22
    f.blade((t,s)=>{
      const arc=reach(top,t*r,a,h*(2.59*t-(2.06+.68*cos(a*7.3)**2)*t*t))
      return reach(arc,s*(.035+.272*sin(PI*t)),a+PI/2,-abs(s)*.093)
    },false,k%4===1?tint:0x577537,.79+.21*cos(a)**2)
  }
}
