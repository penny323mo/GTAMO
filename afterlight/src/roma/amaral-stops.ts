/** Outer M172 curb shelters. Positions © OpenStreetMap contributors, ODbL.
 * Dimensions and alignments are estimates. See design/roma/amaral-stops.md. */
import type {Scenery} from '../world/district.ts'
import type {Point} from '../world/types.ts'
import {random,type Form,type V} from './furnish-form.ts'
import type {Frame,Kit} from './ferreira-station.ts'

import {lettering,outerTop,poster} from './amaral-info.ts'

const silver=0xb2bcbb,shadow=0x404c52
const bays=[
  {name:'G',x:-916.16,z:-325.75,step:[5.4,-1.23],inset:1.01,spans:5,
    way:755010905,start:8,lanes:3,edge:[[-924.56,-318.04],[-919.29,-319.72],[-913.89,-320.95],[-908.42,-321.74]]},
  {name:'H',x:-859.51,z:-315.05,step:[4.6,3.09],inset:1.79,spans:4,
    way:819061609,start:0,lanes:4,edge:[[-870.79,-314.77],[-865.96,-312.07],[-861.36,-308.98]]}
] as const

// The curb nodes on the source map are neither the post centres nor the
// edge of the rendered road. In particular H lies within the estimated lane.
function matches(data:Scenery,bay:typeof bays[number]){
  function lane(id:number,start:number,edge:readonly (readonly [number,number])[]){
    const rows=data.roads.filter(r=>r.id===id)
    return rows.length&&rows.every(r=>r.kind==='primary'&&r.junction==='roundabout'&&r.oneway&&
      !r.tunnel&&!r.bridge&&!r.layer&&r.lanes===bay.lanes&&r.width===(bay.lanes===3?10.1:13.25)&&
      edge.every(([x,z],i)=>r.points[i+start]?.[0]===x&&r.points[i+start][1]===z)&&
      r.nodes.length===r.points.length&&r.nodes.every(n=>data.altitude.get(n)===0))
  }
  return lane(bay.way,bay.start,bay.edge)&&(bay.name==='G'||
    lane(819061610,0,[[-861.36,-308.98],[-857.02,-305.53],[-852.99,-301.74]]))
}

/** Tie the cases to the existing footway without widening the exit. */
export function paveG(data:Scenery,stone:Form){
  const walk=data.ground?.paths.filter(p=>p.id===751608924)
  if(walk?.length!==1||!matches(data,bays[0]))return
  const [path]=walk,[e,w]=path.points
  if(path.kind!=='footway'||path.layer!==0||path.bridge||path.tunnel||path.width!==2.4||
    path.nodes[0]!==7026422036||path.nodes[1]!==4221480315||
    e?.[0]!==-910.45||e[1]!==-330.83||w?.[0]!==-927.91||w[1]!==-326.19||
    path.nodes.slice(0,2).some(n=>(data.altitude.get(n)??0)!==0))return
  const exits=data.roads.filter(r=>r.id===799257721)
  if(exits.length!==1)return
  const [r]=exits
  if(r.width!==6.95||r.bridge||r.tunnel||r.layer!==0||r.points[0]?.[0]!==-909.39||
    r.points[0][1]!==-336.75||r.points[1]?.[0]!==-906.25||r.points[1][1]!==-331.72||
    r.nodes.some(n=>data.altitude.get(n)!==0))return
  const dx=e[0]-w[0],dz=e[1]-w[1],length=Math.hypot(dx,dz),a=dx/length,b=dz/length
  const at=(t:number,d:number):V=>[w[0]+a*t-b*d,.001,w[1]+b*t+a*d]
  const {x,z,inset,step:[u,v]}=bays[0]
  const scale=Math.hypot(u,v)
  const join=(t:number):[number,number]=>{
    const px=x-w[0]+(u*t+v*(inset+1.05))/scale,pz=z-w[1]+(v*t-u*(inset+1.05))/scale
    return [px*a+pz*b,Math.max(1.2,pz*a-px*b)]
  }
  const joints=[[0,1.2],join(-3.48),join(3.48),[length,1.2]]
  for(let i=1;i<joints.length;i++){
    const [s,p]=joints[i-1],[t,q]=joints[i]
    stone.quad(at(s,-1.2),at(s,p),at(t,q),at(t,-1.2),0xfffbf2)
  }
}

// Draw the unchanging parts of the observed sign. Timetables are deliberately
// absent. Both ends use the same two cells in the M172 information atlas.
export function paintOuterStops(c:CanvasRenderingContext2D){
  const paper='#fffdf0',blue='#236997',red='#9a1e2d',ink='#101a24'
  for(const [i,{name}] of bays.entries()){
    c.save();c.translate(512*i,outerTop)
    // A 248 × 120 crop is projected onto a 644 × 492 mm support. Compensate
    // for the unequal texel pitch so that the physical medallion is round.
    c.fillStyle=blue;c.fillRect(0,0,256,128)
    c.fillStyle=paper;c.beginPath();c.ellipse(128,64,79,50,0,0,2*Math.PI);c.fill()
    lettering(c,name,128,64,name==='G'?94:84,78,blue)
    c.translate(256,0)
    c.fillStyle=red;c.fillRect(0,0,256,128)
    // Side elevation of a bus, with continuous window band and two tyres.
    c.fillStyle=paper;c.fillRect(12,17,44,15)
    c.fillStyle=red
    for(let j=0;j<4;j++)c.fillRect(15+10*j,19,8,6)
    for(const x of [22,46]){
      c.beginPath();c.ellipse(x,32,6,4,0,0,2*Math.PI);c.fill()
      c.fillStyle=paper;c.beginPath();c.ellipse(x,32,3.6,2.5,0,0,2*Math.PI);c.fill()
      c.fillStyle=red
    }
    lettering(c,'巴士站',34,44,49,11,paper)
    c.fillStyle=paper;c.fillRect(63,9,184,44);c.fillRect(9,56,238,27)
    lettering(c,'亞馬喇前地',155,31,172,28,ink)
    lettering(c,'PRAÇA FERREIRA AMARAL',128,69,224,17,ink)
    lettering(c,'M172/'+(16+i),128,103,173,29,paper)
    c.restore()
  }
}

type Plate=(k:Kit,a:V,b:V,c:V,d:V,index:number)=>void
const rise=(d:number)=>2.735-.34*(d/.84)**2
const run=3.105,post=.553
// The ground substrate at these two nodes is 24 mm below grade.
// Keep the coping and each shoe touching it, including at the far tier.
function apron(k:Kit,{slab,at}:Frame){
  slab(k.land,-3.48,3.48,-.04,.006,-1.07,.827,0x918772)
  slab(k.land,-3.48,3.48,-.04,.013,.828,.998,0xd8d3c7)
  // Mortar follows gently bowed courses. Cut the staggered stones at the
  // real apron ends, including the half courses beside the last post.
  const tint=[0xd7c9b6,0xc8beae,0xbeb7aa,0xe2d8c5,0xd8d0c1]
  const rng=random(172)
  const joint=(i:number,x:number)=>-1.07+i*(1.897/14)+
    (i>0&&i<14?.015*Math.sin(2.7*x+.46*i)+.004*Math.cos(4.8*x-i):0)
  for(let i=0;i<14;i++){
    const edge=(j:number)=>-3.48+j*(6.96/51)+(j>0&&j<51?.058*(i%2)+.014*(rng()-.5):0)
    let start=edge(0)
    for(let j=1;j<=51;j++){
      const end=edge(j),a=start+.004,b=end-.004
      const p=(x:number,row:number,gap:number)=>at(x,.011,joint(row,x)+gap)
      k.near.quad(p(a,i,.004),p(b,i,.004),p(b,i+1,-.004),p(a,i+1,-.004),
        tint[Math.floor(rng()*tint.length)])
      start=end
    }
  }
  for(let i=1;i<12;i++){
    const x=i*.58-3.48
    k.near.quad(at(x,.017,.828),at(x+.014,.017,.828),
      at(x+.014,.017,.998),at(x,.017,.998),0x8d887c)
  }
}

function canopy(k:Kit,f:Frame,count:number,bay:number){
  const {at,slab,solid}=f
  const edge=(i:number)=>.84*(i/4-1)
  // Each narrow curved rib returns into the rear stainless stanchion.
  const rib=(t:number)=>{
    const arch=Array.from({length:9},(_,j)=>at(t,rise(edge(j))-.035,edge(j)))
    k.roof.line(arch,.035,silver,6)
    k.roof.line([at(t,1.91,-post),at(t,2.024,-.574),at(t,2.096,-.642),
      at(t,2.195,-.79),at(t,2.274,-.842),arch[0]],.053,silver,7)
    k.roof.pipe(at(t,-.034,-post),at(t,1.932,-post),.061,.055,silver,7,false)
    k.near.pipe(at(t,-.023,-post),at(t,.13,-post),.095,.073,shadow,7)
    solid(k,t,-post,.16,.16,2.08)
  }
  for(let i=0;i<8;i++){
    const a=edge(i),b=edge(i+1)
    k.glass.quad(at(-run,rise(a),a),at(run,rise(a),a),at(run,rise(b),b),
      at(-run,rise(b),b),i%2?0xbbd0cb:0xc6dad6)
  }
  for(const s of [-1,1]){
    slab(k.roof,-run,run,2.338,2.43,s*.807,s*.861,shadow)
    slab(k.steel,-run,run,2.384,2.411,s*.862,s*.866,silver)
  }
  slab(k.roof,-run,run,2.68,2.744,-.048,.048,silver)
  const pitch=5.75/count
  for(let i=0;i<=count;i++){
    const p=-2.875+i*pitch
    rib(p)
    if(i===count)continue
    slab(k.lit,p+.135,p+pitch-.135,2.656,2.68,-.04,.04,0xfff1d6)
    if(count===4&&(i===1||i===2))continue
    // Leave daylight between neighbouring cases and separate the shoes.
    const l=p+.124,r=p+pitch-.124,mid=(l+r)/2
    slab(k.roof,l,r,.39,1.994,-post-.046,-post+.046,shadow)
    solid(k,mid,-post,r-l,.11,1.604,.39)
    poster(k,f,bay,i,l,r)
    for(const a of [p+.055,p+pitch-.124]){
      slab(k.roof,a,a+.069,.55,.61,-post-.026,-post+.026,silver)
      slab(k.roof,a,a+.069,1.771,1.831,-post-.026,-post+.026,silver)
    }
  }
}

function plates(k:Kit,f:Frame,i:number,label:Plate){
  // An outward-facing pair at both ends, set above the arched eave.
  for(const s of [-1,1]){
    const t=s*run
    for(const j of [0,1]){
      const d=j===0?-.319:.355
      const p=(w:number,h:number)=>f.at(t+s*.047,h,d-s*w)
      f.slab(k.steel,t-.043,t+.043,2.807,3.322,d-.331,d+.331,shadow)
      label(k,p(-.322,2.819),p(.322,2.819),p(.322,3.311),p(-.322,3.311),16+2*i+j)
      k.steel.pipe(f.at(t-s*.026,rise(d)-.03,d),f.at(t-s*.026,2.814,d),.024,.024,shadow,6,false)
    }
  }
}

export function addOuterStops(data:Scenery,k:Kit,basis:(a:Point,b:Point)=>Frame,label:Plate){
  for(const [i,bay] of bays.entries()){
    if(!matches(data,bay))continue
    const {step:[a,b],x,z,inset,spans}=bay
    const scale=inset/Math.hypot(a,b)
    const p:Point=[x+b*scale,z-a*scale]
    const f=basis(p,[p[0]+a,p[1]+b])
    apron(k,f);canopy(k,f,spans,i);plates(k,f,i,label)
  }
}
