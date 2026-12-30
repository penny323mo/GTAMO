import test from 'node:test'
import assert from 'node:assert/strict'
import {collide,hurt,slide,recoverable,rejoin,displace} from '../src/life/crash.ts'

const body=(kind,x,z,yaw,speed)=>({kind,x,y:0,z,yaw,speed,damage:0,impact:0})
const kg={car:1350,bike:235,bus:9800}
test('a square rear-end blow keeps momentum and sends the other car forward',()=>{
  const a=body('car',0,0,0,14),b=body('car',0,4.5,0,2)
  const c=collide(a,b,0,-1)
  assert.ok(Math.abs(c.closing-12)<.01)
  assert.ok(Math.abs(kg.car*a.speed+kg.car*b.knock.vz-kg.car*16)<40)
  assert.ok(b.knock.vz>7&&a.speed>3&&a.speed<b.knock.vz)
  assert.ok(hurt(a,c)>.1)
})
test('a blow to the wing spins the struck car; energy is never created',()=>{
  const a=body('car',-4,1.6,Math.PI/2,13),b=body('car',0,0,0,6)
  const before=.5*kg.car*(13**2+6**2)
  collide(a,b,-1,0)
  assert.ok(Math.abs(b.knock.spin)>.6,String(b.knock.spin));assert.ok(b.knock.vx>3)
  assert.ok(.5*kg.car*(a.speed**2+b.knock.vx**2+b.knock.vz**2)<before)
})
test('a bus hardly moves, a motorcycle goes down',()=>{
  const a=body('car',0,0,0,12),bus=body('bus',0,7,0,0);collide(a,bus,0,-1)
  assert.ok(!bus.knock||bus.knock.vz<4);assert.ok(a.speed<1.5)
  const d=body('car',0,0,0,12),bike=body('bike',0,3.4,0,3);collide(d,bike,0,-1)
  assert.ok(bike.knock.fallen>0);assert.ok(d.speed>8)
})
test('a struck car slides to rest, waits, then folds back into its lane',()=>{
  const a=body('car',0,0,0,8),b=body('car',.8,4.5,.05,0);collide(a,b,0,-1)
  let n=0;while(slide(b,1/60)&&n++<3000);
  assert.ok(n>100&&n<1200,String(n));assert.ok(recoverable(b.knock))
  b.speed=5
  for(let i=0;i<600&&b.knock;i++)rejoin(b,5/60)
  assert.equal(b.knock,undefined)
})
test('a wall stops the slide',()=>{
  const b=body('car',0,0,0,0);b.knock={x:0,z:0,yaw:0,vx:0,vz:9,spin:0,hold:1,hard:false,age:0,fallen:0,side:1}
  for(let i=0;i<300;i++)slide(b,1/60,(x,z)=>z<1.5)
  assert.ok(b.z<=1.5)
  const c={...body('car',5,5,0,0),knock:{...b.knock,x:1,z:0,yaw:0}};displace(c);assert.equal(c.x,6)
})
