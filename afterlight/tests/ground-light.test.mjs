import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,Matrix4,Vector3} from 'three'
import {ContactPools} from '../src/render/ground-light.ts'
test('street contacts are grounded and rotated into each vehicle axle, then recycled',()=>{
 const parent=new Group(),p=new ContactPools(parent)
 p.begin(1,0)
 const car={kind:'car',x:6,z:-4,y:5.2,yaw:Math.PI/2}
 p.vehicle(car,true)
 assert.equal(p.contact.count,5)
 assert.ok(p.spill.count>=2)
 const a=new Vector3(),m=new Matrix4()
 for(let j=1;j<=4;j++){
  p.contact.getMatrixAt(j,m);a.setFromMatrixPosition(m)
  assert.ok(Math.abs(a.y-5.2)<.045)
  assert.ok(Math.abs(Math.abs(a.x-6)-1.327)<.02)
  assert.ok(Math.abs(Math.abs(a.z+4)-.76)<.04)
 }
 p.end()
 p.begin(0,0);p.vehicle({...car,kind:'bike'},false);p.end()
 assert.equal(p.contact.count,3)
 assert.equal(p.spill.count,0)
 p.dispose();assert.equal(parent.children.length,0)
})
test('a jump has no stamped feet in the air, shadows have compact draw and storage limits',()=>{
 const p=new ContactPools(new Group())
 p.begin(0,0);p.person({x:0,z:0,y:2,yaw:0},0)
 assert.equal(p.contact.count,1)
 for(let i=0;i<2000;i++)p.person({x:i,y:0,z:0,yaw:0},0)
 p.end()
 assert.ok(p.contact.count<=p.contact.instanceMatrix.count)
 assert.ok(p.contact.instanceMatrix.count<600)
 p.dispose()
})
test('body pivots and asymmetric model wheel mounts agree to one millimetre',()=>{
 const p=new ContactPools(new Group()),m=new Matrix4(),a=new Vector3()
 for(const [kind,back,front,off] of [['car',-1.304,1.35,.768],['bike',-.674,.728,0],['bus',-2.465,2.667,.995]]){
  p.begin(0,0)
  p.atBody({kind,x:12,z:-2,y:0,yaw:Math.PI/2},false)
  for(let j=1;j<p.contact.count;j++){
   p.contact.getMatrixAt(j,m);a.setFromMatrixPosition(m)
   assert.ok(Math.abs(a.x-12-(j>(off?2:1)?front:back))<.001)
   assert.ok(Math.abs(Math.abs(a.z+2)-off)<.001)
  }
 }
 p.dispose()
})
test('the player\'s headlamps reach down the road while a queue of others does not wash it out',()=>{
 const p=new ContactPools(new Group(),true),m=new Matrix4(),a=new Vector3(),reach=own=>{
  p.own=own;p.begin(1,0);p.vehicle({kind:'car',x:0,z:0,y:0,yaw:0},true)
  let far=0;for(let i=0;i<p.spill.count;i++){p.spill.getMatrixAt(i,m);far=Math.max(far,a.setFromMatrixPosition(m).z)}
  const n=p.spill.count;p.end();return {far,n}
 }
 const mine=reach({x:0,z:0}),other=reach({x:30,z:0})
 assert.ok(mine.far>20,'only '+mine.far);assert.ok(other.far<14&&other.n<mine.n)
 p.dispose()
})
