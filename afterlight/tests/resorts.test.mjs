import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Resorts,fitted,resorts} from '../src/city/resorts.ts'
import {freestanding,resortGround,resortLots,tower} from '../src/world/resort-lots.ts'

const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const lots=city.buildings.filter(b=>resortLots.has(b.id)||b.id===tower)
test('every resort of Cotai has its blocks on the map and nobody draws one twice',()=>{
  const all=resorts.flatMap(r=>[...r.rings]);assert.equal(new Set(all).size,all.length)
  assert.deepEqual([...all].sort(),[...resortLots.keys(),tower].sort())
  for(const id of all)assert.ok(lots.some(b=>b.id===id),'no outline '+id)
  for(const r of resorts)for(const id of r.rings)if(id!==tower)assert.equal(resortLots.get(id),r.height,r.name)
})
test('the resorts go up piece by piece and in reasonable numbers',()=>{
  const g=new Resorts(lots);assert.equal(g.children.length,0)
  for(let i=0;i<4000&&g.ready<resorts.length;i++)for(const r of resorts)g.update(r.at[0]+r.reach+900,r.at[1],0)
  assert.equal(g.ready,resorts.length)
  let all=0;for(const c of g.children){if(!resorts.some(r=>r.name===c.name))continue;let n=0,top=0;c.traverse(o=>{if(o.isMesh){n+=o.geometry.index.count/3;o.geometry.computeBoundingBox();top=Math.max(top,o.geometry.boundingBox.max.y)}});all+=n
    for(const o of c.children)if(o.isMesh)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite),c.name)
    assert.ok(top>60,c.name+' is only '+top);assert.ok(n<12000,c.name+' has '+n)
    if(process.env.SHOW)console.log(c.name,n,Math.round(top))}
  assert.ok(all<60000,'all '+all)
})
test('one walks under the tower of the Parisian but not through the towers before the doors',()=>{
  const b=structuredClone(lots);const d={buildings:b,parks:[]};resortGround(d);assert.ok(d.parks.length>50)
  assert.equal(b.find(x=>x.id===tower).base,28)
  for(const x of b)if(x.id!==tower)assert.equal(x.height,resortLots.get(x.id))
  assert.equal(freestanding.length,6)
  for(const [x,z,r] of freestanding.slice(2)){const p=b.find(q=>q.id===tower).points;assert.ok(p.some(q=>Math.hypot(q[0]-x,q[1]-z)<r+9),'no foot at '+x+','+z)}
})

test('bends made of short lengths of wall keep their windows',()=>{
  const bays=(f,len)=>Math.floor((len-2*(f.end??.55))/f.pitch+.25)
  for(const r of resorts){let short=0
    for(const len of [2.2,3.5,5,7,8.4,20]){const f=fitted(r.front,len);assert.ok(bays(f,len)>=1,r.name+' blank at '+len);for(const q of f.storeys)if(q.open)assert.ok(q.open.w<f.pitch,r.name);short++}
    assert.equal(fitted(r.front,40),r.front)}
})
test('hotel walls start at different places on the window sheet and carry piers that stand out',async()=>{
  const {Works}=await import('../src/city/resorts.ts'),box=(x,z,l,d)=>[[x,z],[x,z+d],[x+l,z+d],[x+l,z]],starts=new Set()
  for(let k=0;k<8;k++){const w=new Works();w.walls(w.hotel,box(k*31,k*17,60,24),0,80,0xffffff);const uv=w.hotel.mesh?.({},'t',true).geometry.getAttribute('uv');for(let i=0;i<uv.count;i+=4)starts.add(uv.getX(i)%1+','+uv.getY(i)%1)}
  assert.ok(starts.size>8,starts.size+' starts')
  const low=new Works(),high=new Works();low.tower(box(0,0,60,24),0,30,0xffffff);high.tower(box(0,0,60,24),0,90,0xffffff)
  assert.ok(high.solid.index.length>low.solid.index.length+200,'piers on the tall one only')
})
