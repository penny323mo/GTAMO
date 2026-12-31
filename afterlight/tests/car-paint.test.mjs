import test from 'node:test'
import assert from 'node:assert/strict'
import {Texture} from 'three'
import {mirror} from '../src/render/reflections.ts'
import {createParked} from '../src/roma/parked.ts'
import {Loft} from '../src/roma/parked-geometry.ts'
import {fourWheeler} from '../src/roma/parked-cars.ts'
const at=[{kind:'car',x:0,z:0,yaw:0,seed:3},{kind:'van',x:6,z:0,yaw:0,seed:4}]
const skins=p=>{const s=new Set();p.traverse(m=>{if(m.isMesh&&/coat|glass/.test(m.name))s.add(m.material)});return [...s]}
test('paint and glass hold the street picture themselves, dim at night, and stay plain without it',()=>{
 mirror.map=new Texture()
 try{
  const p=createParked(at),m=skins(p);assert.equal(m.length,2);for(const s of m)assert.equal(s.envMap,mirror.map)
  p.update({x:0,y:2,z:5},0,0);const day=m.map(s=>s.envMapIntensity);p.update({x:0,y:2,z:5},1,0);m.forEach((s,i)=>assert.ok(s.envMapIntensity<day[i]*.4));p.dispose()
 }finally{mirror.map=undefined}
 const q=createParked(at);for(const s of skins(q))assert.equal(s.envMap,null);q.dispose()
})
test('door gaps take the colour of the paint, a shade darker, instead of black',()=>{
 const g=new Loft(2);fourWheeler(g,false,0);const c=g.finish().coat.attributes.color;let gap=0;for(let i=0;i<c.count;i++)if(Math.abs(c.getX(i)-.42)<.005)gap++
 assert.ok(gap>150,'gap vertices in the paint '+gap)
})
