import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import zlib from 'node:zlib'
import {fortSolids as solids,fortSteps,fortTop,fortWay,monteFort} from '../src/city/monte-fort.ts'
import {inSenado,monteRing} from '../src/city/old-landmarks.ts'
import {arcadeFloor,arcadeLevel} from '../src/world/arcade-floor.ts'
import {surface} from '../src/world/street.ts'
import {raiseHalls} from '../src/world/raise-halls.ts'

const city=JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../public/macao.json.gz',import.meta.url))));raiseHalls(city)
const off=(x,z)=>{let m=Infinity;for(const r of city.roads)for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i],l=(b[0]-a[0])**2+(b[1]-a[1])**2||1,t=Math.max(0,Math.min(1,((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/l));m=Math.min(m,Math.hypot(x-a[0]-(b[0]-a[0])*t,z-a[1]-(b[1]-a[1])*t)-r.width/2)}return m}
const hit=(x,z,y,r=.35)=>solids.some(b=>{const c=Math.cos(b.yaw),s=Math.sin(b.yaw),dx=x-b.x,dz=z-b.z;return b.height>y+.2&&(b.base??0)<y+1.7&&Math.abs(dx*c-dz*s)<b.width/2+r&&Math.abs(dx*s+dz*c)<b.depth/2+r})

test('the steps lead through the western wall on to the lawn of the fort',()=>{
  const q=monteFort();let n=0,y=arcadeLevel;q.group.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position.array;assert.ok(p.every(Number.isFinite),o.name);n+=(o.geometry.index?.count??p.length/3)/3})
  assert.ok(n<100000,'triangles '+n)
  for(let x=-728;x<-688;x+=.1){const f=arcadeFloor(x,fortWay)??arcadeLevel;assert.ok(Math.abs(f-y)<.16,`from ${y} to ${f} at ${x.toFixed(1)}`);y=f;assert.ok(!hit(x,fortWay,y),'blocked at '+x.toFixed(1))}
  assert.equal(y,fortTop);assert.ok(hit(-699.2,-1205,fortTop),'the rim keeps one on top');assert.ok(inSenado(-710,fortWay))
  const pond=()=>surface({...city,parks:city.parks},new Map(),-684,-1191.4,fortTop).kind;assert.equal(pond(),'land','nobody swims on top of the fort')
  q.dispose();assert.equal(arcadeFloor(-690,fortWay),undefined);assert.equal(pond(),'sea')
})
test('fort and museum stand as high as they look, clear of the roads',()=>{
  const of=id=>city.buildings.find(b=>b.id===id);assert.equal(of(46510080).height,9);assert.ok(of(319660138).base>9&&of(319660138).height<15)
  for(const p of monteRing)assert.ok(off(...p)>1);for(const s of solids)assert.ok(off(s.x,s.z)>.8,s.x+','+s.z);assert.equal(fortSteps.length,59)
})
