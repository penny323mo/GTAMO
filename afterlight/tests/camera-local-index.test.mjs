import {test} from 'node:test'
import assert from 'node:assert/strict'
import {setup} from './hail-world.mjs'
import * as lens from '../src/render/chase.ts'

test('the handover does not reconstruct distant shells to find the nearby camera boxes',()=>{
 const distant=Array.from({length:10000},(_,i)=>({x:i-5000,z:150,width:5,depth:22,
   get yaw(){throw Error('computed an angle for out-of-reach geometry')}}))
 const wall={width:2,depth:240,x:112,z:2,yaw:Math.PI/2,height:8}
 const nearby={x:0,z:0,width:1,depth:1,yaw:.8,height:2}
 assert.deepEqual(lens.nearSolids(distant.concat(wall),[nearby],{x:0,z:0},14),lens.indexSolids([wall,nearby]))
})

test('exact local lens sets match a full reindex on both sides of a changing parking bay',t=>{
 const {zone,waterfront,close}=setup()
 t.after(close)
 const parked=waterfront.roma.parked
 const extra=zone.roma.cameraBounds
 let ride
 for(let step=0;step<=2;step++){
   if(step===1)ride=parked.take(6601)
   if(step===2)assert.ok(parked.park(ride.target))
   const all=lens.indexSolids(zone.obstacles).concat(lens.indexSolids(extra))
   for(const [x,z] of [[35.3,-6.1],[33.35,-6.62],[139,-8],[137,-210],[20,-170],[0,0],[-418,213]]){
     for(const reach of [9,14,19]){
       const ref=all.filter(b=>Math.abs(b.x-x)<b.reachX+reach&&Math.abs(b.z-z)<b.reachZ+reach)
       assert.deepEqual(lens.nearSolids(zone.obstacles,extra,{x,z},reach),ref)
     }
   }
 }
})
