import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {easeStreets} from '../src/world/ease.ts'
import {arcadeFloor,arcadeLevel} from '../src/world/arcade-floor.ts'
import {CityIndex} from '../src/world/index.ts'
import {gradedRoads} from '../src/world/street.ts'
import {selectView} from '../src/world/district.ts'
import {createFootprintBlock} from '../src/city/footprint.ts'
import {carmo,landmarks} from '../src/city/old-landmarks.ts'
import {fronting} from '../src/world/fronting.ts'
const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))));easeStreets(city)
const index=new CityIndex(city),roads=gradedRoads(city.roads),at=(x,z)=>selectView(index,roads,{x,z,y:0,speed:0,driving:false,yaw:0,id:1}).district
const shops=(d,ways)=>{const b=createFootprintBlock(d.buildings,ways,{x:-1062,z:3846},undefined,true),n=b.shops.filter(s=>Math.hypot(s.x+1062,s.z-3840)<62&&Math.abs(s.x+1062)<16).length;b.dispose();return n}

test('Rua do Cunha has shops on both sides although no car drives there',()=>{
  const d=at(-1062,3846);assert.ok(fronting(d).some(r=>r.zh==='官也街'))
  const before=shops(d,d.roads),now=shops(d,fronting(d));console.log('shops',before,now);assert.ok(now>=12&&now>before+6)
})
test('the houses of the Taipa shore and the church stand as themselves',()=>{
  const d=at(-820,3910),b=createFootprintBlock(d.buildings,fronting(d),{x:-820,z:3910},undefined,true)
  for(const id of [206105227,206105277,206105332,206105251,206105299,331666100,653294898])assert.ok(landmarks.has(id)&&d.buildings.some(q=>q.id===id),String(id))
  const walls=b.getObjectByName('Old public buildings · walls'),p=walls.geometry.attributes.position;let top=0
  const near=[[-706,3899],[-737,3901],[-770,3906],[-798,3910],[-825,3917]].map(()=>0)
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);assert.ok(Number.isFinite(x+y+z));top=Math.max(top,y);[[-706,3899],[-737,3901],[-770,3906],[-798,3910],[-825,3917]].forEach(([a,c],k)=>{if(Math.hypot(x-a,z-c)<11)near[k]=Math.max(near[k],y)})}
  assert.ok(top>18&&top<26,'the belfry '+top);for(const h of near)assert.ok(h>7&&h<13,'a low house '+h)
  assert.equal(arcadeFloor(...carmo.ring[2].map((v,i)=>v+(i?6:-5))),arcadeLevel);b.dispose();assert.equal(arcadeFloor(-866,3920),undefined)
})
