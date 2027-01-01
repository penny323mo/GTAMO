import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import zlib from 'node:zlib'
import {camoesSolids as solids,pracaDeCamoes} from '../src/city/camoes.ts'
import {camoesRing,inSenado,landmarks} from '../src/city/old-landmarks.ts'
import {arcadeFloor,arcadeLevel} from '../src/world/arcade-floor.ts'
import {hillHeight,raiseHills,readHills} from '../src/world/hills.ts'

const city=JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const raw=zlib.gunzipSync(fs.readFileSync(new URL('../public/assets/hills.bin',import.meta.url)));raiseHills(readHills(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length)))
const off=(x,z)=>{let m=Infinity;for(const r of city.roads)for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i],l=(b[0]-a[0])**2+(b[1]-a[1])**2||1,t=Math.max(0,Math.min(1,((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/l));m=Math.min(m,Math.hypot(x-a[0]-(b[0]-a[0])*t,z-a[1]-(b[1]-a[1])*t)-r.width/2)}return m}
const hit=(x,z,r=.35)=>solids.some(b=>{const c=Math.cos(b.yaw),s=Math.sin(b.yaw),dx=x-b.x,dz=z-b.z;return Math.abs(dx*c-dz*s)<b.width/2+r&&Math.abs(dx*s+dz*c)<b.depth/2+r})
const top=(x,z,r)=>{let m=0;for(let a=x-r;a<=x+r;a+=8)for(let b=z-r;b<=z+r;b+=8)m=Math.max(m,hillHeight(a,b));return m}

test('Camões Square lies level under its trees and is cleared away again',()=>{
  const q=pracaDeCamoes();let n=0
  q.group.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position.array;assert.ok(p.every(Number.isFinite),o.name);n+=(o.geometry.index?.count??p.length/3)/3})
  assert.ok(n<30000,'triangles '+n);assert.equal(arcadeFloor(-817,-1560),arcadeLevel);assert.ok(inSenado(-817,-1560));q.dispose();assert.equal(arcadeFloor(-817,-1560),undefined)
  for(const p of camoesRing){assert.equal(hillHeight(...p),0,'hill over '+p);assert.ok(off(...p)>.7,'too near the road '+p+' '+off(...p).toFixed(1))}
  assert.ok(landmarks.has(543839830))
})
test('one walks from the bus road past the clock, through the gate and up the hill',()=>{
  for(let z=-1537;z>-1578;z-=.1)assert.ok(!hit(-816.2,z),'blocked at '+z.toFixed(1))
  assert.ok(hit(-826,-1573),'the fence holds')
  for(const s of solids.slice(0,-2))assert.ok(off(s.x,s.z)>.5,'in the road '+s.x+','+s.z)
})
test('three lower hills of the peninsula stand, and roof podiums do not count as hills',()=>{
  assert.ok(top(-784,-1680,60)>11,'Camões Garden');assert.ok(top(504,-1632,60)>12);assert.ok(top(712,-1272,80)>9)
  assert.equal(top(-640,-48,120),0,'no hill at the door of the Wynn');assert.ok(top(-2176,-208,60)>15,'Penha');assert.equal(top(968,-2064,40),0);assert.equal(top(256,-3024,40),0)
})
