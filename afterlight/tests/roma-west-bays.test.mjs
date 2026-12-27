import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Raycaster,Vector3,Box3} from 'three'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {westParking,westFurniture,westBays} from '../src/roma/roma-west-layout.ts'
import {dimensions} from '../src/roma/curb-access.ts'
import {createParked} from '../src/roma/parked.ts'
import {westGround,gates,westCrossings,westEdge,westSides} from '../src/roma/roma-west-profile.ts'
import {createWestRefuge,westAxis} from '../src/roma/roma-west-refuge.ts'
const d=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))

test('all four exits, both zebras and the moving bus envelope stay free of furnishings and parked bodies',()=>{
 const sites=westFurniture(),bays=westBays(),cars=westParking()
 assert.equal(new Set(sites.map(f=>f.id)).size,sites.length)
 assert.equal(new Set(bays.map(f=>f.seed)).size,bays.length)
 assert.ok(cars.filter(p=>p.kind==='scooter'&&p.x< -105).length>=27)
 assert.ok(cars.filter(p=>p.kind==='car'&&p.z>0&&p.x< -93).length>=6)
 for(const p of sites){
   assert.equal(westGround(p.x,p.z),p.y)
   assert.ok(Math.abs(p.z+1.457)>1.8,p.id)
   assert.ok(westCrossings.every(c=>Math.abs(p.x-c)>1.72))
   assert.ok(gates[p.side].every(x=>Math.abs(p.x-x)>3.29))
 }
 const fleet=createParked(cars)
 try{
   for(const p of cars){
     const s=Math.sin(p.yaw),c=Math.cos(p.yaw),[w,h]=dimensions[p.kind]
     for(const u of [-.5,.5])for(const v of [-.5,.5]){
       const x=p.x+u*w*c+v*h*s,z=p.z-u*w*s+v*h*c
       assert.equal(westGround(x,z),0,'parked car corner on the kerb')
       assert.ok(Math.abs(z+1.457)>1.8)
       assert.ok(westCrossings.every(a=>Math.abs(x-a)>1.94))
       assert.ok(gates[p.z<0?'north':'south'].every(a=>Math.abs(x-a)>3.4))
     }
     const drive=fleet.take(p.seed)
     assert.equal(drive.target.seed,p.seed)
     assert.ok(fleet.park({x:p.x,y:0,z:p.z,yaw:drive.target.yaw}))
   }
 }finally{fleet.dispose()}
})

test('the west shop footway is 3–4.8 metres deep beside the real building lines and bays',()=>{
 for(const x of [-128,-119,-110,-100,-97,-60,-53,-48,-36]){
   for(const s of westSides){
     const wall=s==='north'?16.23:x< -95?9.3+(-95-x)*.01055:8.26+(-15-x)*.0132
     const clear=wall-westEdge(x,s)
     assert.ok(clear>=2.94&&clear<4.8,[s,x,clear].join(','))
   }
 }
})

test('two carriageways bound a planted refuge with the through lane and both mapped pedestrian axes left open',()=>{
 const refuge=createWestRefuge(d.roads)
 assert.ok(refuge)
 assert.equal(createWestRefuge(d.roads.filter(r=>r.id!==173873588)),undefined)
 const {mesh,colliders}=refuge
 try{
   const bounds=new Box3().setFromObject(mesh)
   assert.ok(bounds.min.x> -6.92&&bounds.max.x< -3.16)
   const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,3)
   for(const z of [-61,-18,-9,-7,7,17,45]){
     ray.ray.origin.set(westAxis(z),2,z)
     const top=ray.intersectObject(mesh,false)[0]
     assert.ok(top?.point.y>.4&&top.point.y<1.08,'low hedge at '+z)
     assert.ok(colliders.some(c=>Math.abs(z-c.z)<=c.depth/2))
   }
   for(const z of [0,-13.8,11.18])for(let dx=-1.4;dx<1.4;dx+=.1){
     ray.ray.origin.set(westAxis(z)+dx,2,z)
     assert.equal(ray.intersectObject(mesh,false).length,0)
     assert.ok(colliders.every(c=>Math.abs(z-c.z)>c.depth/2+.42))
   }
 }finally{mesh.material.dispose();mesh.geometry.dispose()}
})
