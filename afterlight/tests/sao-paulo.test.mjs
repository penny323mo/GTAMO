import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import zlib from 'node:zlib'
import {largoDeSaoPaulo,paulSolids as solids,paulSteps,paulTop} from '../src/city/sao-paulo.ts'
import {inSenado,landmarks,paulAt as at,paulYard} from '../src/city/old-landmarks.ts'
import {arcadeFloor,arcadeLevel} from '../src/world/arcade-floor.ts'
import {raiseHalls} from '../src/world/raise-halls.ts'

const city=JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../public/macao.json.gz',import.meta.url))));raiseHalls(city)
const off=(x,z)=>{let m=Infinity;for(const r of city.roads)for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i],l=(b[0]-a[0])**2+(b[1]-a[1])**2||1,t=Math.max(0,Math.min(1,((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/l));m=Math.min(m,Math.hypot(x-a[0]-(b[0]-a[0])*t,z-a[1]-(b[1]-a[1])*t)-r.width/2)}return m}
const hit=(u,v,y,r=.35)=>{const [x,z]=at(u,v);return solids.some(b=>{const c=Math.cos(b.yaw),s=Math.sin(b.yaw),dx=x-b.x,dz=z-b.z;return b.height>y+.2&&(b.base??0)<y+1.7&&Math.abs(dx*c-dz*s)<b.width/2+r&&Math.abs(dx*s+dz*c)<b.depth/2+r})}

test('one climbs from the square to the front, walks through a door and down behind',()=>{
  const q=largoDeSaoPaulo();let n=0,y=arcadeLevel
  q.group.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position.array;assert.ok(p.every(Number.isFinite),o.name);n+=(o.geometry.index?.count??p.length/3)/3})
  assert.ok(n<70000,'triangles '+n)
  const go=(u,v)=>{const f=arcadeFloor(...at(u,v));assert.ok(f!==undefined,`no floor at ${u},${v}`);assert.ok(Math.abs(f-y)<.16,`a jump from ${y} to ${f} at ${v.toFixed(1)}`);y=f;assert.ok(!hit(u,v,y),`blocked at ${u},${v.toFixed(1)}`)}
  for(let v=80;v>-12;v-=.1)go(0,v)
  assert.equal(y,paulTop);for(let u=0;u>-8;u-=.1)go(u,-12);for(let v=-12;v>-35.5;v-=.1)go(-8,v);assert.ok(y<.45,'down again '+y)
  assert.ok(hit(3.5,-1,paulTop)&&hit(-9.5,-1,paulTop),'the piers stand');assert.ok(!hit(6.9,-1,paulTop)&&!hit(-6.9,-1,paulTop),'the side doors are open')
  q.dispose();assert.equal(arcadeFloor(...at(0,10)),undefined)
})
test('steps, square and walls keep off the road and the houses',()=>{
  assert.equal(paulSteps.length,47);assert.ok(inSenado(...at(0,10)));assert.ok(landmarks.has(192183185)&&landmarks.has(205784451))
  for(const p of paulYard)assert.ok(off(...p)>.5,'road at '+p+' '+off(...p).toFixed(1))
  for(const s of solids)assert.ok(off(s.x,s.z)>.5,'wall in the road '+s.x+','+s.z)
  const own=new Set([192183185]);for(const b of city.buildings)if(!own.has(b.id))for(const s of solids)assert.ok(Math.hypot(b.points[0][0]-s.x,b.points[0][1]-s.z)>.5)
})
