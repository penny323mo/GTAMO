import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Vector3,Box3,Raycaster} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
import {Horizon} from '../src/render/horizon.ts'
import {createBocMacau} from '../src/roma/boc-macau.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const {scenery}=napePreload(new CityIndex(city),gradedRoads(city.roads))
const ids=[356056416,699456294],ways=ids.map(id=>scenery.buildings.find(b=>b.id===id))
const a=Math.atan2(-6.12,13.75),c=Math.cos(a),s=Math.sin(a)
const loc=(u,y,v)=>new Vector3(-891.505+c*u-s*v,y,-415.07+s*u+c*v)
const at=(g,d,night=.8,wet=0)=>{
  const list=[]
  g.update(loc(0,1.62,d),night,wet)
  g.updateMatrixWorld(true)
  g.traverseVisible(o=>{if(o.isMesh)list.push(o)})
  return list
}
function hit(m,p,q){
  return new Raycaster(p,q.clone().sub(p).normalize(),0,p.distanceTo(q)).intersectObjects(m,false)[0]
}
function model(t){
  const g=createBocMacau(scenery)
  t.after(()=>g.dispose())
  return g
}

test('the bank replaces the two nested map solids together and keeps the adjoining block',t=>{
  const before=JSON.stringify(ways),g=model(t)
  assert.deepEqual([...g.claimed].sort(),ids)
  const h=new Horizon({buildings:scenery.buildings.filter(b=>[...ids,377732394,192182404].includes(b.id)),roads:[]},undefined,g.claimed)
  t.after(()=>h.dispose())
  for(const id of ids)assert.equal(h.visibleBuilding(id),false)
  for(const id of [377732394,192182404])assert.equal(h.visibleBuilding(id),true)
  for(const [i,w] of ways.entries()){
    const moved=structuredClone(w)
    moved.points[2][0]+=.06
    for(const rows of [[w],[ways[1-i],moved],[...ways,{...w,height:w.height+1}],[...ways,{...w,base:19}]]){
      const b=createBocMacau({...scenery,buildings:rows})
      assert.equal(b.claimed.size+b.colliders.length+b.children.length,0)
      b.update(loc(0,2,16),1,1);b.dispose()
    }
  }
  assert.equal(JSON.stringify(ways),before)
})

test('from the roundabout the lower fan loses both shoulders before the eight-sided lantern',t=>{
  const g=model(t)
  for(const d of [1480,335,63,1490]){
    const m=at(g,d)
    const box=new Box3()
    for(const mesh of m)box.expandByObject(mesh)
    assert.ok(Math.abs(box.max.y-163)<.04)
    const width=(y,z)=>{
      const p=loc(-60,y,z),q=loc(60,y,z)
      return hit(m,p,q)?.point.distanceTo(hit(m,q,p).point)??0
    }
    const widths=[96,124,142].map(y=>Math.max(...[-32,-30,-25,-20].map(z=>width(y,z))))
    assert.ok(widths[0]>54&&widths[0]<60,String(widths))
    assert.ok(widths[1]>40&&widths[1]<48,String(widths))
    assert.ok(widths[2]>27&&widths[2]<34,String(widths))
    assert.ok(width(141,-4)<width(141,-19)-9)
    assert.ok(width(154,-18)>4&&width(154,-18)<24)
    const depth=x=>hit(m,loc(x,72,35),loc(x,72,-60)).distance
    assert.ok(depth(22)>depth(0)+12)
    assert.ok(depth(-22)>depth(0)+12)
    assert.ok(hit(m,loc(22,12,12),loc(22,12,-16)))
    for(const [x,z] of [[-980.8,-249.74],[-970.77,-303.43],[-864.74,-356.02]]){
      assert.ok(hit(m,new Vector3(x,1.7,z),loc(0,105,-18)))
    }
  }
})

test('the recessed door and the two flanking panes read as separate planes at pedestrian height',t=>{
  const m=at(model(t),39,0)
  const depth=(x,y)=>hit(m,loc(x,y,19),loc(x,y,-25)).distance
  assert.ok(depth(0,6)-depth(6.3,6)>1.3)
  assert.ok(depth(0,6)-depth(0,16)>1.3)
  for(const sign of [-1,1]){
    const pane=hit(m,loc(12*sign,9,19),loc(12*sign,9,-25))
    assert.ok(pane.distance-depth(7.81*sign,9)>.13,'lobby glazing must be set behind the stone')
    const tree=hit(m,loc(15.18*sign,7,1.38),loc(15.18*sign,.06,1.38))
    assert.ok(tree&&tree.point.y>3.5,'topiary')
    const paving=hit(m,loc(11.82*sign,.2,5),loc(11.82*sign,-.04,5))
    assert.ok(paving&&Math.abs(paving.point.y)<.024,'sunken or floating forecourt')
    assert.ok(pane.object.material.metalness>.24)
    assert.ok(pane.distance-depth(6.3*sign,7)>.55)
  }
})

test('the mixed-use edge, footway and service lane to the mapped wall remain clear',t=>{
  const g=model(t),m=at(g,34)
  const ids=new Set()
  let probes=0,roof=0
  function gap(x,z,b){
    const u=x-b.x,v=z-b.z,c=Math.cos(b.yaw),s=Math.sin(b.yaw)
    return Math.hypot(Math.max(0,Math.abs(c*u-s*v)-b.width/2),Math.max(0,Math.abs(s*u+c*v)-b.depth/2))
  }
  assert.ok(g.colliders.length>=10)
  for(const r of [...city.roads,...city.paths]){
    if(r.layer!==0||r.bridge||r.tunnel)continue
    for(let j=1;j<r.points.length;j++){
      const [x,z]=r.points[j-1],[xx,zz]=r.points[j]
      const len=Math.hypot(xx-x,zz-z),n=Math.ceil(len/.24)
      if(Math.hypot(x+901,z+434)>len+72||!n)continue
      for(let i=0;i<=n;i++){
        const q=x+(xx-x)*i/n,p=z+(zz-z)*i/n
        if(Math.hypot(q+901,p+434)>65)continue
        ids.add(r.id);probes++
        for(const b of g.colliders)if((b.base??0)<5.1){
          assert.ok(gap(q,p,b)>r.width/2+.18,'collision '+[r.id,q,p])
        }
        if(i%8&&i!==n)continue
        for(const offset of [-.5,0,.5]){
          const u=q-(zz-z)*offset*r.width/len,v=p+(xx-x)*offset*r.width/len
          const h=hit(m,new Vector3(u,.06,v),new Vector3(u,5.1,v))
          assert.ok(!h,'surface '+[r.id,u,v,h?.object.name])
          roof++
        }
      }
    }
  }
  console.log('Bank of China',probes,'axial clearances',roof,'height casts')
  for(const id of [41895335,193457894,192182413,297728665])assert.ok(ids.has(id))
  assert.ok(probes>800&&roof>300)
})

test('the original granite, glass and edge lights share the district fog, budgets and lifetime',t=>{
  const g=model(t),all=at(g,66,1,0),owned=new Set()
  const p=new Vector3(),q=new Vector3(),r=new Vector3()
  for(const m of all){
    const {geometry:g,material:b}=m
    assert.ok(b.fog&&b.depthTest&&b.depthWrite)
    owned.add(g);owned.add(b)
    if(b.map)owned.add(b.map)
    const pos=g.attributes.position,ix=g.index
    assert.ok(g.attributes.normal.array.every(Number.isFinite))
    for(let i=0;i<ix.count;i+=3){
      p.fromBufferAttribute(pos,ix.getX(i));q.fromBufferAttribute(pos,ix.getX(i+1));r.fromBufferAttribute(pos,ix.getX(i+2))
      assert.ok(q.sub(p).cross(r.sub(p)).lengthSq()>1e-12,'collapsed '+[m.name,i])
    }
  }
  const glass=all.find(m=>m.material.roughness<.36&&m.material.metalness>.31).material
  const granite=all.find(m=>m.material.map)
  assert.ok(granite&&granite.material.map===granite.material.bumpMap)
  assert.ok(granite.geometry.attributes.uv.array.every(Number.isFinite))
  const dry=glass.roughness
  assert.ok(at(g,61,0,1).length<all.length)
  assert.ok(glass.roughness<dry)
  let retired=0
  for(const resource of owned)resource.addEventListener('dispose',()=>retired++)
  for(const [d,draws,tris] of [[1630,3,10000],[300,4,20000],[76,5,32000],[1630,3,10000]]){
    const m=at(g,d),n=m.reduce((s,o)=>s+o.geometry.index.count/3,0)
    console.log('Bank of China',d,m.length,n)
    assert.ok(m.length<=draws&&n<=tris&&n>1500)
    assert.ok(m.every(o=>all.includes(o)))
  }
  g.dispose();g.dispose()
  assert.equal(retired,owned.size)
  assert.equal(g.children.length+g.colliders.length,0)
})
