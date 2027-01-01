import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import zlib from 'node:zlib'
import {antonioCourt,antonioSolids as solids,antonioSteps,antonioTop,largoDeSantoAntonio} from '../src/city/santo-antonio.ts'
import {antonioAt as at,antonioYard,inSenado,landmarks} from '../src/city/old-landmarks.ts'
import {arcadeFloor,arcadeLevel} from '../src/world/arcade-floor.ts'

const city=JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const within=(p,x,z)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,b]=p[i],[e,f]=p[j];if((b>z)!==(f>z)&&x<(e-a)*(z-b)/(f-b)+a)c=!c}return c}
const off=(x,z)=>{let m=Infinity;for(const r of city.roads)for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i],l=(b[0]-a[0])**2+(b[1]-a[1])**2||1,t=Math.max(0,Math.min(1,((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/l));m=Math.min(m,Math.hypot(x-a[0]-(b[0]-a[0])*t,z-a[1]-(b[1]-a[1])*t)-r.width/2)}return m}
const hit=(x,z,y,r=.35)=>solids.some(b=>{const c=Math.cos(b.yaw),s=Math.sin(b.yaw),dx=x-b.x,dz=z-b.z;return b.base+b.height>y+.3&&b.base<y+1.7&&Math.abs(dx*c-dz*s)<b.width/2+r&&Math.abs(dx*s+dz*c)<b.depth/2+r})

test('St Anthony’s is drawn with its tower, within a budget, and goes away again',()=>{
  assert.ok(landmarks.has(319660137))
  const q=largoDeSantoAntonio();let top=0,n=0
  q.group.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position.array;assert.ok(p.every(Number.isFinite),o.name);n+=(o.geometry.index?.count??p.length/3)/3;for(let i=1;i<p.length;i+=3)top=Math.max(top,p[i])})
  assert.ok(top>20&&top<24,'top '+top);assert.ok(n<26000,'triangles '+n)
  const door=at(-3.57,1.5);assert.ok(Math.abs(arcadeFloor(...door)-antonioTop)<1e-9);assert.ok(inSenado(...door));q.dispose();assert.equal(arcadeFloor(...door),undefined)
})
test('steps lead from the street through the gate to the door, none higher than a stride',()=>{
  const q=largoDeSantoAntonio();let last=arcadeLevel,climbed=0
  for(let v=15.3;v>.8;v-=.05){const [x,z]=at(-2.4,v),y=arcadeFloor(x,z);assert.ok(y!==undefined,'a hole at '+v.toFixed(2));assert.ok(y-last<.17&&y>=last-1e-9,`a jump of ${(y-last).toFixed(2)} at ${v.toFixed(2)}`);if(y>last+1e-9)climbed++;assert.ok(!hit(x,z,y),'blocked at '+v.toFixed(2));last=y}
  assert.equal(climbed,antonioSteps.length+1);assert.ok(Math.abs(last-antonioTop)<1e-9);q.dispose()
  assert.ok(hit(...at(-8,12),arcadeLevel),'the wall holds')
})
test('nothing of it stands in the carriageway or in a house',()=>{
  for(const p of antonioYard)assert.ok(off(...p)>1,'too near the road '+p+' '+off(...p).toFixed(1))
  for(const s of solids){assert.ok(off(s.x,s.z)>.1,'in the road '+s.x+','+s.z+' '+off(s.x,s.z).toFixed(2));for(const h of city.buildings)assert.ok(!within(h.points,s.x,s.z),'in a house '+s.x+','+s.z)}
  for(const p of [...antonioCourt.slice(1,-1),...antonioYard])for(const h of city.buildings)if(h.id!==319660137)assert.ok(!within(h.points,...p),'over a house '+p)
})
