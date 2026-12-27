import {random} from './furnish-form.ts'
import {deck,faces,floor,plant,type Forms,type Plate} from './nape-offices-frame.ts'

// Lot 25. The champagne screens turn onto the long south return, while the
// lower silver blades stop at staggered heights above the column arcade.
export function curtain(k:Forms,p:Plate){
 const {x,z,w,d,levels}=p,{frame:f,detail:t,glass}=k
 const top=floor(levels),step=floor(levels-5),tall=levels===17
 const gold=0xe6bd75,silver=0xb2c6d0,dark=0x33444d,rng=random(2500+levels)
 const core={...p,w:w-5.5,d:d-7}
 f.casting(x,z,[[.018,core.w,core.d,1.3],[6.6,core.w,core.d,1.3]],0x343e43)
 deck(f,p,6.17,.59,-.28,0xb8c7cb)
 // Dark spandrels are folded around the outside corners behind the glass.
 for(const [a,b,inset] of [[6.17,step,0],[step,step+1.94,1.23],[step+1.94,top,0]]){
  f.casting(x,z,[[a,w-2*inset,d-2*inset,.74],[b,w-2*inset,d-2*inset,.74]],0x162832)
 }
 deck(f,p,step,.36,.68,0xabc1c9)
 deck(f,p,step+2.14,.28,.57,gold)
 deck(f,p,top+.2,.44,.46,0xc5a369)
 plant(f,p,top+.22)
 for(const {nx,nz,length,bar,panel} of faces(p)){
  const bays=nx?22:18,span=(length-1.52)/bays,start=-length/2+.76
  const sun=nz===1,outer=nx===(tall?1:-1)
  for(let j=0;j<bays;j++){
   const a=start+span*j,b=a+span,centre=(a+b)/2
   const glassTint=[0x345365,0x39586a,0x426172,0x263e50,0x314b5e][Math.floor(rng()*5)]
   for(let i=1;i<levels;i++){
    if(i===levels-5)continue
    const low=floor(i)+.23,hi=floor(i+1)-.45
    // Glass, seals and closed internal roller shades occupy different planes.
    panel(glass,a+.046,b-.046,low,hi,.027,glassTint,(.66+.43*rng())*(.76+.40*i/levels))
    if(rng()<.22)panel(glass,a+.082,b-.082,hi-.48-rng()*1.46,hi-.025,.049,0x74909d,.73)
    panel(t,a+.032,b-.032,low-.052,low+.024,.062,0x8098a3)
   }
   bar(f,a,top/2+3.08,.084,.085,top-6.16,.13,0x59717d)
   const deep=sun&&(tall?j<13:j>=6)
   const lower=deep?6.42:step+2.05
   bar(f,a,(top+lower)/2,.34,.277,top-lower,.73,gold)
   bar(t,a-.098,(top+lower)/2,.73,.042,top-lower,.076,0xf6dfac)
   if(deep)continue
   const from=outer?floor(4+(j*5%6)):floor(3+(j*7%4))
   for(const offset of [0,.5])bar(f,a+offset*span,(step+from)/2,.33,.117,step-from,.48,silver)
   if(j%3===1){
    bar(f,centre,4.02,.075,.84,8.04,1.05,0x929da5)
    bar(f,centre,10.02,.72,1.52,9.95,.95,0xd7dde0)
    bar(t,centre,5.28,.78,1.58,.23,1.08,0x5c7379)
   }
  }
  for(let i=2;i<levels;i++){
   const band=i>levels-5||sun&&i%3===1
   bar(band?f:t,0,floor(i)-.11,band?.31:.08,length-.68,band?.24:.094,band?.82:.18,band?gold:dark)
  }
  bar(f,0,step+1.03,-1.15,length-3.54,1.48,.26,0x284159)
  for(let j=-3;j<=3;j++)bar(t,j*length/8,step+1,-.4,.23,1.92,1.25,silver)
  // Recessed vestibule behind the exposed load-bearing piers.
  for(let j=-4;j<=4;j++){
   const a=j*length/10
   bar(f,a,2.88,-1.21,.61,5.76,.84,0xc9c9bc)
   bar(glass,a,2.42,nx?-2.71:-3.46,length/10-.13,4.53,.18,0x223844)
   bar(k.lamps,a,5.46,-1.42,1.53,.102,.31,0xffdb98)
  }
  // Red temporary perimeter steel, just visible above the gilded cap.
  bar(t,0,top+1.94,-.23,length-.72,.18,.31,0x903e2a)
  for(let j=-5;j<=5;j++)bar(t,j*(length-1.16)/10,top+1.02,-.23,.131,1.91,.19,0x873b2d)
 }
 // Active fit-out behind two suspended, narrow scaffold screens in the gap.
 const side=tall?-1:1,inner=faces(p).find(a=>a.nx===side)!
 for(const u of [-11,-3.2]){
  inner.panel(k.mesh,u,u+7.46,3.4,top+1,.97,0x0c8980)
  for(let i=1;i<levels;i++)inner.bar(t,u+3.73,floor(i),1.01,7.55,.082,.14,0xc9d8cb)
  for(let i=0;i<=4;i++)inner.bar(t,u+i*1.87,top/2+1,1.04,.069,top-2,.14,0x93b3a6)
 }
}
