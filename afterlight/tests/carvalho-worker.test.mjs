import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Stream} from '../src/world/stream.ts'

const bytes=readFileSync(new URL('../public/macao.json.gz',import.meta.url))
const data=JSON.parse(gunzipSync(bytes))
const point=(id,i)=>data.roads.find(r=>r.id===id).points.at(i)
const from=point(183958886,0),to=point(285688167,-1),bridge=point(22988070,0)

test('Stream forwards the vehicle with each request without retaining the last mode',t=>{
  const original=globalThis.Worker,requests=[]
  t.after(()=>{if(original)globalThis.Worker=original;else delete globalThis.Worker})
  globalThis.Worker=class{postMessage(q){requests.push(q)} terminate(){}}
  const stream=new Stream()
  stream.direct(from,to,'taxi')
  stream.direct(from,to,'bus')
  stream.direct(from,to)
  stream.dispose()
  assert.deepEqual(requests.map(q=>[q.event,q.id,q.vehicle??'motorcar']),[
    ['route',1,'taxi'],['route',2,'bus'],['route',3,'motorcar']])
})

test('worker selects reachable points and routes by the same profile, without leaking access',async t=>{
  const saved=globalThis.self,messages=[]
  t.after(()=>{if(saved)globalThis.self=saved;else delete globalThis.self})
  globalThis.self={postMessage:m=>messages.push(m)}
  t.mock.method(globalThis,'fetch',async()=>new Response(bytes))
  await import('../src/world/worker.ts?carvalho-routing')
  const ask=async data=>{
    await self.onmessage({data})
    assert.equal(messages.length,1)
    const msg=messages.pop()
    assert.notEqual(msg.event,'failure',msg.message)
    return msg
  }
  const touchesDeck=path=>path.some(([x,z])=>x===bridge[0]&&z===bridge[1])
  for(const preloadStreet of [false,true]){
    assert.equal((await ask({event:'start',url:'map',preloadStreet})).event,'ready')
    let id=0
    for(const vehicle of ['bus',undefined,'taxi','motorcar','unknown']){
      const allowed=vehicle==='bus'||vehicle==='taxi'
      const msg=await ask({event:'route',id:++id,from,to,vehicle})
      assert.equal(msg.id,id)
      assert.ok(msg.path?.length)
      assert.equal(touchesDeck(msg.path),allowed)
      if(allowed){
        const short=await ask({event:'route',id:++id,from,to:bridge,vehicle})
        assert.deepEqual(short.path.at(-1),bridge)
      }
    }
  }
})
