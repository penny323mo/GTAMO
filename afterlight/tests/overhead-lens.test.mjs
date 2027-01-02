import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {PerspectiveCamera,Vector3} from 'three'
import {overhead,readFrontages} from '../src/roma/frontages.ts'
import {MotorCamera} from '../src/render/motor-camera.ts'

const raw=gunzipSync(readFileSync('public/assets/frontages.bin')),slabs=overhead(readFrontages(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length)))
const inside=(p,b,pad)=>Math.abs(p.x-b.x)<b.width/2+pad&&Math.abs(p.z-b.z)<b.depth/2+pad&&p.y>b.base-pad&&p.y<b.height+pad
// The motorcycle that stands with its back to a shop, and the solids around it.
const bike={x:-449.87,y:0,z:-322.51,yaw:.01,speed:0,kind:'bike',length:1.97,width:.65}
const walls=[{x:-443.22,z:-324.73,width:20.06,depth:.14,yaw:-.01,base:0,height:20.1},{x:-451.5,z:-323.5,width:1,depth:1,yaw:0,base:0,height:4.4},{x:-447,z:-323.5,width:1,depth:1,yaw:0,base:0,height:4.4}]
const view=extra=>{const camera=new PerspectiveCamera(56,844/390,.1,900),m=new MotorCamera();m.closes=m.level=true;for(let i=0;i<150;i++)m.follow(camera,new Vector3(),bike,walls,extra,1/60,[]);return camera.position}
test('the lens does not stop inside the beam of a shop sign',()=>{
  assert.ok(slabs.some(b=>inside(view([]),b,.35)),'the place no longer shows the fault')
  const p=view(slabs);assert.ok(!slabs.some(b=>inside(p,b,.12)),JSON.stringify(p))
})
test('only narrow slabs overhead count, and they are few',()=>{
  assert.ok(slabs.length>20&&slabs.length<400,String(slabs.length))
  for(const b of slabs){assert.ok(b.base>2.5&&b.height<6.6);assert.ok(Math.min(b.width,b.depth)<=2.9)}
})
