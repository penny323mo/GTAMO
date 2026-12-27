import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createSeaview} from '../src/roma/seaview.ts'
import {createSunGarden} from '../src/roma/sun-garden.ts'
import {freeGroup} from '../src/render/geometry.ts'
import {gradedRoads} from '../src/world/street.ts'
import {CityIndex,contains} from '../src/world/index.ts'
import {selectView} from '../src/world/district.ts'
const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const [base,homes]=[334133654,334133648].map(id=>city.buildings.find(b=>b.id===id))
const {district,altitude}=selectView(new CityIndex(city),gradedRoads(city.roads),{id:1,x:-445.5,z:255})
const grass=district.parks.find(p=>p.id===1300555545)
const area=points=>points.reduce((a,[x,z],i)=>{
 const [u,v]=points[(i+1)%points.length]
 return a+x*v-z*u
},0)/2
const gardenOf=points=>createSunGarden({...district,parks:[{...grass,points}]},altitude)

test('a changed corner and a compensating shift across the courtyard must release both Seaview parcels',()=>{
 const p=structuredClone(homes.points)
 p[3]=[-377.5,163.22]
 p[8]=[-431.72669353213786,164.12]
 assert.ok(Math.abs(area(p)-area(homes.points))<1e-7)
 const out=createSeaview([base,{...homes,points:p}])
 try{
   assert.equal(out.claimed.length,0)
   assert.equal(out.colliders.length,0)
 }finally{out.dispose()}
})

test('a grass cut west of the fitting points cannot leave a tree on the road',()=>{
 const p=structuredClone(grass.points)
 p[2]=[-545,275]
 assert.ok(contains(-552.93,276.424,grass.points))
 assert.ok(!contains(-552.93,276.424,p))
 const garden=gardenOf(p)
 if(garden)freeGroup(garden.root)
 assert.ok(!garden,'the stale planting still occupies '+garden?.obstacles.length+' sites')
})

test('every vertex of the mapped centre strip must still match before planting',()=>{
 const original=gardenOf(grass.points)
 assert.ok(original)
 freeGroup(original.root)
 for(let i=0;i<grass.points.length;i++){
   const p=structuredClone(grass.points)
   p[i][0]+=.01
   const garden=gardenOf(p)
   if(garden)freeGroup(garden.root)
   assert.ok(!garden,'changed vertex '+i)
 }
})
