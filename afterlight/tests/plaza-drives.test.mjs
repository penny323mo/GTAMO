import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Raycaster,Texture,Vector3} from 'three'
import {createPlaza} from '../src/roma/plaza.ts'
import {CityIndex} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads,makeKernel,surface} from '../src/world/street.ts'
import {Avenue} from '../src/render/avenue.ts'
import {Faces} from '../src/render/geometry.ts'
import {Physics} from '../src/sim/physics.ts'

const map=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const alt=gradedRoads(map.roads)
const {resident}=napePreload(new CityIndex(map),alt)
const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
const tex=new Texture()
tex.userData.sharedSurface=true
const surfaceMap={color:tex,arm:tex,normal:tex}
const street=new Avenue(resident,kernel,{walk:surfaceMap,road:surfaceMap,slab:surfaceMap},708078919,true)
const park=createPlaza()
park.update(new Vector3(-185,1.67,0),.1,.08,0)
park.updateMatrixWorld(true);street.updateMatrixWorld(true)
after(()=>{park.dispose();street.dispose();tex.dispose()})
const ways=resident.district.roads,way=id=>ways.find(r=>r.id===id)
const approaches=[347053167,347053168,347053169,347053170].map(way)
const grades=[347053164,347053157,347053152,347053161].map(way)
const paths=park.getObjectByName('park · calçada'),grass=park.getObjectByName('park · lawns')
const iron=park.getObjectByName('park · railings and furniture')
const down=(x,z,y=1)=>new Raycaster(new Vector3(x,y,z),new Vector3(0,-1,0),0,5)
const xz=([x,z],[u,v],f,l=0)=>{
 const length=Math.hypot(u-x,v-z)
 return [x+(u-x)*f-(v-z)*l/length,z+(v-z)*f+(u-x)*l/length]
}
const line=(r,i,f,offset)=>xz(r.points[i-1],r.points[i],f,offset)
const length=r=>Math.hypot(r.points[1][0]-r.points[0][0],r.points[1][1]-r.points[0][1])
const margin=(x,z,o)=>{
 const dx=x-o.x,dz=z-o.z,c=Math.cos(o.yaw),s=Math.sin(o.yaw)
 return Math.hypot(Math.max(0,Math.abs(dx*c-dz*s)-o.width/2),Math.max(0,Math.abs(dx*s+dz*c)-o.depth/2))
}
test('pale paving and border stones never cover the four mapped turning lanes',()=>{
 const blocked=[],obstacles=[...street.obstacles,...park.colliders]
 let total=0
 for(const r of approaches){
   assert.equal(r.layer,0);assert.equal(r.oneway,true);assert.equal(r.width,3.8)
   let bad=0
   for(let i=1;i<r.points.length;i++)for(let j=0;j<83;j++){
     const [x,z]=line(r,i,j/83)
     assert.ok(obstacles.every(o=>margin(x,z,o)>1.89),'obstruction on '+[r.id,x,z])
     for(const off of [-1.84,0,1.84]){
       const [u,v]=line(r,i,j/83,off)
       const hit=down(u,v,.205).intersectObjects([paths,iron,grass],false)[0]
       if(hit&&hit.point.y>-.0081)bad++
       total++
     }
   }
   if(bad)blocked.push([r.id,bad])
 }
 console.log({lanes:approaches.length,total,blocked})
 assert.deepEqual(blocked,[])
})
test('the two side walks bend into the park around all four ramp heads and stay open to the connector walks',async()=>{
 await Physics.init()
 const sim=new Physics()
 let samples=0
 try{
   sim.replace([...park.colliders,...street.obstacles])
   for(const [x,z] of [[-216.72,-89.21],[-156.97,-89.26],[-216.72,88.64],[-156.97,88.63]]){
     const r=grades.find(g=>g.points.some(p=>p[1]===z))
     const u=r.points.find(p=>p[1]===z)[0]+(x< -185?3.84:-3.84)
     for(let k=0;k<=96;k++){
       const v=z-Math.sign(z)*k*.29
       assert.ok(down(u,v,.08).intersectObject(paths,false)[0],'missing path at '+[u,v])
       assert.ok(sim.isClear(u,0,v,.38),'blocked walk at '+[u,v])
       for(const off of [-.66,.66])assert.ok(sim.isClear(u+off,0,v,.35),'no passing room at '+[u+off,v])
       samples++
     }
   }
   for(const [x,z,end] of [[-211.02,94.01,-215],[-166.41,93.99,-159],[-163.38,-100.87,-159.53],[-209.36,-100.89,-215]]){
     for(let k=0;k<=23;k++){
       const u=x+(end-x)*k/23
       assert.ok(sim.isClear(u,0,z,.36),'access '+[u,z])
       assert.ok(down(u,z,.09).intersectObject(paths,false)[0],'link '+[u,z])
       samples++
     }
   }
 }finally{sim.dispose()}
 console.log({samples})
})
test('the four road grades remain between paired retaining walls without a stone lid or false land at the toe',async()=>{
 await Physics.init()
 const sim=new Physics(),all=[...park.colliders,...street.obstacles]
 try{
   sim.replace(all)
   let samples=0
   for(const [index,r] of grades.entries()){
     const approach=approaches[index]
     assert.ok(r.tunnel&&r.oneway&&r.layer===-1)
     assert.equal(r.nodes.filter(n=>approach.nodes.includes(n)).length,1)
     const [a,b]=r.points
     const yaw=Math.atan2(b[0]-a[0],b[1]-a[1])
     for(let k=1;k<84;k++){
       const f=k/84,y=alt.get(r.nodes[0])*(1-f)+alt.get(r.nodes[1])*f
       const [x,z]=line(r,1,f)
       const measured=surface(resident.district,alt,x,z,y)
       assert.equal(measured.road.id,r.id)
       assert.ok(Math.abs(measured.y-y)<.00001)
       assert.ok(all.every(o=>margin(x,z,o)>1.89),'pinch at '+[r.id,x,z])
       if(k>9&&k<75){
         const d=sim.move({x,y,z},{x:.1*Math.sin(yaw),y:0,z:.1*Math.cos(yaw)},undefined,{width:1.82,length:4.48,yaw})
         assert.ok(Math.hypot(d.x,d.z)>.099,'car collision at '+[x,z])
       }
       for(const side of [-1,1]){
         const [u,v]=line(r,1,f,side*1.82)
         assert.ok(!down(u,v,y+1.8).intersectObjects([grass,iron,paths],false).some(h=>h.point.y>y-.0088),'obstacle over grade '+[u,v])
         if(k>6&&k<78){
           const [wx,wz]=line(r,1,f,side*2.025)
           const hit=down(wx,wz,1.4).intersectObject(iron,false)[0]
           assert.ok(hit&&hit.point.y>.25,'missing guard '+[wx,wz])
           assert.ok(all.some(o=>margin(wx,wz,o)<.1&&o.height>.4),'missing solid rail')
         }
       }
       samples++
     }
   }
   console.log({ramps:grades.length,samples})
 }finally{sim.dispose()}
})
function sheets(){
 const land=new Faces(),sea=new Faces()
 for(const p of resident.district.land)land.polygon(p.points,-.024,2.001)
 sea.polygon([[-20000,-20000],[-20000,20000],[20000,20000],[20000,-20000]],-1.7,10)
 for(const p of resident.district.water)sea.polygon(p.points,-.016,8)
 return [land,sea]
}
function area(f){
 let n=0
 for(let j=0;j<f.indices.length;j+=3){
   const [a,b,c]=f.indices.slice(j,j+3).map(i=>i*3),v=f.xyz
   n+=Math.abs((v[b]-v[a])*(v[c+2]-v[a+2])-(v[c]-v[a])*(v[b+2]-v[a+2]))/2
 }
 return n
}
test('only the four grade footprints are removed from land and low sea planes, retaining UVs and unrelated water',async()=>{
 const {openPlazaDrives}=await import('../src/roma/plaza-drives.ts')
 const [land,sea]=sheets(),old=[area(land),area(sea)]
 const want=grades.reduce((n,r)=>n+length(r)*r.width,0)
 openPlazaDrives(land,sea,ways,alt)
 for(const [i,f] of [land,sea].entries()){
   const loss=old[i]-area(f)
   console.log({loss,want})
   assert.ok(Math.abs(loss-want)<.0001)
   assert.equal(f.xyz.length*2,f.uv.length*3)
   assert.ok(f.uv.every(Number.isFinite))
 }
 const [g,w]=sheets(),before=JSON.stringify([g,w])
 const bad=structuredClone(grades)
 bad[0].points[0][0]+=.1;bad[1].width=4.2;bad[2].oneway=false
 openPlazaDrives(g,w,[...approaches,...bad],alt,bad[3].id)
 assert.equal(JSON.stringify([g,w])===before,true)
})

test('the assembled Avenue exposes each grade rather than the ocean or an uncut pavement',()=>{
 const visible=[...street.children.filter(o=>o.isMesh&&!o.isInstancedMesh),grass,paths,iron]
 let rays=0,error=0
 for(const r of grades){
   const [a,b]=r.nodes.map(n=>alt.get(n))
   for(let j=1;j<53;j++)for(const side of [-1.82,0,1.82]){
     const t=j/53,[x,z]=line(r,1,t,side),y=a+(b-a)*t
     const hit=down(x,z,.035).intersectObjects(visible,false)[0]
     assert.ok(hit,'missing floor '+[x,z])
     error=Math.max(error,Math.abs(hit.point.y-y+.0087))
     rays++
   }
 }
 console.log({rays,error})
 assert.ok(error<.001,'ramp surface difference '+error)
})

test('the full north-to-south walks stay paved between the end crossings, including both bends',async()=>{
 await Physics.init()
 const sim=new Physics()
 let checked=0
 try{
   sim.replace([...park.colliders,...street.obstacles])
   for(const [x,north,south] of [[-216.72,-213.55,-212.75],[-156.97,-161.57,-160.77]]){
     const line=[[x,-145.5],[x,-126],[x*.79+north*.21,-122],[x*.21+north*.79,-115],
       [north,-111],[north,-57],[x*.21+north*.79,-53],[x*.79+north*.21,-46],[x,-42],
       [x,42],[x*.79+south*.21,46],[x*.21+south*.79,53],[south,57],[south,111],
       [x*.21+south*.79,115],[x*.79+south*.21,122],[x,126],[x,145.1]]
     for(let i=1;i<line.length;i++){
       const steps=Math.ceil((line[i][1]-line[i-1][1])/.6)
       for(let j=0;j<steps;j++){
         const [u,v]=xz(line[i-1],line[i],j/steps)
         assert.ok(sim.isClear(u,0,v,.38),'obstacle along walk '+[u,v])
         assert.ok(down(u,v,.07).intersectObject(paths,false)[0],'gap between crossings '+[u,v])
         checked++
       }
     }
   }
 }finally{sim.dispose()}
 console.log({checked})
})
