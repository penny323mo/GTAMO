import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {steps,jog} from '../src/actors/cmu-blend.ts'

// A basketball dribble once shipped as the sprint. Nothing had checked what
// the actor was doing in the recording.
const ledger=JSON.parse(readFileSync(new URL('../../docs/rebuild/motion-ledger.json',import.meta.url),'utf8'))
const clips=new Map(ledger.clips.map(c=>[c.clip,c]))
const tools=new URL('../tools/hero/',import.meta.url),actors=new URL('../src/actors/',import.meta.url)

test('every baked player clip names its recording, action and licence',()=>{
 assert.equal(clips.size,ledger.clips.length,'duplicate entry')
 for(const file of readdirSync(actors).filter(f=>f.endsWith('-takes.ts')||f==='stride-brake-take.ts')){
  const text=readFileSync(new URL(file,actors),'utf8')
  for(const [,key] of text.matchAll(/^\s*(\w+):\s*\{split/gm)){
   const c=clips.get(key)
   assert.ok(c,file+' '+key+' is not in the ledger')
   assert.ok(c.source&&c.originalAction&&ledger.sources[c.licence],key)
  }
 }
})
test('the ledger matches the recordings that the bake tools read',()=>{
 for(const file of ['bake-cmu-motion.mjs','bake-stride-takes.mjs','bake-strike-take.mjs'])
  for(const [,key,take] of readFileSync(new URL(file,tools),'utf8').matchAll(/\['(\w+)','(\d+_\d+)'/g))
   assert.ok(clips.get(key)?.source.split('+').includes(take),key+' reads '+take)
})
test('walk, jog and sprint only use approved recordings',()=>{
 for(const second of [false,true])for(const level of [0,.3,jog,.9,1])for(const speed of [undefined,1.4,2.2]){
  const {a,b}=steps(second,level,speed,true)
  for(const key of [a,b])assert.ok(clips.get(key)?.approved,key+' is not approved')
 }
})
