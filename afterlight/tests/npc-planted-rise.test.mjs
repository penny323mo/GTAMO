import test from 'node:test'
import assert from 'node:assert/strict'
import {measure,replay} from './rise-skin-fixture.mjs'

test('the rise uses the knee extension of the take without springing to standing',t=>{
  const a=replay('prior'),b=replay('planted'),prior=measure(a),now=measure(b)
  t.diagnostic(JSON.stringify({prior,now}))
  assert.ok(now.hip<.035&&now.head<.044,'pelvis or head sprang upright')
  assert.ok(now.extension>=15,'the middle half of the rise needs at least a quarter second')
  assert.ok(now.step<.132)
  assert.ok(b.frames.every((v,i)=>!i||v>=b.frames[i-1])&&b.frames.at(-1)>43)
  assert.deepEqual(b.rows[0].points,a.rows[0].points)
  assert.deepEqual(b.rows.at(-1).points,a.rows.at(-1).points)
})

test('the planted palm hands the load to both shoes before the rear foot steps in',t=>{
  for(const c of [{},{wall:.8},{variant:3,lod:'low'},{variant:7,wall:.6}]){
    const r=measure(replay('planted',c))
    t.diagnostic(JSON.stringify({c,r}))
    assert.ok(r.brace>=4&&r.loaded>=3,'missing palm push or double support')
    assert.equal(r.unbraced,0,'rear shoe and palm left the road together')
    assert.ok(r.drag<.008&&r.min>=-1e-6&&r.gap<.002&&r.wall>.012,'slip, float or wall penetration')
    assert.ok(r.hip<.035&&r.head<.044&&r.step<.132)
  }
})

test('a skipped draw samples the same rise and the experiment requires diagnostics',()=>{
  const reference=replay('planted'),half=replay('planted',{skip:2})
  for(const r of half.rows){
    const full=reference.rows[r.i-90]
    for(const k of Object.keys(r.points))assert.ok(full.points[k].distanceTo(r.points[k])<1e-6,'seek '+r.i+' '+k)
  }
  const d=Object.getOwnPropertyDescriptor(globalThis,'location')
  try{
    const point=mode=>replay(mode).rows[60].points.pelvis
    const a=point('prior'),b=point('planted')
    assert.ok(a.distanceTo(b)>.08)
    Object.defineProperty(globalThis,'location',{value:{search:'?rise=planted'},configurable:true})
    assert.deepEqual(point(),a)
    globalThis.location.search='?diagnostics=1&rise=planted'
    assert.deepEqual(point(),b)
    assert.deepEqual(point('prior'),a)
    assert.deepEqual(replay('planted',{floorSupport:false}).rows[60].points,replay('prior',{floorSupport:false}).rows[60].points)
  }finally{
    if(d)Object.defineProperty(globalThis,'location',d)
    else delete globalThis.location
  }
})
