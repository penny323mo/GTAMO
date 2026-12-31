import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {clearTakeover,takesOver} from '../src/ui/input.ts'
test('a press takes the hero back, but one left over from a fight does not outlive the next request',()=>{
 for(const key of ['Space','KeyF','KeyG','KeyQ','KeyC']){
  const pressed=new Set([key,'KeyE']);assert.ok(takesOver(pressed),key)
  clearTakeover(pressed);assert.ok(!takesOver(pressed),key);assert.ok(pressed.has('KeyE'),'other presses stay')
 }
})
test('asking for a walk or a drive clears what was left over first',()=>{
 const src=readFileSync(new URL('../src/main.ts',import.meta.url),'utf8'),body=src.slice(src.indexOf('private sendTo('),src.indexOf('private plan('))
 assert.ok(body.includes('clearTakeover(this.input.pressed)'))
})
