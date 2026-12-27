import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Raycaster,Vector3} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
import {createGrandLisboa} from '../src/roma/grand-lisboa.ts'
import {createMacauTower} from '../src/roma/macau-tower.ts'
import {Physics} from '../src/sim/physics.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const {scenery}=napePreload(new CityIndex(city),gradedRoads(city.roads))
await Physics.init()

// Sweep from unobstructed approaches. Compare the stopped capsule directly
// with the visual surface, independent of box count or collider layout.
function sweep(t,model,points,length){
 const simulation=new Physics(),draw=[]
 t.after(()=>{simulation.dispose();model.dispose()})
 simulation.replace(model.colliders)
 model.update(new Vector3(points[0][0],1.68,points[0][1]),.3,0)
 model.updateMatrixWorld(true)
 model.traverseVisible(mesh=>{if(mesh.isMesh)draw.push(mesh)})
 const results=[]
 for(const [cx,cz] of points){
   const hits=[]
   for(let i=0;i<32;i++){
     const u=Math.cos(i*Math.PI/16),v=Math.sin(i*Math.PI/16)
     const x=cx-u*length,z=cz-v*length
     if(!simulation.isClear(x,0,z,.35))continue
     const cast=new Raycaster(new Vector3(x,1.35,z),new Vector3(u,0,v),0,length)
     const hit=cast.intersectObjects(draw,false)[0]
     if(!hit)continue
     const move=simulation.move({x,y:0,z},{x:u*length,y:0,z:v*length})
     if(Math.abs(move.x*v-move.z*u)>.2)continue
     hits.push(hit.distance-move.x*u-move.z*v)
   }
   assert.ok(hits.length>0,'no radial approach at '+[cx,cz])
   results.push(...hits)
 }
 console.log({axes:points.length,probes:results.length,crossed:results.filter(v=>v<0).length,min:Math.min(...results)})
 assert.ok(results.length>=points.length*4)
 assert.ok(Math.min(...results)>.19,'surface entered '+Math.min(...results))
}

test('the fifteen octagonal capitals do not admit a walking capsule into their visible shafts',t=>{
 const theta=Math.atan2(24.55,57.85),c=Math.cos(theta),s=Math.sin(theta)
 const points=Array.from({length:15},(_,i)=>{
   const a=Math.PI*.613*(i/7-1),x=.4+Math.sin(a)*52.9*.87,z=18+Math.cos(a)*42.1*.87
   return [-806.33+c*x-s*z,-526.44+s*x+c*z]
 })
 sweep(t,createGrandLisboa(scenery),points,2.3)
})
test('the tower lift guide rails are solid from the lake and the road',t=>{
 sweep(t,createMacauTower(scenery),[[-1900.23,366.24]],11)
})
