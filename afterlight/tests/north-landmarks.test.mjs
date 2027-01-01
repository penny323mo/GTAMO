import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import zlib from 'node:zlib'
import {borderGate,gateSolids,hallEave} from '../src/city/border-gate.ts'
import {gateAt,inSenado} from '../src/city/old-landmarks.ts'
import {marketRing,redMarket} from '../src/city/red-market.ts'
import {raiseHalls} from '../src/world/raise-halls.ts'

const city=JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../public/macao.json.gz',import.meta.url))));raiseHalls(city)
const of=id=>city.buildings.find(b=>b.id===id)
const off=(x,z)=>{let m=Infinity;for(const r of city.roads){if(r.layer<0||r.tunnel)continue;for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i],l=(b[0]-a[0])**2+(b[1]-a[1])**2||1,t=Math.max(0,Math.min(1,((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/l));m=Math.min(m,Math.hypot(x-a[0]-(b[0]-a[0])*t,z-a[1]-(b[1]-a[1])*t)-r.width/2)}}return m}
const sound=(q,most)=>{let n=0,hi=0;q.group.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position.array;assert.ok(p.every(Number.isFinite),o.name);for(let i=1;i<p.length;i+=3)hi=Math.max(hi,p[i]);n+=(o.geometry.index?.count??p.length/3)/3});assert.ok(n<most,'triangles '+n);q.dispose();return hi}

test('one walks through the old gate at the border, and its piers stand firm',()=>{
  const c=Math.cos(gateAt.turn),s=Math.sin(gateAt.turn),hit=(x,z)=>gateSolids.some(b=>{const C=Math.cos(b.yaw),S=Math.sin(b.yaw),dx=x-b.x,dz=z-b.z;return Math.abs(dx*C-dz*S)<b.width/2+.35&&Math.abs(dx*S+dz*C)<b.depth/2+.35})
  for(let v=-9;v<9;v+=.2)assert.ok(!hit(gateAt.x+v*s,gateAt.z+v*c),'blocked at '+v.toFixed(1))
  assert.ok(hit(gateAt.x+3.5*c,gateAt.z-3.5*s));assert.ok(hit(gateAt.x-3.5*c,gateAt.z+3.5*s))
  for(const b of gateSolids){assert.ok(off(b.x,b.z)>1.5,b.x+','+b.z);assert.ok(inSenado(b.x,b.z))}
  const core=of(173864406).points;for(const [x,z] of core)assert.ok(hit(x,z),'the mapped block is inside a pier')
  const hi=sound(borderGate(),20000);assert.ok(hi>15&&hi<21,'roofs reach '+hi);assert.equal(of(138665744).height,hallEave)
})
test('the Red Market keeps to its plot, porches and all',()=>{
  const ring=of(306158878).points;assert.equal(ring.length,8)
  for(const p of ring)assert.ok(marketRing.some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<.02))
  for(const p of ring)assert.ok(off(...p)>.9,p.join());const hi=sound(redMarket(),16000);assert.ok(hi>18&&hi<21,'clock tower '+hi)
})
