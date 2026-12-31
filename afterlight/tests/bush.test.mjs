import test from 'node:test'
import assert from 'node:assert/strict'
import {bushForm,bushMaterial,leafy} from '../src/city/bush.ts'
test('a shrub costs no more triangles than the solid it replaced and fills the same space',()=>{
 const g=bushForm();assert.ok(g.index.count/3<=36);g.computeBoundingBox()
 const {min,max}=g.boundingBox
 for(const k of ['x','y','z']){assert.ok(max[k]>.75&&max[k]<1.4,k+max[k]);assert.ok(min[k]<-.75&&min[k]>-1.4,k+min[k])}
 assert.equal(bushMaterial().map,bushMaterial().map)
})
test('flowers, fruit and refuse sacks stay rounded lumps',()=>{
 for(const c of [0x3f6d36,0x4e7d3c,0x5d8a45,0x37602f])assert.ok(leafy(c))
 for(const c of [0xd9527a,0xe8b23a,0xf0eee4,0xc8413a,0x23262a,0x2c2f35,0xe0702b,0xd8b83a,0x7fa540])assert.ok(!leafy(c))
})
