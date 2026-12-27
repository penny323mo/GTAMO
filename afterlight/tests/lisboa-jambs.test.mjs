import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Raycaster,Vector3} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
import {createGrandLisboa} from '../src/roma/grand-lisboa.ts'
import {Physics} from '../src/sim/physics.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const {scenery}=napePreload(new CityIndex(city),gradedRoads(city.roads))
await Physics.init()

test('Grand Lisboa doorway has two solid jambs with a clear central pedestrian route',t=>{
  const hotel=createGrandLisboa(scenery),sim=new Physics()
  t.after(()=>{sim.dispose();hotel.dispose()})
  sim.replace(hotel.colliders)
  hotel.update(new Vector3(-824,1.67,-440),.1,0)
  hotel.updateMatrixWorld(true)
  const axis=(x,y,z)=>hotel.localToWorld(new Vector3(x,y,z))
  for(const side of [-1,1]){
    const start=axis(0,1.35,54.6),dir=axis(side,1.35,54.6).sub(start).normalize()
    const hit=new Raycaster(start,dir,0,4).intersectObject(hotel,true)[0]
    assert.ok(hit&&hit.distance>1.8&&hit.distance<2.35)
    const d=sim.move({x:start.x,y:0,z:start.z},{x:dir.x*3,y:0,z:dir.z*3})
    const gap=hit.distance-Math.hypot(d.x,d.z)
    assert.ok(gap>.18&&gap<.50,'body to bronze '+gap)
  }
})
