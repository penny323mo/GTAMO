import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import zlib from 'node:zlib'
import {fungHalls,fungSolids,kunIam,kunSolids,linFung} from '../src/city/temples.ts'
import {fungAt,fungYard,inSenado,kunAt,kunYard,landmarks} from '../src/city/old-landmarks.ts'
import {raiseHalls} from '../src/world/raise-halls.ts'
import {hillHeight,inWood,raiseHills,readHills} from '../src/world/hills.ts'
import {arcadeFloor,arcadeLevel} from '../src/world/arcade-floor.ts'

const city=JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../public/macao.json.gz',import.meta.url))));raiseHalls(city)
raiseHills(readHills(new Uint8Array(zlib.gunzipSync(fs.readFileSync(new URL('../public/assets/hills.bin',import.meta.url)))).buffer))
const within=(p,x,z)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,b]=p[i],[e,f]=p[j];if((b>z)!==(f>z)&&x<(e-a)*(z-b)/(f-b)+a)c=!c}return c}
const off=(x,z)=>{let m=Infinity;for(const r of city.roads)for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i],l=(b[0]-a[0])**2+(b[1]-a[1])**2||1,t=Math.max(0,Math.min(1,((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/l));m=Math.min(m,Math.hypot(x-a[0]-t*(b[0]-a[0]),z-a[1]-t*(b[1]-a[1]))-(r.width??6)/2)}return m}
const hit=(solids,x,z,r=.35)=>solids.some(b=>{const c=Math.cos(b.yaw),s=Math.sin(b.yaw),dx=x-b.x,dz=z-b.z;return Math.abs(dx*c-dz*s)<b.width/2+r&&Math.abs(dx*s+dz*c)<b.depth/2+r})

test('both temples stand on level ground that is not wooded, within a budget, and go away again',()=>{
  for(const [lay,at,most] of [[linFung,fungAt,16000],[kunIam,kunAt,9000]]){
    for(const u of [-12,0,12])for(const v of [1,10,16]){const [x,z]=at(u,v);assert.ok(hillHeight(x,z)<.05,`a slope at ${u},${v}`);assert.ok(!inWood(x,z),`a wood at ${u},${v}`);assert.ok(inSenado(x,z))}
    const q=lay();let n=0;q.group.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position.array;assert.ok(p.every(Number.isFinite),o.name);n+=(o.geometry.index?.count??p.length/3)/3})
    assert.ok(n>2000&&n<most*2,'triangles '+n);assert.ok(Math.abs(arcadeFloor(...at(4,13))-arcadeLevel)<1e-9);q.dispose();assert.equal(arcadeFloor(...at(4,13)),undefined)
  }
})
test('one walks from the street to the doors of Lin Fung, and through the gatehouse of Kun Iam Tong',()=>{
  const houses=(x,z)=>city.buildings.some(b=>within(b.points,x,z))
  for(let v=22;v>.6;v-=.1){const u=v>13||v<5?0:2.4,p=fungAt(u,v);assert.ok(!hit(fungSolids,...p),'shut at '+v.toFixed(1));assert.ok(!houses(...p))}
  for(let v=31;v>.6;v-=.1){const u=v>14||v<5?0:2;const p=kunAt(u,v);assert.ok(!hit(kunSolids,...p),'shut at '+v.toFixed(1));assert.ok(!houses(...p),'a house at '+v.toFixed(1))}
  assert.ok(hit(kunSolids,...kunAt(4,22)),'the wing holds');assert.ok(hit(fungSolids,...fungAt(0,-4)),'the hall holds')
})
test('nothing of them stands in the carriageway or in a house',()=>{
  for(const p of [...fungYard,...kunYard])assert.ok(off(...p)>.5,'too near the road '+p+' '+off(...p).toFixed(1))
  for(const h of fungHalls)for(const u of [-1,1])for(const v of [0,-h.d]){const p=fungAt(h.u+u*h.w/2,h.v+v);assert.ok(off(...p)>1,'hall in the road '+p);assert.ok(!city.buildings.some(b=>within(b.points,...p)),'hall in a house '+p)}
  for(const s of [...fungSolids,...kunSolids]){assert.ok(off(s.x,s.z)>.1,'in the road');assert.ok(!city.buildings.some(b=>b.id!==895766783&&within(b.points,s.x,s.z)),'in a house '+s.x+','+s.z)}
})
test('the halls of Kun Iam Tong are low temples, not flats',()=>{
  for(const id of [1111251972,1111251971,1111251969,1111251970,1111251968,1323083729,1323083730]){assert.equal(landmarks.get(id)?.built,'shrine',id);assert.ok(city.buildings.find(b=>b.id===id).height<7)}
})
