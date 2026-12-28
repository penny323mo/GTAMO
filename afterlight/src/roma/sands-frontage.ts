import type {Point} from '../world/types.ts'
import {Form} from './furnish-form.ts'
import {edge,edges,locate,type Edge,type Batch} from './sightline-kit.ts'

// Local metres, © OpenStreetMap contributors (ODbL 1.0). The site outline
// includes projecting eaves above the Monte Carlo bend and the taxi lane.
// See design/roma/sands.md for what is estimated below those projections.
const arc=(x:number,z:number,r:number,start:number,end:number,n:number):Point[]=>Array.from({length:n+1},(_,i)=>{
  const a=start+(end-start)*i/n
  return [x+r*Math.cos(a),z+r*Math.sin(a)]
})
const ground:Point[]=[
  [281.82,-257.8],[293.1,-257.8],[294.28,-255.48],[303.9,-255.48],[305.08,-257.8],[336.2,-257.8],
  ...arc(362.34,-252.55,16.42,3.56,7.30,19),
  [369.98,-225.31],[345.75,-96.2],[338.37,-59.33],[328.89,-5.79],
  ...arc(317.45,4.12,11.86,-.1,3.31,16),
  [310.97,-35.96],[282.03,-64.64],[280.96,-75.23],[282.2,-112.85],
  [278.94,-119.22],[278.68,-131.85],[281.84,-136.4],[274.03,-141.79],[272.71,-203.62],
  [281.93,-209.51],[281.45,-225.73],[281.3,-235.56],
]
export function arrivalWalls(b:Batch,owned:boolean){
  b.polygon(ground,0,5.35,0x293238,'window')
  if(!owned)return
  for(const f of edges(ground))b.wall(f,f.l/2,-.2,f.l+.15,.42,5.35)
}
const white=0xe7e3d7,black=0x1d2230,bronze=0x8e6138,lamp=0xffd492
const north=edge([339,-261.7],[279,-260.73])
const south=edge([328.89,-5.79],[338.37,-59.33])

/** Recessed brass grille sunk into black stone. The edge orientation also
 * determines which side carries the relief in the physical street view. */
export function grille(b:Batch,near:Batch,f:Edge,a:number,w:number,top:number,out:number){
  const h=top-6.55
  b.panel(f,a,6.55+h/2,out*.5,w,h,out+.1,black,'window')
  b.panel(f,a,6.55+h*.55,out+.08,w*.67,h*.73,.14,0xb38149,'aurum')
  for(const side of [-1,1]){
    b.panel(f,a+side*w*.416,6.55+h*.5,out+.2,w*.168,h,.53,0x30303a,'alloy')
    near.panel(f,a+side*w*.335,6.55+h*.55,out+.26,.12,h*.74,.27,0xf4d28b,'lit')
  }
  b.panel(f,a,top-.17,out+.22,w,.34,.43,0x292b34,'alloy')
  for(let k=-3;k<=3;k++)near.panel(f,a+k*w*.087,6.55+h*.55,out+.22,.083,h*.73,.19,bronze,'alloy')
  for(let k=0;k<Math.ceil(h*.92);k++)
    near.panel(f,a,6.55+h*.19+k*.785,out+.235,w*.66,.078,.13,k%5===0?lamp:white,k%5===0?'lit':'alloy')
}

function doorway(near:Batch,f:Edge){
  const count=Math.ceil(f.l/1.95),pitch=f.l/count
  near.panel(f,f.l/2,.217,.087,f.l,.434,.19,0x312831,'alloy')
  near.panel(f,f.l/2,4.44,.093,f.l,.79,.23,0x786146,'alloy')
  near.panel(f,f.l/2,4.11,.231,f.l,.085,.085,lamp,'lit')
  for(let i=0;i<count;i++){
    const a=(i+.5)*pitch
    near.panel(f,a,2.23,.031,pitch-.064,3.61,.116,[0x494948,0x3e4347,0x786044,0x373f42][i%4],'window')
    near.panel(f,a,3.72,.124,pitch-.09,.52,.05,0xeebf76,'window')
    near.panel(f,a+pitch*.5,2.22,.123,.075,4.23,.14,0xc09a62,'alloy')
    near.panel(f,a,1.08,.113,pitch-.074,.059,.058,0xcbb474,'alloy')
    if(i%5===1||i%5===2)near.panel(f,a+pitch*(i%5===1?.37:-.37),1.17,.17,.057,.67,.085,white,'alloy')
  }
}

function column(b:Batch,f:Form,x:number,z:number,owned:boolean){
  f.column(x,z,[[0,.49],[.23,.49],[.29,.409],[4.54,.409],[4.91,.56],[5.38,.56]],white,12)
  f.column(x,z,[[.16,.5],[.24,.49]],bronze)
  if(owned)b.lib.colliders.push({x,z,width:.84,depth:.84,height:5.35,yaw:0})
}

export function entries(b:Batch,near:Batch,trim:Form,owned:boolean){
  // Monte Carlo arcade. The original illustrated display goes between two piers.
  b.panel(north,30,25.88,.11,60,39.55,.36,0xe0b95c,'aurum')
  for(const y of [5.91,26.1,44.91])b.panel(north,30,y,.51,60,1.08,1.17,white,'alloy')
  b.panel(north,30,46.13,.73,61,1.04,1.94,black,'alloy')
  for(let i=1;i<25;i++)near.panel(north,i*2.4,25.5,.304,.047,38,.05,bronze,'alloy')
  for(let i=1;i<13;i++)near.panel(north,30,6.41+i*3.07,.315,60,.049,.075,bronze,'alloy')
  b.panel(north,36.5,16.11,1.1,26.6,20.83,2.35,black,'window')
  b.panel(north,36.5,17.44,2.42,17.27,15.33,.61,0x21202c,'alloy')
  b.panel(north,36.5,6.01,2.13,29.13,1.31,4.24,white,'alloy')
  grille(b,near,north,48,5.72,27.4,4.3)
  grille(b,near,north,25,5.72,27.4,4.3)
  grille(b,near,north,1.6,6.4,44.83,3.86)
  grille(b,near,north,57.47,4.88,39.6,1.86)
  for(const f of edges(ground))doorway(near,f)

  // Hotel drop-off: a curved soffit continues over the service lane. All
  // projecting lights sit higher than the traffic clearance envelope.
  trim.column(317.45,4.12,[[4.95,19.84],[5.17,20.47],[5.61,20.98],[5.73,20.86]],white,48)
  trim.column(317.45,4.12,[[5.19,20.57],[5.37,20.8]],0x515461,48)
  for(let i=0;i<6;i++){
    const angle=1.13+i*.39
    column(b,trim,317.45+15.31*Math.cos(angle),4.12+15.31*Math.sin(angle),owned)
  }
  // Two rows of recessed points under the exposed arc, with a bronze edge.
  for(let i=0;i<48;i++){
    const t=i*Math.PI/24
    const x=317.45+18*Math.cos(t),z=4.12+18*Math.sin(t)
    near.box(x,4.93,z,.46,.05,.46,bronze,'alloy',-t)
    near.box(x,4.902,z,.31,.056,.31,lamp,'lit',-t)
    if(i<=27)near.box(317.45+13.6*Math.cos(t),4.91,4.12+13.6*Math.sin(t),.22,.09,.22,lamp,'lit',-t)
  }
  const l=south.l
  b.panel(south,l/2,5.31,5.07,l+6,.72,11.33,0x6f5d4a,'alloy')
  b.panel(south,l/2,5.47,10.73,l+6,.57,.31,white,'alloy')
  b.panel(south,24,7.26,10.51,16.1,3.29,.43,black,'window')
  for(const y of [5.68,8.86])b.panel(south,24,y,10.76,16.28,.14,.19,bronze,'alloy')
  for(let i=0;i<8;i++){
    const a=(i+.5)*l/8,[x,z]=locate(south,a,.79)
    column(b,trim,x,z,owned)
    const [cx,cz]=locate(south,a,5.61)
    trim.column(cx,cz,[[4.73,.97],[4.86,1.49],[4.96,1.57]],0xf7d693,16)
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6
      near.box(cx+Math.cos(a)*1.31,4.779,cz+Math.sin(a)*1.31,.13,.11,.13,lamp,'lit',a)
    }
    for(let j=0;j<5;j++)for(const out of [2.3,8.84])near.panel(south,a+(j-2)*1.32,4.949,out,.13,.046,.13,lamp,'lit')
  }
  for(const x of [287,292,306,311,316,321,326,331])column(b,trim,x,-259.42,owned)
  // Fluted hotel entrance on the west plaza: cantilever clear of the footpath.
  const west=edge([280.13,-111.79],[278.4,-75.23])
  b.panel(west,18.8,7.66,5.54,26.6,.28,11.91,0x3f4548,'window')
  b.panel(west,18.8,8.94,11.33,16.37,2.56,.34,black,'window')
  for(const y of [7.71,10.19])b.panel(west,18.8,y,11.58,16.37,.11,.23,bronze,'alloy')
  for(let i=0;i<=7;i++){
    b.panel(west,5.81+i*3.71,7.74,5.48,.17,.39,12.73,white,'alloy')
    near.panel(west,5.81+i*3.71,7.51,5.48,.06,.08,11.26,lamp,'lit')
  }
  for(const a of [6.23,15.23,21.36,31.46]){
    const [x,z]=locate(west,a,9.14)
    trim.pipe([x,0,z],[x,7.64,z],.16,.22,0x888d91,10)
    if(owned)b.lib.colliders.push({x,z,width:.41,depth:.41,height:7.64,yaw:west.yaw})
  }
}
export function sides(b:Batch,near:Batch){
  const coast=edge([349.48,-95.41],[375.42,-225.6])
  b.panel(coast,coast.l/2,26.43,.28,coast.l,39.36,.36,0x242a39,'window')
  for(const y of [6.35,14.42,30.97,45.68])b.panel(coast,coast.l/2,y,.62,coast.l,.81,.86,white,'alloy')
  for(let i=1;i<55;i++)near.panel(coast,i*2.41,26.19,.457,.057,39.26,.09,0x62646c,'alloy')
  for(let y=8.22;y<45;y+=2.91)near.panel(coast,coast.l/2,y,.461,coast.l,.055,.1,0x35384a,'alloy')
  for(const a of [6,127.2])grille(b,near,coast,a,8.71,46.55,3.68)
  const west=edge([269.82,-205.72],[271.37,-140.44])
  const entry=edge([280.13,-111.79],[278.4,-75.23])
  grille(b,near,west,6,7.2,46.3,3.84)
  grille(b,near,west,57.2,8.31,46.3,3.68)
  grille(b,near,entry,3.7,5.84,45.9,2.22)
}

export function crest(trim:Form,top:number){
  // A shallow crest runs across the hotel slab. Keep the metal returns
  // independently set at the original OSM roof elevation.
  for(let i=0;i<24;i++){
    function p(n:number,x:number,y:number):[number,number,number]{
      const z=-100+n*1.8
      return [x-(z+100)*.095,top-2.45+1.22*Math.sin(n*.26-.76)+1.12*Math.sin(n*.139-.34)+y,z]
    }
    const a=p(i,290.51,0),b=p(i,306.12,0),c=p(i+1,306.12,0),d=p(i+1,290.51,0)
    trim.quad(a,d,c,b,0xe4e1ce)
    trim.quad(a,p(i,290.51,-.46),p(i+1,290.51,-.46),d,0xc1bbaa)
    trim.quad(b,c,p(i+1,306.12,-.46),p(i,306.12,-.46),0xa9a7a1)
    trim.quad(p(i,290.51,-.46),p(i,306.12,-.46),p(i+1,306.12,-.46),p(i+1,290.51,-.46),0x464959)
    if(i%3===0)trim.pipe(p(i,295,-.32),[295+(100/24-i)*.12,top-5.4,a[2]],.16,.16,0x494245,6)
  }
}
