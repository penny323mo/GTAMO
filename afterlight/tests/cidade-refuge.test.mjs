import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Matrix4,MeshStandardMaterial,Texture,Vector3} from 'three'
import {Avenue} from '../src/render/avenue.ts'
import {CityIndex,contains} from '../src/world/index.ts'
import {gradedRoads,makeKernel,ribbonData} from '../src/world/street.ts'
import {selectView,napePreload} from '../src/world/district.ts'
import {attachCrossingTags} from '../src/world/crossing-tags.ts'
import {projectToSegment} from '../src/world/types.ts'
import {StreetNetwork,testCircuit} from '../src/world/network.ts'
import {Traffic} from '../src/life/traffic.ts'
import {pedestrianFloor} from '../src/life/pedestrian-floor.ts'
import {createCidadeRefuge} from '../src/roma/cidade-refuge.ts'

const data=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
attachCrossingTags(data)
const index=new CityIndex(data),alt=gradedRoads(data.roads),where={x:-468.6,z:-226.3,id:1}
const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
const views=[selectView(index,alt,where),napePreload(index,alt).resident]
const {district:d,altitude}=views[0]
const flat=new Map(d.roads.filter(r=>!r.layer&&!r.tunnel&&!r.bridge&&r.nodes.every(n=>altitude.get(n)===0))
  .map(r=>[r,ribbonData(kernel,r,altitude,-r.width/2,r.width/2)]))
const access=[[770718157,1942291770,709204022],[1476224885,3761482572,709204021]]
const ring=[[-481.79,-235.06],[-479.39,-237.35],[-474.54,-238.42],[-469.41,-237.13],
 [-464.06,-232.48],[-462.21,-228.69],[-461.24,-200.41],[-468.43,-200.51],[-468.67,-219.73],
 [-469.65,-223.16],[-471.57,-227.65],[-474.83,-231.33],[-476.87,-232.95]]
const road=id=>d.roads.find(r=>r.id===id)
const ok=(b)=>{assert.ok(b,'missing validated refuge');return b}
const make=(rows=d,levels=altitude,ground=flat,rep)=>createCidadeRefuge(rows,levels,ground,rep)
const area=p=>Math.abs(p.reduce((sum,[x,z],j)=>sum+x*p[(j+1)%p.length][1]-z*p[(j+1)%p.length][0],0))/2
const gap=(q,p)=>Math.min(...p.map((b,i)=>projectToSegment(...q,b,p[(i+1)%p.length]).distance))
const triangle=(p,a,b,c)=>[a,b,c].map(i=>[p.getX(i),p.getZ(i)])
function roadFaces(){
 const tris=[]
 for(const f of flat.values())for(let i=7;i<f.length;i+=7){
   const p=[i-7,i-4,i,i+3].map(i=>[f[i],f[i+2]])
   if(p.every(([x,z])=>x< -496)||p.every(([x,z])=>x> -442)||p.every(([x,z])=>z< -258)||p.every(([x,z])=>z> -182))continue
   tris.push([p[0],p[1],p[2]],[p[2],p[1],p[3]])
 }
 return tris
}
// Convex separating axes. Both road triangles and projected props have
// a constant orientation; the order of vertices does not affect this test.
function crosses(a,b){
 for(const p of [a,b])for(let i=0;i<p.length;i++){
   const [x,z]=p[i],[u,v]=p[(i+1)%p.length],n=Math.hypot(u-x,v-z)
   const q=([r,s])=>((r-x)*(v-z)-(s-z)*(u-x))/n
   const l=a.map(q),r=b.map(q)
   if(Math.max(...l)<Math.min(...r)+.0002||Math.max(...r)<Math.min(...l)+.0002)return false
 }
 return true
}
function lane([way,node,path]){
 const [a,b]=d.paths.find(r=>r.id===path).points,n=Math.hypot(b[0]-a[0],b[1]-a[1])
 const u=(b[0]-a[0])/n,v=(b[1]-a[1])/n
 const local=([x,z])=>[(x-b[0])*u+(z-b[1])*v,(z-b[1])*u-(x-b[0])*v]
 const at=(x,z)=>[b[0]+x*u-z*v,b[1]+x*v+z*u]
 return {node,way,local,at,u,v,b}
}
test('only the original three-way refuge and matching flat ribbons may own the two signal openings',()=>{
 const snapshot=JSON.stringify(d),r=ok(make())
 for(const params of access){
   const {node,way,b,u,v}=lane(params)
   const op=r.opening(road(way))
   assert.equal(op.node,node);assert.deepEqual(op.centre,b)
   assert.ok(Math.hypot(op.axis[0]-u,op.axis[1]-v)<1e-7&&Math.abs(op.width-4.3)<1e-6)
 }
 for(const way of [206824223,819799018,1476224886])assert.equal(r.opening(road(way)),undefined)
 for(const x of [206824223,819799018,770718157,1476224885]){
   assert.equal(make(d,altitude,flat,x),undefined)
   const a=road(x),rows=[...d.roads,a]
   assert.equal(make({...d,roads:rows}),undefined)
   for(const patch of [{width:a.width+.01},{layer:1},{bridge:true},{lanes:1},{tunnel:true},{oneway:false},{nodes:a.nodes.toReversed()}]){
     const v={...a,...patch},f=new Map(flat)
     f.delete(a);f.set(v,flat.get(a))
     assert.equal(make({...d,roads:d.roads.map(t=>t===a?v:t)},altitude,f),undefined)
   }
   const f=new Map(flat);f.delete(a)
   assert.equal(make(d,altitude,f),undefined)
   const bad=flat.get(a).slice();bad[0]+=.08;f.set(a,bad)
   assert.equal(make(d,altitude,f),undefined)
   const h=new Map(altitude);h.delete(a.nodes[0])
   assert.equal(make(d,h),undefined)
 }
 for(const key of [709204020,709204021,709204022]){
   const p=d.paths.find(r=>r.id===key)
   for(const patch of [{width:4},{layer:-1},{points:p.points.toReversed()},{nodes:p.nodes.slice(1)},{foot:'no'},{access:'private'}])
     assert.equal(make({...d,paths:d.paths.map(r=>r===p?{...r,...patch}:r)}),undefined)
 }
 for(const [,node] of access){
   assert.equal(make({...d,crossings:d.crossings.filter(m=>m.id!==node)}),undefined)
   for(const patch of [{crossing:'marked'},{p:[where.x,where.z]}])
     assert.equal(make({...d,crossings:d.crossings.map(m=>m.id===node?{...m,...patch}:m)}),undefined)
 }
 assert.equal(JSON.stringify(d),snapshot)
})
test('shaped island is flush, confined to the source and completely clear of the actual carriageway triangles',t=>{
 const mat=new MeshStandardMaterial(),r=ok(make()),m=r.mesh(mat)
 t.after(()=>{m.geometry.dispose();m.material.dispose();mat.dispose()})
 const {attributes:{position:p},index}=m.geometry
 const tris=roadFaces()
 let sum=0
 for(let j=0;j<index.count;j+=3){
   const face=triangle(p,index.getX(j),index.getX(j+1),index.getX(j+2))
   for(const q of face)if(!contains(...q,ring))assert.ok(gap(q,ring)<.00015,'off island '+q)
   assert.ok(area(face)>1e-7)
   if(tris.some(q=>crosses(face,q)))assert.fail('asphalt incursion '+JSON.stringify(face))
   sum+=area(face)
 }
 for(let i=0;i<p.count;i++)assert.ok(Math.abs(p.getY(i)+.024)<1e-6)
 assert.ok(m.material.polygonOffset&&m.material.polygonOffsetUnits<0)
 assert.ok(sum>245&&sum<=249.26&&index.count/3<700)
 assert.ok(Math.abs(area(ring)-316.785)<.00001)
 console.log('Cidade surface',{area:sum,faces:index.count/3,tested:tris.length})
})
function avenue(t,v){
 const tex=new Texture();tex.userData.sharedSurface=true
 const finish={color:tex,normal:tex,arm:tex}
 const g=new Avenue(v,kernel,{road:finish,slab:finish,walk:finish})
 t.after(()=>{g.dispose();tex.dispose()})
 g.updateMatrixWorld(true)
 return g
}
const inRange=(a,b)=>Math.abs(a-b)<.001
function items(g){
 const rows=[]
 for(const key of ['box','stripe']){
   const m=g.getObjectByName('furniture-'+key),q=new Matrix4()
   for(let i=0;i<m.count;i++){
     m.getMatrixAt(i,q)
     const e=q.elements
     if(Math.hypot(e[12]-where.x,e[14]-where.z)>38)continue
     const corners=[[-.5,-.5],[-.5,.5],[.5,.5],[.5,-.5]].map(([x,z])=>{
       const p=new Vector3(x,0,z).applyMatrix4(q);return [p.x,p.z]
     })
     rows.push({key,corners,w:Math.hypot(e[0],e[2]),h:e[5],depth:Math.hypot(e[8],e[10])})
   }
 }
 return rows
}
for(const [i,v] of views.entries())test(['live','resident'][i]+' Avenue replaces both zebras and clears every corner of both curved approaches',t=>{
 const g=avenue(t,v),lines=items(g),tris=roadFaces()
 assert.ok(g.getObjectByName('城市日大馬路 · 分流安全島'))
 for(const params of access){
   const {at,local,node,way}=lane(params)
   const half=road(way).width/2+.8
   const opening=[at(-half,-2.15),at(-half,2.15),at(half,2.15),at(half,-2.15)]
   const overlaps=lines.filter(q=>crosses(q.corners,opening))
   const paint=overlaps.filter(q=>q.key==='stripe'&&inRange(q.depth,.15))
   console.log('Cidade opening',node,'paint',paint.length,'other',overlaps.length-paint.length)
   assert.equal(overlaps.length,2);assert.equal(paint.length,2)
   const offsets=[]
   for(const stripe of paint){
     const points=stripe.corners.map(local)
     offsets.push(points.reduce((s,q)=>s+q[1],0)/4)
     assert.ok(stripe.w>road(way).width-.64)
     for(const p of stripe.corners)assert.ok(tris.some(q=>contains(...p,q)))
   }
   offsets.sort((a,b)=>a-b)
   assert.ok(inRange(offsets[0],-2.075)&&inRange(offsets[1],2.075))
 }
})
test('existing traffic can still use the slip crossing and three incoming foot rays without a new obstacle',t=>{
 const v=views[0],g=avenue(t,v)
 const traffic=new Traffic(d,new StreetNetwork(data).routeThrough(testCircuit),altitude,g.obstacles,v)
 const cross=traffic.people.find(p=>p.crossingId===1942291770)
 assert.ok(cross&&traffic.people.length===20&&traffic.cars.length===9)
 const sample=pedestrianFloor(v)({x:where.x,z:where.z,y:0,plan:{}})
 const {local}=lane(access[0]),plan=cross.plan
 for(let i=0;i<=80;i++){
   const pos=[plan.x+plan.ux*plan.length*i/80,plan.z+plan.uz*plan.length*i/80]
   assert.ok(Math.abs(local(pos)[1])<.21)
 }
 for(const path of d.paths.filter(p=>[709204020,709204021,709204022].includes(p.id))){
   const [[x,z],[u,w]]=path.points.slice(-2)
   for(let j=0;j<=100;j++){
     const px=x+(u-x)*j/100,pz=z+(w-z)*j/100
     assert.ok([-.008,-.014,-.024].includes(sample(px,pz)))
     for(const ob of g.obstacles)assert.ok(Math.hypot(ob.x-px,ob.z-pz)>.34+Math.hypot(ob.width,ob.depth)/2)
   }
 }
 assert.equal(sample(where.x,where.z),-.014)
 assert.ok(g.getObjectByName('城市日大馬路 · 分流安全島'))
})

test('an unexpected ground ribbon through the island defers the whole substitution',()=>{
 const lane={...road(770718157),id:998877,nodes:[43,45],points:[[-501,-226],[-431,-226]]}
 const changed={...d,roads:[...d.roads,lane]}
 const ground=new Map(flat).set(lane,ribbonData(kernel,lane,altitude,-lane.width/2,lane.width/2))
 assert.equal(make(changed,altitude,ground),undefined)
})

test('the clipped material supports the three distinct arms without covering the road seam',t=>{
 const mat=new MeshStandardMaterial(),m=ok(make()).mesh(mat)
 t.after(()=>{m.geometry.dispose();m.material.dispose();mat.dispose()})
 const p=m.geometry.attributes.position,ix=m.geometry.index
 const faces=[]
 for(let j=0;j<ix.count;j+=3)faces.push(triangle(p,ix.getX(j),ix.getX(j+1),ix.getX(j+2)))
 const covered=(x,z)=>faces.some(q=>contains(x,z,q))
 for(const [id,min,max] of [[709204020,13.84,13.91],[709204021,6.44,6.5],[709204022,.69,.75]]){
   const [[ax,az],[bx,bz]]=d.paths.find(r=>r.id===id).points.slice(-2),len=Math.hypot(bx-ax,bz-az)
   let metres=0
   for(let j=.005;j<len;j+=.01)if(covered(ax+(bx-ax)*j/len,az+(bz-az)*j/len))metres+=.01
   assert.ok(metres>min&&metres<max,'paved length for '+id+' = '+metres)
   console.log('Paved arm',id,metres.toFixed(2))
 }
 assert.equal(covered(-467.75,-216.83),false)
 mat.roughness=.39;mat.color.setHex(0x7c7778);m.onBeforeRender()
 assert.equal(m.material.roughness,.39);assert.equal(m.material.color.getHex(),0x7c7778)
})

test('Float32 edging returns stay strictly inside the 13-corner source parcel',t=>{
 const mat=new MeshStandardMaterial(),m=ok(make()).mesh(mat)
 t.after(()=>{m.geometry.dispose();m.material.dispose();mat.dispose()})
 const p=m.geometry.attributes.position
 for(let i=0;i<p.count;i++)
   if(!contains(p.getX(i),p.getZ(i),ring))assert.fail('edge round-off outside source at '+[p.getX(i),p.getZ(i)])
})
