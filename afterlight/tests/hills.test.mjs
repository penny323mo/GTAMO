import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {gunzipSync} from 'node:zlib'
import {Mesh} from 'three'
import {hillHeight,hillTrees,raiseHills,readHills,trodden} from '../src/world/hills.ts'
import {surface} from '../src/world/street.ts'
import {Hills} from '../src/render/hills.ts'

const raw=gunzipSync(readFileSync('public/assets/hills.bin')),city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
raiseHills(readHills(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length)))
const top=(x,z,r)=>{let m=0;for(let a=x-r;a<=x+r;a+=8)for(let b=z-r;b<=z+r;b+=8)m=Math.max(m,hillHeight(a,b));return m}

test('the two hills of Taipa and the ridge of Coloane stand over the town',()=>{
  assert.ok(top(-272,3880,150)>90)
  assert.ok(top(-1448,2688,150)>55)
  assert.ok(top(-2104,7728,200)>125)
  assert.equal(top(0,0,120),0,'the avenue stays level')
})
test('no street or house is buried',()=>{
  for(const r of city.roads)if(!r.tunnel)for(const [x,z] of r.points)assert.ok(hillHeight(x,z)<.05,`road ${r.id}`)
  for(const b of city.buildings)for(const [x,z] of b.points)assert.ok(hillHeight(x,z)<.05,`house ${b.id}`)
})
test('every slope can be walked, and shoes stand on what is drawn',()=>{
  for(let x=-800;x<400;x+=7)for(let z=3500;z<4200;z+=7){const h=hillHeight(x,z);assert.ok(Math.abs(hillHeight(x+1,z)-h)<1.15&&Math.abs(hillHeight(x,z+1)-h)<1.15)}
  const d={roads:[],land:[],parks:[],water:[]};assert.equal(surface(d,new Map(),-272,3880,0).y,hillHeight(-272,3880))
  const h=new Hills();h.update(-272,3880);for(let i=0;i<30;i++)h.update(-272,3880)
  const ground=h.children.filter(m=>m instanceof Mesh&&m.name==='Hill · ground');assert.ok(ground.length>0)
  for(const m of ground){const p=m.geometry.getAttribute('position');for(let i=0;i<p.count;i+=37)if(p.getY(i)>0)assert.ok(Math.abs(p.getY(i)-hillHeight(p.getX(i),p.getZ(i)))<.01)}
  h.dispose()
})
test('trees are always the same and leave the footpaths open',()=>{
  const a=hillTrees(-272,3880,120);assert.ok(a.length>200);assert.deepEqual(a.slice(0,5),hillTrees(-272,3880,120).slice(0,5))
  assert.ok(a.every(t=>!trodden(t.x,t.z)))
})
