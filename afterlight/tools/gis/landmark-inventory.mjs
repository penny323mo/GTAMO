// Offline inventory support. Keep all renderer decisions in the real TS
// ownership and normalisation code, never in the OSM classification rules.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {gunzipSync} from 'node:zlib'
import {normalize} from '../../src/city/footprint.ts'
import {CityIndex} from '../../src/world/index.ts'
import {napePreload} from '../../src/world/district.ts'
import {gradedRoads} from '../../src/world/street.ts'

export function shell(b){
 try{
  const s=normalize(b)
  return {mappedBaseM:s.mappedBase,shellHeightSource:s.heightSource,shellRoofM:s.height,shellError:null}
 }catch(e){
  if(!(e instanceof RangeError))throw e
  return {mappedBaseM:b.base,shellHeightSource:null,shellRoofM:null,shellError:e.message}
 }
}

export async function inventory(city){
 const {manifest:scene}=await import('./landmarks.mjs')
 const {scenery}=napePreload(new CityIndex(city),gradedRoads(city.roads))
 const resident=new Set(scenery.buildings.map(b=>b.id)),taipa=new Set(scenery.taipa.towers.map(b=>b.id))
 const owners=new Map()
 for(const [name,ids] of Object.entries(scene.modules))for(const id of ids){
  assert.ok(!owners.has(id)&&resident.has(id),'duplicate or unmounted building '+id)
  owners.set(id,name)
 }
 assert.equal(resident.size,scene.inventory.buildings)
 const owned=new Set(scene.owned),fronts=new Set(scene.fronts)
 assert.equal(owners.size,owned.size+fronts.size)
 const rows=city.buildings.map(b=>{
  const role=owned.has(b.id)?'replacement':fronts.has(b.id)?'facade':'ordinary'
  assert.equal(owners.has(b.id),role!=='ordinary')
  return {id:b.id,resident:resident.has(b.id),taipaBackdrop:taipa.has(b.id),
    role,module:owners.get(b.id)??null,visualApproval:false,...shell(b)}
 })
 assert.equal(new Set(rows.map(r=>r.id)).size,city.meta.counts.buildings)
 assert.equal(rows.filter(r=>r.resident&&r.role==='ordinary').length,scene.inventory.ordinary)
 return {scene,rows}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
 process.stdout.write(JSON.stringify(await inventory(city)))
}
