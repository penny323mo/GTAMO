import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {walks} from '../src/world/walks.ts'

test('mobile title requires a choice and offers two driving pedals',async()=>{
  const html=await readFile(new URL('../index.html',import.meta.url),'utf8')
  for(const name of ['titleMenu','newGame','continueGame','visitGame','openSettings','journeySelect','startJourney','returnTitle','gameOptions'])
    assert.ok(html.includes('id="'+name+'"'),name)
  assert.ok(!html.includes('data-key="Reverse"'))
  assert.ok(html.includes('data-drive-key="BrakeReverse"'))
})
test('a new journey has 3 areas with four bilingual, saveable starts each',async()=>{
  const {districts,freshProgress}=await import('../src/ui/journey.ts')
  assert.deepEqual(districts.map(g=>g.name),['皇朝街區','文化海濱','酒店區'])
  assert.deepEqual(districts.flatMap(g=>g.stops),walks)
  for(const g of districts){
    assert.equal(g.stops.length,4)
    for(const p of g.stops){
      assert.ok(p.zh&&p.pt&&p.region===g.name)
      assert.deepEqual(freshProgress(p),{cash:300,damage:0,stop:p.id})
    }
  }
})
test('intact save wins over launch marker, protected saves never offer resume',async()=>{
  const {resumeAt}=await import('../src/ui/journey.ts')
  const sample={revision:4,progress:{cash:50,damage:.3,stop:'ccm'}}
  for(const status of ['corrupt','future','unavailable','conflict','unloaded'])
    assert.equal(resumeAt({...sample,status},true),undefined)
  assert.equal(resumeAt({...sample,status:'loaded'},true)?.id,'ccm')
  assert.equal(resumeAt({...sample,status:'new'},false),undefined)
  assert.equal(resumeAt({...sample,status:'new'},true)?.id,'roma')
})
test('settings accept only supported values and work without storage',async()=>{
  const {readOptions,storeOptions}=await import('../src/ui/journey.ts')
  const blocked={getItem(){throw Error()},setItem(){throw Error()}}
  const normal={time:15.9,rain:0,look:1}
  assert.deepEqual(readOptions(blocked),normal)
  const custom={time:19.2,rain:1,look:.7}
  assert.equal(storeOptions(custom,blocked),false)
  const db=new Map(),ok={setItem:(k,v)=>db.set(k,v),getItem:k=>db.get(k)}
  assert.ok(storeOptions(custom,ok));assert.deepEqual(readOptions(ok),custom)
  assert.deepEqual(readOptions({getItem:()=>'{broken'}),normal)
  assert.deepEqual(readOptions({getItem:()=>'{"time":55,"rain":-1,"look":1e30}'}),normal)
})
test('settings warnings keep the save warning and clear independently after retry',async()=>{
  const {settingsMessage}=await import('../src/ui/journey.ts')
  const save='未能讀取本機存檔，今次遊戲唔會覆蓋原有進度。'
  assert.equal(settingsMessage(true,true),'')
  assert.equal(settingsMessage(true,false),'設定只適用於今次遊戲')
  assert.equal(settingsMessage(false,false),save+' 設定只適用於今次遊戲')
  assert.equal(settingsMessage(false,true),save)
  const html=await readFile(new URL('../index.html',import.meta.url),'utf8')
  assert.match(html,/<p id="optionsWarning" role="status" hidden>/)
})
