import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Mesh,PerspectiveCamera,Raycaster,Texture,Vector3} from 'three'
import {CityIndex,contains} from '../src/world/index.ts'
import {napePreload,selectView} from '../src/world/district.ts'
import {gradedRoads,makeKernel,ribbonData} from '../src/world/street.ts'
import {projectToSegment} from '../src/world/types.ts'
import {residentWalls} from '../src/city/footprint.ts'
import {Physics} from '../src/sim/physics.ts'
import {Avenue} from '../src/render/avenue.ts'
import {createClubeMilitar} from '../src/roma/clube-militar.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const index=new CityIndex(city),alt=gradedRoads(city.roads)
const {scenery}=napePreload(index,alt),id=205784457
const club=scenery.buildings.find(b=>b.id===id),ring=club.points
const [x,z]=ring[0],len=Math.hypot(ring[8][0]-x,ring[8][1]-z),u=(ring[8][0]-x)/len,v=(ring[8][1]-z)/len
const mid=len/2,at=(s,y,d)=>new Vector3(x+u*s+v*d,y,z+v*s-u*d)
const west=at(mid,1.68,-15),inward=new Vector3(v,0,-u)
const solid='Clube · stucco and colonnade',glass='Clube · recessed glazing',trim='Clube · cornices and shutters'
const close='Clube · carved balusters',light='Clube · gallery lights'
function fixture(t){
 const g=createClubeMilitar(scenery.buildings)
 t.after(()=>g.dispose())
 g.update(west,0,0);g.updateMatrixWorld(true)
 return g
}
function visible(g){const a=[];g.traverseVisible(o=>{if(o instanceof Mesh)a.push(o)});return a}
function cast(g,s,h,d=-1.35,dir=inward){
 const hits=new Raycaster(at(s,h,d),dir,0,10).intersectObjects(visible(g),false)
 assert.ok(hits.length,'missing surface at '+[s,h,d])
 return {depth:hits[0].distance+d,name:hits[0].object.name}
}

test('only the ten-point 975 Praia Grande building is claimed, never its neighbours or a changed source',t=>{
 const snap=JSON.stringify(club),g=fixture(t)
 assert.deepEqual([...g.claimed],[id])
 assert.ok(Math.abs(len-40.50936)<.0001)
 assert.equal(club.height,null)
 assert.equal(club.levels,null)
 assert.equal(g.colliders.length,10)
 assert.equal(JSON.stringify(club),snap)
 const same=createClubeMilitar([club,structuredClone(club)])
 assert.equal(same.children.length,g.children.length)
 assert.equal(same.colliders.length,10);same.dispose()
 const moved=structuredClone(ring);moved[9][1]+=.01
 for(const change of [{pt:'Clube'}, {zh:''},{base:.1},{height:13.9},{heightSource:'height'},{levels:2},{kind:'office'},
   {points:moved},{points:ring.toReversed()},{points:ring.slice(1)}]){
   for(const list of [[{...club,...change}],[club,{...club,...change}]]){
     const invalid=createClubeMilitar(list)
     assert.equal(invalid.claimed.size+invalid.children.length+invalid.colliders.length,0)
     invalid.update(west,1,1);invalid.dispose();invalid.dispose()
   }
 }
 const empty=createClubeMilitar([])
 assert.equal(empty.claimed.size+empty.children.length+empty.colliders.length,0)
 empty.dispose()
})
test('an elevated ten-column gallery, two flights and three hollow archways replace street-level shops',t=>{
 const g=fixture(t)
 for(const sign of [-1,1]){
   for(const p of [6,8.3,12.09,15.88,19.67]){
     const hit=cast(g,mid+sign*p,3.8)
     assert.equal(hit.name,solid)
     assert.ok(hit.depth<.68,'missing column '+[p,sign,hit.depth])
   }
   for(const p of [4.52,10.18,13.99,17.78]){
     const hit=cast(g,mid+sign*p,3.62)
     assert.ok(hit.depth>2.78&&hit.depth<4.7,'blocked gallery '+[p,sign,hit.depth])
   }
   const steps=[.28,.98,1.72].map(h=>cast(g,mid+sign*7.14,h).depth)
   assert.ok(steps[0]>.1&&steps[0]<steps[1]&&steps[1]<steps[2]&&steps[2]>2.1,'stairs '+steps)
   assert.ok(cast(g,mid+sign*4.57,5.82).depth<1)
 }
 assert.ok(cast(g,mid,2.68).depth<.78,'stone parapet at the central bay')
 const entrance=cast(g,mid+.59,3.54)
 assert.equal(entrance.name,glass);assert.ok(entrance.depth>3.2)
 assert.ok(cast(g,mid,5.9).depth<1)
 assert.ok(cast(g,mid,8.6).depth<.8)
})

const margin=(x,z)=>Math.min(...ring.map((p,i)=>projectToSegment(x,z,p,ring[(i+1)%ring.length]).distance))
test('the four north and two south fanlights are real recessed surfaces, with no panel cutting the rear notch',t=>{
 const g=fixture(t)
 for(const [sign,depths] of [[1,[4.96,7.39,9.82,12.25]],[-1,[4.67,6.6]]]){
   for(const d of depths){
     const eye=at(sign>0?-1:len+1,5.1,d+.12)
     const ray=new Raycaster(eye,new Vector3(sign*u,0,sign*v),0,3)
     const [hit]=ray.intersectObjects(visible(g),false)
     assert.equal(hit?.object.name,glass)
     assert.ok(hit.distance>1.4&&hit.distance<1.5)
   }
 }
 const corner=at(2.81,13,15.46)
 assert.equal(contains(corner.x,corner.z,ring),false)
 assert.equal(new Raycaster(corner,new Vector3(0,-1,0)).intersectObjects(visible(g),false).length,0)
 let count=0,tris=0,roof=0,excess=0
 const a=new Vector3(),b=new Vector3(),c=new Vector3()
 for(const obj of visible(g)){
   const p=obj.geometry.attributes.position,idx=obj.geometry.index.array
   assert.ok(obj.geometry.boundingSphere.radius<32)
   for(let i=0;i<p.count;i++){
     const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
     if(!contains(x,z,ring))excess=Math.max(excess,margin(x,z))
     assert.ok(Number.isFinite(x+y+z)&&y>=0)
     roof=Math.max(roof,y);count++
   }
   for(let i=0;i<idx.length;i+=3){
     a.fromBufferAttribute(p,idx[i]);b.fromBufferAttribute(p,idx[i+1]);c.fromBufferAttribute(p,idx[i+2])
     assert.ok(b.sub(a).cross(c.sub(a)).length()>1e-6,'zero-area face')
     tris++
   }
 }
 assert.ok(roof>9.8&&roof<10.1)
 assert.ok(excess<.00005,'maximum float32 overshoot '+excess)
 console.log('Clube envelope',{count,tris,roof,excess})
})
test('Rapier seals the ten boundary walls and leaves the footway and both road ribbons clear',async t=>{
 const g=fixture(t),source=residentWalls([club],g.claimed)[0]
 assert.deepEqual(g.colliders,source.walls.map(w=>({...w,height:7.43})))
 await Physics.init()
 const world=new Physics();t.after(()=>world.dispose())
 const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
 const view=selectView(index,alt,{id:1,x:-712,z:-559})
 const tex=new Texture(),finish={color:tex,normal:tex,arm:tex}
 const avenue=new Avenue(view,kernel,{road:finish,walk:finish,slab:finish,grass:tex},undefined,true)
 t.after(()=>{avenue.dispose();tex.dispose()})
 world.replace([...g.colliders,...avenue.obstacles])
 for(const [i,[x,z]] of ring.entries()){
   const [a,b]=ring[(i+1)%ring.length],length=Math.hypot(a-x,b-z)
   // The original OSM ring runs opposite to the normalized collision ring.
   const inward=new Vector3((z-b)/length,0,(a-x)/length)
   const center=new Vector3((x+a)/2,0,(z+b)/2),point=(d,h=0)=>center.clone().addScaledVector(inward,d).setY(h)
   assert.equal(world.isClear(...center.toArray()),false)
   assert.equal(world.isClear(...point(-.85).toArray()),true)
   assert.equal(contains(point(-.85).x,point(-.85).z,ring),false)
   assert.ok(Math.abs(world.sight(point(-1.3,1.63),point(1.3,1.63))-1.29)<.012)
   assert.ok(Math.abs(world.sight(point(1.3,1.63),point(-1.3,1.63))-1.17)<.012)
 }
 for(const p of [0,6,7.14,8.3,13.99,17.78]){
   for(const car of [undefined,{width:1.84,length:4.1,yaw:Math.atan2(inward.x,inward.z)}]){
     const shift=world.move(at(mid+p,0,-3),inward.clone().multiplyScalar(5),undefined,car)
     assert.ok(shift.x*inward.x+shift.z*inward.z<(car?1:2.7))
   }
 }
 for(let s=0;s<=len;s+=.1)assert.equal(world.isClear(...at(s,0,-1).toArray()),true)
 const ids=[710263096,710263097,714482014],clearances=[]
 let samples=0
 for(const id of ids){
   const r=[...view.district.roads,...view.district.paths].find(r=>r.id===id)
   const edges=ribbonData(kernel,r,alt,-r.width/2,r.width/2)
   assert.ok(edges.length>=14)
   let min=Infinity
   for(let i=7;i<edges.length;i+=7)for(const side of [0,3]){
     const a=edges[i-7+side],b=edges[i-5+side],dx=edges[i+side]-a,dz=edges[i+side+2]-b
     const n=Math.ceil(Math.hypot(dx,dz)/.16)
     for(let j=0;j<=n;j++){
       const x=a+dx*j/n,z=b+dz*j/n
       assert.equal(contains(x,z,ring),false)
       min=Math.min(min,margin(x,z));samples++
     }
   }
   clearances.push(min)
 }
 assert.ok(samples>2000&&clearances[0]>3.3&&clearances[1]>4.4&&clearances[2]>10)
 console.log('Clube mapped strip edges',{samples,clearances})
})
test('approach sightlines and weather hold at all ranges without allocating on district changes',t=>{
 const g=fixture(t),res=new Map(),assets=visible(g)
 const window=g.getObjectByName(glass).material,base=g.getObjectByName(solid).material
 const glow=g.getObjectByName(light).material
 const dry=[window.roughness,base.roughness,window.emissiveIntensity,glow.emissiveIntensity]
 for(const m of assets)for(const obj of [m.material,m.geometry]){
   res.set(obj,0);obj.addEventListener('dispose',()=>res.set(obj,res.get(obj)+1))
 }
 for(const eye of [at(-7.1,1.68,-8.95),at(57.2,1.68,4.11)]){
   const camera=new PerspectiveCamera(59,1902/1170,.055,6200)
   const target=at(mid,8.55,.38)
   camera.position.copy(eye);camera.lookAt(target);camera.updateMatrixWorld()
   const projected=target.clone().project(camera)
   assert.ok(Math.abs(projected.x)+Math.abs(projected.y)<.001)
   const ray=new Raycaster(eye,target.clone().sub(eye).normalize())
   assert.ok(ray.intersectObjects(visible(g),false).length>0)
 }
 const costs=[]
 for(const [range,names,ceiling] of [[15,[solid,glass,trim,close,light],26000],[165,[solid,glass,trim,light],11000],[475,[solid,glass],5000]]){
   g.update(at(mid,1.68,-range),0,0)
   const meshes=visible(g)
   assert.deepEqual(meshes.map(m=>m.name),names)
   assert.ok(cast(g,mid,8.6).depth<.8)
   assert.ok(cast(g,mid+4.52,3.61).depth>3)
   assert.ok(cast(g,mid-12.09,3.8).depth<.68)
   const tris=meshes.reduce((n,obj)=>n+obj.geometry.index.count/3,0)
   costs.push({range,draws:meshes.length,tris})
   assert.ok(tris<ceiling,'triangles at '+range+' m = '+tris)
 }
 for(let i=0;i<350;i++){
   g.update(at(mid,1.68,-480),0,0);g.update(west,1,1)
 }
 assert.ok(window.roughness<dry[0]&&base.roughness<dry[1]&&window.emissiveIntensity>dry[2]&&glow.emissiveIntensity>dry[3])
 assert.deepEqual(visible(g),assets)
 assert.equal(res.size,10)
 for(const count of res.values())assert.equal(count,0)
 g.dispose();g.dispose();g.update(west,0,0)
 for(const count of res.values())assert.equal(count,1)
 assert.equal(g.children.length+g.colliders.length,0)
 console.log('Clube ranges',costs)
})
