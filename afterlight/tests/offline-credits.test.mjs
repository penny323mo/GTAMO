import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'

test('rebuilding public credits from the licensed inputs preserves the shipped notices byte for byte',()=>{
  const before=readFileSync('public/THIRD-PARTY.txt')
  execFileSync(process.execPath,['tools/credits.mjs','--check'])
  assert.deepEqual(readFileSync('public/THIRD-PARTY.txt'),before)
})
