import test from 'node:test'
import assert from 'node:assert/strict'
import {Texture,Vector3,Raycaster} from 'three'
import {walkFloor} from '../src/world/walks.ts'
import {createRomaRoad} from '../src/roma/road.ts'

test('Rua de Roma west has a raised paved shopfront walk, lowered garage courts and parked asphalt',()=>{
 const tex=new Texture(),slab={color:tex,arm:tex,normal:tex}
 const road=createRomaRoad({slab,road:slab},true)
 try{
   road.updateMatrixWorld(true)
   const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),.01,1.1)
   for(const [x,z,h,material] of [
     [-35,-14.48,.105,'paving'],[-35,-9.25,0,'asphalt'],[-35,-1.45,0,'asphalt'],
     [-35,7.32,.105,'paving'],[-76.8,-9,.105,'paving'],[-76.8,4,.105,'paving'],
     [-69.9,-9.5,0,'stone'],[-84.4,-9,0,'stone'],[-69.6,4,0,'stone'],[-89.6,4,0,'stone'],
     [-111,-14,.105,'paving'],[-111,-10.38,0,'asphalt'],[-111,3,0,'asphalt'],
     [-111,7,.105,'paving'],[-136.2,-3.8,0,'asphalt'],[-23.32,0,0,'asphalt']
   ]){
     const key=[x,z].join(',')
     assert.equal(walkFloor(x,z),h,'foot level '+key)
     ray.ray.origin.set(x,1,z)
     const first=ray.intersectObjects(road.children,false)[0]
     assert.equal(first?.object.name,'roma:road:'+material,'top surface '+key)
     assert.ok(Math.abs(first.point.y-h)<.009,'visual/physical discrepancy '+key)
   }
 }finally{road.dispose();tex.dispose()}
})
