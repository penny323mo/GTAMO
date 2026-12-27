import test from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {Box3,Mesh,Raycaster,Vector3} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
import {createTowerVenue} from '../src/roma/tower-venue.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const supplement=JSON.parse(readFileSync('public/GEODATA.txt','utf8').split('--- ODbL supplement / JSON ---\n')[1])
const {scenery}=napePreload(new CityIndex(city),gradedRoads(city.roads))
const p=(x,y,z)=>new Vector3(x,y,z)
const view=(g,x=-1766,z=357,night=.9,wet=0)=>{
 g.update(p(x,1.67,z),night,wet);g.updateMatrixWorld(true)
 const a=[]
 g.traverseVisible(o=>{if(o instanceof Mesh)a.push(o)})
 return a
}
function setup(t){
 const g=createTowerVenue(scenery)
 t.after(()=>g.dispose());view(g)
 return g
}
const ray=(meshes,origin,dir,d=250)=>new Raycaster(origin,dir.normalize(),0,d).intersectObjects(meshes,false)[0]
const up=p(0,1,0)
test('venue belongs to the matched road and anchor set, separately from the tower',t=>{
 assert.deepEqual(supplement.relations[10366309].members,[[64933979,'outer']])
 const outer=supplement.ways[64933979].points
 assert.equal(outer.length,27)
 for(const id of [676039937,676039938,372591209,751920627,372591216]){
   const roads=scenery.roads.map(r=>r.id===id?{...r,points:r.points.map(([x,z])=>[x+1,z])}:r)
   const g=createTowerVenue({...scenery,roads})
   assert.equal(g.children.length,0,id);assert.equal(g.colliders.length,0)
   g.dispose();g.dispose()
 }
 const g=setup(t),all=view(g),box=new Box3().setFromObject(g)
 assert.ok(box.min.x>-1878&&box.max.x< -1732)
 assert.ok(Math.abs(box.max.y-39)<.01)
 let checked=0
 for(const [x,z] of outer){
   const h=ray(all,p(x+(-1801.48-x)*.014,42,z+(380.09-z)*.014),p(0,-1,0),37)
   if(h)checked++
 }
 assert.ok(checked>=25,'ring controls '+checked)
 for(const b of city.buildings.filter(b=>[848977875,848977878,848977879,848977880].includes(b.id))){
   for(const [x,z] of b.points)assert.equal(ray(all,p(x,0,z),up,42),undefined,'auxiliary '+b.id)
 }
})
test('the inward six-bay entrance, sheltered soffit and two garage recesses are distinct surfaces',t=>{
 const g=setup(t),all=view(g)
 const board=all.find(m=>m.material.name==='venue:marquee')
 assert.ok(board?.material.map&&board.geometry.attributes.uv)
 const pos=board.geometry.attributes.position
 assert.ok(pos.count>=24)
 const front=supplement.ways[64933979].points
 for(let i=4;i<11;i++){
   const [x,z]=front[i],[u,v]=front[i+1],dx=u-x,dz=v-z,l=Math.hypot(dx,dz)
   const dir=p(dz/l,0,-dx/l),origin=p((x+u)/2,13,(z+v)/2).addScaledVector(dir,-7)
   const hit=ray(all,origin,dir,10)
   assert.ok(hit&&hit.distance>5&&hit.distance<9,'curtain at '+i+' / '+hit?.distance)
 }
 for(const z of [394.93,404.89,410.21]){
   const origin=p(-1720,1.63,z),d=p(-1,0,0)
   const portal=ray(all,origin,d),crown=ray(all,p(-1720,12,z),d)
   assert.ok(crown?.distance<23&&portal?.distance>29&&portal.distance<38,'garage '+[z,portal?.distance,crown?.distance])
 }
 const cab=ray(all,p(-1768.28,.05,378.63),up,12)
 assert.ok(cab&&cab.distance>4.5&&cab.distance<8,'taxi stand roof')
 const entrance=ray(all,p(-1788.64,1.72,363.09),p(-.5,0,.85),11)
 assert.ok(entrance?.distance>=4.4&&entrance.distance<8,'forecourt wall '+entrance?.distance)
})
test('preserve full drivable widths, crossing and public walks below the genuine covered approach',t=>{
 const g=setup(t),all=view(g)
 const obstacles=g.colliders
 assert.ok(obstacles.length>=20)
 const passage=[676039937,676039938]
 let count=0,covered=0,roads=0,paths=0
 const list=[...city.roads,...city.paths]
 for(const r of list){
   if(!r.points.some(([x,z])=>x>=-1889&&x<=-1729&&z>=324&&z<=435))continue
   const driving=city.roads.includes(r),h=driving?4.5:2.28
   driving?roads++:paths++
   for(let i=1;i<r.points.length;i++){
     const [x,z]=r.points[i-1],[u,v]=r.points[i],dx=u-x,dz=v-z,l=Math.hypot(dx,dz)
     if(l<.001)continue
     const n=Math.ceil(l/.5)
     for(let j=0;j<=n;j++)for(const side of [-1,0,1]){
       const a=x+dx*j/n-side*r.width*.5*dz/l,b=z+dz*j/n+side*r.width*.5*dx/l
       if(a< -1886||a> -1730||b<329||b>427)continue
       count++
       for(const o of obstacles){
         if((o.base??0)>h)continue
         const c=Math.cos(o.yaw),s=Math.sin(o.yaw),v=a-o.x,w=b-o.z
         const dl=Math.abs(v*c-w*s)-o.width/2,dw=Math.abs(v*s+w*c)-o.depth/2
         assert.ok(Math.hypot(Math.max(dl,0),Math.max(dw,0))>.16,'obstacle '+JSON.stringify([r.id,a,b,o]))
       }
       if(j%4===0||passage.includes(r.id)){
         const hit=ray(all,p(a,.18,b),up,10)
         if(hit)assert.ok(hit.point.y>=h,'low surface '+[r.id,a,b,hit.point.y])
         if(passage.includes(r.id)&&side===0){
           assert.ok(hit&&hit.point.y<8,'uncovered road '+[r.id,a,b,hit?.point.y]);covered++
         }
       }
     }
   }
 }
 console.log({count,covered,roads,paths})
 assert.ok(count>1100&&covered>150&&roads>=7&&paths>=4)
})
test('bounded skyline, day, wet finish and repeatable stream disposal',t=>{
 const g=setup(t),all=view(g)
 const resources=new Set()
 for(const m of all){
   const geom=m.geometry,pos=geom.attributes.position,ix=geom.index
   assert.equal(m.material.depthTest,true)
   for(const v of [geom,m.material,m.material.map])if(v)resources.add(v)
   const a=p(),b=p(),c=p()
   assert.ok([...geom.attributes.normal.array].every(Number.isFinite))
   for(let j=0;j<ix.count;j+=3){
     a.fromBufferAttribute(pos,ix.getX(j));b.fromBufferAttribute(pos,ix.getX(j+1));c.fromBufferAttribute(pos,ix.getX(j+2))
     assert.ok(b.sub(a).cross(c.sub(a)).lengthSq()>1e-13,m.name+' triangle '+j/3)
   }
 }
 const glass=all.find(m=>m.material.name==='venue:glass').material
 const dry=glass.roughness
 const lit=all.find(m=>m.material.name==='venue:marquee').material,night=lit.emissiveIntensity
 view(g,-1789,340,0,1)
 assert.ok(glass.roughness<dry&&lit.emissiveIntensity<night)
 for(const [x,n,limit] of [[-620,4,9500],[-1490,5,22000],[-1785,6,38000],[-620,4,9500]]){
   const live=view(g,x,355)
   const count=live.reduce((acc,m)=>acc+m.geometry.index.count/3,0)
   console.log({x,draws:live.length,count})
   assert.ok(count>1100&&count<=limit&&live.length<=n)
   assert.ok(live.every(m=>all.includes(m)))
 }
 let freed=0
 for(const v of resources)v.addEventListener('dispose',()=>freed++)
 g.dispose();g.dispose()
 assert.equal(freed,resources.size);assert.equal(g.children.length,0)
})

test('all six event bays and the name stand proud of the cladding in the exterior witness',t=>{
 const g=setup(t),all=view(g,-1746.4,335.34,.2,0)
 const board=all.find(m=>m.material.name==='venue:marquee')
 const q=board.geometry.getAttribute('position'),uv=board.geometry.getAttribute('uv')
 const here=p(-1746.4,1.69,335.34),a=p(),b=p(),c=p()
 const seen=Array(6).fill(0),signs=[]
 for(let i=0;i<q.count;i+=4){
   a.fromBufferAttribute(q,i);b.fromBufferAttribute(q,i+2)
   c.lerpVectors(a,b,.5)
   if(c.y<5)continue
   const dir=c.clone().sub(here)
   const hit=ray(all,here,dir)
   if(hit?.object!==board||hit.point.distanceTo(c)>.05)continue
   if(c.y>30)signs.push(c.x)
   else seen[Math.floor(uv.getX(i)*6)]++
 }
 console.log({visiblePanels:seen,visibleSignSegments:signs.length})
 assert.ok(seen.every(n=>n>=3)&&signs.length>=15)
})
