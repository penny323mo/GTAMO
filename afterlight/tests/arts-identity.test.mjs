import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Raycaster,Vector3} from 'three'
import {createArtsShelters} from '../src/roma/arts-shelters.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const west=[405596035,-740.334,-263.359],wc=[405596040,-691.076,-265.298]
const play=[405596045,-636.684,-266.461],east=[405596046,-583.774,-268.331]
function fixture(t,[id,x,z]){
 const g=createArtsShelters(city.buildings.filter(b=>b.id===id))
 assert.deepEqual([...g.claimed],[id])
 g.updateMatrixWorld(true)
 t.after(()=>g.dispose())
 const ray=new Raycaster()
 function hit(deg,y,reach=24){
  const a=deg*Math.PI/180,dx=Math.cos(a),dz=Math.sin(a)
  ray.set(new Vector3(x+12*dx,y,z+12*dz),new Vector3(-dx,0,-dz))
  ray.far=reach
  return ray.intersectObjects(g.children.filter(m=>m.visible),false)[0]
 }
 return {g,hit}
}
test('each low wall has pairs of splayed roof braces seated on the same narrow footing',t=>{
 for(const site of [west,wc,play,east]){
  const {g}=fixture(t,site),bars=[]
  for(const m of g.children){
   const {index,attributes:{position:p}}=m.geometry
   // Recover connected extrusions from their indexed triangles, independent of batch order.
   const sets=new Map()
   for(let i=0;i<index.count;i+=3){
    const idx=[index.getX(i),index.getX(i+1),index.getX(i+2)]
    const ys=idx.map(j=>p.getY(j))
    if(Math.min(...ys)>.81||Math.max(...ys)<3.1)continue
    const connected=new Set(idx.flatMap(j=>sets.has(j)?[...sets.get(j)]:[j]))
    for(const j of connected)sets.set(j,connected)
   }
   for(const indices of new Set(sets.values())){
    const pts=[...indices].map(j=>new Vector3().fromBufferAttribute(p,j))
    const centre=vs=>vs.reduce((s,v)=>s.add(v),new Vector3()).divideScalar(vs.length)
    const foot=centre(pts.filter(p=>p.y<.81)),head=centre(pts.filter(p=>p.y>3.1))
    if(Math.hypot(head.x-foot.x,head.z-foot.z)<=1)continue
    // Check both connections against the other permanent meshes, not the
    // brace itself or the small fittings which disappear at long range.
    const solids=g.children.filter(o=>o.castShadow&&o!==m)
    const joint=(v,height)=>new Raycaster(new Vector3(v.x,v.y+height,v.z),
      new Vector3(0,-1,0),0,height*2).intersectObjects(solids,false).length
    assert.ok(joint(foot,.042),'foot misses stone at '+site[0])
    assert.ok(joint(head,.058),'brace misses roof at '+site[0])
    bars.push({foot,head})
   }
  }
  const pairs=bars.filter((a,i)=>bars.slice(i+1).some(b=>a.foot.distanceTo(b.foot)<.16&&a.head.distanceTo(b.head)>2.1))
  t.diagnostic(JSON.stringify({id:site[0],splayed:pairs.length}))
  assert.ok(pairs.length>=3,'separate or crossing feet at '+site[0])
 }
})
test('the upper slots admit light across the long walls while retaining an opaque body',t=>{
 for(const site of [west,wc,play,east]){
  const {hit}=fixture(t,site)
  let through=0
  for(let a=1;a<180;a+=3){
   if(!hit(a,3.23))through++
   assert.ok(hit(a,1.47,12),'missing near wall '+site[0])
  }
  t.diagnostic(JSON.stringify({id:site[0],through,shots:60}))
  assert.ok(site===west?through===0:through>=20,'blocked clerestory at '+site[0])
 }
})
test('the back leaf, playground louvers and wide eastern grille are visible with distinct spacing',t=>{
 function scan(site,deg){
  const {g,hit}=fixture(t,site)
  let prev=false,bands=0
  for(let i=0;i<220;i++){
   const face=hit(deg,.09+i*.01,12)
   assert.ok(face,'no backing at '+site[0])
   const blade=!face.object.castShadow
   if(blade&&!prev)bands++
   prev=blade
  }
  g.update(new Vector3(500,1,500),0,0)
  for(let i=0;i<11;i++)assert.ok(hit(deg,.1+i*.2,12),'LOD lost backing at '+site[0])
  return bands
 }
 const rear=scan(west,348),silver=scan(play,197),broad=scan(east,9)
 const outsideNarrow=scan(play,184),insideBroad=scan(east,3)
 t.diagnostic(JSON.stringify({rear,silver,broad,outsideNarrow,insideBroad}))
 assert.ok(silver>rear&&rear>broad&&broad>=6)
 assert.ok(outsideNarrow<4&&insideBroad===broad)
})
test('continuous stone bands and wide sheets leave no coincident triangles at shared seams',t=>{
 const g=createArtsShelters(city.buildings)
 t.after(()=>g.dispose())
 const seen=new Set(),duplicates=[]
 for(const m of g.children){
  const {index,attributes:{position:p}}=m.geometry
  const points=Array.from({length:p.count},(_,j)=>[p.getX(j),p.getY(j),p.getZ(j)].join(','))
  for(let i=0;i<index.count;i+=3){
   const key=[0,1,2].map(k=>points[index.getX(i+k)]).sort().join('|')
   if(seen.has(key))duplicates.push(m.name)
   seen.add(key)
  }
 }
 assert.equal(duplicates.length,0,'coincident faces '+duplicates.length+' in '+[...new Set(duplicates)].join('/'))
})
