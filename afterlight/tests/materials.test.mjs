import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {Texture,SRGBColorSpace,NoColorSpace} from 'three'
import {asphaltMaterial,pavementMaterial} from '../src/render/materials.ts'
test('street materials use different measured colour, OpenGL normal and linear packed roughness layers',()=>{
 for(const build of [asphaltMaterial,pavementMaterial]){
  const color=new Texture(),normal=new Texture(),arm=new Texture()
  color.colorSpace=SRGBColorSpace
  const m=build({color,normal,arm})
  assert.equal(m.map,color)
  assert.equal(m.normalMap,normal)
  assert.equal(m.roughnessMap,arm)
  assert.equal(m.aoMap,arm)
  assert.equal(m.normalMap.colorSpace,NoColorSpace)
  assert.equal(m.bumpMap,null)
  assert.ok(m.normalScale.x>.18&&m.roughness>.55)
  m.dispose()
 }
})
test('release textures are licensed, hashed KTX2 payloads with full 1K mip chains',()=>{
 const record=JSON.parse(fs.readFileSync('design/surfaces.json'))
 assert.deepEqual(record.map(r=>r.id),['asphalt_03','brushed_concrete_04','concrete_pavement'])
 for(const item of record){
  assert.equal(item.licence,'CC0-1.0')
  assert.ok(item.authors.length&&item.source==='https://polyhaven.com/a/'+item.id)
  assert.deepEqual(Object.keys(item.files),['Diffuse','nor_gl','arm'])
  for(const [key,f] of Object.entries(item.files)){
   const data=fs.readFileSync('public/assets/'+f.output)
   assert.equal(createHash('sha256').update(data).digest('hex'),f.digest)
   assert.equal(data.subarray(0,12).toString('hex'),'ab4b5458203230bb0d0a1a0a')
   assert.equal(data.readUInt32LE(20),1024);assert.equal(data.readUInt32LE(24),1024)
   assert.equal(data.readUInt32LE(40),11)
   const df=data.readUInt32LE(48)
   assert.equal(data[df+14],key==='Diffuse'?2:1)
   assert.ok(f.sha256.length===64 && f.url.startsWith('https://dl.polyhaven.org/'))
  }
 }
})
