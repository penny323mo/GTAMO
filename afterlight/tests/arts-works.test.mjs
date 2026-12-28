import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import test from 'node:test'
const r=JSON.parse(readFileSync('design/roma/landmark-register.json'))
test('Arts Garden completion notice is newer than the imagery and supplies no survey dates',()=>{
 const keys=['artsWest','artsToilet','artsPlay','artsEast']
 const records=Object.values(r.references).filter(v=>v.worksUpdate?.notice==='https://www.gov.mo/zh-hant/news/1270410/')
 assert.equal(records.length,4)
 for(const k of keys){
  const v=r.references[k],u=v.worksUpdate
  assert.ok(records.includes(v)&&v.works.includes('完成'))
  assert.equal(u.reviewed,'2026-12-28')
  assert.equal(u.published,'2026-09-30T19:04:00+08:00')
  assert.equal(u.openingPerNotice,'2026-10-01')
  assert.equal(u.captured,null)
  assert.equal(u.inGame,false)
  assert.ok(u.gap&&u.use&&u.agency)
  assert.ok(v.photos.length>0&&v.photos.every(p=>p.captured.slice(0,10)<u.openingPerNotice))
  assert.ok(r.sites.find(s=>s.ref===k&&s.visualApproval===false))
 }
})
