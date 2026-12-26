import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {hotelEyes} from '../tools/roma/hotel-eyes.mjs'
import {walks} from '../src/world/walks.ts'

import {contains as inside} from '../src/world/index.ts'

const {buildings}=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const onStreet=(id,x,z)=>{
 const walls=buildings.filter(b=>b.kind!=='roof'&&inside(x,z,b.points))
 assert.deepEqual(walls.map(b=>b.id),[],id+' must stand outside closed walls')
}
test('hotel ground cameras never start inside the hotel podium',()=>{
 for(const [id,[x,,z]] of hotelEyes)onStreet(id,x,z)
})
test('the hotel guide destinations start outside buildings',()=>{
 for(const stop of walks.filter(s=>s.region==='酒店區'))onStreet(stop.id,...stop.point)
})
test('the MGM covered drop-off view is below mapped roof 605485398',()=>{
 const [,eye]=hotelEyes.find(([id])=>id==='mgm-carport')
 assert.ok(inside(eye[0],eye[2],buildings.find(b=>b.id===605485398).points))
})
