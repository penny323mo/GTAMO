import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {RepeatWrapping} from 'three'
import {createSunGarden} from '../src/roma/sun-garden.ts'
import {freeGroup} from '../src/render/geometry.ts'
import {CityIndex} from '../src/world/index.ts'
import {gradedRoads} from '../src/world/street.ts'
import {selectView} from '../src/world/district.ts'

// From the stopped driver, a flat, uniformly bright hedge looked like a
// plastic barrier. Keep the solid profile and add fine opaque leaf relief.
test('The planted median has a deterministic leaf surface and no image requests or new draws',()=>{
 const c=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
 const v=selectView(new CityIndex(c),gradedRoads(c.roads),{id:1,x:-445.5,z:255})
 const build=()=>createSunGarden(v.district,v.altitude).root
 const a=build(),b=build()
 try{
  assert.equal(a.children.length,2)
  const blade=a.getObjectByName('Median · clipped hedge and canopy')
  const {material:m,geometry:g}=blade
  const tile=m.map
  assert.ok(tile?.isDataTexture&&tile.generateMipmaps&&!m.transparent)
  assert.equal(tile.wrapS,RepeatWrapping);assert.equal(tile.wrapT,RepeatWrapping)
  assert.ok(m.bumpScale>0&&m.bumpScale<.035&&m.bumpMap===tile)
  const {position,uv}=g.attributes
  assert.equal(uv.count,position.count)
  for(const n of uv.array)assert.ok(Number.isFinite(n))
  const {data,width,height}=tile.image
  assert.ok(data.byteLength<=262144&&data.byteLength===width*height*4)
  const values=new Set()
  for(let i=0;i<data.length;i+=4){
   values.add(data[i+1])
   assert.equal(data[i+3],255)
  }
  assert.ok(values.size>85&&Math.max(...values)-Math.min(...values)>125)
  const copy=b.getObjectByName(blade.name).material.map
  assert.notEqual(copy,tile)
  assert.deepEqual(copy.image.data,data)
  let reclaimed=0
  tile.addEventListener('dispose',()=>{reclaimed++})
  freeGroup(b)
  assert.equal(reclaimed,0)
  freeGroup(a)
  assert.equal(reclaimed,1)
 }finally{a.clear();b.clear()}
})
