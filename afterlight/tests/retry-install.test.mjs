import test from 'node:test'
import assert from 'node:assert/strict'

test('a retry cannot interrupt a live install or hang on an unreachable server',async()=>{
  const {retryAfterInstall}=await import('../src/ui/opening.ts')
  const gate=Promise.withResolvers(),events=[]
  const pending=retryAfterInstall(gate.promise,()=>events.push('reload'))
  await Promise.resolve()
  assert.deepEqual(events,[])
  events.push('installed')
  gate.resolve()
  await pending
  assert.deepEqual(events,['installed','reload'])
  await retryAfterInstall(Promise.reject(Error('offline')),()=>events.push('unavailable'))
  await retryAfterInstall(new Promise(()=>{}),()=>events.push('timeout'),10)
  assert.deepEqual(events,['installed','reload','unavailable','timeout'])
})
