import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Vector3,Raycaster} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
import {createLisboaHotel} from '../src/roma/lisboa-hotel.ts'
import {stairPoint} from '../src/roma/lisboa-arrival-profile.ts'

test('Two crowns rise above the low western bed and the red kerb fixture is clear of the stair',t=>{
 const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
 const {scenery}=napePreload(new CityIndex(city),gradedRoads(city.roads))
 const g=createLisboaHotel(scenery),m=[]
 t.after(()=>g.dispose())
 g.update(new Vector3(-824,1.7,-300),0,0)
 g.updateMatrixWorld(true)
 g.traverseVisible(o=>{if(o.isMesh)m.push(o)})
 function hit(u,d){
   const [x,z]=stairPoint(u,d)
   return new Raycaster(new Vector3(x,7.5,z),new Vector3(0,-1,0),0,8).intersectObjects(m,false)[0]?.point.y
 }
 for(const [u,d]of [[-8.94,6.9],[-6.31,4.78]]){
   assert.ok(hit(u,d)>4&&hit(u,d)<7)
   let frond=0
   for(let i=0;i<20;i++)if(hit(u+.91*Math.cos(i*.314),d+.91*Math.sin(i*.314))>3.14)frond++
   assert.ok(frond>=10,'missing layered palm canopy')
 }
 const [x,z]=stairPoint(-5.46,9.87)
 assert.ok(hit(-5.46,9.87)>.76&&hit(-5.46,9.87)<1.21)
 assert.ok(g.colliders.some(p=>Math.hypot(p.x-x,p.z-z)<.18&&p.height>.75))
})
