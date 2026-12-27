import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {PerspectiveCamera,Raycaster,Vector2,Vector3} from 'three'
import {CityIndex,contains} from '../src/world/index.ts'
import {projectToSegment} from '../src/world/types.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
import {Physics} from '../src/sim/physics.ts'
import {createPresidentHotel} from '../src/roma/president-hotel.ts'

const data=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const index=new CityIndex(data),{scenery}=napePreload(index,gradedRoads(data.roads))
const id=205784478,src=scenery.buildings.find(b=>b.id===id),ring=src.points
const eye=new Vector3(-478.8,1.68,-282.87),target=new Vector3(-479.15,1.48,-317.72)
const meshes=g=>g.children.filter(o=>o.isMesh&&o.visible)
const shot=(g,p,d,limit=110)=>new Raycaster(p,d,0,limit).intersectObjects(meshes(g),false)[0]
function model(t){
 const g=createPresidentHotel(scenery.buildings)
 t.after(()=>g.dispose());g.update(eye,0,0);g.updateMatrixWorld(true)
 return g
}
function local(x,h,d){
 const u=x/45.64,v=d/34.76
 const at=i=>(ring[0][i]*(1-u)+ring[3][i]*u)*(1-v)+(ring[1][i]*(1-u)+ring[2][i]*u)*v
 return new Vector3(at(0),h,at(1))
}
const up=new Vector3(0,1,0),down=new Vector3(0,-1,0)
const inward=(g,x,h)=>shot(g,local(x,h,-.2),local(x,h,1).sub(local(x,h,0)).normalize())
test('the hotel claims one exact survey only and never changes the source parcel',t=>{
 const before=JSON.stringify(src),g=model(t)
 assert.deepEqual([...g.claimed],[id])
 assert.equal(src.height,76.9);assert.equal(src.levels,25)
 const same=createPresidentHotel([src,structuredClone(src)])
 assert.deepEqual(same.colliders,g.colliders);same.dispose()
 for(const patch of [{height:77},{heightSource:'levels'},{levels:21},{base:.02},{pt:'President Hotel'},
  {kind:'hotel'},{zh:'總統'},{points:ring.slice(1)},...ring.map((_,i)=>({points:ring.map(([x,z],j)=>[x,z+(i===j?.01:0)])}))]){
  const bad={...src,...patch}
  for(const list of [[bad],[src,bad],[bad,src]]){
   const r=createPresidentHotel(list)
   assert.equal(r.claimed.size+r.children.length+r.colliders.length,0)
   r.update(eye,.3,.2);r.dispose();r.dispose()
  }
 }
 const other=createPresidentHotel([{...src,id:205784482}]);assert.equal(other.claimed.size,0);other.dispose()
 assert.equal(JSON.stringify(src),before)
})
test('arts-inbound looks past the former brown wall to a recessed glazed lobby under a flat soffit',t=>{
 const g=model(t),hit=shot(g,eye,target.clone().sub(eye).normalize())
 assert.ok(hit&&hit.distance>26&&hit.distance<31,'centre distance '+hit?.distance)
 assert.match(hit.object.name,/大堂玻璃/)
 const camera=new PerspectiveCamera(59,1060/636,.055,6200),ray=new Raycaster()
 camera.position.copy(eye);camera.lookAt(target);camera.updateMatrixWorld()
 let glass=0,pillars=0,clear=0
 for(let px=404;px<=760;px+=4){
  ray.setFromCamera(new Vector2(px/530-1,0),camera)
  const s=ray.intersectObjects(meshes(g),false)[0]
  if(!s)continue
  if(s.distance>23)clear++
  if(s.object.name.includes('大堂玻璃'))glass++
  if(s.distance<27&&s.distance>23)pillars++
 }
 assert.ok(glass>=28&&pillars>=8&&clear>=68,JSON.stringify({glass,pillars,clear}))
 const heights=[]
 for(const x of [3.2,14.31,25.44,37.21,43.55]){
  const h=shot(g,local(x,.15,2.45),up)?.point.y
  assert.ok(h>5.9&&h<8.1,'portico '+h);heights.push(h)
 }
 assert.ok(Math.max(...heights)-Math.min(...heights)<.7)
 assert.ok(inward(g,22.82,1.91).distance>=5,'door stays behind retained drive')
 console.log('Arts centre, glazing, piers, open columns and overhead',hit.distance,glass,pillars,clear,heights)
})
test('a distinct setback, twelve real window bays, grouped transoms, crown and flared cornice survive distant LOD',t=>{
 const g=model(t)
 for(const pos of [eye,new Vector3(300,0,320)]){
  g.update(pos,.25,.4)
  const top=(x,z)=>shot(g,local(x,90,z),down)?.point.y
  assert.ok(Math.abs(top(22.82,17)-76.9)<.002)
  assert.ok(top(22.82,3)>16&&top(22.82,3)<21)
  const bayCount=[]
  for(const y of [20.7,35.2,52.6,67.02]){
   let bays=0
   for(let j=0;j<12;j++){
    const x=5.3+(j+.34)*2.92
    const h=inward(g,x,y),rib=inward(g,x-2.92*.34,y)
    if(h?.object.name.includes('客房')&&h.distance-rib.distance>.25&&h.distance>4)bays++
   }
   bayCount.push(bays)
  }
  assert.ok(bayCount.every(n=>n===12),'per level '+bayCount)
  assert.ok(inward(g,22.4,9.8).distance<.45,'continuous crown over the drive')
  assert.ok(meshes(g).some(o=>o.name.includes('PRESIDENT')))
 }
})
test('geometry, normals and cladding remain finite and all street-level hardware is inside the parcel',t=>{
 const g=model(t),a=new Vector3(),b=new Vector3(),c=new Vector3()
 let top=0,minimumDepth=Infinity
 for(const m of meshes(g)){
  const {attributes:{position:p,normal},index}=m.geometry
  assert.ok(index&&normal)
  for(let j=0;j<p.count;j++){
   const x=p.getX(j),y=p.getY(j),z=p.getZ(j)
   assert.ok(Number.isFinite(x+y+z)&&y>=-.08&&a.fromBufferAttribute(normal,j).length()>.975)
   if(y<4.95){
    if(!contains(x,z,ring)){
      const d=Math.min(...ring.map((q,i)=>projectToSegment(x,z,q,ring[(i+1)%ring.length]).distance))
      if(d>.001)assert.fail('outside parcel '+[m.name,x,y,z,d])
    }
    minimumDepth=Math.min(minimumDepth,projectToSegment(x,z,ring[0],ring[3]).distance)
   }
   top=Math.max(top,y)
  }
  for(let i=0;i<index.count;i+=3){
    a.fromBufferAttribute(p,index.getX(i));b.fromBufferAttribute(p,index.getX(i+1));c.fromBufferAttribute(p,index.getX(i+2))
    if(!(b.sub(a).cross(c.sub(a)).length()>1e-8))assert.fail('degenerate '+m.name+' '+i)
  }
 }
 assert.ok(minimumDepth>4.9,'ground hardware at '+minimumDepth)
 assert.ok(Math.abs(top-76.9)<.002)
})
test('Rapier clears the full mapped drop-off, both approaches, the crossing, lights and the bus stop',async t=>{
 const g=model(t)
 await Physics.init();const w=new Physics();t.after(()=>w.dispose());w.replace(g.colliders)
 let samples=0,smallest=Infinity
 const obstacleGap=(x,z)=>{
  let nearest=Infinity
  for(const o of g.colliders){
   if((o.base??0)>4.25)continue
   const c=Math.cos(o.yaw),s=Math.sin(o.yaw),a=x-o.x,b=z-o.z
   nearest=Math.min(nearest,Math.hypot(Math.max(0,Math.abs(a*c-b*s)-o.width/2),Math.max(0,Math.abs(a*s+b*c)-o.depth/2)))
  }
  return nearest
 }
 const ids=[754941111,754941113,754941114,819061603,754941110]
 const roads=ids.map(id=>data.roads.find(r=>r.id===id))
 for(const r of roads)for(let i=1;i<r.points.length;i++){
  const [x,z]=r.points[i-1],[a,b]=r.points[i],n=Math.ceil(Math.hypot(a-x,b-z)/.1)
  for(let j=0;j<=n;j++){
   const u=x+(a-x)*j/n,v=z+(b-z)*j/n
   smallest=Math.min(smallest,obstacleGap(u,v)-r.width/2)
   assert.ok(w.isClear(u,0,v),'road '+[r.id,u,v]);samples++
  }
 }
 assert.ok(smallest>.06,'ground gap after estimated half width '+smallest)
 const [[x,z],[a,b]]=roads[1].points
 for(const [width,length,roof] of [[1.86,4.38,1.6],[2.4,7.3,3.32]]){
  const move=w.move({x,y:0,z},{x:a-x,y:0,z:b-z},undefined,{width,length,roof,yaw:Math.atan2(a-x,b-z)})
  assert.ok(Math.hypot(move.x-a+x,move.z-b+z)<.012,'covered sweep '+JSON.stringify(move))
 }
 for(let i=0;i<=60;i++)for(let j=0;j<=75;j++)assert.ok(w.isClear(-485.09+i*.2,0,-303+j*.19))
 for(const [x,z] of [[-489.89,-300.25],[-479.09,-296.05],[-485.54,-288.55],[-472.64,-288.55]])assert.ok(obstacleGap(x,z)>3)
 const m=w.move({x:-479.09,y:0,z:-289},{x:0,y:0,z:-19})
 assert.ok(Math.abs(m.z+19)<.01,'unbroken walking line from Jardim das Artes')
 const visible=shot(g,eye,target.clone().sub(eye).normalize())
 assert.ok(Math.abs(w.sight(eye,target)-visible.distance)<.28,'no invisible lobby wall')
 for(const x of [2.43,9.22,16.02,22.82,29.62,36.42,43.21]){
  assert.equal(w.isClear(...local(x,0,6.3).toArray()),false,'pier '+x)
  assert.ok(inward(g,x,2.4).distance<6.2)
 }
 console.log('Road samples and minimum spare width',samples,smallest)
})
test('glass and warm illumination react to weather, reuse resources, and release them once',t=>{
 const g=model(t),watch=new Map()
 const all=meshes(g)
 for(const m of all)for(const o of [m.geometry,m.material,m.material.map]){
  if(!o||watch.has(o))continue
  watch.set(o,0);o.addEventListener('dispose',()=>watch.set(o,watch.get(o)+1))
 }
 const lamp=all.find(m=>m.name.includes('PRESIDENT'))?.material
 const glass=all.find(m=>m.name.includes('客房'))?.material
 assert.ok(lamp&&glass)
 const sun=lamp.emissiveIntensity,dry=glass.roughness
 const costs=[]
 for(const [p,n,limit] of [[eye,7,28000],[new Vector3(-478,1,-54),5,19000],[new Vector3(),3,7400],[eye,7,28000]]){
  g.update(p,1,.87)
  const show=meshes(g),tris=show.reduce((s,m)=>s+m.geometry.index.count/3,0)
  assert.ok(show.length<=n&&tris<=limit&&tris>400,'cost '+[show.length,tris])
  assert.ok(show.every(m=>all.includes(m))&&lamp.emissiveIntensity>sun&&glass.roughness<dry)
  costs.push(tris);console.log('President meshes and triangles',show.length,tris)
 }
 assert.ok(costs[0]>costs[1]&&costs[1]>costs[2]&&costs[0]===costs[3])
 g.dispose();g.dispose();g.update(eye,1,1)
 assert.equal(g.children.length+g.colliders.length,0)
 assert.ok([...watch.values()].every(n=>n===1))
})

test('arts-north under the actual roof sees the entire approach from the 12 m crossing',async t=>{
 const g=model(t)
 await Physics.init();const w=new Physics();t.after(()=>w.dispose());w.sizePerson(1.98,.37);w.replace(g.colliders)
 const goal=new Vector3(-479.09,.5,-285.72),start=new Vector3(-479.09,1.68,-304.9)
 for(const z of [-304.9,-302.7]){
  const origin=new Vector3(-479.09,1.68,z),dist=origin.distanceTo(goal)
  assert.ok(w.isClear(origin.x,0,z))
  assert.equal(shot(g,origin,goal.clone().sub(origin).normalize(),dist),undefined,'opaque foreground '+z)
  assert.ok(w.sight(origin,goal)>dist-.003,'hidden collision '+z)
  const h=shot(g,origin,up)?.point.y
  assert.ok(h>5.9&&h<8.1,'roof height '+h)
  console.log('Arts-north eye Z, clear sight m and roof height m',z,dist,h)
 }
 const v=w.move({x:start.x,y:0,z:start.z},{x:0,y:0,z:goal.z-start.z})
 assert.ok(Math.abs(v.z-goal.z+start.z)<.01)
})
