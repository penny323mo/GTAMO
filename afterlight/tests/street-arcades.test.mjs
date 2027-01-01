import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {easeStreets} from '../src/world/ease.ts'
import {arcaded} from '../src/world/arcades.ts'
import {arcadeFloor,arcadeLevel} from '../src/world/arcade-floor.ts'
import {CityIndex,contains} from '../src/world/index.ts'
import {gradedRoads} from '../src/world/street.ts'
import {selectView} from '../src/world/district.ts'
import {createFootprintBlock} from '../src/city/footprint.ts'
const raw=()=>JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url)))),before=raw(),after=raw();easeStreets(after)
const name='亞美打利庇盧大馬路 (新馬路)'
function *along(city,take,every=6){for(const r of city.roads)if(take(r))for(let i=1;i<r.points.length;i++){const [a,b]=[r.points[i-1],r.points[i]],l=Math.hypot(b[0]-a[0],b[1]-a[1]),u=(b[0]-a[0])/l,v=(b[1]-a[1])/l
 for(let s=Math.min(2,l/2);s<l;s+=every)yield {r,x:a[0]+u*s,z:a[1]+v*s,u,v}}}
const view=(x,z)=>selectView(new CityIndex(after),gradedRoads(after.roads),{x,z,y:0,speed:0,driving:false,yaw:0,id:1}).district

test('old streets keep their kerbs out of the houses',()=>{
 const near=city=>city.buildings.filter(b=>(b.base??0)<2&&b.kind!=='roof'&&b.points.some(([x,z])=>x>-2300&&x<-850&&z>-2000&&z<-400)).map(b=>({p:b.points,x0:Math.min(...b.points.map(p=>p[0])),x1:Math.max(...b.points.map(p=>p[0])),z0:Math.min(...b.points.map(p=>p[1])),z1:Math.max(...b.points.map(p=>p[1]))}))
 const count=city=>{const houses=near(city);let bad=0,all=0;for(const {r,x,z,u,v} of along(city,r=>!r.bridge&&!r.tunnel&&!r.layer&&/residential|tertiary|secondary|primary/.test(r.kind)&&r.points.every(([x,z])=>x>-2200&&x<-950&&z>-1900&&z<-500)))for(const s of [-1,1]){
  all++;const o=s*(r.width/2+.3),X=x-v*o,Z=z+u*o;if(houses.some(h=>X>h.x0&&X<h.x1&&Z>h.z0&&Z<h.z1&&contains(X,Z,h.p)))bad++}return bad/all}
 const a=count(before),b=count(after);console.log('kerbs in houses',a,b);assert.ok(a>.09);assert.ok(b<.065)
})
test('San Ma Lo stands on pillars with an unbroken pavement behind them',()=>{
 const d=view(-1150,-1142),block=createFootprintBlock(d.buildings,d.roads,{x:-1150,z:-1142},undefined,true)
 let paved=0,all=0,blocked=0
 for(const {r,x,z,u,v} of along(after,r=>r.zh===name&&!r.oneway,3)){if(Math.hypot(x+1150,z+1142)>110)continue
  for(const s of [-1,1]){const o=s*(r.width/2+2.1),X=x-v*o,Z=z+u*o;all++;if(arcadeFloor(X,Z)===arcadeLevel)paved++;else continue
   if(block.colliders.some(c=>{if(c.base>1.8)return false;const dx=X-c.x,dz=Z-c.z,p=Math.cos(c.yaw),q=Math.sin(c.yaw);return Math.abs(dx*p-dz*q)<c.width/2+.3&&Math.abs(dx*q+dz*p)<c.depth/2+.3}))blocked++}}
 console.log('paved',paved,'of',all,'blocked',blocked)
 assert.ok(paved>all*.75);assert.ok(blocked<paved*.06)
 const beside=block.shops.filter(p=>[...along(after,r=>r.zh===name,4)].some(q=>Math.hypot(q.x-p.x,q.z-p.z)<11))
 console.log('shops',beside.length);assert.ok(beside.length>=45)
 block.dispose();assert.equal(arcadeFloor(-1150,-1136),undefined)
})
test('only streets really lined with arcades have them',()=>{
 const d=view(0,3),block=createFootprintBlock(d.buildings,d.roads,{x:0,z:3},undefined,true)
 assert.ok(!d.roads.some(r=>arcaded.has(r.zh)))
 let any=0;for(let x=-150;x<150;x+=3)for(let z=-30;z<30;z+=3)if(arcadeFloor(x,z)!==undefined)any++
 assert.equal(any,0);block.dispose()
})
