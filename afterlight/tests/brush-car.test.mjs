import {test} from 'node:test'
import assert from 'node:assert/strict'
import {contacts} from '../src/life/contacts.ts'

const car={x:0,y:0,z:0,yaw:0,speed:0,kind:'car'}
function walk(yaw,at,{open=()=>true,seconds=2}={}){
 const p={...at,y:0,yaw,speed:6},sim={cars:[car],people:[],openAt:open}
 for(let i=0;i<seconds*60;i++){const from={x:p.x,z:p.z};p.speed=6;p.x+=Math.sin(yaw)*.1;p.z+=Math.cos(yaw)*.1;contacts(sim,[],p,undefined,from)}
 return p
}
test('someone running at an angle into the side of a car goes on along it',()=>{
 const p=walk(.6,{x:-1.6,z:-1.5},{seconds:.6});assert.ok(p.z>.8,String(p.z));assert.ok(p.x<-1.1);assert.ok(p.speed>3)
 assert.ok(walk(.6,{x:-1.6,z:-1.5}).z>4)
})
test('a square hit still stops them, and a wall beyond is not passed',()=>{
 const p=walk(Math.PI/2,{x:-1.6,z:0});assert.ok(p.x<-1.2&&Math.abs(p.z)<.1,p.x+' '+p.z)
 const q=walk(.6,{x:-1.6,z:-1.5},{open:(x,y,z)=>z<0});assert.ok(q.z<.05,String(q.z))
})
test('someone a car has stopped against can still walk off in any direction but into it',()=>{
 for(let k=0;k<12;k++){const yaw=-Math.PI+k*Math.PI/12;const p=walk(yaw,{x:-1.15,z:.3},{seconds:1});assert.ok(Math.hypot(p.x+1.15,p.z-.3)>2,k+' '+p.x+' '+p.z)}
})
