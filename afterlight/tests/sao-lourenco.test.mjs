import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import zlib from 'node:zlib'
import {largoDeSaoLourenco,laurenceSolids as solids,laurenceWalls} from '../src/city/sao-lourenco.ts'
import {inSenado,laurenceYard} from '../src/city/old-landmarks.ts'
import {arcadeFloor,arcadeLevel} from '../src/world/arcade-floor.ts'

const city=JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const hit=(x,z,r=.35)=>solids.some(b=>{const c=Math.cos(b.yaw),s=Math.sin(b.yaw),dx=x-b.x,dz=z-b.z;return b.height>.3&&b.base<1.8&&Math.abs(dx*c-dz*s)<b.width/2+r&&Math.abs(dx*s+dz*c)<b.depth/2+r})
const within=(p,x,z)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,b]=p[i],[e,f]=p[j];if((b>z)!==(f>z)&&x<(e-a)*(z-b)/(f-b)+a)c=!c}return c}
const off=(x,z)=>{let m=Infinity;for(const r of city.roads)for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i],l=(b[0]-a[0])**2+(b[1]-a[1])**2||1,t=Math.max(0,Math.min(1,((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/l));m=Math.min(m,Math.hypot(x-a[0]-(b[0]-a[0])*t,z-a[1]-(b[1]-a[1])*t)-r.width/2)}return m}

test('St Lawrence’s has its own front, a cross above its roof and a tiled garden',()=>{
  const q=largoDeSaoLourenco();let top=0,n=0
  q.group.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position.array;assert.ok(p.every(Number.isFinite),o.name);n+=(o.geometry.index?.count??p.length/3)/3;for(let i=1;i<p.length;i+=3)top=Math.max(top,p[i])})
  assert.ok(top>17&&top<22,'top '+top);assert.ok(n<26000,'triangles '+n)
  assert.ok(inSenado(-1457,-714)&&!inSenado(-1457,-700)&&!inSenado(-1455,-745));assert.equal(arcadeFloor(-1457,-714),arcadeLevel);q.dispose();assert.equal(arcadeFloor(-1457,-714),undefined)
})
test('the garden walls leave a pavement outside, and nothing stands in a house',()=>{
  for(const p of laurenceYard)assert.ok(off(...p)>1.8,'too near the road '+p+' '+off(...p).toFixed(1))
  for(const s of solids)for(const h of city.buildings)assert.ok(!within(h.points,s.x,s.z),'in a house '+s.x+','+s.z)
})
test('one walks in by either gate and up to the church door, and not through the walls',()=>{
  const walk=(...w)=>{for(let i=1;i<w.length;i++){const [a,b]=w[i-1],[c,d]=w[i],n=Math.ceil(Math.hypot(c-a,d-b)*5);for(let k=0;k<=n;k++){const x=a+(c-a)*k/n,z=b+(d-b)*k/n;if(hit(x,z))return [x,z]}}}
  assert.equal(walk([-1458.6,-705],[-1457.9,-711],[-1456.1,-720.3]),undefined);assert.equal(walk([-1480.2,-721.8],[-1476,-722.6],[-1468,-718.5],[-1457.5,-716]),undefined)
  assert.ok(walk([-1445,-707],[-1446,-716]),'the wall holds')
  assert.ok(laurenceWalls.length>=8)
})
test('walkers are told of the walls and basins of a square laid out by hand, not of houses',async()=>{
  const {standingInSquares}=await import('../src/render/zone.ts'),told=standingInSquares([...solids,{x:-1455,z:-745,height:12},{x:-1457,z:-700,height:4}])
  for(const s of solids)if(s.height>.3)assert.ok(told.includes(s),'not told of '+s.x+','+s.z)
  assert.ok(!told.some(o=>o.height===4),'the street has its own list')
})
