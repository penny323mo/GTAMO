import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Box3,Vector3} from 'three'
import {coastIds,createCoastDistrict} from '../src/roma/coast-district.ts'
import {coastSurface} from '../src/roma/coast-surface.ts'
import {Physics} from '../src/sim/physics.ts'
import {CityIndex} from '../src/world/index.ts'
import {surface,gradedRoads} from '../src/world/street.ts'

const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const ids=[231068755,376509790,346900285,1024726900,1024726904,1024726905,1024726906,1024726907,1024726908]
const buildings=city.buildings.filter(b=>ids.includes(b.id)),campus=new CityIndex(city).select(0,295,297,135)
const heights=gradedRoads(campus.roads)
const near=new Vector3(-184,1.68,311)
function metrics(g,visible=true){
 const seen=new Set(),geos=new Set(),mats=new Set()
 let triangles=0,draws=0,bytes=0
 g[visible?'traverseVisible':'traverse'](o=>{
   if(!o.isMesh)return
   draws++
   const a=o.geometry
   triangles+=(o.count??1)*(a.index?.count??a.attributes.position.count)/3
   if(!geos.has(a)){
     geos.add(a)
     bytes+=(a.index?.array.byteLength??0)+Object.values(a.attributes).reduce((s,x)=>s+x.array.byteLength,0)
     assert.ok(a.attributes.normal&&a.attributes.position)
   }
   if(o.instanceMatrix)bytes+=o.instanceMatrix.array.byteLength+(o.instanceColor?.array.byteLength??0)
   const m=o.material
   assert.equal(m.fog,true,'world owns atmospheric falloff')
   mats.add(m)
   for(const t of Object.values(m))if(t?.isTexture&&!seen.has(t)){
     seen.add(t)
     bytes+=Math.ceil(t.image.width*t.image.height*4*(t.generateMipmaps?4/3:1))
   }
 })
 return {draws,triangles,bytes,geos,mats,textures:seen}
}
const box=(g,key)=>{
 const o=g.getObjectByName('coast:'+key)
 assert.ok(o,'missing '+key)
 return new Box3().setFromObject(o)
}
test('nine real footprints, immutable inputs and residents outside the 220 m query',()=>{
 assert.deepEqual([...coastIds].sort(),[...ids].sort())
 assert.equal(buildings.length,ids.length)
 const snapshot=JSON.stringify(buildings)
 const ref=createCoastDistrict(buildings)
 for(const input of [[],[...buildings,...buildings],[{...buildings[0],points:[[NaN,0]]}]]){
   const g=createCoastDistrict(input)
   assert.deepEqual(g.colliders,ref.colliders)
   assert.equal(metrics(g,false).triangles,metrics(ref,false).triangles)
   g.dispose()
 }
 assert.equal(JSON.stringify(buildings),snapshot)
 for(const b of buildings){
   if(b.id===231068755)continue
   const a=box(ref,String(b.id))
   for(const [x,z] of b.points){
     assert.ok(x>=a.min.x-.04&&x<=a.max.x+.04&&z>=a.min.z-.04&&z<=a.max.z+.04,String(b.id))
   }
 }
 ref.dispose()
})
test('twenty-metre original figure and radial lotus keep mapped position through 1 km',()=>{
 const g=createCoastDistrict(buildings)
 const site=buildings.find(b=>b.id===231068755)
 const [x,z]=[0,1].map(d=>site.points.reduce((n,p)=>n+p[d],0)/site.points.length)
 for(const [id,d] of [['figure',30],['silhouette',1000]]){
   g.update(new Vector3(x,2,z-d),0,0)
   assert.equal(g.getObjectByName('coast:'+id).visible,true)
   const a=box(g,id)
   assert.ok(Math.abs(a.max.y-32)<.04&&Math.abs(a.min.y-12)<.04,'32 m overall, 20 m figure')
   assert.ok(a.min.x<x-1.8&&a.max.x>x+1.8&&a.min.z<z-1.2&&a.max.z>z+1.2)
   assert.ok(Math.abs((a.max.x+a.min.x)/2-x)<.5&&Math.abs((a.max.z+a.min.z)/2-z)<.5)
   const m=metrics(g)
   if(d===1000)assert.ok(m.triangles>500&&m.triangles<5200&&m.draws<=4,JSON.stringify(m))
   else assert.ok(m.triangles>10000)
 }
 const a=box(g,'lotus')
 assert.ok(a.min.x<x-8.8&&a.max.x>x+8.8&&a.max.y>7)
 g.dispose()
})
test('recreation zones, piers, sails and point of interest occupy their surveyed strips',()=>{
 const g=createCoastDistrict(buildings)
 for(const [id,x,z,h] of [['slides',-80,271,6],['play',84,273,2],['gateball',118.9,271.96,.25],['roller',144.85,272.17,.7],['ball',193.88,271.52,3],['pier',167.5,302.62,.9],['tram',117,253,2],['star',224,345,2]]){
   const a=box(g,id)
   assert.ok(a.min.x<x&&a.max.x>x&&a.min.z<z&&a.max.z>z&&a.max.y>=h,id+' '+JSON.stringify(a))
 }
 for(const o of g.colliders)assert.ok(Number.isFinite(o.x+o.z+o.width+o.depth+o.height+o.yaw)&&o.width>0&&o.depth>0&&o.height>0&&o.z>246)
 assert.ok(g.colliders.length>=45&&g.colliders.length<340,String(g.colliders.length))
 g.dispose()
})
test('surface joins actual OSM west bank to the footbridge without filling the sea',()=>{
 const terrain=(x,z)=>surface(campus,heights,x,z,0).kind
 for(const x of [-199,-191,-180,-175]){
  assert.equal(terrain(x,299),'sea')
  assert.equal(coastSurface(x,299),undefined)
 }
 assert.equal(coastSurface(24,-10.56),undefined)
 assert.equal(coastSurface(0,320),undefined)
 assert.equal(coastSurface(-185.50,322),.04)
 for(let z=253;z<=336;z+=.25){
  const x=-185.7+.004*(z-250),deck=coastSurface(x,z)
  assert.ok(deck!==undefined||terrain(x,z)==='land','reachable '+x+','+z)
  if(deck!==undefined)assert.ok(deck>=0&&deck<.1)
 }
 for(let z=285;z<313;z+=.5){
  const x=-185.6
  assert.ok(Number.isFinite(coastSurface(x,z)))
  assert.equal(coastSurface(x+5,z),undefined)
 }
})
test('Rapier walks from shore through centreline, stops at rails and hall, follows sea edge',async()=>{
 await Physics.init()
 const g=createCoastDistrict(buildings),p=new Physics()
 try{
   p.replace(g.colliders)
   const walk=(x,z,dx,dz,steps)=>{
    const pos={x,y:.04,z}
    for(let i=0;i<steps;i++){
      const q=p.move(pos,{x:dx,y:0,z:dz})
      pos.x+=q.x;pos.z+=q.z
    }
    return pos
   }
   const entry=walk(-185.66,255,.0004,.1,950)
   assert.ok(entry.z>336&&entry.z<341,JSON.stringify(entry))
   const rail=walk(-185.56,308,.1,0,90)
   assert.ok(rail.x>-184.4&&rail.x<-182.4,JSON.stringify(rail))
   for(const r of [183820725,770557470]){
     const path=city.paths.find(a=>a.id===r).points
     for(let i=1;i<path.length;i++){
       const [ax,az]=path[i-1],[bx,bz]=path[i],n=Math.ceil(Math.hypot(bx-ax,bz-az)*4)
       for(let j=0;j<=n;j++){
         const x=ax+(bx-ax)*j/n,z=az+(bz-az)*j/n
         if(z>=250)assert.ok(p.isClear(x,.04,z),'footway '+r+' blocked at '+x+','+z)
       }
     }
   }
 }finally{g.dispose();p.dispose()}
})
test('weather updates, finite normals, metrics and disposal remain bounded through every zone',()=>{
 const g=createCoastDistrict(buildings)
 g.update(near,0,0)
 const all=metrics(g,false)
 assert.ok(all.bytes<16*1024*1024,String(all.bytes))
 let gold=false,lit=false,wet=false
 const start=new Map()
 for(const m of all.mats)start.set(m,[m.roughness,m.emissiveIntensity])
 for(const a of all.geos){
   assert.ok(a.attributes.position.array.every(Number.isFinite)&&a.attributes.normal.array.every(Number.isFinite))
   if(a.index)assert.ok(a.index.array.every(n=>n<a.attributes.position.count))
 }
 const c=new Vector3()
 for(let i=0;i<90;i++){
   c.set(-215+i*5.2,1.63,278+Math.cos(i/7)*36)
   g.update(c,1,1)
   const m=metrics(g)
   assert.ok(m.triangles<=155000&&m.draws<=32,JSON.stringify(m))
 }
 for(const m of all.mats){
   if(m.metalness>.48)gold=true
   const [r,l]=start.get(m)
   if(m.emissiveIntensity>l+.35)lit=true
   if(m.roughness<r-.05)wet=true
 }
 assert.ok(gold&&lit&&wet)
 const used=[...all.geos,...all.mats,...all.textures]
 let freed=0
 for(const q of used)q.addEventListener('dispose',()=>freed++)
 g.dispose();g.update(near,0,0);g.dispose()
 assert.equal(freed,used.length)
 assert.equal(g.children.length,0)
 assert.equal(g.colliders.length,0)
})
test('visible bridge has clear headroom and no stray armouring stones on the walk',async()=>{
 const {Raycaster}=await import('three')
 const g=createCoastDistrict([])
 g.update(near,0,0);g.updateMatrixWorld(true)
 const q=g.getObjectByName('coast:quay'),rays=new Raycaster()
 for(let z=264;z<=336;z+=.4)for(const x of [-186.4,-185.6,-184.8]){
   rays.set(new Vector3(x,2,z),new Vector3(0,-1,0))
   const hit=rays.intersectObject(q,true)[0]
   assert.ok(!hit||hit.point.y<.04,'stone at '+x+','+z+' y='+hit?.point.y)
 }
 g.dispose()
})
test('intermediate skyline retains road-facing buildings and park outside the detail bands',()=>{
 const g=createCoastDistrict([])
 const far=g.getObjectByName('coast:shoreline-outline')
 const ref=far.children[0].geometry.index
 for(const z of [115,116,112,128,104,132]){
  g.update(new Vector3(40,104,z),0,0)
  const proxy=far.children[0]
  assert.equal(proxy.geometry.index,ref)
  assert.ok(far.visible&&proxy.visible&&proxy.geometry.drawRange.count>200)
 }
 g.update(new Vector3(61,1.75,312),0,0)
 assert.ok(metrics(g).draws<=32)
 g.dispose()
})
test('full shore visibility sweep catches overlaps between street detail bands',()=>{
 const g=createCoastDistrict([]),p=new Vector3()
 const weights=g.children.map(q=>metrics(q,false))
 let calls=0,triangles=0
 for(let x=-260;x<=245;x+=2)for(let z=230;z<=451;z+=3){
   g.update(p.set(x,1.65,z),.5,.5)
   let n=0,d=0
   for(let j=0;j<weights.length;j++)if(g.children[j].visible){
     n+=weights[j].triangles
     d+=weights[j].draws
   }
   assert.ok(d<=32&&n<=155000,'overlap at '+x+','+z+' draws '+d+' triangles '+n)
   calls=Math.max(calls,d);triangles=Math.max(triangles,n)
 }
 console.log('18,722 grid positions, conservative peak draws',calls,'triangles',triangles)
 g.dispose()
})
