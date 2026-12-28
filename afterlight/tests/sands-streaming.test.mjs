import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Box3,Raycaster,Vector3} from 'three'
import {createSightline} from '../src/roma/sightline.ts'
const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const buildings=ids=>city.buildings.filter(b=>ids.includes(b.id))
const west=[328757027,328757047],source=[164195448,667429625,1201888817,1418312721]
test('a distant view keeps both crowns exactly in place without allocating street signs',t=>{
 const check=(ids,near)=>{
  const scene=createSightline(buildings(ids),true)
  t.after(()=>scene.dispose())
  scene.update(new Vector3(-48,1.67,-7),0,0)
  scene.updateMatrixWorld(true)
  const site=scene.getObjectByName('roma:sands')
  assert.ok(site)
  const edge=new Box3().setFromObject(site.getObjectByName('sands:lantern'))
  assert.ok(Math.abs(edge.max.y-65.45)<.002)
  const ray=new Raycaster(new Vector3(362.34,131,-252.55),new Vector3(0,-1,0))
  const north=ray.intersectObject(site,true)[0]
  assert.ok(north&&Math.abs(north.point.y-61.8)<.002)
  assert.equal(!!site.getObjectByName('sands:roof-type'),near)
  assert.equal(!!site.getObjectByName('roma:sands:detail'),near)
  if(!near)assert.ok(scene.colliders.every(b=>b.x<248))
  return edge
 }
 const reference=check([...west,...source],true)
 for(const ids of [west,[192179909],[...west,192179909]])assert.ok(check(ids,false).equals(reference))
 for(const key of source)assert.ok(check([key],true).equals(reference))
})
