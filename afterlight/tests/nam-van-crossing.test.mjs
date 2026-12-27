import {after,test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Raycaster,Texture,Vector3} from 'three'
import {Avenue} from '../src/render/avenue.ts'
import {attachNamVan} from '../src/world/nam-van.ts'
import {attachCrossingTags} from '../src/world/crossing-tags.ts'
import {refineMarineRoads} from '../src/world/marine-roads.ts'
import {selectView} from '../src/world/district.ts'
import {CityIndex} from '../src/world/index.ts'
import {gradedRoads,makeKernel,ribbonData,surface} from '../src/world/street.ts'
import {projectToSegment} from '../src/world/types.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
await attachNamVan(city)
attachCrossingTags(city)
city.roads=refineMarineRoads(city.roads)
const index=new CityIndex(city),alt=gradedRoads(city.roads)
const view=(x,z)=>selectView(index,alt,{id:1,x,z})
const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
const v=view(-1020,344),roads=v.district.roads
const [west,east]=[138279930,138279927].map(id=>roads.find(r=>r.id===id))
const tex=new Texture();tex.userData.sharedSurface=true
const mat={color:tex,arm:tex,normal:tex},mats={road:mat,slab:mat,walk:mat}
const avenue=new Avenue(v,kernel,mats)
avenue.updateMatrixWorld(true)
after(()=>{avenue.dispose();tex.dispose()})

const blend=([x,z],[a,b],t)=>[x+(a-x)*t,z+(b-z)*t]
const axis=t=>blend(blend(...west.points,t),blend(...east.points,1-t),.5)
const down=(o,[x,z],y=1.6)=>new Raycaster(new Vector3(x,y,z),new Vector3(0,-1,0),0,y+1.9).intersectObject(o,true)
const label='Nam Van · bridge margins'

test('the westbound camera no longer sees water between the two road ribbons',()=>{
 const [x,z]=axis(.568)
 const hit=down(avenue,[x,z])[0]
 assert.ok(hit&&hit.point.y>0,'open seam at '+[x,z]+', first surface '+hit?.object.material.name+' at '+hit?.point.y)
 assert.equal(hit.object.name,label)
 for(const t of [.002,.18,.37,.5,.72,.901,.998]){
   assert.equal(down(avenue,axis(t))[0]?.object.name,label)
 }
 for(const pos of [[-1020,303],[-1020,391]]){
   assert.equal(down(avenue,pos)[0]?.object.material.name,'外港 · wind and cross swell')
 }
})

const lines=r=>{
 const strip=ribbonData(kernel,r,v.altitude,-r.width/2,r.width/2)
 return [0,3].map(i=>[[strip[i],strip[i+2]],[strip[i+7],strip[i+9]]])
}
const [outsideW,insideW]=lines(west),[outsideE,insideE]=lines(east).map(line=>line.reverse())
const lake=[[-905.66,350.85],[-1102.78,314.64]],sea=[[-909.25,370.64],[-1106.37,334.43]]
const strips=[[lake,outsideE],[insideE,insideW],[outsideW,sea]]
const patch=avenue.getObjectByName(label)

test('single surface at both abutments, the crossing and every metre between the four WASM edges',()=>{
 assert.ok(patch?.isMesh)
 for(const [a,b] of strips){
   for(let k=0;k<=200;k++){
     const t=(k+.0077)/200.018
     for(const u of [.002,.329,.693,.998]){
       const p=blend(blend(...a,t),blend(...b,t),u)
       const hits=down(patch,p,.3)
       assert.equal(hits.length,1,'missing or doubled top at '+p)
       assert.ok(hits[0].point.y>.035&&hits[0].point.y<.27,'unexpected bridge height at '+p)
     }
   }
 }
})

test('the new section stays off all lanes, preserves upper and lower support and stops at the outer fascia',()=>{
 for(const r of [west,east])for(let j=1;j<200;j++){
   const [[a,b],[c,d]]=r.points,k=Math.hypot(c-a,d-b)
   for(const offset of [-3.47,-1.65,0,1.65,3.47]){
     const x=a+(c-a)*j/200-offset*(d-b)/k,z=b+(d-b)*j/200+offset*(c-a)/k
     assert.equal(down(patch,[x,z]).length,0)
     assert.equal(surface(v.district,v.altitude,x,z,0).road?.id,r.id)
   }
 }
 const upper=roads.find(r=>r.id===22988070),i=upper.nodes.indexOf(2932762617)
 const y=v.altitude.get(upper.nodes[i])
 assert.ok(y>10)
 assert.equal(surface(v.district,v.altitude,...upper.points[i],y).road?.id,upper.id)
 for(let k=0;k<=20;k++){
   const a=blend(...lake,k/20),b=blend(...sea,k/20)
   for(const u of [-.0005,1.0005])assert.equal(down(patch,blend(a,b,u)).length,0)
 }
})

test('indexed solid sections have no flat triangles, no duplicate faces and a single bounded draw',t=>{
 const {geometry:g,material}=patch,p=g.attributes.position,n=g.attributes.normal
 assert.ok(!Array.isArray(material)&&material.depthWrite&&!material.transparent&&material.vertexColors)
 assert.ok(patch.receiveShadow&&g.boundingBox.min.y<-.4&&g.boundingBox.max.y>1.1)
 const bytes=Object.values(g.attributes).reduce((sum,a)=>sum+a.array.byteLength,g.index.array.byteLength)
 const triangles=g.index.count/3
 t.diagnostic('extra geometry '+triangles+' triangles, '+bytes+' bytes')
 assert.ok(triangles<6000&&bytes<512*1024)
 const point=i=>new Vector3().fromBufferAttribute(p,i)
 const key=v=>v.toArray().join(',')
 const vertices=new Set()
 for(let i=0;i<p.count;i++){
   const q=point(i)
   vertices.add(key(q))
   const unit=new Vector3().fromBufferAttribute(n,i).length()
   assert.ok(Number.isFinite(q.y)&&Math.abs(unit-1)<.001)
   for(const r of [west,east])assert.ok(projectToSegment(q.x,q.z,...r.points).distance>=r.width/2-.0002)
 }
 for(const line of [outsideE,insideE,insideW,outsideW]){
   for(const [x,z] of line)assert.ok(vertices.has(key(new Vector3(x,Math.fround(-.57),z))))
 }
 const faces=new Set()
 for(let i=0;i<g.index.count;i+=3){
   const points=[0,1,2].map(k=>point(g.index.getX(i+k)))
   const id=points.map(key).sort().join('|')
   assert.ok(!faces.has(id));faces.add(id)
   const [a,b,c]=points
   assert.ok(b.sub(a).cross(c.sub(a)).lengthSq()>1e-13)
 }
})

test('both directions stream one identical crossing and release its material and geometry with Avenue',()=>{
 for(const [x,z] of [[-825,369],[-908,364],[-1105,327],[-1191,297]]){
   const next=new Avenue(view(x,z),kernel,mats)
   let geometry=0,material=0
   try{
     const copies=next.children.filter(o=>o.name===label)
     assert.equal(copies.length,1)
     const [m]=copies
     m.geometry.addEventListener('dispose',()=>geometry++)
     m.material.addEventListener('dispose',()=>material++)
     assert.deepEqual(m.geometry.attributes.position.array,patch.geometry.attributes.position.array)
     assert.ok(down(m,axis(.568))[0]?.point.y>0)
   }finally{next.dispose()}
   assert.deepEqual([geometry,material],[1,1])
 }
})

test('unavailable, superseded, changed or duplicate bridge legs leave the generic roads in charge',async()=>{
 const {createNamVanCrossing}=await import('../src/roma/nam-van-crossing.ts')
 const before=structuredClone([roads,v.altitude])
 for(const r of [west,east]){
   const others=roads.filter(road=>road.id!==r.id)
   assert.equal(createNamVanCrossing(others,v.altitude,kernel),undefined)
   assert.equal(createNamVanCrossing(roads,v.altitude,kernel,r.id),undefined)
   assert.equal(createNamVanCrossing([...roads,r],v.altitude,kernel),undefined)
   for(const diff of [{layer:0},{lanes:1},{bridge:false},{tunnel:true},{oneway:false},{width:7},{widthSource:'tag'},
     {nodes:r.nodes.toReversed()},{points:[r.points[0]]},{points:[r.points[0],[r.points[1][0]+.01,r.points[1][1]]]}]){
     assert.equal(createNamVanCrossing([...others,{...r,...diff}],v.altitude,kernel),undefined)
   }
   for(const node of r.nodes){
     const changed=new Map(v.altitude)
     changed.delete(node)
     assert.equal(createNamVanCrossing(roads,changed,kernel),undefined)
     changed.set(node,.01)
     assert.equal(createNamVanCrossing(roads,changed,kernel),undefined)
   }
 }
 assert.deepEqual([roads,v.altitude],before)
})

test('long panel edges have a matching adjacent face and no T-junction over the water',()=>{
 const g=patch.geometry,p=g.attributes.position
 const edges=new Map()
 for(let i=0;i<g.index.count;i+=3){
   const q=[0,1,2].map(k=>new Vector3().fromBufferAttribute(p,g.index.getX(i+k)))
   for(let k=0;k<3;k++){
     const a=q[k],b=q[(k+1)%3]
     if(a.y<=0||b.y<=0||a.y>.27||b.y>.27||a.distanceTo(b)<2)continue
     const key=[a.toArray().join(','),b.toArray().join(',')].sort().join('|')
     edges.set(key,(edges.get(key)??0)+1)
   }
 }
 assert.ok(edges.size>0)
 for(const [key,count] of edges)assert.equal(count,2,'unpaired panel edge '+key)
})
