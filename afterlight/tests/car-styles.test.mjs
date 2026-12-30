import test from 'node:test'
import assert from 'node:assert/strict'
import {createVehicle} from '../src/actors/vehicle.ts'
import {registration} from '../src/actors/car-styles.ts'

const box=(car,name)=>{const g=car.root.getObjectByName(name).geometry;g.computeBoundingBox();return g.boundingBox}
test('each body keeps the saloon footprint and phone budget, and has its own outline',()=>{
  const plain=createVehicle('car',0xe9ebea),base=box(plain,'body')
  for(const [style,rise] of [['hatch',.05],['mpv',.24],['taxi',0]]){
    const car=createVehicle('car',0xe9ebea,style),b=box(car,'body')
    assert.ok(Math.abs(b.min.z-base.min.z)<.03&&Math.abs(b.max.z-base.max.z)<.001&&b.max.x-base.max.x<.02,style)
    assert.ok(b.max.y-base.max.y>=rise&&b.max.y-base.max.y<.32,style+' '+(b.max.y-base.max.y))
    const n=car.root.children.filter(o=>o.isMesh).reduce((s,m)=>s+m.geometry.index.count/3,0)
    assert.ok(n<=15500,style+' '+n)
    if(style!=='taxi')assert.ok(box(car,'glazing').min.z<box(plain,'glazing').min.z-.6,'the tailgate glass moves back')
    car.dispose()
  }
  plain.dispose()
})
test('registrations follow the local pattern and stay fixed for a car',()=>{
  const seen=new Set()
  for(const paint of [0xe9ebea,0x15181c,0x1b1f25,0xc0c8c4,0x973e31,0x304b69])for(const style of ['saloon','hatch','mpv','taxi']){
    const r=registration(paint,style)
    assert.match(r,/^[AM][A-Z]-\d\d-\d\d$/);assert.equal(r,registration(paint,style));seen.add(r)
  }
  assert.ok(seen.size>=23,String(seen.size))
})
