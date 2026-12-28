import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {DataTexture,EquirectangularReflectionMapping,LinearFilter,SRGBColorSpace} from 'three'
import {makeProbe} from '../src/roma/hang-kei-glass.ts'

// Full 1024 × 512 RGBA buffer from the original daylight probe, before loop reordering.
const daylight='80884abd2508440279332fecfc3e35da205a406de32e88881bc0e9f85b00b4cf'
test('the Hang Kei probe keeps the original pixels and equirectangular sampling',()=>{
  const p=makeProbe()
  try{
    assert.ok(p instanceof DataTexture)
    assert.ok(p.image.data instanceof Uint8Array)
    assert.deepEqual([p.image.width,p.image.height,p.image.data.byteLength],[1024,512,2097152])
    assert.equal(createHash('sha256').update(p.image.data).digest('hex'),daylight)
    assert.equal(p.name,'Hang Kei · procedural daylight reflection probe')
    assert.equal(p.colorSpace,SRGBColorSpace)
    assert.equal(p.mapping,EquirectangularReflectionMapping)
    assert.deepEqual([p.minFilter,p.magFilter],[LinearFilter,LinearFilter])
    assert.deepEqual([p.flipY,p.generateMipmaps,p.version],[false,false,1])
  }finally{p.dispose()}
})

test('each probe owns its own pixel storage and can be released independently',()=>{
  const a=makeProbe(),b=makeProbe()
  const released=[]
  a.addEventListener('dispose',()=>released.push('a'))
  b.addEventListener('dispose',()=>released.push('b'))
  try{
    assert.notEqual(a.image.data.buffer,b.image.data.buffer)
    a.image.data[0]^=255
    assert.equal(createHash('sha256').update(b.image.data).digest('hex'),daylight)
  }finally{
    a.dispose()
    assert.deepEqual(released,['a'])
    b.dispose()
  }
  assert.deepEqual(released,['a','b'])
})

test('the daylight probe reuses angles across rows and columns',()=>{
  const {sin,cos}=Math
  let sines=0,cosines=0,p
  try{
    Math.sin=x=>{sines++;return sin(x)}
    Math.cos=x=>{cosines++;return cos(x)}
    p=makeProbe()
  }finally{
    Math.sin=sin;Math.cos=cos
    p?.dispose()
  }
  const limit=p.image.width+p.image.height
  assert.ok(sines<=limit&&cosines<=limit,'excess angle evaluations')
})
