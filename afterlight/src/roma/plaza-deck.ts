import {Form,type V} from './furnish-form.ts'
import {awayFromDeck,crossings,deckGrade,edgeTime,type Crossing} from './plaza-profile.ts'
import type {Obstacle} from '../sim/physics.ts'
import type {Point} from '../world/types.ts'

const blue=0x28a2bb,shadow=0x247693,lip=0xddd7c3
export function barrier(a:Point,b:Point,width:number,base:number,height:number):Obstacle{
 const u=b[0]-a[0],v=b[1]-a[1]
 return {x:(b[0]+a[0])/2,z:(b[1]+a[1])/2,width:Math.hypot(u,v),depth:width,yaw:Math.atan2(-v,u),base,height}
}
function span(deck:Form,f:Form,colliders:Obstacle[],s:Crossing){
 const a=s.width/2,main=s.id===402108665,n=Math.ceil(s.l/(main?2.48:2.1))
 function at(t:number,x:number,h=0):V{
  const q=edgeTime(s,t,x)
  const [px,pz]=s.at(q,x)
  return [px,deckGrade(s,q,px,pz)+h,pz]
 }
 const xy=(t:number,w:number)=>s.at(edgeTime(s,t,w),w)
 const open=(t:number,e:number)=>awayFromDeck(...xy(t,e),.48,s.id)
 // Four sections per balustrade bay keep the walk contact and rendered grade within millimetres.
 for(let i=0;i<n*4;i++){
  const t=i/(n*4),q=(i+1)/(n*4)
  deck.quad(at(t,-a),at(t,a),at(q,a),at(q,-a),main?0xfffdf0:s.id===1124912240?0xc4af94:0xc4785f)
  for(const side of [-1,1]){
   const e=a*side
   f.quad(at(t,e),at(q,e),at(q,e,-.35),at(t,e,-.35),i%4===0?0x656b68:0x707572)
   if(main&&!open((t+q)*.5,e))continue
   f.quad(at(t,e,.011),at(q,e,.011),at(q,e-.19*side,.011),at(t,e-.19*side,.011),lip)
   f.quad(at(t,e-.193*side,.012),at(q,e-.193*side,.012),at(q,e-.25*side,.012),at(t,e-.25*side,.012),0x545150)
  }
 }
 for(const side of [-1,1])for(let i=0;i<=n;i++){
  const t=i/n,q=(i+1)/n,e=(a-.092)*side
  if(!open(t,e))continue
  const [x,y,z]=at(t,e)
  f.column(x,z,[[y-.09,.094],[y+.13,.097],[y+.153,.072],[y+.972,.066],[y+1.014,.081],[y+1.064,.069]],blue,8)
  if(i%4===0){
    f.column(x,z,[[y+.127,.099],[y+.15,.099]],shadow,8)
    f.column(x,z,[[y+1.064,.07],[y+1.091,.043],[y+1.096,.021]],lip,8)
  }
  if(i%3===1&&i>1&&i<n-1)f.column(x,z,[[-.09,.264],[y-.024,.224]],0x515555,8)
  if(i===n||!open(q,e)||!open((t+q)/2,e))continue
  for(const h of [.32,.633,.962]){
    const r=h>.9?.041:.025
    f.pipe(at(t,e,h),at(q,e,h),r,r,h>.6?blue:shadow,7,false)
  }
  colliders.push(barrier(xy(t,e),xy(q,e),.141,Math.min(at(t,e)[1],at(q,e)[1]),1.1))
 }
}
export function decks(iron:Form,colliders:Obstacle[]){
 const deck=new Form()
 for(const s of crossings)span(deck,iron,colliders,s)
 return deck
}
