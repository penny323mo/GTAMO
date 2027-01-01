import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {arcadeFloor} from '../src/world/arcade-floor.ts'
import {arena,babylonFront,boulevardSails,dutchRow,harbourFronts,romanArena,tier,venetianTower} from '../src/city/fishermans-wharf.ts'
import {inSenado,landmarks} from '../src/city/old-landmarks.ts'
import {raiseHalls} from '../src/world/raise-halls.ts'

const triangles=g=>{let n=0;g.traverse(m=>{if(m.geometry)n+=m.geometry.index.count/3});return n}
test('one climbs the arena row by row, and walks in on the level through the middle',()=>{
  const a=romanArena(),at=(r,t)=>arcadeFloor(arena.x+r*Math.sin(t),arena.z+r*Math.cos(t))
  assert.ok(!at(20,.44));let last=0
  for(let r=arena.r0-1.3;r<arena.rim-.6;r+=.2){const y=at(r,.44)??0;assert.ok(y>=last-.01&&y-last<=.56,r+' '+last+' '+y);last=y}
  assert.equal(last,tier(arena.rim));assert.ok(last>8)
  for(let z=arena.z+20;z<arena.z+49;z++){
    assert.ok(!(arcadeFloor(arena.x,z)>.2),'floor in the passage '+z)
    for(const b of a.solids)if((b.base??0)<2){const dx=arena.x-b.x,dz=z-b.z,c=Math.cos(b.yaw),s=Math.sin(b.yaw);assert.ok(Math.abs(dx*c-dz*s)>b.width/2+.3||Math.abs(dx*s+dz*c)>b.depth/2+.3,'blocked '+z)}
  }
  a.dispose();assert.ok(!at(30,.44))
})
test('the sails stand on masts that keep out of the houses',()=>{
  const all=boulevardSails(()=>true),none=boulevardSails(()=>false)
  assert.ok(all.solids.length>30);assert.equal(none.solids.length,0)
})
test('every house of the wharf has a front of its own, as tall as its solid walls',()=>{
  const c=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))));raiseHalls(c)
  const ids=c.buildings.filter(b=>/館|皇宮大樓|萊斯|勵庭海景/.test(b.zh??'')&&b.points[0][0]>370&&b.points[0][0]<580&&Math.abs(b.points[0][1])<262)
  assert.ok(ids.length>=14,String(ids.length))
  for(const b of ids){const l=landmarks.get(b.id);assert.ok(l,b.zh);const eave=l.front.storeys.reduce((n,s)=>n+s.h,0);assert.ok(Math.abs(eave-l.eave)<.11,b.zh+' '+eave);assert.ok(b.height>=eave&&b.height<eave+1.3,b.zh+' '+b.height)}
  assert.ok(inSenado(496,-300)&&!inSenado(503,-240)&&!inSenado(460,100))
})
test('the hand-made parts stay within their share of triangles',()=>{
  const n=Object.fromEntries([['arena',romanArena],['dutch',dutchRow],['babylon',babylonFront],['hotel',harbourFronts],['tower',venetianTower]].map(([k,f])=>{const a=f(),t=triangles(a.group);a.dispose?.();return [k,t]}));console.log(JSON.stringify(n))
  assert.ok(Object.values(n).reduce((a,b)=>a+b)<75000,JSON.stringify(n))
})
