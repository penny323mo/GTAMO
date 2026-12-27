import type {Edge} from './sightline-kit.ts'
import {at,rnd,tone,type Sheet,type Site} from './west-kit.ts'
import {cornice,shaft} from './west-portals.ts'

// The turn is part of 192179915. The porte-cochere is on segment 7, farther
// along Sun Yat-Sen. There is no second hotel entrance at the intersection.
export const waterfrontEdges=[8,9,10,11,12,13,14,15]
const sand=0xf2d39c, limestone=0xe6c398, brass=0xb48855, bronze=0x66503b
const courses=[7.08,10.21,13.34,16.47]

// Cut the wall in section so even the skyline mesh shows the recesses. Matching
// bisectors keep the reveals joined across the five short survey segments.
function shell(s:Site,f:Edge,height:number,previous?:Edge,next?:Edge){
 const course=(section:number[][],sheet=s.far.body)=>cornice(sheet,f,0,f.l,section,previous,next)
 course([[-.075,0],[.26,0,0x595249],[.297,-.034,0xa59782],[.313,-.26,0x756553]])
 course([[.313,-.26],[4.07,-.26,0x51666a,8]],s.far.glass)
 const wall=[[4.07,-.26],[4.07,.73,0x85684d],[4.16,.84,0xe1be81],[4.32,.86,0x715337],
  [4.45,.82,0xf7dfb0],[4.82,.44,limestone],[4.86,.17,0x9e7650],[5.24,.17,0x725136],
  [5.37,.28,0xb29568]]
 for(const y of courses){
  wall.push([y,.28,sand],[y+.07,.207,0x947044],[y+.07,.015,0x726552],
    [y+.94,.015,0x352e29],[y+.94,.258,0x4a3624],[y+1,.28,brass])
 }
 wall.push([height-1.31,.28,sand],[height-1.24,.12,brass],[height-.74,.12,bronze],
  [height-.69,.47,0x714f39],[height-.53,.54,brass],[height-.26,.53,limestone],
  [height,.61,0xf5e4ca],[height,0,0x89775f])
 course(wall)
 course([[4.165,.847],[4.193,.89,0xffdaa0,3],[4.26,.89,brass],[4.28,.848,0x9e763d]],s.mid.body)
 // Only the two outer ends abut straight generic walls. Close their profiles
 // back to the ring, including the ground-floor jambs. Reverse the far cap.
 for(const start of [true,false]){
  if(start?previous:next)continue
  const u=start?0:f.l
  const cap=(x:number,y:number,d:number,z:number)=>{
   if(x===y||(!d&&!z))return
   // From the start of a projecting wall the exposed face points left,
   // whereas a recessed jamb faces right.
   const flip=!start
   const a=at(f,u,x,0),b=at(f,u,x,d),c=at(f,u,y,z),e=at(f,u,y,0)
   if(flip)s.far.body.quad(b,a,e,c,bronze)
   else s.far.body.quad(a,b,c,e,bronze)
  }
  const a=at(f,u,.26,0),b=at(f,u,.297,-.034),c=at(f,u,.313,-.26),d=at(f,u,.313,0)
  if(start)s.far.body.quad(a,b,c,d,bronze)
  else s.far.body.quad(d,c,b,a,bronze)
  cap(.313,4.07,-.26,-.26)
  for(let i=1;i<wall.length;i++)cap(wall[i-1][0],wall[i][0],wall[i-1][1],wall[i][1])
 }
}

/** Sloped edges catch light on opposite edges of the bronze studs. The back is
 * embedded in the inset band. No alpha, billboard, logo or reproduced image. */
function stud(b:Sheet,f:Edge,x:number,y:number,r:number,tint:number){
 const p=(k:number,d:number,w:number)=>at(f,x+w*Math.cos(k*Math.PI/5),y+w*Math.sin(k*Math.PI/5),d)
 for(let i=0;i<10;i++){
  const edge=tone(tint,.78+.29*Math.sin((i+.5)*Math.PI/5))
  b.quad(p(i,.012,r),p(i+1,.012,r),p(i+1,.084,r*.79),p(i,.084,r*.79),edge)
 }
 // A convex decagon can be filled by four quads from vertex zero.
 for(let k=1;k<=7;k+=2)b.quad(p(0,.084,r*.79),p(k,.084,r*.79),p(k+1,.084,r*.79),p(k+2,.084,r*.79),tint)
}

function lowerFront(s:Site,f:Edge,left:number,right:number,seed:number,solid:boolean){
 const width=right-left,x=(left+right)/2,m=s.mid.body,n=s.near.body
 const pier=Math.min(.29,width*.092)
 for(const side of [-1,1]){
  const u=x+side*(width*.5-pier*.5-.054)
  m.trim(f,u,2.17,.145,pier,3.86,.42,limestone)
  n.trim(f,u,.47,.191,pier+.05,.63,.244,0x665b51)
  n.face(f,u-.031,u+.031,.82,4.076,.159,0xf2cc90,1)
 }
 if(solid){
  m.trim(f,x,2.145,-.059,width-2*pier-.16,3.86,.214,tone(0xd7b885,.9+rnd(seed)*.15))
  for(let j=0;j<3;j++)n.face(f,left+pier+.08,right-pier-.08,1.07+j*.944,1.09+j*.944,-.033,0x715a40)
 }else{
  const nLights=Math.max(2,Math.round(width/1.43))
  for(let j=1;j<nLights;j++)m.trim(f,left+j*width/nLights,2.18,-.157,.093,3.75,.11,0xc09e73)
  n.trim(f,x,3.13,-.127,width-2*pier-.09,.107,.134,0x8c7151)
  n.face(f,left+pier+.08,right-pier-.08,3.88,3.97,-.18,0xe2a962,1)
 }
}

/** Group the long east elevation into dark reveals and broad, uninterrupted
 * stone bays. Roundels are restricted to the turn and short accent bays. */
export function waterfrontReturn(s:Site,faces:Edge[],h:number){
 for(const i of waterfrontEdges){
  const f=faces[i],long=i===15
  shell(s,f,h,i===8?undefined:faces[i-1],i===15?undefined:faces[i+1])
  // The inner glazing lines turn before the sharp outer survey vertices.
  // Full-height bronze columns close both outside corners, even at far LOD.
  if(i===9||i===14)shaft(s.far.body,f,0,0,.295,-.065,4.08,0xb79867,16)
  const bays=long?12:1,pitch=f.l/bays
  for(let j=0;j<bays;j++){
   const a=j*pitch,b=a+pitch,seed=i*197+j*7
   const broad=long&&[1,2,4,6,7,9,10].includes(j)
   const lower=long?3:i===8?2:1
   const w=pitch/lower
   for(let p=0;p<lower;p++)lowerFront(s,f,a+p*w,a+(p+1)*w,seed+p,broad&&p!==1)
   if(broad){
    const x=a+pitch*.5
    s.mid.body.trim(f,x,12.01,.648,pitch-.086,13.59,.72,tone(limestone,.87+.24*rnd(seed)))
    for(let k=0;k<6;k++){
     const y=5.84+k*2.37
     s.mid.body.face(f,a+.046,b-.046,y,y+.088,.674,k===5?0xf3e9d5:0xb09c80)
     if(j%2)s.near.body.face(f,a+.046,b-.046,y+.105,y+.31,.677,0xffefd3)
    }
    for(const u of [-.32,0,.32])s.near.body.face(f,x+pitch*u-.021,x+pitch*u+.021,5.23,18.75,.689,0xa2896f)
   }else{
    for(let k=0;k<courses.length;k++){
     const y=courses[k],n=long||i===8?5:2
     // The inlay stays in the deep reveal. The horizontal joint continues
     // through the outer stone bays without a new collision volume.
     for(let p=0;p<n;p++){
      const choice=seed+k*89+p*31
      const x=a+pitch*(p+.23+.54*rnd(choice))/n
      const r=.079+.17*rnd(choice+1)
      const center=y+.49+(rnd(choice+2)-.5)*.26
      stud(s.near.body,f,x,center,r,(k+p)%3===1?0xd3c6af:0xcd9c5d)
      if(r>.16&&p%2===0)stud(s.near.body,f,x+.31,center-.155,.06,0xead8a1)
     }
     const lo=k?courses[k-1]+1:5.37
     const joints=Math.max(1,Math.round(pitch/2.8))
     for(let p=1;p<joints;p++){
      const x=a+p*pitch/joints
      s.near.body.face(f,x-.019,x+.019,lo,y,.301,0xb4986b)
     }
    }
   }
   const r=long?.34:.143
   // Recessed shadows at the panel returns and small upright brass blades.
   // Leave space at the obtuse arc ends for the mitred course.
   const u=a+(long?.22:.235)
   s.mid.body.trim(f,u,12.11,.459,r,13.57,.46,0xd1aa70)
   s.near.body.trim(f,u,12.11,.507,r*.25,13.55,.066,0xf2d7a2,1)
  }
 }
}
