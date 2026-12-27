/** New Orient Landmark Hotel, Avenida da Amizade. Survey rings © OpenStreetMap
 * contributors, ODbL 1.0. See design/roma/landmark-plaza.md for height inference. */
import {CanvasTexture,DataTexture,DoubleSide,Float32BufferAttribute,Group,Mesh,MeshStandardMaterial,
  ShapeUtils,SRGBColorSpace,Vector2,type BufferGeometry,type Vector3} from 'three'
import {residentWalls} from '../city/footprint.ts'
import {distance,type Building,type Point} from '../world/types.ts'
import type {Obstacle} from '../sim/physics.ts'
import {Form,type V} from './furnish-form.ts'

const podiumId=205784373,hotelId=205784375,top=77.8
const podium:Point[]=[
  [-334.73,-380.9],[-250.41,-381.23],[-249.92,-319.65],[-334.24,-319.32],[-334.39,-337.59],
]
const tower:Point[]=[
  [-325.95,-369.03],[-263.12,-369.18],[-263.03,-355.87],[-303.26,-355.79],
  [-309.31,-347.94],[-309.16,-322.3],[-325.65,-322.27],
]
function matches(b:Building,plan:Point[]){
  return b.kind==='yes'&&b.base===0&&b.height===top&&b.heightSource==='height'&&b.levels===null&&
    b.zh==='新東方置地酒店'&&b.pt===(b.id===podiumId?'New Orient Landmark Hotel':'')&&
    b.points.length===plan.length&&b.points.every(([x,z],i)=>x===plan[i][0]&&z===plan[i][1])
}

const eave=5.85,deck=18.4,transfer=23.4,roof=76.64
const pewter=0x797872,travertine=0xc5b699,iron=0x424146,porcelain=0xd6cec0,graphite=0x343239
const bronze=0x82624e,champagne=0xcba06c,shade=0x262630,slate=0x46484f
type Layers={stone:Form;glass:Form;ribs:Form;fine:Form;colliders:Obstacle[]}

// Both positive-XZ rings turn towards the interior. Intersect offset skins
// at the mitres instead of allowing elevated panels to cross the survey.
function frames(plan:Point[]){
  const axes=plan.map((a,i)=>{
    const b=plan[(i+1)%plan.length],n=distance(a,b)
    return {u:(b[0]-a[0])/n,v:(b[1]-a[1])/n,n}
  })
  const cuts=axes.map(({u,v},i)=>{
    const prev=axes[(i+axes.length-1)%axes.length]
    return (v*prev.u-u*prev.v)/(1+u*prev.u+v*prev.v)
  })
  return axes.map(({u,v,n},i)=>{
    const [x,z]=plan[i]
    const at=(t:number,y:number,d:number):V=>{
      if(t===0)t=d*cuts[i]
      else if(t===n)t-=d*cuts[(i+1)%axes.length]
      return [x+t*u-v*d,y,z+t*v+u*d]
    }
    const point=(t:number,d:number):Point=>{
      const [x,,z]=at(t,0,d)
      return [x,z]
    }
    const face=(f:Form,l:number,r:number,b:number,h:number,d:number,c:number,gain=1)=>
      f.quad(at(r,b,d),at(l,b,d),at(l,h,d),at(r,h,d),c,gain)
    const bar=(f:Form,l:number,r:number,b:number,h:number,d:number,w:number,c:number)=>{
      const a=at(l,b,d),s=at(r,b,d),p=at(r,h,d),q=at(l,h,d)
      const j=at(l,b,w),k=at(r,b,w),m=at(r,h,w),o=at(l,h,w)
      f.quad(s,a,q,p,c);f.quad(j,k,m,o,c,.64)
      f.quad(a,j,o,q,c,.81);f.quad(k,s,p,m,c,.75)
      f.quad(a,s,k,j,c,.62);f.quad(p,q,o,m,c,1.07)
    }
    const box=(t:number,d:number,width:number,depth:number,base:number,height:number):Obstacle=>{
      const [x,z]=point(t,d)
      return {x,z,width,depth,base,height,yaw:Math.atan2(-v,u)}
    }
    return {at,point,n,face,bar,box}
  })
}
const base=frames(podium),upper=frames(tower),front=base[2]
const left=13,right=59.5,depth=21.8
const bay=[front.point(left,0),front.point(left,depth),front.point(right,depth),front.point(right,0)]
const lobby=[...podium.slice(0,3),...bay,...podium.slice(3)]
// The short end above Amizade is cantilevered over a pair of deep piers.
const core=[...tower.slice(0,5),upper[4].point(upper[4].n-8.4,0),upper[6].point(8.4,0)]
const wing=[tower[5],tower[6],core[6],core[5]]
function cap(f:Form,outer:Point[],h:number,c:number,up:boolean,hole?:Point[]){
  const poly=(ring:Point[])=>ring.map(([x,z])=>new Vector2(x,z))
  const ids=[...outer,...(hole??[])].map(([x,z])=>f.vertex([x,h,z],c))
  for(const [a,b,d] of ShapeUtils.triangulateShape(poly(outer),hole?[poly(hole)]:[]))
    f.tri(ids[a],ids[up?d:b],ids[up?b:d])
}

function arcade(k:Layers){
  const {stone,glass,ribs,fine,colliders}=k
  const walls=frames(lobby)
  for(const [i,{n,face,bar}] of walls.entries()){
    // The common boundary with the commercial block is blind. The darker
    // side returns lead to the recessed glazed doors, behind the drop-off.
    if(i===1){face(stone,0,n,-.03,eave,.038,iron);continue}
    const back=i===4,side=i===3||i===5
    const nBays=Math.round(n/(back?3.1:5.2))
    face(stone,0,n,-.03,.36,.18,graphite)
    face(glass,0,n,.36,4.52,.18,back?0x64554a:side?0x38434a:0x415260)
    face(stone,0,n,4.52,eave,.18,back?bronze:iron)
    bar(stone,0,n,4.4,4.64,.054,.227,bronze)
    for(let j=0;j<nBays;j++){
      const t=n*(j+.5)/nBays,w=n/nBays
      if(j)bar(stone,t-w/2-.21,t-w/2+.21,.012,eave,.035,.28,back?bronze:pewter)
      bar(ribs,t-.052,t+.052,.35,4.42,.098,.194,champagne)
      bar(ribs,t-w/2+.21,t+w/2-.21,3.62,3.74,.08,.2,pewter)
      if(back&&j>=5&&j<=9){
        // Door leaves, recessed bronze stiles and metal pulls.
        face(glass,t-w/2+.23,t+w/2-.23,.03,3.61,.151,0x705c4b)
        for(const s of [-1,1]){
          const q=t+s*.21
          bar(fine,q-.024,q+.024,.87,1.88,.024,.067,champagne)
          for(const y of [.92,1.8])bar(fine,q-.02,q+.02,y,y+.045,.06,.158,bronze)
        }
      }
    }
    if(!back&&!side)for(let y=4.93;y<5.7;y+=.21)bar(fine,0,n,y,y+.045,.1,.2,pewter)
  }
  cap(stone,bay,eave,0x574239,false)
  colliders.push(front.box((left+right)/2,depth/2,right-left,depth,eave,.25))
  for(const t of [15.75,25.8,36,46.2,56.25]){
    const [x,z]=front.point(t,1.23)
    stone.column(x,z,[[0,.585],[.36,.585],[.64,.45],[4.97,.45],[5.56,.68],[eave,.68]],travertine,10)
    colliders.push(front.box(t,1.23,1.08,1.08,0,eave))
    for(const y of [.36,4.9])ribs.pipe([x,y,z],[x,y+.115,z],.59,.59,bronze,12)
    front.bar(ribs,t-.19,t+.19,5.36,5.86,1.23,depth,bronze)
    for(let d=3.5;d<depth-1;d+=3.54){
      front.bar(fine,t-.4,t+.4,5.28,5.43,d-.43,d+.43,bronze)
      front.bar(fine,t-.33,t+.33,5.23,5.3,d-.34,d+.34,0xffdb9c)
    }
  }
  // A plain hotel fascia. The closed gaming venue and historical advertisements
  // are deliberately absent. The through-route remains clear below.
  front.bar(stone,25.21,46.8,5.38,7.87,.052,.62,0x52372e)
  for(const y of [5.43,7.68])front.bar(ribs,25.29,46.72,y,y+.085,.021,.082,champagne)
}

function plinth(k:Layers){
  const {stone,glass,ribs,fine}=k
  cap(stone,podium,deck,0x928f85,true,core)
  for(const [i,{n,face,bar}] of base.entries()){
    const front=i===2,back=i===0
    if(i===1){face(stone,0,n,eave,deck,.038,iron);continue}
    const nBays=Math.round(n/(front?8.25:5.95))
    face(stone,0,n,eave,6.43,.31,graphite)
    for(const y of [6.43,10.72]){
      face(glass,0,n,y,y+2.94,.31,front?0x526776:0x55636c)
      face(stone,0,n,y+2.94,y+4.29,.31,front?iron:pewter)
      bar(stone,0,n,y+2.91,y+3.19,.073,.36,front?slate:travertine)
      bar(ribs,0,n,y+3.16,y+3.27,.057,.36,front?bronze:iron)
    }
    face(stone,0,n,15.01,deck,.31,back?pewter:0x999184)
    bar(stone,0,n,17.64,deck,.054,.39,travertine)
    for(let j=0;j<nBays;j++){
      const w=n/nBays,t=(j+.5)*w
      if(j){
        const l=t-w/2
        bar(stone,l-.33,l+.33,eave,17.71,.069,.35,front?graphite:iron)
        if(front)bar(ribs,l-.18,l+.18,8.09,17.6,.045,.087,bronze)
      }
      for(let v=-1;v<=1;v++)bar(ribs,t+v*w/4-.052,t+v*w/4+.052,6.4,15.02,.214,.33,iron)
      if(!back)for(let m=0;m<4;m++){
        const y=15.41+m*.51
        bar(fine,t-w/2+.38,t+w/2-.38,y,y+.083,.22,.33,pewter)
      }
    }
  }
  const end=upper[5]
  for(const t of [3.66,end.n-3.66]){
    end.bar(stone,t-.67,t+.67,deck,transfer,1.65,8.47,slate)
    end.bar(ribs,t-.43,t+.43,deck+.12,transfer-.16,1.59,1.69,pewter)
    k.colliders.push(end.box(t,5.06,1.34,6.82,deck,transfer-deck))
  }
  for(const {face,n,bar} of frames(core)){
    face(glass,0,n,deck,transfer,.055,0x484f55)
    for(let t=1;t<n-.4;t+=2.7)bar(ribs,t-.062,t+.062,deck,transfer,.018,.12,iron)
  }
  cap(stone,wing,transfer,0xaea38f,false)
}

function rooms(k:Layers){
  const {stone,glass,ribs,fine}=k
  const stride=(roof-transfer-.64)/16
  cap(stone,tower,roof,0x96938e,true)
  for(const [i,{n,face,bar}] of upper.entries()){
    const end=i===5,short=i===1||end,west=i===4||i===6,lit=i===2||i===3
    const bays=short?4:Math.round(n/3.54)
    const pane=lit?0x6d818b:west?0x41505d:0x566675
    bar(stone,0,n,transfer,transfer+.64,.035,.48,iron)
    for(let j=0;j<16;j++){
      const b=transfer+.64+stride*j
      const gain=(.8+.018*j)*(.98+.058*Math.sin(j*2.14+i))
      face(glass,0,n,b,b+stride*.77,.368,pane,gain)
      face(stone,0,n,b+stride*.77,b+stride,.368,lit?pewter:slate)
      bar(ribs,0,n,b+stride*.74,b+stride*.78,.242,.397,lit?0x9b9b92:iron)
      if(short||lit||west){
        // Horizontal lights behind the deep vertical fins.
        bar(fine,0,n,b+stride*.53,b+stride*.559,.308,.398,lit?pewter:graphite)
      }
    }
    for(let j=0;j<=bays;j++){
      const t=n*j/bays,corner=j===0||j===bays
      const principal=corner||j%4===2
      const w=corner?(short?2.53:.67):principal?(short?1.54:.465):.088
      const d=corner?.025:principal?.061:.201
      const l=Math.max(0,t-w),r=Math.min(n,t+w)
      const paint=corner?(lit?0xa39f95:graphite):principal?(lit||short?0xb7b2a6:0x69584d):iron
      bar(stone,l,r,transfer+.57,roof+.04,d,.435,paint)
      if(!principal)continue
      const toe=corner?(j===0?r-.12:l+.12):t
      bar(ribs,toe-.053,toe+.053,transfer+.52,roof+.08,.012,.25,lit?porcelain:bronze)
      for(let m=1;m<16;m++){
        const y=transfer+.64+stride*m
        bar(fine,l+.12,r-.12,y-.052,y+.037,.01,d+.027,corner?iron:pewter)
      }
    }
    // Set the roof line back intermittently, keeping 77.8 m as the peak.
    bar(stone,0,n,roof-.44,roof+.27,.074,.52,lit?pewter:graphite)
    const w=short?.21:lit?.27:.17
    bar(stone,w*n,n-w*n,roof+.24,top,.19,1.02,lit?0xaca69d:slate)
    for(let j=0;j<3;j++)bar(ribs,w*n+.14,n-w*n-.14,roof+.41+.22*j,roof+.49+.22*j,.162,.24,iron)
  }
}

function lettering(){
  if(typeof document==='undefined'){
    const t=new DataTexture(new Uint8Array([0,0,0,0]),1,1)
    t.needsUpdate=true;return t
  }
  const c=document.createElement('canvas')
  c.width=1024;c.height=128
  const p=c.getContext('2d')!
  p.textAlign='center';p.textBaseline='middle';p.fillStyle='#ffdfaa'
  p.font='bold 68px serif';p.fillText('新　東　方　置　地　酒　店',512,43,890)
  p.font='32px serif';p.fillText('N E W   O R I E N T   L A N D M A R K   H O T E L',512,100,928)
  const t=new CanvasTexture(c)
  t.colorSpace=SRGBColorSpace;t.anisotropy=4
  return t
}

export function createLandmarkPlaza(buildings:readonly Building[]){
  const g=new Group(),claimed=new Set<number>(),colliders:Obstacle[]=[]
  g.name='友誼大馬路 · 新東方置地酒店'
  const land=buildings.filter(b=>b.id===podiumId),roomsWing=buildings.filter(b=>b.id===hotelId)
  let stone:MeshStandardMaterial|undefined,glass:MeshStandardMaterial|undefined
  let ribs:Mesh|undefined,fine:Mesh|undefined,sign:Mesh<BufferGeometry,MeshStandardMaterial>|undefined,released=false
  // An incomplete or revised pair must fall back together. The connected
  // commercial block (205784466) keeps its own ownership and rendering.
  if(land.length&&roomsWing.length&&land.every(b=>matches(b,podium))&&roomsWing.every(b=>matches(b,tower))){
    claimed.add(podiumId);claimed.add(hotelId)
    const segment=(record:Building,points:Point[],base:number,height:number)=>{
      const shell={...record,points,base,height}
      colliders.push(...residentWalls([shell],claimed)[0].walls)
    }
    segment(land[0],lobby,0,eave)
    segment(land[0],podium,eave,deck)
    segment(roomsWing[0],core,deck,transfer)
    segment(roomsWing[0],tower,transfer,top)
    const k={stone:new Form(),glass:new Form(),ribs:new Form(),fine:new Form(),colliders}
    arcade(k);plinth(k);rooms(k)
    const mesh=(f:Form,name:string,roughness:number,metalness:number,cast=false)=>{
      const m=new Mesh(f.geometry(),new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness,metalness}))
      m.name='置地 · '+name;m.castShadow=cast;m.receiveShadow=true
      g.add(m);return m
    }
    stone=mesh(k.stone,'石柱與懸挑樓翼',.64,.155,true).material
    glass=mesh(k.glass,'煙灰玻璃',.263,.48,true).material
    glass.emissive.setHex(0xffd5ad);glass.emissiveIntensity=.002
    ribs=mesh(k.ribs,'銅色窗肋與廊架',.39,.49)
    fine=mesh(k.fine,'轉角百葉與門廊燈具',.44,.31)
    const plate=new Form()
    front.face(plate,27.8,44.2,5.58,7.63,.023,0xffffff)
    const label=mesh(plate,'酒店入口名牌',.49,.22)
    label.geometry.setAttribute('uv',new Float32BufferAttribute([0,0,1,0,1,1,0,1],2))
    label.material.map=lettering();label.material.alphaTest=.32
    label.material.emissive.setHex(0xffcf8e)
    sign=label
    sign.visible=ribs.visible=fine.visible=false
  }
  return Object.assign(g,{claimed:claimed as ReadonlySet<number>,colliders,
    update(camera:Vector3,night:number,wet:number){
      if(released||!stone||!glass||!ribs||!fine||!sign)return
      const d=Math.hypot(camera.x+292.33,camera.z+350.27)
      ribs.visible=d<(ribs.visible?425:390)
      fine.visible=sign.visible=d<(fine.visible?165:146)
      stone.roughness=.64-.19*wet
      glass.roughness=.263-.106*wet
      glass.envMapIntensity=1.39-.51*night
      glass.emissiveIntensity=.002+.071*night
      sign.material.emissiveIntensity=.02+.61*night
    },
    dispose(){
      if(released)return
      released=true
      for(const m of g.children)if(m instanceof Mesh){
        m.geometry.dispose();m.material.map?.dispose();m.material.dispose()
      }
      g.removeFromParent();g.clear();colliders.length=0
    },
  })
}
