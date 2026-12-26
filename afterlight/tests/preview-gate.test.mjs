import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
const preview={VERCEL:'1',VERCEL_ENV:'preview',VERCEL_TARGET_ENV:'preview'}
function check(env){
  return spawnSync(process.execPath,['tools/preview-only.mjs'],{env,encoding:'utf8'})
}
test('remote build stops before CI unless verified preview',()=>{
  const v=JSON.parse(readFileSync('vercel.json'))
  assert.equal(v.buildCommand,'node tools/preview-only.mjs && npm run ci')
  assert.equal(check(preview).status,0)
  for(const env of [{},{VERCEL:'1'},{...preview,VERCEL_ENV:'production'},{...preview,VERCEL_TARGET_ENV:'production'},
    {...preview,VERCEL_TARGET_ENV:'staging'},{...preview,VERCEL:'0'},{...preview,VERCEL_ENV:''},{...preview,VERCEL_TARGET_ENV:''}]){
    let r=check(env)
    assert.equal(r.status,1)
    assert.match(r.stderr,/Preview required/)
  }
})
