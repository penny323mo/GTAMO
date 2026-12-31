import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {addInfill,infillHouses,infillWalks,isInfill} from '../src/world/infill.ts'
import {contains} from '../src/world/index.ts'
import {createFootprintBlock} from '../src/city/footprint.ts'

const town=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url)))),houses=infillHouses()
test('the invented houses stand on free ground, clear of roads and of every mapped building in front of them',()=>{
 assert.ok(houses.length>10);assert.equal(new Set(houses.map(h=>h.id)).size,houses.length)
 assert.ok(!town.buildings.some(b=>isInfill(b.id)))
 for(const h of houses){
  const xs=h.points.map(p=>p[0]),zs=h.points.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs)
  assert.ok(x1-x0>8&&x1-x0<30,h.id+' '+(x1-x0))
  for(let x=x0+.5;x<x1;x+=2)for(const z of [z0+1.5,z1-.1,z1+2])assert.ok(!town.buildings.some(b=>contains(x,z,b.points)),h.id+' at '+x+','+z)
  for(const r of town.roads)if(!r.bridge)for(const [x,z] of r.points)assert.ok(x<x0-r.width/2||x>x1+r.width/2||z<z0-r.width/2||z>z1+r.width/2,r.id+' '+x+','+z)
 }
})
test('every one of them has a shop towards the street, no two alike in a row',()=>{
 const near=town.roads.filter(r=>r.points.some(([x,z])=>x>-300&&x<400&&z>-400&&z<-100))
 const block=createFootprintBlock(houses,near,{x:0,z:-230},undefined,true),names=block.shops.map(s=>s.zh)
 assert.ok(names.length>=houses.length,names.length+' shops for '+houses.length);assert.ok(new Set(names).size>names.length*.9,names.join(' '))
 block.dispose()
})
test('the lawn ends before their pavement, and nothing else about it moves',()=>{
 const city={buildings:[],paths:[],parks:structuredClone(town.parks)};addInfill(city)
 const before=town.parks.find(p=>p.id===402151743).points,after=city.parks.find(p=>p.id===402151743).points
 const front=infillWalks()[0].points[0];assert.ok(contains(0,-245,before));assert.ok(!contains(0,front[1]+1,after)&&contains(0,-240,after))
 assert.equal(before.filter((p,i)=>p[1]!==after[i][1]).length,2);assert.ok(before.every((p,i)=>p[0]===after[i][0]))
})
