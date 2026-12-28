import {test} from 'node:test'
import assert from 'node:assert/strict'
import {getEventListeners} from 'node:events'
import {launchAssets} from '../src/ui/startup.ts'

const tick=()=>new Promise(ok=>setImmediate(ok))
function stage(){
  const log=[]
  const item=name=>({name,dispose(){log.push(name)}})
  return {log,item,...launchAssets()}
}
test('a failed startup does not wait for a stalled lead and disposes late arrivals',async()=>{
  const s=stage(),model=Promise.withResolvers(),error=Error('city failed')
  const start=s.run(async()=>{
    s.keep(s.item('stream'))
    await Promise.all([Promise.resolve(s.item('view')).then(s.keep),model.promise.then(s.keep),Promise.reject(error)])
  })
  await assert.rejects(start,e=>e===error)
  assert.equal(s.signal.reason,error)
  assert.deepEqual(s.log,['view','stream'])
  model.resolve(s.item('late lead'))
  await tick()
  s.dispose()
  assert.deepEqual(s.log,['view','stream','late lead'])
  assert.equal(getEventListeners(s.signal,'abort').length,0)
})
test('a post-ready map error interrupts a blocked load without starting a game',async()=>{
  const s=stage(),pending=Promise.withResolvers(),error=Error('map error')
  s.keep(s.item('stream'))
  const work=s.run(async()=>{
    await pending.promise
    s.signal.throwIfAborted()
    s.transfer(s.item('game'))
  })
  s.dispose(error)
  await assert.rejects(work,e=>e===error)
  pending.resolve()
  await tick()
  assert.deepEqual(s.log,['stream'])
  assert.equal(getEventListeners(s.signal,'abort').length,0)
})
test('a completed game takes sole ownership of renderer, models, worker and textures',async()=>{
  const s=stage()
  await s.run(async()=>{s.keep(s.item('view'));s.keep(s.item('lead'))})
  assert.equal(getEventListeners(s.signal,'abort').length,0)
  await s.run(async()=>{
    for(const name of ['stream','maps'])s.keep(s.item(name))
    s.transfer(s.item('game'))
  })
  assert.deepEqual(s.log,[])
  s.dispose();s.dispose()
  assert.deepEqual(s.log,['game'])
  let called=false
  await assert.rejects(s.run(async()=>{called=true}),{name:'AbortError'})
  assert.equal(called,false)
})
test('synchronous initialization failure releases earlier resources and retains original error',async()=>{
  const s=stage(),err=Error('renderer failed')
  await assert.rejects(s.run(()=>{s.keep(s.item('worker'));throw err}),e=>e===err)
  assert.deepEqual(s.log,['worker'])
  assert.equal(getEventListeners(s.signal,'abort').length,0)
})
test('a returning portrait cannot allocate a street after page disposal',async()=>{
  const s=stage()
  s.keep(s.item('view'));s.keep(s.item('lead'));s.keep(s.item('portrait'))
  s.dispose()
  assert.throws(()=>s.keep(s.item('late map')),{name:'AbortError'})
  assert.deepEqual(s.log,['portrait','lead','view','late map'])
})
