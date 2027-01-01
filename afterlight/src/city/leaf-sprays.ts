/** Finished street-tree crowns. Each bough carries a few dozen sprays of leaves
 * facing outwards round a dark heart, so the outline is ragged, the sky shows at
 * the edges and no leaf is stretched over a dome. */
import {BufferGeometry,Color,DataTexture,DoubleSide,Float32BufferAttribute,LinearFilter,LinearMipmapLinearFilter,Mesh,MeshStandardMaterial,SRGBColorSpace} from 'three'
import {rand} from '../render/geometry.ts'
import type {V3} from './street-form.ts'

export type Bough={at:V3;size:V3;light:number;minor:boolean}
const tau=Math.PI*2
/** Four sprays on one sheet: leaves on forking twigs, the lower ones in shade. */
export function sprayMap(tile=256){
  const n=tile*2,data=new Uint8Array(n*n*4),rng=rand(90173)
  for(let k=0;k<data.length;k+=4){data[k]=62;data[k+1]=92;data[k+2]=38}
  for(let q=0;q<4;q++){
    const ox=(q%2)*tile,oy=(q>>1)*tile
    const leaf=(x:number,y:number,angle:number,length:number,width:number,tone:number,warm:number)=>{
      const c=Math.cos(angle),s=Math.sin(angle),mx=x+c*length*.5,my=y+s*length*.5,reach=length*.5+width+1
      for(let j=Math.max(1,Math.floor(my-reach));j<=Math.min(tile-2,my+reach);j++)for(let i=Math.max(1,Math.floor(mx-reach));i<=Math.min(tile-2,mx+reach);i++){
        const u=((i-mx)*c+(j-my)*s)*2/length,v=((j-my)*c-(i-mx)*s)/width
        // Broad below the middle, drawn out to a drip tip.
        if(Math.abs(u)>=1||Math.abs(v)>=(1-u*u)*(1-.42*u))continue
        const k=((i+ox)+(j+oy)*n)*4,rib=Math.abs(v)<.1?1.17:v<0?1.05:.9,l=tone*rib*(1+.1*u)
        data[k]=Math.min(255,l*(74+warm*74));data[k+1]=Math.min(255,l*(122+warm*42));data[k+2]=Math.min(255,l*(44+warm*10));data[k+3]=255
      }
    }
    const r=tile*.5
    // The twigs start off centre and reach mostly one way, or every spray reads as a flower.
    // Three passes from the shaded back of the spray to its lit front. Light falls on whole
    // twigs, here and there; a bright middle would make a rosette of every spray.
    for(let pass=0;pass<3;pass++)for(let t=0;t<21;t++){
      const a=tau*(t+rng()*.8)/21,far=r*(pass===0?.84:pass===1?.86:.9)*(.6+rng()*.4),lit=.74+rng()*.46
      if(pass===2&&rng()<.45)continue
      for(let m=0;m<11;m++){
        const d=far*(.05+m*.095),bend=a+(rng()-.5)*.42
        const down=Math.sin(bend),x=r+Math.cos(bend)*d*.92,y=r*.7+down*d*(down>0?1.42:.62),side=m===10?0:(m%2?1:-1)*(.5+rng()*.6)
        const length=tile*(.064+rng()*.034),fit=Math.max(0,r*.97-Math.hypot(x-r,y-r))
        leaf(x,y,bend+side,Math.min(length,fit+6),tile*(.0145+rng()*.0085),[.46,.66,.84][pass]!*lit*(.84+rng()*.32),rng()**2*(pass===2?1:.6))
      }
    }
  }
  const map=new DataTexture(data,n,n)
  map.name='street:leaf-sprays';map.colorSpace=SRGBColorSpace;map.minFilter=LinearMipmapLinearFilter;map.magFilter=LinearFilter
  map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true
  return map
}

let sheet:DataTexture|undefined
/** One sheet for the parks and verges, kept for the whole session. */
export const sharedSprays=()=>{if(!sheet){sheet=sprayMap();sheet.userData.sharedSurface=true}return sheet}
export function sprays(boughs:readonly Bough[],close:boolean,seed:number){
  const p:number[]=[],nn:number[]=[],c:number[]=[],uv:number[]=[],index:number[]=[],rng=rand(seed),tint=new Color()
  const low=Math.min(...boughs.map(b=>b.at[1]-b.size[1])),high=Math.max(...boughs.map(b=>b.at[1]+b.size[1]))
  let mx=0,mz=0,mass=0
  for(const b of boughs){const w=b.size[0]*b.size[2];mx+=b.at[0]*w;mz+=b.at[2]*w;mass+=w}
  mx/=mass;mz/=mass
  const point=(x:number,y:number,z:number,normal:V3,shade:number,u:number,v:number,fresh=0)=>{
    // Paler and yellower where the sky reaches, deep green underneath.
    const up=Math.max(0,Math.min(1,(y-low)/(high-low))),l=shade<.3?shade:1.5*(shade*(.86+.5*up))**.72
    // Daylight comes through a single leaf yellow-green; only the heart stays deep.
    tint.setRGB(l*(.92+.1*up+.3*fresh),l*(.95+.1*fresh),l*(.8-.1*up-.16*fresh))
    p.push(x,y,z);nn.push(...normal);c.push(tint.r,tint.g,tint.b);uv.push(u,v);return p.length/3-1
  }
  for(const [k,b] of boughs.entries()){
    const [x,y,z]=b.at,[w,h,d]=b.size
    // The heart: a small closed solid that keeps daylight out of the middle.
    const sides=close?6:5,rows:number[][]=[]
    for(const [lift,wide] of [[-.62,.12],[-.3,.56],[.18,.56],[.5,.14]] as const)rows.push(Array.from({length:sides+1},(_,i)=>{
      const a=tau*i/sides,q=1+.14*Math.sin(a*2+k)
      return point(x+Math.cos(a)*w*wide*q,y+h*lift,z+Math.sin(a)*d*wide*q,[Math.cos(a)*.8,lift>0?.6:-.6,Math.sin(a)*.8],.2*b.light,.07+.36*i/sides,.09+.3*(lift+.62)/1.22)
    }))
    for(let j=1;j<rows.length;j++)for(let i=0;i<sides;i++){const a=rows[j-1]![i]!,q=rows[j-1]![i+1]!,r=rows[j]![i]!,s=rows[j]![i+1]!;index.push(a,r,q,q,r,s)}
    // No two boughs stand in quite the same light, nor are their leaves of one age.
    const age=.84+.3*((k*.618+seed*.0137)%1)
    const count=Math.round((close?19:8.5)*(w*d+w*h+h*d)/(b.minor?1.25:1.75))
    for(let i=0;i<count;i++){
      // Even over the bough by the golden angle, thinner below.
      const t=1-(i+.5)/count*1.72,ring=Math.sqrt(Math.max(0,1-t*t)),a=i*2.39996+k*1.7+rng()*.5,stray=i%5===2
      const dir:V3=[Math.cos(a)*ring,t,Math.sin(a)*ring],out=stray?.96+rng()*(t>.3?.06:.2):.62+rng()*.38,hang=stray&&t<.45?h*(.1+rng()*.34):0
      const cx=x+dir[0]*w*out,cy=y+dir[1]*h*out-hang,cz=z+dir[2]*d*out
      // Where two boughs meet there is a dark cleft; that is what parts one from the next.
      let cleft=9;for(const [j,o] of boughs.entries())if(j!==k)cleft=Math.min(cleft,Math.hypot((cx-o.at[0])/o.size[0],(cy-o.at[1])/o.size[1],(cz-o.at[2])/o.size[2]))
      if(cleft<.66)continue
      const open=Math.min(1,.42+Math.max(0,cleft-.66)*1.25)
      // The spray looks outwards, tipped a little at random, and hangs from its twig.
      let fx=dir[0]/w+(rng()-.5)*.95,fy=dir[1]/h+.22+(rng()-.5)*.7,fz=dir[2]/d+(rng()-.5)*.95
      let l=Math.hypot(fx,fy,fz)||1;fx/=l;fy/=l;fz/=l
      const turn=rng()*tau,flat=Math.hypot(fx,fz)>.12
      let ux=flat?-fz:1,uy=0,uz=flat?fx:0;l=Math.hypot(ux,uz);ux/=l;uz/=l
      const vx=uy*fz-uz*fy,vy=uz*fx-ux*fz,vz=ux*fy-uy*fx,cs=Math.cos(turn),sn=Math.sin(turn)
      const size=(close?.36:.56)*(.7+rng()*.6)*(b.minor?.9:1)*(stray?.8:1)
      const ex:V3=[(ux*cs+vx*sn)*size,(uy*cs+vy*sn)*size,(uz*cs+vz*sn)*size],ey:V3=[(-ux*sn+vx*cs)*size,(-uy*sn+vy*cs)*size,(-uz*sn+vz*cs)*size]
      // Light the whole crown as one soft mass with a little of each bough in it.
      const gx=(cx-mx)*.55+dir[0]*.75+fx*.35,gy=(cy-(low+(high-low)*.35))*.6+dir[1]*.6+fy*.35+.62,gz=(cz-mz)*.55+dir[2]*.75+fz*.35
      l=Math.hypot(gx,gy,gz)||1;const normal:V3=[gx/l,gy/l,gz/l]
      const shade=b.light*(.62+.4*Math.min(1,(out-.68)/.36)+.16*t)*(.84+rng()*.32)*open*age*1.12,q=Math.floor(rng()*4),u0=(q%2)*.5,v0=(q>>1)*.5
      const fresh=Math.max(0,Math.min(1,(out-.78)*2.6))*(.35+.65*((i*.381+k*.27)%1))
      const corner=(i:number,j:number,sag:number)=>point(cx+ex[0]*i+ey[0]*j-fx*sag,cy+ex[1]*i+ey[1]*j-fy*sag-Math.abs(sag)*.3,cz+ex[2]*i+ey[2]*j-fz*sag,normal,shade,u0+(i+1)*.25,v0+(j+1)*.25,fresh)
      const bend=size*.3,e=[corner(-1,-1,bend),corner(1,-1,bend),corner(1,1,bend),corner(-1,1,bend)] as const
      if(close){const m=corner(0,0,0);for(let j=0;j<4;j++)index.push(m,e[(j+1)%4]!,e[j]!)}
      else index.push(e[0],e[2],e[1],e[0],e[3],e[2])
    }
  }
  const g=new BufferGeometry()
  for(const [name,v,n] of [['position',p,3],['normal',nn,3],['color',c,3],['uv',uv,2]] as const)g.setAttribute(name,new Float32BufferAttribute(v,n))
  g.setIndex(index);g.computeBoundingBox();g.computeBoundingSphere()
  return g
}
/** A hedge cut with shears: flat on top and steep at the sides, but still made of leaves.
 * Laid over a dark core. x, z the middle; run its half length along yaw, half its half width. */
export type Clipped={x:number;z:number;yaw:number;run:number;half:number;low:number;high:number;/** Half width hidden under another tier. */under?:number}
export function hedgeCoat(hedges:readonly Clipped[],seed:number,density=27){
  const p:number[]=[],nn:number[]=[],c:number[]=[],uv:number[]=[],index:number[]=[],rng=rand(seed)
  for(const h of hedges){
    const sin=Math.sin(h.yaw),cos=Math.cos(h.yaw),tall=h.high-h.low
    // Across the top, down both flanks and both ends, in proportion to their size.
    const faces=[[2*h.half*2*h.run,0,1,0],[2*h.run*tall,1,0,0],[2*h.run*tall,-1,0,0],[2*h.half*tall,0,0,1],[2*h.half*tall,0,0,-1]] as const
    for(const [area,fx,fy,fz] of faces)for(let i=0,n=Math.round(area*density);i<n;i++){
      const s=rng()*2-1,t=rng(),top=fy>0,cut=.03
      const a=fx?fx*(h.half-cut):s*(h.half-cut),l=fz?fz*(h.run-cut):(top?t*2-1:fx?s:0)*(h.run-cut),y=top?h.high+.005+rng()*.035:h.low+.05+t*(tall-.08)
      if(top&&h.under&&Math.abs(a)<h.under)continue
      // Each spray leans a little its own way; the shears keep them all to one plane.
      let gx=fx+(rng()-.5)*.55,gy=fy+(rng()-.5)*.4+(top?0:.3),gz=fz+(rng()-.5)*.55,k=Math.hypot(gx,gy,gz);gx/=k;gy/=k;gz/=k
      const turn=rng()*tau,size=.12+rng()*.06
      let ux=gy,uy=-gx,uz=0;if(Math.hypot(ux,uy)<.2){ux=0;uy=gz;uz=-gy}
      k=Math.hypot(ux,uy,uz);ux/=k;uy/=k;uz/=k
      const vx=gy*uz-gz*uy,vy=gz*ux-gx*uz,vz=gx*uy-gy*ux,cs=Math.cos(turn)*size,sn=Math.sin(turn)*size
      const shade=(top?.78:.42+.3*t)*(.7+rng()*.5),warm=rng()*.16
      // Lit as the face it belongs to, so the cut shape still reads.
      const mx=fx*.8+gx*.35,my=fy+gy*.35+.15,mz=fz*.8+gz*.35,m=Math.hypot(mx,my,mz),q=Math.floor(rng()*4),base=p.length/3
      for(const [e,f] of [[-1,-1],[1,-1],[1,1],[-1,1]] as const){
        const ox=a+(ux*cs+vx*sn)*e+(vx*cs-ux*sn)*f,oz=l+(uz*cs+vz*sn)*e+(vz*cs-uz*sn)*f
        p.push(h.x+ox*cos+oz*sin,y+(uy*cs+vy*sn)*e+(vy*cs-uy*sn)*f,h.z-ox*sin+oz*cos)
        nn.push((mx*cos+mz*sin)/m,my/m,(mz*cos-mx*sin)/m)
        c.push(shade*(.86+warm),shade,shade*(.84-warm*.5));uv.push((q%2)*.5+(e+1)*.25,(q>>1)*.5+(f+1)*.25)
      }
      index.push(base,base+1,base+2,base,base+2,base+3)
    }
  }
  const g=new BufferGeometry()
  for(const [name,v,n] of [['position',p,3],['normal',nn,3],['color',c,3],['uv',uv,2]] as const)g.setAttribute(name,new Float32BufferAttribute(v,n))
  g.setIndex(index);g.computeBoundingBox();g.computeBoundingSphere()
  return g
}
/** The leaves of hedgeCoat as they are drawn in the finished street. */
export function hedgeLeaves(hedges:readonly Clipped[],seed:number,density?:number){
  const m=new Mesh(hedgeCoat(hedges,seed,density),new MeshStandardMaterial({map:sharedSprays(),vertexColors:true,side:DoubleSide,roughness:.9,alphaTest:.36,alphaToCoverage:true}))
  m.name='clipped hedge';m.receiveShadow=true
  return m
}
