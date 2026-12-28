import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'

test('the west side of Ferreira do Amaral owns the verified Lake View parcel once, independent of YOHO and P4',async()=>{
  const {manifest}=await import('../tools/gis/landmarks.mjs')
  const id=346900296
  assert.deepEqual(manifest.modules.lakeview,[id],'generic shop block still mounted on Lake View')
  assert.equal(manifest.owned.filter(n=>n===id).length,1)
  assert.equal(manifest.fronts.includes(id),false)
  assert.ok(manifest.modules.yoho.includes(1249374776))
  assert.ok(manifest.modules.amaralPortals.includes(826813152))
  const map=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
  const original=map.buildings.find(b=>b.id===id)
  const register=JSON.parse(readFileSync('design/roma/landmark-register.json'))
  const site=register.sites.find(s=>s.id===id)
  assert.equal(site.module,'lakeview')
  assert.equal(site.visualApproval,false)
  assert.deepEqual([site.zh,site.pt,site.heightInputM,site.points],[original.zh,original.pt,original.height,original.points.length])
  assert.equal(original.levels,null)
  const refs=register.references[site.ref]
  for(const number of [187224742,187224761,187224777,187226980,145592343]){
    const ref=refs.photos.find(p=>p.url.endsWith('=' + number))
    assert.equal(ref.inGame,false)
    assert.ok(ref.captured&&ref.uploadedUTC)
    assert.equal(ref.cameraAzimuth,number===145592343?241.63522355507:null)
  }
})
