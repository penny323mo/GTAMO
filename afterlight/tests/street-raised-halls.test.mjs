import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {gunzipSync} from 'node:zlib'
import {raiseHalls} from '../src/world/raise-halls.ts'
import {createViaducts} from '../src/render/viaducts.ts'

const box=(id,kind,height,x0,x1,z0,z1)=>({id,kind,height,base:0,levels:null,heightSource:'height',zh:'',pt:'',points:[[x0,z0],[x1,z0],[x1,z1],[x0,z1]]})
const road=(id,kind,points,more={})=>({id,kind,points,nodes:points.map((_,i)=>id*10+i),width:7,layer:0,bridge:false,tunnel:false,...more})
test('a station over a street is put up on legs that keep off the carriageway; a house beside it is not',()=>{
 const station=box(1,'train_station',null,-30,30,-9,9),house=box(2,'yes',20,40,60,-60,60),clipped=box(3,'yes',20,-60,-31,-60,2)
 const roads=[road(7,'primary',[[0,-80],[0,80]]),road(8,'service',[[50,-80],[50,80]]),road(9,'primary',[[-33,0],[-33,8]],{})]
 assert.deepEqual(raiseHalls({roads,buildings:[station,house,clipped]}).map(b=>b.id),[1])
 assert.ok(station.base>=5&&station.height>station.base+4);assert.equal(house.base,0)
 const made=createViaducts(roads,new Map(roads.flatMap(r=>r.nodes.map(n=>[n,0]))),()=>false,[station,house])
 assert.ok(made.obstacles.length>=8)
 for(const o of made.obstacles){assert.ok(Math.abs(o.x)>3.5+.42,JSON.stringify(o));assert.ok(Math.abs(o.x)<30&&Math.abs(o.z)<9);assert.ok(Math.abs(o.height-station.base)<.01)}
 assert.ok(made.under(10,3));assert.ok(!made.under(50,3))
})
test('across the real map no public street runs into the wall of a station or canopy',async()=>{
 const d=JSON.parse(gunzipSync(await readFile('public/macao.json.gz')))
 const up=raiseHalls(d)
 for(const id of [1213753835,305387881,320028481,305387880,320028470,370460857,377881836,320028437,499890162,389178786])assert.ok(up.some(b=>b.id===id),String(id))
 assert.ok(up.length<70,`${up.length} raised`)
 // StarWorld and the ferry terminals have entrances of their own.
 for(const id of [422413329,709157095,709236761])assert.ok(!up.some(b=>b.id===id),String(id))
})
