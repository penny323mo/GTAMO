import test from 'node:test'
import assert from 'node:assert/strict'
import {Raycaster,Vector3} from 'three'
import {alamedaFurniture,alamedaParking,officeWall,gardenEdge} from '../src/roma/alameda-profile.ts'
import {walkFloor} from '../src/world/walks.ts'
import {dimensions} from '../src/roma/curb-access.ts'
import {createParked} from '../src/roma/parked.ts'

test('parallel bays keep clear of the three running lanes and the garden zebra',()=>{
 const cars=alamedaParking()
 assert.equal(cars.length,4)
 const fleet=createParked(cars)
 try{
   for(const p of cars){
     const [w,h]=dimensions[p.kind],u=Math.cos(p.yaw),v=Math.sin(p.yaw)
     for(const a of [w*.5,-w*.5])for(const b of [h*.5,-h*.5]){
       const x=p.x+u*a+v*b,z=p.z-v*a+u*b
       assert.ok(x>gardenEdge(z)+.17)
       assert.equal(walkFloor(x,z),0)
     }
     const active=fleet.take(p.seed)
     assert.equal(active.target.seed,p.seed)
     assert.ok(fleet.park({x:p.x,y:0,z:p.z,yaw:active.target.yaw}))
   }
   for(const p of alamedaFurniture()){
     assert.equal(walkFloor(p.x,p.z),p.y)
     assert.ok(Math.abs(p.z-36.37)>2.25)
   }
 }finally{fleet.dispose()}
})

test('both porticoes have solid columns, clear walking space, high beams and railings only at the returns',async()=>{
 const {createAlameda}=await import('../src/roma/roma-west-alameda.ts')
 const district=createAlameda()
 const ray=new Raycaster(new Vector3(),new Vector3(0,1,0),.01,14)
 try{
   district.updateMatrixWorld(true)
   for(const z of [-21,-29,-41,15,29,47]){
     const x=officeWall(z)-2.03
     ray.ray.origin.set(x,1.75,z)
     const hit=ray.intersectObjects(district.children,true)[0]
     assert.ok(hit&&hit.point.y>4&&hit.point.y<10,'missing open arcade '+z)
     assert.ok(district.colliders.every(c=>Math.abs(c.x-x)>c.width/2+.34||Math.abs(c.z-z)>c.depth/2+.34),'walk blocked at '+z)
   }
   for(const z of [-11.08,6.17])assert.ok(district.colliders.some(c=>c.vault&&c.x<-143&&Math.abs(c.z-z)<c.depth/2))
   for(const p of district.colliders){
     assert.ok(p.x-p.width/2>gardenEdge(p.z))
     if(p.x< -139)assert.ok(Math.abs(p.z-36.37)>p.depth*.5+1.68)
     if(p.x< -140)assert.ok(p.z+p.depth*.5< -5.8||p.z-p.depth*.5>3.5)
   }
   const pillars=district.colliders.filter(c=>c.height>=5)
   assert.ok(pillars.some(c=>c.z< -16)&&pillars.some(c=>c.z>9))
   for(const c of pillars){
     ray.ray.origin.set(c.x-2,1.76,c.z)
     ray.ray.direction.set(1,0,0)
     const hit=ray.intersectObjects(district.children,true)[0]
     assert.ok(hit&&Math.abs(hit.point.x-c.x)<=c.width*.5+.04)
   }
 }finally{district.dispose();district.dispose()}
 assert.equal(district.children.length,0)
})
