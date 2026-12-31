import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {easeStreets} from '../src/world/ease.ts'
import {easedNodes} from '../src/world/eased-nodes.ts'
import {kerbRows} from '../src/roma/kerbside-data.ts'
const raw=()=>JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url)))),before=raw(),after=raw();easeStreets(after)
const inside=(x,z,r)=>{let k=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [a,b]=r[i],[d,e]=r[j];if((b>z)!==(e>z)&&x<(d-a)*(z-b)/(e-b)+a)k=!k}return k}
/** Metres of the edge of a street that lie within a building. */
const buried=(city,id)=>{let n=0;for(const r of city.roads)if(r.id===id)for(let i=1;i<r.points.length;i++){const [a,b]=[r.points[i-1],r.points[i]],l=Math.hypot(b[0]-a[0],b[1]-a[1]),u=(b[0]-a[0])/l,v=(b[1]-a[1])/l
 for(let s=.5;s<l;s++)for(const w of [-r.width/2,r.width/2]){const x=a[0]+u*s-v*w,z=a[1]+v*s+u*w;if(city.buildings.some(q=>Math.hypot(q.points[0][0]-x,q.points[0][1]-z)<140&&inside(x,z,q.points)))n++}}return n}
test('streets that ran into the houses beside them now clear them',()=>{
 for(const id of [178464323,347579977,176179499,722648825]){const a=buried(before,id),b=buried(after,id);assert.ok(a>15,id+' '+a);assert.ok(b<=a*.2,id+': '+a+' -> '+b)}
})
test('no node moves far, junctions stay joined, and crossings and lights go along',()=>{
 for(const [,x,z] of easedNodes)assert.ok(Math.hypot(x,z)<=3.21)
 const at=new Map();for(const r of [...after.roads,...after.paths])r.nodes.forEach((n,i)=>{const p=r.points[i],q=at.get(n);if(q)assert.ok(Math.hypot(p[0]-q[0],p[1]-q[1])<.02,'node '+n+' torn');else at.set(n,p)})
 for(const m of [...after.crossings,...after.lights]){const p=at.get(m.id);if(p&&easedNodes.some(([n])=>n===m.id))assert.ok(Math.hypot(p[0]-m.p[0],p[1]-m.p[1])<.02)}
})
test('marked bays stay on their own street and beside its kerb',()=>{
 for(const [way,seed,,x,z] of kerbRows){let best=99,w=0;for(const r of after.roads)if(r.id===way)for(let i=1;i<r.points.length;i++){const [a,b]=[r.points[i-1],r.points[i]],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz))),d=Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);if(d<best){best=d;w=r.width}}
  assert.ok(best>w/2-1.6&&best<w/2+.2,way+' '+seed+' '+best.toFixed(2)+' of '+w/2)}
})
