/** 旅遊塔會展娛樂中心 • west-bank landmark, separate from the mast.
 * Metric rings © OpenStreetMap contributors, ODbL. See design/roma/tower-venue.md. */
import {CanvasTexture,DataTexture,DoubleSide,Float32BufferAttribute,Group,Mesh,MeshStandardMaterial,ShapeUtils,
  SRGBColorSpace,Vector2,type Texture,type Vector3} from 'three'
import type {Obstacle} from '../sim/physics.ts'
import {distance,mix,type Point} from '../world/types.ts'
import type {Scenery} from '../world/district.ts'
import {Form,tau,type V} from './furnish-form.ts'

const plan:Point[]=[
  [-1740.96,415.4],[-1740.37,404.89],[-1739.85,394.93],[-1738.78,377.49],
  [-1738.44,370.46],[-1743.57,369.66],[-1752.26,368.46],[-1765.1,364.41],
  [-1777.87,357.38],[-1787.99,349.88],[-1792.51,345.45],[-1795.99,342.03],
  [-1801.73,342.69],[-1810.83,343.74],[-1875.15,351.14],[-1869.62,363.78],
  [-1862.02,375.26],[-1852.67,387.98],[-1839.29,401.75],[-1827.45,413.46],
  [-1819.52,401.44],[-1805.14,414.85],[-1802.66,409.22],[-1790.56,414.8],
  [-1788.23,411.3],[-1771.54,415.56],[-1741.25,420.51],
]
// These five roads survive the worker's westward query. The venue is a
// multipolygon absent from the ordinary building list and claims no host ID.
const roads:[number,Point[]][]=[
  [372591209,[[-1739.85,394.93],[-1727.76,394.98],[-1721.56,393.96]]],
  [372591216,[[-1699.36,398.41],[-1702.9,403.33],[-1707.74,406.72],[-1715.75,408.66],[-1727.08,409.89],[-1738.66,410.21]]],
  [676039937,[[-1815.46,339.05],[-1798.18,355.38],[-1788.64,363.09],[-1778.7,369.36],[-1766.08,375.06],[-1753.78,379.33],[-1738.98,382.56]]],
  [676039938,[[-1738.98,382.56],[-1734.89,383.0]]],
  [751920627,[[-1718.02,403.42],[-1724.17,404.31],[-1740.37,404.89]]],
]
const steel=0x899496,shale=0x37424a,iron=0x293139,cream=0xe6dfd0
const smoke=0x536065,inox=0xc1c6c3,ivory=0xdbdcd1,dark=0x1e292e
const point=([x,z]:Point,y:number):V=>[x,y,z]
const mixP=(a:Point,b:Point,f:number):Point=>[mix(a[0],b[0],f),mix(a[1],b[1],f)]
const frame=(a:Point,b:Point)=>{
  const n=distance(a,b),dx=(b[0]-a[0])/n,dz=(b[1]-a[1])/n
  const at=(t:number,y:number,d=0):V=>[a[0]+dx*t-dz*d,y,a[1]+dz*t+dx*d]
  const flat=(t:number,d=0):Point=>[a[0]+dx*t-dz*d,a[1]+dz*t+dx*d]
  const face=(f:Form,l:number,r:number,y:number,h:number,d:number,c:number,gain=1)=>
    f.quad(at(l,y,d),at(r,y,d),at(r,h,d),at(l,h,d),c,gain)
  const box=(f:Form,l:number,r:number,lo:number,hi:number,s:number,v:number,c:number)=>{
    const p=at(l,lo,v),q=at(r,lo,v),u=at(r,hi,v),w=at(l,hi,v)
    const i=at(l,lo,s),j=at(r,lo,s),k=at(r,hi,s),m=at(l,hi,s)
    f.quad(p,q,u,w,c);f.quad(j,i,m,k,c,.72)
    f.quad(p,w,m,i,c,.85);f.quad(q,j,k,u,c,.85)
    f.quad(u,k,m,w,c,1.06);f.quad(p,i,j,q,c,.63)
  }
  return {n,at,flat,face,box,yaw:-Math.atan2(dz,dx)}
}
type Work={body:Form;glass:Form;lights:Form;mid:Form;near:Form;board:Form;uv:number[];colliders:Obstacle[]}
function fits(data:Scenery){
  return roads.every(([id,shape])=>{
    const r=data.roads.find(r=>r.id===id)
    return r?.width===3.8&&r.layer===0&&r.points.length===shape.length&&
      r.points.every(([x,z],i)=>shape[i][0]===x&&shape[i][1]===z)
  })&&data.buildings.some(b=>b.id===848977875&&b.points.length===10&&b.points[0][0]===-1879.06&&b.points[0][1]===352.35)
}
function cap(f:Form,poly:Point[],y:number,c:number,top=true){
  const v=poly.map(q=>f.vertex(point(q,y),c))
  for(const [i,j,k] of ShapeUtils.triangulateShape(poly.map(([x,z])=>new Vector2(x,z)),[])){
    if(top)f.tri(v[i],v[k],v[j]);else f.tri(v[i],v[j],v[k])
  }
}
function edgeLoop(poly:Point[],draw:(e:ReturnType<typeof frame>,i:number)=>void){
  for(let i=0;i<poly.length;i++)draw(frame(poly[i],poly[(i+1)%poly.length]),i)
}
function cover(f:Form,shape:Point[],lo:number,hi:number,c:number){
  cap(f,shape,lo,c,false);cap(f,shape,hi,c)
  edgeLoop(shape,({face,n})=>face(f,0,n,lo,hi,0,c))
}
function solid(w:Work,a:Point,b:Point,depth:number,height:number,base=0){
  const {n,yaw}=frame(a,b)
  w.colliders.push({x:(a[0]+b[0])*.5,z:(a[1]+b[1])*.5,width:n+.04,depth,yaw,height,base})
}

// One original event atlas on the six framed LED boards and the name band.
// Eight-sided metal bays, fasteners, hoods and rest of the exterior use geometry.
function graphics():Texture{
  if(typeof document==='undefined'){
    const t=new DataTexture(new Uint8Array([255,255,255,255]),1,1)
    t.needsUpdate=true;return t
  }
  const el=document.createElement('canvas');el.width=1536;el.height=640
  const c=el.getContext('2d')!
  const names=['海上光影','天際之城','河岸劇場','星河夜航','藝遊小城','澳門夜行']
  const sub=['MARÉ DE LUZ','CÉU DE MACAU','TEATRO','NAVEGAR','VILA DE ARTE','AFTERLIGHT']
  const tint=['#167783','#294e98','#af4933','#245d80','#136666','#265987']
  const ink=['#84d9d7','#6fa1e5','#ffb571','#56a7d4','#99c88c','#69cad8']
  c.fillStyle='#131d24';c.fillRect(0,0,1536,640)
  c.textAlign='center';c.textBaseline='middle'
  for(let i=0;i<6;i++){
    c.save();c.translate(i*256,0);c.beginPath();c.rect(0,0,256,448);c.clip()
    const sky=c.createLinearGradient(0,0,169,448)
    sky.addColorStop(0,'#121f34');sky.addColorStop(.52,tint[i]);sky.addColorStop(.88,'#162435')
    c.fillStyle=sky;c.fillRect(0,0,256,448)
    c.fillStyle=ink[i];c.beginPath();c.arc(81+i%3*44,207,63+i%2*17,0,tau);c.fill()
    for(let j=0;j<9;j++){
      const radius=68+i%2*14+j*6
      c.strokeStyle='rgba(255,240,186,.49)';c.lineWidth=j===2?3:1
      c.beginPath();c.arc(81+i%3*44,207,radius,Math.PI*.22+j*.16,Math.PI*1.44+j*.17);c.stroke()
    }
    c.fillStyle='#12283c'
    for(let j=0;j<11;j++){
      const x=j*26-9,y=245+32*Math.cos(j*2.83+i)
      c.fillRect(x,y,26,320-y)
      c.fillStyle='#f1b56f'
      for(let w=0;w<3;w++)for(let r=0;r<5;r++)if((w*3+j+r*i)%5<2)c.fillRect(x+w*6+4,y+r*8+8,3,3)
      c.fillStyle='#12283c'
    }
    for(let j=0;j<18;j++){
      c.strokeStyle=j%4===0?'#e8b779':ink[i];c.lineWidth=j%4===0?2:1
      c.beginPath();c.moveTo(-10,295+j*5);c.bezierCurveTo(96,232+j*8,154,374+j*4,267,284+j*6);c.stroke()
    }
    c.fillStyle='#fff7dc';c.font='600 37px system-ui, sans-serif';c.fillText(names[i],128,76,229)
    c.font='500 15px system-ui, sans-serif';c.fillText(sub[i],128,112,224)
    c.font='500 13px system-ui, sans-serif';c.fillText('MACAU     •     0'+(i+1),128,414)
    c.restore()
  }
  c.fillStyle='#f2eee3';c.font='500 84px serif'
  c.fillText('澳  門  旅  遊  塔     M A C A U    T O W E R',768,529,1450)
  c.font='500 34px system-ui, sans-serif'
  c.fillText('澳 門 旅 遊 塔 會 展 娛 樂 中 心      •      MACAU TOWER CONVENTION AND ENTERTAINMENT CENTRE',768,610,1420)
  const t=new CanvasTexture(el);t.colorSpace=SRGBColorSpace;t.anisotropy=4
  return t
}
function poster(w:Work,l:V,r:V,a:V,b:V,u:number,v:number,s:number,t:number){
  w.board.quad(l,r,a,b,0xffffff)
  const q=(x:number,y:number)=>w.uv.push(x/1536,1-y/640)
  q(u,t);q(s,t);q(s,v);q(u,v)
}
function marquee(w:Work){
  const {body,mid,near,glass,lights}=w
  const arc=plan.slice(4,12)
  const stations=[0]
  for(let i=1;i<arc.length;i++)stations.push(stations[i-1]+distance(arc[i-1],arc[i]))
  const width=stations[stations.length-1]
  const station=(f:number):Point=>{
    const d=f*width
    for(let i=1;i<arc.length;i++)if(d<=stations[i])return mixP(arc[i-1],arc[i],(d-stations[i-1])/(stations[i]-stations[i-1]))
    return arc[arc.length-1]
  }
  const a=(f:number,y:number,d:number):V=>{
    const [x,z]=station(f),[l,h]=station(Math.max(0,f-.014)),[r,q]=station(Math.min(1,f+.014))
    const m=Math.hypot(r-l,q-h)
    return [x-(q-h)/m*d,y,z+(r-l)/m*d]
  }
  for(let bay=0;bay<6;bay++){
    const l=bay*256+3,r=l+250
    for(let seg=0;seg<4;seg++){
      const j=bay*4+seg,u=j/24,v=(j+1)/24
      const e=frame(station(u),station(v))
      const {face,n,box}=e
      face(body,0,n,6.37,33.72,.076,iron)
      // Poster bank tapers toward the tower end.
      const hi=bay<3?23.53:22.19
      poster(w,a(u,6.92,.277),a(v,6.92,.277),a(v,hi,.277),a(u,hi,.277),mix(l,r,seg/4),4,mix(l,r,(seg+1)/4),444)
      if(j>=3&&j<21){
        poster(w,a(u,30.37,.357),a(v,30.37,.357),a(v,33.26,.357),a(u,33.26,.357),
          24+(j-3)/18*1488,462,24+(j-2)/18*1488,580)
      }
      for(const y of [hi+.11,hi+3.24]){
        face(bay>=2&&bay<=4?glass:body,0,n,y,y+2.74,.167,bay>=2&&bay<=4?0x53766f:smoke)
        box(mid,0,n,y-.245,y-.088,.1,.351,shale)
        face(near,0,n,y+1.27,y+1.31,.214,iron)
      }
      box(body,0,n,33.68,34.21,-.29,2.36,steel)
      box(mid,0,n,33.73,33.84,.38,2.43,ivory)
      box(mid,0,n,6.43,6.61,0,1.06,iron)
      if(j>2&&j<22){
        body.pipe(a(u,34.13,1.52),a(v,34.13,1.52),.074,.074,inox,5,false)
        body.pipe(a(u,35.89,1.22),a(v,35.89,1.22),.072,.072,inox,5,false)
        body.pipe(a(u,j%2?35.89:34.13,j%2?1.22:1.52),a(v,j%2?34.13:35.89,j%2?1.52:1.22),.05,.05,ivory,5,false)
      }
      if(seg===0){
        const next=frame(station(u),station(u+.006))
        next.box(body,-.35,.35,6.32,30.46,-.27,.74,iron)
        next.box(mid,-.109,.109,6.54,30.5,.72,.848,0x757678)
        for(const d of [-.032,.032]){
          const k=Math.max(0,Math.min(1,u+d))
          mid.pipe(a(u,30.48,.45),a(k,33.75,2.07),.088,.071,iron,6,false)
        }
      }
      for(let t=1;t<6;t++)face(near,0,n,7+t*2.36,7.042+t*2.36,.326,iron)
      if(seg===2)lights.pipe(a(u,6.29,.16),a(v,6.29,.16),.052,.052,0xf4d7a4,5,false)
    }
  }
  const end=frame(station(.99),station(1))
  end.box(body,end.n-.37,end.n+.17,6.32,33.66,-.23,.68,iron)
}

// The clear ground floor follows the lay-by, not the upper storeys' map ring.
// Garage throats return twelve metres under the slab. The east service lane
// has its own accessible recess beside the two mapped parking mouths.
const lobby:Point[]=[
  [-1819.63,344.99],[-1802.83,360.83],[-1792.44,368.67],[-1781.96,375.23],
  [-1768.85,381.29],[-1755.48,385.88],[-1740.11,389.24],
  [-1740.29,391.13],[-1753.42,391.12],[-1753.61,398.49],[-1740.54,398.47],
  [-1740.68,401.6],[-1753.76,401.68],[-1754.42,413.06],[-1741.32,413.35],
  [-1741.73,419.32],
  ...plan.slice(15,26).reverse(),
  [-1873.59,352.26],
]
function base(w:Work){
  const {body,glass,lights,mid,near,colliders}=w
  edgeLoop(lobby,(e,i)=>{
    const {face,box,n,at,flat}=e
    // Lobby travels clockwise in world space as seen from below. Reverse its
    // outward normal for inside-facing frame primitives.
    solid(w,flat(0),flat(n),.33,6.31)
    const garage=i>=6&&i<15
    if(garage){
      box(body,0,n,-.13,6.31,-.15,.12,i===8||i===12?dark:0x788184)
      box(mid,0,n,.78,1.06,-.196,-.155,0xd5af51)
      for(let k=0;k<n-1;k+=3.68){
        box(near,k,k+.076,1.1,6.11,-.185,-.12,iron)
        box(lights,k,k+.862,5.8,5.89,-.236,-.12,0xffddad)
      }
      if(i===8||i===12){
        for(let k=0;k<13;k++)face(near,.23,n-.23,.12+k*.399,.21+k*.399,-.187,smoke)
      }
      return
    }
    const angle=i<6||i>=15&&i<=25
    const bays=Math.max(1,Math.round(n/2.38))
    const tint=angle?0x234949:0x395663
    face(glass,0,n,-.13,6.34,-.005,tint)
    box(body,0,n,0,.27,-.137,.092,smoke)
    box(body,0,n,4.59,4.84,-.141,.102,iron)
    box(mid,0,n,5.86,6.28,-.214,.146,smoke)
    for(let j=0;j<bays;j++){
      const l=j*n/bays,r=(j+1)*n/bays
      box(mid,l-.055,l+.055,.19,6.19,-.143,.069,iron)
      face(near,l+.068,r-.068,3.42,3.52,-.059,iron)
      face(near,l+.068,r-.068,.41,2.78,-.039,tint,.64+.25*Math.cos(3.27*j+i))
      if(j%4===2)face(lights,l+.13,r-.13,5.17,5.59,-.043,0xdebb84)
    }
    if(i===2||i===3){
      const m=n/2
      box(mid,.31,n-.31,3.22,4.09,-.616,.07,steel)
      // Viewed from outward side, the right-hand edge is the smaller t.
      poster(w,at(n-.4,3.28,-.657),at(.4,3.28,-.657),at(.4,4.03,-.657),at(n-.4,4.03,-.657),28,585,1508,639)
      for(const d of [-1,1]){
        for(const u of [.08,2.27,2.44])box(near,m+d*u-.046,m+d*u+.046,.04,3.31,-.205,-.099,inox)
        near.pipe(at(m+d*.38,.78,-.303),at(m+d*.38,1.87,-.303),.038,.038,inox,6)
      }
    }
    if(i===26||i===27){
      for(let k=0;k<Math.floor(n/8);k++){
        box(body,k*8+.1,k*8+.59,0,6.23,-.32,.2,inox)
      }
    }
  })
  // Direct supports sit between the external sidewalk and the lay-by.
  for(const [x,z] of [[-1801.32,344.8],[-1793.79,352.16],[-1783.96,359.38],
      [-1764.75,369.32],[-1753.2,373],[-1742.82,375.59]]){
    body.block(x,3.19,z,1.06,6.48,1.07,0x39393a,1.24,1.25)
    colliders.push({x,z,width:1.23,depth:1.23,height:6.38,yaw:0})
    mid.block(x,.29,z,1.16,.59,1.17,steel)
    for(const d of [-.47,.47])near.block(x+d,3.28,z-.601,.061,5.94,.12,inox)
    for(let k=1;k<=8;k++)near.block(x,.62+k*.63,z,1.11+k*.013,.033,1.12+k*.013,iron)
  }
  cover(body,[[-1822.38,342.78],[-1815.1,336.02],[-1804.32,345.63],[-1812.29,351.97]],5.71,6.16,smoke)
  cover(body,[[-1740.61,376.09],[-1733.15,377.11],[-1733.36,388.38],[-1741.09,388.11]],5.7,6.22,steel)
  // Covered way, including its two short protruding ends. The curb is owned
  // by Avenue, so these ribs and their downlights do not repaint asphalt.
  const path=roads.find(([id])=>id===676039937)![1]
  for(let j=1;j<path.length;j++){
    const {n,box,at}=frame(path[j-1],path[j])
    box(body,-.27,n+.29,5.78,6.35,-4.7,5.1,0xc8c1ae)
    for(const d of [-3.1,.1,3.31]){
      box(mid,0,n,5.69,5.79,d-.06,d+.06,smoke)
      for(let k=0;k<n;k+=3.1){
        box(near,k,k+.035,5.72,5.795,d-1.55,d+1.55,0x7f807b)
        const [x,,z]=at(k+1,0,d+.93)
        lights.column(x,z,[[5.668,.175],[5.716,.182]],0xffdda4,7)
      }
    }
  }
  // Raised louvres flanking the short stairwell, clear of the crosswalk.
  for(const [a,b] of [[[-1798.72,346.88],[-1793.16,352.24]],[[-1757.47,371.28],[-1746.17,373.52]]] as [Point,Point][]){
    const {n,box}=frame(a,b)
    box(body,0,n,-.11,1.42,-.19,.18,smoke)
    solid(w,a,b,.4,1.42)
    for(let k=0;k<11;k++)box(near,.04,n-.04,.13+k*.117,.17+k*.117,-.25,-.17,inox)
  }
}

function porthole(w:Work,e:ReturnType<typeof frame>,x:number,y:number,r:number){
  const a=e.at(x,y,.09),b=e.at(x,y,.32),c=e.at(x,y,.39)
  w.mid.pipe(a,b,r,r,ivory,14)
  w.mid.pipe(b,c,r*.82,r*.82,dark,14)
  for(let i=-2;i<=2;i++)e.face(w.near,x-r*.44,x+r*.44,y+i*.17,y+i*.17+.044,.41,steel)
}
function shell(w:Work){
  const {body,glass,lights,mid,near}=w
  cover(body,plan,6.17,6.47,0x676965)
  cover(body,plan,33.2,33.91,steel)
  edgeLoop(plan,(e,i)=>{
    const {n,face,at,box,flat}=e
    solid(w,flat(0),flat(n),.52,27.6,6.2)
    if(i>=4&&i<=10)return
    const sea=i>=14&&i<=25
    const aisle=sea&&(i<=17||i===20||i===22)
    const ends=i<=3||i===26
    face(aisle?glass:body,0,n,6.35,26.62,0,aisle?0x2a5861:ends?0x818c93:0xb8babc)
    face(ends?body:glass,0,n,26.61,33.26,0,ends?iron:0x497977)
    for(const h of [6.44,13.83,21.47,26.18]){
      box(body,0,n,h,h+.37,-.058,.384,aisle&&h<25?smoke:ends?shale:0x829195)
    }
    const bays=Math.max(1,Math.round(n/(aisle?2.85:4.1)))
    for(let q=0;q<bays;q++){
      const a=q*n/bays,b=(q+1)*n/bays
      box(mid,a,a+.082,6.45,33.26,-.062,.24,aisle?shale:steel)
      if(!ends)face(glass,a+.054,b-.054,26.86,32.87,.093,0x4d796f,.77+.19*Math.cos(i+q*1.69))
      if(aisle){
        for(let k=0;k<10;k++){
          face(near,a,b,7.84+k*1.96,7.919+k*1.96,.143,iron)
        }
        if(q%3===1)face(lights,a+.21,b-.13,12.91,13.28,.152,0xe6c487)
      }
    }
    if(sea){
      for(let k=0;k<5;k++)box(mid,0,n,30+k*.552,30.146+k*.552,.087,.64,0x234347)
      const runs=Math.max(1,Math.round(n/9.37))
      for(let k=0;k<runs;k++){
        const m=(k+.54)*n/runs,base=e.flat(m,1.23)
        body.pipe(at(m,.04,1.23),at(m,33.62,2.38),.35,.29,steel,9,false)
        w.colliders.push({x:base[0],z:base[1],width:.81,depth:.81,height:14,yaw:e.yaw})
        mid.pipe(at(m,28.24,2.19),at(m,31.9,.12),.13,.11,iron,6,false)
        if(!aisle&&n>8)for(const y of [11.03,18.14]){
          for(const d of [-2.11,2.11])porthole(w,e,m+d,y,.786)
        }
      }
      if(!aisle){
        for(let j=0;j<15;j++)face(near,0,n,6.91+j*1.23,6.968+j*1.23,.08,0x797e7a)
      }
      box(body,0,n,33.44,33.98,-.26,2.94,ivory)
      if(![19,21,23].includes(i)){
        for(let k=0;k<runs;k++){
          const u=k*n/runs,v=(k+1)*n/runs
          // End the first cantilever before the separate western ancillary cylinder.
          const reach=i===14&&k===0?2.47:4.09
          const a=at(u,5.86,.11),b=at(v,5.86,.11),c=at(v-.44,4.71,reach),d=at(u+.44,4.71,reach)
          mid.quad(a,b,c,d,0xe0d2b7);mid.line([a,d,c,b],.063,shale,5)
          near.pipe(at(u,6.78,.15),d,.042,.042,iron,5,false)
          near.pipe(at(v,6.78,.15),c,.042,.042,iron,5,false)
        }
      }
      if(i===20||i===22){
        for(let k=0;k<4;k++){
          const l=n*k/4,u=l+n/4
          body.pipe(at(l,k%2?19.7:12.42,.73),at(u,k%2?12.42:19.7,.73),.21,.21,0x323d54,6,false)
        }
      }
    }else if(ends){
      if(n>6)porthole(w,e,.54*n,29.19,1.01)
      for(let k=0;k<14;k++)face(mid,0,n,7.31+1.35*k,7.398+1.35*k,.082,smoke)
      box(body,0,n,6.68,34.15,-.04,.64,shale)
      if(n>9){
        for(let k=0;k<5;k++)box(near,0,n,30.45+k*.42,30.56+k*.42,.054,.31,iron)
      }
    }else{
      const ribs=Math.max(1,Math.round(n/7.59))
      for(let j=0;j<ribs;j++){
        const x=j*n/ribs
        box(body,x,x+.5,6.14,33.5,-.2,.48,0x40515c)
        if(i===13){
          face(glass,x+.54,x+n/ribs-.07,9.5,25.77,.148,0x42646b,.82+.144*Math.sin(j*3.66))
          for(let k=0;k<9;k++)box(mid,x+.37,x+n/ribs-.03,9.38+k*1.91,9.5+k*1.91,.14,.39,smoke)
        }
      }
    }
  })
  // Stepped theatre plant and clerestory, set inside the waterfront sweep.
  const roof:Point[]=[[-1844.7,352.6],[-1810.3,348.76],[-1789.24,366.42],[-1773.4,375.54],
    [-1753.87,382.4],[-1754.58,404.78],[-1785.54,397.19],[-1811.42,385.73],[-1832.68,370.74]]
  cap(body,roof,38.82,0x899395)
  edgeLoop(roof,({n,face,box})=>{
    face(body,0,n,33.85,38.95,0,0xb2b9b9)
    box(body,0,n,38.74,39,-.095,.43,inox)
    for(let i=0;i<6;i++)face(mid,.87,n-.87,34.47+i*.57,34.79+i*.57,.102,smoke)
  })
}

export function createTowerVenue(data:Scenery){
  const root=new Group(),colliders:Obstacle[]=[],batches:Mesh[]=[],materials:MeshStandardMaterial[]=[]
  root.name='澳門旅遊塔會展娛樂中心 · Centro de Convenções da Torre de Macau'
  let atlas:Texture|undefined,released=false
  if(fits(data)){
    const w:Work={body:new Form(),glass:new Form(),lights:new Form(),near:new Form(),mid:new Form(),board:new Form(),uv:[],colliders}
    shell(w);base(w);marquee(w)
    atlas=graphics()
    const skin=(name:string,roughness:number,metalness:number)=>{
      const mat=new MeshStandardMaterial({side:DoubleSide,vertexColors:true,roughness,metalness})
      mat.name='venue:'+name;materials.push(mat)
      return mat
    }
    const metal=skin('panels',.53,.27),glass=skin('glass',.21,.42),light=skin('lights',.38,.11),display=skin('marquee',.49,.11)
    display.map=atlas;display.emissiveMap=atlas;display.emissive.setHex(0xffffff)
    light.emissive.setHex(0xf9c281)
    const mesh=(f:Form,name:string,m:MeshStandardMaterial)=>{
      const geometry=f.geometry()
      if(f===w.board)geometry.setAttribute('uv',new Float32BufferAttribute(w.uv,2))
      const q=new Mesh(geometry,m)
      q.name=name;q.castShadow=f===w.body;q.receiveShadow=f!==w.lights&&f!==w.board
      root.add(q);batches.push(q)
    }
    mesh(w.body,'會展中心 · 懸挑及弧牆',metal)
    mesh(w.glass,'臨海玻璃及門廳',glass)
    mesh(w.lights,'落客區及門廊燈',light)
    mesh(w.board,'廣場弧面及入口展訊',display)
    mesh(w.mid,'斜撐、挑篷及舷窗',metal)
    mesh(w.near,'格柵、門框及天花',metal)
  }
  return Object.assign(root,{
    colliders,
    update(camera:Vector3,night:number,wet:number){
      if(released||batches.length===0)return
      const d=Math.hypot(Math.max(0,-1875-camera.x,camera.x+1738),Math.max(0,342-camera.z,camera.z-421))
      const [,,lamps,,mid,near]=batches
      mid.visible=d<(mid.visible?373:337)
      near.visible=d<(near.visible?126:104)
      lamps.visible=night>.02||d<105
      const [metal,glass,light,display]=materials
      metal.roughness=.55-.25*wet;glass.roughness=.22-.114*wet
      glass.envMapIntensity=1.55-night*.75
      glass.emissive.setHex(0xab8054);glass.emissiveIntensity=night*.086
      light.emissiveIntensity=.2+night*1.64
      display.emissiveIntensity=.37+1.03*night
    },
    dispose(){
      if(released)return
      released=true
      for(const mesh of batches)mesh.geometry.dispose()
      for(const m of materials)m.dispose()
      atlas?.dispose();atlas=undefined;materials.length=0;batches.length=0
      root.removeFromParent();root.clear()
    },
  })
}
