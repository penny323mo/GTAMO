/** 澳門科學館 · original model based on the surveyed approach and building rings.
 * Projected coordinates © OpenStreetMap contributors, ODbL 1.0.
 * Source dates, engineering dimensions and estimates in design/roma/science-centre.md. */
import {DoubleSide,Group,Mesh,MeshStandardMaterial,ShapeUtils,Vector2,type Vector3} from 'three'
import type {Point} from '../world/types.ts'
import type {Scenery} from '../world/district.ts'
import type {Obstacle} from '../sim/physics.ts'
import {Form,tau,type V} from './furnish-form.ts'

const aluminium=0xc6cbd0,porcelain=0xe3e2dc,shade=0x66747b,steel=0x9ba4ab,teal=0x315965
const X=244.53,Z=511.94,P=350.27,Q=511.78,ax=254.16,az=457.18
const {cos,sin,hypot}=Math
type Work={body:Form;glass:Form;light:Form;mid:Form;near:Form;colliders:Obstacle[]}
type Profile=(a:number)=>V
const radial=(x:number,z:number,y:number,r:number):Profile=>a=>[x+r*cos(a),y,z+r*sin(a)]
const axis=(y:number,a:number,d=0):V=>{
  const r=34.1-.438*y+d
  return [X+.422*y+r*cos(a),y,Z-.089*y+r*sin(a)]
}

function verified(s:Scenery){
  const park=s.ground?.parks.find(p=>p.id===1012327621)?.points
  const road=s.roads.find(p=>p.id===183322989)?.points
  const rim=s.ground?.paths.find(p=>p.id===297728909)?.points
  const door=s.ground?.paths.find(p=>p.id===1125403429)?.points
  return park?.length===46&&park[0][0]===438.57&&park[23][1]===555.51&&
    road?.length===63&&road[32][0]===300.73&&road[32][1]===465.13&&
    rim?.length===74&&rim[0][0]===343.08&&rim[73][1]===473.7&&
    door?.length===3&&door[2][0]===300.96&&door[2][1]===484.38
}

// Ruled strip between two curves. The cladding panels use actual radial
// offsets, not a texture. The upper gallery has no backing wall behind glass.
function band(f:Form,lo:Profile,hi:Profile,col:number,n=64,start=0,end=tau,tint=0){
  for(let i=0;i<n;i++){
    const a=start+(end-start)*i/n,b=start+(end-start)*(i+1)/n
    f.quad(lo(a),hi(a),hi(b),lo(b),col,1+tint*sin(17.56*i+.4))
  }
}
function cap(f:Form,centre:V,edge:Profile,color:number,n=64){
  const v=f.vertex(centre,color)
  for(let j=0;j<n;j++){
    const a=tau*j/n,b=tau*(j+1)/n
    f.tri(v,f.vertex(edge(b),color),f.vertex(edge(a),color))
  }
}
function disk(c:Obstacle[],x:number,z:number,r:number,height:number){
  // Radial rectangles approximate a sixteen-sided solid. The long axis
  // terminates at the wall rather than cutting across a public path.
  const d=r*cos(tau/32)
  for(let i=0;i<16;i++){
    const a=i*tau/16
    c.push({x:x+d*cos(a)/2,z:z+d*sin(a)/2,yaw:-a,width:d+.12,depth:2*r*sin(tau/32),height})
  }
}
function wall(c:Obstacle[],a:Point,b:Point,depth:number,height:number){
  const [x,z]=a,[u,v]=b
  c.push({x:(x+u)*.5,z:(z+v)*.5,yaw:-Math.atan2(v-z,u-x),width:hypot(u-x,v-z),depth,height})
}

function gallery({body,glass,light,mid,near,colliders}:Work){
  const row=(y:number,d=0):Profile=>a=>axis(y,a,d)
  const lip=(a:number)=>axis(37.65+3.65*cos(a)-1.8*sin(a),a)
  const slit=(y:number,h:number,start:number,end:number)=>{
    band(glass,row(y,-.16),row(y+h,-.16),0x264453,64,start,end,.105)
    for(const [u,v] of [[0,start],[end,tau]])if(v-u>0)band(body,row(y),row(y+h),aluminium,24,u,v,.022)
    for(const k of [y,y+h])band(body,row(k),row(k,-.16),shade,64,start,end)
    for(const a of [start,end])body.quad(axis(y,a),axis(y+h,a),axis(y+h,a,-.16),axis(y,a,-.16),shade)
    for(let i=0;i<=42;i++){
      const a=start+(end-start)*i/42
      mid.pipe(axis(y,a,-.13),axis(y+h,a,-.13),.052,.049,steel,5,false)
    }
  }
  band(body,row(-.12),row(1.17),0x8e9497)
  band(body,row(1.17),row(7.45),aluminium,64,0,tau,.028)
  slit(7.45,1.02,2.45,5.76)
  band(body,row(8.47),row(24.18),aluminium,64,0,tau,.019)
  // The panoramic opening faces the lookout. A shallow strip continues
  // past its shoulder on the solid side of the cone.
  slit(24.18,4.74,1.15,4.93)
  band(light,row(27.98,-.074),row(28.28,-.074),0xe3cd99,60,2.79,4.92)
  band(body,row(24.18,.026),row(27.64,.026),aluminium,12,4.66,4.93,.018)
  band(body,row(28.49,.026),row(28.92,.026),aluminium,12,4.66,4.93,.018)
  band(body,row(28.92),lip,aluminium,64,0,tau,.018)
  cap(body,[260.42,37.65,508.59],lip,0xa0a9af)
  // Longitudinal folded joints and recessed rings, omitted at skyline scale.
  for(const y of [1.19,4.37,8.53,11.6,14.82,18.02,21.13,24.02,29.12,32.23]){
    band(mid,row(y,.033),row(y+.047,.033),0x778288)
  }
  for(let j=0;j<124;j++){
    const a=tau*j/124
    for(const [h,k] of [[1.18,7.43],[8.56,24],[29.06,lip(a)[1]]]){
      near.quad(axis(h,a,.053),axis(k,a,.053),axis(k,a+.0015,.053),axis(h,a+.0015,.053),0x90999f)
    }
  }
  disk(colliders,X,Z,33.6,8)
  // Different cuts on the cap and the inserted cylinder give two slopes.
  const crown=(a:number,r=9.35,off=0):V=>[263.63+r*cos(a),51.69-5.31*cos(a)+off,506.7+r*sin(a)]
  const base=radial(263.63,506.7,34.12,9.35)
  band(body,base,a=>crown(a),0xb4bdc5,48,0,tau,.034)
  band(body,a=>crown(a),a=>crown(a,8.96),porcelain,48)
  band(body,a=>crown(a,8.96,-.64),a=>crown(a,8.96),shade,48)
  cap(glass,[263.63,51.05,506.7],a=>crown(a,8.96,-.64),0x507483,48)
  for(let i=0;i<56;i++){
    const a=i*tau/56
    mid.pipe(base(a),crown(a,9.35,-.08),.043,.043,0x7c888e,5,false)
  }
  // Cantilevered sun screen over the exposed arc of the lookout.
  const shadeRow=(y:number,d:number):Profile=>a=>axis(y,a,d)
  const arc=[1.15,4.83] as const
  band(body,shadeRow(28.69,5.63),shadeRow(29.11,5.63),porcelain,44,...arc)
  band(light,shadeRow(28.69,5.64),shadeRow(28.78,5.64),0xffefca,44,...arc)
  for(let i=0;i<47;i++){
    const a=arc[0]+(arc[1]-arc[0])*i/46
    const blade=(h:number,d:number,t:number)=>axis(h,a+t,d)
    if(i%2===0)light.quad(blade(28.715,-.08,-.004),blade(28.715,5.45,-.004),
      blade(28.715,5.45,.004),blade(28.715,-.08,.004),0xe9e3d0)
    for(const h of [28.74,29.09])mid.quad(blade(h,-.25,-.01),blade(h,5.69,-.01),
      blade(h,5.69,.01),blade(h,-.25,.01),porcelain)
    for(const s of [-.01,.01])mid.quad(blade(28.74,-.25,s),blade(29.09,-.25,s),
      blade(29.09,5.69,s),blade(28.74,5.69,s),steel)
  }
}

function planetarium({body,glass,mid,near,light,colliders}:Work){
  // Radius follows the engineering figure. The larger crescent carries a
  // lower public gallery and is not a second shell around the dome.
  const ring=(h:number,r:number)=>radial(P,Q,h,r)
  const r=19.35/2,shoulder=13.2
  body.column(P,Q,[[-.16,14.21],[.57,14.21],[.83,14.02],[4.49,14.02],[4.62,15.35],[4.96,15.35]],0xcecec7,48)
  band(glass,ring(4.96,11.91),ring(7.76,11.91),teal,48,0,tau,.11)
  band(body,ring(7.76,r),ring(shoulder,r),aluminium,48,0,tau,.062)
  band(body,ring(7.57,12.15),ring(7.96,12.15),porcelain,48)
  cap(body,[P,7.96,Q],ring(7.96,12.15),steel,48)
  band(body,ring(12.79,r+.18),ring(12.95,r+.18),shade,48)
  const dome=(a:number,t:number,dr=0):V=>[P+(r+dr)*cos(t)*cos(a),shoulder+(r+dr)*sin(t),Q+(r+dr)*cos(t)*sin(a)]
  const div=tau/48
  for(let j=0;j<11;j++)band(body,a=>dome(a,j*div),a=>dome(a,(j+1)*div),0xcad2db,48,0,tau,.012)
  cap(body,[P,shoulder+r,Q],a=>dome(a,11*div),0xcad2db,48)
  for(let i=0;i<48;i++){
    const a=tau*(i+.5)/48
    const u=ring(1.47,14.08),v=ring(3.62,14.08)
    if(i%3===0)glass.quad(u(a),v(a),v(a+.086),u(a+.086),teal)
    mid.pipe(ring(4.96,11.96)(a),ring(7.76,11.96)(a),.073,.073,steel,5,false)
    mid.pipe(ring(4.92,11.86)(a),ring(5.04,15.28)(a),.084,.084,shade,5,false)
    for(let j=0;j<11;j++){
      const t=j*div
      near.quad(dome(a,t,.032),dome(a,t+div,.032),dome(a+.003,t+div,.032),dome(a+.003,t,.032),0x87949e)
    }
    if(i%2===0)near.pipe(ring(12.91,r+.08)(a),ring(13.85,r+.08)(a),.034,.034,shade,5,false)
  }
  for(const t of [2,4,6,8,10])band(mid,a=>dome(a,t*div,.025),a=>dome(a,t*div+.004,.025),steel,48)
  band(near,ring(13.78,r+.1),ring(13.84,r+.1),shade,48)
  band(light,ring(12.96,r+.025),ring(13.08,r+.025),0xbadceb,48)
  disk(colliders,P,Q,14.2,5)
}

// Along the two walks a continuous glazed strip sits between a box beam
// and a folded coping. Both gallery walls are roofed and have a soffit.
function passage(w:Work,a:V,b:V,span:number,window:number,n:number){
  const dx=b[0]-a[0],dz=b[2]-a[2],run=hypot(dx,dz)
  const v=(t:number,s:number,h:number):V=>[a[0]+dx*t-dz/run*s,a[1]+(b[1]-a[1])*t+h,a[2]+dz*t+dx/run*s]
  for(const [lo,hi] of [[-.86,0],[window,window+.32]]){
    w.body.quad(v(0,-span,lo),v(0,span,lo),v(1,span,lo),v(1,-span,lo),0x79838a)
    w.body.quad(v(0,-span,hi),v(0,span,hi),v(1,span,hi),v(1,-span,hi),aluminium)
    for(const s of [-span,span])w.body.quad(v(0,s,lo),v(1,s,lo),v(1,s,hi),v(0,s,hi),porcelain)
  }
  for(const side of [-1,1]){
    const s=side*(span-.19)
    for(let i=0;i<n;i++){
      const p=i/n,q=(i+1)/n
      // Recessed warm diffuser 185 mm behind the steel transom.
      const soffit=s-side*.185,h=window-.99,k=window-.29
      w.glass.quad(v(p,s,0),v(q,s,0),v(q,s,h),v(p,s,h),0x3a6371,.85+.14*cos(i*1.73))
      w.glass.quad(v(p,s,k),v(q,s,k),v(q,s,window),v(p,s,window),teal)
      w.light.quad(v(p,soffit,h),v(q,soffit,h),v(q,soffit,k),v(p,soffit,k),0xb8b59f)
      for(const y of [h,k])w.body.quad(v(p,soffit,y),v(q,soffit,y),v(q,s,y),v(p,s,y),shade)
      const sideFace=s+side*.049
      w.mid.pipe(v(p,sideFace,h-.033),v(q,sideFace,h-.033),.056,.056,steel,4,false)
      w.mid.pipe(v(p,sideFace,k),v(q,sideFace,k),.081,.081,porcelain,4,false)
      w.near.pipe(v((p+q)/2,sideFace,0),v((p+q)/2,sideFace,h),.032,.032,steel,5,false)
      w.near.pipe(v(p,sideFace,h+.17),v(q,sideFace,h+.17),.027,.027,0x434d50,4,false)
      w.mid.pipe(v(p,s,0),v(p,s,window),.09,.09,porcelain,6,false)
      if(i%3===1)w.near.pipe(v(p,s,.06),v(q,s,window),.047,.047,steel,5,false)
    }
    w.light.quad(v(0,s*1.02,.19),v(1,s*1.02,.19),v(1,s*1.02,.29),v(0,s*1.02,.29),0xffedc5)
    w.mid.pipe(v(0,s*1.02,1.15),v(1,s*1.02,1.15),.062,.062,porcelain,6,false)
  }
}

function belvedere(w:Work){
  const {body,glass,mid,colliders}=w
  const hub=(y:number,r:number)=>radial(ax,az,y,r)
  body.casting(ax,az,[[-.11,3.28,3.28,.34],[.58,3.28,3.28,.34],[1,2.83,2.83,.25],[23.9,2.83,2.83,.25]],porcelain)
  body.column(ax,az,[[23.66,5.66],[24.03,6.19],[24.86,6.19]],porcelain,40)
  body.column(ax,az,[[28.77,6.2],[29.12,6.2],[29.28,5.98]],porcelain,40)
  band(glass,hub(24.86,5.95),hub(27.8,5.95),0x2c505e,48,0,tau,.12)
  band(w.light,hub(27.8,5.73),hub(28.51,5.73),0xb8b49d,48)
  band(body,hub(27.8,5.73),hub(27.8,5.95),steel,48)
  band(body,hub(28.51,5.73),hub(28.77,5.95),shade,48)
  band(mid,hub(25.97,5.99),hub(26.04,5.99),steel,48)
  band(mid,hub(27.74,5.99),hub(27.86,5.99),steel,48)
  for(let j=0;j<24;j++){
    const a=tau*j/24
    mid.pipe(hub(24.86,5.98)(a),hub(28.77,5.98)(a),.077,.077,steel,6,false)
    if(j%3===0)mid.pipe(hub(23.58,1.54)(a),hub(23.63,5.84)(a),.118,.12,shade,5,false)
  }
  colliders.push({x:ax,z:az,width:3.21,depth:3.21,yaw:0,height:24})
  passage(w,[ax,24.72,az+4.91],[254.26,24.72,495],1.81,3.57,14)
  passage(w,[257.56,24.72,460.3],[288.08,.5,491.19],2.19,3.51,16)
  wall(colliders,[285.35,488.43],[288.08,491.19],4.25,4.5)
}

function roof(f:Form,ring:Point[],bottom:number,h:number,color:number){
  for(const [i,j,k] of ShapeUtils.triangulateShape(ring.map(p=>new Vector2(...p)),[])){
    for(const y of [bottom,h]){
      const v=(i:number)=>f.vertex([ring[i][0],y,ring[i][1]],color,y===h?.84:.56)
      f.tri(v(k),v(j),v(i))
    }
  }
  for(let i=0;i<ring.length;i++){
    const [x,z]=ring[i],[u,v]=ring[(i+1)%ring.length]
    f.quad([x,bottom,z],[x,h,z],[u,h,v],[u,bottom,v],porcelain)
  }
}
function frontage(w:Work,ring:Point[],top:number,blank:number[],base=0){
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length]
    const len=hypot(b[0]-a[0],b[1]-a[1]),panes=Math.ceil(len/2.49)
    const p=(t:number,h:number,d=0):V=>[a[0]+(b[0]-a[0])*t+d*(b[1]-a[1])/len,h,a[1]+(b[1]-a[1])*t-d*(b[0]-a[0])/len]
    if(!base){
      // The covered path terminates on the centre of the entrance. Make the
      // visible double doors a shallow recess inside the mapped threshold.
      if(a[0]===292.72&&b[0]===311.24)wall(w.colliders,[a[0],a[1]+.98],[b[0],b[1]+.98],.38,top)
      else wall(w.colliders,a,b,.39,top)
    }
    const opaque=blank.includes(i)
    const sill=base+(opaque?1.18:.4)
    w.body.quad(p(0,base-.06),p(1,base-.06),p(1,sill),p(0,sill),shade)
    for(let j=0;j<panes;j++){
      const u=j/panes,v=(j+1)/panes
      const sheet=opaque?w.body:w.glass
      if(!opaque&&a[0]===292.72&&b[0]===311.24){
        const low=top-2.21,high=top-.67
        sheet.quad(p(u,sill),p(v,sill),p(v,low),p(u,low),teal)
        sheet.quad(p(u,high),p(v,high),p(v,top),p(u,top),0x354b53)
        w.light.quad(p(u,low,-.29),p(v,low,-.29),p(v,high,-.29),p(u,high,-.29),0xbdb99c)
        for(const y of [low,high])w.body.quad(p(u,y),p(v,y),p(v,y,-.29),p(u,y,-.29),shade)
        w.near.pipe(p(u,low+.4,.01),p(v,low+.4,.01),.043,.043,steel,4,false)
      }else sheet.quad(p(u,sill),p(v,sill),p(v,top),p(u,top),opaque?0xc1c3c0:0x39616d,.94+.08*cos(21.43*j))
      if(opaque){
        w.near.quad(p(u,sill,.025),p(u+.042/len,sill,.025),p(u+.042/len,top,.025),p(u,top,.025),steel)
        continue
      }
      const size=j%4===0?.17:.071
      w.mid.pipe(p(u,.26+base,.03),p(u,top,.03),size,size,j%4===0?porcelain:steel,6,false)
      if(j%4===2)w.light.quad(p(u,top-.58,.06),p(v,top-.58,.06),p(v,top-.41,.06),p(u,top-.41,.06),0xffdda0)
    }
    if(!opaque)for(const h of [sill+.74,top-1.25])w.mid.pipe(p(0,h,.04),p(1,h,.04),.064,.064,steel,5,false)
  }
}

function conference(w:Work){
  const {body,colliders}=w
  // The blade-shaped hall wraps the smaller auditorium. Its connection to
  // the entrance spans the pedestrian link from the square to the shore.
  const hall:Point[]=[[330.71,472.74],[370.81,426.44],[424.79,426.22],[380.21,471.58],
    [374.61,475.66],[368.93,477.83],[363.21,479.07],[356.99,479.08],[351.8,478.14],
    [345.26,475.61],[339.35,471.49],[337.37,469.48],[330.8,475.82]]
  const equipment:Point[]=[[369.94,428.64],[423.75,427.64],[397.45,454.12]]
  frontage(w,hall,8.1,[2,10,11,12])
  body.column(364.06,459.12,[[8.53,14.83],[12.23,14.83],[12.46,15.1]],0xaab0b1,36)
  roof(body,hall,8.07,8.66,0xa9a49b)
  frontage(w,equipment,13.8,[2],8.6)
  roof(body,equipment,13.72,14.35,0xbdb9b2)
  disk(colliders,364.06,459.12,14.82,8.08)
  wall(colliders,[357,454],[387,433],15.6,8.1)
  passage(w,[314.8,4.67,486.55],[340,4.67,461.02],4.41,3.24,12)
  const foyer:Point[]=[[276.54,503.18],[292.73,502.76],[292.54,498.02],[284.57,490.31],
    [287.88,486.73],[292.8,486.59],[292.72,484.34],[311.24,484.24],[311.23,484.79],
    [316.75,480.09],[323.66,485.04],[339.63,500.65],[343.96,525.73],[262.36,541.33]]
  frontage(w,foyer,7.73,[0,1,2,3,4,5,7,10,11,13])
  roof(body,foyer,7.68,8.31,0xaca497)
  wall(colliders,[276,518],[330,508],21.6,7.6)
  wall(colliders,[299,499],[311,496],19.5,7.65)
  // Real entrance frames, fixed mullions and jamb reveals, recessed behind the steel eaves.
  for(const x of [294.99,298.79,303.01,306.89]){
    body.block(x,1.78,484.09,.16,3.56,.42,0xcfd1ca)
    w.near.block(x+.16,1.18,483.92,.055,.91,.12,0x444c50)
  }
  body.block(300.94,3.49,484.17,12.23,.22,.76,porcelain)
  w.light.block(300.94,3.52,483.76,11.87,.068,.07,0xffe0a3)
}

function umbrellas(w:Work){
  for(const x of [295.3,306.47]){
    const z=473.81
    w.body.column(x,z,[[-.1,.34],[.59,.34],[.76,.24],[4.48,.29],[4.85,.76]],0xc4c7c6,12)
    w.colliders.push({x,z,width:.61,depth:.61,yaw:0,height:4.9})
    const centre:V=[x,4.64,z]
    const rim:V[]=[[x-5.55,6.1,463.58],[x,6.17,463.58],[x+5.55,6.1,463.58],
      [x+5.55,5.79,z],[x+5.55,6.1,484.37],[x,6.17,484.37],[x-5.55,6.1,484.37],[x-5.55,5.79,z]]
    for(let j=0;j<rim.length;j++){
      const a=rim[j],b=rim[(j+1)%rim.length]
      w.glass.tri(w.glass.vertex(centre,0x7996a0),w.glass.vertex(a,0x86a4ac),w.glass.vertex(b,0x77969b))
      w.body.pipe(a,b,.105,.105,porcelain,6,false)
      const rail=(p:V):V=>[p[0],p[1]-.108,p[2]]
      w.light.pipe(rail(a),rail(b),.035,.035,0xfff0cc,4,false)
      w.body.pipe(centre,a,.109,.071,porcelain,6,false)
      w.mid.pipe([x,3.57,z],[(x+a[0])*.5,5.27,(z+a[2])*.5],.08,.062,steel,6,false)
      for(const t of [.34,.67]){
        const arm=(v:V):V=>[x+t*(v[0]-x),4.64+t*(v[1]-4.64)-.053,z+t*(v[2]-z)]
        w.near.pipe(arm(a),arm(b),.044,.044,steel,5,false)
      }
    }
    w.light.column(x,z,[[4.39,.39],[4.48,.39]],0xffedce,12)
  }
}

/** Shared by active streets and the distant waterfront. No dependence on
 * per-turn streaming or on the currently selected guide destination. */
export function createScienceCentre(s:Scenery){
  const root=new Group(),colliders:Obstacle[]=[],batches:Mesh[]=[],materials:MeshStandardMaterial[]=[]
  root.name='澳門科學館 · Centro de Ciência de Macau'
  let middle:Mesh|undefined,close:Mesh|undefined,disposed=false
  if(verified(s)){
    const form:Work={body:new Form(),glass:new Form(),light:new Form(),mid:new Form(),near:new Form(),colliders}
    gallery(form);planetarium(form);conference(form);belvedere(form);umbrellas(form)
    const finish=(roughness:number,metalness:number)=>{
      const m=new MeshStandardMaterial({vertexColors:true,roughness,metalness,side:DoubleSide,fog:true})
      materials.push(m)
      return m
    }
    const metal=finish(.43,.36),glass=finish(.22,.32),lamps=finish(.35,.11)
    const add=(src:Form,m:MeshStandardMaterial,name:string)=>{
      const mesh=new Mesh(src.geometry(),m)
      mesh.name=name;mesh.receiveShadow=true
      mesh.castShadow=m!==lamps
      root.add(mesh);batches.push(mesh)
      return mesh
    }
    add(form.body,metal,'展覽館、半球天文館及會議翼')
    add(form.glass,glass,'高架廊與雙傘天幕')
    add(form.light,lamps,'觀景環與入口照明')
    middle=add(form.mid,metal,'懸挑百葉及幕牆')
    close=add(form.near,metal,'鋁板拼縫與廊架')
  }
  return Object.assign(root,{
    colliders,
    update(camera:Vector3,night:number,wet:number){
      if(disposed||!middle||!close)return
      const d=hypot(Math.max(Math.abs(camera.x-319)-109,0),Math.max(Math.abs(camera.z-486)-61,0))
      middle.visible=d<(middle.visible?359:317)
      close.visible=d<(close.visible?156:134)
      const [metal,glass,lamps]=materials
      metal.roughness=.45-.16*wet
      glass.roughness=.21-.09*wet
      glass.envMapIntensity=1.32-.34*night
      // Use the same fog as the skyline. The low interior transoms stay
      // luminous at night while most of the silver cone remains in shade.
      metal.color.setScalar(.94-.49*night)
      glass.emissive.setHex(0x414e49);glass.emissiveIntensity=.18*night
      lamps.emissive.setHex(0xffdfa1)
      lamps.emissiveIntensity=night*(1.57-.19*wet)
    },
    dispose(){
      if(disposed)return
      disposed=true
      for(const mesh of batches)mesh.geometry.dispose()
      for(const m of materials)m.dispose()
      batches.length=0;materials.length=0
      middle=undefined;close=undefined;root.removeFromParent();root.clear()
    },
  })
}
