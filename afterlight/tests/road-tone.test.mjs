import test from 'node:test'
import assert from 'node:assert/strict'
import {Texture,Vector3} from 'three'
import {createRomaRoad} from '../src/roma/road.ts'
import {bleached} from '../src/render/materials.ts'
const finish=()=>({color:new Texture(),normal:new Texture(),arm:new Texture()})
test('羅馬街 has the same asphalt as the streets it meets in the finished game',()=>{
 const tone=extra=>{const r=createRomaRoad({road:finish(),slab:finish(),...extra});r.update(new Vector3(),0,0);let c;(r.group??r.root??r).traverse(o=>{if(/asphalt/.test(o.name))c=o.material.color.toArray()});return c}
 assert.deepEqual(tone({pavers:finish()}).map(v=>+v.toFixed(3)),[...bleached]);assert.ok(tone({})[0]<.6)
})
