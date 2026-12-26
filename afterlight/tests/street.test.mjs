import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {CityIndex} from '../src/world/index.ts'
import {gradedRoads, surface, roadAt, makeKernel, ribbonData} from '../src/world/street.ts'
const map=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const city=new CityIndex(map)
const heights=gradedRoads(map.roads)
const near=city.select(0,0,180)
const kernel=await makeKernel(readFileSync(new URL('../public/ribbon.wasm',import.meta.url)))
test('Roma road mesh uses measured path length without covering the footpath or shifting the crossing',()=>{
 const r=near.roads.find(r=>r.id===170528195)
 const strip=ribbonData(kernel,r,heights,-3.1,3.1)
 assert.equal(strip.length,r.nodes.length*7)
 assert.ok(Math.abs(strip[2]+3.1)<.005&&Math.abs(strip[5]-3.1)<.005)
 assert.ok(strip.at(-1)>137.5)
 assert.equal(roadAt(near,55,-2).road.pt,'Rua de Roma')
 assert.equal(surface(near,heights,55,-4,0).kind,'land')
 assert.equal(surface(near,heights,0,0,0).kind,'road')
})
test('different layers sharing only a projection keep their own height',()=>{
 const elevated={id:11,points:[[-100,0],[0,0],[100,0]],nodes:[1,2,3],bridge:true,layer:1,width:6}
 const road={id:12,points:[[0,-50],[0,0],[0,50]],nodes:[4,5,6],bridge:false,layer:0,width:6}
 const deck=gradedRoads([elevated,road]),district={roads:[road,elevated],water:[],land:[]}
 assert.equal(surface(district,deck,0,0,0).y,0)
 assert.ok(surface(district,deck,0,0,5.5).y>=4.5)
 assert.equal(surface(district,deck,25,40,0).kind,'sea')
})
test('no bridge deck has a discontinuous single edge above 13 percent grade',()=>{
 let n=0
 for(const r of map.roads.filter(r=>r.bridge)){
  for(let i=1;i<r.nodes.length;i++){
   const a=r.points[i-1],b=r.points[i],d=Math.hypot(b[0]-a[0],b[1]-a[1])
   const rise=Math.abs(heights.get(r.nodes[i])-heights.get(r.nodes[i-1]))
   assert.ok(rise<=d*.13+.001,'way '+r.id+' '+rise+'/'+d)
   n++
  }
 }
 assert.ok(n>100)
})
