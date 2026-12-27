import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'

const source=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const read=()=>import('../tools/gis/landmark-inventory.mjs')

test('all source buildings have distinct runtime rows, with resident and streamed samples partitioned once',async()=>{
 const {inventory}=await read(),{rows,scene}=await inventory(source)
 const resident=rows.filter(r=>r.resident),ordinary=resident.filter(r=>r.role==='ordinary')
 assert.equal(rows.length,source.meta.counts.buildings)
 assert.deepEqual(rows.map(r=>r.id),source.buildings.map(b=>b.id))
 assert.equal(new Set(rows.map(r=>r.id)).size,rows.length)
 assert.equal(resident.length,scene.inventory.buildings)
 assert.equal(ordinary.length,scene.inventory.ordinary)
 assert.deepEqual(rows.filter(r=>r.role==='replacement').map(r=>r.id).sort((a,b)=>a-b),scene.owned)
 assert.deepEqual(rows.filter(r=>r.role==='facade').map(r=>r.id).sort((a,b)=>a-b),scene.fronts)
 assert.ok(rows.some(r=>!r.resident&&r.taipaBackdrop))
 for(const row of rows){
   assert.ok(row.role==='ordinary'||row.module&&row.resident)
   assert.equal(row.visualApproval,false)
   assert.ok(row.shellError||row.shellRoofM>row.mappedBaseM)
 }
})

test('a footprint estimate, an invalid footprint and a surveyed height never collapse into the same status',async()=>{
 const {shell}=await read(),sample={id:453,kind:'yes',base:0,levels:null,height:null,heightSource:'unknown',points:[[0,0],[4,0],[5,4],[0,4]]}
 const fallback=shell(sample),broken=shell({...sample,points:[[0,0],[0,0],[1,1]]}),direct=shell({...sample,height:29,heightSource:'height'})
 assert.equal(fallback.shellHeightSource,'estimated')
 assert.ok(fallback.shellRoofM>0)
 assert.equal(direct.shellRoofM,29)
 assert.equal(direct.shellHeightSource,'height')
 assert.ok(broken.shellError);assert.equal(broken.shellRoofM,null)
})
