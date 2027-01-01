import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Venues,masts,rails,standSteps,venueSolids} from '../src/city/venues.ts'
import {resorts} from '../src/city/resorts.ts'
import {sandInner,sandOuter,stand,standAt,standBody} from '../src/world/racecourse.ts'
import {behind,terraces} from '../src/world/stadium.ts'
import {handBuilt,resortGround,venueLots} from '../src/world/resort-lots.ts'
import {raiseHalls} from '../src/world/raise-halls.ts'
import {onSports,within} from '../src/world/sports.ts'
import {arcadeFloor} from '../src/world/arcade-floor.ts'

const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const inSand=(x,z)=>within(x,z,sandOuter)&&!within(x,z,sandInner)
test('the racecourse is drawn once, in its own place and height, near and far',()=>{
  for(const id of venueLots.keys()){assert.ok(city.buildings.some(b=>b.id===id),'not on the map '+id);assert.ok(handBuilt.has(id));assert.ok(!resorts.some(r=>r.rings.includes(id)))}
  const d={roads:[],parks:[],buildings:structuredClone(city.buildings.filter(b=>venueLots.has(b.id)))};raiseHalls(d);resortGround(d)
  for(const b of d.buildings)assert.equal(b.height,venueLots.get(b.id))
  assert.deepEqual(d.buildings.find(b=>b.id===192096021).points,standBody.map(p=>[...p]))
})
test('the course goes up piece by piece and stays within its budget',()=>{
  const g=new Venues();for(let i=0;i<4000&&!g.ready;i++)g.update(-1700,3300);assert.ok(g.ready)
  let all=0;g.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position.array;assert.ok(p.every(Number.isFinite),o.name);all+=o.geometry.index.count/3})
  assert.ok(all>40000&&all<150000,'triangles '+all)
  // Somebody walks up through the seats, a low step at a time.
  let last=0;for(let v=.6;v>-11.9;v-=.05){const [x,z]=standAt(3.5,v),y=arcadeFloor(x,z)??0;assert.ok(y>=last-.001&&y-last<=.2001,`step of ${y-last} at ${v}`);last=y}
  assert.ok(Math.abs(last-stand.rows*stand.rise)<.01)
  for(const t of terraces){const i=t.line.length>>1;let was=0;for(let d=-.5;d<t.rows*.8+1;d+=.05){const y=arcadeFloor(...behind(t,i,d))??0;assert.ok(y>=was-.001&&y-was<=.2001,`step of ${y-was} at ${d}`);was=y}assert.ok(Math.abs(was-t.rows*.4)<.01)}
  g.dispose();assert.equal(arcadeFloor(...standAt(3.5,-6)),undefined)
})
test('rails line the sand without standing on it, and open for who wants to cross',()=>{
  let on=0,n=0;for(const r of rails.slice(0,4))for(const [x,z] of r.posts){n++;for(const [a,b] of [[1.5,0],[-1.5,0],[0,1.5],[0,-1.5]])if(inSand(x+a,z+b)){on++;break}}
  assert.ok(on/n>.9,on+' of '+n);assert.ok(rails.length>=8);assert.ok(masts.length>=10)
  for(const m of masts)assert.ok(!inSand(m.x,m.z))
  // From the seats to the field through the gate.
  for(let v=36;v<126;v+=.5){const [x,z]=standAt(34,v);for(const s of venueSolids){const c=Math.cos(s.yaw),e=Math.sin(s.yaw),dx=x-s.x,dz=z-s.z;assert.ok(Math.abs(dx*c-dz*e)>s.width/2+.4||Math.abs(dx*e+dz*c)>s.depth/2+.4,'shut at '+v)}}
  let sand=0;for(let v=36;v<126;v+=.5)if(onSports(...standAt(34,v)))sand++;assert.ok(sand>20,'no sand on the way')
})
