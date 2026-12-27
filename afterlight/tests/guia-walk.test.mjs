import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {CityIndex} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
import {guiaDeck} from '../src/roma/guia-profile.ts'
import {createGuia} from '../src/roma/guia.ts'
import {Physics} from '../src/sim/physics.ts'
import {Walker} from '../src/sim/walk.ts'

test('Rapier capsule can reach the chapel and return, walking and running at 30 and 60 Hz',async t=>{
  const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
  const {scenery}=napePreload(new CityIndex(city),gradedRoads(city.roads)),g=createGuia(scenery)
  t.after(()=>g.dispose())
  assert.ok(g.claimed.size===6&&g.colliders.length>0)
  const path=id=>city.paths.find(r=>r.id===id).points
  const route=[...path(405470876).toReversed(),...path(405470875).toReversed(),...path(713990555),
    ...path(543517902),...path(248820801),...path(755265988),[16.98,-848.94]]
  await Physics.init()
  const physics=new Physics()
  t.after(()=>physics.dispose())
  physics.replace(g.colliders)
  let frames=0,highest=0
  for(const backwards of [false,true])for(const fps of [30,60])for(const run of [false,true]){
    const stops=backwards?route.toReversed():route
    const [x,z]=stops[0],w=new Walker(physics,x,z)
    w.place(x,z,guiaDeck(x,z)??0)
    for(const [u,v]of stops){
      let guard=0
      while(Math.hypot(w.x-u,w.z-v)>.11){
        assert.ok(++guard<fps*60,`blocked towards ${u},${v}`)
        const d=Math.hypot(u-w.x,v-w.z)
        w.step({yaw:Math.atan2(u-w.x,v-w.z),forward:Math.min(1,d/.3),run:run&&d>1.1},1/fps)
        const y=guiaDeck(w.x,w.z)??0
        highest=Math.max(highest,Math.abs(y-w.ground))
        w.followGround(y)
        assert.ok(Math.abs(y-w.y)<.002,`lost support at ${w.x},${w.z}`)
        frames++
      }
    }
    assert.equal(w.y,backwards?0:90)
  }
  assert.ok(highest<=.14&&frames>20000)
  t.diagnostic(JSON.stringify({frames,highest}))
})
