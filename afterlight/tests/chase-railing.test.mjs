import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import * as chase from '../src/render/chase.ts'
const Chase=Object.values(chase).find(v=>typeof v==='function'&&v.prototype?.pendingTurn)
const fence=rail=>[-4.8,-2.4,0,2.4,4.8].map(z=>({x:-.55,z,yaw:Math.PI/2,width:2.4,depth:.3,height:1.12,rail}))
const turn=items=>{
 const c=new Chase(),camera=new PerspectiveCamera(56,844/390,.055,6200),focus=new Vector3(),p={x:0,y:0,z:0,ground:0,yaw:-1.57,speed:0};let top=0,off=0
 for(let i=0;i<150;i++){const yaw=-1.57+Math.min(1,i/40)*3.14;c.update(camera,focus,p,{yaw,pitch:.12},1,items,1/60,true);if(i>60){top=Math.max(top,camera.position.y);const v=Math.atan2(focus.x-camera.position.x,focus.z-camera.position.z);off=Math.max(off,Math.abs(Math.atan2(Math.sin(v-yaw),Math.cos(v-yaw))))}}
 return {top,off}}
test('turning inland with a railing at one’s back keeps the camera level and behind',()=>{
 const free=turn([]),rail=turn(fence(true)),wall=turn(fence(false))
 assert.ok(rail.top<free.top+.1&&rail.off<free.off+.05,JSON.stringify({free,rail,wall}))
 assert.ok(wall.top>rail.top+.3||wall.off>rail.off+.2,'a solid wall still matters '+JSON.stringify({rail,wall}))
})
