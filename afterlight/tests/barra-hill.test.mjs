import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {barraHill,terraces} from '../src/city/barra-hill.ts'
import {barra,calcada,landmarks} from '../src/city/old-landmarks.ts'
const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const inside=(p,[x,z])=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,b]=p[i],[e,f]=p[j];if((b>z)!==(f>z)&&x<(e-a)*(z-b)/(f-b)+a)c=!c}return c}
const walk=p=>p.flatMap((a,i)=>{const b=p[(i+1)%p.length],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])));return Array.from({length:n},(_,k)=>[a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n])})
test('Barra hill stands clear of every house and street',()=>{
  const foot=terraces[0].points
  for(const b of city.buildings)if(b.points.some(p=>Math.abs(p[0]+2113)<80&&Math.abs(p[1]+480)<90)){
    assert.ok(!b.points.some(p=>inside(foot,p)),`house ${b.id} ${b.zh}`);assert.ok(!walk(foot).some(p=>inside(b.points,p)),`hill in ${b.id}`)
  }
  for(const r of [...city.roads,...city.paths])for(let i=1;i<r.points.length;i++)for(let k=0;k<=8;k++){const a=r.points[i-1],b=r.points[i];assert.ok(!inside(foot,[a[0]+(b[0]-a[0])*k/8,a[1]+(b[1]-a[1])*k/8]),`way ${r.id}`)}
})
test('each terrace is one climb above the last, so the top can be reached',()=>{
  let y=0;for(const t of terraces){assert.ok(t.height-y>1&&t.height-y<2.3);assert.ok(t.base<=y);y=t.height}
  const h=barraHill();assert.ok(h.group.children.length===4);let tri=0;h.group.traverse(o=>{if(o.isMesh)tri+=(o.geometry.index?.count??o.geometry.getAttribute('position').count)/3*(o.isInstancedMesh?o.count:1)});assert.ok(tri<60000,`${tri}`);h.dispose()
})
test('the square before the temple is paved in front of its gate only',()=>{
  for(const b of city.buildings)if(b.points.some(p=>inside(barra,p)))assert.fail(`paving in ${b.id}`)
  const {floor,drop}=calcada(barra,1,0,true),n=floor.geometry.getAttribute('normal');for(let i=0;i<n.count;i++)assert.ok(n.getY(i)>.99);drop()
  for(const id of [192187333,192187335,206824050,279952093])assert.ok(landmarks.has(id))
})
