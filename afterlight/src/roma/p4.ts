/** Measured canopy perimeter and path centreline. The wall is inset so the
 * edge of the circular roof projects over the bolted curtain. */
import {type Form,type V} from './furnish-form.ts'
import type {Point} from '../world/types.ts'
import type {Obstacle} from '../sim/physics.ts'

type Frame={
  point:(d:number,b:number,h:number)=>V
  box:(f:Form,d:number,b:number,h:number,width:number,depth:number,height:number,color:number)=>void
  solid:(d:number,b:number,width:number,depth:number,height:number,base?:number)=>void
  sign:(d:number,b:number,h:number,width:number,height:number,row:number)=>void
}
type Work={body:Form;panes:Form;trim:Form;light:Form;boxes:Obstacle[]}
const steel=0x87918e,bright=0xcbd3d0,dark=0x384546,glass=0x79a6a3
export function p4(w:Work,f:Frame,plan:Point[]){
  const {body,panes,trim,light}=w,{point:p,box,solid,sign}=f
  const crown=p(4.12,-2.39,4.19),eye=p(4.12,-2.39,0)
  const inner=(q:V,f:number,y:number):V=>[eye[0]+(q[0]-eye[0])*f,y,eye[2]+(q[2]-eye[2])*f]
  const rim=plan.map(([x,z]):V=>[x,4.083,z])
  const shell=rim.map(q=>inner(q,.823,0))
  // The entrance is between survey corners three and five, not centred on
  // the long axis of the roof. Keep the 2.4 m footway clear to the doors.
  shell[3]=p(1.48,1.38,0);shell[4]=p(1.48,-1.38,0)
  function wall(a:V,b:V){
    const dx=b[0]-a[0],dz=b[2]-a[2]
    w.boxes.push({x:(a[0]+b[0])/2,z:(a[2]+b[2])/2,width:Math.hypot(dx,dz),depth:.124,
      height:4.01,base:0,yaw:-Math.atan2(dz,dx)})
  }
  const c=panes.vertex(crown,glass)
  for(let i=0;i<rim.length;i++){
    const j=(i+1)%rim.length,a=rim[i],b=rim[j],u=shell[i],v=shell[j]
    const inside=inner(a,.945,3.958),next=inner(b,.945,3.958)
    const rib=inner(a,.27,4.05)
    // Tempered roof panes rest on radial outriggers over a rolled steel rim.
    panes.tri(c,panes.vertex(b,i%3?0xa8c1ba:0xb6cec6),panes.vertex(a,0x89aeab))
    panes.quad(a,b,inner(b,1,4.052),inner(a,1,4.052),0x56716c)
    body.pipe(inside,next,.065,.065,steel,7,false)
    body.pipe(inside,rib,.049,.057,0x6d7774,6,false)
    trim.pipe(inner(a,.97,4.046),inner(a,.26,4.125),.013,.013,dark,4,false)
    const h=(q:V,y:number):V=>[q[0],y,q[2]]
    body.pipe(h(u,.028),h(u,4.025),.055,.055,steel,7,false)
    trim.pipe(h(u,3.9),h(u,4.12),.074,.074,bright,6,false)
    body.pipe(h(u,3.954),h(v,3.954),.038,.038,bright,6,false)
    body.pipe(h(u,2.38),h(v,2.38),.034,.034,steel,6,false)
    const entry=i===3
    if(!entry){
      wall(u,v)
      body.pipe(h(u,.12),h(v,.12),.102,.102,0x7a817c,6,false)
      body.pipe(h(u,.934),h(v,.934),.032,.032,bright,6,false)
    }
    for(const [lo,hi] of [[.15,2.37],[2.39,3.99]]){
      if(entry&&lo<1)continue
      panes.quad(h(u,lo),h(v,lo),h(v,hi),h(u,hi),i%4?glass:0x92b8b6)
      for(const t of [.075,.925])for(const y of [lo+.108,hi-.107]){
        const x=u[0]+(v[0]-u[0])*t,z=u[2]+(v[2]-u[2])*t
        const q:V=[x,y,z]
        trim.pipe(inner(q,.985,y),inner(q,1.018,y),.027,.041,bright,6)
      }
    }
  }
  for(let i=0;i<rim.length;i++){
    const a=inner(rim[i],.27,4.05),b=inner(rim[(i+1)%rim.length],.27,4.05)
    body.pipe(a,b,.054,.054,steel,6,false)
  }
  // A landing and visible lift lobby only. The -2 pedestrian path is not
  // promoted to a street-level walkable tunnel.
  box(body,2.93,-1.94,1.832,1.98,2.45,3.66,0xb1b0a6)
  solid(2.93,-1.94,1.98,2.45,3.66)
  box(body,3.91,-.54,1.803,1.67,2.5,3.61,0xabb1ac)
  solid(3.91,-.54,1.67,2.5,3.61)
  for(const s of [-1,1]){
    box(trim,3.016,-.42+s*.419,1.116,.073,.823,2.233,0x737f82)
    box(body,2.974,-.42+s*.874,1.134,.146,.07,2.268,bright)
    box(trim,2.97,-.42+s*.023,1.102,.028,.024,2.185,dark)
    box(trim,1.5,1.372*s,1.181,.11,.065,2.363,0x526363)
  }
  box(body,2.972,-.42,2.32,.15,1.85,.12,dark)
  box(light,2.887,-.42,2.32,.032,.194,.053,0xd1ffd9)
  box(light,1.59,.03,2.366,.28,2.61,.04,0xfff2d9)
  box(trim,1.65,-1.4,1.1,.10,.10,.26,dark)
  for(const x of [2.1,4.18,6.21]){
    body.pipe(p(x,-3.61,.12),p(x,-3.61,1.003),.032,.032,steel)
    body.pipe(p(x,-6.25,.12),p(x,-6.25,1.003),.032,.032,steel)
  }
  for(const b of [-3.61,-6.25])for(const y of [.48,1.01]){
    body.pipe(p(2.04,b,y),p(6.29,b,y),.039,.039,bright)
  }
  for(let i=0;i<8;i++){
    const d=2.35+.456*i
    box(body,d,-4.925,.021,.447,2.53,.047,0x686f6d)
    box(trim,d+.201,-4.925,.055,.022,2.49,.029,bright)
  }
  box(body,5.933,-4.6,1.532,1.61,3.5,3.068,0x90988e)
  solid(5.933,-4.6,1.61,3.5,3.068)
  for(let j=0;j<6;j++){
    box(trim,1.86,-2.84,.51+j*.546,.018,.217,.015,0x84857e)
  }
  sign(1.31,-.13,2.937,3.14,.752,3)
}
