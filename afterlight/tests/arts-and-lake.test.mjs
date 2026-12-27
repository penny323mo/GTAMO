import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const read=p=>readFileSync(p,'utf8')
const book=JSON.parse(read('public/GEODATA.txt').split('--- ODbL supplement / JSON ---\n')[1])
const register=JSON.parse(read('design/roma/landmark-register.json'))
const sha=s=>createHash('sha256').update(s).digest('hex')
test('the existing court replaces the generic parcel while retaining the previous 74 assignments',async()=>{
 const {manifest}=await import('../tools/gis/landmarks.mjs')
 assert.deepEqual(manifest.modules.court,[192180013])
 assert.equal(manifest.owned.filter(id=>id===192180013).length,1)
 assert.ok(!manifest.fronts.includes(192180013))
 assert.ok(!manifest.owned.includes(447129340))
 const site=register.sites.find(x=>x.id===192180013)
 assert.equal(site?.module,'court')
 assert.equal(site?.visualApproval,false)
 assert.equal(register.references[site.ref]?.file,'roma/court.md')
 // Frozen public map. The ordered id/module SHA below covers all 74 legacy assignments.
 const legacy=new Set([
  164195448,192179909,192179913,192179915,192179917,192179922,192179923,192179929,
  192179930,192179934,192179943,192179954,192179960,192179966,192179976,192179979,
  192179981,192179982,192179994,192180002,192182404,192182405,231068755,328757027,
  328757029,328757031,328757034,328757037,328757044,328757047,334133641,334133648,
  334133654,346900285,356056416,376509790,378721696,404194489,422413327,422413328,
  422413329,572077913,572077915,605485397,605485398,640261101,667429625,699456294,
  807699986,807699987,807699988,823044815,823044818,823044821,826813133,826813134,
  826813135,826813136,826813158,960062015,1024726900,1024726904,1024726905,1024726906,
  1024726907,1024726908,1026990111,1026990112,1026990113,1026990114,1026990115,1026990116,
  1026990117,1201888817,
 ])
 assert.equal(legacy.size,74)
 const previous=register.sites.filter(s=>legacy.has(s.id))
  .map(({id,module})=>[id,module]).sort(([a],[b])=>a-b)
 assert.equal(previous.length,74)
 assert.equal(sha(JSON.stringify(previous)),'68e84d5d11e56dedeb1ac82a066999e3947a0d89387c20b5b0c8f4480b363edf')
})
test('the C15/C16 forum replaces one specific ordinary parcel and retains its own evidence',async()=>{
 const {manifest}=await import('../tools/gis/landmarks.mjs')
 assert.deepEqual(manifest.modules.forum,[552850820])
 assert.equal(manifest.owned.filter(id=>id===552850820).length,1)
 assert.ok(!manifest.fronts.includes(552850820))
 const site=register.sites.find(x=>x.id===552850820)
 assert.equal(site?.module,'forum')
 assert.equal(site?.visualApproval,false)
 const ref=register.references[site.ref]
 assert.equal(ref?.file,'roma/lusophone.md')
 assert.deepEqual(ref.photos.map(p=>p.cameraAzimuth),[173.64,52.08])
 assert.ok(ref.photos.every(p=>!p.inGame&&p.published===null))
})
test('the president parcel retains a single verified owner and separate provenance',async()=>{
 const {manifest}=await import('../tools/gis/landmarks.mjs')
 assert.deepEqual(manifest.modules.president,[205784478])
 assert.equal(manifest.owned.filter(id=>id===205784478).length,1)
 assert.ok(!manifest.fronts.includes(205784478))
 const s=register.sites.find(b=>b.id===205784478)
 assert.equal(s?.module,'president')
 assert.equal(s?.visualApproval,false)
 assert.equal(register.references[s.ref]?.file,'roma/president-hotel.md')
})
test('the kuong parcel retains a single verified owner and separate provenance',async()=>{
 const {manifest}=await import('../tools/gis/landmarks.mjs')
 assert.deepEqual(manifest.modules.kuong,[347053145])
 assert.equal(manifest.owned.filter(id=>id===347053145).length,1)
 assert.ok(!manifest.fronts.includes(347053145))
 const s=register.sites.find(b=>b.id===347053145)
 assert.equal(s?.module,'kuong')
 assert.equal(s?.visualApproval,false)
 assert.equal(register.references[s.ref]?.file,'roma/kuong-fai.md')
})
test('the clube parcel retains a single verified owner and separate provenance',async()=>{
 const {manifest}=await import('../tools/gis/landmarks.mjs')
 assert.deepEqual(manifest.modules.clube,[205784457])
 assert.equal(manifest.owned.filter(id=>id===205784457).length,1)
 assert.ok(!manifest.fronts.includes(205784457))
 const s=register.sites.find(b=>b.id===205784457)
 assert.equal(s?.module,'clube')
 assert.equal(s?.visualApproval,false)
 assert.equal(register.references[s.ref]?.file,'roma/clube-militar.md')
})
test('the hotel owns its podium and upper wing together, with an independent record',async()=>{
 const {manifest}=await import('../tools/gis/landmarks.mjs')
 assert.deepEqual(manifest.modules.orient,[205784373,205784375])
 for(const id of [205784373,205784375]){
  assert.equal(manifest.owned.filter(i=>i===id).length,1)
  assert.ok(!manifest.fronts.includes(id))
  const s=register.sites.find(b=>b.id===id)
  assert.equal(s?.module,'orient')
  assert.equal(s?.visualApproval,false)
  assert.equal(register.references[s.ref]?.file,'roma/landmark-plaza.md')
 }
})
test('the island uses the recorded 13 vertices from the map, separate from car lanes',()=>{
 const island=book.cidadeRefuge
 assert.ok(island)
 assert.equal(island.meta.asOf,book.meta.asOf)
 assert.equal(island.meta.sha256,book.meta.sha256)
 const w=island.ways[1065579453]
 assert.equal(w.tags['area:highway'],'traffic_island')
 assert.equal(w.version,2)
 assert.equal(w.partial,false)
 assert.ok(w.closed&&w.points.length===13)
 assert.equal(w.nodes[0],w.nodes.at(-1))
 assert.equal(w.ll.length,14)
 assert.equal(Object.keys(island.signals).length,2)
 for(const [id,x,z] of [[1942291770,-473.16,-222.72],[3761482572,-453.68,-226.5]]){
  assert.deepEqual(island.signals[id]?.point,[x,z])
  assert.equal(island.signals[id].tags.crossing,'traffic_signals')
 }
 assert.equal(register.supplement.cidadeRefuge,1)
 assert.equal(register.supplement.cidadeSignals,2)
})
test('road signals and crossing nodes on the Arts Garden axis retain distinct tags',()=>{
 assert.ok(book.artsCrossings)
 const north=book.artsCrossings[2917006405],south=book.artsCrossings[518471408]
 assert.deepEqual(north.point,[-479.09,-296.05])
 assert.equal(north.tags.highway,'traffic_signals')
 assert.equal(north.tags.crossing,undefined)
 assert.deepEqual(south.point,[-480.36,-245.48])
 assert.equal(south.tags.crossing,'traffic_signals')
 assert.equal(register.supplement.artsCrossings,2)
})
test('the three separate lots beside the lake retain their source identities, access and locations',()=>{
 const p=book.lakeYards
 assert.ok(p)
 assert.equal(register.supplement.lakeYards,3)
 for(const [id,n,v,west] of [[1265047723,12,3,-1364.72],[1265047725,6,3,-1496.14],[275266744,6,12,-1320.2]]){
  const w=p[id]
  assert.ok(w.closed&&!w.partial)
  assert.equal(w.tags.amenity,'parking')
  assert.equal(w.points.length,n)
  assert.equal(w.version,v)
  assert.equal(Math.min(...w.points.map(q=>q[0])),west)
  assert.deepEqual(w.ll[0],w.ll.at(-1))
 }
 assert.equal(p[275266744].tags.access,'private')
 assert.ok(!p[1265047723].tags.name)
})
test('the lakeside vegetation register preserves three open rows, one closed scrub and six surveyed trees',()=>{
 const span=book.lakesideLink
 assert.ok(span)
 for(const id of [1025960468,1025960469,1025960470,1312959441]){
  const w=span.ways[id],scrub=id===1312959441
  assert.equal(w.tags.natural,scrub?'scrub':'tree_row')
  assert.equal(w.closed,scrub)
  assert.equal(w.nodes.length,scrub?13:2)
  assert.equal(w.points.length,scrub?12:2)
  assert.equal(w.nodes[0]===w.nodes.at(-1),scrub)
  assert.equal(w.version,1)
  assert.equal(w.partial,false)
 }
 for(const id of [9459090236,9459090237,9459090238,9459090239,9459090246,9459090247]){
  const n=span.nodes[id]
  assert.equal(n.tags.natural,'tree')
  assert.equal(n.version,1)
  assert.ok(n.point.every(Number.isFinite))
 }
 assert.deepEqual(span.nodes[9459090236].ll,[113.5422823,22.1824737])
 const forest=span.ways[1300555546],path=span.ways[1461842507]
 assert.equal(forest?.tags.landuse,'forest')
 assert.ok(forest.closed&&forest.version===1&&forest.points.length===21)
 assert.equal(path?.tags.highway,'footway')
 assert.ok(!path.closed&&path.version===2&&path.points.length===26)
 assert.equal(register.supplement.lakesidePath,1)
 assert.equal(register.supplement.lakesideForest,1)
 assert.equal(register.supplement.lakesidePlanting,4)
 assert.equal(register.supplement.lakesideTrees,6)
})
test('the permanent scene owns twenty-five lake fixtures once, with visible ground, update and disposal',async t=>{
 const {Waterfront}=await import('../src/render/zone.ts')
 const {napePreload}=await import('../src/world/district.ts')
 const {CityIndex}=await import('../src/world/index.ts')
 const {makeKernel,gradedRoads}=await import('../src/world/street.ts')
 const {gunzipSync}=await import('node:zlib')
 const {Texture,Vector3}=await import('three')
 const d=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
 const {scenery}=napePreload(new CityIndex(d),gradedRoads(d.roads))
 const m=new Texture()
 m.userData.sharedSurface=true
 const mat={color:m,arm:m,normal:m}
 const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
 const root=new Waterfront(scenery,kernel,{road:mat,slab:mat,walk:mat})
 t.after(()=>root.dispose())
 const y=root.lakeYards
 assert.ok(y)
 assert.equal(y.parent,root)
 assert.equal(y.colliders.length,25)
 for(const w of y.colliders)assert.equal(root.colliders.filter(k=>k===w).length,1)
 root.update(new Vector3(-1260,1.75,308),.7,.4)
 const drawn=[]
 root.traverseVisible(o=>{if(o.name==='Lake yards · asphalt')drawn.push(o)})
 assert.equal(drawn.length,1)
 root.dispose()
 assert.equal(y.children.length,0)
})
