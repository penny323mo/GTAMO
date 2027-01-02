import test from 'node:test'
import assert from 'node:assert/strict'
import {phoneList,valetFee,away} from '../src/life/phone-list.ts'

const base={me:{x:0,z:0},stars:0,cash:500,task:'',bikes:[{x:90,z:0},{x:30,z:40}],race:{x:1000,z:0},food:[{x:0,z:20}],clothes:[],spray:[{x:0,z:400}],story:{title:'下一單',open:false}}
const get=(p,id)=>{const l=phoneList({...base,...p});return [...l.jobs,...l.places].find(e=>e.id===id)}
test('the phone leads to what a job needs, and starts it once that is there',()=>{
  const walk=get({},'food');assert.deepEqual(walk.to,{x:30,z:40});assert.match(walk.detail,/50 米/)
  const ride=get({driving:'bike'},'food');assert.equal(ride.act,'接單');assert.equal(ride.to,undefined);assert.ok(!ride.off)
  assert.ok(get({},'taxi').off);assert.ok(!get({driving:'taxi'},'taxi').off)
  assert.equal(get({},'story').act,'覆電話')
  const on=get({story:{title:'追車',open:true,to:{x:300,z:400}},task:'追車'},'story');assert.ok(!on.off);assert.match(on.detail,/500 米/)
})
test('no work is offered with the police behind, or in the middle of another job',()=>{
  for(const p of [{stars:2},{task:'送燒味飯去新馬路'}])for(const id of ['story','food','race'])assert.ok(get(p,id).off,id)
  // Somewhere to shake them off is still shown.
  assert.ok(!get({stars:2},'spray').off)
})
test('a car costs what it says, and not in debt or from behind the wheel',()=>{
  assert.ok(!get({},'car').off);assert.ok(get({cash:valetFee-1},'car').off);assert.ok(get({driving:'car'},'car').off);assert.ok(get({stars:1},'car').off)
})
test('nothing nearby is said plainly',()=>{const c=get({},'coat');assert.ok(c.off);assert.equal(c.to,undefined);assert.equal(away(1480),'1.5 公里')})
