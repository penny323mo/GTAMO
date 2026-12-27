import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Box3,PerspectiveCamera,Raycaster,Vector2,Vector3} from 'three'
import {CityIndex,contains} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
import {entryPoint} from '../src/world/walks.ts'
import {residentWalls} from '../src/city/footprint.ts'
import {ChaseCamera} from '../src/render/chase.ts'
import {createKuongFai} from '../src/roma/kuong-fai.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const {buildings}=napePreload(new CityIndex(city),gradedRoads(city.roads)).scenery
const id=347053145,b=buildings.find(q=>q.id===id),ring=b.points
const near=new Vector3(-232.4,1.68,34)
function fixture(t){
 const g=createKuongFai(buildings)
 t.after(()=>g.dispose())
 assert.deepEqual([...g.claimed],[id])
 g.update(near,0,0);g.updateMatrixWorld(true)
 return g
}
function layers(g){
 const list=[]
 g.traverseVisible(m=>{if(m.isMesh)list.push(m)})
 return list
}
function depth(g,index,end,f,y){
 const [x,z]=ring[index],[a,c]=ring[end],n=Math.hypot(a-x,c-z)
 const inward=new Vector3((c-z)/n,0,(x-a)/n)
 const eye=new Vector3(x+(a-x)*f,y,z+(c-z)*f).addScaledVector(inward,-2)
 const hit=new Raycaster(eye,inward,0,6).intersectObjects(layers(g),false)[0]
 assert.ok(hit,'missing surface '+[index,end,f,y])
 return {d:hit.distance-2,name:hit.object.name}
}

test('only the six measured points and office identity can replace this site',t=>{
 const g=fixture(t),snap=JSON.stringify(b)
 assert.equal(g.colliders.length,6)
 assert.deepEqual(g.colliders,residentWalls(buildings.filter(v=>v.id===id),new Set([id]))[0].walls)
 const dupe=createKuongFai([b,structuredClone(b)])
 assert.deepEqual(dupe.colliders,g.colliders);dupe.dispose()
 for(const diff of [{kind:'hotel'},{height:86.69},{levels:20},{heightSource:'levels'},{base:.5},
   {zh:'光輝苑'},{pt:''},{points:ring.slice(1)},...ring.map((_,i)=>({points:ring.map(([x,z],j)=>[x,z+(i===j?.01:0)])}))]){
   const stale={...b,...diff}
   for(const arr of [[stale],[stale,b],[b,stale]]){
     const x=createKuongFai(arr)
     assert.equal(x.claimed.size+x.colliders.length+x.children.length,0)
     x.update(near,1,1);x.dispose();x.dispose()
   }
 }
 for(const arr of [[],[{...b,id:347053141}]]){
   const x=createKuongFai(arr)
   assert.equal(x.claimed.size,0);x.dispose()
 }
 assert.equal(JSON.stringify(b),snap)
})

test('rose structural grid, vertically glazed centre, punched wings and recessed pedestrian frontage',t=>{
 const g=fixture(t)
 const centre=depth(g,5,0,.448,18),wing=depth(g,5,0,.048,18),pier=depth(g,5,0,.4,18)
 assert.match(centre.name,/玻璃/);assert.match(wing.name,/石/);assert.match(pier.name,/石/)
 assert.ok(centre.d-pier.d>.2)
 const opening=depth(g,5,0,.048,19.1)
 assert.match(opening.name,/玻璃/)
 assert.ok(opening.d-wing.d>.16)
 for(const [a,c] of [[0,2],[3,5],[5,0]]){
   const foot=depth(g,a,c,.46,1.55),lip=depth(g,a,c,.46,4.58)
   assert.ok(foot.d-lip.d>.34,'missing recessed street glazing '+a)
   assert.match(foot.name,/玻璃/)
 }
 assert.ok(depth(g,5,0,.48,1.6).d>depth(g,5,0,.06,1.6).d+.2)
 assert.match(depth(g,2,3,.46,7).name,/石/)
 assert.match(depth(g,5,0,.058,83.6).name,/玻璃/)
})

test('all geometry stays inside the surveyed boundary, above grade, with a closed roof',t=>{
 const g=fixture(t)
 const box=new Box3().setFromObject(g)
 assert.equal(box.min.y,0);assert.ok(Math.abs(box.max.y-86.7)<.001)
 for(const m of layers(g)){
   const p=m.geometry.getAttribute('position'),n=m.geometry.getAttribute('normal')
   assert.ok(m.material.map==null)
   for(let i=0;i<p.count;i++){
     assert.ok(contains(p.getX(i),p.getZ(i),ring),'crossed party wall or street')
     assert.ok(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<.001,'degenerate face')
   }
 }
 const top=new Raycaster(new Vector3(-256,100,33),new Vector3(0,-1,0)).intersectObjects(layers(g),false)[0]
 assert.ok(top&&top.point.y>=84&&top.point.y<=86.701)
})

test('both park starts and both street corners resolve stone and glass in the player frustum',t=>{
 const g=fixture(t)
 for(const pose of [entryPoint('garden'),entryPoint('alameda'),
   {id:'Coimbra',point:[-232.8,4.22],yaw:Math.atan2(-9,8),pitch:-.1},
   {id:'Porto',point:[-231.6,65.6],yaw:Math.atan2(-9,-9),pitch:-.1}]){
   const [x,z]=pose.point,cam=new PerspectiveCamera(59,1902/1170,.055,6200),arm=new ChaseCamera()
   arm.update(cam,new Vector3(),{x,y:0,z,ground:0,yaw:pose.yaw},pose,1.2630560311/1.26,g.colliders,0)
   assert.ok(arm.safe)
   cam.updateMatrixWorld(true);g.update(cam.position,0,0)
   const ray=new Raycaster(),meshes=layers(g),hits=new Set()
   for(let j=0;j<11;j++)for(let i=0;i<18;i++){
     ray.setFromCamera(new Vector2((i+.5)/9-1,1-(j+.5)/5.5),cam)
     const obj=ray.intersectObjects(meshes,false)[0]?.object
     if(obj)hits.add(obj.name)
   }
   assert.match([...hits].join(' '),/玻璃/,pose.id)
   assert.match([...hits].join(' '),/石/,pose.id)
 }
})

test('bounded triangle cost, hysteresis, weather response and resource lifetime',t=>{
 const g=fixture(t)
 const budget=()=>layers(g).reduce((a,m)=>a+m.geometry.index.count/3,0)
 assert.ok(g.children.length<=6&&budget()<=30000)
 const all=budget(),glass=layers(g).find(v=>v.name.includes('玻璃')).material
 const rough=glass.roughness,lit=glass.emissiveIntensity
 const at=d=>g.update(new Vector3(-256.37+d,1.75,33.38),1,1)
 at(130);assert.equal(budget(),all)
 at(145);const mid=budget();assert.ok(mid<all)
 at(130);assert.equal(budget(),mid)
 at(500);assert.ok(budget()<=6000&&budget()<mid)
 assert.ok(glass.roughness<rough&&glass.emissiveIntensity>lit)
 for(const v of [1.55,19.1,83.6])assert.match(depth(g,5,0,.048,v).name,/玻璃/)
 at(12);assert.equal(budget(),all)
 let released=0
 const count=g.children.length*2
 for(const m of layers(g))for(const r of [m.geometry,m.material])r.addEventListener('dispose',()=>released++)
 g.dispose();g.dispose();g.update(near,1,1)
 assert.equal(released,count);assert.equal(g.children.length+g.colliders.length,0)
})

test('only the two surveyed end addresses have relief number plates, clear of the street',t=>{
 const g=fixture(t)
 for(const [a,c,f] of [[0,2,3.44/42.445],[3,5,37.625/42.445]]){
   const plate=depth(g,a,c,f,3.72)
   assert.match(plate.name,/門具/)
   assert.ok(plate.d>.04&&plate.d<.31)
   for(const offset of [-.49,.49])assert.match(depth(g,a,c,f+offset/42.445,3.72).name,/門具/)
   const inner=depth(g,a,c,.48,3.72)
   assert.match(inner.name,/玻璃/)
   assert.ok(inner.d>plate.d+.32)
 }
})
