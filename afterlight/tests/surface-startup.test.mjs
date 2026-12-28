import test from 'node:test'
import assert from 'node:assert/strict'
import {getEventListeners} from 'node:events'
import {setImmediate as flush} from 'node:timers/promises'
import {NoColorSpace,RepeatWrapping,SRGBColorSpace,Texture} from 'three'
import {KTX2Loader} from 'three/examples/jsm/loaders/KTX2Loader.js'
import {loadSurfaces} from '../src/render/materials.ts'
import {launchAssets} from '../src/ui/startup.ts'

function start(t,signal){
  const requests=[],renderer={},released=[]
  const watch=texture=>{
    texture.addEventListener('dispose',()=>released.push(texture))
    return texture
  }
  t.mock.method(KTX2Loader.prototype,'detectSupport',function(view){
    assert.equal(view,renderer)
    assert.equal(this.workerPool.pool,2)
    return this
  })
  t.mock.method(KTX2Loader.prototype,'loadAsync',url=>{
    const gate=Promise.withResolvers()
    requests.push({...gate,url,texture:watch(new Texture())})
    return gate.promise
  })
  const close=t.mock.method(KTX2Loader.prototype,'dispose',()=>{})
  const result=loadSurfaces({renderer},signal)
  assert.equal(requests.length,9)
  return {requests,result,watch,released,closed:()=>close.mock.callCount()}
}

test('surface failure releases early and late textures without terminating pending transcodes',async t=>{
  const {requests,result,released,closed}=start(t)
  const [early,broken,late,...rest]=requests
  early.resolve(early.texture)
  await flush()
  assert.deepEqual(released,[])
  const reason=Error('missing normal map')
  broken.reject(reason)
  await assert.rejects(result,e=>e===reason)
  assert.deepEqual(released,[early.texture])
  assert.equal(closed(),0)
  late.resolve(late.texture)
  await flush()
  assert.deepEqual(released,[early.texture,late.texture])
  assert.equal(closed(),0)
  const last=rest.pop()
  for(const item of rest)item.resolve(item.texture)
  await flush()
  assert.equal(closed(),0)
  last.reject(Error('late decode error'))
  await flush()
  assert.equal(closed(),1)
  assert.deepEqual(released,[early.texture,late.texture,...rest.map(item=>item.texture)])
})

test('success keeps all nine surface maps and grass alive until the owner disposes once',async t=>{
  const {requests,result,released,closed,watch}=start(t)
  for(const item of [...requests].reverse())item.resolve(item.texture)
  const surfaces=await result
  assert.equal(closed(),1)
  const grass=watch(surfaces.grass)
  assert.equal(grass.userData.sharedSurface,true)
  for(const [slot,id] of [['road','asphalt_03'],['slab','brushed_concrete_04'],['walk','concrete_pavement']]){
    for(const [key,channel] of [['color','diff'],['normal','nor_gl'],['arm','arm']]){
      const texture=surfaces[slot][key]
      assert.equal(texture,requests.find(r=>r.url==='./assets/'+id+'_'+channel+'_1k.ktx2').texture)
      assert.equal(texture.colorSpace,key==='color'?SRGBColorSpace:NoColorSpace)
      assert.equal(texture.wrapS,RepeatWrapping)
      assert.equal(texture.wrapT,RepeatWrapping)
      assert.equal(texture.anisotropy,8)
      assert.equal(texture.userData.sharedSurface,true)
    }
  }
  assert.deepEqual(released,[])
  surfaces.dispose();surfaces.dispose()
  assert.equal(released.length,10)
  assert.deepEqual(new Set(released),new Set([...requests.map(item=>item.texture),grass]))
  assert.equal(closed(),1)
})

test('a texture decoded after its sibling failed is released immediately, even if it arrives last',async t=>{
  const {requests,result,released,closed}=start(t)
  const [broken,...late]=requests
  broken.reject(Error('bad container'))
  await assert.rejects(result,/bad container/)
  for(const item of late){
    item.resolve(item.texture)
    await flush()
    assert.equal(released.at(-1),item.texture)
  }
  assert.equal(released.length,late.length)
  assert.equal(closed(),1)
})

test('a failed model releases eight ready textures while the final decode is still running',async t=>{
  const assets=launchAssets(),model=Promise.withResolvers(),reason=Error('model failed')
  const {requests,result,released,closed}=start(t,assets.signal)
  const [last,...early]=requests
  const launch=assets.run(async()=>{await Promise.all([model.promise,result.then(assets.keep)])})
  for(const item of early)item.resolve(item.texture)
  await flush()
  assert.deepEqual(released,[])
  model.reject(reason)
  await assert.rejects(launch,e=>e===reason)
  assert.deepEqual(released,early.map(item=>item.texture))
  await assert.rejects(result,e=>e===reason)
  assert.equal(getEventListeners(assets.signal,'abort').length,0)
  assert.equal(closed(),0)
  last.resolve(last.texture)
  await flush()
  assert.deepEqual(released,[...early,last].map(item=>item.texture))
  assert.equal(closed(),1)
})

test('completed surface ownership is independent of the startup abort listener',async t=>{
  const controller=new AbortController(),{signal}=controller
  const {requests,result,watch,released,closed}=start(t,signal)
  assert.equal(getEventListeners(signal,'abort').length,1)
  for(const item of requests)item.resolve(item.texture)
  const owned=await result
  watch(owned.grass)
  assert.equal(getEventListeners(signal,'abort').length,0)
  controller.abort()
  assert.deepEqual(released,[])
  owned.dispose();owned.dispose()
  assert.equal(released.length,10)
  assert.equal(new Set(released).size,10)
  assert.equal(closed(),1)
})

test('an already cancelled street does not start new texture work',async t=>{
  const controller=new AbortController(),reason=Error('street closed')
  controller.abort(reason)
  const detect=t.mock.method(KTX2Loader.prototype,'detectSupport',()=>{throw Error('unexpected renderer access')})
  await assert.rejects(loadSurfaces({renderer:{}},controller.signal),e=>e===reason)
  assert.equal(detect.mock.callCount(),0)
})
