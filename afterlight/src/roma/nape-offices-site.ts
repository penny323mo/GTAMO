import {random,type Form,type V} from './furnish-form.ts'
import {deck,faces,floor,inset,plant,type Forms,type Plate,type Site} from './nape-offices-frame.ts'

function crane(f:Form,x:number,z:number,base:number,reach:number){
 const c=0xe6a441,foot=base-1.5,head=base+9.21
 for(const side of [-1,1]){
  for(const d of [-1,1])f.block(x+side*.82,(head+foot)/2,z+d*.82,.16,head-foot,.16,c)
  for(let i=0;i<6;i++){
   const u=i%2?-.81:.81,y=foot+1.77*i
   f.pipe([x-u,y,z+side*.82],[x+u,y+1.77,z+side*.82],.08,.08,c,4,false)
   f.pipe([x+side*.82,y,z-u],[x+side*.82,y+1.77,z+u],.08,.08,c,4,false)
  }
 }
 f.block(x,head,z,2.46,.67,2.36,0x745c39)
 f.block(x-1.28,head+.96,z,1.33,1.66,1.94,0xfcdf9c)
 f.block(x-1.28,head+1.16,z,1.38,.83,2.01,0x314853)
 for(const side of [-1,1]){
  f.block(x,head+.5,z+side*.79,reach*2,.14,.15,c)
  for(let i=0;i<14;i++){
   const u=-reach+2*reach*i/14,v=u+2*reach/14
   const a:V=[x+(u+v)/2,head+2.12,z]
   for(const h of [u,v])f.pipe(a,[x+h,head+.5,z+side*.79],.071,.071,c,4,false)
  }
  f.pipe([x,head+4.94,z],[x+side*reach*.83,head+2.12,z],.046,.046,0x404b53,4,false)
 }
 f.block(x,head+2.12,z,reach*2,.14,.16,c)
 f.block(x,head+3.42,z,.24,3.2,.24,c)
 f.block(x-reach+2.13,head+.69,z,3.36,1.07,1.79,0x838780)
}

// Lot 12. Exposed horizontal slab edges remain legible through the loose,
// stitched construction cloth. The core, column grid and returns are solids.
export function scaffold(k:Forms,p:Plate){
 const {x,z,w,d,levels}=p,{frame:f,detail:t}=k
 const top=floor(levels),rng=random(1200+levels),long=levels===21
 f.casting(x,z,[[.01,w*.49,d*.48,.7],[top+3.24,w*.49,d*.48,.7]],0x8f9593)
 for(let i=1;i<=levels;i++)deck(f,p,floor(i),i===1?.72:.38,i%4===0?.39:.06,i%4===0?0xd2d8d1:0xb2b4ad)
 plant(f,p,top+.02)
 for(const {length,point,bar,panel,nx} of faces(p)){
  const bays=Math.round(length/3.96),pitch=(length-.42)/bays
  for(let j=0;j<bays;j++){
   const a=-length/2+.21+j*pitch,b=a+pitch
   bar(f,a+.4,top/2,-.78,.65,top,.73,0xbcbcb3)
   bar(f,a+.4,top/2,-6.1,.56,top,.61,0x939897)
   bar(t,a,top/2+.72,.94,.082,top+1.44,.086,0xdac9aa)
   for(let i=1;i<levels;i++){
    const y=floor(i),h=floor(i+1)
    if(i<=6||nx!==0&&i<=10)panel(k.glass,a+.34,b-.12,y+.32,h-.53,-1.11,0x496374,.7+rng()*.45)
    if((i+j*2)%5===1)t.pipe(point(a,y,.97),point(b,h,.97),.044,.044,0xc5b699,4,false)
    if(j===2&&i%4===3)bar(k.lamps,a+1.8,h-.76,-.88,1.24,.12,.32,0xffdb98)
   }
   // Separate hanging panels bow out at mid-span, with occasional openings
   // for a hoist. Scaffold poles remain visible in front of the textile.
   for(let i=0;i<levels;i+=2){
    if(j===2&&i<4||i===0&&j%3===0)continue
    const low=i===0?1.8:floor(i),high=floor(Math.min(i+2,levels))+(i+2>=levels?.94:0)
    const m=(a+b)/2,out=1.01+.28*rng(),drop=.095+.35*rng(),gain=.69+.34*rng()
    const green=i<4?0x177b70:long?0x159186:0x0c807b
    const l=point(a,low,.88),q=point(m,low-drop*.43,out),r=point(b,low,.88)
    const h=point(a,high,.88),v=point(m,high-drop,out),e=point(b,high,.88)
    k.mesh.quad(l,q,v,h,green,gain);k.mesh.quad(q,r,e,v,green,gain*.9)
   }
  }
  for(let i=1;i<=levels;i++){
   bar(t,0,floor(i)+.11,.94,length,.086,.117,0xe9d8ba)
   bar(t,0,floor(i)+.89,.94,length,.064,.104,0xa49377)
   if(i%4===0)bar(f,0,floor(i)-.29,1.12,length+.74,.21,.71,0xa7bfaf)
  }
  bar(f,0,5.27,.92,length+.64,.41,2.73,0x477263)
 }
 crane(t,x+(long?4.6:-3.9),z-(long?7.9:5.35),top,long?13.65:15.65)
}

export function yard(k:Forms,site:Site){
 const {w,d,id}=site,{frame:f,detail:t,lamps}=k
 const r=random(id),dark=0x374e52,white=0xe1e4d9
 f.block(0,.008,0,w-2*inset,.04,d-2*inset,0x898880)
 // A shallow services plinth maintains the central view through to the sky.
 f.block(0,2.93,-d*.29,25.36,5.86,11.6,0xb9b6a9)
 f.block(0,5.92,-d*.29,25.69,.39,11.97,0xded8c2)
 for(let j=-8;j<=8;j++)f.block(j*1.34,3.24,-d*.29+5.87,.97,3.76,.18,0x405464)
 for(const {length,bar,point,panel,nz} of faces({x:0,z:0,w:w-2*inset,d:d-2*inset})){
  const count=Math.ceil(length/2.65),span=length/count
  bar(f,0,1.19,0,length,2.38,.14,white)
  bar(f,0,.155,0,length+.15,.31,.28,0x808689)
  bar(f,0,2.394,0,length+.2,.085,.215,0x5c7071)
  for(let j=0;j<count;j++){
   const a=(j-count/2)*span
   bar(t,a,1.28,.083,.058,2.18,.075,0x9aa9a9)
   panel(t,a+.07,a+span-.078,.32,2.31,.072,0xdfe2db,.85+.16*r())
   panel(t,a+.035,a+span-.03,.36,.53,.09,id===12?0x467e72:0x366c79)
   if(j%6===0){
    bar(t,a,2.56,.04,.065,.39,.083,dark)
    bar(lamps,a,2.76,.09,.214,.15,.175,0xffab45)
   }
  }
  const entrance=nz?0: -length*.18
  bar(f,entrance,1.59,.12,8.74,3.18,.19,id===12?0x225c57:0x355768)
  for(let j=-12;j<=12;j++)bar(t,entrance+j*.335,1.51,.237,.032,2.98,.046,0x789296)
  for(const dir of [-1,1]){
   bar(f,entrance+dir*4.46,1.72,.14,.34,3.44,.46,dark)
   bar(f,entrance+dir*2.18,.73,.248,4.24,.29,.09,white)
   bar(t,entrance+dir*.042,1.62,.26,.078,3.24,.095,0xc6c6b5)
   for(let j=0;j<6;j++){
    const a=entrance+dir*(.21+j*.68)
    t.quad(point(a,.59,.298),point(a+.32,.59,.298),point(a+.1,.87,.298),point(a-.22,.87,.298),0xc84e32)
   }
   bar(lamps,entrance+dir*4.46,3.49,.13,.27,.18,.26,0xfba243)
  }
  // Covered access header and boxed site notices above the white skirting.
  bar(f,entrance,3.25,.12,9.26,.18,.74,dark)
  bar(t,entrance,2.645,.29,6.62,.91,.088,dark)
  for(const a of [entrance+6.22,entrance+8.84]){
   bar(t,a,1.55,.116,2.41,1.18,.076,dark)
   bar(t,a,1.55,.15,2.29,1.10,.036,0xd8ded1)
  }
 }
}
