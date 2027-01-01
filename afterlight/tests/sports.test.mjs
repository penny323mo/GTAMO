import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import zlib from 'node:zlib'
import {sportsGrounds} from '../src/city/sports-grounds.ts'
import {court,inPool,onSports,shapes} from '../src/world/sports.ts'
import {surface} from '../src/world/street.ts'

const city=JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const inside=(x,z,p)=>{let c=false;p.forEach((a,i)=>{const b=p[(i+1)%p.length];if(a[1]>z!==b[1]>z&&x<a[0]+(z-a[1])*(b[0]-a[0])/(b[1]-a[1]))c=!c});return c}

test('the courts of the map stand on open ground and not in houses or on roads',()=>{
  assert.ok(shapes.length>330);const kinds=new Set(shapes.map(q=>q.g[0]));for(const k of ['foot','basket','tennis','track','pool','play'])assert.ok(kinds.has(k),k)
  for(const q of shapes)if(court(q.g)){assert.ok(!city.buildings.some(b=>b.kind!=='roof'&&inside(q.x,q.z,b.points)),q.g.join());assert.ok(onSports(q.x,q.z))}
})
test('lines, nets and fences are sound, and a court can be entered from both sides',()=>{
  const all=sportsGrounds({x0:-1e4,x1:1e4,z0:-1e4,z1:1e4});assert.ok(all.count>250,'drawn '+all.count);let n=0
  all.root.traverse(o=>{if(!o.isMesh)return;assert.ok(o.geometry.attributes.position.array.every(Number.isFinite),o.name);n+=o.geometry.index.count/3});assert.ok(n<420000,'triangles '+n)
  const q=shapes.find(q=>q.g[0]==='basket'&&Math.abs(q.x+208.6)<.2),one=sportsGrounds({x0:q.x-1,x1:q.x+1,z0:q.z-1,z1:q.z+1})
  const hit=(x,z)=>one.obstacles.some(b=>{const c=Math.cos(b.yaw),s=Math.sin(b.yaw),dx=x-b.x,dz=z-b.z;return Math.abs(dx*c-dz*s)<b.width/2+.3&&Math.abs(dx*s+dz*c)<b.depth/2+.3})
  const [,,,l,w]=q.g;for(const k of [-1,1]){let open=0;for(let u=-l/2+.5;u<l/2;u+=.25){const v=k*w/2;if(!hit(q.x+u*q.c+v*q.s,q.z-u*q.s+v*q.c))open+=.25}assert.ok(open>1.2&&open<l,'gate '+open)}
})
test('a pool is water and its rim is not',()=>{
  const q=shapes.find(q=>q.g[0]==='pool'&&inPool(q.x,q.z)&&surface(city,new Map(),q.x,q.z,0).kind==='sea');assert.ok(q);assert.equal(surface(city,new Map(),q.x+q.r+3,q.z,0).kind!=='sea'||!inPool(q.x+q.r+3,q.z),true)
})
