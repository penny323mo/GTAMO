import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Raycaster,Texture,Vector3} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {gradedRoads,makeKernel,ribbonData,surface} from '../src/world/street.ts'
import {selectView} from '../src/world/district.ts'
import {Avenue} from '../src/render/avenue.ts'
import {freeGroup} from '../src/render/geometry.ts'
import {Physics} from '../src/sim/physics.ts'
import {createPresidentHotel} from '../src/roma/president-hotel.ts'
import {projectToSegment} from '../src/world/types.ts'
import {presidenteStop} from '../src/roma/presidente-stop.ts'

const map=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const city=new CityIndex(map),alt=gradedRoads(map.roads)
const {district:d,altitude:a}=selectView(city,alt,{id:1,x:-479,z:-262})
const marker=d.stops.find(m=>m.id===2165428218),drive=d.roads.find(r=>r.id===754941113)
const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
const x=-489.89,z=-306.25,eye=new Vector3(-493.6,1.57,-307.65)
function build(t){
 const s=presidenteStop(d,a,[])
 assert.ok(s)
 t.after(()=>freeGroup(s.root))
 s.root.updateMatrixWorld()
 return s
}
test('M159 preserves the source point and safely omits unsupported placement data',t=>{
 assert.equal(surface(d,a,...marker.p,0).kind,'road')
 assert.equal(surface(d,a,-491.66,-301.47,0).kind,'road')
 assert.equal(surface(d,a,x,z,0).kind,'land')
 const before=JSON.stringify(d)
 const s=build(t)
 assert.equal(s.root.name,'M159 · 總統酒店')
 assert.ok(s.obstacles.length>=2&&s.obstacles.length<=4)
 assert.equal(JSON.stringify(d),before)
 const changed=(arr,fn)=>arr.map(r=>r===drive?fn(r):r)
 for(const row of [
   {...d,stops:d.stops.filter(m=>m!==marker)}, {...d,stops:[...d.stops,marker]},
   ...[{p:[-489.89,-300.22]},{pt:'Other'},{zh:'其他'}].map(q=>({...d,stops:[{...marker,...q}]})),
   {...d,roads:[...d.roads,drive]},
   ...[{width:4.2},{kind:'primary'},{bridge:true},{oneway:false},{layer:1},{nodes:[-1,0]},
     {points:[drive.points[0],[-467.38,-304.11]]}].map(q=>({...d,roads:changed(d.roads,r=>({...r,...q}))})),
   {...d,roads:d.roads.map(r=>r.id===819061603?{...r,width:13.35}:r)},
   {...d,buildings:d.buildings.filter(b=>b.id!==205784478)},
   {...d,buildings:d.buildings.map(b=>b.id===205784478?{...b,points:b.points.slice(1)}:b)},
   {...d,roads:[...d.roads,{...drive,id:1,points:[[x-25,z],[x+25,z]]}]},
   {...d,paths:[...d.paths,{...drive,id:1,points:[[x,z-25],[x,z+25]]}]}
 ])assert.equal(presidenteStop(row,a,[]),undefined)
 assert.equal(presidenteStop(d,new Map(a).set(drive.nodes[1],.2),[]),undefined)
 assert.equal(presidenteStop(d,a,[{x:x+1.23,z,width:3,depth:.29,height:.6,yaw:0}]),undefined)
})

test('all pole fittings and both signs clear the true WASM edges and have solid normals',t=>{
 const s=build(t)
 const strips=[819061603,754941113].map(id=>{
  const r=d.roads.find(q=>q.id===id)
  const b=ribbonData(kernel,r,a,-r.width/2,r.width/2)
  return [b[0],b[2],b[7],b[9]]
 })
 let count=0,high=0,clearance=Infinity
 const spatial=[],v=new Vector3(),u=new Vector3(),w=new Vector3()
 s.root.traverse(m=>{
   if(!m.isMesh)return
   const g=m.geometry,p=g.attributes.position,n=g.attributes.normal
   assert.ok(n&&g.index)
   const bounds=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity]
   for(let j=0;j<p.count;j++){
     v.fromBufferAttribute(p,j).applyMatrix4(m.matrixWorld)
     assert.ok(Number.isFinite(v.x+v.y+v.z)&&u.fromBufferAttribute(n,j).length()>.97)
     for(const [ax,az,bx,bz] of strips){
       const q=projectToSegment(v.x,v.z,[ax,az],[bx,bz])
       assert.ok(v.z<q.z,'fitting in traffic')
       clearance=Math.min(clearance,q.distance)
     }
     v.toArray().forEach((p,i)=>{bounds[i]=Math.min(bounds[i],p);bounds[i+3]=Math.max(bounds[i+3],p)})
     high=Math.max(high,v.y)
   }
   for(let i=0;i<g.index.count;i+=3){
     v.fromBufferAttribute(p,g.index.getX(i));u.fromBufferAttribute(p,g.index.getX(i+1));w.fromBufferAttribute(p,g.index.getX(i+2))
     assert.ok(u.sub(v).cross(w.sub(v)).length()>1e-9)
   }
   spatial.push(bounds)
   count+=g.index.count/3
 })
 assert.ok(high>2.75&&high<3.58&&clearance>.12)
 assert.ok(count>350&&count<3400)
 assert.ok(spatial.length>=2&&spatial.length<=3)
 const hit=(from,y)=>new Raycaster(new Vector3(x+from,y,z),new Vector3(-Math.sign(from),0,0),0,2).intersectObject(s.root,true)[0]
 for(const side of [-1,1]){
   const b=hit(side,2.87)
   assert.ok(b.object.material.map&&b.uv)
   assert.ok(hit(side,1.2).distance<.87,'drum')
   assert.ok(hit(side,.5).distance>.885,'mast')
 }
 console.log('M159 triangles, top and minimum edge distance',count,high,clearance)
})

test('complete hotel drive, crossing, approach, door and both sides of the pole remain accessible',async t=>{
 await Physics.init()
 const world=new Physics(),s=build(t),hotel=createPresidentHotel(d.buildings)
 t.after(()=>{world.dispose();hotel.dispose()})
 const finish={color:new Texture(),arm:new Texture(),normal:new Texture()}
 const street=new Avenue({id:1,x:-479,z:-262,district:d,altitude:a},kernel,{road:finish,slab:finish,walk:finish})
 t.after(()=>street.dispose())
 assert.equal(street.getObjectByName('Streetscape').stops.filter(i=>i.marker.id===2165428218).length,0)
 const integrated=street.getObjectByName(s.root.name)
 if(integrated)assert.equal(street.obstacles.filter(o=>o.x===x&&o.z===z).length,s.obstacles.length)
 world.replace([...street.obstacles,...hotel.colliders,...(integrated?[]:s.obstacles)])
 assert.ok(!world.isClear(x,0,z))
 for(const delta of [-1.2,1.2])assert.ok(world.isClear(x+delta,0,z))
 let samples=0,sweeps=0
 for(const id of [754941111,754941113,754941114,819061603]){
   const r=d.roads.find(r=>r.id===id)
   for(let i=1;i<r.points.length;i++){
     const [ax,az]=r.points[i-1],[bx,bz]=r.points[i],dx=bx-ax,dz=bz-az,l=Math.hypot(dx,dz),n=Math.ceil(l/.14)
     for(let k=0;k<=n;k++){
       if(Math.abs(ax+k/n*dx-x)>24)continue
       for(const u of [-r.width/2,0,r.width/2]){
         const px=ax+dx*k/n-u*dz/l,pz=az+dz*k/n+u*dx/l
         assert.ok(world.isClear(px,0,pz,.38),'blocked '+[id,px,pz]);samples++
       }
     }
     if(id!==819061603){
       const m=world.move({x:ax,y:0,z:az},{x:dx,y:0,z:dz},undefined,
         {width:1.86,length:4.38,roof:1.79,yaw:Math.atan2(dx,dz)})
       assert.ok(Math.hypot(m.x-dx,m.z-dz)<.015,'sweep '+id+' '+i)
       sweeps++
     }
   }
 }
 for(let i=-5.4;i<=5.4;i+=.18)for(let j=-305.45;j< -289;j+=.23)assert.ok(world.isClear(-479.09+i,0,j,.38))
 for(let i=-492.4;i<=-491.5;i+=.1)for(let j=-309.5;j<=-302;j+=.12)assert.ok(world.isClear(i,0,j,.38))
 assert.ok(samples>1900&&sweeps>=10)
 console.log('M159 road samples and sweeps',samples,sweeps)
})

test('the M159 label reads from both sides, uses one atlas, and returns without allocating after rain',t=>{
 const s=build(t),resources=new Map()
 const record=v=>{if(v&&!resources.has(v)){resources.set(v,0);v.addEventListener('dispose',()=>resources.set(v,resources.get(v)+1))}}
 s.root.traverse(o=>{if(o.isMesh){record(o.geometry);record(o.material);record(o.material.map)}})
 const signs=s.root.getObjectByName('M159 · signs')
 assert.ok(signs.material.map)
 const dry=signs.material.roughness
 const visible=()=>{const ids=[];s.root.traverseVisible(o=>{if(o.isMesh)ids.push(o.uuid)});return ids}
 s.update(eye,0,0)
 const near=visible()
 for(let i=0;i<10;i++){
   s.update({x:-620,z},1,1)
   assert.ok(visible().length>0&&visible().length<near.length)
   assert.ok(signs.material.roughness<dry)
   s.update(eye,0,0);assert.deepEqual(visible(),near)
 }
 freeGroup(s.root)
 for(const n of resources.values())assert.equal(n,1)
})

// A recording surface checks the generated lettering without rasterizing or
// copying a source photograph. Real font shaping and legibility need WebKit.
test('M159 lettering, station code and plate region face readers on both approaches',t=>{
 const text=[]
 const ctx={fillText(label){text.push(label)},fill(){},beginPath(){},arc(){},fillRect(){},roundRect(){}}
 const original=Object.getOwnPropertyDescriptor(globalThis,'document')
 let surfaces=0
 Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement(tag){
   assert.equal(tag,'canvas');surfaces++
   return {getContext(key){assert.equal(key,'2d');return ctx}}
 }}})
 try{
   const s=build(t),m=s.root.getObjectByName('M159 · signs')
   assert.equal(surfaces,1)
   assert.ok(m.material.map.isCanvasTexture)
   assert.deepEqual(text.filter(line=>line).map(line=>line.replaceAll(' ','')),
     ['總統酒店','HOTELPRESIDENTE','巴士站','3A','8','12','23','65','102','MT1','MT2','MT5','N1B','M159'])
   for(const side of [-1,1]){
     const read=(right,y)=>new Raycaster(new Vector3(x+side,y,z-side*right),new Vector3(-side,0,0),0,2).intersectObject(m,false)[0].uv
     const a=read(-.13,2.89),b=read(.13,2.89)
     assert.ok(a.x<.5&&b.x>.5&&a.y>.25&&a.y<1)
     assert.ok(read(0,3.09).y>read(0,2.76).y)
     assert.ok(read(0,2.417).y<.24)
   }
 }finally{
   if(original)Object.defineProperty(globalThis,'document',original)
   else delete globalThis.document
 }
})

test('other installed furniture prevents a duplicate M159 even when the marker is streamed again',t=>{
 const {obstacles}=build(t)
 assert.equal(presidenteStop(d,a,obstacles),undefined)
 for(const [i,dx,dz] of [[2,12,6],[3,-43,-4],[4,117,20],[5,-190,-25]]){
   const view=selectView(city,alt,{id:i,x:x+dx,z:z+dz})
   const g=presidenteStop(view.district,view.altitude,[])
   assert.ok(g)
   assert.deepEqual(g.obstacles,obstacles)
   freeGroup(g.root)
 }
 const far=selectView(city,alt,{id:6,x:4,z:4})
 assert.equal(presidenteStop(far.district,far.altitude,[]),undefined)
})
