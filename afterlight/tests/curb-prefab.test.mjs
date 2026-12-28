import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {test} from 'node:test'
import {Worker as NodeWorker} from 'node:worker_threads'
import {BufferGeometry,Vector3} from 'three'
import {createParked} from '../src/roma/parked.ts'
import {Loft} from '../src/roma/parked-geometry.ts'

const cars=Array.from({length:12},(_,i)=>({
 kind:['car','van','scooter'][i%3],style:Math.floor(i/3)%2,
 seed:6601+i,x:i*5,z:0,yaw:-.43,color:0xa0523b+i,
}))

// Compare every rendered buffer, including the seeded plate, lamp groups,
// deformed panels, wheel transforms and bounding volumes, on both paths.
function signature(fleet,p){
 assert.ok(fleet.restoreDamage(p.seed,.46))
 fleet.update(new Vector3(p.x,1,2),.62,.18)
 const active=fleet.take(p.seed)
 active.sync({...active.target,speed:-1,distance:1.75,steer:.46,signal:1},true)
 active.root.updateMatrixWorld(true)
 const hash=createHash('sha256')
 const record=value=>hash.update(JSON.stringify(value))
 record(active.target)
 active.root.traverse(o=>{
  record([o.name,o.matrixWorld.elements,o.castShadow,o.receiveShadow,o.morphTargetInfluences])
  if(!o.isMesh)return
  const g=o.geometry
  record([g.groups,g.boundingBox,g.boundingSphere])
  for(const a of [o.instanceMatrix,g.index,...Object.values(g.attributes),...Object.values(g.morphAttributes).flat()]){
   if(!a)continue
   record([a.array.constructor.name,a.itemSize,a.normalized])
   hash.update(a.array)
  }
  for(const m of [o.material].flat())record([m.name,m.color,m.emissive,m.emissiveIntensity,m.roughness])
 })
 assert.ok(fleet.park(active.target))
 return hash.digest('hex')
}

test('one short-lived worker prepares at most six drive shapes without blocking early boarding', {timeout:15000},async t=>{
 const original=createParked(cars)
 const expected=cars.map(p=>signature(original,p))
 original.dispose()
 const jobs=[]
 let packets=0,bytes=0,grouped=0
 const done=Promise.withResolvers()
 class Bridge {
  constructor(url){
   jobs.push(this)
   this.thread=new NodeWorker(`
    const {parentPort}=require('node:worker_threads')
    globalThis.self=globalThis
    globalThis.postMessage=(data,options)=>parentPort.postMessage(data,options)
    import(${JSON.stringify(url.href)}).then(()=>parentPort.on('message',data=>globalThis.onmessage({data})))
   `,{eval:true})
   this.thread.on('error',done.reject)
   this.thread.on('message',data=>{
    packets++
    if(data.parts.body.trim.groups?.length>1)grouped++
    function count(value){
     if(ArrayBuffer.isView(value))bytes+=value.byteLength
     else if(value&&typeof value==='object')for(const child of Object.values(value))count(child)
    }
    count(data)
    this.onmessage?.({data})
   })
  }
  postMessage(data){this.thread.postMessage(data)}
  terminate(){this.thread.terminate().then(done.resolve,done.reject)}
 }
 t.after(()=>{delete globalThis.Worker})
 globalThis.Worker=Bridge
 const fleet=createParked(cars)
 t.after(()=>fleet.dispose())
 assert.equal(jobs.length,1)
 assert.equal(signature(fleet,cars[0]),expected[0])
 await done.promise
 assert.equal(packets,6)
 assert.equal(grouped,6,'the worker has already classified all six sets of lamp lenses')
 assert.ok(bytes>0&&bytes<7*1024*1024,String(bytes))
 const loft=t.mock.method(Loft.prototype,'finish')
 const translate=t.mock.method(BufferGeometry.prototype,'translate')
 for(let i=0;i<2;i++)assert.deepEqual(cars.map(p=>signature(fleet,p)),expected)
 assert.equal(loft.mock.callCount(),0,'all six shapes, including different seeds of the same variant, are already built')
 assert.equal(translate.mock.callCount(),0,'steering and wheel geometry is centred before boarding')
 assert.equal(jobs.length,1)
 console.log({packets,bytes})
})

test('early dispose stops preparation and unavailable workers preserve immediate boarding',t=>{
 t.after(()=>{delete globalThis.Worker})
 let stops=0
 globalThis.Worker=class {postMessage(){} terminate(){stops++}}
 const empty=createParked([])
 empty.dispose()
 assert.equal(stops,0)
 const fleet=createParked(cars.slice(0,1))
 fleet.dispose();fleet.dispose()
 assert.equal(stops,1)
 globalThis.Worker=class {constructor(){throw Error('worker blocked')}}
 const fallback=createParked(cars.slice(0,1))
 try{
  const first=signature(fallback,cars[0])
  const loft=t.mock.method(Loft.prototype,'finish')
  assert.equal(signature(fallback,cars[0]),first)
  assert.equal(loft.mock.callCount(),0)
 }finally{fallback.dispose()}
})


test('a worker load failure retires the job and keeps the existing live drive usable',t=>{
 let worker,stops=0
 t.after(()=>{delete globalThis.Worker})
 globalThis.Worker=class {
  constructor(){worker=this}
  postMessage(){}
  terminate(){stops++}
 }
 const fleet=createParked(cars.slice(0,2))
 try{
  const active=fleet.take(cars[0].seed)
  const error=new Event('error',{cancelable:true})
  worker.onerror(error)
  assert.ok(error.defaultPrevented)
  assert.equal(stops,1)
  assert.equal(fleet.active,active)
  assert.ok(fleet.park(active.target))
  assert.ok(signature(fleet,cars[1]))
 }finally{fleet.dispose()}
 assert.equal(stops,1)
})
