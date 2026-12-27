import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {Matrix4,Raycaster,Texture,Vector3} from 'three'
import {CityIndex,contains} from '../src/world/index.ts'
import {napePreload,selectView} from '../src/world/district.ts'
import {gradedRoads,makeKernel} from '../src/world/street.ts'
import {distance,projectToSegment} from '../src/world/types.ts'
import {Avenue} from '../src/render/avenue.ts'
import {Faces} from '../src/render/geometry.ts'
import {createFerreiraStation} from '../src/roma/ferreira-station.ts'
import {islands} from '../src/roma/ferreira-stops.ts'
import {Physics} from '../src/sim/physics.ts'

const map=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const city=new CityIndex(map),h=gradedRoads(map.roads)
const view=selectView(city,h,{x:-877,z:-353,id:1})
const {district:d,altitude:alt}=view
const station=createFerreiraStation(napePreload(city,h).scenery)
const tex=new Texture()
tex.userData.sharedSurface=true
const finish={color:tex,normal:tex,arm:tex}
const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
const ave=new Avenue(view,kernel,{road:finish,slab:finish,walk:finish})
station.update(new Vector3(-880,1.62,-350),.31,.53)
station.updateMatrixWorld(true);ave.updateMatrixWorld(true)
after(()=>{station.dispose();ave.dispose();tex.dispose()})
const asphalt=ave.children.find(m=>m.material?.name==='Basalt aggregate')
const pads=station.getObjectByName('M172 · islands')
const stripes=ave.getObjectByName('furniture-stripe')
const down=(x,z)=>new Raycaster(new Vector3(x,.06,z),new Vector3(0,-1,0),0,.092)
const floor=(x,z)=>down(x,z).intersectObjects([asphalt,pads],false)[0]
const paints=Array.from({length:stripes.count},(_,i)=>{
 const m=new Matrix4()
 stripes.getMatrixAt(i,m)
 const at=(u,v)=>{const p=new Vector3(u,0,v).applyMatrix4(m);return [p.x,p.z]}
 const [x,z]=at(0,0)
 return {x,z,y:m.elements[13],at,w:distance(at(0,0),at(1,0)),depth:distance(at(0,0),at(0,1))}
})
const ways=[408,409,411,412,413,414].map(n=>d.paths.find(p=>p.id===1060223000+n))
function axis(p){
 const a=p.points[0],b=p.points.at(-1),length=distance(a,b)
 const u=(b[0]-a[0])/length,v=(b[1]-a[1])/length
 const along=({x,z})=>(x-a[0])*u+(z-a[1])*v
 const offset=({x,z})=>(z-a[1])*u-(x-a[0])*v
 return {along,offset,length,u,v}
}
test('the six island walks have a single zebra each, spanning eight service crossings without painting onto a kerb',()=>{
 const failed=[],all=new Set()
 for(const p of ways){
   const {along,offset,length,u,v}=axis(p)
   // DSAT Fig 4-22 puts the long side parallel to the carriageway. At
   // opposing bus lanes use the common axis of the two directions.
   const lane=p.nodes.slice(1,-1).map(n=>{
     const road=d.roads.find(r=>r.nodes.includes(n)&&r.nodes.at(-1)!==n)
     const i=road.nodes.indexOf(n),a=road.points[Math.max(0,i-1)],b=road.points[i+1]
     const dx=b[0]-a[0],dz=b[1]-a[1],s=Math.sign(u*dz-v*dx)/distance(a,b)
     return [dx*s,dz*s]
   })
   const sum=lane.reduce((a,b)=>[a[0]+b[0],a[1]+b[1]],[0,0])
   const bearing=Math.atan2(sum[1],sum[0])
   const dx=Math.cos(bearing),dz=Math.sin(bearing)
   const bars=paints.filter(t=>Math.abs(offset(t))<.04&&along(t)>0&&along(t)<length&&t.w>=2.7&&t.depth>.35)
     .sort((a,b)=>along(a)-along(b))
   console.log({way:p.id,bars:bars.length})
   if(bars.length<4*(p.nodes.length-2)){failed.push(p.id);continue}
   for(const [j,t] of bars.entries()){
     assert.ok(!all.has(t)&&Math.abs(t.y-.003)<.0001)
     all.add(t)
     const [x,z]=t.at(1,0)
     assert.ok(Math.abs((x-t.x)*dz-(z-t.z)*dx)<.0001,'skew '+p.id)
     assert.ok(Math.abs(t.w-4)<1e-4&&Math.abs(t.depth-.5)<1e-4)
     if(j){
       const prev=bars[j-1],gap=Math.abs((t.x-prev.x)*dz-(t.z-prev.z)*dx)-.5
       assert.ok(Math.abs(gap-.5)<1e-4,'missing or double bar '+p.id+' '+gap)
     }
     for(const l of [-.5,0,.5])for(const w of [-.5,0,.5]){
       const a=t.at(l,w)
       assert.ok(!Object.values(islands).some(q=>contains(...a,q)),'paint on island '+a)
       assert.ok(floor(...a)?.object===asphalt,'no asphalt under a white bar '+a)
     }
   }
   for(const [x,z] of p.points.slice(1,-1)){
     assert.ok(bars.some(t=>Math.abs(along(t)-along({x,z}))<.68),'missed road '+[x,z])
   }
 }
 assert.deepEqual(failed,[])
 console.log({bars:all.size})
})

test('the built bus aprons meet all twelve footway ends with no ground slit or pedestrian obstruction',async()=>{
 await Physics.init()
 const physics=new Physics(),missing=[]
 let samples=0
 try{
   physics.replace([...ave.obstacles,...station.colliders])
   for(const p of ways){
     let uncovered=0
     for(const n of [p.nodes[0],p.nodes.at(-1)]){
       assert.ok(d.paths.some(a=>a.id>=1060223401&&a.id<=1060223406&&a.nodes.includes(n)))
     }
     for(let i=1;i<p.points.length;i++){
       const a=p.points[i-1],b=p.points[i],n=Math.ceil(distance(a,b)/.096)
       for(let j=0;j<=n;j++){
         const x=a[0]+(b[0]-a[0])*j/n,z=a[1]+(b[1]-a[1])*j/n
         assert.ok(physics.isClear(x,0,z,.33),'blocked transfer '+[x,z])
         const y=floor(x,z)?.point.y
         if(!(y>=-.014&&y<.025))uncovered++
         samples++
       }
     }
     if(uncovered)missing.push([p.id,uncovered])
   }
 }finally{physics.dispose()}
 console.log({samples,missing})
 assert.deepEqual(missing,[])
})

test('station approach paint stays on the one-way asphalt, leaving the primary road zebra to Avenue',()=>{
 const primary=paints.filter(t=>distance([t.x,t.z],[-906.25,-331.72])<3.49&&Math.abs(t.w-2.74)<.001)
 assert.equal(primary.length,9)
 const approaches=paints.filter(t=>t.x> -891&&t.x< -867&&t.z> -346&&t.z< -337&&Math.abs(t.depth-.5)<.001&&t.w>3&&t.w<3.35)
 assert.equal(approaches.length,2)
 for(const a of approaches){
   for(const q of [-.5,.5])for(const k of [-.5,.5]){
     const [x,z]=a.at(q,k)
     assert.ok(Math.abs(floor(x,z)?.point.y+.008)<1e-6,'line outside lane '+[x,z])
   }
 }
})

test('a missing marker, changed path, altered lane, unconfirmed grade or replacement declines the complete cluster without side effects',async()=>{
 const {paintFerreiraCrossings}=await import('../src/roma/ferreira-crossings.ts')
 const paint=(district,heights=alt,replaced)=>{
   const f=new Faces(),bars=[]
   paintFerreiraCrossings(f,{stripe:(...args)=>bars.push(args)},district,heights,replaced)
   return {f,bars}
 }
 const before=JSON.stringify(d)
 const {f,bars}=paint(d)
 assert.equal(JSON.stringify(d),before)
 assert.equal(bars.length,48)
 assert.ok(f.indices.length>90&&f.indices.length<360&&f.uv.every(Number.isFinite))
 assert.equal(f.xyz.length*2,f.uv.length*3)
 const ids=[1942360497,1942360510,9733896119,9733896120,9740932306,9740932307,9740932308,9740932309]
 const bad=[]
 for(const n of ids)bad.push([{...d,crossings:d.crossings.filter(c=>c.id!==n)}])
 for(const p of ways){
   const shifted=structuredClone(p)
   shifted.points[0][1]-=.04
   bad.push([{...d,paths:d.paths.map(r=>r.id===p.id?shifted:r)}])
 }
 for(const patch of [{bridge:true},{width:4},{oneway:false},{access:''},{layer:1},{kind:'tertiary'}]){
   bad.push([{...d,roads:d.roads.map(r=>r.id===183815523?{...r,...patch}:r)}])
 }
 bad.push([d,new Map(alt).set(9740932307,.18)],[d,alt,820959421],[{...d,paths:d.paths.concat(ways[0])}])
 for(const args of bad){
   const {f,bars}=paint(...args)
   assert.equal(f.xyz.length+f.indices.length+f.uv.length+bars.length,0)
 }
 console.log({guards:bad.length,triangles:f.indices.length/3})
})


test('the nearest stop corners clear the oblique zebras by two metres and the F return ends before the roundabout',async()=>{
 const {paintFerreiraCrossings}=await import('../src/roma/ferreira-crossings.ts')
 const f=new Faces(),lines=[]
 paintFerreiraCrossings(f,{stripe:(x,y,z,w,h,c,angle)=>{
   const u=Math.cos(angle),v=-Math.sin(angle)
   const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[x+a*w/2*u-b*h/2*v,z+a*w/2*v+b*h/2*u])
   lines.push({w,corners})
 }},d,alt)
 const clearance=(a,b)=>Math.min(...a.flatMap(([x,z])=>b.map((p,j)=>projectToSegment(x,z,p,b[(j+1)%b.length]).distance)))
 const bar=lines.filter(q=>q.w===4),stops=lines.filter(q=>q.w<4)
 const margins=stops.map(s=>Math.min(...bar.map(b=>Math.min(clearance(s.corners,b.corners),clearance(b.corners,s.corners)))))
 assert.equal(margins.length,2)
 assert.ok(margins.every(q=>q>=2))
 const ring=d.roads.filter(r=>r.junction==='roundabout'&&r.kind==='primary'&&r.layer===0&&!r.tunnel&&!r.bridge)
 assert.ok(ring.some(r=>r.id===767754170)&&ring.some(r=>r.id===800223643))
 let verge=Infinity
 for(let i=0;i<f.xyz.length;i+=3){
   const x=f.xyz[i],z=f.xyz[i+2]
   for(const r of ring)for(let k=1;k<r.points.length;k++){
     verge=Math.min(verge,projectToSegment(x,z,r.points[k-1],r.points[k]).distance-r.width/2)
   }
 }
 console.log({margins,verge})
 assert.ok(verge>0,'fill on the public roundabout '+verge)
})
