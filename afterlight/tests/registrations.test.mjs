import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
test('all local asset and metadata paths in the app stay relative below a Pages prefix',()=>{
 const manifest=JSON.parse(readFileSync(new URL('../public/manifest.webmanifest',import.meta.url),'utf8'))
 assert.equal(manifest.scope,'./')
 assert.equal(manifest.start_url,'./')
 assert.equal(manifest.orientation,'any')
 for(const i of manifest.icons){
  assert.equal(new URL(i.src,'https://example.test/GTAMO/').pathname.startsWith('/GTAMO/'),true)
 }
})
