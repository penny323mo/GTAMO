import {Color,Matrix4} from 'three'
import {Form,type V} from './furnish-form.ts'
import type {Drain} from './marking-layout.ts'

const steel=0x535551,lip=0x72736a,black=0x212322,iron=0x393b39,oxide=0x534942
function frame(f:Form,w:number,d:number,t:number,y:number,h:number,colour:number){
  for(const s of [-1,1]){
    f.block(0,y,s*(d-t)/2,w,h,t,colour)
    f.block(s*(w-t)/2,y,0,t,h,d-2*t,colour)
  }
}
function grate(f:Form,w:number,d:number){
  // Blackened recess between narrow cast bars. The projecting lip stays below 12 mm.
  f.casting(0,0,[[-.034,w,d,.018],[.001,w,d,.018]],black)
  frame(f,w-.009,d-.009,.026,.0035,.007,oxide)
  frame(f,w-.017,d-.017,.011,.0074,.002,steel)
  const span=w-.083
  for(let i=0;i<15;i++){
    const x=(i/14-.5)*span
    f.block(x,.005,0,.023,.009,d-.068,i%4===0?lip:steel,.019,d-.071)
  }
  for(const s of [-1,1])f.block(0,.003,s*d*.17,w-.064,.003,.021,iron)
  for(const x of [-1,1])for(const z of [-1,1]){
    f.pipe([x*(w/2-.022),.007,z*(d/2-.022)],[x*(w/2-.022),.01,z*(d/2-.022)],.009,.007,black,6)
  }
}
function lid(f:Form,w:number,d:number){
  f.casting(0,0,[[-.029,w,d,.023],[.004,w,d,.023],[.006,w-.015,d-.015,.022]],iron)
  frame(f,w-.024,d-.024,.017,.007,.003,lip)
  frame(f,w-.061,d-.061,.009,.007,.002,black)
  f.block(0,.007,0,w-.102,.004,d-.102,steel)
  frame(f,w-.116,d-.116,.012,.009,.002,oxide)
  // Worn anti-slip ridges, recessed lifting sockets and four catches.
  const count=Math.floor((w-.16)/.084)
  for(let i=0;i<count;i++){
    const x=(i+.5-count/2)*.084
    for(let t=0;t<5;t++){
      const z=(t-2)*.076
      if(Math.abs(z)<.087&&Math.abs(x)>.5*w-.203)continue
      const skew=(t+i)%2?.025:-.025
      const p:V=[x-.018,.01,z-skew],q:V=[x+.018,.01,z+skew]
      f.pipe(p,q,.004,.004,(i+2*t)%5===0?oxide:lip,4,false)
    }
  }
  for(const s of [-1,1]){
    f.block(s*(w*.5-.135),.0105,0,.049,.005,.134,black)
    f.block(s*(w*.5-.135),.013,0,.055,.003,.016,iron)
    for(const v of [-1,1]){
      f.pipe([s*(w/2-.065),.008,v*(d/2-.07)],[s*(w/2-.065),.012,v*(d/2-.07)],.013,.011,lip,6)
    }
  }
}
function disc(f:Form,r:number){
  // Two rolled rims and an inset round removable plate. Grooves remain actual gaps in relief.
  f.column(0,0,[[-.04,r],[.001,r],[.004,r-.004]],oxide,36)
  f.column(0,0,[[.004,r-.012],[.006,r-.014]],lip,36)
  f.column(0,0,[[.006,r-.023],[.007,r-.025]],black,36)
  f.column(0,0,[[.007,r-.032],[.009,r-.036]],iron,36)
  const ring=r-.059
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16,b=(i+.84)*Math.PI/16
    f.pipe([ring*Math.cos(a),.009,ring*Math.sin(a)],[ring*Math.cos(b),.009,ring*Math.sin(b)],.004,.004,lip,4,false)
  }
  for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
    const x=i*.055,z=j*.055
    if(Math.hypot(x,z)>r-.091||(!i&&!j))continue
    const d=(i+j)%2?-.013:.013
    f.pipe([x-.009,.01,z-d],[x+.009,.01,z+d],.0045,.0045,(i+j)%3?steel:lip,4,false)
  }
  for(const sign of [-1,1]){
    const x=sign*(r-.064)
    f.block(x,.011,0,.036,.007,.078,steel)
    f.block(x,.015,0,.014,.002,.047,black)
  }
  f.column(0,0,[[.009,.036],[.012,.034]],steel,16)
  f.column(0,0,[[.012,.024],[.014,.023]],iron,16)
}
export function drainageGeometry(data:Drain[]){
  const all=new Form(),white=new Color()
  for(const {kind,width,depth,yaw,x,y,z} of data){
    const f=new Form()
    if(kind==='grate')grate(f,width,depth)
    else if(kind==='round')disc(f,width*.5)
    else lid(f,width,depth)
    const g=f.geometry()
    all.place(g,new Matrix4().makeRotationY(yaw).setPosition(x,y,z),white)
    g.dispose()
  }
  return all.geometry()
}
