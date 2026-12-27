/** 新葡京酒店 · local origin on the hotel axis. Entrance faces almost due south.
 * Plans © OpenStreetMap contributors (ODbL). See design/roma/grand-lisboa.md
 * for the conflict between the map height and the architectural tip. */
import {DoubleSide,Group,Mesh,MeshBasicMaterial,MeshStandardMaterial,ShapeUtils,Vector2,type Vector3} from 'three'
import type {Scenery} from '../world/district.ts'
import type {Building,Point} from '../world/types.ts'
import type {Obstacle} from '../sim/physics.ts'
import {Form,tau,type V} from './furnish-form.ts'
import {LisboaGlass} from './lisboa-glass.ts'

const x=-806.33,z=-526.44,yaw=Math.atan2(24.55,57.85),c=Math.cos(yaw),s=Math.sin(yaw)
const tower=192182405,casino=192182404
const plans:Record<number,Point[]>={
  192182404:[
    [-850.29,-547.73],[-848.78,-544.05],[-856.65,-540.85],[-863.54,-532.05],
    [-865.38,-524.1],[-861.97,-515.49],[-858.33,-511.48],[-865.82,-500.07],
    [-860.32,-490.71],[-845.32,-478.22],[-834.95,-472.43],[-820.71,-468.13],
    [-815.71,-466.62],[-810.3,-466.86],[-804.59,-467.11],[-793.88,-467.59],
    [-787.65,-468.66],[-781.9,-471.02],[-774.27,-474.14],[-769.64,-475.91],
    [-765.21,-479.69],[-762.19,-484.33],[-760.44,-489.49],[-758.8,-497.73],
    [-762.13,-509.81],[-787.92,-572.33],
  ],
  192182405:[
    [-783.63,-499.5],[-841.48,-524.05],[-829.03,-553.37],[-771.17,-528.82],
  ],
}
function verified(list:Building[],id:number){
  const rows=list.filter(b=>b.id===id),plan=plans[id]
  return !!rows.length&&rows.every(b=>b.height===(id===tower?211.5:54)&&b.base===0&&b.heightSource==='height'&&
    b.kind==='yes'&&b.points.length===plan.length&&b.points.every(([u,v],j)=>u===plan[j][0]&&v===plan[j][1]))
}
type Layers={glazing:LisboaGlass;solid:Form;lights:Form;fins:Form;frames:Form;fine:Form;doors:Form}
const brass=0xc5a05b,bead=0xf1d290,bronze=0x66452a,black=0x36271f,slate=0x4f5158
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const {cos,sin,abs,max,min}=Math
const curve=(a:V,b:V,t:number):V=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]
const shift=(p:V,d:number):V=>[p[0],p[1],p[2]+d]
const local:Point[]=plans[casino].map(([u,v])=>[c*(u-x)+s*(v-z),-s*(u-x)+c*(v-z)])
const world=(u:number,v:number):Point=>[x+c*u-s*v,z+s*u+c*v]

// A continuous waist growing into ten leaves on each side. The same
// section function builds the back, forward face and exposed end returns.
const widths=[0,.16,.31,.4,.48,.54,.61,.69,.78,.89,1]
const end=[208,208,208,208,199,194,184,177,161,151]
const floor=[40,45,50,54,58,62,66,70,74,78,82,86,90,94,98,101,104,107,111,
  115,119,123,127,131,135,139,143,147,151,156,161,165,169,172,175,177,181,184,
  189,194,199,203,208]
function fan(q:Layers){
  for(const sign of [-1,1])for(let j=0;j<end.length;j++){
    const u0=widths[j],u1=widths[j+1]
    const wall=(u:number,r:number,face:number):V=>{
      const y=r+max(0,(r-184)/24)*13*min(1,(u/.48)**2)
      const lift=max(0,(y-95)/56)
      const waist=30.2+min(1,max(0,(87-y)/40))**2*1.39
      const out=waist*u+19*u**.84*lift**1.37
      const depth=15.9-5.9*u*u+.44*cos((y-42)*.037)+min(1,lift)*(.41+u*3.8)
      return [sign*out,y,face*(depth-.45*(u-u0)/(u1-u0))]
    }
    for(let i=1;i<floor.length&&floor[i]<=end[j];i++){
      const l=floor[i-1],h=floor[i]
      const belt=(l>=98&&l<107)||(l>=169&&l<175)
      const spandrel=(j>0&&j<8&&(l===98||l===104))||(l===169&&j<8)
      const crown=h===end[j],night=(7*j+i*3+sign+13)%11===0
      // Continuous vertical reflections follow individual leaves. Avoid a
      // repeating diagonal shade cycle that looked like a painted chevron.
      const glass=spandrel?0x483328:belt?0x8d7449:[0xe9d093,0xe5c884,0xf3d992,0xdcc185][j%4]
      for(const face of [-1,1]){
        const a=wall(u0,l,face),b=wall(u1,l,face),d=wall(u0,h,face),e=wall(u1,h,face)
        const t=1-(crown?.25:.11)
        const v=curve(a,d,t),w=curve(b,e,t)
        const gain=(.66+.29*min(1,h/170))*(.94+.047*cos(i*.72)+.042*sin(j*.89+face*.91))
        q.glazing.pane(a,b,w,v,glass,gain,abs(e[0]-d[0]))
        q.solid.quad(v,w,e,d,crown?bead:spandrel?0x392b25:0x8f7748)
        // A real dark reveal and a polished arris along each radial seam.
        const reveal=(p:V):V=>[p[0]-.34*sign,p[1],p[2]+face*.69]
        q.fins.quad(b,e,reveal(e),reveal(b),crown?bead:0x68472c)
        // A shadow joint and a separate polished lip instead of a tiny
        // cylinder through every storey. The dark ribs remain visible at 300 m.
        const bevel=(p:V):V=>[p[0]-.047*sign,p[1],p[2]+face*.607]
        q.fins.quad(reveal(b),reveal(e),bevel(e),bevel(b),0x473522)
        q.doors.quad(bevel(b),bevel(e),shift(e,.455*face),shift(b,.455*face),bead)
        const count=j<2?3:2
        for(let k=1;k<count;k++){
          const f=k/count,point=(v:V,w:V,t:number)=>shift(curve(v,w,t),face*.084)
          q.fins.quad(point(a,b,f-.014),point(a,b,f+.014),point(d,e,f+.014),point(d,e,f-.014),0x695a47)
        }
        if(night||belt||crown){
          const rim=(p:V)=>shift(p,face*.147)
          q.lights.quad(rim(v),rim(w),rim(curve(w,e,crown?.69:.48)),rim(curve(v,d,crown?.69:.48)),
            crown?0xffcf63:spandrel?0xf68330:night?0xffc871:0xef8b47)
        }
        if(crown){
          q.frames.pipe(d,e,.294,.294,brass,6)
          q.frames.pipe(shift(v,.131*face),shift(w,.131*face),.083,.083,bead,4,false)
        }
      }
      const outer=j===9||l>=end[j+1]
      if(outer){
        const p=wall(u1,l,-1),b=wall(u1,l,1),d=wall(u1,h,-1),e=wall(u1,h,1)
        q.glazing.quad(p,b,e,d,spandrel?black:0xc6a567)
        for(let k=0;k<7;k++){
          const a=curve(p,b,k/7),v=curve(d,e,k/7)
          q.fins.pipe(a,v,.124,.124,k%2?bronze:bead,5,false)
        }
        q.frames.pipe(d,e,.102,.102,bronze,5,false)
      }
    }
    const top=end[j]
    q.solid.quad(wall(u0,top,-1),wall(u0,top,1),wall(u1,top,1),wall(u1,top,-1),brass)
  }
}

// The restaurant dome and its open lattice finial are separate from the
// metallic sweep below it. Keep the cage hollow even from a distant eye.
function dome({glazing,solid,lights,frames,doors}:Layers){
  const profile:[number,number][]=[[204,14.8],[209,14.3],[215,13.4],[221,11.47],
    [226.4,8.27],[230,5.21],[231.17,4.38]]
  glazing.column(0,0,profile,0x6d6b64,24)
  const p=(a:number,y:number,r:number):V=>[cos(a)*r,y,sin(a)*r]
  for(let j=0;j<20;j++){
    const a=j*tau/20
    for(let i=1;i<profile.length;i++){
      const [y,r]=profile[i-1],[v,d]=profile[i]
      const l=p(a,y,r+.15),h=p(a,v,d+.15)
      frames.pipe(l,h,.127,.15,0x9e885a,5,false)
      doors.pipe(l,p(a+tau/20,v,d+.16),.057,.057,brass,4,false)
      doors.pipe(h,p(a+tau/20,y,r+.16),.057,.057,brass,4,false)
    }
  }
  solid.column(0,0,[[230.7,4.89],[232.88,4.89],[236.41,3.87],[240.34,3.2],[242.02,2.11]],0x765334,18)
  for(const [y,r] of [[232,4.96],[235.41,4.46],[238.57,3.95],[241.02,3.45]]){
    solid.pipe([0,y,0],[0,y+.62,0],r,r-.041,bead,16)
    lights.pipe([0,y-.137,0],[0,y+.049,0],r+.016,r+.016,0xffde84,16,false)
  }
  for(let j=0;j<6;j++){
    const a=tau*j/6
    const ray=(t:number):V=>p(a+.48*t,241.4+16.36*t,.17+2.94*sin(Math.PI*t)**.77)
    for(let i=1;i<=7;i++){
      const low=ray((i-1)/7),high=ray(i/7)
      solid.pipe(low,high,.149,.133,0x958973,5,false)
      if(i!==7)frames.pipe(low,p(a+.48*i/7+tau/6,high[1],Math.hypot(high[0],high[2])),.082,.07,bead,4,false)
    }
  }
  solid.pipe([0,257.68,0],[0,258,0],.42,.18,bead,8)
}

// Podium at the engraved footprint. Recede the gallery under the globe's
// projection without moving either road or the mapped circulation axis.
const front=(d:number)=>max(0,min(1,(d-5)/26))
function foot([u,v]:Point,t:number):Point{
  const inset=mix(1.17,5.94,front(v))*t
  const d=Math.hypot(u,v-12)
  return [u-u/d*inset,v-(v-12)/d*inset]
}
// Keep the high rear service levels behind the rotunda. Triangulating one
// sloping cap across a concave footprint produced a visible diagonal wall.
function terraces(q:Layers,rear:Point[]){
  for(let k=0;k<5;k++){
    const base=11.09+6.122*k,hi=base+6.122,stop=19.3-5.1*k
    const ring:Point[]=[]
    for(let j=0;j<rear.length;j++){
      const a=rear[j],b=rear[(j+1)%rear.length]
      if(a[1]<=stop)ring.push(a)
      if((a[1]<=stop)!==(b[1]<=stop))
        ring.push([mix(a[0],b[0],(stop-a[1])/(b[1]-a[1])),stop])
    }
    const points=ring.map(([u,v])=>new Vector2(u*(1-.013*k),v+(k-2)*.19))
    const pt=(j:number,y:number):V=>[points[j].x,y,points[j].y]
    for(const [a,b,c] of ShapeUtils.triangulateShape(points,[])){
      q.solid.tri(q.solid.vertex(pt(a,hi),slate),q.solid.vertex(pt(c,hi),slate),q.solid.vertex(pt(b,hi),slate))
    }
    for(let i=0;i<points.length;i++){
      const j=(i+1)%points.length
      const band=(low:number,top:number,f:Form,col:number)=>f.quad(pt(i,low),pt(j,low),pt(j,top),pt(i,top),col)
      band(base,base+1.3,q.solid,0x78604a)
      band(base+1.3,hi-.76,q.glazing,k%2?0x483e38:0x5a4e41)
      band(hi-.76,hi,q.solid,0xbc996a)
      if(ring[i][1]===stop&&ring[j][1]===stop)continue
      const n=Math.ceil(points[i].distanceTo(points[j])/3.18)
      for(let h=0;h<n;h++){
        const from=curve(pt(i,base+.96),pt(j,base+.96),h/n)
        const to=curve(pt(i,hi-.13),pt(j,hi-.13),h/n)
        q.fins.pipe(from,to,.142,.142,h%3?bronze:brass,4,false)
      }
      q.frames.pipe(pt(i,hi-.7),pt(j,hi-.7),.19,.19,bead,5,false)
    }
  }
}

function podium(q:Layers,obstacles:Obstacle[]){
  // The main doors sit behind the springers. Keep the upper setback and
  // the OSM survey intact, recessing only the southern lobby and its solids.
  const floor=local.map((p):Point=>{
    const [u,v]=foot(p,1)
    const portal=max(0,min(1,(27-abs(u))/14))*max(0,min(1,(v-37)/11))
    return [u,v-3.78*portal]
  }),rear=local.map(p=>foot(p,.67))
  const cap=rear.map(([u,v]):V=>[u,11.09,v])
  terraces(q,rear)
  const plan=rear.map(([u,v])=>new Vector2(u,v))
  for(const [a,b,d] of ShapeUtils.triangulateShape(plan,[])){
    q.solid.tri(q.solid.vertex(cap[a],slate),q.solid.vertex(cap[d],slate),q.solid.vertex(cap[b],slate))
  }
  for(let i=0;i<local.length;i++){
    const j=(i+1)%local.length
    const [u,v]=floor[i],[k,l]=floor[j]
    const len=Math.hypot(k-u,l-v),du=(k-u)/len,dv=(l-v)/len,fx=-dv,fz=du
    const theta=yaw+Math.atan2(dv,du),rearFace=(v+l)/2<5
    const pt=(t:number,y:number,out=0):V=>[u+du*t+fx*out,y,v+dv*t+fz*out]
    const barrier=(t:number,w:number,out:number,d:number,h:number)=>{
      const [a,,b]=pt(t,0,out),[xx,zz]=world(a,b)
      obstacles.push({x:xx,z:zz,width:w,depth:d,yaw:-theta,height:h})
    }
    const panel=(f:Form,start:number,end:number,b:number,t:number,out:number,col:number)=>
      f.quad(pt(start,b,out),pt(end,b,out),pt(end,t,out),pt(start,t,out),col)
    // Include the forward glazing, projecting brass stiles and pull handles.
    barrier(len/2,len+.06,rearFace?-.19:-.07,rearFace?.46:.7,10.87)
    panel(q.glazing,0,len,-.17,10.88,0,rearFace?0x91816b:0x392e29)
    q.solid.quad(pt(0,10.88),pt(len,10.88),cap[j],cap[i],0xae966b)
    const n=Math.max(1,Math.round(len/(rearFace?4.54:2.61))),pitch=len/n
    for(let k=0;k<n;k++){
      const a=k*pitch,b=a+pitch
      panel(q.solid,a,Math.min(a+.26,b),.02,10.46,.035,0xb39464)
      if(rearFace)continue
      panel(q.frames,a+.16,b-.06,.31,4.84,.151,(i+k)%3?0x35535a:0x6d5534)
      panel(q.frames,a+.16,b-.06,5.1,8.97,.151,0x513b2b)
      q.doors.pipe(pt(a+.176,.31,.166),pt(a+.176,9,.166),.084,.084,brass,5,false)
      q.doors.pipe(pt(b-.107,.31,.166),pt(b-.107,9,.166),.057,.057,brass,5,false)
      q.doors.pipe(pt(a+pitch*.52,.37,.17),pt(a+pitch*.52,4.84,.17),.055,.055,brass,5,false)
      q.doors.pipe(pt(a+pitch*.6,.91,.3),pt(a+pitch*.6,1.58,.3),.041,.041,bead,6)
    }
    if(!rearFace){
      for(const h of [.25,4.98,9.03])q.frames.pipe(pt(.01,h,.16),pt(len-.01,h,.16),.12,.12,brass,5,false)
      panel(q.lights,0,len,4.86,5.046,.365,0xffc274)
    }
  }
}

// Corbelled bronze ribs rise out of the covered gallery. The fin ends
// alternate over the pavement. Their feet stay inside the mapped envelope.
function gallery(q:Layers,obstacles:Obstacle[]){
  // Keep the original spacing on both flanks. Split just the axial
  // support into a pair of bronze jambs so the public doorway stays open.
  const piers=15,n=7,pitch=Math.PI*.613/7
  const angle=(i:number)=>i===7||i===8?
    Math.asin(((i===7?-2.08:2.08)-.4)/(52.9*.87)):(i<7?i-7:i-8)*pitch
  const arch=(a:number,h:number,dist:number):V=>[.4+sin(a)*52.9*dist,h,18+cos(a)*42.1*dist]
  for(let i=0;i<=piers;i++){
    const a=angle(i),entry=i===7||i===8
    const [u,,v]=arch(a,0,.87),[xx,zz]=world(u,v)
    // Each slab spans two opposite flats. Rotate with the profile, not
    // the tangent of the arcade. The brass collar projects at head height.
    // The door frame has a square backing aligned with the lobby.
    if(entry){
      obstacles.push({x:xx,z:zz,width:.44,depth:.44,height:2.07,yaw:-yaw})
      obstacles.push({x:xx,z:zz,width:2.44,depth:2.44,height:1.68,base:2.07,yaw:-yaw})
    }else for(let k=0;k<4;k++){
      const axis=-yaw+(2*k+1)*Math.PI/8
      for(const [r,base,height] of [[1.11,0,1.65],[1.35,1.65,2.45]]){
        obstacles.push({x:xx,z:zz,width:2*r*cos(Math.PI/8),depth:2*r*sin(Math.PI/8),height,base,yaw:axis})
      }
    }
    if(entry){
      q.solid.column(u,v,[[-.09,.21],[1.92,.21],[2.07,.22],[2.7,.87],[3.75,1.22]],0x634839,8)
      q.doors.column(u,v,[[.05,.22],[.23,.22],[.29,.214],[1.95,.214],[2.07,.24],[2.32,.61]],bead,8)
    }else{
      q.solid.column(u,v,[[-.09,1.11],[1.62,1.11],[1.86,.9],[3.75,1.46]],0x634839,8)
      q.doors.column(u,v,[[1.65,1.23],[1.88,1.25],[2.14,1.43]],bead,8)
    }
    for(const sign of [-1,1]){
      const half=abs(angle(i+sign)-a)*.5
      const slant=(t:number,edge:number,shell:number):V=>{
        // Each branch meets its neighbour at the same azimuth and returns
        // into the ellipsoid. Do not clip the tips in front of the glass.
        const r=.87+.061*Math.sin(t*Math.PI)-.015*t+shell
        return arch(a+sign*half*(.71*t*t+.29*t)+edge*(.013+.004*t),2.09+14.62*t,r)
      }
      for(let j=0;j<n;j++){
        const l=j/n,h=(j+1)/n
        const p=slant(l,-1,.01),b=slant(l,1,.01),u=slant(h,-1,.01),v=slant(h,1,.01)
        q.solid.quad(p,b,v,u,j%2?0x947449:0x846540)
        // A separate, recessed rib on both returns, visible through the
        // arch below the globe. The dark reveal separates the two gold lips.
        const inner=(t:number,m:number):V=>slant(t,m*.94,-.065+.008*t)
        const g=inner(l,-1),k=inner(l,1),r=inner(h,1),s=inner(h,-1)
        q.frames.quad(g,k,r,s,j%3?0xab8851:0xd5ad6b)
        for(const m of [-1,1]){
          q.doors.quad(slant(l,m,-.013),slant(h,m,-.013),inner(h,m),inner(l,m),0x392d24)
          q.doors.quad(inner(l,m),inner(h,m),slant(h,m*1.23,-.068),slant(l,m*1.23,-.068),bead)
        }
        q.frames.quad(b,slant(l,1,-.013),slant(h,1,-.013),v,bronze)
        q.frames.quad(p,u,slant(h,-1,-.013),slant(l,-1,-.013),black)
        q.doors.quad(slant(l,-1,-.013),slant(l,1,-.013),slant(h,1,-.013),slant(h,-1,-.013),black)
        q.doors.pipe(p,u,.084,.074,bead,5,false)
        q.doors.pipe(b,v,.075,.063,brass,5,false)
        q.fine.quad(slant(l,-.61,.01),slant(l,.61,.01),slant(h,.61,.01),slant(h,-.61,.01),0xb49565)
      }
    }
  }
  // An inlaid dark stone fan turns with the covered driveway. The outer
  // edge stops short of the public carriageway and the bus-stop shelter.
  const fan=(i:number,r:number,y:number):V=>{
    const a=(i/34-.5)*1.14
    return [.4+sin(a)*52.9*r,y,18+cos(a)*42.1*r]
  }
  for(let i=0;i<34;i++){
    q.frames.quad(fan(i,.823,.017),fan(i+1,.823,.017),fan(i+1,1.041,.017),fan(i,1.041,.017),i%4?0xb08460:0xc19a74)
    for(const r of [.88,.973,1.016])q.doors.quad(fan(i,r,.027),fan(i+1,r,.027),fan(i+1,r+.009,.027),fan(i,r+.009,.027),0x573d30)
    q.doors.quad(fan(i+.1,.829,.026),fan(i+.128,.829,.026),fan(i+.128,1.038,.026),fan(i+.1,1.038,.026),0xe2bd91)
  }
  // Half-moon metal sill and a shallow glass eyebrow at the two drop-offs.
  for(const u of [-8,11]){
    const h=5.02,v=50.6
    q.doors.block(u,h,v,10.82,.18,8.1,0x5d655e)
    for(let i=-3;i<=3;i++){
      const a=u+i*1.66
      q.doors.pipe([a,h-.21,v-3.87],[a,h-.21,v+3.99],.093,.069,0xb99564,5,false)
      q.doors.pipe([a,h,v+3.78],[a,h+2.84,v-3.34],.042,.042,slate,5,false)
    }
  }
}

function globe(q:Layers){
  const n=88,m=18
  const bulb=(a:number,t:number,d=0):V=>{
    const r=Math.sqrt(1-(t*.99)**2)
    return [.4+sin(a)*(53.74*r+d),28+26.11*t,18+cos(a)*(42.7*r+d)]
  }
  // Facets alternate by half a bay per ring, like the courses on the globe.
  // They are geometry with their own reflected light, including the underside.
  const tile=(i:number,j:number)=>bulb(tau/n*(i+(j%2)*.5),-.64+1.64*j/m)
  const colours=[0xc2a052,0xf2d995,0xb99d6d,0xd9c694,0xe7d292,0xab9a75,0xdac48d,0xe0cf9e,0xd5ab67,0xacaca0]
  const face=(a:V,b:V,d:V,key:number)=>{
    const hue=key%139===1?0x9d5042:key%103===49?0x648087:key%9===1?0x687382:colours[key%colours.length]
    const f=q.glazing,gain=(.1+.83*min(1,max(0,(a[1]-13)/24)))*(.65+.35*abs(sin(key*3.3)))
    const i=f.vertex(a,hue,gain),j=f.vertex(b,hue,gain),k=f.vertex(d,hue,gain)
    f.tri(i,j,k);f.scale(i,j,k,key)
  }
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){
    const a=tile(i,j),b=tile(i+1,j),l=tile(i,j+1),h=tile(i+1,j+1),k=317*i+53*j+i*j
    if(j%2){
      face(a,b,h,k);face(a,h,l,k+31)
    }else{
      face(a,b,l,k);face(b,h,l,k+31)
    }
    // Narrow ribs carry the mirrored scales. Interior edge directions
    // alternate across adjacent rows; use a single frame per shared edge.
    const lip=(v:V):V=>[.4+(v[0]-.4)*1.003,v[1]+.007,18+(v[2]-18)*1.003]
    for(const [p,r] of [[a,l],[j%2?a:b,j%2?h:l]]){
      const u=lip(p),v=lip(r)
      q.doors.quad(u,v,shift(curve(v,lip(b),.022),.018),shift(curve(u,lip(h),.022),.018),0x5a4023)
    }
    const inner=(p:V)=>[.4+(p[0]-.4)*1.005,p[1]+.015,18+(p[2]-18)*1.005] as V
    const u=inner(a),v=inner(b)
    q.fine.quad(u,v,curve(v,inner(h),.025),curve(u,inner(l),.025),0x624a33)
  }
  // The diagonal bronze lattice carries only abstract bands at night.
  for(const sign of [-1,1])for(let j=0;j<10;j++){
    const at=(k:number,delta:number):V=>{
      const r=k/m
      return bulb(tau*j/10+sign*r*1.03+delta,-.64+1.64*r,.237)
    }
    for(let i=0;i<m;i++){
      const a=at(i,-.013),b=at(i,.013),d=at(i+1,-.013),e=at(i+1,.013)
      q.solid.quad(a,b,e,d,(i+j)%3?0xddca95:0xa09e91)
      q.frames.pipe(a,d,.076,.076,bronze,4,false)
      if(sign===1||j%2===0){
        const rim=(p:V):V=>[.4+(p[0]-.4)*1.005,p[1],18+(p[2]-18)*1.005]
        q.lights.quad(rim(a),rim(curve(a,b,.39)),rim(curve(d,e,.39)),rim(d),j%2?0xf69e47:0xf7dc98)
      }
    }
  }
  q.solid.column(.4,18,[[53.7,8.1],[54.17,7.5]],brass,24)
}

// Curved sheet-metal returns carry plain place names and an original
// harbour pattern. No change to the glazed batch or the opening below.
function signature(q:Layers){
  for(const top of [true,false]){
    const n=top?24:12
    const at=(i:number,k:number):V=>{
      const t=i/n*2-1
      if(top)return [t*29.2,199.5+5.43*k+t*t*5.5,18.06+.41*t*t]
      const u=-13.92+t*(7.41+1.36*k)
      const y=13.16+k*6.32
      const r=1-((y-28)/26.11*.99)**2-((u-.4)/53.74)**2
      return [u,y,18+Math.sqrt(r)*42.7+1.66]
    }
    const back=(v:V)=>shift(v,top?-2.96:-2.48)
    for(let i=0;i<n;i++){
      const a=at(i,0),b=at(i+1,0),c=at(i+1,1),d=at(i,1)
      q.glazing.plate(a,b,c,d,5+1014*i/n,5+1014*(i+1)/n,top?4:150,top?119:447)
      for(const [u,v] of [[a,b],[d,c]]){
        q.solid.quad(u,v,back(v),back(u),bronze)
        q.frames.pipe(u,v,top?.16:.21,top?.16:.21,bead,5,false)
      }
      if(i===0||i===n-1){
        const l=i===0?a:b,h=i===0?d:c
        q.solid.quad(l,h,back(h),back(l),bronze)
        q.frames.pipe(l,h,.29,.29,brass,5,false)
      }
      if(top)continue
      const base=(j:number):V=>[-10.02+(j/n*2-1)*2.96,5.06,52.51]
      const low=base(i),high=base(i+1)
      q.solid.quad(low,high,b,a,i%2===0?0x99704c:0xe1ba85)
      q.frames.pipe(low,a,.109,.15,bronze,4,false)
      const fan=(j:number):V=>[-13.92+(j/n*2-1)*10.55,23.83,at(j,1)[2]+1.87]
      q.solid.quad(d,c,fan(i+1),fan(i),i%2===0?0x473425:0x624b39)
      q.frames.pipe(d,fan(i),.071,.112,brass,4,false)
      if(i%2===0)q.lights.quad(shift(low,.111),shift(curve(low,high,.72),.111),
        shift(curve(a,b,.72),.111),shift(a,.111),0xffc56c)
    }
  }
}

export function createGrandLisboa(data:Scenery){
  const root=new Group(),claimed=new Set<number>(),colliders:Obstacle[]=[]
  root.name='新葡京 · Grand Lisboa'
  root.position.set(x,0,z);root.rotation.y=-yaw
  const close=new Group(),mid=new Group()
  const batches:Mesh[]=[],materials:(MeshStandardMaterial|MeshBasicMaterial)[]=[]
  let glass:MeshStandardMaterial|undefined,metal:MeshStandardMaterial|undefined,lamps:Mesh|undefined
  let released=false
  if(verified(data.buildings,tower)&&verified(data.buildings,casino)){
    claimed.add(casino);claimed.add(tower)
    const q:Layers={glazing:new LisboaGlass(),solid:new Form(),lights:new Form(),fins:new Form(),
      frames:new Form(),fine:new LisboaGlass(),doors:new Form()}
    fan(q);dome(q);podium(q,colliders);gallery(q,colliders);globe(q);signature(q)
    const common={vertexColors:true,side:DoubleSide}
    const lumens=new MeshBasicMaterial(common)
    const map=q.glazing.atlas(),emissiveMap=map.clone()
    emissiveMap.channel=1
    glass=new MeshStandardMaterial({...common,map,emissiveMap,roughness:.237,metalness:.59})
    metal=new MeshStandardMaterial({...common,roughness:.49,metalness:.33})
    materials.push(glass,metal,lumens)
    const make=(group:Group,f:Form,m:MeshStandardMaterial|MeshBasicMaterial,title:string)=>{
      const mesh=new Mesh(f.geometry(),m)
      mesh.name=title;mesh.castShadow=m!==lumens&&group!==mid;mesh.receiveShadow=m!==lumens
      batches.push(mesh);group.add(mesh)
      return mesh
    }
    make(root,q.glazing,glass,'層疊玻璃與萬象球')
    make(root,q.solid,metal,'窗帶、平台及頂飾')
    lamps=make(root,q.lights,lumens,'扇冠與球面燈帶')
    make(mid,q.fins,metal,'展翼及玻璃收口')
    make(mid,q.frames,metal,'金屬肋與外廊')
    make(close,q.fine,glass,'三角鏡面小鉸邊')
    make(close,q.doors,metal,'拱架、銅腳、門廊')
    root.add(mid,close)
    close.visible=mid.visible=false
  }
  return Object.assign(root,{
    claimed:claimed as ReadonlySet<number>,colliders,
    update(camera:Vector3,night:number,wet:number){
      if(released||!glass||!metal||!lamps)return
      const dist=Math.hypot(camera.x-x,camera.z-z)
      mid.visible=dist<(mid.visible?512:475)
      close.visible=dist<(close.visible?215:191)
      lamps.visible=night>.02
      glass.roughness=.235-.112*wet;metal.roughness=.49-.183*wet
      glass.envMapIntensity=1.43-.52*night
      glass.emissive.setHex(0xfff1d4);glass.emissiveIntensity=.13+night*1.08
      metal.emissive.setHex(0xffb552);metal.emissiveIntensity=night*.031
      ;(lamps.material as MeshBasicMaterial).color.setScalar(.4+night*2.28)
    },
    dispose(){
      if(released)return
      released=true
      for(const m of batches)m.geometry.dispose()
      glass?.emissiveMap?.dispose();glass?.map?.dispose()
      for(const m of materials)m.dispose()
      batches.length=0;materials.length=0;colliders.length=0
      close.clear();mid.clear();root.removeFromParent();root.clear()
    },
  })
}
