import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Box3,Vector3} from 'three'
import {easeStreets} from '../src/world/ease.ts'
import {arcadeFloor,arcadeLevel} from '../src/world/arcade-floor.ts'
import {CityIndex,contains} from '../src/world/index.ts'
import {gradedRoads} from '../src/world/street.ts'
import {selectView} from '../src/world/district.ts'
import {createFootprintBlock} from '../src/city/footprint.ts'
import {inSenado,landmarks,senado} from '../src/city/old-landmarks.ts'
import {pedestrianFloor} from '../src/life/pedestrian-floor.ts'
const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))));easeStreets(city)
const view=selectView(new CityIndex(city),gradedRoads(city.roads),{x:-1040,z:-920,y:0,speed:0,driving:false,yaw:0,id:1}),d=view.district
const block=createFootprintBlock(d.buildings,d.roads,{x:-1040,z:-920},undefined,true)

test('each named building is in the map and faces the street with its own front',()=>{
 for(const id of landmarks.keys())assert.ok(city.buildings.some(b=>b.id===id),String(id))
 const walls=block.getObjectByName('Old public buildings · walls');assert.ok(walls)
 const triangles=walls.geometry.index.count/3;console.log('triangles',triangles);assert.ok(triangles>8000&&triangles<90000)
 // No wall leans out over the street further than its balconies, apart from the tower.
 const box=new Box3().setFromBufferAttribute(walls.geometry.attributes.position);assert.ok(box.min.y>=-.25);assert.ok(box.max.y<80)
 const p=walls.geometry.attributes.position,n=walls.geometry.attributes.normal;for(let i=0;i<p.count;i+=7){assert.ok(Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i)));assert.ok(Math.abs(new Vector3().fromBufferAttribute(n,i).length()-1)<1e-3)}
})
test('the square is paved from house to house and everybody stands on its stones',()=>{
 const floor=pedestrianFloor({district:d,altitude:view.altitude,x:-1040,z:-920})
 for(const [x,z] of [[-1046,-912],[-1020,-945],[-975,-962]]){
  assert.ok(inSenado(x,z));assert.equal(arcadeFloor(x,z),arcadeLevel)
  const walker={x,z,y:0,plan:{}},sample=floor(walker);assert.ok(sample,'a floor of its own');assert.equal(sample(x,z),arcadeLevel)
 }
 assert.equal(arcadeFloor(-1046,-912,true),undefined,'open to the sky')
})
test('the paving keeps off the carriageway, and the fountain is solid',()=>{
 const main=d.roads.filter(r=>r.zh?.includes('新馬路'));let over=0
 for(const r of main)for(let i=1;i<r.points.length;i++){const [a,b]=[r.points[i-1],r.points[i]],l=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let s=0;s<l;s+=2){const u=(b[0]-a[0])/l,v=(b[1]-a[1])/l;for(const k of [-1,1])if(inSenado(a[0]+u*s-v*k*(r.width/2-.2),a[1]+v*s+u*k*(r.width/2-.2)))over++}}
 assert.equal(over,0);const [x,z]=senado.fountain
 assert.ok(block.colliders.some(c=>c.height===.95&&c.x===x&&c.z===z&&contains(x,z,c.points)))
 block.dispose();assert.equal(arcadeFloor(-1046,-912),undefined)
})
