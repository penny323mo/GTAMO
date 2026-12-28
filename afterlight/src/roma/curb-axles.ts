import {Group} from 'three'
import {Loft,type Point,tau} from './parked-geometry.ts'

/** Moving parts are requested only while driving. The parked build still
 * writes the original triangles directly into one stream per finish. */
type Wheel<T>={x:number;r:number;z:number;tyre:T;jaw:T}
export type Axles<T=Loft>={wheels:Wheel<T>[];fork:T;control:T;pivot:Point}
export const axles=():Axles=>({wheels:[],fork:new Loft(2),control:new Loft(2),pivot:[0,0,.477]})
type Fit<T>=(part:T,parent:Group,x:number,y:number,z:number)=>void

export function articulate<T>(parts:Axles<T>,root:Group,fit:Fit<T>,bike:boolean){
 const control=new Group()
 control.name='driver-control'
 control.position.set(...parts.pivot)
 fit(parts.control,control,...parts.pivot)
 root.add(control)
 // The stem swivels with the bars, independently of their adjustable height.
 const stem=bike?new Group():undefined
 if(stem){
   stem.position.set(...parts.pivot)
   root.add(stem)
   fit(parts.fork,stem,...parts.pivot)
 }
 const tyres=parts.wheels.map(({x,r,z,tyre,jaw})=>{
   const front=z>0,hub=new Group(),roll=new Group(),y=r-.0002
   hub.name=front?'front-knuckle':'rear-knuckle'
   roll.name='wheel-roll'
   if(stem&&front){
     stem.add(hub)
     hub.position.set(x,y,z-parts.pivot[2])
   }else{
     root.add(hub)
     hub.position.set(x,y,z)
   }
   hub.add(roll)
   fit(tyre,roll,x,y,z)
   fit(jaw,hub,x,y,z)
   return {hub,roll,r,front}
 })
 return {
   control,
   turn(steer:number,distance:number){
     const angle=Math.max(-.67,Math.min(.67,steer))
     if(stem)stem.rotation.y=control.rotation.y=angle
     else control.rotation.z=-1.48*angle
     for(const wheel of tyres){
       if(wheel.front&&!bike)wheel.hub.rotation.y=angle
       wheel.roll.rotation.x=(distance/wheel.r)%tau
     }
   },
 }
}
