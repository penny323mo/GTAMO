// Coordinates match the game: metres, +Z forward, +X to the driver's left.
// These are tuning assumptions for a fictional saloon, not measurements of a production car.
import {saloon,shaft} from '../../src/sim/axle-dynamics.ts'
import {designs} from '../../src/actors/chassis.ts'
import {stickSteering} from '../../src/sim/stick-steering.ts'

export const dt=1/60,g=9.81,deg=180/Math.PI
const {front,rear,halfTrack,radius}=designs.car
export const car=Object.freeze({front,rear,halfTrack,radius,base:front-rear,width:1.82,length:4.48,
 ...saloon})
export const wheels=[front,rear].flatMap(z=>[-halfTrack,halfTrack].map(x=>({x,z,front:z>0})))
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
export const grip=wet=>wet?.55:1.04
export const initial=({x=0,z=0,kmh=0,yaw=0}={})=>({
 x,z,y:0,yaw,u:kmh/3.6,v:0,r:0,steer:0,spin:0,roll:0,pitch:0,rollRate:0,pitchRate:0,throttle:0,
 ax:0,ay:0,alphaF:0,alphaR:0,loadFront:null,loadLeft:null,compression:null,
 contact:false,normalImpulse:null,peerSpeed:null,gripUse:null,wheelCount:4
})
export function steer(s,right=0){
 const lock=.59/(1+.071*Math.abs(s.u))
 s.steer=stickSteering('car',car.base,lock,s.u,s.steer,right,dt)
}
export function ackermann(angle,x){
 return Math.atan2(car.base*Math.sin(angle),car.base*Math.cos(angle)-x*Math.sin(angle))
}
export const drive=(s,cmd)=>shaft(s,cmd,dt)
// Long straight with a 6% ramp in each direction and a raised 35 mm expansion joint.
const flat=[[-450,0],[450,0]],ramp=[[-40,0],[5,0],[25,1.2],[30,1.2],[50,0],[55,0],[55.2,.035],[55.4,.035],[55.6,0],[180,0]]
export function track(hill=false){
 const nodes=hill?ramp:flat
 const height=z=>{
  if(!hill)return 0
  for(let i=1;i<nodes.length;i++){
   const [a,y]=nodes[i-1],[b,h]=nodes[i]
   if(z<=b)return y+(h-y)*(z-a)/(b-a)
  }
  return 0
 }
 return {nodes,height}
}
export function readTyres(s){
 const u=Math.abs(s.u)
 if(u<.15){s.alphaF=s.alphaR=0;return}
 const c=Math.cos(s.steer),w=Math.sin(s.steer)
 const front=s.v+s.r*car.front,rear=s.v+s.r*car.rear
 s.alphaF=Math.atan2(c*front-w*s.u,Math.max(.15,Math.abs(c*s.u+w*front)))
 s.alphaR=Math.atan2(rear,u)
}
export function project(s){
 const c=Math.cos(s.yaw),w=Math.sin(s.yaw)
 return {x:s.u*w+s.v*c,z:s.u*c-s.v*w}
}
export function resolve(s,x,z){
 const c=Math.cos(s.yaw),w=Math.sin(s.yaw)
 s.u=x*w+z*c
 s.v=x*c-z*w
}
export const wallShape=o=>({x:o.x??0,z:o.z,yaw:o.yaw??0,width:o.width??120,depth:o.depth??1,height:5})
