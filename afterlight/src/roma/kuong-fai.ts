/** Alameda · w347053145. © OpenStreetMap contributors, ODbL 1.0.
 * See design/roma/kuong-fai.md for the visible and inferred elevations. */
import {DoubleSide,Group,Mesh,MeshStandardMaterial,type Vector3} from 'three'
import {residentWalls} from '../city/footprint.ts'
import {distance,type Building,type Point} from '../world/types.ts'
import {Form,type V} from './furnish-form.ts'
import {roomKinds,type Rooms} from '../city/rooms.ts'

const id=347053145
const plan:Point[]=[[-235.71,5.44],[-239.15,5.5],[-278.15,6.12],[-277.02,61.32],[-239.4,60.71],[-234.58,60.63]]
function verified(b:Building){
  return b.zh==='光輝集團商業中心'&&b.pt==='Centro Comercial do Grupo Brilhantismo'&&
    b.kind==='office'&&b.base===0&&b.levels===21&&b.height===86.7&&b.heightSource==='height'&&
    b.points.length===plan.length&&b.points.every(([x,z],i)=>x===plan[i][0]&&z===plan[i][1])
}

const rose=0xcca8a1,pearl=0xe1c5b8,shadow=0x885f59,granite=0xa58179,brass=0xb3977f
const bronze=0x524346,deep=0x292f35,slate=0x677786,aluminium=0x8e9391
const podium=8.48,step=4.04,crown=podium+19*step,skin=.062
type Layer={stone:Form;glass:Form;metal:Form;fine:Form}

// The two address nodes lie within 5 mm of the long chords. The skin is
// recessed by at least 25 mm. Collision keeps both original subdivisions.
const corners=[plan[0],plan[2],plan[3],plan[5]]
const sides=corners.map((a,i)=>{
  const b=corners[(i+1)%4],n=distance(a,b)
  return {x:a[0],z:a[1],n,u:(b[0]-a[0])/n,v:(b[1]-a[1])/n}
})
const joints=sides.map(({u,v},i)=>{
  const p=sides[(i+3)%4]
  return (p.v*u-p.u*v)/(1+u*p.u+v*p.v)
})
function wall(i:number){
  const {x,z,n,u,v}=sides[i]
  function at(t:number,y:number,d:number):V{
    if(t===0)t=joints[i]*d
    else if(t===n)t=n-joints[(i+1)%4]*d
    return [x+t*u+d*v,y,z+t*v-d*u]
  }
  function face(f:Form,l:number,r:number,b:number,h:number,d:number,c:number,g=1){
    f.quad(at(l,b,d),at(r,b,d),at(r,h,d),at(l,h,d),c,g)
  }
  // Positive depth runs inwards. Both ends of a corner turn on the
  // mitre, so the return of one slab never protrudes through its neighbour.
  function slab(f:Form,l:number,r:number,b:number,h:number,d:number,w:number,c:number){
    const p=at(l,b,d),q=at(r,b,d),a=at(r,h,d),s=at(l,h,d)
    const j=at(l,b,w),k=at(r,b,w),m=at(r,h,w),o=at(l,h,w)
    f.quad(p,q,a,s,c)
    if(l!==0)f.quad(j,p,s,o,c,.74)
    if(r!==n)f.quad(q,k,m,a,c,.82)
    f.quad(p,j,k,q,c,.58);f.quad(s,a,m,o,c,1.06)
  }
  return {at,face,slab,n}
}
type Side=ReturnType<typeof wall>

// The addresses are mapped nodes. This understated cast plate and its
// three hand-drawn numerals are wayfinding art, not a replica of signage.
const numbers={
  5:[[.81,.98],[.19,.98],[.13,.54],[.37,.61],[.58,.61],[.77,.54],[.86,.4],[.86,.24],[.75,.1],[.57,.03],[.35,.03],[.16,.11],[.09,.19]],
  0:[[.5,.98],[.27,.94],[.15,.82],[.1,.65],[.1,.35],[.15,.18],[.27,.06],[.5,.02],[.73,.06],[.85,.18],[.9,.35],[.9,.65],[.85,.82],[.73,.94],[.5,.98]],
  6:[[.82,.86],[.64,.97],[.39,.96],[.21,.84],[.12,.62],[.11,.32],[.2,.13],[.37,.03],[.63,.03],[.8,.12],[.88,.29],[.83,.46],[.67,.57],[.46,.6],[.25,.55],[.12,.42]],
}
function address(e:Side,f:Form,x:number,last:5|6){
  const {at,slab,face}=e
  slab(f,x-.614,x+.614,3.432,4.22,.236,.36,brass)
  face(f,x-.581,x+.581,3.476,4.157,.22,bronze)
  for(const h of [3.512,4.111])face(f,x-.535,x+.535,h,h+.013,.21,brass)
  for(const [index,digit] of ([5,0,last] as const).entries()){
    const path=numbers[digit]
    const rims=path.map(([u,v],j)=>{
      const a=path[Math.max(0,j-1)],b=path[Math.min(path.length-1,j+1)]
      const dx=(b[0]-a[0])*.274,dy=(b[1]-a[1])*.429,length=Math.hypot(dx,dy)
      const p=x+.323*(index-1)+.274*(u-.5),y=3.595+.429*v
      const edge=(sign:number,d:number)=>at(p+sign*.023*dy/length,y-sign*.023*dx/length,d)
      return [edge(-1,.196),edge(1,.196),edge(-1,.22),edge(1,.22)]
    })
    for(let j=1;j<rims.length;j++){
      const [a,b,c,d]=rims[j-1],[p,q,r,t]=rims[j]
      f.quad(a,b,q,p,0xf2dfb8)
      f.quad(c,a,p,r,brass,.75);f.quad(b,d,t,q,brass)
    }
  }
}

function street(k:Layer,e:Side,i:number,count:number,rooms?:Rooms){
  const {n,slab,face}=e,{stone,glass,metal,fine}=k
  if(i===1){
    // Retain the party wall; no lobby or retail-facing detail here.
    face(stone,0,n,0,podium,skin,granite)
    return
  }
  const span=n/count
  // Keep the complete Porto address clear of the return column.
  const station=(j:number)=>j*span-(i===2&&j===count-1?.84:0)
  for(let j=0;j<=count;j++){
    const l=j===0?0:station(j)-.42,r=j===count?n:station(j)+.42
    slab(stone,l,r,0,4.22,skin,1.33,granite)
    slab(stone,l,r,4.79,podium,skin,.58,rose)
    face(fine,l,r,.04,.46,.044,bronze)
    for(const y of [.52,1.45,2.38,3.31,5.66,6.65,7.64])face(fine,l,r,y,y+.023,.041,shadow)
    if(j===count)break
    const right=station(j+1)-.42
    const lobby=i===3&&(j===count/2||j===count/2-1)
    const corner=(i===0&&j===0)||(i===2&&j===count-1)
    const door=lobby||corner
    const d=lobby?1.26:corner?.96:.77
    // Neutral recessed glazing and plinth. No invented brand, driveway or shop.
    slab(stone,r,right,0,door?.095:.35,.21,d,bronze)
    // Two sides meet at a corner: only the longer views there are open to look into.
    if(rooms&&!(i===3&&(j===0||j===count-1)))rooms.add(e.at,r,right,door?.095:.12,4.22,d+.004,4.4,lobby?'lifts':roomKinds[(j*3+i*5)%roomKinds.length]!,i*31+j)
    else{
      face(glass,r,right,door?.095:.35,3.24,d,lobby?0x425862:0x384952)
      face(glass,r,right,3.24,4.22,d,0x65747b)
    }
    slab(metal,r,right,3.17,3.28,d-.16,d,brass)
    slab(fine,r,right,3.33,3.39,d-.09,d,bronze)
    for(let a=1;a<=3;a++){
      const x=r+(right-r)*a/4
      slab(metal,x-.047,x+.047,door?.095:.35,4.22,d-.114,d,bronze)
      face(fine,x-.017,x+.01,.36,3.15,d-.121,brass)
    }
    const mid=(r+right)/2
    for(let a=0;a<4;a++){
      const l=r+(right-r)*a/4+.074,h=r+(right-r)*(a+1)/4-.074
      // Etched safety strips, brushed kickplates and a separate edge bead.
      face(fine,l,h,1.244,1.303,d-.024,0x98a9a9)
      face(fine,l,h,1.337,1.356,d-.024,0x9eadab)
      face(fine,l,h,door?.16:.38,door?.284:.445,d-.025,aluminium)
      face(fine,l,h,3.035,3.076,d-.044,brass)
    }
    if(door){
      for(const s of [-1,1]){
        const x=mid+s*(right-r)*.25
        slab(fine,x-.082,x+.082,.096,3.174,d-.188,d-.11,brass)
        face(fine,x-.027,x+.027,.132,3.146,d-.195,bronze)
      }
      for(const sign of [-1,1]){
        const x=(r+right)/2+sign*.15
        slab(fine,x-.025,x+.025,.75,1.78,d-.19,d-.11,brass)
        for(const y of [.81,1.68])slab(fine,x-.02,x+.02,y,y+.034,d-.11,d,brass)
      }
    }
    face(stone,r,right,4.79,5.55,.41,deep)
    for(let a=0;a<6;a++){
      const y=4.82+a*.122
      slab(fine,r,right,y,y+.052,.284,.41,aluminium)
    }
    face(glass,r,right,5.55,7.94,.52,0x596d76)
    slab(stone,r,right,7.94,podium,.14,.52,rose)
    for(let a=1;a<5;a++){
      const x=r+(right-r)*a/5
      slab(metal,x-.032,x+.032,5.55,7.94,.414,.52,bronze)
    }
    slab(metal,r,right,5.51,5.62,.21,.51,brass)
  }
  if(i===0)address(e,fine,distance(plan[0],plan[1]),6)
  if(i===2)address(e,fine,distance(plan[3],plan[4]),5)
  slab(stone,0,n,4.22,4.79,skin,1.34,granite)
  face(metal,0,n,4.245,4.34,.036,brass)
  face(fine,0,n,4.49,4.52,.034,shadow)
}

function tower(k:Layer,e:Side,i:number,count:number){
  const {n,slab,face}=e,{stone,glass,metal,fine}=k
  const span=n/count,wing=i===3||i===1?2:1
  const colours=[0x536f7e,0x627b85,0x5e7886,0x6f8994,0x597382]
  for(let j=0;j<=count;j++){
    const l=j===0?0:j*span-.29,r=j===count?n:j*span+.29
    slab(stone,l,r,podium,crown,skin,.51,rose)
    face(metal,l,l+.067,podium,crown,.045,pearl)
    face(metal,r-.045,r,podium,crown,.044,shadow)
    if(j===count)break
    const right=(j+1)*span-.29
    const ribbon=j<wing||j>=count-wing
    const rear=i===1
    const d=ribbon?.424:.492
    const low=rear?13.6:podium
    if(rear)slab(stone,r,right,podium,low,.13,d,granite)
    // Broad central vertical lights, low spandrel windows towards
    // both corners, then a continuous double-height glazed head.
    for(let floor=rear?1:0;floor<19;floor++){
      const base=podium+floor*step,h=base+step
      const punched=ribbon&&floor<17
      const sill=Math.max(low,base+(punched?1.56:floor===17?.29:0))
      if(punched){
        slab(stone,r,right,Math.max(low,base),sill,.113,d,rose)
        face(metal,r,right,sill-.119,sill-.047,.098,pearl)
      }
      const hue=colours[(i+j*3)%colours.length]
      const shade=.78+.015*floor+.034*((floor*5+j*3+i)%4)
      face(glass,r,right,sill,h,d,hue,shade)
      if(!punched){
        face(metal,r,right,sill,sill+.107,d-.058,deep)
        face(metal,r,right,sill+.13,sill+.55,d-.038,slate,.74)
      }
      face(metal,r,right,h-1.02,h-.947,d-.055,bronze)
      if(floor<4){
        const x=r+(right-r)*.4
        face(fine,x+.09,x+.39,h-1.135,h-1.076,d-.023,aluminium)
        face(fine,r,right,h-.054,h-.027,d-.092,aluminium)
      }
    }
    const transom=podium+17*step
    slab(stone,r,right,transom-.64,transom+.29,.094,d,rose)
    for(let a=1;a<5;a++){
      const x=r+(right-r)*a/5
      // The pre-cast spandrels and top rail cover these continuous fins.
      slab(metal,x-.038,x+.038,low,crown,d-.11,d,deep)
    }
    for(const x of [r+.059,right-.059])face(metal,x-.046,x+.046,low,crown,d-.083,bronze)
  }
  slab(stone,0,n,crown,86.7,skin,.55,pearl)
  face(stone,0,n,crown+.21,crown+.95,.048,rose)
  face(metal,0,n,86.47,86.58,.042,brass)
}

export function createKuongFai(buildings:readonly Building[],rooms?:Rooms){
  const g=new Group(),claimed=new Set<number>()
  g.name='宋玉生廣場 · 光輝集團商業中心'
  const host=buildings.filter(b=>b.id===id)
  const colliders:ReturnType<typeof residentWalls>[number]['walls']=[]
  let glass:MeshStandardMaterial|undefined,stone:MeshStandardMaterial|undefined
  let metal:Mesh|undefined,fine:Mesh|undefined,released=false
  if(host.length&&host.every(verified)){
    claimed.add(id)
    colliders.push(...residentWalls([host[0]],claimed)[0].walls)
    const k={stone:new Form(),glass:new Form(),metal:new Form(),fine:new Form()}
    const roof=sides.map((_,i)=>{
      const e=wall(i),count=i%2===0?8:10
      street(k,e,i,count,rooms);tower(k,e,i,count)
      return e.at(0,86.7,.55)
    })
    k.stone.quad(roof[0],roof[1],roof[2],roof[3],0x8c8888)
    const mesh=(f:Form,name:string,roughness:number,metalness:number,shadow=false)=>{
      const m=new Mesh(f.geometry(),new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness,metalness}))
      m.name='光輝 · '+name;m.receiveShadow=true;m.castShadow=shadow;g.add(m)
      return m
    }
    stone=mesh(k.stone,'玫瑰石材及折角',.71,.095,true).material
    glass=mesh(k.glass,'分段玻璃',.225,.47,true).material
    glass.emissive.setHex(0xffdfc4);glass.emissiveIntensity=.004
    metal=mesh(k.metal,'豎框及橫檔',.39,.47)
    fine=mesh(k.fine,'百葉及門具',.47,.43)
    fine.visible=metal.visible=false
  }
  return Object.assign(g,{claimed:claimed as ReadonlySet<number>,colliders,
    update(camera:Vector3,night:number,wet:number){
      if(released||!stone||!glass||!metal||!fine)return
      const d=Math.hypot(camera.x+256.366,camera.z-33.379)
      metal.visible=d<(metal.visible?393:358)
      fine.visible=d<(fine.visible?142:123)
      stone.roughness=.71-.216*wet
      glass.roughness=.225-.099*wet
      glass.envMapIntensity=1.48-.57*night
      glass.emissiveIntensity=.004+.096*night
    },
    dispose(){
      if(released)return
      released=true
      for(const m of g.children)if(m instanceof Mesh){m.geometry.dispose();m.material.dispose()}
      g.removeFromParent();g.clear();colliders.length=0
    },
  })
}
