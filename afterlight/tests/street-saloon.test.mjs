import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parkedSedan,plateMounts,readSaloon,readSedan} from '../src/actors/sedan.ts'
import {createVehicle} from '../src/actors/vehicle.ts'
const load=name=>{const b=readFileSync(new URL('../public/assets/'+name+'.bin',import.meta.url));return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}
readSedan(load('sedan'))
const arrow=plateMounts('saloon'),pack=readSaloon(load('saloon'))
const heights=(g,lo,hi)=>{const p=g.getAttribute('position');let t=0;for(let i=0;i<p.count;i++)if(p.getZ(i)>lo&&p.getZ(i)<hi)t=Math.max(t,p.getY(i));return t}
test('the everyday saloon has a bonnet, a cabin and a boot, and is not the arrow-shaped car',()=>{
  const g=parkedSedan(2,'saloon').coat,nose=heights(g,1.4,2),roof=heights(g,-.4,.2),boot=heights(g,-2.1,-1.65)
  assert.ok(roof>1.42&&roof<1.5,'roof '+roof);assert.ok(nose<1.08,'bonnet '+nose);assert.ok(boot>.95&&boot<1.09,'boot '+boot)
  assert.notDeepEqual(plateMounts('saloon'),arrow);assert.deepEqual(plateMounts('electric'),arrow);assert.deepEqual(plateMounts('taxi'),plateMounts('saloon'))
})
test('its faces look outward and each tier is lighter',()=>{
  const sizes=pack.map(l=>l.reduce((n,s)=>n+s.index.length/3*(s.part==='wheel'?4:1),0));assert.ok(sizes[0]<16000&&sizes[1]<7000&&sizes[2]<2600,sizes.join())
  for(const level of pack)for(const s of level){let bad=0;for(let i=0;i<s.index.length;i+=3){const [a,b,c]=[0,1,2].map(k=>s.index[i+k]*3),u=[0,1,2].map(k=>s.p[b+k]-s.p[a+k]),v=[0,1,2].map(k=>s.p[c+k]-s.p[a+k])
    const f=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...f);if(l>1e-5&&[0,1,2].reduce((t,k)=>t+f[k]*(s.n[a+k]+s.n[b+k]+s.n[c+k]),0)<-.2*l)bad++}
    assert.ok(bad<=s.index.length/3*.01,`${s.part}:${s.kind} ${bad} of ${s.index.length/3}`)}
})
test('a taxi is that saloon with its lamp resting on the roof',()=>{
  const car=createVehicle('car',0x15181c,'taxi'),b=car.root.getObjectByName('body').geometry,roof=heights(b,-.4,-.3)
  assert.ok(roof>1.47&&roof<1.52,'lamp foot '+roof);car.dispose()
})
