import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHangKei} from '../src/roma/hang-kei.ts'
import {contactFrontHeight} from '../src/sim/contact-profile.ts'

test('the assembled street keeps all eight live planter rims at their original heights',t=>{
  const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
  const kit=createHangKei(city.buildings)
  t.after(()=>kit.dispose())
  const rims=[...kit.colliders].flatMap((box,index)=>{
    const height=contactFrontHeight(box)
    return height===undefined?[]:[[index,Math.round(height*1e6)]]
  })
  assert.deepEqual(rims,[
    [9,365163],[10,221088],[14,339397],[15,221088],
    [31,281654],[32,221088],[45,388327],[46,221088]
  ])
  assert.equal(contactFrontHeight({frontHeight:0}),0)
})
