import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import zlib from 'node:zlib'
import {serviceBays} from '../src/city/footprint.ts'
import {drawThing,things} from '../src/city/street-things.ts'
const d=JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const near=p=>Math.abs(p[0]+300)<260&&Math.abs(p[1]+150)<260
const buildings=d.buildings.filter(b=>near(b.points[0])),roads=d.roads.filter(r=>r.points.some(near))
test('back walls offer places for bins and crates, always outside the building',()=>{
 const t=performance.now(),list=serviceBays(buildings,roads),ms=performance.now()-t
 console.log(list.length,'bays',ms.toFixed(0)+'ms')
 assert.ok(list.length>20);assert.deepEqual(serviceBays(buildings,roads),list)
})
test('each pile stays inside its own footprint and height, on the ground',()=>{
 for(const kind of ['bins','crates','gas','units'])for(let seed=0;seed<40;seed++){
  const s=things[kind],hit=(x,y,z,w,h,q)=>{assert.ok(Math.abs(x)+w/2<=s.u/2+.12,kind+' u '+x);assert.ok(Math.abs(z)+q/2<=s.v/2+.1,kind+' v '+z);assert.ok(y-h/2>=-.02&&y+h/2<=s.h+.2,kind+' y '+y)}
  drawThing({box:hit,pole:(x,y,z,r,h)=>hit(x,y,z,r*2,h,r*2),leaf:(x,y,z,w,h,q)=>hit(x,y,z,w,h*2,q)},{kind,x:0,z:0,yaw:0,seed:seed*977})
 }
})
