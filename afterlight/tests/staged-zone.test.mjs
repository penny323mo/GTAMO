import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Texture,Vector3} from 'three'
import {napePreload,selectView} from '../src/world/district.ts'
import {CityIndex} from '../src/world/index.ts'
import {gradedRoads,makeKernel} from '../src/world/street.ts'
import {Stream} from '../src/world/stream.ts'
import * as render from '../src/render/zone.ts'
import {Avenue} from '../src/render/avenue.ts'

test('stage work advances one slice when a picture has no time to spare, cancels on new focus and disposes once',t=>{
 const prior=globalThis.Worker
 globalThis.Worker=class {postMessage(){} terminate(){}}
 t.after(()=>{if(prior)globalThis.Worker=prior;else delete globalThis.Worker})
 const stream=new Stream(true),events=[]
 function* work(id){try{events.push(id+' roads');yield;events.push(id+' block');yield;events.push(id+' commit')}finally{events.push(id+' release')}}
 stream.focus(0,0)
 stream.stage(work('a'));stream.advance(0);stream.focus(10,0);stream.advance(0)
 assert.deepEqual(events,['a roads','a block'])
 stream.focus(82,0);stream.advance(0)
 stream.stage(work('b'));stream.advance(0);stream.focus(82,0,true);stream.advance(0)
 stream.stage(work('c'));stream.advance(0);stream.advance(0);stream.advance(0);stream.advance(0)
 stream.stage(work('d'));stream.advance(0);stream.dispose();stream.dispose();stream.advance(0)
 assert.deepEqual(events,['a roads','a block','a release','b roads','b release','c roads','c block','c commit','c release','d roads','d release'])
})

test('a picture with time to spare takes several small slices and stops when its share is used',t=>{
 const prior=globalThis.Worker
 globalThis.Worker=class {postMessage(){} terminate(){}}
 t.after(()=>{if(prior)globalThis.Worker=prior;else delete globalThis.Worker})
 const stream=new Stream(true);let done=0
 function* work(){for(let i=0;i<4000;i++){const until=performance.now()+.05;while(performance.now()<until);done++;yield}}
 stream.focus(0,0);stream.stage(work());stream.advance(4)
 assert.ok(done>5,'several slices: '+done);assert.ok(done<400,'but not the whole job: '+done)
 stream.dispose()
})

test('detached street and parcels preserve live horizon, parking and ownership through cancellation and commit',async t=>{
 assert.equal(typeof render.stageOutside,'function')
 const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
 const index=new CityIndex(city),alt=gradedRoads(city.roads),kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
 const {resident,scenery}=napePreload(index,alt)
 const view=(x,z,id)=>selectView(index,alt,{x,z,id})
 const tex=new Texture();tex.userData.sharedSurface=true
 const finish={color:tex,arm:tex,normal:tex},mats={road:finish,slab:finish,walk:finish}
 const water=new render.Waterfront(scenery,kernel,mats)
 const current=new render.Zone(view(24,-10.56,1),kernel,mats,true,resident,water)
 const v=view(95.34,-229.66,5),eye=new Vector3(103.4,3.4,-229.6)
 let attached,ordinary,retired=0
 const dispose=Avenue.prototype.dispose
 t.mock.method(Avenue.prototype,'dispose',function(){retired++;dispose.call(this)})
 t.after(()=>{ordinary?.dispose();attached?.dispose();current.dispose();water.dispose()})
 const old=current.obstacles,park=water.roma.parked,indices=()=>water.horizon.children.map(o=>o.geometry.drawRange.count)
 const initial=indices()
 const stage=()=>render.stageOutside(v,kernel,mats,water,next=>{attached=next})
 const check=()=>{
   assert.equal(attached,undefined)
   assert.ok(water.parent===current&&water.roma.parked===park&&old===current.obstacles)
   assert.deepEqual(indices(),initial)
 }
 // Left part way through the street, at its end, and among the houses.
 const cuts=[1,150,400]
 for(const [k,n] of cuts.entries()){
   const s=stage()
   for(let j=0;j<n;j++){assert.equal(s.next().done,false);check()}
   s.return();s.return();check();assert.equal(retired,k+1)
 }
 const s=stage()
 let longest=0,total=0
 for(;;){const at=performance.now(),r=s.next();longest=Math.max(longest,performance.now()-at);if(r.done)break;total++;check()}
 assert.ok(total>500,'small steps: '+total)
 assert.ok(longest<120,'no step holds up the picture: '+longest.toFixed(0)+' ms')
 assert.equal(retired,cuts.length);assert.equal(attached.data,v);assert.ok(water.parent===attached)
 assert.equal(park,water.roma.parked)
 attached.update(eye,0,0)
 const counts=indices(),ids=o=>o.children.map(m=>[m.name,m.geometry?.attributes.position.count,m.count])
 ordinary=new render.Zone(v,kernel,mats,true,resident,water)
 ordinary.update(eye,0,0)
 assert.deepEqual(attached.obstacles,ordinary.obstacles)
 assert.deepEqual(attached.street.lamps,ordinary.street.lamps)
 assert.deepEqual(ids(attached.street),ids(ordinary.street))
 assert.deepEqual(ids(attached.block),ids(ordinary.block))
 assert.deepEqual(indices(),counts)
})
