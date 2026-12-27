import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Raycaster,Vector3} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {Horizon} from '../src/render/horizon.ts'
import {createOneCentral} from '../src/roma/one-central.ts'

const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const index=new CityIndex(city),{scenery}=napePreload(index,new Map())
const block=[192179922,192179923,192179966,192179979,192180002].map(id=>scenery.buildings.find(b=>b.id===id))
const [tower,deck]=block
const trial=new Vector3(-441.785385,.753085,256.093421)
function view(root,camera=trial,night=0,rain=0){
 root.update(camera,night,rain)
 root.updateMatrixWorld()
 const meshes=[]
 root.traverseVisible(o=>{if(o.isMesh)meshes.push(o)})
 return meshes
}
function hit(meshes,x,y,z,dx,dy,dz){
 return new Raycaster(new Vector3(x,y,z),new Vector3(dx,dy,dz).normalize()).intersectObjects(meshes,false)[0]?.point
}

test('One Central remains above its podium as the westbound player enters and leaves the 220 m district',()=>{
 const root=createOneCentral(scenery.buildings)
 const backdrop=new Horizon({buildings:block,roads:[]},undefined,new Set(root.claimed))
 assert.deepEqual([...root.claimed],[tower.id])
 assert.equal(backdrop.visibleBuilding(tower.id),false)
 for(const b of block.slice(1))assert.equal(backdrop.visibleBuilding(b.id),true)
 const near=index.select(-620,294,220,220),far=index.select(-445.5,255,220,220)
 assert.equal(far.buildings.some(b=>b.id===tower.id),false)
 assert.equal(near.buildings.some(b=>b.id===tower.id),true)
 for(const [district,eye] of [[far,trial],[near,new Vector3(-620,2,294)],[far,trial]]){
   backdrop.replace(district)
   const meshes=view(root,eye)
   const roof=(x,z)=>hit(meshes,x,200,z,0,-1,0)?.y
   assert.ok(roof(-740.3,302.3)>139.6,'the old 17 m shell sat underneath the 20.1 m podium')
   assert.ok(roof(-741,327)>roof(-741,285)+5,'sea end of crown rises above the inland end')
   assert.ok(hit(meshes,eye.x,eye.y,eye.z,-740.3-eye.x,100-eye.y,302.3-eye.z))
   assert.equal(roof(-705,271),undefined,'do not replace or extend into the adjoining residence')
   let top=-Infinity
   for(const m of meshes){
     m.geometry.computeBoundingBox()
     top=Math.max(top,m.geometry.boundingBox.max.y)
   }
   assert.ok(Math.abs(top-165.3)<.005,top)
 }
 root.dispose();backdrop.dispose()
})

test('the long bridge view keeps its distant skyline through the old 1750 m cut',()=>{
 const model=createOneCentral(block)
 try{
   assert.ok(city.roads.some(r=>r.id===46510094&&r.bridge))
   for(const [x,z] of [[-2256.098,1174.858],[-2255.85,1179.288],[-2353,1264],[-2124,1096]]){
     assert.equal(view(model,new Vector3(x,8,z),.3,.15).length,2,'no tower near '+[x,z])
   }
 }finally{model.dispose()}
})

test('Only the verified pair permits a claim, and raised walls leave the ground and nearby streets alone',async()=>{
 const before=JSON.stringify(block)
 const shift=b=>({...b,points:b.points.map(([x,z],i)=>[x,z+(i===4?.25:0)])})
 for(const input of [[],[deck],[tower],[tower,shift(deck)],[deck,shift(tower)],
    [deck,{...tower,height:90}],[tower,{...deck,base:2}],[deck,{...tower,levels:16}],
    [deck,{...tower,points:[...tower.points.slice(1),tower.points[0]]}],
    [tower,{...deck,points:deck.points.slice(0,-1)}],[tower,deck,shift(tower)]]){
   const r=createOneCentral(input)
   assert.deepEqual([...r.claimed],[])
   assert.equal(r.colliders.length+view(r).length,0)
   r.dispose()
 }
 const root=createOneCentral([...block,tower,deck])
 assert.equal(JSON.stringify(block),before)
 assert.equal(root.claimed.length,1)
 assert.ok(root.colliders.length>=7&&root.colliders.length<=28)
 for(const wall of root.colliders){
   assert.ok(wall.base>=20.1&&wall.height>0&&wall.height+wall.base<=165.301)
 }
 const meshes=view(root)
 const {Physics}=await import('../src/sim/physics.ts')
 await Physics.init()
 const sim=new Physics()
 sim.replace(root.colliders)
 for(let i=0;i<tower.points.length;i++){
   const [x,z]=tower.points[i],[u,v]=tower.points[(i+1)%tower.points.length]
   const a=(x+u)/2,b=(z+v)/2
   assert.ok(sim.isClear(a,0,b),'ground must be owned by the original block')
   assert.ok(!sim.isClear(a,20.11,b),'base of the tower needs a solid perimeter')
   assert.equal(hit(meshes,a+4,17,b,-1,0,0),undefined)
 }
 for(const road of city.roads.filter(r=>[488299630,488341821,554769591,562896851].includes(r.id))){
   for(const [x,z] of road.points)assert.ok(sim.isClear(x,0,z))
 }
 sim.dispose();root.dispose()
})

test('The street-facing curtain has physical folds at every distance and a closed, sloping cap',()=>{
 const root=createOneCentral(block)
 const [x,z]=tower.points[5],[xx,zz]=tower.points[6]
 const span=Math.hypot(xx-x,zz-z),u=(xx-x)/span,v=(zz-z)/span
 for(const eye of [trial,new Vector3(-640,3,298),new Vector3(-709,3,303)]){
   const meshes=view(root,eye),d=[]
   for(let s=.75;s<span-.75;s+=.38){
     const a=x+s*u-v*5,b=z+s*v+u*5
     const p=hit(meshes,a,78.4,b,v,0,-u)
     assert.ok(p,'open seam near '+s)
     d.push(Math.hypot(a-p.x,b-p.z))
   }
   const peaks=d.filter((h,i)=>h>d[i-1]&&h>d[i+1]&&h-d[i-4]>.13&&h-d[i+4]>.13)
   assert.ok(peaks.length>=7,'flat panel substituted for the folded bays '+peaks.length)
   for(let z=285;z<329;z+=.5){
     const p=hit(meshes,-741,200,z,0,-1,0)
     assert.ok(p&&p.y>150&&p.y<=165.301,'open or overshooting crown near '+z)
   }
 }
 root.dispose()
})

test('The mobile skyline preserves depth and daylight, adds close metalwork, and releases its buffers once',()=>{
 const root=createOneCentral(block),seen=new Set()
 const close=new Vector3(-705,2,326),middle=new Vector3(-601,2,288)
 function cost(eye){
   const meshes=view(root,eye)
   return {draws:meshes.length,triangles:meshes.reduce((sum,m)=>sum+m.geometry.index.count/3,0)}
 }
 const far=cost(trial),mid=cost(middle),near=cost(close)
 assert.ok(far.draws>0&&far.draws<=2&&far.triangles<10000,JSON.stringify(far))
 assert.ok(mid.draws<=3&&mid.triangles>far.triangles)
 assert.ok(near.draws<=4&&near.triangles>mid.triangles&&near.triangles<28000)
 let bytes=0
 const a=new Vector3(),b=new Vector3(),c=new Vector3()
 for(const m of view(root,close)){
   const g=m.geometry,mat=m.material,p=g.attributes.position,n=g.attributes.normal
   assert.ok(g.index&&mat.isMeshStandardMaterial&&mat.depthWrite&&mat.depthTest&&!mat.transparent)
   assert.ok(!mat.fog,'the local fog cut-off would hide this skyline from the junction')
   for(let i=0;i<p.count;i++){
     assert.ok(Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i)))
     assert.ok(p.getY(i)>20.099&&p.getY(i)<=165.301)
     assert.ok(Math.abs(a.fromBufferAttribute(n,i).length()-1)<.001)
   }
   const idx=g.index.array
   for(let i=0;i<idx.length;i+=3){
     a.fromBufferAttribute(p,idx[i]);b.fromBufferAttribute(p,idx[i+1]);c.fromBufferAttribute(p,idx[i+2])
     assert.ok(b.sub(a).cross(c.sub(a)).lengthSq()>1e-14,m.name+' triangle '+i/3)
   }
   for(const item of [g,mat,...Object.values(mat).filter(t=>t?.isTexture)]){
     if(seen.has(item))continue
     seen.add(item)
     if(item.isTexture)bytes+=item.image.data.byteLength
     if(item.isBufferGeometry)bytes+=item.index.array.byteLength+Object.values(item.attributes).reduce((n,a)=>n+a.array.byteLength,0)
   }
 }
 console.log({far,mid,near,bytes})
 assert.ok(bytes<2100000)
 const active=view(root,trial),dry=active.map(m=>[m.material.roughness,m.material.emissiveIntensity])
 view(root,trial,1,1)
 assert.ok(active.some((m,i)=>m.material.roughness<dry[i][0]))
 assert.ok(active.some((m,i)=>m.material.emissiveIntensity>dry[i][1]))
 for(let i=0;i<127;i++)view(root,new Vector3(-721+i*4,2,281),1-i/127,i/127)
 assert.ok(view(root,trial).every((m,i)=>m.geometry===active[i].geometry))
 const released=new Map()
 for(const item of seen)item.addEventListener('dispose',()=>released.set(item,(released.get(item)??0)+1))
 root.dispose();root.dispose()
 assert.equal(released.size,seen.size)
 assert.ok([...released.values()].every(n=>n===1))
 assert.equal(view(root,close).length,0)
})

test('The measured hotel camera sees the tower above the existing MGM frontage, never through it',async()=>{
 const {PerspectiveCamera}=await import('three')
 const {createWestDistrict}=await import('../src/roma/west-district.ts')
 const central=createOneCentral(scenery.buildings),west=createWestDistrict(scenery.buildings)
 const camera=new PerspectiveCamera(59,594/368,.055,6200)
 camera.position.copy(trial)
 camera.lookAt(-445.352751,1.263056,254.638866)
 camera.updateMatrixWorld(true)
 const towerMeshes=view(central),foreground=view(west)
 function sample(x,y){
   const ray=new Raycaster()
   ray.setFromCamera({x:x/594-1,y:1-y/368},camera)
   return ray.intersectObjects([...towerMeshes,...foreground],false)
 }
 const sky=sample(220,240),low=sample(235,385)
 assert.ok(towerMeshes.includes(sky[0].object)&&Math.abs(sky[0].distance-304)<2)
 assert.ok(foreground.includes(low[0].object)&&Math.abs(low[0].distance-193)<2)
 assert.ok(low.some(v=>towerMeshes.includes(v.object)&&v.distance>280))
 central.dispose();west.dispose()
})
