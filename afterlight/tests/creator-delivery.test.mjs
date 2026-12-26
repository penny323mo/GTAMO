import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {shapes,builds} from '../src/actors/appearance.ts'

test('every selection has a local matching WebP in the offline asset set',()=>{
  const expected=[]
  for(const [group,values] of Object.entries({...shapes,body:builds})){
    for(const i of values.keys()){
      const name='pick-'+group+'-'+i+'.webp'
      const data=readFileSync('public/assets/'+name)
      assert.equal(data.toString('ascii',0,4),'RIFF')
      assert.equal(data.toString('ascii',8,12),'WEBP')
      assert.equal(data.readUInt32LE(4)+8,data.length)
      expected.push(name)
    }
  }
  assert.deepEqual(readdirSync('public/assets').filter(n=>n.startsWith('pick-')).sort(),expected.sort())
})
test('unhashed GLB and gallery URLs can be updated at a stable preview URL',()=>{
  const headers=JSON.parse(readFileSync('vercel.json')).headers
  const rule=headers.find(r=>r.source==='/assets/(.*)')
  const cache=rule.headers.find(h=>h.key==='Cache-Control').value
  assert.match(cache,/no-cache/)
  assert.doesNotMatch(cache,/immutable/)
})
