/** C15 / C16, Nam Van. Footprint © OpenStreetMap contributors, ODbL 1.0.
 * Vertical dimensions and framing are estimates. See design/roma/lusophone.md. */
import {DoubleSide,Group,Mesh,MeshStandardMaterial,ShapeUtils,Vector2,type Vector3} from 'three'
import {residentWalls} from '../city/footprint.ts'
import type {Obstacle} from '../sim/physics.ts'
import type {Building,Point} from '../world/types.ts'
import {Form,type V} from './furnish-form.ts'

const id=552850820
const plan:Point[]=[
  [-1590.47,145.91],[-1618.59,161.52],[-1612.72,207.71],[-1607.38,249.76],[-1586.82,248.7],
  [-1584.11,245.23],[-1575.92,244.8],[-1573.15,243.79],[-1570.95,241.97],[-1568.04,238.47],
  [-1566.64,236.89],[-1565.44,235.79],[-1563.17,235.3],[-1535.21,233.7],[-1531.85,233.58],
  [-1527.64,234.25],[-1509.4,246.19],[-1492.12,245.39],[-1486.05,249.04],[-1445.98,249.09],
  [-1435,195.32],[-1554.37,146.41],[-1557.84,145.27],[-1560.97,145.14],[-1563.58,146.23],
  [-1565.25,148.68],[-1566.05,151.77],[-1565.36,157.25],[-1569.86,157.9],[-1574.85,158.62],
  [-1577.1,150.71],[-1579.16,147.83],[-1581.24,145.67],[-1583.73,144.53],[-1586.66,144.47],
]
function verified(b:Building){
  return b.kind==='yes'&&b.base===0&&b.height===null&&b.levels===null&&b.heightSource==='unknown'&&
    b.zh==='中國與葡語國家商貿合作服務平台綜合體'&&
    b.pt==='Complexo da Plataforma de Serviços para a Cooperação Comercial entre a China e os Países de Língua Portuguesa'&&
    b.points.length===plan.length&&b.points.every(([x,z],i)=>x===plan[i][0]&&z===plan[i][1])
}
const stone=0xe4ddcf,soffit=0xa39f97,silver=0xb4c3c8,iron=0x394a54,blue=0x517688,slate=0x314954
const office=19.25,hall=13.08,link=8.24,base=-.035
const height=(i:number)=>i<6||i>=29?office:i===27||i===28?link:hall
const line=([x,z]:Point,[a,b]:Point)=>{
  const n=Math.hypot(a-x,b-z),u=(a-x)/n,v=(b-z)/n
  // Positive depth is measured inwards from the clockwise mapped perimeter.
  const p=(t:number,h:number,d=0):V=>[x+u*t+v*d,h,z+v*t-u*d]
  const face=(f:Form,l:number,r:number,y:number,h:number,d:number,color:number,gain=1)=>
    f.quad(p(l,y,d),p(r,y,d),p(r,h,d),p(l,h,d),color,gain)
  const returns=(f:Form,l:number,r:number,y:number,h:number,d:number,w:number,c:number)=>{
    f.quad(p(l,y,d),p(l,y,w),p(l,h,w),p(l,h,d),c,.84)
    f.quad(p(r,y,w),p(r,y,d),p(r,h,d),p(r,h,w),c,.88)
    f.quad(p(l,h,d),p(r,h,d),p(r,h,w),p(l,h,w),c,1.04)
    f.quad(p(l,y,w),p(r,y,w),p(r,y,d),p(l,y,d),c,.68)
  }
  const box=(f:Form,l:number,r:number,y:number,h:number,d:number,w:number,c:number)=>{
    face(f,l,r,y,h,d,c);returns(f,l,r,y,h,d,w,c);face(f,r,l,y,h,w,c,.79)
  }
  const solid=(l:number,r:number,y:number,h:number,d:number,w:number):Obstacle=>{
    const [cx,,cz]=p((l+r)/2,0,(d+w)/2)
    return {x:cx,z:cz,width:r-l,depth:w-d,base:y,height:h-y,yaw:Math.atan2(-v,u)}
  }
  return {n,p,face,box,returns,solid,u,v}
}
const sides=plan.map((q,i)=>line(q,plan[(i+1)%plan.length]))
// A continuous, mitred limestone face sits 24 mm behind the joint trims.
const joints=sides.map(({u,v},i)=>{
  const prev=sides[(i+sides.length-1)%sides.length]
  return .024*(prev.v*u-prev.u*v)/(1+u*prev.u+v*prev.v)
})
type Work={body:Form,glass:Form,wave:Form,ribs:Form,fine:Form,colliders:Obstacle[]}
type Cut=[left:number,right:number,sill:number,head:number,inset:number,bay:number,tint?:number]

// Partition each elevation at the actual openings, with no filler wall
// behind glazing or across the covered gallery. Frame widths are in metres.
function wall(k:Work,i:number,cuts:Cut[]=[]){
  const {p,n,face,returns,box}=sides[i],top=height(i)
  const outer=(x:number)=>x===0?joints[i]:x===n?n-joints[(i+1)%plan.length]:x
  const xs=[...new Set([0,n,...cuts.flatMap(c=>[c[0],c[1]])])].sort((a,b)=>a-b)
  for(let a=1;a<xs.length;a++){
    const l=xs[a-1],r=xs[a]
    const active=cuts.filter(c=>c[0]<=l&&c[1]>=r).sort((q,t)=>q[2]-t[2])
    let y=base
    const panel=(h:number)=>{
      if(h<=y)return
      const foot=Math.min(.42,h)
      if(y<foot)face(k.body,outer(l),outer(r),y,foot,.024,soffit)
      if(h>foot)face(k.body,outer(l),outer(r),Math.max(foot,y),h,.024,stone,1-.011*((i+a)%3))
      y=h
    }
    for(const [,,sill,head] of active){panel(sill);y=head}
    panel(top)
  }
  for(const [l,r,b,h,d,bay,tint=slate] of cuts){
    returns(k.body,l,r,b,h,d,.024,stone)
    const count=Math.max(1,Math.round((r-l)/bay)),step=(r-l)/count
    for(let j=0;j<count;j++){
      const a=l+j*step,z=a+step
      const shade=.88+.034*((i+3*j)%7)
      const v=k.glass.vertex(p(a,b,d),tint,shade*.61)
      k.glass.vertex(p(z,b,d),tint,shade*.61)
      k.glass.vertex(p(z,h,d),tint,shade*1.47)
      k.glass.vertex(p(a,h,d),tint,shade*1.47)
      k.glass.tri(v,v+1,v+2);k.glass.tri(v,v+2,v+3)
      if(j>0)box(k.ribs,a-.038,a+.038,b,h,d-.09,d-.012,h-b>3?iron:silver)
    }
    if(h-b>3.5)for(let y=b+1.82;y<h-.27;y+=1.82)
      box(k.ribs,l,r,y-.034,y+.034,d-.072,d-.008,iron)
    for(const y of [b+.045,h-.045])box(k.fine,l,r,y-.042,y+.042,d-.102,d-.02,silver)
  }
  // Stagger the fine stone courses over solid wall segments only.
  for(let y=.77;y<top-.1;y+=.74){
    let x=.042
    for(const [a,b] of cuts.filter(c=>c[2]<y+.019&&c[3]>y).sort((a,b)=>a[0]-b[0])){
      if(a>x)face(k.fine,x,a,y,y+.019,0,0xaea99f)
      x=b
    }
    if(x<n-.042)face(k.fine,x,n-.042,y,y+.019,0,0xaea99f)
  }
}

function offices(k:Work){
  // The tower-facing side has three continuous recessed office strips
  // between two limestone ends. The garage opening at vertex 2 stays shut.
  for(const i of [1,2]){
    const {n,box}=sides[i],l=i===1?14.15:.22,r=i===1?n-.22:n-9.35
    const cuts:Cut[]=[[i===1?n-6.3:.18,i===1?n-.18:6.82,.12,4.09,.14,1.47,0x23333a]]
    for(const y of [5.31,9.54,13.77])cuts.push([l,r,y,y+3.52,.56,1.58,0x41656e])
    wall(k,i,cuts)
    for(const y of [5.11,9.34,13.57,17.38])box(k.body,l,r,y,y+.15,.026,.54,iron)
    for(let x=l+3.72;x<r-.38;x+=5.48)box(k.ribs,x-.069,x+.069,5.31,17.29,.102,.35,silver)
    for(let j=1;j<8;j++){
      const y=.25+j*.44
      box(k.fine,cuts[0][0],cuts[0][1],y,y+.081,.032,.113,iron)
    }
  }
  const north:Cut[]=[[.16,5.38,.19,18.1,.79,1.15,0x516f7a]]
  for(const y of [6.42,10.72,15.02])north.push([8.74,29.5,y,y+1.19,.42,1.01])
  wall(k,0,north)
  for(let j=0;j<4;j++){
    const y=4.48+4.14*j
    sides[0].box(k.body,.18,5.31,y,y+.24,.068,.73,soffit)
    sides[0].face(k.glass,.22,5.27,y+.24,y+1.16,.13,0x849ea9)
  }
  for(const i of [3,4,5]){
    const n=sides[i].n
    wall(k,i,i===4?[]:[[.66,n-.71,6.17,7.36,.33,1.18],[.66,n-.71,10.49,11.68,.33,1.18],
      [.66,n-.71,14.81,16,.33,1.18]])
  }
  for(let i=29;i<35;i++)wall(k,i,i===29?[[.76,6.86,13.65,14.96,.24,1.05]]:[])
}

// The two cylindrical piers support the elevated glass gallery seen from
// NAPE. The ground floor recedes by 3.4 m with matching walkable collision.
const arcade={l:7.4,r:47.8,b:4.63,d:3.4}
function easternGallery(k:Work){
  const {l,r,b,d}=arcade,e=sides[19]
  wall(k,19,[[l,r,base,b,d,2.1,0x27393f],[6.39,49.33,9.09,12.54,.22,1.72,0x46616e],
    [39.47,47.7,6.03,6.81,.27,1.09]])
  for(const x of [12,43]){
    const p=e.p(x,0,1)
    k.body.column(p[0],p[2],[[base,.59],[.24,.59],[.29,.52],[4.39,.52],[b,.65]],0xdad8ce,14)
    k.colliders.push(e.solid(x-.5,x+.5,0,b,.5,1.5))
  }
  k.colliders.push(e.solid(-.025,l,0,b,-.01,.13),e.solid(r,e.n+.025,0,b,-.01,.13),
    e.solid(l-.012,r+.012,0,b,d-.01,d+.13),e.solid(l-.01,l+.13,0,b,0,d),e.solid(r-.13,r+.01,0,b,0,d),
    e.solid(l,r,b,b+.24,0,d))
  for(const y of [8.9,12.54])e.box(k.body,6.24,49.49,y,y+.15,-.39,.27,iron)
  for(let j=0;j<=25;j++){
    const x=6.43+j*1.714
    e.box(k.ribs,x-.046,x+.046,9.08,12.57,-.24,.063,iron)
    e.box(k.ribs,x-.065,x+.065,12.72,12.87,-.49,1.61,silver)
  }
  for(const y of [9.57,11.12])e.box(k.ribs,6.42,49.21,y,y+.064,.046,.176,silver)
  for(let j=1;j<6;j++)e.box(k.fine,39.47,47.7,6.03+.125*j,6.07+.125*j,.075,.24,iron)
  wall(k,18,[[1.22,20.9,1.05,2.46,.33,1.39],[24.8,36.36,1.05,2.46,.34,1.2],
    [23.23,36.7,7.94,9.16,.44,1.2],[21.44,34.63,10.31,11.45,.47,1.22]])
  wall(k,17)
  wall(k,16,[[1.1,15.84,.82,9.89,.34,1.9,blue]])
  wall(k,20,[[.85,31.4,9.31,11.24,.4,1.93],[40.4,67.18,9.31,11.24,.4,1.87],
    [68.42,92.41,1.32,2.65,.32,1.72],[95.73,121.5,1.32,2.65,.32,1.7],
    [100.44,126.52,9.23,10.68,.43,1.46]])
  for(let i=21;i<=26;i++)wall(k,i)
}

// Ordinary pentagonal overhangs project poorly from street level. Use a
// continuous wave over the concave drop-off, following the surveyed bends
// in plan and lofting the underside, two edge lips and roof separately.
function entrance(k:Work){
  const front=sides[12],mid=front.n/2,span=front.p(mid,0)
  const {u,v}=front
  const strip=(a:V,depth:number,h:number):V=>[a[0]-v*depth,h,a[2]+u*depth]
  const along=(a:V)=>(a[0]-span[0])*u+(a[2]-span[2])*v
  const crest=(s:number)=>5.51+2.51*Math.cos(Math.min(1,Math.abs(s)/22)*Math.PI/2)**2+
    .62*Math.sin(Math.max(0,Math.abs(s)-22)*.119)**2
  const width=(s:number)=>2.31+2.57*Math.exp(-.0018*s*s)
  for(let i=6;i<=15;i++){
    const {n,p,box}=sides[i]
    wall(k,i,[[.063,n-.063,.82,10.38,.154,1.86,0x62889e]])
    const count=Math.ceil(n/1.35)
    for(let j=0;j<count;j++){
      const left=p(n*j/count,0),right=p(n*(j+1)/count,0)
      const a=along(left),b=along(right),y=crest(a),h=crest(b),dl=width(a),dr=width(b)
      const l=(t:number,e=0)=>strip(left,dl*t,y+e)
      const r=(t:number,e=0)=>strip(right,dr*t,h+e)
      k.wave.quad(l(0,.34),l(1,.34),r(1,.34),r(0,.34),0x99b3bb)
      k.wave.quad(l(0),r(0),r(1),l(1),0x445660)
      k.wave.quad(l(0),l(0,.34),r(0,.34),r(0),iron)
      for(const [lo,hi,tint] of [[0,.15,silver],[.15,.207,iron],[.207,.34,0xd2dcdf]])
        k.wave.quad(l(1,lo),r(1,lo),r(1,hi),l(1,hi),tint)
      if(i===6&&j===0)k.wave.quad(l(0),l(1),l(1,.34),l(0,.34),silver)
      if(i===15&&j===count-1)k.wave.quad(r(1),r(0),r(0,.34),r(1,.34),silver)
      k.ribs.pipe(l(0,-.065),l(1,-.065),.085,.085,iron,5,false)
      for(let row=0;row<3;row++){
        const q=row/3,w=(row+1)/3
        k.fine.pipe(l(q,-.06),r(q,-.06),.057,.057,iron,4,false)
        k.fine.pipe(l(j%2?q:w,-.041),r(j%2?w:q,-.041),.044,.044,iron,4,false)
      }
      // Approximate just the overhead skin, never the ground under it.
      // The south normal is shared across the sweep, even over the returns.
      const c=l(.5),e=r(.5)
      k.colliders.push({x:(c[0]+e[0])/2,z:(c[2]+e[2])/2,base:Math.min(y,h)-.12,
        height:.48+Math.abs(y-h),yaw:Math.atan2(-v,u),width:b-a+.023,
        depth:Math.max(dl,dr)+Math.abs((right[2]-left[2])*u-(right[0]-left[0])*v)})
    }
    if(i!==12)continue
    // Four pairs of aluminium-framed entrance doors, with independent
    // jambs and pulls. No photographic graphics or event decals.
    for(const center of [3.06,10.96,17.05,24.95]){
      for(const x of [center-1.78,center+1.78])box(k.body,x-.12,x+.12,.82,4.07,.012,.147,silver)
      box(k.body,center-1.89,center+1.89,3.86,4.07,.012,.147,silver)
      for(const x of [center-.058,center+.058])box(k.ribs,x-.033,x+.033,.83,3.84,.021,.14,silver)
      for(const x of [center-.207,center+.207]){
        k.fine.pipe(p(x,1.51,.034),p(x,2.39,.034),.024,.024,0xd4c8a8,6)
        for(const t of [1.51,2.39])k.fine.pipe(p(x,t,.034),p(x,t,.142),.022,.022,silver,6,false)
      }
    }
  }
  // A distinct, lower, straight canopy faces the northern pedestrian spur.
  for(const i of [27,28]){
    const e=sides[i]
    wall(k,i,[[.11,e.n-.11,.18,7.7,.16,1.04,0x344d5b]])
    e.box(k.wave,0,e.n,7.82,8.13,-2.86,.025,0x93a8b3)
    for(let j=0;j<5;j++){
      const x=.06+j*(e.n-.12)/5
      e.box(k.ribs,x-.05,x+.05,7.68,7.83,-2.83,0,iron)
    }
    k.colliders.push(e.solid(0,e.n,7.68,8.13,-2.86,0))
  }
}

function roof(k:Work){
  // The atrium is lower than the two adjoining masses. Keep the actual
  // north notch open, even on the permanent distant silhouette.
  const cap=(loop:Point[],h:number,c:number)=>{
    const verts=loop.map(([x,z])=>k.body.vertex([x,h,z],c))
    for(const [a,b,d] of ShapeUtils.triangulateShape(loop.map(([x,z])=>new Vector2(x,z)),[]))
      k.body.tri(verts[a],verts[d],verts[b])
  }
  cap([...plan.slice(29),...plan.slice(0,7)],office,0xb8b6ae)
  cap(plan.slice(6,28),hall,0xbcbdb8)
  cap([plan[27],plan[28],plan[29],plan[6]],link,0x7c909c)
  const flank=line(plan[6],plan[29]),other=line(plan[27],plan[6])
  flank.face(k.body,0,flank.n,link,office,0,stone)
  other.face(k.body,0,other.n,link,hall,0,stone)
  for(const [a,b] of [[6.18,29.1],[47.3,73]]){
    flank.face(k.glass,a,b,14.8,16.01,-.015,slate)
    for(let x=a+.28;x<b;x+=1.31)flank.box(k.ribs,x-.035,x+.035,14.8,16.01,-.12,-.035,silver)
  }
  const skylight=(s:number,r:number):V=>{
    const q=flank.p(flank.n*s,link),t=other.p(other.n*(1-s),link)
    const h=link+.07+s*(1-Math.abs(2*r-1))*1.14
    return [q[0]*(1-r)+t[0]*r,h,q[2]*(1-r)+t[2]*r]
  }
  for(let j=0;j<25;j++){
    const a=.032+j*.962/25,b=.032+(j+1)*.962/25
    for(const r of [0,.5]){
      k.glass.quad(skylight(a,r),skylight(b,r),skylight(b,r+.5),skylight(a,r+.5),0x7894a3)
      k.ribs.pipe(skylight(a,r),skylight(a,r+.5),.045,.045,silver,5,false)
    }
  }
  // Standing seams stop inside the roof. The taller, set-back plant
  // enclosure stays on the western slab, clear of the glass link.
  for(let i=0;i<29;i++){
    const d=5+i*1.67
    sides[20].box(k.ribs,12.6,104.3,hall+.006,hall+.086,d,d+.063,0xa0a5a3)
  }
  sides[1].box(k.body,21,34.72,office,20.83,9.24,15.01,0xb9bab5)
  for(let j=0;j<6;j++){
    const h=office+.16+j*.22
    sides[1].box(k.fine,21.28,34.49,h,h+.105,9.14,9.237,iron)
  }
}

export function createLusophone(buildings:readonly Building[]){
  const root=new Group(),claimed=new Set<number>(),colliders:Obstacle[]=[]
  root.name='南灣 · 中國與葡語國家商貿合作服務平台綜合體'
  const records=buildings.filter(b=>b.id===id)
  let glazing:MeshStandardMaterial|undefined,cladding:MeshStandardMaterial|undefined
  let ribs:Mesh|undefined,fine:Mesh|undefined,disposed=false
  if(records.length&&records.every(verified)){
    claimed.add(id)
    const walls=residentWalls([records[0]],claimed)[0].walls
    for(const [i,w] of walls.entries()){
      // residentWalls keeps the tagged height source as estimated. Only
      // this private copy gets the different extents of the two wings.
      const bottom=i===19?arcade.b:0
      colliders.push({...w,base:bottom,height:height(i)-bottom})
    }
    const k={body:new Form(),wave:new Form(),glass:new Form(),ribs:new Form(),fine:new Form(),colliders}
    offices(k);easternGallery(k);entrance(k);roof(k)
    const add=(form:Form,title:string,roughness:number,metalness:number,cast=true)=>{
      const m=new Mesh(form.geometry(),new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness,metalness}))
      m.name='中葡 · '+title;m.castShadow=cast;m.receiveShadow=true
      root.add(m)
      return m
    }
    cladding=add(k.body,'石材雙翼與架空層',.78,.04).material
    glazing=add(k.glass,'幕牆及廊窗',.235,.42).material
    glazing.emissive.setHex(0xffd5a5);glazing.emissiveIntensity=.004
    add(k.wave,'波形雨篷與北簷',.36,.56)
    ribs=add(k.ribs,'簷樑及分格',.43,.53,false)
    fine=add(k.fine,'門扇與簷下格構',.52,.32,false)
    ribs.visible=fine.visible=false
  }
  return Object.assign(root,{claimed:claimed as ReadonlySet<number>,colliders,
    update(camera:Vector3,night:number,wet:number){
      if(disposed||!glazing||!cladding||!ribs||!fine)return
      const d=Math.hypot(Math.max(-1618.59-camera.x,camera.x+1435,0),Math.max(144.47-camera.z,camera.z-249.76,0))
      ribs.visible=d<(ribs.visible?381:345)
      fine.visible=d<(fine.visible?118:102)
      cladding.roughness=.78-.21*wet
      glazing.roughness=.235-.094*wet
      glazing.envMapIntensity=1.56-.51*night
      glazing.emissiveIntensity=.004+.119*night
    },
    dispose(){
      if(disposed)return
      disposed=true
      for(const m of root.children)if(m instanceof Mesh){m.geometry.dispose();m.material.dispose()}
      root.removeFromParent();root.clear();colliders.length=0
    },
  })
}
