import {Motor} from '../../src/sim/motor.ts'
import {Physics} from '../../src/sim/physics.ts'
import {VehicleSupport} from '../../src/sim/vehicle-support.ts'
import {contacts} from '../../src/life/contacts.ts'
import {car,dt,initial,track,wallShape,wrap} from './common.mjs'
import {Planar} from './planar.mjs'
import {Native} from './native.mjs'
await Physics.init()
export const models=['A','B','C','D']

class Existing {
 constructor(o={}){
  const q=this.s=initial(o),physics=this.physics=new Physics()
  // Observe the real cast even when a gentle graze is below the damage threshold.
  const cast=physics.move.bind(physics)
  physics.move=(...args)=>{
   const result=cast(...args)
   this.blocked||=result.normalLoss>1e-5
   return result
  }
  this.motor=new Motor(physics,'car',q.x,q.z,q.yaw)
  // Place the synthetic lane above the real Rua de Roma floor overlay.
  this.road=track(o.hill)
  const {nodes}=this.road
  this.view={district:{roads:[{id:-1001,points:nodes.map(([z])=>[0,z]),nodes:nodes.map((_,i)=>i),width:800,layer:0}]},
    altitude:new Map(nodes.map(([,y],i)=>[i,2+y]))}
  this.support=new VehicleSupport()
  this.motor.seated=true;this.motor.speed=q.u;this.motor.y=2
  if(o.peer)this.peer={...initial(o.peer),kind:'car',speed:0,y:2}
  physics.replace(o.wall?[wallShape(o.wall)]:[])
 }
 step(cmd={}){
  const {motor:m,s,peer}=this
  this.blocked=false
  const yaw=m.yaw
  m.step({...cmd,stick:true},dt,this.view)
  if(peer){
   s.contact=!!contacts({people:[],cars:[peer]},[],{},m,s)
   s.peerSpeed=peer.speed
  }else s.contact=this.blocked
  m.y=2+this.road.height(m.z)
  const pose=this.support.update(m,this.view,dt)
  s.x=m.x;s.y=pose.y-2;s.z=m.z;s.yaw=m.yaw;s.steer=m.steer
  s.roll=pose.roll;s.pitch=pose.pitch;s.u=m.speed;s.r=wrap(m.yaw-yaw)/dt
  s.spin=m.distance/car.radius
  return s
 }
 free(){this.physics.dispose()}
}
export function createCar(id,o={}){
 switch(id){
  case 'A':return new Existing(o)
  case 'B':return new Native(o)
  case 'C':return new Planar(o)
  case 'D':return new Planar(o,true)
  default:throw Error('Unknown controller')
 }
}
