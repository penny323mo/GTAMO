import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Vector3} from 'three'
import {busStands} from '../src/world/network.ts'
import {Frontages,readFrontages,phoneReach} from '../src/roma/frontages.ts'

const plain=u=>{const b=gunzipSync(readFileSync(new URL(u,import.meta.url)));return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}
const pack=readFrontages(plain('../public/assets/frontages.bin'))
const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))

test('packed frontages stand on the street and replace only mapped plots',()=>{
  const known=new Map(city.buildings.map(b=>[b.id,b]))
  assert.ok(pack.ids.length>=39)
  for(const id of pack.ids)assert.ok(known.has(id),String(id))
  const fronts=new Frontages(city.buildings,pack)
  assert.deepEqual([...fronts.claimed].sort(),[...pack.ids].sort())
  for(const mesh of fronts.children){
    const p=mesh.geometry.attributes.position.array
    for(let i=1;i<p.length;i+=4)assert.ok(p[i]>=-31&&p[i]<21000,mesh.name)
  }
  // The Judiciary Police sign band must be low enough to read, with doors at the pavement.
  const near=fronts.children.filter(m=>Math.abs(m.position.x)<130&&m.position.z<-240).map(m=>{
    const p=m.geometry.attributes.position.array;let low=1e9;for(let i=1;i<p.length;i+=4)low=Math.min(low,p[i]);return low})
  assert.ok(Math.min(...near)<=20)
  fronts.dispose()
})
test('every collision box is a small thing outside the carriageway',()=>{
  const roads=city.roads.filter(r=>!r.tunnel&&!busStands.has(r.id))
  for(const [x0,z0,x1,z1] of pack.solids){
    assert.ok(x1>x0&&z1>z0&&x1-x0<61&&z1-z0<61)
    const x=(x0+x1)/2,z=(z0+z1)/2
    for(const r of roads)for(let i=1;i<r.points.length;i++){
      const [a,b]=r.points[i-1],[c,d]=r.points[i],l=(c-a)**2+(d-b)**2;if(!l)continue
      const t=Math.max(0,Math.min(1,((x-a)*(c-a)+(z-b)*(d-b))/l))
      assert.ok(Math.hypot(x-a-t*(c-a),z-b-t*(d-b))>r.width/2-.01,`${r.id} ${x},${z}`)
    }
  }
})
test('fine parts are dropped at a distance and the plots survive a missing file',()=>{
  const fronts=new Frontages(city.buildings,pack,phoneReach)
  const shown=(x,z)=>{fronts.update(new Vector3(x,2,z),0,0);return fronts.children.filter(m=>m.visible).reduce((n,m)=>n+m.geometry.index.count/3,0)}
  assert.ok(shown(-440,60)<shown(-10,-290))
  assert.ok(shown(3000,3000)===0)
  fronts.dispose()
  const none=new Frontages(city.buildings,undefined)
  assert.equal(none.claimed.length,0);assert.equal(none.children.length,0)
})
