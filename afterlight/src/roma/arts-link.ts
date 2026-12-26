import type {Point} from '../world/types.ts'
import type {Obstacle} from '../sim/physics.ts'
import {Form,type V} from './furnish-form.ts'
import {area,path} from './plaza-walk.ts'
import {barrier} from './plaza-deck.ts'
import {wave} from './public-stone.ts'

/** DSOP 356, October 2025, and OSM footway 1445982402.
 * The northern crossing is 12 metres. Southern taper, rail breaks and the
 * paving courses are estimates from the reported pedestrian opening. */
export const artLink:Point[]=[[-479.09,-296.05],[-479.19,-270.94],[-479.24,-261.2],[-476.35,-252.05]]
const x0=-479.14
function rail(f:Form,colliders:Obstacle[],a:Point,b:Point){
 const len=Math.hypot(a[0]-b[0],a[1]-b[1])
 const n=Math.ceil(len/1.57),iron=0x483f39,top=0x948477
 const at=(t:number,y:number):V=>[a[0]+(b[0]-a[0])*t,y,a[1]+(b[1]-a[1])*t]
 for(let j=0;j<=n;j++){
   const [x,,z]=at(j/n,0)
   f.column(x,z,[[0,.071],[.13,.066],[.18,.045],[1.02,.042],[1.08,.057]],iron,7)
   f.column(x,z,[[1.078,.059],[1.119,.035],[1.123,.01]],top,7)
 }
 for(const h of [.156,.423,.71,1.018]){
   const r=h>1?.041:.021
   f.pipe(at(0,h),at(1,h),r,r,h>1?top:iron,7,false)
 }
 // A collider per bay keeps sweeps and camera exclusion local to the actual posts.
 for(let j=0;j<n;j++){
   const [x,,z]=at(j/n,0),[u,,v]=at((j+1)/n,0)
   colliders.push(barrier([x,z],[u,v],.097,0,1.12))
 }
}
function signals(body:Form,lenses:Form,colliders:Obstacle[],x:number,z:number,dir:number){
 body.column(x,z,[[0,.163],[.19,.147],[.245,.089],[2.88,.066],[2.964,.047]],0x35413f,9)
 body.block(x,2.43,z,.392,.744,.287,0x242a29)
 for(const y of [2.29,2.596]){
   const center:V=[x,y,z+.148*dir]
   body.pipe(center,[x,y,z+.178*dir],.134,.142,0x111518,12)
   lenses.pipe([x,y,z+.179*dir],[x,y,z+.19*dir],.111,.107,y>2.4?0x74271e:0x6cf0ae,12)
   body.block(x,y+.143,z+.221*dir,.297,.024,.17,0x312f27)
 }
 body.block(x,1.142,z,.181,.234,.19,0xd4912d)
 colliders.push({x,z,yaw:0,width:.26,depth:.27,height:2.9})
}
export function passage(stone:Form,pavers:Form,stripes:Form,iron:Form,light:Form,colliders:Obstacle[]){
 // Broad slabs are flushed into the limestone rim. Keep every branch open.
 const ramp:Point[]=[[x0,-289.40],artLink[1],artLink[2],artLink[3]]
 path(pavers,ramp,12,.016,0xffffff)
 const eastWest:Point[]=[[-531,-271.03],artLink[1],[-457.01,-270.91]]
 wave(stone,eastWest[0],eastWest[2],3.68,.007,5.84,0xf3e7d0,0x666366)
 path(stone,[[-518.72,-258.21],[-492.83,-259.25],[-479.24,-261.2],[-457.01,-270.91]],3.89,.0023,0xb7ad9e)
 path(stone,[[-481.63,-247.54],[-476.35,-252.05],[-454.26,-270.9],[-446.91,-277.18]],2.69,.004,0xd4bca8)
 for(const z of [-284.13,-274.24,-264.12,-255.97]){
   const curve:Point[]=[],offset=z>-260?1.5:0
   for(let j=0;j<=60;j++){
     const t=j/60
     curve.push([x0+offset+(t-.5)*11.67,z+.72*Math.cos(Math.PI*(t*2+.12))])
   }
   path(stone,curve,.523,.020,0xfff6dd)
 }
 for(const side of [-1,1]){
   const x=x0+side*6.11
   rail(iron,colliders,[x,-288.5],[x,-273.85])
   rail(iron,colliders,[x,-268.56],[x,-264.74])
   path(stone,[[x,-289.4],[x,-273.49]],.41,.022,0xb8a494)
   path(stone,[[x,-268.73],[x,-264.37]],.41,.022,0xc7bda9)
   path(stone,[[x0+side*5.68,-289.3],[x0+side*5.69,-262.5]],.135,.0225,0xffefd0)
   path(stone,[[x0+side*5.49,-289.3],[x0+side*5.49,-262.5]],.042,.0225,0x5d4539)
   // Paired kerbside rails return along the avenue, rather than continuing through the crossing.
   rail(iron,colliders,[x0+side*6.96,-289.03],[x0+side*13.86,-289.03])
   signals(iron,light,colliders,x0+side*6.45,-288.55,-1)
   for(let j=0;j<5;j++){
     const x=x0+side*(1.04+1.09*j)
     iron.column(x,-288.91,[[.014,.097],[.091,.095],[.143,.073],[.623,.073],[.716,.064],[.763,.01]],0x55514b,8)
     iron.column(x,-288.91,[[.539,.077],[.62,.077]],0xdac895,8)
     colliders.push({x,z:-288.91,width:.163,height:.76,depth:.163,yaw:0})
   }
 }
 for(let j=0;j<14;j++){
   const x=x0-6+(12-.462)*j/13
   area(stripes,[[x,-302.66],[x+.462,-302.66],[x+.462,-289.54],[x,-289.54]],.012,0xf3f2e8)
 }
 for(const side of [-1,1]){
   const x=x0+6.38*side
   path(stone,[[x,-302.28],[x,-289.68]],.108,.012,0xffffff)
 }
}
