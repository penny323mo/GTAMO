/** Rua de Roma, ground only. See design/roma-road.md for provenance and survey gaps. */
import {
  BufferGeometry,Color,Float32BufferAttribute,Group,Mesh,type MeshStandardMaterial,type Vector3,
} from 'three'
import {asphaltMaterial,bleached,pavementMaterial,type Surfaces} from '../render/materials.ts'
import type {Side} from './furnish-layout.ts'
import {court,eastEnd,stationsWest,westBack,westCrossings,westEdge,westEnd,westLevel,westRise,westSides,westSign} from './roma-west-profile.ts'
import {alamedaRuns,alamedaSeries,gardenEdge,officeWall,bayEdge,bayHeight,parkCross} from './alameda-profile.ts'
import {brickPaving} from './paving.ts'
import {
  cuts,eastReturn,facadeZ,footEnd,footHeight,footLevel,frontage,roadEdge,roadLength,sideSign,westReturn,
} from './road-profile.ts'
export {groundHeight} from './road-profile.ts'

type Point=[number,number,number]
type Section=(x:number,d:number)=>Point
type SurfaceSet=Pick<Surfaces,'road'|'slab'>
export type RomaRoad=Group & {
  update(camera:Vector3,night:number,wet:number):void
  dispose():void
}
const kerbWidth=.184
const bands=[[31.18,31.62],[91.98,92.42]]
const knots:Record<Side,number[]>={
  north:[5,9,13,16,30,33,55,58,82,86,89,116,120,129,133],
  south:[6,10,18,21,119,123,128,132],
}
const ordered=(xs:number[])=>Array.from(new Set(xs.map(v=>Math.round(v*1e7)/1e7))).sort((a,b)=>a-b)
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const height=([x,,z]:Point,y:number):Point=>[x,y,z]
function grade(i:number){
  const s=Math.sin(i*73.775+1.825)*43758.54
  return s-Math.floor(s)
}

/** Unique normals on the two bevels, risers and returns. The XZ UV origin stays fixed at every seam. */
class Batch {
  xyz:number[]=[]
  uv:number[]=[]
  rgb:number[]=[]
  index:number[]=[]
  tint=new Color()
  scale:number
  constructor(scale:number){this.scale=scale}
  quad(a:Point,b:Point,c:Point,d:Point,hex:number,gain=1,wall=false){
    const i=this.xyz.length/3
    const {r,g,b:blue}=this.tint.setHex(hex)
    const alongX=Math.abs(b[0]-a[0])>Math.abs(b[2]-a[2])
    for(const [x,y,z] of [a,b,c,d]){
      this.xyz.push(x,y,z)
      const side=z<0?'north':'south'
      const [start,end]=frontage[side]
      const behind=Math.min(x-start,end-x),distance=Math.abs(z-facadeZ(x,side))
      const cover=behind>0&&y>.08?Math.min(1,behind)*Math.exp(-distance*2.26):0
      const light=gain*(1-.53*cover)
      this.rgb.push(r*light,g*light*(1+.029*cover),blue*light*(1+.073*cover))
      this.uv.push((!wall||alongX?x:z)*this.scale,(wall?y:z)*this.scale)
    }
    const flip=(b[2]-a[2])*(c[0]-a[0])<(b[0]-a[0])*(c[2]-a[2])
    if(flip)this.index.push(i,i+2,i+1,i,i+3,i+2)
    else this.index.push(i,i+1,i+2,i,i+2,i+3)
  }
  mesh(name:string,material:MeshStandardMaterial){
    const g=new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(this.xyz,3))
    g.setAttribute('uv',new Float32BufferAttribute(this.uv,2))
    g.setAttribute('color',new Float32BufferAttribute(this.rgb,3))
    g.setIndex(this.index)
    g.computeVertexNormals()
    g.computeBoundingBox()
    g.computeBoundingSphere()
    material.vertexColors=true
    const m=new Mesh(g,material)
    m.name='roma:road:'+name
    m.receiveShadow=true
    return m
  }
}

/** Split every bend and slope shoulder. Only the two rounded corner returns use elliptical offsets. */
function stations(side:Side){
  const [start,end]=frontage[side],anchors=knots[side],a=anchors[0],b=anchors[anchors.length-1]
  const xs=[...anchors,start,end]
  for(let i=0;i<=12;i++){
    const t=i*Math.PI/24
    xs.push(a-(a-westReturn)*Math.cos(t),b+(eastReturn-b)*Math.sin(t))
  }
  for(const ramp of cuts[side]){
    for(let i=0;i<=6;i++)xs.push(mix(ramp.start,ramp.low,i/6),mix(ramp.high,ramp.end,i/6))
    if(ramp.garage)for(let i=1;i<4;i++)xs.push(mix(ramp.low,ramp.high,i/4))
  }
  if(side==='north')xs.push(...bands.flat())
  const split=ordered(xs)
  for(let i=1;i<split.length;i++){
    const l=split[i-1],r=split[i],n=Math.ceil((r-l)/2.35)
    for(let j=1;j<n;j++)xs.push(mix(l,r,j/n))
  }
  return ordered(xs)
}

function street(batch:Batch,xs:number[]){
  // Graded aggregate next to the gutter and visibly worn wheel paths, all flush with the road paint.
  function row(x:number){
    const a=roadEdge(x,'north'),b=roadEdge(x,'south')
    return [a,a+.14,a+.36,-2.94,-2.39,-1.75,-.88,-.22,.51,2.77,b-.36,b-.14,b].map(z=>[x,0,z] as Point)
  }
  const gains=[.70,.89,.985,1.02,.972,1.014,.974,1.028,1,.992,.875,.69]
  let p=row(xs[0])
  for(let i=1;i<xs.length;i++){
    const q=row(xs[i])
    for(let k=0;k<gains.length;k++)batch.quad(p[k],q[k],q[k+1],p[k+1],0xffffff,gains[k])
    p=q
  }
}

/** Stone blocks seated below the carriageway with a 14.7 mm arris and a recessed dark joint. */
function kerb(batch:Batch,section:Section,a:number,b:number,joint:boolean){
  const ax=section(a,0),bx=section(b,0),n=Math.max(1,Math.round(Math.hypot(bx[0]-ax[0],bx[2]-ax[2])/.89))
  for(let i=0;i<n;i++){
    const left=mix(a,b,i/n),right=mix(a,b,(i+1)/n)
    const u=section(left,0),v=section(right,0),span=Math.hypot(v[0]-u[0],v[2]-u[2])
    const split=joint&&span>.22?mix(left,right,1-.009/span):right
    function block(lo:number,hi:number,seam:boolean){
      const tint=seam?0x7c7977:0xd7e4f1
      const brightness=seam?.67:.9+grade(left+u[2])*.17
      const at=(x:number,d:number):Point=>{
        const p=section(x,d)
        if(seam)p[1]-=.0015
        return p
      }
      const a0=at(lo,0),a1=at(lo,.018),a2=at(lo,kerbWidth)
      const b0=at(hi,0),b1=at(hi,.018),b2=at(hi,kerbWidth)
      const a3=height(a0,-.038),b3=height(b0,-.038),a4=height(a2,-.038),b4=height(b2,-.038)
      batch.quad(a3,b3,b0,a0,tint,brightness*.79,true)
      batch.quad(a0,b0,b1,a1,tint,brightness*1.1)
      batch.quad(a1,b1,b2,a2,tint,brightness)
      batch.quad(a2,b2,b4,a4,tint,brightness*.76,true)
      batch.quad(a4,b4,b3,a3,tint,brightness*.48)
      if(seam){
        for(const [v,w] of [[a0,a1],[a1,a2],[b0,b1],[b1,b2]]){
          batch.quad(v,w,height(w,w[1]+.0015),height(v,v[1]+.0015),tint,.58,true)
        }
      }
    }
    block(left,split,false)
    if(split<right)block(split,right,true)
  }
}

/** Separate transverse courses of worn red brick, with real 3 mm recessed mortar and bevels. */
function brickBand(stone:Batch,a:number,b:number){
  const z0=(x:number)=>roadEdge(x,'north')-kerbWidth
  const z1=(x:number)=>facadeZ(x,'north')
  const p=(x:number,t:number,h=footLevel):Point=>[x,h,mix(z0(x),z1(x),t)]
  const low=footLevel-.003
  stone.quad(p(a,0,low),p(b,0,low),p(b,1,low),p(a,1,low),0x80372a)
  const rim=[p(a,0),p(b,0),p(b,1),p(a,1)]
  for(let i=0;i<4;i++){
    const u=rim[i],v=rim[(i+1)%4]
    stone.quad(u,v,height(v,low),height(u,low),0x8f5140,.9,true)
  }
  const rows=Math.round(Math.abs(z1(a)-z0(a))/.205)
  const palette=[0xed9a88,0xdd8a76,0xf39a80,0xdd8979,0xe78b70,0xec9075]
  for(let i=0;i<4;i++)for(let k=0;k<rows;k++){
    const x=mix(a,b,i/4),y=mix(a,b,(i+1)/4)
    const shade=palette[Math.floor(grade(x+k)*palette.length)]
    const ring=(inset:number,h:number)=>{
      const t=(k+inset/.205)/rows,v=(k+1-inset/.205)/rows
      return [p(x+inset,t,h),p(y-inset,t,h),p(y-inset,v,h),p(x+inset,v,h)]
    }
    const inner=ring(.0036,footLevel),outer=ring(.0013,low)
    stone.quad(inner[0],inner[1],inner[2],inner[3],shade)
    for(let j=0;j<4;j++){
      const k=(j+1)%4
      stone.quad(inner[j],inner[k],outer[k],outer[j],shade,.84)
    }
  }
}

function footway(tile:Batch,stone:Batch,side:Side,xs:number[]){
  const sign=sideSign(side),anchors=knots[side],a=anchors[0],b=anchors[anchors.length-1]
  const section:Section=(x,d)=>{
    const k=x<a?(a-x)/(a-westReturn):x>b?-(x-b)/(eastReturn-b):0
    return [x+k*d,footHeight(x,d,side),roadEdge(x,side)+sign*d*Math.sqrt(Math.max(0,1-k*k))]
  }
  const [start,end]=frontage[side]
  for(let i=1;i<xs.length;i++){
    const l=xs[i-1],r=xs[i],mid=(l+r)/2
    const ramp=cuts[side].find(c=>mid>c.start&&mid<c.end)
    const arc=mid<a||mid>b
    kerb(stone,section,l,r,!arc||i%4===0)
    if(side==='north'&&bands.some(([u,v])=>mid>u&&mid<v))continue
    const garage=!!ramp?.garage
    const batch=garage?stone:tile
    const backing=(x:number):Point=>{
      const shift=section(x,kerbWidth)[0]
      return [shift,footLevel,mid<start||mid>end?footEnd[side]:facadeZ(x,side)]
    }
    let p=section(l,kerbWidth),q=section(r,kerbWidth)
    const tint=garage?0xcde0f7:0xffffff
    const cover=(nextP:Point,nextQ:Point,gain:number)=>{
      batch.quad(p,q,nextQ,nextP,tint,gain)
      p=nextP;q=nextQ
    }
    const tailP=backing(l),tailQ=backing(r)
    if(ramp){
      // Short rows keep the triangles on the bilinear shoulders within millimetres of the profile.
      for(let j=1;j<=7;j++){
        const d=mix(kerbWidth,ramp.depth,j/7)
        cover(section(l,d),section(r,d),j===1?.93:1)
      }
    }else{
      cover([p[0],footLevel,p[2]+sign*.11],[q[0],footLevel,q[2]+sign*.11],.92)
    }
    if(garage){
      const u=p,v=q
      const point=(a:Point,b:Point,t:number):Point=>[a[0],footLevel,mix(a[2],b[2],t)]
      for(let row=1;row<4;row++){
        const t=row/4
        cover(point(u,tailP,t-.001),point(v,tailQ,t-.001),.94+.08*grade(l+row))
        cover(point(u,tailP,t+.001),point(v,tailQ,t+.001),.64)
      }
    }
    if(!arc&&Math.min(Math.abs(p[2]-tailP[2]),Math.abs(q[2]-tailQ[2]))>.76)
      cover([tailP[0],footLevel,tailP[2]-sign*.73],[tailQ[0],footLevel,tailQ[2]-sign*.73],1)
    cover([tailP[0],footLevel,tailP[2]-sign*.125],[tailQ[0],footLevel,tailQ[2]-sign*.125],1)
    cover(tailP,tailQ,.77)
  }
  for(const x of [westReturn,eastReturn]){
    const dir=x===westReturn?1:-1,edge=roadEdge(x,side)
    const turn:Section=(z,d)=>[x+dir*d,footLevel*(.86+.14*Math.min(1,d/.018)),z]
    kerb(stone,turn,edge,footEnd[side],true)
  }
  if(side==='north')for(const [l,r] of bands)brickBand(stone,l,r)
}

/** Reuse east asphalt, stone and herringbone batches, including wetness.
 * No separate material, texture allocation, or additional ground draw call. */
function westernStreet(tar:Batch,tiles:Batch,slab:Batch){
 // At-grade brick refuges in line with the two OSM footways. Keep
 // their longitudinal edges just inside the two vehicle ribbons.
 for(const [z0,z1] of [[-15.94,-11.64],[9.01,13.35]]){
   const corner=(z:number,d:number):Point=>[-5.015+.00432*z+d,.001,z]
   tiles.quad(corner(z0,-1.49),corner(z1,-1.49),corner(z1,1.49),corner(z0,1.49),0xf8f1e9)
 }
 for(const s of westSides){
   const xs=stationsWest(s),dir=westSign(s)
   for(let i=1;i<xs.length;i++){
     const l=xs[i-1],r=xs[i],mid=(l+r)/2,door=court(mid,s)
     if(r-l<.00001)continue
     const at=(x:number,d:number,y=westRise(x,s,d)):Point=>[x,y,dir*(westEdge(x,s)+d)]
     const edge=(x:number):Point=>[x,-.003,dir*westEdge(x,s)]
     tar.quad([l,-.003,0],[r,-.003,0],edge(r),edge(l),0xf5f5f5)
     const tint=0xede7dc
     // Dry-laid granite gutter, riser, chamfer and cap. The ramp remains
     // continuous through the wheel tracks, including the transverse drain.
     slab.quad(at(l,-.146,.001),at(r,-.146,.001),at(r,0,.001),at(l,0,.001),0x797778,.74)
     const lip=(x:number)=>at(x,0,Math.max(.001,westRise(x,s,0)-.015))
     slab.quad(at(l,0,-.018),at(r,0,-.018),lip(r),lip(l),tint,.65,true)
     slab.quad(lip(l),lip(r),at(r,.022),at(l,.022),tint,.97)
     slab.quad(at(l,.022),at(r,.022),at(r,.19),at(l,.19),tint,.86+grade(i)*.13)
     const paving=door<3.38?slab:tiles
     const color=door<3.38?0xb4b7b8:0xffffff
     const rear=(x:number,d:number)=>at(x,westBack(x,s)-westEdge(x,s)-d)
     let a=at(l,.19),b=at(r,.19)
     const band=(c:Point,d:Point,gain:number)=>{
       paving.quad(a,b,d,c,color,gain)
       a=c;b=d
     }
     const ramp=westCrossings.some(v=>Math.abs(mid-v)<1.83)
     if(ramp){
       for(let j=1;j<=6;j++)band(at(l,.19+1.21*j/6),at(r,.19+1.21*j/6),.94)
     }else band(at(l,.3),at(r,.3),.82)
     const seam=door<.062
     band(rear(l,.63),rear(r,.63),seam?.48:1)
     band(rear(l,.31),rear(r,.31),seam?.42:.86)
     band(rear(l,0),rear(r,0),.62)
   }
   for(const x of [westEnd,eastEnd]){
     const a=westEdge(x,s),b=westBack(x,s)
     slab.quad([x,-.024,dir*a],[x,-.024,dir*b],[x,westLevel,dir*b],[x,westLevel,dir*a],0xb1aeab,.69,true)
   }
 }
}

// Eastern footway of the square; the parked cars occupy recessed bays
// outside the three running lanes. The entrance to the garden is opposite
// OSM node 9763200073, 36 metres from the one-way street centre line.
function alamedaWalk(tar:Batch,tiles:Batch,slab:Batch){
 for(const [lo,hi] of alamedaRuns){
   const zs=alamedaSeries(lo,hi)
   for(let i=1;i<zs.length;i++){
     const l=zs[i-1],r=zs[i],mid=(l+r)/2
     const at=(z:number,d:number,y=bayHeight(z,d)):Point=>[bayEdge(z)+d,y,z]
     const rear=(z:number,d:number)=>at(z,officeWall(z)+.12-bayEdge(z)-d)
     const k=(z:number):Point=>[gardenEdge(z)-.04,-.003,z]
     tar.quad(k(l),k(r),at(r,0,-.003),at(l,0,-.003),0xf5f5f5)
     const lip=(z:number)=>at(z,0,Math.max(0,bayHeight(z,0)-.013))
     slab.quad(at(l,-.1,-.001),at(r,-.1,-.001),at(r,0,-.001),at(l,0,-.001),0x777676,.73)
     slab.quad(at(l,0,-.019),at(r,0,-.019),lip(r),lip(l),0xaaa8a0,.72,true)
     slab.quad(lip(l),lip(r),at(r,.023),at(l,.023),0xe7dfcf,.87)
     slab.quad(at(l,.023),at(r,.023),at(r,.19),at(l,.19),0xdddbcf,.92+grade(i)*.09)
     let a=at(l,.19),b=at(r,.19)
     const strip=(c:Point,d:Point,gain:number)=>{
       tiles.quad(a,b,d,c,0xfff7ec,gain);a=c;b=d
     }
     const ramp=Math.abs(mid-parkCross)<1.91
     if(ramp)for(let j=1;j<=6;j++)strip(at(l,.19+1.17*j/6),at(r,.19+1.17*j/6),.949)
     else strip(at(l,.29),at(r,.29),.84)
     strip(rear(l,3.61),rear(r,3.61),1)
     strip(rear(l,3.44),rear(r,3.44),.8)
     strip(rear(l,.76),rear(r,.76),.66)
     strip(rear(l,0),rear(r,0),.47)
   }
 }
 for(const [a,b] of [[-16.56,-8.6],[4.62,9.92]]){
   const p=(z:number,y=westLevel):Point=>[gardenEdge(z),y,z]
   slab.quad(p(a),p(b),[westEnd,westLevel,b],[westEnd,westLevel,a],0xe1ddd1,.88)
   slab.quad(p(a,-.017),p(b,-.017),p(b),p(a),0xaaa8a0,.72,true)
 }
}

/** Three ground draws. Shared KTX2 surfaces stay owned by the world across stream-in/out. */
export function createRomaRoad(surfaces:SurfaceSet,west=false):RomaRoad{
  const north=stations('north'),south=stations('south')
  const asphalt=new Batch(1/2.25),tiles=new Batch(1),stone=new Batch(1/1.47)
  street(asphalt,ordered([0,...north,...south,roadLength]))
  footway(tiles,stone,'north',north)
  footway(tiles,stone,'south',south)
  if(west){westernStreet(asphalt,tiles,stone);alamedaWalk(asphalt,tiles,stone)}
  const tar=asphaltMaterial(surfaces.road),brick=brickPaving(),slab=pavementMaterial(surfaces.slab)
  const parts=[asphalt.mesh('asphalt',tar),tiles.mesh('paving',brick),stone.mesh('stone',slab)]
  const group=new Group()
  group.name='roma:road'
  group.add(...parts)
  let disposed=false
  const update=(_camera:Vector3,_night:number,wet:number)=>{
    if(disposed)return
    const w=Math.min(1,Math.max(0,wet))
    // In the finished game the same sun-bleached tone as the streets it meets.
    if((surfaces as Partial<Surfaces>).pavers)tar.color.setRGB(...bleached).multiplyScalar(1-.5*w)
    else tar.color.setRGB(.48,.68,.95).multiplyScalar(1-.39*w)
    tar.roughness=1-.62*w
    tar.metalness=.01+.08*w
    if((surfaces as Partial<Surfaces>).pavers)slab.color.setRGB(1.9,1.86,1.78).multiplyScalar(1-.3*w)
    else slab.color.setRGB(1.03,1.25,1.53).multiplyScalar(1-.3*w)
    slab.roughness=.98-.43*w
    brick.color.setRGB(.524,.595,.723).multiplyScalar(1-.23*w)
    brick.roughness=1-.44*w
  }
  const dispose=()=>{
    if(disposed)return
    disposed=true
    for(const part of parts){
      part.geometry.dispose()
      part.material.dispose()
    }
    group.clear()
  }
  return Object.assign(group,{update,dispose})
}
